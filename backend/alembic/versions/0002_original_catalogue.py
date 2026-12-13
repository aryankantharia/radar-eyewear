"""Preserve original catalogue metadata and order display snapshots.

Revision ID: 0002
Revises: 0001

Existing rows receive safe defaults. This migration does not replace catalogue,
stock, customers, or orders; seed data is insert-only and intended for fresh DBs.
"""
from alembic import op
import sqlalchemy as sa

revision = '0002'
down_revision = '0001'
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column('products', sa.Column('catalogue_position', sa.Integer(), nullable=False, server_default='0'))
    op.add_column('products', sa.Column('brand', sa.String(100), nullable=False, server_default='Radar'))
    op.add_column('products', sa.Column('is_featured', sa.Boolean(), nullable=False, server_default=sa.false()))
    op.add_column('products', sa.Column('is_trending', sa.Boolean(), nullable=False, server_default=sa.false()))
    op.add_column('products', sa.Column('lens_options', sa.JSON(), nullable=False, server_default=sa.text("'[]'")))
    op.add_column('variants', sa.Column('color_tone', sa.String(16), nullable=False, server_default='neutral'))
    op.add_column('variants', sa.Column('position', sa.Integer(), nullable=False, server_default='0'))
    op.add_column('order_items', sa.Column('image', sa.String(2048), nullable=False, server_default=''))
    op.add_column('order_items', sa.Column('lens_name', sa.String(120), nullable=False, server_default=''))


def downgrade() -> None:
    # Column removal is destructive; use only for a deliberate development reset.
    op.drop_column('order_items', 'lens_name')
    op.drop_column('order_items', 'image')
    op.drop_column('variants', 'position')
    op.drop_column('variants', 'color_tone')
    op.drop_column('products', 'lens_options')
    op.drop_column('products', 'is_trending')
    op.drop_column('products', 'is_featured')
    op.drop_column('products', 'brand')
    op.drop_column('products', 'catalogue_position')
