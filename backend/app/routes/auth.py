"""Registration, password login, single-use refresh cookies, logout and profile."""

from datetime import UTC, datetime
from typing import Annotated
from uuid import uuid4

from fastapi import APIRouter, Depends, Request, Response
from pydantic import ConfigDict, EmailStr, Field, field_validator
from sqlalchemy import select, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.auth import (
    current_user,
    decode_token,
    hash_matches,
    hash_password,
    make_token,
    new_refresh_session,
    token_hash,
    validate_origin,
    verify_password,
)
from app.config import Settings, get_settings
from app.database import get_db
from app.errors import APIError
from app.models import RefreshSession, User
from app.rate_limit import limit_auth
from app.schemas import APIModel

router = APIRouter(prefix="/api/auth", tags=["auth"])
DB = Annotated[Session, Depends(get_db)]
Config = Annotated[Settings, Depends(get_settings)]


class LoginInput(APIModel):
    # Password whitespace must be significant; APIModel normally strips strings.
    model_config = ConfigDict(str_strip_whitespace=False)
    email: EmailStr = Field(max_length=254)
    password: str = Field(min_length=10, max_length=128)

    @field_validator("email", mode="before")
    @classmethod
    def normalize_email(cls, value):
        return value.strip().lower() if isinstance(value, str) else value


class RegisterInput(LoginInput):
    name: str = Field(min_length=1, max_length=100)

    @field_validator("name", mode="before")
    @classmethod
    def trim_name(cls, value):
        return value.strip() if isinstance(value, str) else value


class UserOut(APIModel):
    id: str
    name: str
    email: str
    role: str


class AuthOut(APIModel):
    user: UserOut
    access_token: str
    token_type: str = "bearer"
    expires_in: int


class MeOut(APIModel):
    user: UserOut


def set_refresh_cookie(response: Response, token: str, settings: Settings) -> None:
    response.set_cookie(
        key=settings.refresh_cookie_name,
        value=token,
        max_age=settings.refresh_token_days * 86400,
        httponly=True,
        secure=settings.cookie_secure,
        samesite="lax",
        path="/api/auth",
    )


def clear_refresh_cookie(response: Response, settings: Settings) -> None:
    response.delete_cookie(
        key=settings.refresh_cookie_name,
        path="/api/auth",
        httponly=True,
        secure=settings.cookie_secure,
        samesite="lax",
    )


def auth_response(user: User, settings: Settings) -> AuthOut:
    access_token, _claims = make_token(user.id, "access", settings)
    return AuthOut(
        user=UserOut.model_validate(user),
        access_token=access_token,
        expires_in=settings.access_token_minutes * 60,
    )


def revoke_family(db: Session, family_id: str, now: datetime) -> None:
    db.execute(update(RefreshSession).where(
        RefreshSession.family_id == family_id,
        RefreshSession.revoked_at.is_(None),
    ).values(revoked_at=now))


@router.post("/register", response_model=AuthOut, status_code=201)
def register(payload: RegisterInput, request: Request, response: Response, db: DB, settings: Config):
    validate_origin(request, settings, required=False)
    limit_auth(request, db, settings, "register")
    user = User(
        id=str(uuid4()), name=payload.name, email=str(payload.email),
        password_hash=hash_password(payload.password), role="customer", is_active=True,
    )
    db.add(user)
    try:
        db.flush()
        refresh_token, refresh_session = new_refresh_session(user, settings)
        db.add(refresh_session)
        db.commit()
    except IntegrityError as error:
        db.rollback()
        raise APIError(409, "EMAIL_EXISTS", "An account with that email already exists") from error
    set_refresh_cookie(response, refresh_token, settings)
    response.headers["Cache-Control"] = "no-store"
    return auth_response(user, settings)


