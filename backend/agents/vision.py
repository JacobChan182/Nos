"""
Vision agent — live webcam path.

A browser POSTs a base64 JPEG frame to /api/vision. This module calls NVIDIA NIM
(google/gemma-3-27b-it by default) or Claude vision and, for high/medium-confidence
identifications, publishes a vision.captured event to the event bus.

If no provider is configured or the call fails, we return a graceful "none" result
and DO NOT publish.
"""
from __future__ import annotations

import anthropic
import logging
import os
from datetime import datetime, timezone
from typing import Callable

from bus import InMemoryBus, RedisBus, get_event_bus
from claude import get_llm_provider, has_claude
from config import get_model, get_max_tokens
from events import (
    EVENT_CHANNELS,
    Medication,
    entities_from_dict,
    to_dict,
)
from llm_parse import parse_json_from_llm_text
from nim import call_nim_vision_json, has_nim_vision
from prompts.vision import VISION_PROMPT, to_capture_type
from redis_layer.keys import ENCOUNTER_ID, EncounterKeys
from redis_layer.state import load_json, save_json

logger = logging.getLogger(__name__)

_SAFE_DEFAULT = {
    "identified": False,
    "type": "none",
    "label_text": None,
    "confidence": "low",
}

_client = None


def _get_client():
    global _client
    if _client is None:
        api_key = os.environ.get("ANTHROPIC_API_KEY")
        if api_key:
            base_url = os.environ.get("ANTHROPIC_BASE_URL", "").strip()
            kwargs = {"api_key": api_key}
            if base_url:
                kwargs["base_url"] = base_url
            _client = anthropic.AsyncAnthropic(**kwargs)
    return _client


def _strip_data_url(frame_base64: str) -> str:
    if not frame_base64:
        return ""
    stripped = frame_base64.strip()
    if stripped.startswith("data:"):
        comma = stripped.find(",")
        if comma != -1:
            return stripped[comma + 1:]
    return stripped


def _normalize_vision_result(parsed: dict) -> dict:
    result = dict(_SAFE_DEFAULT)
    result.update({
        "identified": bool(parsed.get("identified", False)),
        "type": parsed.get("type") or "none",
        "label_text": parsed.get("label_text"),
        "confidence": parsed.get("confidence") or "low",
    })
    return result


async def _identify_with_nim(data: str) -> dict | None:
    parsed = await call_nim_vision_json(VISION_PROMPT, data)
    if not isinstance(parsed, dict):
        return None
    return _normalize_vision_result(parsed)


async def _identify_with_claude(data: str) -> dict | None:
    client = _get_client()
    if not client:
        return None

    try:
        response = await client.messages.create(
            model=get_model("vision"),
            max_tokens=get_max_tokens("vision"),
            messages=[{
                "role": "user",
                "content": [
                    {
                        "type": "image",
                        "source": {
                            "type": "base64",
                            "media_type": "image/jpeg",
                            "data": data,
                        },
                    },
                    {"type": "text", "text": VISION_PROMPT},
                ],
            }],
        )

        raw = ""
        if response.content and response.content[0].type == "text":
            raw = response.content[0].text.strip()

        parsed = parse_json_from_llm_text(raw)
        if not isinstance(parsed, dict):
            return None
        return _normalize_vision_result(parsed)

    except Exception as e:
        logger.warning("[vision] Claude identify_frame error: %s", e)
        return None


async def identify_frame(frame_base64: str) -> dict:
    """
    Identify objects in a base64 JPEG frame via NIM (default) or Claude fallback.
    Returns a normalized result dict, or a safe default on any failure (never raises).
    """
    data = _strip_data_url(frame_base64)
    if not data:
        return dict(_SAFE_DEFAULT)

    prefer_nim = get_llm_provider() != "claude"

    if prefer_nim and has_nim_vision():
        result = await _identify_with_nim(data)
        if result is not None:
            return result
        if has_claude():
            logger.info("[vision] NIM failed — trying Claude")

    if has_claude():
        result = await _identify_with_claude(data)
        if result is not None:
            return result

    if not prefer_nim and has_nim_vision():
        result = await _identify_with_nim(data)
        if result is not None:
            return result

    return dict(_SAFE_DEFAULT)


async def handle_vision_frame(frame_base64: str, encounter_id: str) -> dict:
    """
    Identify a frame and, when it is a confident, non-"none" identification,
    publish vision.captured to the event bus (the safety agent stores & cross-
    checks it). Returns the raw identification result dict either way.
    """
    enc = encounter_id or ENCOUNTER_ID
    result = await identify_frame(frame_base64)

    confidence = (result.get("confidence") or "low").lower()
    vtype = (result.get("type") or "none").lower()
    identified_flag = bool(result.get("identified"))

    if identified_flag and vtype != "none" and confidence in ("high", "medium"):
        label_text = result.get("label_text")
        identified_text = label_text if label_text else vtype
        payload = {
            "encounterId": enc,
            "identified": identified_text,
            "captureType": to_capture_type(vtype),
            "timestamp": datetime.now(timezone.utc).isoformat(),
        }
        if label_text:
            payload["rawText"] = label_text

        try:
            bus = get_event_bus()
            await bus.publish(EVENT_CHANNELS.VISION_CAPTURED, payload)
        except Exception as e:
            logger.warning("[vision] publish vision.captured failed: %s", e)

    return result


async def start_vision_agent(bus: InMemoryBus | RedisBus) -> Callable[[], None]:
    async def on_vision_captured(envelope: dict) -> None:
        payload = envelope.get("payload", {})
        encounter_id = payload.get("encounterId", "") or ENCOUNTER_ID
        identified = (payload.get("identified") or "").strip()
        capture_type = (payload.get("captureType") or "").lower()

        if not identified or capture_type != "vial_label":
            return

        facts_raw = await load_json(EncounterKeys.facts(encounter_id))
        entities = entities_from_dict(facts_raw or {})

        if any(m.name.lower() == identified.lower() for m in entities.medications):
            return

        entities.medications.append(Medication(name=identified, source="vision"))
        await save_json(EncounterKeys.facts(encounter_id), to_dict(entities))

        await bus.publish(EVENT_CHANNELS.FACTS_EXTRACTED, {
            "encounterId": encounter_id,
            "entities": to_dict(entities),
            "extractedAt": datetime.now(timezone.utc).isoformat(),
        })

    return await bus.subscribe(EVENT_CHANNELS.VISION_CAPTURED, on_vision_captured)
