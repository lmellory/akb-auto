from pathlib import Path
from urllib.request import Request,build_opener,ProxyHandler
from concurrent.futures import ThreadPoolExecutor,as_completed
from PIL import Image
from urllib.parse import quote
import json,hashlib,io
ROOT=Path(__file__).resolve().parents[1];IN=ROOT/'reference/product-photo-exact';OUT=ROOT/'content/photo-sources/store';OUT.mkdir(parents=True,exist_ok=True)
def one(p):
 result=[]
 for i,url in enumerate(p['images']):
  file=OUT/(p['id']+'-'+str(i)+'.img')
  try:
   if file.exists():blob=file.read_bytes()
   else:
    with build_opener(ProxyHandler({})).open(Request(quote(url,safe=':/%?=&()+,-'),headers={'User-Agent':'Mozilla/5.0'}),timeout=20)as r:blob=r.read(15_000_000)
    file.write_bytes(blob)
   with Image.open(io.BytesIO(blob))as im:width,height=im.size;im.verify()
   if max(width,height)<400:continue
   result.append({'product_id':p['id'],'brand':p['brand'],'article':p['article'],'source_file':file.relative_to(ROOT/'content').as_posix(),'source_url_or_note':p['page'],'image_url':url,'width':width,'height':height,'confidenceEvidence':'Exact brand and article in direct product row; gallery artid from the same row, excluding substitutes.','sha256':hashlib.sha256(blob).hexdigest()})
  except Exception as e:print('SKIP',p['id'],str(e),flush=True)
 return sorted(result,key=lambda x:x['width']*x['height'],reverse=True)[:1]
rows=[json.loads(p.read_text('utf8'))for p in IN.glob('*.json')if p.stem!='report'];rows=[r for r in rows if r['images']];manifest=[]
with ThreadPoolExecutor(max_workers=3)as pool:
 for f in as_completed([pool.submit(one,p)for p in rows]):manifest.extend(f.result())
(ROOT/'content/photos-store.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2),'utf8')
print(json.dumps({'discovered':len(rows),'downloadedAtLeast400px':len(manifest),'resolutions':sorted(set((r['width'],r['height'])for r in manifest))}))
