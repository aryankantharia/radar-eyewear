"""Auth security, cookie rotation, authorization and shared rate-limit tests."""

from concurrent.futures import ThreadPoolExecutor
from datetime import UTC, datetime, timedelta
from typing import Annotated
from uuid import uuid4

import jwt
from fastapi import Depends, Request
from fastapi.testclient import TestClient
from sqlalchemy import func, select

from app.auth import admin_user, make_token, verify_password
from app.errors import APIError
from app.models import AuthRateBucket, Order, RefreshSession, User
from app.rate_limit import limit_auth

ORIGIN = {"Origin": "http://localhost:5173"}
PASSWORD = "TestPassword123!"


def login(client, email="customer@example.com", password=PASSWORD):
    return client.post("/api/auth/login", json={"email": email, "password": password}, headers=ORIGIN)


def set_refresh(client, app, value):
    client.cookies.clear()
    client.cookies.set(app.state.settings.refresh_cookie_name, value, path="/api/auth")


def test_register_hashes_password_normalizes_email_and_sets_private_cookie(client, app, db):
    result = client.post("/api/auth/register", headers=ORIGIN, json={
        "name": "  New Customer  ", "email": "NEW@example.com", "password": PASSWORD,
    })
    assert result.status_code == 201, result.text
    body = result.json()
    assert body["user"]["email"] == "new@example.com"
    assert body["user"]["name"] == "New Customer"
    assert body["user"]["role"] == "customer"
    assert set(body["user"]) == {"id", "name", "email", "role"}
    assert body["tokenType"] == "bearer"
    assert body["expiresIn"] == app.state.settings.access_token_minutes * 60
    cookie = result.headers["set-cookie"]
    assert "HttpOnly" in cookie and "SameSite=lax" in cookie and "Path=/api/auth" in cookie
    assert "Secure" not in cookie
    user = db.scalar(select(User).where(User.email == "new@example.com"))
    assert user.password_hash != PASSWORD
    assert user.password_hash.startswith("$argon2id$")
    assert verify_password(PASSWORD, user.password_hash)
    refresh = db.scalar(select(RefreshSession).where(RefreshSession.user_id == user.id))
    assert refresh.token_hash != client.cookies.get(app.state.settings.refresh_cookie_name)
    assert len(refresh.token_hash) == 64
    assert result.headers["cache-control"] == "no-store"


def test_duplicate_email_has_stable_conflict(client):
    result = client.post("/api/auth/register", json={
        "name": "Duplicate", "email": "CUSTOMER@example.com", "password": PASSWORD,
    })
    assert result.status_code == 409
    assert result.json()["code"] == "EMAIL_EXISTS"


def test_rejects_role_injection_and_weak_password(client):
    result = client.post("/api/auth/register", json={
        "name": "Attacker", "email": "attacker@example.com", "password": PASSWORD, "role": "admin",
    })
    assert result.status_code == 422
    result = client.post("/api/auth/register", json={
        "name": "User", "email": "weak@example.com", "password": "short",
    })
    assert result.status_code == 422
    assert PASSWORD not in result.text


def test_password_whitespace_is_preserved(client):
    password = f" {PASSWORD} "
    result = client.post("/api/auth/register", json={
        "name": "Space", "email": "space@example.com", "password": password,
    })
    assert result.status_code == 201
    assert login(client, "space@example.com", PASSWORD).status_code == 401
    assert login(client, "space@example.com", password).status_code == 200


def test_login_and_me_return_no_private_fields(client):
    result = login(client)
    assert result.status_code == 200
    me = client.get("/api/auth/me", headers={"Authorization": f"Bearer {result.json()['accessToken']}"})
    assert me.status_code == 200
    assert me.json()["user"]["email"] == "customer@example.com"
    assert set(me.json()["user"]) == {"id", "name", "email", "role"}
    assert me.headers["cache-control"] == "no-store"
    assert client.get("/api/auth/me").status_code == 401


def test_login_failure_is_generic(client, db):
    missing = login(client, "missing@example.com").json()
    wrong = login(client, password="IncorrectPassword123!").json()
    assert missing == wrong
    user = db.scalar(select(User).where(User.email == "customer@example.com"))
    user.is_active = False
    db.commit()
    assert login(client).json() == wrong


