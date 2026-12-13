"""Role-protected catalogue administration, with soft deletion to preserve orders."""

from typing import Annotated, Literal

from fastapi import APIRouter, Depends, Query, Response, status
from pydantic import Field, field_validator, model_validator
from sqlalchemy import func, inspect, select, text, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, selectinload

from app.auth import admin_user
from app.database import get_db
from app.errors import APIError
from app.models import Order, Product, Variant
from app.schemas import APIModel
from app.services.catalogue import (
    CataloguePage,
    Gender,
    LensOptionOut,
    ProductEnvelope,
    Shape,
    get_product,
    list_products,
    product_out,
)
from app.services.orders import (
    OrderOut,
    OrderPage,
    OrderResponse,
    order_out,
)

router = APIRouter(prefix='/api/admin', tags=['admin'], dependencies=[Depends(admin_user)])
Slug = Annotated[str, Field(min_length=1, max_length=80, pattern=r'^[a-z0-9]+(?:-[a-z0-9]+)*$')]
Paise = Annotated[int, Field(strict=True, ge=1, le=1000000000)]
Stock = Annotated[int, Field(strict=True, ge=0, le=1000000)]
Image = Annotated[str, Field(min_length=1, max_length=2048, pattern=r'^(https?://|/)')]
Color = Annotated[str, Field(min_length=1, max_length=80)]
Hex = Annotated[str, Field(pattern=r'^#[0-9a-fA-F]{6}$')]


class VariantCreate(APIModel):
    id: Slug
    color: Color
    hex: Hex
    color_tone: Literal['warm', 'cool', 'neutral'] = 'neutral'
    position: Annotated[int, Field(strict=True, ge=0, le=1000000)] = 0
    sku: Annotated[str, Field(min_length=1, max_length=100, pattern=r'^[A-Za-z0-9._-]+$')]
    stock: Stock = 0
    is_active: Annotated[bool, Field(strict=True)] = True


class ProductCreate(APIModel):
    id: Slug
    name: Annotated[str, Field(min_length=1, max_length=160)]
    brand: Annotated[str, Field(min_length=1, max_length=100)] = 'Radar'
    is_featured: Annotated[bool, Field(strict=True)] = False
    is_trending: Annotated[bool, Field(strict=True)] = False
    lens_options: list[LensOptionOut] = Field(default_factory=lambda: [LensOptionOut(
        id='standard', name='Standard clear', description='Anti-scratch coated clear lenses', price_paise=0,
    )], min_length=1, max_length=20)
    description: Annotated[str, Field(min_length=1, max_length=4000)]
    shape: Shape
    gender: Gender
    price_paise: Paise
    image: Image
    images: list[Image] = Field(default_factory=list, max_length=12)
    rating: Annotated[float, Field(strict=True, ge=0, le=5, allow_inf_nan=False)] = 0
    review_count: Annotated[int, Field(strict=True, ge=0, le=10000000)] = 0
    frame_width_mm: Annotated[int, Field(strict=True, ge=100, le=180)]
    material: Annotated[str, Field(min_length=1, max_length=80)]
    tags: list[Annotated[str, Field(min_length=1, max_length=40)]] = Field(default_factory=list, max_length=20)
    is_active: Annotated[bool, Field(strict=True)] = True
    variants: list[VariantCreate] = Field(min_length=1, max_length=30)

    @field_validator('lens_options')
    @classmethod
    def unique_lenses(cls, value):
        if len({lens.id for lens in value}) != len(value):
            raise ValueError('Lens option IDs must be unique.')
        return value

    @model_validator(mode='after')
    def unique_variants(self) -> 'ProductCreate':
        if len({v.id for v in self.variants}) != len(self.variants):
            raise ValueError('Variant IDs must be unique.')
        if len({v.sku for v in self.variants}) != len(self.variants):
            raise ValueError('Variant SKUs must be unique.')
        return self


class NonNullPatch(APIModel):
    @model_validator(mode='before')
    @classmethod
    def reject_nulls(cls, value):
        if isinstance(value, dict) and any(v is None for v in value.values()):
            raise ValueError('Patch fields cannot be null; omit unchanged fields.')
        if isinstance(value, dict) and not value:
            raise ValueError('Provide at least one field to update.')
        return value


