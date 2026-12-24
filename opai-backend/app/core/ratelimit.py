"""Process-local per-account limits. Use shared storage for multi-worker deployments."""
from collections import deque
from threading import Lock
from time import monotonic
from fastapi import Depends, HTTPException
from .auth import current_uid
from .config import get_settings

_hits = {}
_lock = Lock()


def reserve_ai(uid):
    now = monotonic()
    s = get_settings()
    with _lock:
        for k in list(_hits):
            if not _hits[k] or now - _hits[k][-1] >= 86400:
                del _hits[k]
        q = _hits.setdefault(uid, deque())
        while q and now - q[0] >= 86400:
            q.popleft()
        if len(q) >= s.ai_per_day or sum(now - t < 60 for t in q) >= s.ai_per_minute:
            raise HTTPException(429, 'AI usage limit reached. Try again later.')
        q.append(now)
    from ..modules.membership.service import consume_ai
    try:
        return now, consume_ai(uid)
    except Exception:
        refund_ai(uid, (now, None))
        raise


def refund_ai(uid, reservation):
    timestamp, day = reservation
    with _lock:
        hits = _hits.get(uid)
        if hits and timestamp in hits:
            hits.remove(timestamp)
    from ..modules.membership.service import refund_ai as refund_plan
    refund_plan(uid, day)


def ai_guard(uid: str = Depends(current_uid)) -> str:
    reserve_ai(uid)
    return uid


# Separate burst protection for failed chat attempts and local document parsing.
_attempts = {}


def _attempt(uid, operation):
    now = monotonic()
    limit = max(12, 2 * get_settings().ai_per_minute)
    with _lock:
        for key in list(_attempts):
            if now - _attempts[key][-1] >= 60:
                del _attempts[key]
        q = _attempts.setdefault((uid, operation), deque())
        while q and now - q[0] >= 60:
            q.popleft()
        if len(q) >= limit:
            raise HTTPException(429, 'Too many attempts. Try again in a minute.')
        q.append(now)
    return uid


def upload_guard(uid: str = Depends(current_uid)):
    return _attempt(uid, 'upload')


def chat_guard(uid: str = Depends(current_uid)):
    return _attempt(uid, 'chat')