def test_access_tokens_require_correct_type_issuer_and_expiry(client, app, db):
    user = db.scalar(select(User).where(User.email == "customer@example.com"))
    settings = app.state.settings
    _token, claims = make_token(user.id, "access", settings)
    for changed in (
        {"type": "refresh"},
        {"iss": "untrusted"},
        {"aud": "other-app"},
        {"exp": datetime.now(UTC) - timedelta(minutes=1)},
    ):
        invalid = jwt.encode({**claims, **changed}, settings.jwt_secret.get_secret_value(), algorithm="HS256")
        result = client.get("/api/auth/me", headers={"Authorization": f"Bearer {invalid}"})
        assert result.status_code == 401
        assert result.json()["code"] == "INVALID_TOKEN"
    claims.pop("exp")
    invalid = jwt.encode(claims, settings.jwt_secret.get_secret_value(), algorithm="HS256")
    assert client.get("/api/auth/me", headers={"Authorization": f"Bearer {invalid}"}).status_code == 401
    assert client.get("/api/auth/me", headers={"Authorization": "Bearer garbage"}).status_code == 401


def test_disabled_user_access_is_rejected_immediately(client, db, customer_headers):
    user = db.scalar(select(User).where(User.email == "customer@example.com"))
    user.is_active = False
    db.commit()
    assert client.get("/api/auth/me", headers=customer_headers).status_code == 401


def test_admin_uses_current_database_role(client, app, db, customer_headers, admin_headers):
    @app.get("/_test/admin")
    def admin_probe(user: Annotated[User, Depends(admin_user)]):
        return {"id": user.id}

    assert client.get("/_test/admin", headers=customer_headers).status_code == 403
    assert client.get("/_test/admin", headers=admin_headers).status_code == 200
    admin = db.scalar(select(User).where(User.email == "admin@example.com"))
    admin.role = "customer"
    db.commit()
    assert client.get("/_test/admin", headers=admin_headers).status_code == 403


def test_refresh_rotates_and_reuse_revokes_family(client, app):
    assert login(client).status_code == 200
    old_token = client.cookies.get(app.state.settings.refresh_cookie_name)
    result = client.post("/api/auth/refresh", headers=ORIGIN)
    assert result.status_code == 200, result.text
    new_token = client.cookies.get(app.state.settings.refresh_cookie_name)
    assert new_token != old_token
    set_refresh(client, app, old_token)
    assert client.post("/api/auth/refresh", headers=ORIGIN).status_code == 401
    set_refresh(client, app, new_token)
    assert client.post("/api/auth/refresh", headers=ORIGIN).status_code == 401


def test_refresh_cookie_endpoints_require_allowed_origin(client):
    assert login(client).status_code == 200
    for endpoint in ("refresh", "logout"):
        result = client.post(f"/api/auth/{endpoint}")
        assert result.status_code == 403
        assert result.json()["code"] == "INVALID_ORIGIN"
        result = client.post(f"/api/auth/{endpoint}", headers={"Origin": "https://evil.example"})
        assert result.status_code == 403
    for endpoint in ("register", "login"):
        body = {"email": "any@example.com", "password": PASSWORD}
        if endpoint == "register":
            body["name"] = "Name"
        assert client.post(
            f"/api/auth/{endpoint}", json=body, headers={"Origin": "https://evil.example"}
        ).status_code == 403
        assert client.post(
            f"/api/auth/{endpoint}", json=body, headers={"Sec-Fetch-Site": "cross-site"}
        ).status_code == 403


def test_logout_revokes_refresh_and_clears_cookie(client, app):
    assert login(client).status_code == 200
    old_token = client.cookies.get(app.state.settings.refresh_cookie_name)
    result = client.post("/api/auth/logout", headers=ORIGIN)
    assert result.status_code == 204
    assert not result.content
    assert "Max-Age=0" in result.headers["set-cookie"]
    set_refresh(client, app, old_token)
    assert client.post("/api/auth/refresh", headers=ORIGIN).status_code == 401


def test_auth_limits_cannot_be_bypassed_with_forwarded_headers(client, app, monkeypatch):
    monkeypatch.setattr("app.rate_limit.time.time", lambda: 1_000_000)
    app.state.settings.auth_rate_limit = 2
    for index in range(2):
        result = client.post("/api/auth/login", json={
            "email": "absent@example.com", "password": PASSWORD,
        }, headers={"X-Forwarded-For": f"203.0.113.{index}"})
        assert result.status_code == 401
    result = client.post("/api/auth/login", json={
        "email": "absent@example.com", "password": PASSWORD,
    }, headers={"X-Forwarded-For": "203.0.113.99"})
    assert result.status_code == 429
    assert result.json()["code"] == "RATE_LIMITED"
    assert int(result.headers["retry-after"]) > 0