class ProductPatch(NonNullPatch):
    brand: Annotated[str, Field(min_length=1, max_length=100)] | None = None
    is_featured: Annotated[bool, Field(strict=True)] | None = None
    is_trending: Annotated[bool, Field(strict=True)] | None = None
    lens_options: list[LensOptionOut] | None = Field(default=None, min_length=1, max_length=20)

    @field_validator('lens_options')
    @classmethod
    def unique_lenses(cls, value):
        if value is not None and len({lens.id for lens in value}) != len(value):
            raise ValueError('Lens option IDs must be unique.')
        return value

    name: Annotated[str, Field(min_length=1, max_length=160)] | None = None
    description: Annotated[str, Field(min_length=1, max_length=4000)] | None = None
    shape: Shape | None = None
    gender: Gender | None = None
    price_paise: Paise | None = None
    image: Image | None = None
    images: list[Image] | None = Field(default=None, max_length=12)
    rating: Annotated[float, Field(strict=True, ge=0, le=5, allow_inf_nan=False)] | None = None
    review_count: Annotated[int, Field(strict=True, ge=0, le=10000000)] | None = None
    frame_width_mm: Annotated[int, Field(strict=True, ge=100, le=180)] | None = None
    material: Annotated[str, Field(min_length=1, max_length=80)] | None = None
    tags: list[Annotated[str, Field(min_length=1, max_length=40)]] | None = Field(default=None, max_length=20)
    is_active: Annotated[bool, Field(strict=True)] | None = None


class VariantPatch(NonNullPatch):
    color_tone: Literal['warm', 'cool', 'neutral'] | None = None
    position: Annotated[int, Field(strict=True, ge=0, le=1000000)] | None = None
    stock: Stock | None = None
    color: Color | None = None
    hex: Hex | None = None
    is_active: Annotated[bool, Field(strict=True)] | None = None


def commit_catalogue(db: Session) -> None:
    try:
        db.commit()
    except IntegrityError as error:
        db.rollback()
        raise APIError(409, 'CATALOGUE_CONFLICT', 'Product ID, variant ID or SKU already exists, or data violates a constraint.') from error


def product_for_update(db: Session, product_id: str) -> Product:
    product = db.scalar(select(Product).where(Product.id == product_id).with_for_update())
    if product is None:
        raise APIError(404, 'PRODUCT_NOT_FOUND', 'Product not found.')
    return product


@router.get('/products', response_model=CataloguePage)
def admin_products(
    db: Annotated[Session, Depends(get_db)],
    page: Annotated[int, Query(ge=1, le=1000000)] = 1,
    page_size: Annotated[int, Query(alias='pageSize', ge=1, le=100)] = 12,
) -> CataloguePage:
    return list_products(db, page=page, page_size=page_size, include_inactive=True)


@router.post('/products', response_model=ProductEnvelope, status_code=status.HTTP_201_CREATED)
def create_product(payload: ProductCreate, db: Annotated[Session, Depends(get_db)]) -> ProductEnvelope:
    data = payload.model_dump(exclude={'variants'})
    data['lens_options'] = [option.model_dump(by_alias=True) for option in payload.lens_options]
    product = Product(**data)
    product.variants = [Variant(**variant.model_dump()) for variant in payload.variants]
    db.add(product)
    commit_catalogue(db)
    return ProductEnvelope(product=product_out(product, include_inactive=True))


@router.patch('/products/{product_id}', response_model=ProductEnvelope)
def update_product(product_id: str, payload: ProductPatch, db: Annotated[Session, Depends(get_db)]) -> ProductEnvelope:
    product = product_for_update(db, product_id)
    data = payload.model_dump(exclude_unset=True)
    if 'lens_options' in data:
        data['lens_options'] = [option.model_dump(by_alias=True) for option in payload.lens_options]
    for field, value in data.items():
        setattr(product, field, value)
    commit_catalogue(db)
    return ProductEnvelope(product=product_out(product, include_inactive=True))


