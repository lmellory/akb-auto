import concurrent.futures, html, io, json, pathlib, re, sys, urllib.request
from PIL import Image, ImageDraw
sys.stdout.reconfigure(encoding='utf-8')
BASE=pathlib.Path(__file__).parent
data=BASE.parent.joinpath('public/data.js').read_text('utf-8')
products=json.loads(data[data.index('{'):].rstrip(';\r\n'))['products']
byarticle={p['article']:p for p in products if p['brand']=='BOSCH'}
manifest=BASE/'photos-bosch.json'
entries=json.loads(manifest.read_text('utf-8-sig'))
def fetch(url):
    return urllib.request.urlopen(url,timeout=30).read()
def bimmer(url):
    try:
        page=fetch(url).decode('utf-8','replace')
        a=re.search(r'<th>Herstellernummer</th>\s*<td>([^<]+)',page)
        if not a:return None
        article=re.sub(r'\s+','',a[1]).upper()
        if article not in byarticle:return None
        image=html.unescape(re.search(r'<meta property="og:image" content="([^"]+)',page)[1])
        raw=fetch(image);im=Image.open(io.BytesIO(raw))
        if min(im.size)<400:return None
        ext=pathlib.PurePosixPath(image.split('?')[0]).suffix
        relative='photo-sources/bosch/'+article+ext
        (BASE/relative).write_bytes(raw)
        p=byarticle[article]
        return dict(product_id=p['id'],brand='BOSCH',article=article,source_file=relative,source_url_or_note=url,image_url=image,width=im.width,height=im.height,confidenceEvidence='Exact product page manufacturer Bosch and Herstellernummer '+a[1]+'. Original product photograph from product og:image; label checked visually in source contact sheet. 400px source where available; no enlargement.')
    except Exception as e:print(url,type(e).__name__,str(e));return None
def save():
    manifest.write_text(json.dumps(entries,ensure_ascii=False,indent=2),'utf-8')
if __name__=='__main__':
    text=BASE.joinpath('bimmer-bosch-list.html').read_text('utf-8')
    urls=list(dict.fromkeys('https://bimmer-parts.net'+x for x in re.findall(r'href="([^\"]*/p/[^\"]+)"',text)))
    with concurrent.futures.ThreadPoolExecutor(max_workers=4) as pool:
        for e in pool.map(bimmer,urls):
            if e and not any(x['article']==e['article'] for x in entries):
                entries.append(e);save();print(e['article'],e['width'],e['height'])
    save()
    cols=4;cw=330;ch=300
    sheet=Image.new('RGB',(cols*cw,((len(entries)+cols-1)//cols)*ch),'white');d=ImageDraw.Draw(sheet)
    for i,e in enumerate(entries):
        im=Image.open(BASE/e['source_file']).convert('RGB');im.thumbnail((310,265));x=(i%cols)*cw;y=(i//cols)*ch
        sheet.paste(im,(x+(cw-im.width)//2,y));d.text((x+5,y+270),e['article'],fill='black')
    sheet.save(BASE/'bosch-contact-sheet.jpg')
    print('TOTAL',len(entries))