@router.post("/login", response_model=AuthOut)
def login(payload: LoginInput, request: Request, response: Response, db: DB, settings: Config):
    validate_origin(request, settings, required=False)
    limit_auth(request, db, settings, "login")
    user = db.scalar(select(User).where(User.email == str(payload.email)))
    if not verify_password(payload.password, user.password_hash if user else None) or (
        user is not None and not user.is_active
    ):
        raise APIError(401, "INVALID_CREDENTIALS", "Email or password is incorrect")
    assert user is not None
    refresh_token, refresh_session = new_refresh_session(user, settings)
    db.add(refresh_session)
    db.commit()
    set_refresh_cookie(response, refresh_token, settings)
    response.headers["Cache-Control"] = "no-store"
    return auth_response(user, settings)


@router.post("/refresh", response_model=AuthOut)
def refresh(request: Request, response: Response, db: DB, settings: Config):
    validate_origin(request, settings, required=True)
    limit_auth(request, db, settings, "refresh")
    raw_token = request.cookies.get(settings.refresh_cookie_name)
    if not raw_token:
        raise APIError(401, "AUTH_REQUIRED", "Refresh cookie is required")
    claims = decode_token(raw_token, "refresh", settings)
    now = datetime.now(UTC)
    # The conditional write is the single-use claim. Concurrent requests cannot
    # both rotate one token, even if they read it before another request commits.
    claimed_user_id = db.execute(update(RefreshSession).where(
        RefreshSession.jti == claims["jti"],
        RefreshSession.family_id == claims["family"],
        RefreshSession.user_id == claims["sub"],
        RefreshSession.token_hash == token_hash(raw_token),
        RefreshSession.revoked_at.is_(None),
        RefreshSession.expires_at > now,
    ).values(revoked_at=now).returning(RefreshSession.user_id)).scalar_one_or_none()
    if claimed_user_id is None:
        previous = db.get(RefreshSession, claims["jti"])
        if previous and hash_matches(raw_token, previous.token_hash):
            # Reusing a rotated token revokes all descendants of that login.
            revoke_family(db, previous.family_id, now)
            db.commit()
        raise APIError(401, "INVALID_TOKEN", "Authentication token is invalid or expired")
    user = db.get(User, claimed_user_id)
    if user is None or not user.is_active:
        revoke_family(db, claims["family"], now)
        db.commit()
        raise APIError(401, "INVALID_TOKEN", "Authentication token is invalid or expired")
    refresh_token, refresh_session = new_refresh_session(user, settings, claims["family"])
    db.add(refresh_session)
    db.commit()
    set_refresh_cookie(response, refresh_token, settings)
    response.headers["Cache-Control"] = "no-store"
    return auth_response(user, settings)


@router.post("/logout", status_code=204)
def logout(request: Request, db: DB, settings: Config):
    validate_origin(request, settings, required=True)
    limit_auth(request, db, settings, "logout")
    raw_token = request.cookies.get(settings.refresh_cookie_name)
    if raw_token:
        try:
            claims = decode_token(raw_token, "refresh", settings)
        except APIError:
            claims = None
        if claims:
            previous = db.get(RefreshSession, claims["jti"])
            if previous and hash_matches(raw_token, previous.token_hash):
                revoke_family(db, previous.family_id, datetime.now(UTC))
                db.commit()
    response = Response(status_code=204, headers={"Cache-Control": "no-store"})
    clear_refresh_cookie(response, settings)
    return response


@router.get("/me", response_model=MeOut)
def me(response: Response, user: Annotated[User, Depends(current_user)]):
    response.headers["Cache-Control"] = "no-store"
    return MeOut(user=UserOut.model_validate(user))


@router.delete("/me", status_code=204)
def deactivate_account(
    request: Request, db: DB, settings: Config, user: Annotated[User, Depends(current_user)]
):
    """Disable this account and every refresh session; retain account/order records."""
    validate_origin(request, settings, required=False)
    now = datetime.now(UTC)
    db.execute(update(User).where(User.id == user.id).values(is_active=False))
    db.execute(update(RefreshSession).where(
        RefreshSession.user_id == user.id,
        RefreshSession.revoked_at.is_(None),
    ).values(revoked_at=now))
    db.commit()
    response = Response(status_code=204, headers={"Cache-Control": "no-store"})
    clear_refresh_cookie(response, settings)
    return response
