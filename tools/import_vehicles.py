"""Import the public vehicle variants, resumably, without account data or actions."""
from pathlib import Path
from urllib.request import build_opener, ProxyHandler, Request
from urllib.parse import quote
from concurrent.futures import ThreadPoolExecutor, as_completed
from lxml import html
import json, hashlib, time
ROOT=Path(__file__).resolve().parents[1]; REF=ROOT/'reference/vehicles';REF.mkdir(exist_ok=True)
def clean(x):return ' '.join(x.split())
def key(path):return path.split('/')[3]
def fetch(model):
 target=REF/(key(model['path'])+'.json')
 if target.exists():return json.loads(target.read_text('utf8'))
 url='https://akb.md'+model['path'].rstrip('/')+'/all'
 try:
  with build_opener(ProxyHandler({})).open(Request(quote(url,safe=':/%?=&()+,-'),headers={'User-Agent':'Mozilla/5.0'}),timeout=20) as r:
   if r.geturl().split('/')[2] not in ('akb.md','www.akb.md'):raise ValueError('Unexpected redirect')
   doc=html.fromstring(r.read(4_000_000))
  if not doc.xpath('//table[@id="tecdoc-model-table"]'):raise ValueError('Model table unavailable')
  rows=[]
  for row in doc.xpath('//table[@id="tecdoc-model-table"]//tr[td]'):
   cells=row.xpath('./td');links=row.xpath('.//a[starts-with(@href,"/tecdoc/type/")]')
   if links and len(cells)>=3:rows.append({'id':key(links[0].get('href')),'name':clean(links[0].text_content()),'years':clean(cells[1].text_content()),'motor':clean(cells[2].text_content()),'path':links[0].get('href')})
  value={'id':key(model['path']),'variants':rows};target.write_text(json.dumps(value,ensure_ascii=False,separators=(',',':')),'utf8');return value
 except Exception as e:return {'id':key(model['path']),'error':str(e)}
def main():
 data=json.loads((ROOT/'public/data.js').read_text('utf8').split('=',1)[1].strip().removesuffix(';'))
 models={key(m['path']):m for c in data['cars'] for m in c['models']}; failures=[]; count=0;variants=0
 with ThreadPoolExecutor(max_workers=3) as pool:
  for f in as_completed([pool.submit(fetch,m) for m in models.values()]):
   v=f.result();count+=1;variants+=len(v.get('variants',[]))
   if 'error'in v:failures.append(v)
   if count%150==0:print(json.dumps({'done':count,'total':len(models),'variants':variants,'failed':len(failures)}),flush=True)
 (REF/'report.json').write_text(json.dumps({'total':len(models),'success':count-len(failures),'variants':variants,'failures':failures},ensure_ascii=False,indent=2),'utf8')
 print('COMPLETE',count,variants,len(failures),flush=True)
if __name__=='__main__':main()