def test_auth_limit_is_atomic_across_independent_sessions(app, monkeypatch):
    monkeypatch.setattr("app.rate_limit.time.time", lambda: 1_000_000)
    app.state.settings.auth_rate_limit = 3

    def attempt(_index):
        request = Request({
            "type": "http", "method": "POST", "path": "/api/auth/login",
            "headers": [], "client": ("192.0.2.1", 1234),
        })
        with app.state.session_factory() as session:
            try:
                limit_auth(request, session, app.state.settings, "atomic-test")
                return "allowed"
            except APIError as error:
                return error.code

    with ThreadPoolExecutor(max_workers=6) as pool:
        results = list(pool.map(attempt, range(8)))
    assert results.count("allowed") == 3
    assert results.count("RATE_LIMITED") == 5
    with app.state.session_factory() as session:
        bucket = session.scalar(select(AuthRateBucket).where(AuthRateBucket.count == 8))
        assert bucket is not None


def test_concurrent_refresh_claim_is_single_use_and_replay_revokes_family(client, app):
    assert login(client).status_code == 200
    old_token = client.cookies.get(app.state.settings.refresh_cookie_name)

    def attempt(_index):
        separate_client = TestClient(app)
        try:
            set_refresh(separate_client, app, old_token)
            result = separate_client.post("/api/auth/refresh", headers=ORIGIN)
            cookie = result.cookies.get(app.state.settings.refresh_cookie_name)
            return result.status_code, cookie
        finally:
            separate_client.close()

    with ThreadPoolExecutor(max_workers=2) as pool:
        results = list(pool.map(attempt, range(2)))
    assert sorted(code for code, _cookie in results) == [200, 401]
    winning_token = next(cookie for code, cookie in results if code == 200)
    set_refresh(client, app, winning_token)
    assert client.post("/api/auth/refresh", headers=ORIGIN).status_code == 401


def test_token_cleanup_is_bounded_and_retains_unexpired_replay_evidence(app, db):
    user = db.scalar(select(User).where(User.email == "customer@example.com"))
    now = datetime.now(UTC)
    for _index in range(105):
        db.add(RefreshSession(
            jti=str(uuid4()), family_id=str(uuid4()), user_id=user.id,
            token_hash="a" * 64, expires_at=now - timedelta(minutes=1), revoked_at=now,
        ))
    retained_id = str(uuid4())
    db.add(RefreshSession(
        jti=retained_id, family_id=str(uuid4()), user_id=user.id,
        token_hash="b" * 64, expires_at=now + timedelta(days=1), revoked_at=now,
    ))
    db.commit()
    request = Request({
        "type": "http", "method": "POST", "path": "/api/auth/login",
        "headers": [], "client": ("192.0.2.20", 1234),
    })
    with app.state.session_factory() as session:
        limit_auth(request, session, app.state.settings, "cleanup-test")
        assert session.scalar(select(func.count()).select_from(RefreshSession).where(
            RefreshSession.expires_at < now,
        )) == 5
        assert session.get(RefreshSession, retained_id) is not None


def test_account_deactivation_requires_auth_and_checks_origin(client, customer_headers):
    assert client.delete("/api/auth/me", headers=ORIGIN).status_code == 401
    result = client.delete("/api/auth/me", headers={
        **customer_headers, "Origin": "https://evil.example",
    })
    assert result.status_code == 403
    assert client.get("/api/auth/me", headers=customer_headers).status_code == 200


def test_account_deactivation_revokes_every_session_and_retains_records(client, app, db, order_payload):
    first = login(client)
    assert first.status_code == 200
    first_headers = {"Authorization": f"Bearer {first.json()['accessToken']}"}
    first_refresh = client.cookies.get(app.state.settings.refresh_cookie_name)
    order = client.post("/api/orders", json=order_payload, headers=first_headers)
    assert order.status_code == 201, order.text
    order_id = order.json()["order"]["id"]
    second = login(client)
    assert second.status_code == 200
    second_headers = {"Authorization": f"Bearer {second.json()['accessToken']}"}
    second_refresh = client.cookies.get(app.state.settings.refresh_cookie_name)
    result = client.delete("/api/auth/me", headers={**first_headers, **ORIGIN})
    assert result.status_code == 204
    assert not result.content
    assert "Max-Age=0" in result.headers["set-cookie"]
    assert result.headers["cache-control"] == "no-store"
    assert client.get("/api/auth/me", headers=first_headers).status_code == 401
    assert client.get("/api/auth/me", headers=second_headers).status_code == 401
    assert login(client).status_code == 401
    for refresh_token in (first_refresh, second_refresh):
        set_refresh(client, app, refresh_token)
        assert client.post("/api/auth/refresh", headers=ORIGIN).status_code == 401
    db.expire_all()
    customer = db.scalar(select(User).where(User.email == "customer@example.com"))
    assert customer is not None and not customer.is_active
    assert db.scalar(select(func.count()).select_from(RefreshSession).where(
        RefreshSession.user_id == customer.id,
        RefreshSession.revoked_at.is_(None),
    )) == 0
    assert db.get(Order, order_id) is not None
    other = db.scalar(select(User).where(User.email == "other@example.com"))
    assert other.is_active
