"""Validated checkout and atomic, owner-scoped order persistence."""

import hashlib
import json
import re
import uuid
from collections import Counter
from datetime import UTC, datetime
from typing import Annotated, Literal

from pydantic import EmailStr, Field, StrictInt, field_validator
from sqlalchemy import func, select, text, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, lazyload, selectinload, sessionmaker

from app.config import Settings
from app.errors import APIError
from app.models import Order, OrderItem, Product, Variant
from app.payments import PaymentProvider
from app.schemas import APIModel

IDEMPOTENCY_PATTERN = r"^[A-Za-z0-9._:-]{8,128}$"


class ShippingAddress(APIModel):
    full_name: str = Field(min_length=2, max_length=100)
    email: EmailStr
    address_line1: str = Field(min_length=3, max_length=200)
    address_line2: str = Field(default="", max_length=200)
    city: str = Field(min_length=2, max_length=100)
    state: str = Field(min_length=2, max_length=100)
    postal_code: str = Field(pattern=r"^[1-9][0-9]{5}$")
    country: Literal["India"] = "India"

    @field_validator("email")
    @classmethod
    def normalize_email(cls, value: str) -> str:
        return value.casefold()


class OrderLineInput(APIModel):
    product_id: str = Field(min_length=1, max_length=80)
    variant_id: str = Field(min_length=1, max_length=120)
    lens_id: str = Field(min_length=1, max_length=80, pattern=r"^[a-z0-9]+(?:-[a-z0-9]+)*$")
    quantity: Annotated[StrictInt, Field(ge=1, le=5)]


class OrderInput(APIModel):
    request_id: str | None = Field(default=None, pattern=IDEMPOTENCY_PATTERN)
    items: list[OrderLineInput] = Field(min_length=1, max_length=30)
    shipping_address: ShippingAddress
    payment_token: Literal["demo_success", "demo_decline"]


class OrderItemOut(APIModel):
    product_id: str
    variant_id: str
    product_name: str
    color: str
    lens_id: str
    lens_name: str
    image: str
    quantity: int
    unit_price_paise: int
    line_total_paise: int


class OrderOut(APIModel):
    id: str
    request_id: str
    status: str
    payment_status: str
    payment_reference: str
    currency: Literal["INR"]
    subtotal_paise: int
    shipping_paise: int
    tax_paise: int
    total_paise: int
    shipping_address: ShippingAddress
    created_at: datetime
    items: list[OrderItemOut]

    @field_validator("created_at")
    @classmethod
    def utc_timestamp(cls, value: datetime) -> datetime:
        return value.replace(tzinfo=UTC) if value.tzinfo is None else value.astimezone(UTC)


class OrderResponse(APIModel):
    order: OrderOut


class OrderPage(APIModel):
    orders: list[OrderOut]
    total: int
    page: int
    page_size: int
    total_pages: int


def resolve_request_id(payload: OrderInput, header: str | None) -> str:
    if header is not None and re.fullmatch(IDEMPOTENCY_PATTERN, header) is None:
        raise APIError(422, "INVALID_IDEMPOTENCY_KEY", "Idempotency-Key must contain 8–128 safe characters")
    if header and payload.request_id and header != payload.request_id:
        raise APIError(400, "IDEMPOTENCY_KEY_MISMATCH", "Header and body idempotency keys must match")
    key = header or payload.request_id
    if not key:
        raise APIError(400, "IDEMPOTENCY_KEY_REQUIRED", "Supply Idempotency-Key or requestId")
    return key


def payload_fingerprint(payload: OrderInput) -> str:
    # Includes address, all line choices and mock payment token; excludes transport key.
    canonical = json.dumps(
        payload.model_dump(mode="json", exclude={"request_id"}),
        sort_keys=True,
        separators=(",", ":"),
        ensure_ascii=False,
    )
    return hashlib.sha256(canonical.encode("utf-8")).hexdigest()


def order_out(order: Order) -> OrderOut:
    return OrderOut.model_validate(order)


def _existing_order(session: Session, user_id: str, request_id: str) -> Order | None:
    return session.scalar(
        select(Order).where(Order.user_id == user_id, Order.request_id == request_id)
        .options(selectinload(Order.items))
    )


def _replay(order: Order, fingerprint: str) -> tuple[OrderOut, bool]:
    if order.payload_hash != fingerprint:
        raise APIError(409, "IDEMPOTENCY_CONFLICT", "This idempotency key was used for a different order")
    return order_out(order), False


def priced_lens(product: Product, lens_id: str) -> tuple[str, int]:
    """Resolve the chosen product's own lens metadata; client prices never enter here."""
    options = product.lens_options
    if not isinstance(options, list):
        raise APIError(503, "CATALOGUE_CONFIGURATION_ERROR", "Product lens configuration is unavailable")
    option = next((item for item in options if isinstance(item, dict) and item.get("id") == lens_id), None)
    if option is None:
        raise APIError(422, "INVALID_LENS", "Selected lens is not available for this product", {
            "productId": product.id, "lensId": lens_id,
        })
    price = option.get("pricePaise")
    name = option.get("name")
    if type(price) is not int or price < 0 or not isinstance(name, str) or not name.strip():
        raise APIError(503, "CATALOGUE_CONFIGURATION_ERROR", "Product lens configuration is unavailable")
    return name, price


