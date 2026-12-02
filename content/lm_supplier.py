import lm_research as l
import re,json,io,gzip
from html import unescape
from PIL import Image

pages={'1435':'https://www.arnoldclarkautoparts.com/products/liqui-moly-super-diesel-leichtlauf-10w-40-5l-1435','1434':'https://www.tegiwa.com/products/liqui-moly-super-diesel-leichtlauf-engine-oil-10w-40'}
out=[]
for art,u in pages.items():
    try:
        r=l.get(u);s=r.text
        (l.CACHE/f'supplier-{art}.html.gz').write_bytes(gzip.compress(s.encode()))
        matches=re.findall(r'<meta[^>]+property="og:image"[^>]+content="([^"]+)"',s)
        if not matches:matches=re.findall(r'<meta[^>]+content="([^"]+)"[^>]+property="og:image"',s)
        print(art,matches,flush=True)
        if not matches:continue
        img=unescape(matches[0]);img=('https:'+img) if img.startswith('//') else img
        rr=l.get(img);im=Image.open(io.BytesIO(rr.content));f=l.DEST/'fallback-candidates'/(art+'.jpg');f.write_bytes(rr.content)
        p=next(p for p in l.products if p['article']==art)
        out.append({'product_id':p['id'],'brand':p['brand'],'article':art,'name':p['name'],'source_file':str(f.relative_to(l.C)).replace('\\','/'),'source_url_or_note':u,'image_url':img,'width':im.width,'height':im.height,'confidenceEvidence':'Exact supplier product page, SKU and volume in product title; og:image on this page. Visual verification required.'})
    except Exception as e:print('ERROR',art,str(e),flush=True)
(l.C/'photos-liquimoly-supplier-candidates.json').write_text(json.dumps(out,ensure_ascii=False,indent=2),encoding='utf8')
