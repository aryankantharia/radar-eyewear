"""Authenticated checkout and owner-only order history endpoints."""

from typing import Annotated

from fastapi import APIRouter, Depends, Header, Query, Request, Response
from sqlalchemy.orm import Session

from app.auth import current_user
from app.database import get_db
from app.models import User
from app.payments import MockPaymentProvider
from app.services.orders import (
    OrderInput,
    OrderPage,
    OrderResponse,
    create_order,
    get_order,
    list_orders,
    resolve_request_id,
)

router = APIRouter(prefix="/api/orders", tags=["orders"])


@router.post("", response_model=OrderResponse, status_code=201)
def checkout(
    payload: OrderInput,
    request: Request,
    response: Response,
    user: Annotated[User, Depends(current_user)],
    idempotency_key: Annotated[str | None, Header(alias="Idempotency-Key")] = None,
) -> OrderResponse:
    request_id = resolve_request_id(payload, idempotency_key)
    provider = getattr(request.app.state, "payment_provider", None) or MockPaymentProvider()
    order, created = create_order(
        request.app.state.session_factory, request.app.state.settings,
        provider, user.id, request_id, payload,
    )
    response.status_code = 201 if created else 200
    return OrderResponse(order=order)


@router.get("", response_model=OrderPage)
def history(
    user: Annotated[User, Depends(current_user)],
    db: Annotated[Session, Depends(get_db)],
    page: Annotated[int, Query(ge=1, le=1000000)] = 1,
    page_size: Annotated[int, Query(alias="pageSize", ge=1, le=100)] = 12,
) -> OrderPage:
    return list_orders(db, user.id, page, page_size)


@router.get("/{order_id}", response_model=OrderResponse)
def detail(
    order_id: str,
    user: Annotated[User, Depends(current_user)],
    db: Annotated[Session, Depends(get_db)],
) -> OrderResponse:
    return OrderResponse(order=get_order(db, user.id, order_id))