def create_order(
    factory: sessionmaker[Session],
    settings: Settings,
    provider: PaymentProvider,
    user_id: str,
    request_id: str,
    payload: OrderInput,
) -> tuple[OrderOut, bool]:
    """Claim key, lock stock, price, snapshot and mock-pay in one transaction.

    SQLite BEGIN IMMEDIATE serializes writers before any inventory/idempotency
    reads; PostgreSQL locks product rows first, then variant rows, each by ID.
    The conditional UPDATE is a second guard against negative inventory.
    """
    fingerprint = payload_fingerprint(payload)
    with factory() as session:
        try:
            if session.get_bind().dialect.name == "sqlite":
                session.execute(text("BEGIN IMMEDIATE"))
            existing = _existing_order(session, user_id, request_id)
            if existing is not None:
                result = _replay(existing, fingerprint)
                session.rollback()
                return result

            order = Order(
                id=str(uuid.uuid4()), user_id=user_id, request_id=request_id,
                payload_hash=fingerprint, status="pending", payment_status="pending",
                payment_reference="", currency="INR", subtotal_paise=0,
                shipping_paise=0, tax_paise=0, total_paise=0,
                shipping_address=payload.shipping_address.model_dump(mode="json", by_alias=True),
                created_at=datetime.now(UTC),
            )
            session.add(order)
            # On PostgreSQL, a simultaneous insert of this unique user/key waits
            # here for the winner. No stock has been touched at this point.
            session.flush()

            quantities = Counter()
            for item in payload.items:
                quantities[item.variant_id] += item.quantity
            # Lock parents in their own stable order before locking any variants.
            # A joined lock ordered only by variant can lock common parents in
            # opposing order when two checkouts choose different color variants.
            product_ids = sorted({item.product_id for item in payload.items})
            products = {product.id: product for product in session.scalars(
                select(Product).where(Product.id.in_(product_ids)).order_by(Product.id)
                .options(lazyload(Product.variants)).with_for_update()
            ).all()}
            variants = {variant.id: variant for variant in session.scalars(
                select(Variant).where(Variant.id.in_(sorted(quantities)))
                .order_by(Variant.id).with_for_update()
            ).all()}
            catalogue = {}
            lenses = {}
            for item in payload.items:
                variant = variants.get(item.variant_id)
                product = products.get(item.product_id)
                if variant is None or product is None or variant.product_id != product.id:
                    raise APIError(422, "INVALID_ORDER_ITEM", "Product and variant must match")
                if not variant.is_active or not product.is_active:
                    raise APIError(409, "PRODUCT_UNAVAILABLE", "An item is no longer available")
                catalogue[variant.id] = (variant, product)
                lenses[(product.id, item.lens_id)] = priced_lens(product, item.lens_id)
            for variant_id in sorted(quantities):
                quantity = quantities[variant_id]
                changed = session.execute(
                    update(Variant).where(
                        Variant.id == variant_id, Variant.stock >= quantity,
                        Variant.is_active.is_(True),
                    ).values(stock=Variant.stock - quantity)
                    .execution_options(synchronize_session=False)
                )
                if changed.rowcount != 1:
                    raise APIError(409, "INSUFFICIENT_STOCK", "Not enough stock for an item", {
                        "variantId": variant_id,
                    })

            snapshots = []
            subtotal = 0
            for position, item in enumerate(payload.items):
                variant, product = catalogue[item.variant_id]
                lens_name, lens_price = lenses[(product.id, item.lens_id)]
                unit_price = product.price_paise + lens_price
                line_total = unit_price * item.quantity
                subtotal += line_total
                snapshots.append(OrderItem(
                    order_id=order.id, position=position, product_id=product.id,
                    variant_id=variant.id, product_name=product.name, color=variant.color,
                    lens_id=item.lens_id, lens_name=lens_name, image=product.image,
                    quantity=item.quantity,
                    unit_price_paise=unit_price, line_total_paise=line_total,
                ))
            shipping = 0 if subtotal >= settings.free_shipping_threshold_paise else settings.shipping_paise
            tax = (subtotal * settings.tax_basis_points + 5000) // 10000
            total = subtotal + shipping + tax
            payment = provider.charge(
                order_id=order.id, amount_paise=total, currency="INR", token=payload.payment_token,
            )
            order.subtotal_paise = subtotal
            order.shipping_paise = shipping
            order.tax_paise = tax
            order.total_paise = total
            order.status = "confirmed"
            order.payment_status = payment.status
            order.payment_reference = payment.reference
            order.items = snapshots
            session.flush()
            result = order_out(order)
            session.commit()
            return result, True
        except IntegrityError:
            session.rollback()
            # Unique-key loser reads the committed winner using a fresh transaction.
            existing = _existing_order(session, user_id, request_id)
            if existing is not None:
                return _replay(existing, fingerprint)
            raise
        except Exception:
            session.rollback()
            raise


def list_orders(session: Session, user_id: str, page: int, page_size: int) -> OrderPage:
    criteria = Order.user_id == user_id
    total = session.scalar(select(func.count()).select_from(Order).where(criteria)) or 0
    orders = session.scalars(
        select(Order).where(criteria).options(selectinload(Order.items))
        .order_by(Order.created_at.desc(), Order.id.desc())
        .offset((page - 1) * page_size).limit(page_size)
    ).all()
    return OrderPage(
        orders=[order_out(order) for order in orders], total=total, page=page,
        page_size=page_size, total_pages=(total + page_size - 1) // page_size,
    )


def get_order(session: Session, user_id: str, order_id: str) -> OrderOut:
    order = session.scalar(
        select(Order).where(Order.id == order_id, Order.user_id == user_id)
        .options(selectinload(Order.items))
    )
    if order is None:
        raise APIError(404, "ORDER_NOT_FOUND", "Order not found")
    return order_out(order)
