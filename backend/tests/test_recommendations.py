import pytest
from sqlalchemy import select

from app.models import Product, Variant

PROFILE = {'faceShape': 'round', 'faceWidth': 140, 'undertone': 'warm', 'limit': 5}


def test_recommendations_are_ranked_explained_and_deterministic(client, db):
    before = dict(db.execute(select(Variant.id, Variant.stock)).all())
    first = client.post('/api/recommendations', json=PROFILE)
    second = client.post('/api/recommendations', json=PROFILE)
    assert first.status_code == 200
    assert first.json() == second.json()
    results = first.json()['recommendations']
    assert len(results) == 5
    assert [item['score'] for item in results] == sorted([item['score'] for item in results], reverse=True)
    assert all(0 <= item['score'] <= 100 and item['reasons'] for item in results)
    assert dict(db.execute(select(Variant.id, Variant.stock)).all()) == before


def test_recommendations_hide_inactive_and_out_of_stock_products(client, db):
    harper = db.get(Product, 'harper-round')
    for variant in harper.variants:
        variant.stock = 0
    other = db.get(Product, 'nolan-square')
    other.is_active = False
    db.commit()
    response = client.post('/api/recommendations', json={**PROFILE, 'limit': 20})
    ids = {item['product']['id'] for item in response.json()['recommendations']}
    assert 'harper-round' not in ids
    assert 'nolan-square' not in ids
    assert len(ids) == 20


def test_recommendations_reject_extra_face_data_and_invalid_inputs(client):
    for changes in [
        {'faceShape': 'unknown'}, {'faceWidth': 99}, {'faceWidth': 191},
        {'faceWidth': True}, {'faceWidth': '140'}, {'undertone': 'unknown'},
        {'limit': 0}, {'limit': 33}, {'limit': True},
        {'image': 'base64-face-image'}, {'landmarks': [1, 2, 3]},
    ]:
        response = client.post('/api/recommendations', json={**PROFILE, **changes})
        assert response.status_code == 422
        assert set(response.json()) == {'code', 'message', 'details'}


def test_recommendation_breakdown_matches_original_rule_weights(client):
    response = client.post('/api/recommendations', json={**PROFILE, 'faceWidth': 132, 'limit': 32})
    assert response.status_code == 200
    results = response.json()['recommendations']
    assert len(results) == 32
    harper = next(item for item in results if item['product']['id'] == 'harper-round')
    assert harper['fitRating'] == 'Great'
    assert harper['recommendedVariantId'] == 'harper-round-tortoise'
    assert harper['breakdown'] == {
        'shape': 10 / 45 * 35, 'fit': 25, 'colour': 20, 'history': 7.5, 'popularity': 4.7,
    }
    assert harper['score'] == harper['matchScore'] == 65
    assert client.post('/api/recommendations', json={**PROFILE, 'faceWidth': 190}).status_code == 200


def test_recommendation_uses_color_tone_not_color_label(client, db):
    variant = db.get(Variant, 'harper-round-tortoise')
    variant.color = 'A descriptive custom finish'
    variant.color_tone = 'warm'
    db.commit()
    results = client.post('/api/recommendations', json={**PROFILE, 'limit': 32}).json()['recommendations']
    harper = next(item for item in results if item['product']['id'] == 'harper-round')
    assert harper['recommendedVariantId'] == variant.id
    assert harper['breakdown']['colour'] == 20


def test_recommendation_history_hints_are_transient_and_change_history_component(client):
    results = client.post('/api/recommendations', json={
        **PROFILE, 'limit': 32, 'purchasedProductIds': ['harper-round'],
    }).json()['recommendations']
    harper = next(item for item in results if item['product']['id'] == 'harper-round')
    nell = next(item for item in results if item['product']['id'] == 'nell-round-petite')
    assert harper['breakdown']['history'] == 0
    assert nell['breakdown']['history'] == 15
    clean = client.post('/api/recommendations', json={**PROFILE, 'limit': 32}).json()['recommendations']
    assert all(item['breakdown']['history'] == 7.5 for item in clean)
    assert client.post('/api/recommendations', json={**PROFILE, 'purchasedProductIds': ['x'] * 101}).status_code == 422


@pytest.mark.parametrize(('shape', 'expected_ids'), [
    ('round', ['sutton-rectangle', 'nolan-square', 'dax-square-steel']),
    ('square', ['harper-round', 'finch-rimless', 'sable-round-wire']),
    ('oval', ['sutton-rectangle', 'arlo-aviator-titanium', 'nolan-square']),
    ('heart', ['harper-round', 'finch-rimless', 'sable-round-wire']),
    ('diamond', ['finch-rimless', 'reeve-cat-eye-sharp', 'lark-cat-eye-oversized']),
    ('oblong', ['harper-round', 'arlo-aviator-titanium', 'sable-round-wire']),
])
def test_original_engine_golden_rankings(client, shape, expected_ids):
    # These expected results were obtained from the supplied original SQLite engine.
    results = client.post('/api/recommendations', json={
        **PROFILE, 'faceShape': shape, 'faceWidth': 132, 'limit': 3,
    }).json()['recommendations']
    assert [item['product']['id'] for item in results] == expected_ids
    assert [item['matchScore'] for item in results] == [92, 92, 92]
    assert all(item['fitRating'] == 'Great' for item in results)