@router.delete('/products/{product_id}', status_code=status.HTTP_204_NO_CONTENT)
def delete_product(product_id: str, db: Annotated[Session, Depends(get_db)]) -> Response:
    product = product_for_update(db, product_id)
    product.is_active = False
    commit_catalogue(db)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post('/products/{product_id}/variants', response_model=ProductEnvelope, status_code=status.HTTP_201_CREATED)
def create_variant(product_id: str, payload: VariantCreate, db: Annotated[Session, Depends(get_db)]) -> ProductEnvelope:
    product = product_for_update(db, product_id)
    product.variants.append(Variant(**payload.model_dump()))
    commit_catalogue(db)
    return ProductEnvelope(product=product_out(product, include_inactive=True))


@router.patch('/variants/{variant_id}', response_model=ProductEnvelope)
def update_variant(variant_id: str, payload: VariantPatch, db: Annotated[Session, Depends(get_db)]) -> ProductEnvelope:
    variant = db.scalar(select(Variant).where(Variant.id == variant_id).with_for_update())
    if variant is None:
        raise APIError(404, 'VARIANT_NOT_FOUND', 'Variant not found.')
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(variant, field, value)
    product_id = variant.product_id
    commit_catalogue(db)
    return ProductEnvelope(product=product_out(get_product(db, product_id, include_inactive=True), include_inactive=True))


class OrderStatusPatch(APIModel):
    status: Literal['confirmed', 'processing', 'shipped', 'delivered', 'cancelled']


class AdminStats(APIModel):
    total_revenue_paise: int
    total_orders: int
    total_products: int
    active_products: int
    low_stock_variants: int
    recent_orders: list[OrderOut]


