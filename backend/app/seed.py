"""Insert catalogue records without replacing existing inventory or details."""

import json
from pathlib import Path

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.config import Settings
from app.database import make_engine, make_session_factory
from app.models import Product, Variant

SEED_PATH = Path(__file__).resolve().parents[1] / 'seed_data' / 'products.json'
SHOWCASE_PATH = Path(__file__).resolve().parents[1] / 'seed_data' / 'showcase_products.json'


def seed_database(session: Session, include_showcase: bool = False) -> tuple[int, int]:
    """Flush insert-only catalogue data; the caller owns commit and rollback."""
    records = json.loads(SEED_PATH.read_text(encoding='utf-8'))
    if include_showcase and SHOWCASE_PATH.exists():
        records = records + json.loads(SHOWCASE_PATH.read_text(encoding='utf-8'))

    existing_products = set(session.scalars(select(Product.id)).all())
    existing_variants = set(session.scalars(select(Variant.id)).all())
    existing_skus = set(session.scalars(select(Variant.sku)).all())
    product_count = variant_count = 0

    for record in records:
        data = {key: value for key, value in record.items() if key != 'variants'}
        if data['id'] not in existing_products:
            session.add(Product(**data))
            existing_products.add(data['id'])
            product_count += 1
    session.flush()

    for record in records:
        for variant in record['variants']:
            if variant['id'] in existing_variants or variant['sku'] in existing_skus:
                continue
            session.add(Variant(product_id=record['id'], **variant))
            existing_variants.add(variant['id'])
            existing_skus.add(variant['sku'])
            variant_count += 1
    session.flush()
    return product_count, variant_count


def main() -> None:
    settings = Settings()
    engine = make_engine(settings.database_url)
    try:
        with make_session_factory(engine)() as session:
            products, variants = seed_database(session, include_showcase=True)
            session.commit()
        print(f'Inserted {products} products and {variants} variants. Existing records were preserved.')
    finally:
        engine.dispose()


if __name__ == '__main__':
    main()
