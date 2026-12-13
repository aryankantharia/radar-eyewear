"""Initial portable commerce schema.

Revision ID: 0001
Revises: None
"""
from alembic import op
import sqlalchemy as sa

revision = "0001"
down_revision = None
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "products",
        sa.Column("id", sa.String(80), primary_key=True),
        sa.Column("name", sa.String(160), nullable=False),
        sa.Column("description", sa.Text(), nullable=False),
        sa.Column("shape", sa.String(32), nullable=False),
        sa.Column("gender", sa.String(16), nullable=False),
        sa.Column("price_paise", sa.BigInteger(), nullable=False),
        sa.Column("image", sa.String(2048), nullable=False),
        sa.Column("images", sa.JSON(), nullable=False),
        sa.Column("rating", sa.Float(), nullable=False),
        sa.Column("review_count", sa.Integer(), nullable=False),
        sa.Column("frame_width_mm", sa.Integer(), nullable=False),
        sa.Column("material", sa.String(80), nullable=False),
        sa.Column("tags", sa.JSON(), nullable=False),
        sa.Column("is_active", sa.Boolean(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.CheckConstraint("price_paise >= 0", name="ck_products_price_nonnegative"),
        sa.CheckConstraint("rating >= 0 AND rating <= 5", name="ck_products_rating"),
        sa.CheckConstraint("review_count >= 0", name="ck_products_reviews"),
        sa.CheckConstraint("frame_width_mm >= 100 AND frame_width_mm <= 180", name="ck_products_width"),
    )
    op.create_index("ix_products_shape_gender", "products", ["shape", "gender"])
    op.create_index("ix_products_price_paise", "products", ["price_paise"])
    op.create_table(
        "variants",
        sa.Column("id", sa.String(120), primary_key=True),
        sa.Column("product_id", sa.String(80), sa.ForeignKey("products.id"), nullable=False),
        sa.Column("color", sa.String(80), nullable=False),
        sa.Column("hex", sa.String(7), nullable=False),
        sa.Column("sku", sa.String(120), nullable=False, unique=True),
        sa.Column("stock", sa.Integer(), nullable=False),
        sa.Column("is_active", sa.Boolean(), nullable=False),
        sa.CheckConstraint("stock >= 0", name="ck_variants_stock_nonnegative"),
    )
    op.create_index("ix_variants_product_id", "variants", ["product_id"])
    op.create_table(
        "users",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("name", sa.String(100), nullable=False),
        sa.Column("email", sa.String(254), nullable=False, unique=True),
        sa.Column("password_hash", sa.String(255), nullable=False),
        sa.Column("role", sa.String(16), nullable=False),
        sa.Column("is_active", sa.Boolean(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.CheckConstraint("role IN ('customer', 'admin')", name="ck_users_role"),
    )
    op.create_table(
        "refresh_sessions",
        sa.Column("jti", sa.String(36), primary_key=True),
        sa.Column("family_id", sa.String(36), nullable=False),
        sa.Column("user_id", sa.String(36), sa.ForeignKey("users.id"), nullable=False),
        sa.Column("token_hash", sa.String(64), nullable=False),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("revoked_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )
    for field in ("family_id", "user_id", "expires_at"):
        op.create_index(f"ix_refresh_sessions_{field}", "refresh_sessions", [field])
    op.create_table(
        "auth_rate_buckets",
        sa.Column("key", sa.String(64), primary_key=True),
        sa.Column("window_start", sa.Integer(), nullable=False),
        sa.Column("count", sa.Integer(), nullable=False),
        sa.CheckConstraint("count >= 0", name="ck_auth_rate_count"),
    )
    op.create_index("ix_auth_rate_buckets_window_start", "auth_rate_buckets", ["window_start"])
    op.create_table(
        "orders",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("user_id", sa.String(36), sa.ForeignKey("users.id"), nullable=False),
        sa.Column("request_id", sa.String(128), nullable=False),
        sa.Column("payload_hash", sa.String(64), nullable=False),
        sa.Column("status", sa.String(24), nullable=False),
        sa.Column("payment_status", sa.String(24), nullable=False),
        sa.Column("payment_reference", sa.String(160), nullable=False),
        sa.Column("currency", sa.String(3), nullable=False),
        sa.Column("subtotal_paise", sa.BigInteger(), nullable=False),
        sa.Column("shipping_paise", sa.BigInteger(), nullable=False),
        sa.Column("tax_paise", sa.BigInteger(), nullable=False),
        sa.Column("total_paise", sa.BigInteger(), nullable=False),
        sa.Column("shipping_address", sa.JSON(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.UniqueConstraint("user_id", "request_id", name="uq_orders_user_request"),
        sa.CheckConstraint("currency = 'INR'", name="ck_orders_currency"),
        sa.CheckConstraint("subtotal_paise >= 0 AND shipping_paise >= 0 AND tax_paise >= 0 AND total_paise >= 0",
                           name="ck_orders_totals_nonnegative"),
        sa.CheckConstraint("total_paise = subtotal_paise + shipping_paise + tax_paise", name="ck_orders_total_sum"),
    )
    op.create_index("ix_orders_user_created", "orders", ["user_id", "created_at"])
    op.create_table(
        "order_items",
        sa.Column("id", sa.Integer(), primary_key=True, autoincrement=True),
        sa.Column("order_id", sa.String(36), sa.ForeignKey("orders.id", ondelete="CASCADE"), nullable=False),
        sa.Column("position", sa.Integer(), nullable=False),
        sa.Column("product_id", sa.String(80), sa.ForeignKey("products.id"), nullable=False),
        sa.Column("variant_id", sa.String(120), sa.ForeignKey("variants.id"), nullable=False),
        sa.Column("product_name", sa.String(160), nullable=False),
        sa.Column("color", sa.String(80), nullable=False),
        sa.Column("lens_id", sa.String(32), nullable=False),
        sa.Column("quantity", sa.Integer(), nullable=False),
        sa.Column("unit_price_paise", sa.BigInteger(), nullable=False),
        sa.Column("line_total_paise", sa.BigInteger(), nullable=False),
        sa.CheckConstraint("quantity >= 1 AND quantity <= 5", name="ck_order_items_quantity"),
        sa.CheckConstraint("unit_price_paise >= 0", name="ck_order_items_price"),
        sa.CheckConstraint("line_total_paise = unit_price_paise * quantity", name="ck_order_items_sum"),
        sa.UniqueConstraint("order_id", "position", name="uq_order_items_position"),
    )
    op.create_index("ix_order_items_order_id", "order_items", ["order_id"])


def downgrade() -> None:
    # Test/reset only. This deliberately deletes data; never run casually in production.
    for table in ("order_items", "orders", "auth_rate_buckets", "refresh_sessions", "users", "variants", "products"):
        op.drop_table(table)
