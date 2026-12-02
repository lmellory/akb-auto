"""Normalize approved exact-SKU photos. Never infer a match from a filename."""
from pathlib import Path
import argparse
import csv
import io
import json
import re
from PIL import Image, ImageCms, ImageOps

ROOT = Path(__file__).resolve().parents[1]


def prepare_photo(source, destination, size, minimum_long_edge=1200):
    with Image.open(source) as original:
        image = ImageOps.exif_transpose(original)
        if max(image.size) < minimum_long_edge:
            raise ValueError('Source is too small; provide a photograph at least 1200px on its long edge')
        profile = image.info.get('icc_profile')
        if profile:
            target = ImageCms.createProfile('sRGB')
            image = ImageCms.profileToProfile(image, ImageCms.ImageCmsProfile(io.BytesIO(profile)), target, outputMode='RGBA')
        else:
            image = image.convert('RGBA')
        image = ImageOps.contain(image, (round(size * .8), round(size * .8)), Image.Resampling.LANCZOS)
        canvas = Image.new('RGB', (size, size), 'white')
        canvas.paste(image, ((size-image.width)//2, (size-image.height)//2), image)
        destination.parent.mkdir(parents=True, exist_ok=True)
        canvas.save(destination, 'WEBP', quality=90, method=6)


def import_photos(rows, products, base, output):
    catalog = {p['id']: p for p in products}
    prepared = []
    seen = set()
    for row in rows:
        if row.get('approved', '').strip().lower() != 'yes':
            continue
        product_id = row['product_id'].strip()
        if not re.fullmatch(r'[a-z0-9-]+', product_id) or product_id not in catalog or product_id in seen:
            raise ValueError('Unknown or duplicate approved product ID')
        product = catalog[product_id]
        if row['brand'].strip() != product['brand'] or row['article'].strip() != product['article']:
            raise ValueError('Approved brand/article does not match the product ID')
        if not row.get('source_file', '').strip() or not row.get('source_url_or_note', '').strip():
            raise ValueError('Approved image requires its source file and source reference')
        source = (base / row['source_file'].strip()).resolve()
        minimum_long_edge = int(row.get('minimum_long_edge') or 1200)
        if minimum_long_edge not in (400, 600, 1200):
            raise ValueError('Unsupported minimum photo resolution')
        with Image.open(source) as image:
            width, height = image.size
            if max(image.size) < minimum_long_edge:
                raise ValueError('Source is too small: ' + product_id)
            image.verify()
        prepared.append((product_id, source, minimum_long_edge, width, height))
        seen.add(product_id)
    manifest = {}
    for product_id, source, minimum_long_edge, width, height in prepared:
        small = f'assets/products/{product_id}.webp'
        large = f'assets/products/{product_id}-large.webp'
        prepare_photo(source, output / small, 640, minimum_long_edge)
        prepare_photo(source, output / large, 1600, minimum_long_edge)
        manifest[product_id] = {'src': small, 'large': large, 'verified': True, 'sourceWidth': width, 'sourceHeight': height}
    temporary = output / 'media.js.tmp'
    temporary.write_text("'use strict';\nwindow.AKB_MEDIA = " + json.dumps(manifest, ensure_ascii=False, separators=(',', ':')) + ';\n', encoding='utf-8')
    temporary.replace(output / 'media.js')
    return manifest


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--catalog', type=Path, default=ROOT/'content/product-photos.csv')
    args = parser.parse_args()
    products = json.loads((ROOT/'public/data.js').read_text(encoding='utf-8').split('=', 1)[1].strip().removesuffix(';'))['products']
    with args.catalog.open(encoding='utf-8-sig', newline='') as file:
        result = import_photos(list(csv.DictReader(file)), products, args.catalog.parent, ROOT/'public')
    print(json.dumps({'approved_photos': len(result), 'awaiting_photos': len(products)-len(result)}))


if __name__ == '__main__':
    main()
