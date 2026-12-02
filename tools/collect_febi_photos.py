from pathlib import Path
from concurrent.futures import ThreadPoolExecutor,as_completed
from lxml import html
import json
from collect_battery_photos import ROOT,D,get,save_photo
manifest=[]
def one(p):
 page='https://partsfinder.bilsteingroup.com/en/article/febi/'+p['article']
 try:
  doc=html.fromstring(get(page));nodes=doc.xpath('//article-detail-image')
  if not nodes:return None
  groups=json.loads(nodes[0].get(':bg-images','[]'));group=next((g for g in groups if g['bgNumber']==p['article']),None)
  if not group or not group.get('imageNames'):return None
  img='https://cdn.partsfinder.bilsteingroup.com/pf-article-zoomed/'+str(group['brandId'])+'/'+group['imageNames'][0]
  return save_photo(p,page,img,'febi-hd','Official exact febi article page supplies bgNumber '+group['bgNumber']+' and its imageNames; no substitute images.')
 except Exception as e:print('SKIP',p['article'],str(e),flush=True);return None
with ThreadPoolExecutor(max_workers=3)as pool:
 for f in as_completed([pool.submit(one,p)for p in D['products']if p['brand']=='FEBI BILSTEIN']):
  row=f.result()
  if row:manifest.append(row);(ROOT/'content/photos-febi.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2),'utf8')
print('FEBI COMPLETE',len(manifest),flush=True)
