"""Checkout guarantees: money, atomicity, ownership and racing requests."""

from concurrent.futures import ThreadPoolExecutor
from copy import deepcopy
from threading import Barrier

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import func, select

from app.errors import APIError
from app.models import Order, OrderItem, Product, Variant


def stock_of(app, variant_id):
    with app.state.session_factory() as session:
        return session.get(Variant, variant_id).stock


def order_count(app):
    with app.state.session_factory() as session:
        return session.scalar(select(func.count()).select_from(Order))


def set_stock(app, variant_id, quantity):
    with app.state.session_factory() as session:
        session.get(Variant, variant_id).stock = quantity
        session.commit()


def test_checkout_uses_integer_server_prices_and_lens_cost(
    app, client, customer_headers, order_payload
):
    product_id = order_payload["items"][0]["productId"]
    with app.state.session_factory() as session:
        session.get(Product, product_id).price_paise = 100007
        session.commit()
    order_payload["items"][0].update(quantity=1, lensId="blue-light")
    response = client.post("/api/orders", headers=customer_headers, json=order_payload)
    assert response.status_code == 201, response.text
    order = response.json()["order"]
    assert order["subtotalPaise"] == 340007
    assert order["taxPaise"] == 27201  # 27200.56 rounded half up, never floating point.
    assert order["shippingPaise"] == app.state.settings.shipping_paise
    assert order["totalPaise"] == 340007 + 27201 + app.state.settings.shipping_paise
    assert order["currency"] == "INR"
    assert order["paymentStatus"] == "paid"
    assert order["paymentReference"].startswith("mock_")
    assert order["items"][0]["unitPricePaise"] == 340007
    assert isinstance(order["totalPaise"], int)


@pytest.mark.parametrize("target,field", [
    ("top", "totalPaise"), ("line", "price"), ("line", "unitPricePaise"), ("line", "lensPricePaise"),
])
def test_client_prices_are_rejected(client, customer_headers, order_payload, target, field):
    destination = order_payload if target == "top" else order_payload["items"][0]
    destination[field] = 1
    response = client.post("/api/orders", headers=customer_headers, json=order_payload)
    assert response.status_code == 422
    assert response.json()["code"] == "VALIDATION_ERROR"


@pytest.mark.parametrize("quantity", [True, False, 0, -1, 6, 1.5, "1"])
def test_quantity_is_strict_and_bounded(client, customer_headers, order_payload, quantity):
    order_payload["items"][0]["quantity"] = quantity
    assert client.post("/api/orders", headers=customer_headers, json=order_payload).status_code == 422


def test_checkout_requires_authentication(client, order_payload):
    assert client.post("/api/orders", json=order_payload).status_code == 401


def test_request_key_is_required_and_header_body_must_agree(client, customer_headers, order_payload):
    order_payload.pop("requestId", None)
    missing = client.post("/api/orders", headers=customer_headers, json=order_payload)
    assert missing.status_code == 400
    assert missing.json()["code"] == "IDEMPOTENCY_KEY_REQUIRED"
    order_payload["requestId"] = "body-request-123"
    mismatch = client.post(
        "/api/orders", headers={**customer_headers, "Idempotency-Key": "header-request-123"},
        json=order_payload,
    )
    assert mismatch.status_code == 400
    assert mismatch.json()["code"] == "IDEMPOTENCY_KEY_MISMATCH"


def test_header_key_only_and_replay_do_not_double_decrement(
    app, client, customer_headers, order_payload
):
    order_payload.pop("requestId", None)
    variant = order_payload["items"][0]["variantId"]
    before = stock_of(app, variant)
    headers = {**customer_headers, "Idempotency-Key": "header-order-123"}
    first = client.post("/api/orders", headers=headers, json=order_payload)
    second = client.post("/api/orders", headers=headers, json=order_payload)
    assert [first.status_code, second.status_code] == [201, 200]
    assert first.json() == second.json()
    assert first.json()["order"]["requestId"] == "header-order-123"
    assert stock_of(app, variant) == before - order_payload["items"][0]["quantity"]
    assert order_count(app) == 1


def test_changed_payload_for_same_key_returns_conflict(app, client, customer_headers, order_payload):
    first = client.post("/api/orders", headers=customer_headers, json=order_payload)
    assert first.status_code == 201
    variant = order_payload["items"][0]["variantId"]
    remaining = stock_of(app, variant)
    order_payload["shippingAddress"]["city"] = "Another City"
    second = client.post("/api/orders", headers=customer_headers, json=order_payload)
    assert second.status_code == 409
    assert second.json()["code"] == "IDEMPOTENCY_CONFLICT"
    assert stock_of(app, variant) == remaining
    assert order_count(app) == 1


