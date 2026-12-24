"""What every AI feature does when the model fails.

Routes wrap their model call in `model_call`, which refunds the use, logs the
real cause and answers with a status and a message the person can act on.
"""
from __future__ import annotations

import logging
from contextlib import contextmanager
from typing import Callable, Iterator, Optional

import anthropic
from fastapi import HTTPException

logger = logging.getLogger(__name__)

TIMEOUT = "That took too long. Try again in a moment."
RATE_LIMITED = "Lots of people are writing right now. Try again in a minute."
BUSY = "The writing service is busy. Try again in a moment."
FAILED = "Something went wrong on our side. Try again."
NOT_COUNTED = " This one did not count."


def _give_back(refund: Optional[Callable[[], None]], feature: str) -> str:
    """Run the refund; a refund that fails is logged, never shown."""
    if refund is None:
        return ""
    try:
        refund()
        return NOT_COUNTED
    except Exception:
        logger.exception("%s: refund failed", feature)
        return ""


@contextmanager
def model_call(feature: str, refund: Optional[Callable[[], None]] = None) -> Iterator[None]:
    """Wrap one model call. On failure: refund, log, raise a readable HTTP error.

    HTTPExceptions raised inside pass through untouched, so a route's own
    errors (limits, validation) keep their status and message.
    """
    try:
        yield
    except HTTPException:
        raise
    except anthropic.APITimeoutError:
        note = _give_back(refund, feature)
        logger.warning("%s: anthropic timeout", feature)
        raise HTTPException(status_code=504, detail=TIMEOUT + note)
    except anthropic.RateLimitError:
        note = _give_back(refund, feature)
        logger.warning("%s: anthropic rate limit", feature)
        raise HTTPException(status_code=503, detail=RATE_LIMITED + note)
    except anthropic.APIError as e:
        # 529 overloaded, 500 internal, connection errors.
        note = _give_back(refund, feature)
        logger.warning("%s: anthropic API error: %s: %s", feature, type(e).__name__, e)
        raise HTTPException(status_code=503, detail=BUSY + note)
    except Exception:
        # Our own bug or an unparseable answer.
        note = _give_back(refund, feature)
        logger.exception("%s: unexpected failure", feature)
        raise HTTPException(status_code=502, detail=FAILED + note)
