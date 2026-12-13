"""Portable relational models; every monetary column contains integer INR paise."""
from datetime import UTC, datetime
from uuid import uuid4

from sqlalchemy import (
    JSON, BigInteger, Boolean, CheckConstraint, DateTime, Float, ForeignKey, Index,
    Integer, String, Text, UniqueConstraint, false, text,
)
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, relationship
from sqlalchemy.types import TypeDecorator


def utc_now() -> datetime:
    return datetime.now(UTC)


def new_id() -> str:
    return str(uuid4())


class UTCDateTime(TypeDecorator):
    """SQLite loses timezone information; restore UTC on every database read."""
    impl = DateTime(timezone=True)
    cache_ok = True

    def process_bind_param(self, value, dialect):
        if value is None:
            return value
        if value.tzinfo is None:
            raise ValueError("Timestamp must have a timezone")
        return value.astimezone(UTC)

    def process_result_value(self, value, dialect):
        if value is None:
            return value
        return value.replace(tzinfo=UTC) if value.tzinfo is None else value.astimezone(UTC)


class Base(DeclarativeBase):
    pass


class Product(Base):
    __tablename__ = "products"
    __table_args__ = (
        CheckConstraint("price_paise >= 0", name="ck_products_price_nonnegative"),
        CheckConstraint("rating >= 0 AND rating <= 5", name="ck_products_rating"),
        CheckConstraint("review_count >= 0", name="ck_products_reviews"),
        CheckConstraint("frame_width_mm >= 100 AND frame_width_mm <= 180", name="ck_products_width"),
        Index("ix_products_shape_gender", "shape", "gender"),
        Index("ix_products_price_paise", "price_paise"),
    )
    id: Mapped[str] = mapped_column(String(80), primary_key=True)
    name: Mapped[str] = mapped_column(String(160))
    brand: Mapped[str] = mapped_column(String(100), default="Radar", server_default="Radar")
    catalogue_position: Mapped[int] = mapped_column(Integer, default=0, server_default="0")
    is_featured: Mapped[bool] = mapped_column(Boolean, default=False, server_default=false())
    is_trending: Mapped[bool] = mapped_column(Boolean, default=False, server_default=false())
    lens_options: Mapped[list] = mapped_column(JSON, default=list, server_default=text("'[]'"))
    description: Mapped[str] = mapped_column(Text, default="")
    shape: Mapped[str] = mapped_column(String(32))
    gender: Mapped[str] = mapped_column(String(16), default="unisex")
    price_paise: Mapped[int] = mapped_column(BigInteger)
    image: Mapped[str] = mapped_column(String(2048), default="")
    images: Mapped[list] = mapped_column(JSON, default=list)
    rating: Mapped[float] = mapped_column(Float, default=0)
    review_count: Mapped[int] = mapped_column(Integer, default=0)
    frame_width_mm: Mapped[int] = mapped_column(Integer, default=140)
    material: Mapped[str] = mapped_column(String(80), default="Acetate")
    tags: Mapped[list] = mapped_column(JSON, default=list)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    created_at: Mapped[datetime] = mapped_column(UTCDateTime(), default=utc_now)
    variants: Mapped[list["Variant"]] = relationship(
        back_populates="product", lazy="selectin", order_by="(Variant.position, Variant.id)",
    )


class Variant(Base):
    __tablename__ = "variants"
    __table_args__ = (CheckConstraint("stock >= 0", name="ck_variants_stock_nonnegative"),)
    id: Mapped[str] = mapped_column(String(120), primary_key=True)
    product_id: Mapped[str] = mapped_column(ForeignKey("products.id"), index=True)
    color: Mapped[str] = mapped_column(String(80))
    hex: Mapped[str] = mapped_column(String(7), default="#222222")
    color_tone: Mapped[str] = mapped_column(String(16), default="neutral", server_default="neutral")
    position: Mapped[int] = mapped_column(Integer, default=0, server_default="0")
    sku: Mapped[str] = mapped_column(String(120), unique=True)
    stock: Mapped[int] = mapped_column(Integer, default=20)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    product: Mapped[Product] = relationship(back_populates="variants")


class User(Base):
    __tablename__ = "users"
    __table_args__ = (CheckConstraint("role IN ('customer', 'admin')", name="ck_users_role"),)
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    name: Mapped[str] = mapped_column(String(100))
    email: Mapped[str] = mapped_column(String(254), unique=True)
    password_hash: Mapped[str] = mapped_column(String(255))
    role: Mapped[str] = mapped_column(String(16), default="customer")
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    created_at: Mapped[datetime] = mapped_column(UTCDateTime(), default=utc_now)


