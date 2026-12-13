"""Application errors, deployment config, CORS and migration checks."""
from datetime import UTC, datetime
from pathlib import Path

import pytest
from alembic import command
from alembic.config import Config
from fastapi.testclient import TestClient
from pydantic import ValidationError
from sqlalchemy import BigInteger, MetaData, Table, inspect, select

from app.config import Settings
from app.database import make_engine
from app.main import create_app
from app.models import Base, Order, OrderItem, Product


def test_health_and_missing_routes_use_contract(client):
    assert client.get("/api/health").json() == {"status": "ok", "currency": "INR"}
    missing = client.get("/api/unknown")
    assert missing.status_code == 404
    assert set(missing.json()) == {"code", "message", "details"}


def test_validation_does_not_echo_password_or_face_input(client):
    password = "private-password-do-not-echo"
    response = client.post("/api/auth/register", json={"email": "bad", "password": password})
    assert response.status_code == 422
    assert password not in response.text
    face_data = "private-face-image-do-not-echo"
    response = client.post("/api/recommendations", json={"image": face_data})
    assert response.status_code == 422
    assert face_data not in response.text


def test_cors_allowed_origin_and_rejected_preflight(client):
    headers = {"Origin": "http://localhost:5173", "Access-Control-Request-Method": "POST",
               "Access-Control-Request-Headers": "authorization,content-type,idempotency-key"}
    allowed = client.options("/api/orders", headers=headers)
    assert allowed.status_code == 200
    assert allowed.headers["access-control-allow-origin"] == headers["Origin"]
    assert allowed.headers["access-control-allow-credentials"] == "true"
    blocked = client.options("/api/orders", headers={**headers, "Origin": "https://evil.example"})
    assert blocked.status_code == 400
    assert blocked.json()["code"] == "CORS_REJECTED"
    assert "access-control-allow-origin" not in blocked.headers


def test_diagnostic_path_requires_admin_and_omits_personal_data(client, admin_headers, customer_headers):
    assert client.get("/api/demo/overview").status_code == 401
    assert client.get("/api/demo/overview", headers=customer_headers).status_code == 403
    response = client.get("/api/demo/overview", headers=admin_headers)
    assert response.status_code == 200
    assert response.json()["counts"]["products"] == 32
    assert response.json()["counts"]["variants"] == 96
    assert response.json()["recentOrders"] == []
    assert "@example.com" not in response.text
    assert response.headers["cache-control"] == "no-store"


def test_production_config_rejects_insecure_cookie_and_cors():
    with pytest.raises(ValidationError):
        Settings(_env_file=None, environment="production", cookie_secure=False)
    with pytest.raises(ValidationError):
        Settings(_env_file=None, environment="production", cookie_secure=True,
                 cors_origins=["http://localhost:5173"])
    for value in ["*", "https://shop.example.com/path", "ftp://example.com"]:
        with pytest.raises(ValidationError):
            Settings(_env_file=None, cors_origins=[value])


def test_startup_requires_signing_secret(tmp_path):
    settings = Settings(_env_file=None, environment="test",
                        database_url=f"sqlite:///{tmp_path / 'no-secret.db'}", jwt_secret="")
    with pytest.raises(ValueError, match="JWT_SECRET"), TestClient(create_app(settings)):
        pass


def test_all_money_columns_are_64_bit_for_postgres():
    for model, fields in (
        (Product, ["price_paise"]),
        (Order, ["subtotal_paise", "shipping_paise", "tax_paise", "total_paise"]),
        (OrderItem, ["unit_price_paise", "line_total_paise"]),
    ):
        assert all(isinstance(model.__table__.c[field].type, BigInteger) for field in fields)


def test_migration_upgrade_matches_models_and_can_downgrade(tmp_path, monkeypatch):
    url = f"sqlite:///{tmp_path / 'migration.db'}"
    monkeypatch.setenv("DATABASE_URL", url)
    config = Config(str(Path(__file__).resolve().parents[1] / "alembic.ini"))
    command.upgrade(config, "head")
    engine = make_engine(url)
    try:
        assert set(inspect(engine).get_table_names()) == set(Base.metadata.tables) | {"alembic_version"}
        command.check(config)
        command.downgrade(config, "base")
        assert set(inspect(engine).get_table_names()) == {"alembic_version"}
        command.upgrade(config, "head")
    finally:
        engine.dispose()


def test_incremental_original_catalogue_migration_preserves_existing_records(tmp_path, monkeypatch):
    url = f"sqlite:///{tmp_path / 'upgrade-existing.db'}"
    monkeypatch.setenv('DATABASE_URL', url)
    config = Config(str(Path(__file__).resolve().parents[1] / 'alembic.ini'))
    command.upgrade(config, '0001')
    engine = make_engine(url)
    now = datetime.now(UTC)
    try:
        metadata = MetaData()
        products = Table('products', metadata, autoload_with=engine)
        variants = Table('variants', metadata, autoload_with=engine)
        users = Table('users', metadata, autoload_with=engine)
        orders = Table('orders', metadata, autoload_with=engine)
        items = Table('order_items', metadata, autoload_with=engine)
        with engine.begin() as connection:
            connection.execute(products.insert().values(
                id='legacy-round', name='Existing product', description='Keep this record',
                shape='round', gender='unisex', price_paise=12345, image='/legacy.jpg', images=[],
                rating=4, review_count=1, frame_width_mm=132, material='acetate', tags=[],
                is_active=True, created_at=now,
            ))
            connection.execute(variants.insert().values(
                id='legacy-round-black', product_id='legacy-round', color='Black', hex='#000000',
                sku='KEEP-STOCK', stock=3, is_active=True,
            ))
            connection.execute(users.insert().values(
                id='legacy-user', name='Existing customer', email='existing@example.com',
                password_hash='unchanged-hash', role='customer', is_active=True, created_at=now,
            ))
            connection.execute(orders.insert().values(
                id='legacy-order', user_id='legacy-user', request_id='legacy-request', payload_hash='hash',
                status='confirmed', payment_status='paid', payment_reference='mock-preserved', currency='INR',
                subtotal_paise=12345, shipping_paise=0, tax_paise=0, total_paise=12345,
                shipping_address={'city': 'Keep address'}, created_at=now,
            ))
            connection.execute(items.insert().values(
                order_id='legacy-order', position=0, product_id='legacy-round', variant_id='legacy-round-black',
                product_name='Existing product snapshot', color='Black snapshot', lens_id='standard',
                quantity=1, unit_price_paise=12345, line_total_paise=12345,
            ))
        command.upgrade(config, 'head')
        upgraded = MetaData()
        products = Table('products', upgraded, autoload_with=engine)
        variants = Table('variants', upgraded, autoload_with=engine)
        items = Table('order_items', upgraded, autoload_with=engine)
        with engine.connect() as connection:
            product = connection.execute(select(products)).mappings().one()
            variant = connection.execute(select(variants)).mappings().one()
            item = connection.execute(select(items)).mappings().one()
            assert product['name'] == 'Existing product' and product['price_paise'] == 12345
            assert product['brand'] == 'Radar' and product['lens_options'] == []
            assert product['is_featured'] is False and product['is_trending'] is False
            assert variant['stock'] == 3 and variant['sku'] == 'KEEP-STOCK'
            assert variant['color_tone'] == 'neutral' and variant['position'] == 0
            assert item['product_name'] == 'Existing product snapshot'
            assert item['unit_price_paise'] == 12345 and item['image'] == item['lens_name'] == ''
    finally:
        engine.dispose()