@router.get('/orders', response_model=OrderPage)
def admin_orders(
    db: Annotated[Session, Depends(get_db)],
    page: Annotated[int, Query(ge=1, le=1000000)] = 1,
    page_size: Annotated[int, Query(alias='pageSize', ge=1, le=100)] = 20,
    status_filter: Annotated[str | None, Query(alias='status')] = None,
) -> OrderPage:
    stmt = select(Order).options(selectinload(Order.items)).order_by(Order.created_at.desc())
    count_stmt = select(func.count(Order.id))
    if status_filter:
        stmt = stmt.where(Order.status == status_filter)
        count_stmt = count_stmt.where(Order.status == status_filter)
    total = db.scalar(count_stmt) or 0
    orders = db.scalars(stmt.offset((page - 1) * page_size).limit(page_size)).all()
    total_pages = max(1, (total + page_size - 1) // page_size)
    return OrderPage(
        orders=[order_out(o) for o in orders],
        total=total,
        page=page,
        page_size=page_size,
        total_pages=total_pages,
    )


@router.patch('/orders/{order_id}', response_model=OrderResponse)
def admin_update_order_status(
    order_id: str,
    payload: OrderStatusPatch,
    db: Annotated[Session, Depends(get_db)],
) -> OrderResponse:
    order = db.scalar(
        select(Order).where(Order.id == order_id).options(selectinload(Order.items)).with_for_update()
    )
    if order is None:
        raise APIError(404, 'ORDER_NOT_FOUND', 'Order not found.')

    prev_status = order.status
    next_status = payload.status
    if prev_status != 'cancelled' and next_status == 'cancelled' and order.payment_status == 'paid':
        for item in order.items:
            db.execute(
                update(Variant)
                .where(Variant.id == item.variant_id)
                .values(stock=Variant.stock + item.quantity)
                .execution_options(synchronize_session=False)
            )
    elif prev_status == 'cancelled' and next_status != 'cancelled' and order.payment_status == 'paid':
        for item in order.items:
            changed = db.execute(
                update(Variant)
                .where(Variant.id == item.variant_id, Variant.stock >= item.quantity)
                .values(stock=Variant.stock - item.quantity)
                .execution_options(synchronize_session=False)
            )
            if changed.rowcount != 1:
                raise APIError(409, 'INSUFFICIENT_STOCK', f'Insufficient stock to uncancel {item.product_name}.')

    order.status = next_status
    commit_catalogue(db)
    return OrderResponse(order=order_out(order))


@router.get('/stats', response_model=AdminStats)
def admin_stats(db: Annotated[Session, Depends(get_db)]) -> AdminStats:
    total_revenue_paise = db.scalar(
        select(func.coalesce(func.sum(Order.total_paise), 0)).where(Order.payment_status == 'paid')
    ) or 0
    total_orders = db.scalar(select(func.count(Order.id))) or 0
    total_products = db.scalar(select(func.count(Product.id))) or 0
    active_products = db.scalar(select(func.count(Product.id)).where(Product.is_active.is_(True))) or 0
    low_stock = db.scalar(
        select(func.count(Variant.id)).where(Variant.stock <= 5, Variant.is_active.is_(True))
    ) or 0
    recent = db.scalars(
        select(Order).options(selectinload(Order.items)).order_by(Order.created_at.desc()).limit(5)
    ).all()
    return AdminStats(
        total_revenue_paise=int(total_revenue_paise),
        total_orders=total_orders,
        total_products=total_products,
        active_products=active_products,
        low_stock_variants=low_stock,
        recent_orders=[order_out(o) for o in recent],
    )


ALLOWED_DB_TABLES = (
    'products',
    'variants',
    'users',
    'orders',
    'order_items',
    'refresh_sessions',
)
EDITABLE_DB_TABLES = {'products', 'variants', 'orders'}
REDACTED_DB_COLUMNS = {'password_hash', 'token_hash'}


class DbColumnMeta(APIModel):
    name: str
    type: str
    nullable: bool
    primary_key: bool
    editable: bool


class DbTableSummary(APIModel):
    name: str
    row_count: int
    columns: list[str]
    column_meta: list[DbColumnMeta]
    editable: bool


class DbTablesOut(APIModel):
    dialect: str
    tables: list[DbTableSummary]


class DbTableRowsOut(APIModel):
    dialect: str
    table: str
    primary_key: str | None
    editable: bool
    columns: list[str]
    column_meta: list[DbColumnMeta]
    rows: list[dict[str, object | None]]
    total: int
    page: int
    page_size: int
    total_pages: int


class DbRowPatch(APIModel):
    updates: dict[str, object | None]


def _inspect_table_columns(inspector, table_name: str) -> tuple[list[str], list[DbColumnMeta], str | None]:
    pk_cols = set(inspector.get_pk_constraint(table_name).get('constrained_columns') or [])
    primary_key = next(iter(pk_cols), None)
    editable_table = table_name in EDITABLE_DB_TABLES
    cols: list[str] = []
    meta: list[DbColumnMeta] = []
    for col in inspector.get_columns(table_name):
        name = col['name']
        if name in REDACTED_DB_COLUMNS:
            continue
        is_pk = name in pk_cols
        cols.append(name)
        meta.append(
            DbColumnMeta(
                name=name,
                type=str(col['type']),
                nullable=bool(col.get('nullable', True)),
                primary_key=is_pk,
                editable=editable_table and not is_pk and name not in {'created_at', 'updated_at'},
            )
        )
    return cols, meta, primary_key


@router.get('/db/tables', response_model=DbTablesOut)
def admin_db_tables(db: Annotated[Session, Depends(get_db)]) -> DbTablesOut:
    bind = db.get_bind()
    inspector = inspect(bind)
    existing = set(inspector.get_table_names())
    summaries: list[DbTableSummary] = []
    for table in ALLOWED_DB_TABLES:
        if table not in existing:
            continue
        cols, meta, _ = _inspect_table_columns(inspector, table)
        count = int(db.execute(text(f'SELECT COUNT(*) FROM "{table}"')).scalar() or 0)
        summaries.append(
            DbTableSummary(
                name=table,
                row_count=count,
                columns=cols,
                column_meta=meta,
                editable=table in EDITABLE_DB_TABLES,
            )
        )
    return DbTablesOut(dialect=bind.dialect.name, tables=summaries)


@router.get('/db/table/{table_name}', response_model=DbTableRowsOut)
def admin_db_table_rows(
    table_name: str,
    db: Annotated[Session, Depends(get_db)],
    page: Annotated[int, Query(ge=1, le=100000)] = 1,
    page_size: Annotated[int, Query(alias='pageSize', ge=1, le=100)] = 25,
    sort_by: Annotated[str | None, Query(alias='sortBy')] = None,
    sort_dir: Annotated[Literal['asc', 'desc'], Query(alias='sortDir')] = 'asc',
    q: Annotated[str | None, Query(max_length=120)] = None,
) -> DbTableRowsOut:
    if table_name not in ALLOWED_DB_TABLES:
        raise APIError(404, 'TABLE_NOT_FOUND', 'Unknown or restricted database table.')
    bind = db.get_bind()
    inspector = inspect(bind)
    if table_name not in set(inspector.get_table_names()):
        raise APIError(404, 'TABLE_NOT_FOUND', 'Table does not exist.')
    cols, meta, primary_key = _inspect_table_columns(inspector, table_name)
    quoted_cols = ', '.join(f'"{c}"' for c in cols)

    where_sql = ''
    params: dict[str, object] = {}
    if q and q.strip():
        like_clauses = ' OR '.join(f'LOWER(CAST("{c}" AS TEXT)) LIKE :q' for c in cols)
        where_sql = f' WHERE ({like_clauses})'
        params['q'] = f'%{q.strip().lower()}%'

    order_sql = ''
    if sort_by and sort_by in cols:
        direction = 'DESC' if sort_dir == 'desc' else 'ASC'
        order_sql = f' ORDER BY "{sort_by}" {direction}'

    total = int(db.execute(text(f'SELECT COUNT(*) FROM "{table_name}"{where_sql}'), params).scalar() or 0)
    offset = (page - 1) * page_size
    result = db.execute(
        text(f'SELECT {quoted_cols} FROM "{table_name}"{where_sql}{order_sql} LIMIT :limit OFFSET :offset'),
        {**params, 'limit': page_size, 'offset': offset},
    )
    rows: list[dict[str, object | None]] = []
    for row in result.mappings():
        clean: dict[str, object | None] = {}
        for k, v in row.items():
            clean[k] = v if isinstance(v, (str, int, float, bool)) or v is None else str(v)
        rows.append(clean)
    total_pages = max(1, (total + page_size - 1) // page_size)
    return DbTableRowsOut(
        dialect=bind.dialect.name,
        table=table_name,
        primary_key=primary_key,
        editable=table_name in EDITABLE_DB_TABLES,
        columns=cols,
        column_meta=meta,
        rows=rows,
        total=total,
        page=page,
        page_size=page_size,
        total_pages=total_pages,
    )


@router.patch('/db/table/{table_name}/{row_id}')
def admin_db_update_row(
    table_name: str,
    row_id: str,
    payload: DbRowPatch,
    db: Annotated[Session, Depends(get_db)],
) -> dict[str, bool]:
    if table_name not in EDITABLE_DB_TABLES:
        raise APIError(403, 'TABLE_READ_ONLY', 'This table is read-only in the database studio.')
    inspector = inspect(db.get_bind())
    if table_name not in set(inspector.get_table_names()):
        raise APIError(404, 'TABLE_NOT_FOUND', 'Table does not exist.')
    cols, meta, primary_key = _inspect_table_columns(inspector, table_name)
    if not primary_key:
        raise APIError(400, 'NO_PRIMARY_KEY', 'Table has no primary key for row updates.')
    editable_cols = {m.name for m in meta if m.editable}
    clean_updates = {k: v for k, v in payload.updates.items() if k in editable_cols and k in cols}
    if not clean_updates:
        raise APIError(400, 'NO_VALID_COLUMNS', 'No editable columns were provided.')

    set_clause = ', '.join(f'"{col}" = :val_{i}' for i, col in enumerate(clean_updates.keys()))
    params: dict[str, object | None] = {f'val_{i}': val for i, val in enumerate(clean_updates.values())}
    params['pk_id'] = int(row_id) if row_id.isdigit() and primary_key == 'id' and table_name == 'users' else row_id
    res = db.execute(
        text(f'UPDATE "{table_name}" SET {set_clause} WHERE "{primary_key}" = :pk_id'),
        params,
    )
    if res.rowcount == 0:
        raise APIError(404, 'ROW_NOT_FOUND', 'Record not found.')
    commit_catalogue(db)
    return {'updated': True}

