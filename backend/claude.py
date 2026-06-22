"""
LLM wrapper — NVIDIA NIM primary, Anthropic Claude fallback.

Set LLM_PROVIDER=claude to prefer Claude first (legacy behavior).
Retries once on rate-limit (429). Returns None on any unrecoverable error
so agents can fall through to heuristic fallbacks.
"""
from __future__ import annotations

import anthropic
import asyncio
import logging
import os
from typing import Any, Optional, TypeVar

from config import get_model, get_max_tokens
from llm_parse import parse_json_from_llm_text
from nim import call_nim_json, has_nim

logger = logging.getLogger(__name__)

T = TypeVar("T")

_client = None

JSON_SYSTEM_SUFFIX = (
    "\n\nIMPORTANT: Respond with ONLY the raw JSON — no markdown fences, no explanation."
)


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


def has_claude() -> bool:
    return bool(os.environ.get("ANTHROPIC_API_KEY"))


def has_llm() -> bool:
    return has_claude() or has_nim()


def _llm_provider() -> str:
    """Primary LLM backend: nim (default) or claude."""
    return os.environ.get("LLM_PROVIDER", "nim").strip().lower()


def get_llm_provider() -> str:
    return _llm_provider()


async def _call_claude_json(system: str, user: str, agent_name: str) -> Optional[Any]:
    client = _get_client()
    if not client:
        return None

    full_system = system + JSON_SYSTEM_SUFFIX
    model = get_model(agent_name)
    max_tokens = get_max_tokens(agent_name)

    for attempt in range(2):
        try:
            response = await client.messages.create(
                model=model,
                max_tokens=max_tokens,
                system=full_system,
                messages=[{"role": "user", "content": user}],
            )

            raw = ""
            if response.content and response.content[0].type == "text":
                raw = response.content[0].text.strip()

            return parse_json_from_llm_text(raw)

        except Exception as e:
            status = getattr(e, "status_code", None)
            if status == 429 and attempt == 0:
                await asyncio.sleep(2.0)
                continue
            logger.warning("[claude/%s] error (model=%s): %s", agent_name, model, e)
            return None

    return None


async def call_claude_json(system: str, user: str, agent_name: str) -> Optional[Any]:
    """
    Call the configured primary LLM (NIM by default), then the other provider
    if the first fails. Returns None if neither yields parseable JSON.
    """
    provider = _llm_provider()
    prefer_nim = provider != "claude"

    async def try_nim() -> Optional[Any]:
        if not has_nim():
            return None
        return await call_nim_json(system, user, agent_name)

    async def try_claude() -> Optional[Any]:
        if not has_claude():
            return None
        return await _call_claude_json(system, user, agent_name)

    if prefer_nim:
        result = await try_nim()
        if result is not None:
            return result
        if has_claude():
            logger.info("[llm/%s] NIM failed — trying Claude", agent_name)
        return await try_claude()

    result = await try_claude()
    if result is not None:
        return result
    if has_nim():
        logger.info("[llm/%s] Claude failed — trying NVIDIA NIM", agent_name)
    return await try_nim()
