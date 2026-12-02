import lm_research as l
import re, gzip, json, io, concurrent.futures, threading, os
from PIL import Image

records=json.loads(l.OUT.read_text(encoding='utf8'))
lock=threading.Lock()

def upgrade(rec):
    art=rec['article']
    try:
        if rec.get('original_download_url'):return
        u=rec['source_url_or_note'].split('#')[0]
        key=('de-de-' if '/de/de/' in u else ('global-' if '/en/gb/' not in u else ''))+u.split('/')[-1].replace('.html','')
        s=gzip.decompress((l.CACHE/(key+'.html.gz')).read_bytes()).decode()
        download=f'https://pim.liqui-moly.de/ws/media/article-image/{art}?quality=orig'
        if download not in s:raise ValueError('Exact download link not present on evidence page')
        row=re.search(r'data-variant-link[^>]*#'+art+r'".*?(?=Language line)',s,re.S)
        rowtext=re.sub('<[^>]+>',' ',row[0]) if row else ''
        rowtext=re.sub(r'\s+',' ',rowtext).strip()
        r=l.get(download)
        im=Image.open(io.BytesIO(r.content))
        sw,sh=im.size
        im.thumbnail((2000,2000),Image.Resampling.LANCZOS)
        if im.mode not in ['RGB','RGBA']:im=im.convert('RGBA')
        f=l.DEST/(art+'-orig.webp')
        im.save(f,'WEBP',quality=95,method=6)
        rec.update(source_file=str(f.relative_to(l.C)).replace('\\','/'),image_url=download,original_download_url=download,resolved_image_url=r.url,width=im.width,height=im.height,sourceWidth=sw,sourceHeight=sh,official_variant_text=rowtext)
        rec['confidenceEvidence']+=f'; Exact manufacturer original-download link is present on this same public SKU page. Official variant row: {rowtext}. Downloaded original {sw}x{sh}; saved WebP quality95, long side at most2000 with no upscaling.'
        with lock:
            l.OUT.write_text(json.dumps(records,ensure_ascii=False,indent=2),encoding='utf8')
            print('UPGRADED',art,(sw,sh),'to',im.size,f.stat().st_size,flush=True)
    except Exception as e:print('ERROR',art,str(e),flush=True)

if __name__=='__main__':
    with concurrent.futures.ThreadPoolExecutor(max_workers=3) as ex:
        for _ in ex.map(upgrade,records):pass
    print('UPGRADED TOTAL',sum(bool(x.get('original_download_url')) for x in records),'OF',len(records))
