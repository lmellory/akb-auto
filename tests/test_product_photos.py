import importlib.util
from pathlib import Path
import shutil
import uuid
from contextlib import contextmanager
import unittest
from PIL import Image

spec = importlib.util.spec_from_file_location('photos', Path(__file__).resolve().parents[1]/'tools/import_product_photos.py')
photos = importlib.util.module_from_spec(spec)
spec.loader.exec_module(photos)
TEMP_ROOT = Path(__file__).resolve().parents[1]/'qa/photo-tests'
TEMP_ROOT.mkdir(parents=True, exist_ok=True)


@contextmanager
def fixture_directory():
    root = TEMP_ROOT / str(uuid.uuid4())
    root.mkdir()
    try:
        yield root
    finally:
        assert root.resolve().is_relative_to(TEMP_ROOT.resolve())
        shutil.rmtree(root)


class ProductPhotosTests(unittest.TestCase):
    def test_portrait_photo_keeps_full_product_and_white_margins(self):
        with fixture_directory() as temporary:
            root = Path(temporary)
            Image.new('RGB', (600, 1600), '#e00000').save(root/'source.png')
            photos.prepare_photo(root/'source.png', root/'result.webp', 1600)
            with Image.open(root/'result.webp') as image:
                self.assertEqual(image.size, (1600, 1600))
                self.assertTrue(all(c > 245 for c in image.getpixel((10, 10))))
                self.assertGreater(image.getpixel((800, 800))[0], 180)
                self.assertLess(image.getpixel((800, 800))[1], 30)

    def test_catalog_photo_needs_explicit_resolution_approval(self):
        with fixture_directory() as temporary:
            root = Path(temporary)
            Image.new('RGB', (500, 400), 'red').save(root/'source.png')
            row = {'product_id': 'a', 'brand': 'BOSCH', 'article': 'ABC', 'approved': 'yes', 'source_file': 'source.png', 'source_url_or_note': 'Exact manufacturer article page'}
            products = [{'id': 'a', 'brand': 'BOSCH', 'article': 'ABC'}]
            with self.assertRaisesRegex(ValueError, 'small'):
                photos.import_photos([row], products, root, root)
            row['minimum_long_edge'] = '400'
            result = photos.import_photos([row], products, root, root)
            self.assertTrue(result['a']['verified'])
            self.assertEqual(result['a']['sourceWidth'], 500)
            self.assertEqual(result['a']['sourceHeight'], 400)
            with Image.open(root/result['a']['src']) as image:
                self.assertEqual(image.size, (640, 640))

    def test_wrong_article_is_rejected_before_publishing(self):
        row = {'product_id': 'a', 'brand': 'BOSCH', 'article': 'wrong', 'approved': 'yes'}
        with fixture_directory() as temporary:
            root = Path(temporary)
            with self.assertRaisesRegex(ValueError, 'brand/article'):
                photos.import_photos([row], [{'id': 'a', 'brand': 'BOSCH', 'article': 'correct'}], root, root)
            self.assertFalse((root/'media.js').exists())

    def test_unapproved_source_is_not_exposed_as_real_photo(self):
        with fixture_directory() as temporary:
            root = Path(temporary)
            result = photos.import_photos([{'approved': 'no'}], [], root, root)
            self.assertEqual(result, {})
            self.assertNotIn('verified', (root/'media.js').read_text())


if __name__ == '__main__':
    unittest.main()
