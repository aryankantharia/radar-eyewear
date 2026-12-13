"""Read-only catalogue endpoints; rupee filters convert exactly to integer paise."""

from decimal import Decimal
from typing import Annotated

from fastapi import APIRouter, Depends, Query, Request
from sqlalchemy.orm import Session

from app.database import get_db
from app.errors import APIError
from app.services.catalogue import (
    CataloguePage,
    Gender,
    ProductEnvelope,
    Shape,
    Sort,
    get_product,
    list_products,
    product_out,
)

router = APIRouter(prefix='/api', tags=['catalogue'])


@router.get('/products', response_model=CataloguePage)
def products(
    db: Annotated[Session, Depends(get_db)],
    request: Request,
    q: Annotated[str | None, Query(max_length=200)] = None,
    shape: Annotated[list[Shape] | None, Query(max_length=8)] = None,
    gender: Annotated[list[Gender] | None, Query(max_length=3)] = None,
    featured: bool | None = None,
    trending: bool | None = None,
    min_price: Annotated[Decimal | None, Query(alias='minPrice')] = None,
    max_price: Annotated[Decimal | None, Query(alias='maxPrice')] = None,
    sort: Sort = 'featured',
    page: Annotated[int, Query(ge=1, le=1000000)] = 1,
    page_size: Annotated[int, Query(alias='pageSize', ge=1, le=100)] = 12,
) -> CataloguePage:
    allowed = {'q', 'shape', 'gender', 'minPrice', 'maxPrice', 'featured', 'trending', 'sort', 'page', 'pageSize'}
    if not set(request.query_params).issubset(allowed):
        raise APIError(422, 'VALIDATION_ERROR', 'Unknown catalogue filter.')
    return list_products(db, q=q, shape=shape, gender=gender, featured=featured, trending=trending, min_price=min_price,
                         max_price=max_price, sort=sort, page=page, page_size=page_size)


@router.get('/products/{product_id}', response_model=ProductEnvelope)
def product_detail(product_id: str, db: Annotated[Session, Depends(get_db)]) -> ProductEnvelope:
    return ProductEnvelope(product=product_out(get_product(db, product_id)))
