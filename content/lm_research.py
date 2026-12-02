import requests, re, json, time, io
import concurrent.futures, xml.etree.ElementTree as ET, threading, gzip
from pathlib import Path
from html import unescape
from PIL import Image
from urllib.parse import urlparse

ROOT=Path(__file__).resolve().parents[1]
C=ROOT/'content'
DEST=C/'photo-sources'/'liquimoly'
DEST.mkdir(parents=True,exist_ok=True)
CACHE=DEST/'evidence'
CACHE.mkdir(exist_ok=True)
raw=(ROOT/'public'/'data.js').read_text(encoding='utf-8-sig')
products=[p for p in json.loads(raw.split('=',1)[1].strip().rstrip(';'))['products'] if 'LIQUI' in p['brand']]
OUT=C/'photos-liquimoly.json'
if not OUT.exists():OUT.write_text('[]')

def get(u):
    r=requests.get(u,timeout=60); r.raise_for_status(); return r

LOCK=threading.Lock()
manifest=json.loads(OUT.read_text(encoding='utf8'))
done={x['article'] for x in manifest}
def crawl(u):
    key=('de-de-' if '/de/de/' in u else ('global-' if '/en/gb/' not in u else ''))+u.split('/')[-1].replace('.html','')
    cache=CACHE/(key+'.html.gz')
    try:
        if cache.exists(): s=gzip.decompress(cache.read_bytes()).decode()
        else:
            s=get(u).text
            cache.write_bytes(gzip.compress(s.encode()))
        for p in products:
            art=p['article']
            if art in done:continue
            m=re.search(r'<div id="gallery-preview-'+re.escape(art)+r'"(.*?)(?=<div id="gallery-modal-|<div id="gallery-preview-|<div class="d-none variantswitch-sku-)',s,re.S)
            if not m:continue
            images=re.findall(r'ci-src="([^"]+)"',m[1])
            if not images:continue
            img=unescape(images[0]).split('?')[0]
            img=re.sub(r'/cache/[a-f0-9]+/','/',img)
            # The exact SKU-specific gallery proves the association, never a generic family image.
            r=get(img)
            im=Image.open(io.BytesIO(r.content))
            suffix=(im.format or 'jpg').lower()
            f=DEST/(art+'.'+suffix)
            f.write_bytes(r.content)
            record={'product_id':p['id'],'brand':p['brand'],'article':art,'source_file':str(f.relative_to(C)).replace('\\','/'),'source_url_or_note':u+'#'+art,'image_url':img,'width':im.width,'height':im.height,'confidenceEvidence':f'Official manufacturer page contains exact SKU gallery-preview-{art}; image is its first front pack photograph. Catalog name: {p["name"]}. Evidence HTML: photo-sources/liquimoly/evidence/{key}.html.gz. Original manufacturer image; '+('resolution below 400px' if max(im.size)<400 else 'resolution >=400px')}
            with LOCK:
                if art not in done:
                    manifest.append(record);done.add(art)
                    OUT.write_text(json.dumps(manifest,ensure_ascii=False,indent=2),encoding='utf8')
                    print('SAVED',art,im.size,flush=True)
        return key
    except Exception as e:print('ERROR',key,str(e),flush=True)

if __name__=='__main__':
    tree=ET.fromstring((C/'lm-sitemap.xml').read_text(encoding='utf8'))
    ns={'s':'http://www.sitemaps.org/schemas/sitemap/0.9','i':'http://www.google.com/schemas/sitemap-image/1.1'}
    arts={p['article'] for p in products}
    seeds=set(json.loads((C/'lm-pages-seed.json').read_text()))
    for x in tree:
        u=x.find('s:loc',ns).text
        if re.search(r'(touring|leichtlauf|synthoil|molygen|mos2|special-tec|top-tec-4|lawnmower|marine-4t|longtime-high)',u):seeds.add(u)
    seeds={u.replace('/en/gb/','/en/') for u in seeds}
    globaltree=ET.fromstring((C/'lm-sitemap-global.xml').read_text(encoding='utf8'))
    for x in globaltree:
        u=x.find('s:loc',ns).text
        imgs=' '.join(i.text for i in x.findall('i:image/i:loc',ns))
        if any(re.search(r'(?<![0-9])'+a+r'(?![0-9])',imgs) for a in arts):seeds.add(u)
    print('START',len(products),'products',len(seeds),'pages',flush=True)
    with concurrent.futures.ThreadPoolExecutor(max_workers=3) as ex:
        for _ in ex.map(crawl,sorted(seeds)):pass
    print('TOTAL',len(manifest),flush=True)
