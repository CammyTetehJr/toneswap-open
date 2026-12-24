"""Server-side PostHog capture.

Only for events the browser cannot be trusted to report, such as a payment
completed on Stripe after the user closed the tab.

distinct_id is str(user.id) to match posthog.identify(String(userId)) on the
frontend, so both sides land on the same person.
"""
from __future__ import annotations

import logging
from urllib.parse import urlparse

from ..config import get_settings

logger = logging.getLogger(__name__)
settings = get_settings()

_client = None
# Set after a failed init so the error is logged once per process, not per event.
_init_failed = False


def _is_local() -> bool:
    host = urlparse(settings.frontend_url).hostname or ""
    return host in ("localhost", "127.0.0.1", "0.0.0.0") or host.endswith(".local")


def _get_client():
    """Lazily build the PostHog client. Returns None when unconfigured."""
    global _client, _init_failed
    if _client is not None:
        return _client
    if not settings.posthog_api_key:
        return None
    # A local backend must not report to production, even if the key leaks in
    # from the shell environment (pydantic reads it before .env).
    if _is_local():
        return None
    if _init_failed:
        return None
    try:
        from posthog import Posthog

        _client = Posthog(
            project_api_key=settings.posthog_api_key,
            host=settings.posthog_host,
        )
    except Exception:
        _init_failed = True
        logger.exception("PostHog client init failed; server-side analytics disabled")
        return None
    return _client


def flush() -> None:
    """Send queued events now. For scripts that exit right after capturing.
    Never call this on the webhook path (see capture)."""
    if _client is None:
        return
    try:
        _client.flush()
    except Exception:
        logger.exception("PostHog flush failed")


def capture(user_id: int, event: str, properties: dict | None = None) -> None:
    """Queue one event. Never raises, never blocks.

    Callers are on the Stripe webhook path: an exception or a slow response
    makes Stripe redeliver and double-count the payment. So do not flush here;
    the client's background consumer sends the event.
    """
    client = _get_client()
    if client is None:
        return
    try:
        client.capture(
            distinct_id=str(user_id),
            event=event,
            properties=properties or {},
        )
    except Exception:
        logger.exception("PostHog capture failed for event %s", event)
