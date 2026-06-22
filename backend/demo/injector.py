"""
Demo scenario injector — replays scripted beats through the live event bus.
"""
from __future__ import annotations

import asyncio
import json
import logging
import os
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional

from bus import get_event_bus
from events import EVENT_CHANNELS
from redis_layer.state import append_transcript_line

logger = logging.getLogger(__name__)


def scenarios_dir() -> Path:
    """Resolve fixtures/scenarios for local dev, Docker mount, or SCENARIOS_DIR env."""
    env = os.environ.get("SCENARIOS_DIR", "").strip()
    if env:
        p = Path(env)
        if p.is_dir():
            return p
        logger.warning("[demo] SCENARIOS_DIR set but not a directory: %s", p)

    here = Path(__file__).resolve()
    candidates = [
        here.parent.parent.parent / "fixtures" / "scenarios",  # repo root (local uvicorn)
        here.parent.parent / "fixtures" / "scenarios",  # backend/fixtures
        Path("/fixtures/scenarios"),  # docker-compose volume
    ]
    for c in candidates:
        if c.is_dir():
            return c

    logger.warning("[demo] no scenarios directory found; tried %s", candidates)
    return candidates[0]

_active_tasks: Dict[str, asyncio.Task] = {}


def list_scenarios() -> List[Dict[str, str]]:
    scenarios: List[Dict[str, str]] = []
    root = scenarios_dir()
    if not root.is_dir():
        return scenarios
    for path in sorted(root.glob("*.json")):
        try:
            data = json.loads(path.read_text())
            scenarios.append({
                "id": data.get("id", path.stem),
                "name": data.get("name", path.stem),
                "description": data.get("description", ""),
            })
        except Exception as e:
            logger.warning("[demo] skip %s: %s", path, e)
    return scenarios


def load_scenario(scenario_id: str) -> Optional[Dict[str, Any]]:
    path = scenarios_dir() / f"{scenario_id}.json"
    if not path.exists():
        return None
    return json.loads(path.read_text())


def cancel_injector(encounter_id: str) -> None:
    task = _active_tasks.pop(encounter_id, None)
    if task and not task.done():
        task.cancel()


async def _publish_beat(encounter_id: str, beat: Dict[str, Any]) -> None:
    bus = get_event_bus()
    ts = datetime.now(timezone.utc).isoformat()
    beat_type = beat.get("type", "transcript")

    if beat_type == "transcript":
        speaker = beat.get("speaker", "unknown")
        text = beat.get("text", "")
        if not text:
            return
        await append_transcript_line(encounter_id, speaker, text, ts)
        await bus.publish(EVENT_CHANNELS.TRANSCRIPT_SEGMENT, {
            "encounterId": encounter_id,
            "text": text,
            "speaker": speaker,
            "timestamp": ts,
        })
    elif beat_type == "telemetry":
        event = beat.get("event", "scene_arrival")
        await bus.publish(EVENT_CHANNELS.TELEMETRY_UPDATED, {
            "encounterId": encounter_id,
            "event": event,
            "timestamp": ts,
            "label": beat.get("label"),
        })
    elif beat_type == "vision":
        identified = beat.get("identified", "")
        await bus.publish(EVENT_CHANNELS.VISION_CAPTURED, {
            "encounterId": encounter_id,
            "identified": identified,
            "captureType": beat.get("captureType", "vial_label"),
            "timestamp": ts,
        })
    elif beat_type == "console":
        text = beat.get("text", "")
        await append_transcript_line(encounter_id, "console", text, ts)
        await bus.publish(EVENT_CHANNELS.TRANSCRIPT_SEGMENT, {
            "encounterId": encounter_id,
            "text": text,
            "speaker": "console",
            "timestamp": ts,
        })


async def _run_scenario(encounter_id: str, scenario_id: str) -> None:
    scenario = load_scenario(scenario_id)
    if not scenario:
        logger.error("[demo] scenario not found: %s", scenario_id)
        return

    beats: List[Dict[str, Any]] = scenario.get("beats", [])
    elapsed = 0
    try:
        for beat in beats:
            delay_ms = int(beat.get("delayMs", 0))
            wait = max(0, delay_ms - elapsed)
            if wait > 0:
                await asyncio.sleep(wait / 1000.0)
            elapsed = delay_ms
            await _publish_beat(encounter_id, beat)
        logger.info("[demo] scenario %s complete for %s", scenario_id, encounter_id)
    except asyncio.CancelledError:
        logger.info("[demo] scenario cancelled for %s", encounter_id)
        raise


def start_demo_injector(encounter_id: str, scenario_id: str) -> None:
    cancel_injector(encounter_id)
    task = asyncio.create_task(_run_scenario(encounter_id, scenario_id))
    _active_tasks[encounter_id] = task
