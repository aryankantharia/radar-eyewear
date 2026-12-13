"""Isolated real database fixtures; never use the developer's DATABASE_URL."""
import os
from copy import deepcopy

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.engine import make_url

from app.auth import hash_password, make_token
from app.config import Settings
from app.main import create_app
from app.models import Base, User
from app.seed import seed_database


@pytest.fixture(scope="session")
def password_hash():
    return hash_password("TestPassword123!")


@pytest.fixture
def app(tmp_path, password_hash):
    # CI may explicitly opt into a dedicated throwaway PostgreSQL database.
    test_url = os.environ.get("TEST_DATABASE_URL")
    if test_url and not (make_url(test_url).database or "").startswith("radar_test"):
        raise RuntimeError("TEST_DATABASE_URL must name a dedicated radar_test database")
    config = Settings(
        _env_file=None, environment="test", database_url=test_url or f"sqlite:///{tmp_path / 'test.db'}",
        jwt_secret="test-only-random-secret-0123456789abcdef0123456789abcdef",
        auth_rate_limit=1000,
    )
    application = create_app(config)
    engine = application.state.engine
    Base.metadata.drop_all(engine)
    Base.metadata.create_all(engine)
    with application.state.session_factory() as session:
        seed_database(session)
        for email, name, role in (
            ("customer@example.com", "Customer", "customer"),
            ("other@example.com", "Other Customer", "customer"),
            ("admin@example.com", "Admin", "admin"),
        ):
            session.add(User(name=name, email=email, password_hash=password_hash, role=role))
        session.commit()
    yield application
    Base.metadata.drop_all(engine)
    engine.dispose()


@pytest.fixture
def engine(app):
    return app.state.engine


@pytest.fixture
def db(app):
    with app.state.session_factory() as session:
        yield session
        session.rollback()


@pytest.fixture
def client(app):
    with TestClient(app) as http:
        yield http


def user_headers(app, email):
    with app.state.session_factory() as session:
        user = session.scalar(select(User).where(User.email == email))
        token, _claims = make_token(user.id, "access", app.state.settings)
    return {"Authorization": f"Bearer {token}"}


@pytest.fixture
def customer_headers(app):
    return user_headers(app, "customer@example.com")


@pytest.fixture
def other_headers(app):
    return user_headers(app, "other@example.com")


@pytest.fixture
def admin_headers(app):
    return user_headers(app, "admin@example.com")


@pytest.fixture
def order_payload():
    return deepcopy({
        "requestId": "test-order-key-0001",
        "items": [{"productId": "harper-round", "variantId": "harper-round-tortoise",
                   "lensId": "standard", "quantity": 1}],
        "shippingAddress": {"fullName": "Demo Customer", "email": "demo@example.com",
                            "addressLine1": "1 Example Road", "addressLine2": "", "city": "Surat",
                            "state": "Gujarat", "postalCode": "395001", "country": "India"},
        "paymentToken": "demo_success",
    })
