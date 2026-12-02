from collect_battery_photos import ROOT,D,get,save_photo
from urllib.parse import urljoin
from lxml import html
import json,re
first=html.fromstring((ROOT/'reference/varta-gb-sli.html').read_bytes());base='https://www.varta-automotive.com'
families=list(dict.fromkeys(urljoin(base,u)for u in first.xpath('//a[contains(@href,"/products/")]/@href')if '/product/'not in u and len(u.strip('/').split('/'))>=4))
found={}
for page in families:
 try:
  doc=html.fromstring(get(page))
  for im in doc.xpath('//img[@src or @data-src]'):
   src=im.get('data-src')or im.get('src')or'';m=re.search(r'/batteries/(\d{9})[^/]*\.(png|jpg)',src,re.I)
   if m and m[1]not in found:found[m[1]]=(page,src,im.get('alt'))
 except Exception as e:print('PAGE SKIP',str(e),flush=True)
rows={r['product_id']:r for r in json.loads((ROOT/'content/photos-varta.json').read_text('utf8'))}
for p in D['products']:
 if p['brand']!='VARTA':continue
 etn=re.match(r'\d{9}',p['article'])
 if etn and etn[0]in found:
  page,img,alt=found[etn[0]]
  try:rows[p['id']]=save_photo(p,page,img,'varta-hd','Official manufacturer card identifies exact ETN '+etn[0]+'; '+str(alt))
  except Exception as e:print('PHOTO SKIP',p['article'],str(e),flush=True)
  (ROOT/'content/photos-varta.json').write_text(json.dumps(list(rows.values()),ensure_ascii=False,indent=2),'utf8')
print('VARTA HD',len(rows),flush=True)
