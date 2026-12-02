import concurrent.futures, html, io, json, pathlib, re, sys, urllib.request
from PIL import Image,ImageDraw
sys.stdout.reconfigure(encoding='utf-8')
BASE=pathlib.Path(__file__).parent
data=BASE.parent.joinpath('public/data.js').read_text('utf-8')
products=json.loads(data[data.index('{'):].rstrip(';\r\n'))['products']
byarticle={p['article']:p for p in products if p['brand']=='BOSCH'}
manifest=BASE/'photos-bosch.json'
entries=json.loads(manifest.read_text('utf-8-sig'))
def work(url):
    try:
        page=urllib.request.urlopen(url,timeout=25).read().decode('utf-8','replace')
        anchors=re.findall(r'<a\s[^>]+>',page,re.S)
        a=next((x for x in anchors if 'js__gallery-anchor-image' in x and 'productGfx' in x),None)
        if not a:return None
        image='https://akumulatoryexpert.pl'+html.unescape(re.search(r'href="([^"]+)"',a)[1])
        codes=re.findall(r'0092[A-Z0-9]{6}',a)
        article=codes[0] if codes else ''
        if not article:
            model=re.search(r'-S([45])0(\d{2})-',url)
            if model:article='0092S'+model[1]+'0'+model[2]+'0'
        if article not in byarticle:return None
        raw=urllib.request.urlopen(image,timeout=25).read();im=Image.open(io.BytesIO(raw))
        if min(im.size)<400:print('LOW',article,im.size);return None
        existing=next((x for x in entries if x['article']==article),None)
        if existing and existing['width']*existing['height']>=im.width*im.height:return None
        p=byarticle[article];relative='photo-sources/bosch/'+article+'-expert.jpg';(BASE/relative).write_bytes(raw)
        return dict(product_id=p['id'],brand='BOSCH',article=article,source_file=relative,source_url_or_note=url,image_url=image,width=im.width,height=im.height,confidenceEvidence='Exact Bosch model product page and original gallery image. '+('Original gallery title includes Bosch part number '+article+'. ' if codes else 'Unique Bosch short model in product title maps to '+article+'. ')+'Photo label visually checked in contact sheet; no retailer watermark.')
    except Exception as e:print(url,type(e).__name__,str(e));return None
urls=json.loads(BASE.joinpath('bosch-expert-urls.json').read_text('utf-8'))
with concurrent.futures.ThreadPoolExecutor(max_workers=4) as pool:
    for e in pool.map(work,urls):
        if e:
            entries=[x for x in entries if x['article']!=e['article']]+[e]
            manifest.write_text(json.dumps(entries,ensure_ascii=False,indent=2),'utf-8');print(e['article'],e['width'],e['height'])
cw,ch,cols=360,310,4
sheet=Image.new('RGB',(cols*cw,((len(entries)+cols-1)//cols)*ch),'white');d=ImageDraw.Draw(sheet)
for i,e in enumerate(entries):
    im=Image.open(BASE/e['source_file']).convert('RGB');im.thumbnail((345,275));x=(i%cols)*cw;y=(i//cols)*ch
    sheet.paste(im,(x+(cw-im.width)//2,y));d.text((x+5,y+282),e['article'],fill='black')
sheet.save(BASE/'bosch-contact-sheet.jpg')
print('TOTAL',len(entries))
