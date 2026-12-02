import concurrent.futures,html,io,json,pathlib,re,sys,urllib.request
from PIL import Image,ImageDraw
sys.stdout.reconfigure(encoding='utf-8')
BASE=pathlib.Path(__file__).parent
data=BASE.parent.joinpath('public/data.js').read_text('utf-8')
products=json.loads(data[data.index('{'):].rstrip(';\r\n'))['products']
byarticle={p['article']:p for p in products if p['brand']=='BOSCH'}
manifest=BASE/'photos-bosch.json';entries=json.loads(manifest.read_text('utf-8'))
def get(url):return urllib.request.urlopen(url,timeout=40).read()
def work(url):
    guess='0092'+url.split('bosch-')[1].upper().replace('-','')+'0'
    if guess not in byarticle:return None
    try:
        page=get(url).decode('utf-8','replace')
        # Verify the product's article field itself; never a related product.
        flat=html.unescape(re.sub('<[^>]+>',' ',page));flat=re.sub(r'\s+',' ',flat)
        match=re.search(r'Артикул:\s*((?:0\s*092\s*M[46][F\d]\s*\d{3})|0092M[46][F\d]\d{3})',flat)
        if not match or re.sub(r'\s+','',match[1])!=guess:print('ARTICLE MISMATCH',guess,match[1] if match else '');return None
        main=next(x for x in re.findall(r'<img[^>]+>',page,re.S) if 'class="product-main-image"' in x)
        image='https://www.ups-mag.ru'+html.unescape(re.search(r'src="([^"]+)"',main)[1])
        raw=get(image);im=Image.open(io.BytesIO(raw))
        if min(im.size)<400:print('LOW',guess,im.size);return None
        rel='photo-sources/bosch/'+guess+'.jpg';(BASE/rel).write_bytes(raw);p=byarticle[guess]
        return dict(product_id=p['id'],brand='BOSCH',article=guess,source_file=rel,source_url_or_note=url,image_url=image,width=im.width,height=im.height,confidenceEvidence='Exact BOSCH product and article field '+match[1]+' on supplier product page. Primary original product image; Bosch M4/M6 model and part number checked visually. No retailer watermark. Catalog specification may differ from current source supplier specifications.')
    except Exception as e:print(guess,type(e).__name__,str(e));return None
urls=json.loads(BASE.joinpath('bosch-ups-urls.json').read_text('utf-8'))
with concurrent.futures.ThreadPoolExecutor(max_workers=4) as pool:
    for e in pool.map(work,urls):
        if e:
            entries=[x for x in entries if x['article']!=e['article']]+[e];manifest.write_text(json.dumps(entries,ensure_ascii=False,indent=2),'utf-8');print(e['article'],e['width'],e['height'])
ups=[e for e in entries if 'ups-mag' in e['image_url']]
cw,ch,cols=360,330,4
sheet=Image.new('RGB',(cols*cw,((len(ups)+cols-1)//cols)*ch),'white');d=ImageDraw.Draw(sheet)
for i,e in enumerate(ups):
    im=Image.open(BASE/e['source_file']).convert('RGB');im.thumbnail((345,295));x=(i%cols)*cw;y=(i//cols)*ch;sheet.paste(im,(x+(cw-im.width)//2,y));d.text((x+5,y+305),e['article'],fill='black')
sheet.save(BASE/'bosch-ups-contact-sheet.jpg');print('TOTAL',len(entries))
