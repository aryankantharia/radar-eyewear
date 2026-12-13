"""Shared fixed-window auth limits using atomic SQLite/PostgreSQL UPSERTs."""

import hashlib
import hmac
import time
from datetime import UTC, datetime

from fastapi import Request
from sqlalchemy import case, delete, select
from sqlalchemy.dialects.postgresql import insert as pg_insert
from sqlalchemy.dialects.sqlite import insert as sqlite_insert
from sqlalchemy.orm import Session

from app.config import Settings
from app.errors import APIError
from app.models import AuthRateBucket, RefreshSession


def limit_auth(request: Request, db: Session, settings: Settings, endpoint: str) -> None:
    now = int(time.time())
    window = settings.auth_rate_window_seconds
    window_start = now - now % window
    # Forwarding headers are untrusted. Configure proxy trust explicitly at the
    # ASGI server before deploying behind a known reverse proxy.
    host = request.client.host if request.client else "unknown"
    key = hmac.new(
        settings.jwt_secret.get_secret_value().encode(),
        f"{endpoint}:{host}".encode(),
        hashlib.sha256,
    ).hexdigest()
    dialect = db.get_bind().dialect.name
    if dialect == "sqlite":
        insert = sqlite_insert
    elif dialect == "postgresql":
        insert = pg_insert
    else:
        raise RuntimeError("Auth rate limiting requires SQLite or PostgreSQL")
    statement = insert(AuthRateBucket).values(key=key, window_start=window_start, count=1)
    statement = statement.on_conflict_do_update(
        index_elements=[AuthRateBucket.key],
        set_={
            "window_start": window_start,
            "count": case(
                (AuthRateBucket.window_start == window_start, AuthRateBucket.count + 1),
                else_=1,
            ),
        },
    ).returning(AuthRateBucket.count)
    count = db.execute(statement).scalar_one()
    # Bound cleanup work per request, preventing unbounded transactions.
    stale_keys = select(AuthRateBucket.key).where(
        AuthRateBucket.window_start < window_start - 2 * window
    ).limit(100)
    db.execute(delete(AuthRateBucket).where(AuthRateBucket.key.in_(stale_keys)))
    # Retain all consumed but unexpired tokens: their rows are needed to detect
    # reuse. JWTs cannot be used after expiry, so their rows can then be removed.
    expired_tokens = select(RefreshSession.jti).where(
        RefreshSession.expires_at < datetime.now(UTC)
    ).limit(100)
    db.execute(delete(RefreshSession).where(RefreshSession.jti.in_(expired_tokens)))
    db.commit()
    if count > settings.auth_rate_limit:
        raise APIError(
            429,
            "RATE_LIMITED",
            "Too many authentication attempts; try again shortly",
            {"retryAfter": window_start + window - now},
        )
