"""Original catalogue fidelity checks runnable with the standard library alone."""
import hashlib
import json
import re
import unittest
from pathlib import Path

SEED = Path(__file__).resolve().parents[1] / 'seed_data' / 'products.json'
ORIGINAL_SHA256 = '0a2998365464c25d3014ffe568ddbe16672b99bb0c408ae15bb3a790ce116157'


class SeedIntegrityTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.products = json.loads(SEED.read_text(encoding='utf-8'))

    def test_unique_original_catalogue_and_skus(self):
        variants = [variant for product in self.products for variant in product['variants']]
        self.assertEqual(len(self.products), 32)
        self.assertEqual(len({product['id'] for product in self.products}), 32)
        self.assertEqual(len(variants), 96)
        self.assertEqual(len({variant['id'] for variant in variants}), 96)
        self.assertEqual(len({variant['sku'] for variant in variants}), 96)

    def test_money_stock_dimensions_and_slug_constraints(self):
        for product in self.products:
            with self.subTest(product=product['id']):
                self.assertRegex(product['id'], r'^[a-z0-9]+(?:-[a-z0-9]+)*$')
                self.assertLessEqual(len(product['id']), 80)
                self.assertIs(type(product['price_paise']), int)
                self.assertGreater(product['price_paise'], 0)
                self.assertTrue(100 <= product['frame_width_mm'] <= 180)
                self.assertTrue(0 <= product['rating'] <= 5)
                for variant in product['variants']:
                    self.assertIs(type(variant['stock']), int)
                    self.assertEqual(variant['stock'], 20)
                    self.assertIn(variant['color_tone'], {'warm', 'cool', 'neutral'})
                    self.assertIsNotNone(re.fullmatch(r'#[A-Fa-f0-9]{6}', variant['hex']))
                self.assertEqual([lens['pricePaise'] for lens in product['lens_options']],
                                 [0, 240000, 432000, 576000])

    def test_original_catalogue_metadata_prices_flags_lenses_and_order_are_exact(self):
        # Reconstruct the supplied original JSON, excluding only new inventory fields.
        originals = []
        for index, product in enumerate(self.products):
            self.assertEqual(product['catalogue_position'], index)
            self.assertEqual(product['images'], [product['image']])
            original = {
                'id': product['id'], 'name': product['name'], 'brand': product['brand'],
                'shape': product['shape'], 'material': product['material'], 'gender': product['gender'],
                'price': product['price_paise'] // 100, 'frameWidthMm': product['frame_width_mm'],
                'description': product['description'], 'image': product['image'],
                'variants': [{'id': variant['id'], 'colorName': variant['color'],
                              'colorHex': variant['hex'], 'colorTone': variant['color_tone']}
                             for variant in sorted(product['variants'], key=lambda variant: variant['position'])],
                'lensOptions': [{'id': lens['id'], 'name': lens['name'], 'description': lens['description'],
                                 'priceModifier': lens['pricePaise'] // 100} for lens in product['lens_options']],
                'rating': product['rating'], 'reviewCount': product['review_count'], 'tags': product['tags'],
            }
            if product['is_featured']:
                original['isFeatured'] = True
            if product['is_trending']:
                original['isTrending'] = True
            originals.append(original)
        digest = hashlib.sha256(json.dumps(originals, sort_keys=True, separators=(',', ':')).encode()).hexdigest()
        self.assertEqual(digest, ORIGINAL_SHA256)

    def test_original_local_product_photographs_exist(self):
        public = SEED.parents[2] / 'frontend' / 'public'
        for product in self.products:
            self.assertTrue((public / product['image'].lstrip('/')).is_file(), product['image'])


if __name__ == '__main__':
    unittest.main()