def test_idempotency_is_scoped_per_user(
    app, client, customer_headers, other_headers, order_payload
):
    set_stock(app, order_payload["items"][0]["variantId"], 30)
    first = client.post("/api/orders", headers=customer_headers, json=order_payload)
    second = client.post("/api/orders", headers=other_headers, json=order_payload)
    assert first.status_code == second.status_code == 201
    assert first.json()["order"]["id"] != second.json()["order"]["id"]
    assert order_count(app) == 2


def test_orders_and_addresses_are_owner_only(
    client, customer_headers, other_headers, admin_headers, order_payload
):
    created = client.post("/api/orders", headers=customer_headers, json=order_payload)
    assert created.status_code == 201
    order_id = created.json()["order"]["id"]
    assert client.get(f"/api/orders/{order_id}", headers=customer_headers).status_code == 200
    assert client.get(f"/api/orders/{order_id}", headers=other_headers).status_code == 404
    assert client.get(f"/api/orders/{order_id}", headers=admin_headers).status_code == 404
    other_history = client.get("/api/orders", headers=other_headers).json()
    assert other_history["orders"] == []
    assert other_history["total"] == 0


def test_client_cannot_assign_order_owner(client, customer_headers, order_payload):
    order_payload["userId"] = "someone-else"
    assert client.post("/api/orders", headers=customer_headers, json=order_payload).status_code == 422


def test_order_history_pagination(app, client, customer_headers, order_payload):
    set_stock(app, order_payload["items"][0]["variantId"], 30)
    for number in range(3):
        order_payload["requestId"] = f"history-order-{number}"
        assert client.post("/api/orders", headers=customer_headers, json=order_payload).status_code == 201
    page1 = client.get("/api/orders?page=1&pageSize=2", headers=customer_headers).json()
    page2 = client.get("/api/orders?page=2&pageSize=2", headers=customer_headers).json()
    assert page1["total"] == page2["total"] == 3
    assert page1["totalPages"] == 2
    assert len(page1["orders"]) == 2 and len(page2["orders"]) == 1
    assert {order["id"] for order in page1["orders"]}.isdisjoint(
        order["id"] for order in page2["orders"]
    )
    assert client.get("/api/orders?pageSize=101", headers=customer_headers).status_code == 422


def test_duplicate_variant_lines_share_stock_even_with_different_lenses(
    app, client, customer_headers, order_payload
):
    line = order_payload["items"][0]
    variant = line["variantId"]
    line.update(quantity=3, lensId="standard")
    second = {**line, "lensId": "prescription"}
    order_payload["items"] = [line, second]
    set_stock(app, variant, 5)
    failed = client.post("/api/orders", headers=customer_headers, json=order_payload)
    assert failed.status_code == 409
    assert failed.json()["code"] == "INSUFFICIENT_STOCK"
    assert stock_of(app, variant) == 5
    assert order_count(app) == 0
    set_stock(app, variant, 6)
    succeeded = client.post("/api/orders", headers=customer_headers, json=order_payload)
    assert succeeded.status_code == 201
    assert len(succeeded.json()["order"]["items"]) == 2
    assert stock_of(app, variant) == 0


def test_payment_decline_rolls_back_stock_order_and_items(app, client, customer_headers, order_payload):
    variant = order_payload["items"][0]["variantId"]
    before = stock_of(app, variant)
    order_payload["paymentToken"] = "demo_decline"
    response = client.post("/api/orders", headers=customer_headers, json=order_payload)
    assert response.status_code == 402
    assert response.json()["code"] == "PAYMENT_DECLINED"
    assert stock_of(app, variant) == before
    assert order_count(app) == 0
    with app.state.session_factory() as session:
        assert session.scalar(select(func.count()).select_from(OrderItem)) == 0
    # A failed transaction does not poison the key: the user can retry checkout.
    order_payload["paymentToken"] = "demo_success"
    assert client.post("/api/orders", headers=customer_headers, json=order_payload).status_code == 201


def test_mid_transaction_provider_failure_rolls_everything_back(
    app, client, customer_headers, order_payload, monkeypatch
):
    class BrokenProvider:
        def charge(self, **_kwargs):
            raise APIError(502, "MOCK_FAILURE", "Injected mock failure")

    variant = order_payload["items"][0]["variantId"]
    before = stock_of(app, variant)
    monkeypatch.setattr(app.state, "payment_provider", BrokenProvider(), raising=False)
    response = client.post("/api/orders", headers=customer_headers, json=order_payload)
    assert response.status_code == 502
    assert stock_of(app, variant) == before
    assert order_count(app) == 0


