"""Password/JWT primitives and database-backed authorization dependencies."""

import hashlib
import hmac
import re
from datetime import UTC, datetime, timedelta
from typing import Annotated, Any
from uuid import uuid4

import jwt
from argon2 import PasswordHasher
from argon2.exceptions import InvalidHashError, VerificationError
from fastapi import Depends, Request
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from app.config import Settings, get_settings
from app.database import get_db
from app.errors import APIError
from app.models import RefreshSession, User

password_hasher = PasswordHasher()
# A missing account still performs a full Argon2 verification.
_DUMMY_HASH = password_hasher.hash("radar-dummy-password-never-used-for-login")
bearer = HTTPBearer(auto_error=False)


def hash_password(password: str) -> str:
    return password_hasher.hash(password)


def verify_password(password: str, encoded: str | None) -> bool:
    try:
        valid = password_hasher.verify(encoded or _DUMMY_HASH, password)
    except (InvalidHashError, VerificationError):
        return False
    return bool(encoded) and valid


def token_hash(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


def hash_matches(token: str, expected: str) -> bool:
    return hmac.compare_digest(token_hash(token), expected)


def make_token(
    user_id: str,
    token_type: str,
    settings: Settings,
    *,
    family_id: str | None = None,
) -> tuple[str, dict[str, Any]]:
    now = datetime.now(UTC)
    lifetime = (
        timedelta(minutes=settings.access_token_minutes)
        if token_type == "access"
        else timedelta(days=settings.refresh_token_days)
    )
    claims: dict[str, Any] = {
        "sub": user_id,
        "type": token_type,
        "jti": str(uuid4()),
        "iss": settings.jwt_issuer,
        "aud": settings.jwt_audience,
        "iat": now,
        "nbf": now,
        "exp": now + lifetime,
    }
    if family_id is not None:
        claims["family"] = family_id
    token = jwt.encode(claims, settings.jwt_secret.get_secret_value(), algorithm="HS256")
    return token, claims


def decode_token(token: str, token_type: str, settings: Settings) -> dict[str, Any]:
    try:
        claims = jwt.decode(
            token,
            settings.jwt_secret.get_secret_value(),
            algorithms=["HS256"],
            audience=settings.jwt_audience,
            issuer=settings.jwt_issuer,
            options={"require": ["exp", "iat", "nbf", "jti", "sub", "type", "iss", "aud"]},
        )
        if (
            claims["type"] != token_type
            or not isinstance(claims["sub"], str)
            or not claims["sub"]
            or not isinstance(claims["jti"], str)
            or not claims["jti"]
            or (token_type == "refresh" and not isinstance(claims.get("family"), str))
        ):
            raise ValueError("Incorrect token claims")
        return claims
    except (jwt.InvalidTokenError, ValueError, TypeError) as error:
        raise APIError(401, "INVALID_TOKEN", "Authentication token is invalid or expired") from error


def new_refresh_session(
    user: User, settings: Settings, family_id: str | None = None
) -> tuple[str, RefreshSession]:
    family_id = family_id or str(uuid4())
    token, claims = make_token(user.id, "refresh", settings, family_id=family_id)
    session = RefreshSession(
        jti=claims["jti"],
        family_id=family_id,
        user_id=user.id,
        token_hash=token_hash(token),
        expires_at=claims["exp"],
    )
    return token, session


def validate_origin(request: Request, settings: Settings, *, required: bool) -> None:
    sec_site = request.headers.get("sec-fetch-site")
    if sec_site == "same-origin":
        return

    origin = request.headers.get("origin")
    if origin is None:
        referer = request.headers.get("referer")
        if referer:
            from urllib.parse import urlparse
            p = urlparse(referer)
            if p.scheme and p.netloc:
                origin = f"{p.scheme}://{p.netloc}"

    if origin is None:
        browser_request = sec_site not in {None, "none"}
        if required or browser_request:
            raise APIError(403, "INVALID_ORIGIN", "An allowed Origin header is required")
        return

    norm_origin = origin.rstrip("/")
    if norm_origin in settings.cors_origins:
        return
    if re.fullmatch(r"^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$", norm_origin):
        return
    if re.fullmatch(r"^https:\/\/.*\.vercel\.app(:\d+)?$", norm_origin):
        return
    if re.fullmatch(r"^https:\/\/.*\.vercel\.sh(:\d+)?$", norm_origin):
        return
    host = request.headers.get("host")
    if host and norm_origin in {f"http://{host}", f"https://{host}"}:
        return
    raise APIError(403, "INVALID_ORIGIN", "Request origin is not allowed")


def current_user(
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer)],
    db: Annotated[Session, Depends(get_db)],
    settings: Annotated[Settings, Depends(get_settings)],
) -> User:
    if credentials is None or credentials.scheme.lower() != "bearer":
        raise APIError(401, "AUTH_REQUIRED", "A Bearer access token is required")
    claims = decode_token(credentials.credentials, "access", settings)
    user = db.get(User, claims["sub"])
    if user is None or not user.is_active:
        raise APIError(401, "INVALID_TOKEN", "Authentication token is invalid or expired")
    return user


def admin_user(user: Annotated[User, Depends(current_user)]) -> User:
    # Role comes from the database, so demotion takes effect immediately.
    if user.role != "admin":
        raise APIError(403, "FORBIDDEN", "Administrator access is required")
    return user