class RefreshSession(Base):
    __tablename__ = "refresh_sessions"
    jti: Mapped[str] = mapped_column(String(36), primary_key=True)
    family_id: Mapped[str] = mapped_column(String(36), index=True)
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id"), index=True)
    token_hash: Mapped[str] = mapped_column(String(64))
    expires_at: Mapped[datetime] = mapped_column(UTCDateTime(), index=True)
    revoked_at: Mapped[datetime | None] = mapped_column(UTCDateTime(), nullable=True)
    created_at: Mapped[datetime] = mapped_column(UTCDateTime(), default=utc_now)


class AuthRateBucket(Base):
    __tablename__ = "auth_rate_buckets"
    __table_args__ = (CheckConstraint("count >= 0", name="ck_auth_rate_count"),)
    key: Mapped[str] = mapped_column(String(64), primary_key=True)
    window_start: Mapped[int] = mapped_column(Integer, index=True)
    count: Mapped[int] = mapped_column(Integer)


class Order(Base):
    __tablename__ = "orders"
    __table_args__ = (
        UniqueConstraint("user_id", "request_id", name="uq_orders_user_request"),
        CheckConstraint("currency = 'INR'", name="ck_orders_currency"),
        CheckConstraint(
            "subtotal_paise >= 0 AND shipping_paise >= 0 AND tax_paise >= 0 AND total_paise >= 0",
            name="ck_orders_totals_nonnegative",
        ),
        CheckConstraint(
            "total_paise = subtotal_paise + shipping_paise + tax_paise", name="ck_orders_total_sum",
        ),
        Index("ix_orders_user_created", "user_id", "created_at"),
    )
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id"))
    request_id: Mapped[str] = mapped_column(String(128))
    payload_hash: Mapped[str] = mapped_column(String(64))
    status: Mapped[str] = mapped_column(String(24), default="confirmed")
    payment_status: Mapped[str] = mapped_column(String(24), default="paid")
    payment_reference: Mapped[str] = mapped_column(String(160), default="")
    currency: Mapped[str] = mapped_column(String(3), default="INR")
    subtotal_paise: Mapped[int] = mapped_column(BigInteger, default=0)
    shipping_paise: Mapped[int] = mapped_column(BigInteger, default=0)
    tax_paise: Mapped[int] = mapped_column(BigInteger, default=0)
    total_paise: Mapped[int] = mapped_column(BigInteger, default=0)
    shipping_address: Mapped[dict] = mapped_column(JSON, default=dict)
    created_at: Mapped[datetime] = mapped_column(UTCDateTime(), default=utc_now)
    items: Mapped[list["OrderItem"]] = relationship(
        back_populates="order", lazy="selectin", order_by="OrderItem.position",
        cascade="all, delete-orphan",
    )


class OrderItem(Base):
    __tablename__ = "order_items"
    __table_args__ = (
        CheckConstraint("quantity >= 1 AND quantity <= 5", name="ck_order_items_quantity"),
        CheckConstraint("unit_price_paise >= 0", name="ck_order_items_price"),
        CheckConstraint("line_total_paise = unit_price_paise * quantity", name="ck_order_items_sum"),
        UniqueConstraint("order_id", "position", name="uq_order_items_position"),
    )
    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    order_id: Mapped[str] = mapped_column(ForeignKey("orders.id", ondelete="CASCADE"), index=True)
    position: Mapped[int] = mapped_column(Integer)
    product_id: Mapped[str] = mapped_column(ForeignKey("products.id"))
    variant_id: Mapped[str] = mapped_column(ForeignKey("variants.id"))
    product_name: Mapped[str] = mapped_column(String(160))
    image: Mapped[str] = mapped_column(String(2048), default="", server_default="")
    lens_name: Mapped[str] = mapped_column(String(120), default="", server_default="")
    color: Mapped[str] = mapped_column(String(80))
    lens_id: Mapped[str] = mapped_column(String(32))
    quantity: Mapped[int] = mapped_column(Integer)
    unit_price_paise: Mapped[int] = mapped_column(BigInteger)
    line_total_paise: Mapped[int] = mapped_column(BigInteger)
    order: Mapped[Order] = relationship(back_populates="items")