@pytest.mark.parametrize("record", ["product", "variant"])
def test_inactive_inventory_is_not_orderable(app, client, customer_headers, order_payload, record):
    line = order_payload["items"][0]
    with app.state.session_factory() as session:
        if record == "product":
            session.get(Product, line["productId"]).is_active = False
        else:
            session.get(Variant, line["variantId"]).is_active = False
        session.commit()
    before = stock_of(app, line["variantId"])
    response = client.post("/api/orders", headers=customer_headers, json=order_payload)
    assert response.status_code == 409
    assert stock_of(app, line["variantId"]) == before
    assert order_count(app) == 0


def test_variant_must_belong_to_product(app, client, customer_headers, order_payload):
    with app.state.session_factory() as session:
        wrong = session.scalar(select(Product.id).where(Product.id != order_payload["items"][0]["productId"]))
    order_payload["items"][0]["productId"] = wrong
    response = client.post("/api/orders", headers=customer_headers, json=order_payload)
    assert response.status_code == 422
    assert response.json()["code"] == "INVALID_ORDER_ITEM"
    assert order_count(app) == 0


def _race(app, headers, payloads):
    barrier = Barrier(len(payloads))

    def submit(payload):
        # Each request has its own ASGI client and service database session.
        with TestClient(app) as worker:
            barrier.wait(timeout=10)
            return worker.post("/api/orders", headers=headers, json=payload)

    with ThreadPoolExecutor(max_workers=len(payloads)) as executor:
        return list(executor.map(submit, payloads))


def test_concurrent_last_unit_checkout_never_oversells(app, customer_headers, order_payload):
    variant = order_payload["items"][0]["variantId"]
    set_stock(app, variant, 1)
    first, second = deepcopy(order_payload), deepcopy(order_payload)
    first["items"][0]["quantity"] = second["items"][0]["quantity"] = 1
    first["requestId"], second["requestId"] = "last-unit-order-1", "last-unit-order-2"
    responses = _race(app, customer_headers, [first, second])
    assert sorted(response.status_code for response in responses) == [201, 409]
    assert stock_of(app, variant) == 0
    assert order_count(app) == 1


def test_concurrent_duplicate_requests_return_one_order(app, customer_headers, order_payload):
    variant = order_payload["items"][0]["variantId"]
    set_stock(app, variant, 1)
    order_payload["items"][0]["quantity"] = 1
    order_payload["requestId"] = "same-concurrent-order"
    responses = _race(app, customer_headers, [deepcopy(order_payload), deepcopy(order_payload)])
    assert sorted(response.status_code for response in responses) == [200, 201]
    assert responses[0].json()["order"]["id"] == responses[1].json()["order"]["id"]
    assert stock_of(app, variant) == 0
    assert order_count(app) == 1


def test_validation_bounds_address_and_line_count(client, customer_headers, order_payload):
    original = deepcopy(order_payload)
    order_payload["shippingAddress"]["postalCode"] = "000000"
    assert client.post("/api/orders", headers=customer_headers, json=order_payload).status_code == 422
    original["items"] = original["items"] * 31
    assert client.post("/api/orders", headers=customer_headers, json=original).status_code == 422


def test_shipping_threshold_is_computed_from_server_subtotal(
    app, client, customer_headers, order_payload
):
    with app.state.session_factory() as session:
        session.get(Product, order_payload["items"][0]["productId"]).price_paise = (
            app.state.settings.free_shipping_threshold_paise
        )
        session.commit()
    order_payload["items"][0].update(quantity=1, lensId="standard")
    response = client.post("/api/orders", headers=customer_headers, json=order_payload)
    assert response.status_code == 201
    assert response.json()["order"]["shippingPaise"] == 0


def test_later_line_out_of_stock_restores_earlier_decrement(
    app, client, customer_headers, order_payload
):
    with app.state.session_factory() as session:
        variants = session.scalars(select(Variant).order_by(Variant.id).limit(2)).all()
        variants[0].stock = 2
        variants[1].stock = 0
        order_payload["items"] = [
            {"productId": variant.product_id, "variantId": variant.id,
             "lensId": "standard", "quantity": 1}
            for variant in variants
        ]
        first_id = variants[0].id
        session.commit()
    response = client.post("/api/orders", headers=customer_headers, json=order_payload)
    assert response.status_code == 409
    assert stock_of(app, first_id) == 2
    assert order_count(app) == 0


