from pathlib import Path
from urllib.request import build_opener,ProxyHandler,Request
from urllib.parse import quote,urljoin
from lxml import html
from PIL import Image
import io,json,re
ROOT=Path(__file__).resolve().parents[1];D=json.loads((ROOT/'public/data.js').read_text('utf8').split('=',1)[1].strip().removesuffix(';'))
def get(url):
 with build_opener(ProxyHandler({})).open(Request(quote(url.strip(),safe=':/%?=&()+,-'),headers={'User-Agent':'Mozilla/5.0'}),timeout=25)as r:return r.read(20_000_000)
def save_photo(p,page,image,group,evidence):
 target=ROOT/'content/photo-sources'/group/(p['id']+'.jpg');target.parent.mkdir(parents=True,exist_ok=True)
 if not target.exists():
  with Image.open(io.BytesIO(get(image)))as im:
   im.load();im=im.convert('RGBA');bg=Image.new('RGBA',im.size,'white');bg.alpha_composite(im);bg=bg.convert('RGB');bg.thumbnail((2000,2000));bg.save(target,'JPEG',quality=95)
 with Image.open(target)as im:w,h=im.size
 if max(w,h)<400:raise ValueError('Insufficient resolution')
 return {'product_id':p['id'],'brand':p['brand'],'article':p['article'],'source_file':target.relative_to(ROOT/'content').as_posix(),'source_url_or_note':page,'image_url':image,'width':w,'height':h,'confidenceEvidence':evidence}
def main():
 manifest=[];base='https://www.varta-automotive.com'
 first=html.fromstring((ROOT/'reference/varta-family.html').read_bytes())
 families=list(dict.fromkeys(urljoin(base,u)for u in first.xpath('//a[contains(@href,"/products/")]/@href')if '/product/'not in u and len(u.strip('/').split('/'))>=4))
 found={}
 for url in families:
  try:
   doc=html.fromstring(get(url))
   for im in doc.xpath('//img[@src or @data-src]'):
    src=im.get('data-src')or im.get('src')or'';match=re.search(r'/batteries/(\d{9})[^/]*\.(png|jpg)',src,re.I)
    if match and match[1]not in found:found[match[1]]=(url,src,im.get('alt'))
  except Exception as e:print('VARTA PAGE',url,str(e),flush=True)
 for p in D['products']:
  if p['brand']!='VARTA':continue
  etn=re.match(r'\d{9}',p['article'])
  if etn and etn[0]in found:
   page,img,alt=found[etn[0]]
   try:manifest.append(save_photo(p,page,img,'varta','Manufacturer product card identifies exact ETN '+etn[0]+'; '+str(alt)))
   except Exception as e:print('VARTA SKIP',p['article'],str(e),flush=True)
 (ROOT/'content/photos-varta.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2),'utf8');print('VARTA',len(manifest),flush=True)
 base='https://www.battery-import.eu';first=html.fromstring((ROOT/'reference/optima-family.html').read_bytes());collections=[(base+'/optima/',first)]
 for path in set(first.xpath('//a[contains(@href,"/optima/page-")]/@href')):collections.append((urljoin(base,path),html.fromstring(get(urljoin(base,path)))))
 links=set()
 for url,doc in collections:
  links.update(urljoin(url,u)for u in doc.xpath('//a[contains(@class,"name")]/@href')if any(v in u for v in ['/optima-red-top-','/optima-yellow-top-','/optima-blue-top-']))
 manifest=[]
 for url in sorted(links):
  try:
   doc=html.fromstring(get(url));shorts=doc.xpath('//tr[th[contains(.,"Short code")]]/td//text()');short=re.sub(r'\D','', ''.join(shorts));images=doc.xpath('//meta[@property="og:image"]/@content')
   p=next((p for p in D['products']if p['brand']=='Optima'and re.sub(r'\D','',p['article'])==short),None)
   if p and images:
    manifest.append(save_photo(p,url,images[0],'optima','Product specification Short code '+short+' matches exact catalogued article '+p['article']+'; '+ ' '.join(doc.xpath('//h1//text()'))))
    (ROOT/'content/photos-optima.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2),'utf8')
  except Exception as e:print('OPTIMA SKIP',url,str(e),flush=True)
 print('OPTIMA',len(manifest),flush=True)
if __name__=='__main__':main()
