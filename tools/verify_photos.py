"""Verify published photographs against the approved exact-SKU registry."""
from pathlib import Path
import csv,json
from PIL import Image
ROOT=Path(__file__).resolve().parents[1]
products=json.loads((ROOT/'public/data.js').read_text(encoding='utf-8').split('=',1)[1].strip().removesuffix(';'))['products']
catalog={p['id']:p for p in products}
media=json.loads((ROOT/'public/media.js').read_text(encoding='utf-8').split('=',1)[1].strip().removesuffix(';'))
with (ROOT/'content/product-photos.csv').open(encoding='utf-8-sig',newline='') as f:
 rows={r['product_id']:r for r in csv.DictReader(f) if r['approved']=='yes'}
assert set(rows)==set(media)
for pid,asset in media.items():
 row=rows[pid];product=catalog[pid]
 assert (row['brand'],row['article'])==(product['brand'],product['article'])
 assert asset['verified'] is True
 with Image.open(ROOT/'content'/row['source_file']) as im:
  assert im.size==(asset['sourceWidth'],asset['sourceHeight'])
 for field,size in [('src',640),('large',1600)]:
  with Image.open(ROOT/'public'/asset[field]) as im:
   assert im.size==(size,size) and im.format=='WEBP'
result={'approved_photos':len(media),'awaiting_photos':len(products)-len(media),'exact_sku_and_dimensions':'passed'}
(ROOT/'qa/verification-photos-v4.json').write_text(json.dumps(result,indent=2),encoding='utf-8')
print(json.dumps(result))
