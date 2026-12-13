"""Public catalogue DTOs and parameterized, portable product queries."""

from decimal import Decimal
from typing import Annotated, Literal

from pydantic import Field
from sqlalchemy import String, cast, func, or_, select
from sqlalchemy.orm import Session, selectinload

from app.errors import APIError
from app.models import Product
from app.schemas import APIModel

Shape = Literal['round', 'oval', 'square', 'rectangle', 'cat-eye', 'aviator', 'geometric', 'rimless']
Gender = Literal['men', 'women', 'unisex']
Sort = Literal['featured', 'price_asc', 'price_desc', 'rating', 'newest', 'name']


class LensOptionOut(APIModel):
    id: Annotated[str, Field(min_length=1, max_length=32, pattern=r'^[a-z0-9]+(?:-[a-z0-9]+)*$')]
    name: Annotated[str, Field(min_length=1, max_length=120)]
    description: Annotated[str, Field(min_length=1, max_length=500)]
    price_paise: Annotated[int, Field(strict=True, ge=0, le=1000000000)]


class VariantOut(APIModel):
    id: str
    product_id: str
    color: str
    color_tone: Literal['warm', 'cool', 'neutral']
    hex: str
    sku: str
    stock: int
    is_active: bool


class ProductOut(APIModel):
    id: str
    name: str
    brand: str
    is_featured: bool
    is_trending: bool
    lens_options: list[LensOptionOut]
    description: str
    shape: Shape
    gender: Gender
    price_paise: int
    price: float
    currency: Literal['INR'] = 'INR'
    image: str
    images: list[str]
    rating: float
    review_count: int
    frame_width_mm: int
    material: str
    tags: list[str]
    variants: list[VariantOut]
    is_active: bool


class ProductEnvelope(APIModel):
    product: ProductOut


class CataloguePage(APIModel):
    products: list[ProductOut]
    total: int
    page: int
    page_size: int
    total_pages: int


def product_out(product: Product, include_inactive: bool = False) -> ProductOut:
    return ProductOut(
        id=product.id,
        name=product.name,
        brand=product.brand,
        is_featured=product.is_featured,
        is_trending=product.is_trending,
        lens_options=product.lens_options,
        description=product.description,
        shape=product.shape,
        gender=product.gender,
        price_paise=product.price_paise,
        price=product.price_paise / 100,
        image=product.image,
        images=product.images,
        rating=product.rating,
        review_count=product.review_count,
        frame_width_mm=product.frame_width_mm,
        material=product.material,
        tags=product.tags,
        variants=[
            VariantOut.model_validate(v)
            for v in sorted(product.variants, key=lambda variant: (variant.position, variant.id))
            if include_inactive or v.is_active
        ],
        is_active=product.is_active,
    )


def rupees_to_paise(value: Decimal | None) -> int | None:
    if value is None:
        return None
    if not value.is_finite() or value < 0 or value > Decimal('10000000'):
        raise APIError(422, 'VALIDATION_ERROR', 'Price must be between 0 and 10000000 rupees.')
    if value.as_tuple().exponent < -2:
        raise APIError(422, 'VALIDATION_ERROR', 'Prices may have at most two decimal places.')
    return int(value * 100)


def get_product(session: Session, product_id: str, include_inactive: bool = False) -> Product:
    statement = select(Product).where(Product.id == product_id).options(selectinload(Product.variants))
    if not include_inactive:
        statement = statement.where(Product.is_active.is_(True), Product.variants.any(is_active=True))
    product = session.scalar(statement)
    if product is None:
        raise APIError(404, 'PRODUCT_NOT_FOUND', 'Product not found.')
    return product


def list_products(
    session: Session,
    *,
    q: str | None = None,
    shape: list[Shape] | None = None,
    gender: list[Gender] | None = None,
    featured: bool | None = None,
    trending: bool | None = None,
    min_price: Decimal | None = None,
    max_price: Decimal | None = None,
    sort: Sort = 'featured',
    page: int = 1,
    page_size: int = 12,
    include_inactive: bool = False,
) -> CataloguePage:
    minimum, maximum = rupees_to_paise(min_price), rupees_to_paise(max_price)
    if minimum is not None and maximum is not None and minimum > maximum:
        raise APIError(422, 'VALIDATION_ERROR', 'minPrice must not exceed maxPrice.')
    conditions = []
    if not include_inactive:
        conditions.extend([Product.is_active.is_(True), Product.variants.any(is_active=True)])
    if q:
        # Escape SQL wildcard characters; searching for '%' means a literal percent.
        escaped = q.strip().replace('\\', '\\\\').replace('%', '\\%').replace('_', '\\_')
        pattern = f'%{escaped}%'
        conditions.append(or_(
            Product.name.ilike(pattern, escape='\\'),
            Product.brand.ilike(pattern, escape='\\'),
            cast(Product.tags, String).ilike(pattern, escape='\\'),
            Product.description.ilike(pattern, escape='\\'),
            Product.material.ilike(pattern, escape='\\'),
        ))
    if shape:
        conditions.append(Product.shape.in_(shape))
    if gender:
        # Original gender filters include unisex frames alongside the selection.
        conditions.append(Product.gender.in_(set(gender) | {'unisex'}))
    if featured is not None:
        conditions.append(Product.is_featured.is_(featured))
    if trending is not None:
        conditions.append(Product.is_trending.is_(trending))
    if minimum is not None:
        conditions.append(Product.price_paise >= minimum)
    if maximum is not None:
        conditions.append(Product.price_paise <= maximum)
    ordering = {
        'featured': (Product.is_featured.desc(), Product.catalogue_position.asc()),
        'price_asc': (Product.price_paise.asc(),),
        'price_desc': (Product.price_paise.desc(),),
        'rating': (Product.rating.desc(),),
        'newest': (Product.created_at.desc(),),
        'name': (Product.name.asc(),),
    }
    total = session.scalar(select(func.count()).select_from(Product).where(*conditions)) or 0
    products = session.scalars(
        select(Product).where(*conditions).options(selectinload(Product.variants))
        .order_by(*ordering[sort], Product.id.asc()).offset((page - 1) * page_size).limit(page_size)
    ).all()
    return CataloguePage(
        products=[product_out(product, include_inactive) for product in products],
        total=total,
        page=page,
        page_size=page_size,
        total_pages=(total + page_size - 1) // page_size,
    )
