"""Discover exact-article public gallery references; no cart, account or purchase actions."""
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor,as_completed
from urllib.request import build_opener,ProxyHandler,Request
from urllib.parse import quote,urljoin,urlsplit
from lxml import html
import json,re
ROOT=Path(__file__).resolve().parents[1];OUT=ROOT/'reference/product-photo-exact';OUT.mkdir(exist_ok=True)
def norm(s):return re.sub(r'[^a-zа-яё0-9]','',str(s).lower())
def get(url):
 with build_opener(ProxyHandler({})).open(Request(quote(url,safe=':/%?=&()+,-'),headers={'User-Agent':'Mozilla/5.0'}),timeout=20)as r:return r.read(8_000_000)
def one(p):
 dest=OUT/(p['id']+'.json')
 if dest.exists():return json.loads(dest.read_text('utf8'))
 result={'id':p['id'],'article':p['article'],'brand':p['brand'],'page':'https://akb.md'+p['sourcePath'],'images':[],'artIds':[]}
 try:
  doc=html.fromstring(get(result['page']));matched=[]
  for row in doc.xpath('//tr[td]'):
   arts=row.xpath('./td[contains(@class,"col-marking")]');brands=row.xpath('./td[contains(@class,"col-brand")]')
   if arts and brands and norm(arts[0].text_content())==norm(p['article'])and norm(brands[0].text_content())==norm(p['brand']):matched.append(row)
  for row in matched:
   result['artIds']+=row.xpath('.//*[@artid]/@artid')
   for i in row.xpath('.//td[contains(@class,"col-img")]//img[@src]'):
    src=urljoin(result['page'],i.get('src'))
    if not any(x in src.lower()for x in ['no_image','cart.','spinner.','noimage','image-not-found']):result['images'].append(src)
  result['artIds']=list(dict.fromkeys(result['artIds']))
  for artid in result['artIds']:
   if not re.fullmatch(r'\d+',artid):continue
   gallery=html.fromstring(get('https://akb.md/ajax/tecdoc/graphics/'+artid))
   result['images'] += [urljoin(result['page'],u)for u in gallery.xpath('//a[contains(@class,"tecdoc-tree-graphics")]/@href')]
  result['images']=list(dict.fromkeys(result['images']));result['matchedRows']=len(matched)
 except Exception as e:result['error']=str(e)
 dest.write_text(json.dumps(result,ensure_ascii=False,indent=2),'utf8');return result
D=json.loads((ROOT/'public/data.js').read_text('utf8').split('=',1)[1].strip().removesuffix(';'));results=[]
with ThreadPoolExecutor(max_workers=3)as pool:
 for f in as_completed([pool.submit(one,p)for p in D['products']]):
  results.append(f.result())
  if len(results)%50==0:print(json.dumps({'checked':len(results),'withImages':sum(bool(r['images'])for r in results),'errors':sum('error'in r for r in results)}),flush=True)
(OUT/'report.json').write_text(json.dumps({'checked':len(results),'withImages':sum(bool(r['images'])for r in results),'errors':[r for r in results if 'error'in r]},ensure_ascii=False,indent=2),'utf8')
print('COMPLETE',len(results),sum(bool(r['images'])for r in results),flush=True)
