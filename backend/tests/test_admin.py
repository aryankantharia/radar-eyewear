import pytest

from app.models import Product, Variant


@pytest.fixture
def new_product():
    return {
        'id': 'viva-round', 'name': 'Viva Round', 'description': 'A sample product for the demonstration.',
        'shape': 'round', 'gender': 'unisex', 'pricePaise': 99900,
        'image': '/frames.svg', 'images': ['/frames.svg'], 'rating': 0,
        'reviewCount': 0, 'frameWidthMm': 140, 'material': 'Acetate', 'tags': [],
        'isActive': True,
        'variants': [{'id': 'viva-round-black', 'color': 'Black', 'hex': '#000000',
                      'sku': 'VIVA-BLACK', 'stock': 5, 'isActive': True}],
    }


def test_admin_requires_admin_role(client, customer_headers, new_product):
    assert client.get('/api/admin/products').status_code == 401
    assert client.get('/api/admin/products', headers=customer_headers).status_code == 403
    assert client.post('/api/admin/products', headers=customer_headers, json=new_product).status_code == 403


def test_admin_create_update_variants_and_soft_delete(client, db, admin_headers, new_product):
    created = client.post('/api/admin/products', headers=admin_headers, json=new_product)
    assert created.status_code == 201, created.text
    assert created.json()['product']['pricePaise'] == 99900
    assert client.get('/api/products/viva-round').status_code == 200
    updated = client.patch('/api/admin/products/viva-round', headers=admin_headers, json={'pricePaise': 100000})
    assert updated.status_code == 200
    assert updated.json()['product']['pricePaise'] == 100000
    variant = {'id': 'viva-round-gold', 'color': 'Gold', 'hex': '#D4AF37', 'sku': 'VIVA-GOLD', 'stock': 3}
    response = client.post('/api/admin/products/viva-round/variants', headers=admin_headers, json=variant)
    assert response.status_code == 201
    assert len(response.json()['product']['variants']) == 2
    response = client.patch('/api/admin/variants/viva-round-gold', headers=admin_headers, json={'stock': 8, 'isActive': False})
    assert response.status_code == 200
    assert len(response.json()['product']['variants']) == 2
    assert len(client.get('/api/products/viva-round').json()['product']['variants']) == 1
    assert client.delete('/api/admin/products/viva-round', headers=admin_headers).status_code == 204
    assert client.get('/api/products/viva-round').status_code == 404
    db.expire_all()
    assert db.get(Product, 'viva-round').is_active is False
    assert db.get(Variant, 'viva-round-black') is not None
    data = client.get('/api/admin/products?pageSize=100', headers=admin_headers).json()
    assert any(p['id'] == 'viva-round' and not p['isActive'] for p in data['products'])


def test_admin_conflicts_return_409(client, admin_headers, new_product):
    assert client.post('/api/admin/products', headers=admin_headers, json=new_product).status_code == 201
    duplicate = client.post('/api/admin/products', headers=admin_headers, json=new_product)
    assert duplicate.status_code == 409
    assert set(duplicate.json()) == {'code', 'message', 'details'}
    variant = new_product['variants'][0]
    assert client.post('/api/admin/products/harper-round/variants', headers=admin_headers, json=variant).status_code == 409


@pytest.mark.parametrize('stock', [-1, 1.1, '5', True])
def test_admin_stock_rejects_non_integer_and_negative_values(client, admin_headers, stock):
    response = client.patch('/api/admin/variants/harper-round-tortoise', headers=admin_headers, json={'stock': stock})
    assert response.status_code == 422


@pytest.mark.parametrize('price', [-1, 0, 1.1, '500', True])
def test_admin_price_requires_positive_integer_paise(client, admin_headers, price):
    response = client.patch('/api/admin/products/harper-round', headers=admin_headers, json={'pricePaise': price})
    assert response.status_code == 422


def test_admin_patch_rejects_nulls_unknown_fields_and_empty_patch(client, admin_headers):
    for payload in [{'name': None}, {'price': 42}, {}]:
        assert client.patch('/api/admin/products/harper-round', headers=admin_headers, json=payload).status_code == 422
    assert client.patch('/api/admin/variants/no-such-variant', headers=admin_headers, json={'stock': 2}).status_code == 404


def test_admin_lens_options_are_strict_authoritative_and_unique(client, admin_headers, new_product):
    new_product['lensOptions'] = [
        {'id': 'standard', 'name': 'Standard clear', 'description': 'Clear lenses', 'pricePaise': 0},
        {'id': 'photochromic', 'name': 'Photochromic', 'description': 'Light adaptive', 'pricePaise': 432000},
    ]
    new_product['brand'] = 'Viva'
    new_product['isFeatured'] = True
    new_product['variants'][0]['colorTone'] = 'cool'
    created = client.post('/api/admin/products', headers=admin_headers, json=new_product)
    assert created.status_code == 201, created.text
    product = created.json()['product']
    assert product['brand'] == 'Viva' and product['isFeatured'] is True
    assert product['lensOptions'][1]['pricePaise'] == 432000
    assert product['variants'][0]['colorTone'] == 'cool'
    for price in [True, '432000', 432000.1, -1]:
        lenses = [{**new_product['lensOptions'][0], 'pricePaise': price}]
        response = client.patch('/api/admin/products/viva-round', headers=admin_headers, json={'lensOptions': lenses})
        assert response.status_code == 422
    duplicate = [new_product['lensOptions'][0], new_product['lensOptions'][0]]
    for lenses in [[], duplicate]:
        assert client.patch('/api/admin/products/viva-round', headers=admin_headers, json={'lensOptions': lenses}).status_code == 422
    updated = client.patch('/api/admin/products/viva-round', headers=admin_headers, json={
        'lensOptions': [{**new_product['lensOptions'][0], 'pricePaise': 100}],
    })
    assert updated.status_code == 200
    assert updated.json()['product']['lensOptions'][0]['pricePaise'] == 100