def test_order_snapshots_and_replay_survive_catalogue_edits(
    app, client, customer_headers, order_payload
):
    created = client.post("/api/orders", headers=customer_headers, json=order_payload)
    assert created.status_code == 201
    snapshot = created.json()["order"]
    with app.state.session_factory() as session:
        line = order_payload["items"][0]
        product = session.get(Product, line["productId"])
        product.name = "Changed catalogue name"
        product.price_paise = 999999
        product.image = "/changed-after-checkout.png"
        product.lens_options = [{
            "id": "standard", "name": "Changed lens name", "description": "Changed", "pricePaise": 12345,
        }]
        product.is_active = False
        variant = session.get(Variant, line["variantId"])
        variant.color = "Changed color"
        variant.stock = 0
        session.commit()
    replay = client.post("/api/orders", headers=customer_headers, json=order_payload)
    assert replay.status_code == 200
    assert replay.json()["order"] == snapshot
    stored = client.get(f"/api/orders/{snapshot['id']}", headers=customer_headers)
    assert stored.json()["order"] == snapshot


def test_photochromic_lens_uses_original_catalogue_price(
    app, client, customer_headers, order_payload
):
    line = order_payload["items"][0]
    line.update(lensId="photochromic", quantity=1)
    with app.state.session_factory() as session:
        product = session.get(Product, line["productId"])
        assert product.price_paise == 710400  # Original Harper price (50% reduced), not a replacement catalogue.
        photochromic = next(item for item in product.lens_options if item["id"] == "photochromic")
        assert photochromic["pricePaise"] == 432000
        expected_name, expected_image = photochromic["name"], product.image
    response = client.post("/api/orders", headers=customer_headers, json=order_payload)
    assert response.status_code == 201, response.text
    order = response.json()["order"]
    assert order["subtotalPaise"] == 1142400
    assert order["items"][0]["lensName"] == expected_name
    assert order["items"][0]["image"] == expected_image


def test_lens_price_and_name_are_specific_to_selected_product(
    app, client, customer_headers, order_payload
):
    expected = []
    lines = []
    with app.state.session_factory() as session:
        products = session.scalars(select(Product).order_by(Product.id).limit(2)).all()
        for index, product in enumerate(products):
            price = 12345 + index * 12000
            name = f"Product {index} custom tint"
            product.lens_options = [{
                "id": "custom-tint", "name": name,
                "description": "A product-specific lens", "pricePaise": price,
            }]
            variant = product.variants[0]
            variant.stock = 5
            expected.append((product.price_paise + price, name, product.image))
            lines.append({
                "productId": product.id, "variantId": variant.id,
                "lensId": "custom-tint", "quantity": 1,
            })
        session.commit()
    order_payload["items"] = lines
    response = client.post("/api/orders", headers=customer_headers, json=order_payload)
    assert response.status_code == 201, response.text
    order = response.json()["order"]
    assert order["subtotalPaise"] == sum(item[0] for item in expected)
    for item, (price, name, image) in zip(order["items"], expected, strict=True):
        assert item["unitPricePaise"] == price
        assert item["lensName"] == name
        assert item["image"] == image


def test_globally_known_lens_is_rejected_when_product_does_not_offer_it(
    app, client, customer_headers, order_payload
):
    line = order_payload["items"][0]
    with app.state.session_factory() as session:
        product = session.get(Product, line["productId"])
        product.lens_options = [{
            "id": "standard", "name": "Standard", "description": "Only option", "pricePaise": 0,
        }]
        session.commit()
    before = stock_of(app, line["variantId"])
    line["lensId"] = "photochromic"
    response = client.post("/api/orders", headers=customer_headers, json=order_payload)
    assert response.status_code == 422
    assert response.json()["code"] == "INVALID_LENS"
    assert stock_of(app, line["variantId"]) == before
    assert order_count(app) == 0


@pytest.mark.parametrize("bad_price", [True, 1.5, -1, "240000"])
def test_invalid_stored_lens_price_fails_without_order_or_stock_change(
    app, client, customer_headers, order_payload, bad_price
):
    line = order_payload["items"][0]
    with app.state.session_factory() as session:
        product = session.get(Product, line["productId"])
        product.lens_options = [{
            "id": "standard", "name": "Standard", "description": "Corrupt fixture", "pricePaise": bad_price,
        }]
        session.commit()
    before = stock_of(app, line["variantId"])
    response = client.post("/api/orders", headers=customer_headers, json=order_payload)
    assert response.status_code == 503
    assert response.json()["code"] == "CATALOGUE_CONFIGURATION_ERROR"
    assert stock_of(app, line["variantId"]) == before
    assert order_count(app) == 0
