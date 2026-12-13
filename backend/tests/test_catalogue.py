from sqlalchemy import func, select

from app.models import Product, Variant
from app.seed import seed_database


def test_catalogue_pagination_and_wire_contract(client):
    response = client.get('/api/products', params={'pageSize': 7, 'page': 2})
    assert response.status_code == 200
    data = response.json()
    assert data['total'] == 32
    assert data['page'] == 2
    assert data['pageSize'] == 7
    assert data['totalPages'] == 5
    assert len(data['products']) == 7
    product = data['products'][0]
    assert product['currency'] == 'INR'
    assert isinstance(product['pricePaise'], int)
    assert product['price'] == product['pricePaise'] / 100
    assert len(product['variants']) == 3
    assert all(v['productId'] == product['id'] for v in product['variants'])


def test_filters_and_allowlisted_sort(client):
    response = client.get('/api/products', params={
        'shape': 'round', 'gender': 'unisex', 'minPrice': '5000.00',
        'maxPrice': '15000', 'sort': 'price_asc', 'pageSize': 100,
    })
    assert response.status_code == 200
    products = response.json()['products']
    assert products
    assert all(p['shape'] == 'round' and p['gender'] == 'unisex' for p in products)
    assert all(500000 <= p['pricePaise'] <= 1500000 for p in products)
    assert [p['pricePaise'] for p in products] == sorted(p['pricePaise'] for p in products)
    assert client.get('/api/products', params={'sort': 'price; DROP TABLE products'}).status_code == 422


def test_search_is_literal_and_parameterized(client):
    assert client.get('/api/products', params={'q': 'hArPeR'}).json()['total'] == 1
    for query in ['%', '_', "' OR 1=1 --"]:
        assert client.get('/api/products', params={'q': query}).json()['total'] == 0
    assert client.get('/api/products').json()['total'] == 32


def test_price_filters_preserve_paise(client):
    data = client.get('/api/products', params={'minPrice': '14208', 'maxPrice': '14208.00'}).json()
    assert {p['id'] for p in data['products']} == {'harper-round', 'ivy-cat-eye'}
    for query in [
        {'minPrice': '1.001'}, {'minPrice': '1.000'}, {'minPrice': '-1'},
        {'minPrice': 'NaN'}, {'maxPrice': 'Infinity'},
        {'minPrice': '100', 'maxPrice': '99.99'},
    ]:
        response = client.get('/api/products', params=query)
        assert response.status_code == 422
        assert set(response.json()) == {'code', 'message', 'details'}


def test_pagination_bounds_and_missing_product(client):
    for params in [{'page': 0}, {'pageSize': 101}, {'pageSize': -1}]:
        assert client.get('/api/products', params=params).status_code == 422
    assert client.get('/api/products', params={'page': 100}).json()['products'] == []
    assert client.get('/api/products/missing-product').status_code == 404
    assert client.get('/api/products/harper-round').json()['product']['pricePaise'] == 1420800


def test_public_catalogue_hides_inactive_records(client, db):
    product = db.get(Product, 'harper-round')
    product.is_active = False
    db.commit()
    assert client.get('/api/products/harper-round').status_code == 404
    assert client.get('/api/products').json()['total'] == 31


def test_inactive_variants_are_hidden(client, db):
    product = db.get(Product, 'harper-round')
    for variant in product.variants:
        variant.is_active = False
    db.commit()
    assert client.get('/api/products/harper-round').status_code == 404
    assert client.get('/api/products').json()['total'] == 31


def test_seed_is_insert_only_and_preserves_stock(db):
    product = db.get(Product, 'harper-round')
    product.price_paise = 123456
    variant = db.get(Variant, 'harper-round-tortoise')
    variant.stock = 3
    db.commit()
    assert seed_database(db) == (0, 0)
    db.commit()
    assert db.get(Product, 'harper-round').price_paise == 123456
    assert db.get(Variant, 'harper-round-tortoise').stock == 3
    assert db.scalar(select(func.count()).select_from(Product)) == 32
    assert db.scalar(select(func.count()).select_from(Variant)) == 96


def test_original_catalogue_metadata_and_variant_order(client):
    product = client.get('/api/products/harper-round').json()['product']
    assert product['brand'] == 'Ridgeline'
    assert product['isFeatured'] is True
    assert product['isTrending'] is False
    assert product['image'] == '/models/glasses/previews/round.png'
    assert [variant['id'] for variant in product['variants']] == [
        'harper-round-tortoise', 'harper-round-black', 'harper-round-crystal',
    ]
    assert [variant['colorTone'] for variant in product['variants']] == ['warm', 'cool', 'neutral']
    assert [(lens['id'], lens['pricePaise']) for lens in product['lensOptions']] == [
        ('standard', 0), ('blue-light', 240000), ('photochromic', 432000), ('prescription', 576000),
    ]


def test_original_featured_trending_order_and_boolean_filters(client):
    featured = client.get('/api/products', params={'featured': 'true', 'pageSize': 4}).json()
    assert featured['total'] == 5
    assert [p['id'] for p in featured['products']] == [
        'harper-round', 'sutton-rectangle', 'ivy-cat-eye', 'arlo-aviator-titanium',
    ]
    trending = client.get('/api/products', params={'trending': 'true', 'pageSize': 4}).json()
    assert trending['total'] == 6
    assert [p['id'] for p in trending['products']] == [
        'sable-round-wire', 'nolan-square', 'lark-cat-eye-oversized', 'quinn-aviator',
    ]
    assert client.get('/api/products', params={'featured': 'false', 'pageSize': 100}).json()['total'] == 27


def test_repeated_shape_gender_filters_include_unisex_and_rimless(client):
    response = client.get('/api/products', params=[
        ('shape', 'round'), ('shape', 'rimless'), ('gender', 'women'), ('pageSize', '100'),
    ])
    assert response.status_code == 200
    products = response.json()['products']
    assert products
    assert {p['shape'] for p in products} == {'round', 'rimless'}
    assert all(p['gender'] in {'women', 'unisex'} for p in products)
    assert any(p['gender'] == 'unisex' for p in products)
    assert client.get('/api/products', params=[('shape', 'round'), ('shape', 'invalid')]).status_code == 422
    assert client.get('/api/products', params={'unknown': 'ignored?'}).status_code == 422
    assert client.get('/api/products', params={'q': 'Ridgeline', 'pageSize': 100}).json()['total'] == 17
