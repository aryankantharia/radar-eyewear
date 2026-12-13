"""Original transparent styling rules; derived attributes stay in request memory."""

import math
from typing import Annotated, Literal

from fastapi import APIRouter, Depends
from pydantic import Field
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.database import get_db
from app.models import Product, Variant
from app.schemas import APIModel
from app.services.catalogue import ProductOut, product_out

router = APIRouter(prefix='/api/recommendations', tags=['recommendations'])


class RecommendationInput(APIModel):
    face_shape: Literal['oval', 'round', 'square', 'heart', 'diamond', 'oblong']
    face_width: Annotated[float, Field(strict=True, ge=100, le=190, allow_inf_nan=False)]
    undertone: Literal['warm', 'cool', 'neutral']
    limit: Annotated[int, Field(strict=True, ge=1, le=32)] = 12
    purchased_product_ids: list[Annotated[str, Field(min_length=1, max_length=80)]] = Field(
        default_factory=list, max_length=100,
    )


class ScoreBreakdown(APIModel):
    shape: float
    fit: float
    colour: float
    history: float
    popularity: float


class Recommendation(APIModel):
    product: ProductOut
    score: int
    match_score: int
    fit_rating: Literal['Great', 'Okay', 'Tight', 'Loose']
    reasons: list[str]
    recommended_variant_id: str
    breakdown: ScoreBreakdown


class RecommendationResponse(APIModel):
    recommendations: list[Recommendation]


# Styling heuristics and explanations preserved from the original demo engine.
GUIDANCE = {
    'round': ({'square', 'rectangle', 'geometric', 'cat-eye'}, {'round'},
              'angular lines add definition to soft, curved features'),
    'square': ({'round', 'oval', 'cat-eye', 'rimless'}, {'square'},
               'rounded curves soften a strong jawline'),
    'oval': ({'square', 'aviator', 'geometric', 'rectangle', 'cat-eye'}, set(),
             'balanced proportions suit most frame silhouettes'),
    'heart': ({'oval', 'round', 'rimless', 'cat-eye'}, {'aviator'},
              'lighter, bottom-weighted shapes balance a narrower chin'),
    'diamond': ({'cat-eye', 'oval', 'rimless'}, {'geometric'},
                'frames with detail along the brow soften prominent cheekbones'),
    'oblong': ({'round', 'square', 'aviator'}, {'rectangle'},
               'deeper frames with decorative temples shorten a longer face'),
}


@router.post('', response_model=RecommendationResponse)
def recommendations(payload: RecommendationInput, db: Annotated[Session, Depends(get_db)]) -> RecommendationResponse:
    products = db.scalars(
        select(Product).where(
            Product.is_active.is_(True),
            Product.variants.any(Variant.is_active.is_(True)),
        ).options(selectinload(Product.variants))
        .order_by(Product.is_featured.desc(), Product.catalogue_position.asc(), Product.id.asc())
    ).all()
    # Purchase IDs are optional styling hints, never order ownership or pricing input.
    # No submitted profile, image, landmarks, or purchase hints are persisted.
    purchased = set(payload.purchased_product_ids)
    history = [product for product in products if product.id in purchased]
    ranked = []
    best, avoid, explanation = GUIDANCE[payload.face_shape]
    for product in products:
        reasons = []
        shape_points = 45 if product.shape in best else 10 if product.shape in avoid else 28
        if shape_points == 45:
            reasons.append(f'{product.shape.capitalize()} frames pair with {payload.face_shape} faces: {explanation}.')
        elif shape_points == 28:
            reasons.append(f'{product.shape.capitalize()} silhouette offers a versatile, balanced look for {payload.face_shape} faces.')
        available = sorted(
            (variant for variant in product.variants if variant.is_active and variant.stock > 0),
            key=lambda variant: (variant.position, variant.id),
        )
        if not available:
            continue
        exact = next((variant for variant in available if variant.color_tone == payload.undertone), None)
        neutral = next((variant for variant in available if variant.color_tone == 'neutral'), None)
        variant = (neutral if payload.undertone == 'neutral' else exact) or neutral or available[0]
        colour = 20 if payload.undertone == 'neutral' or exact else 12.8 if neutral else 8
        if colour == 20:
            reasons.append('Neutral undertones leave colour choice open.' if payload.undertone == 'neutral'
                           else f'{variant.color} complements a {payload.undertone} undertone.')
        else:
            reasons.append(f'{variant.color} finish provides an expressive contrast against your complexion.')
        delta = product.frame_width_mm - payload.face_width
        fit = 'Great' if -2 <= delta <= 6 else 'Okay' if abs(delta) <= 10 else 'Tight' if delta < 0 else 'Loose'
        fit_points = 25 if fit == 'Great' else 12 if fit == 'Okay' else 4
        if fit == 'Great':
            reasons.append('Frame width closely matches your estimated face width.')
        elif fit == 'Okay':
            reasons.append(f'Frame width ({product.frame_width_mm}mm) provides a relaxed, comfortable fit for your face.')
        history_points = (0 if product.id in purchased else 15 if any(
            previous.shape == product.shape or previous.material == product.material for previous in history
        ) else 7.5)
        if history_points == 15:
            reasons.append('Shares a shape or material with your previous demo purchases.')
        breakdown = ScoreBreakdown(shape=shape_points / 45 * 35, fit=fit_points, colour=colour,
                                   history=history_points, popularity=min(5, max(0, product.rating)))
        match_score = math.floor(sum(breakdown.model_dump().values()) + 0.5)
        ranked.append(Recommendation(
            product=product_out(product), score=match_score, match_score=match_score, fit_rating=fit,
            reasons=reasons[:3] or ['A style option based on your estimated profile.'],
            recommended_variant_id=variant.id, breakdown=breakdown,
        ))
    ranked.sort(key=lambda result: -result.match_score)
    return RecommendationResponse(recommendations=ranked[:payload.limit])
