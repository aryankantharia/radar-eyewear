"""Mock payment boundary. No real money moves in this application.

The checkout transaction may call this provider only because it is local and pure.
A real provider needs a persisted payment intent, webhook verification and a stock
reservation workflow; never replace this method with an HTTP capture call in place.
"""

from dataclasses import dataclass
from typing import Protocol

from app.errors import APIError


@dataclass(frozen=True)
class PaymentResult:
    reference: str
    status: str


class PaymentProvider(Protocol):
    def charge(
        self, *, order_id: str, amount_paise: int, currency: str, token: str
    ) -> PaymentResult: ...


class MockPaymentProvider:
    """Deterministic, local-only provider for development and repeatable tests."""

    def charge(
        self, *, order_id: str, amount_paise: int, currency: str, token: str
    ) -> PaymentResult:
        if currency != "INR" or amount_paise <= 0:
            raise APIError(422, "INVALID_PAYMENT", "Payment requires a positive INR amount")
        if token == "demo_decline":
            raise APIError(402, "PAYMENT_DECLINED", "The mock payment was declined")
        if token != "demo_success":
            raise APIError(422, "INVALID_PAYMENT_TOKEN", "Use a supported mock payment token")
        return PaymentResult(reference=f"mock_{order_id}", status="paid")
