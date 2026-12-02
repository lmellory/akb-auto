import lm_research as l
import json,re,io,concurrent.futures
from urllib.parse import urljoin,unquote
from PIL import Image,ImageDraw

TARGET=l.DEST/'fallback-candidates'
TARGET.mkdir(exist_ok=True)
base='https://images.ae.lv/Liqui%20Moly/'
s=l.get(base).text
(TARGET/'index.html').write_text(s,encoding='utf8')
links=re.findall(r'href="([^"]+)"',s)
missing=[p for p in l.products if p['article'] not in l.done]
out=[]
def fetch(p):
    a=p['article']
    matches=[x for x in links if re.fullmatch(r'p--LM-'+a+r'--liquimoly\.(?:jpg|png)',x,re.I)]
    if not matches:return
    try:
        u=urljoin(base,matches[0]);r=l.get(u);im=Image.open(io.BytesIO(r.content))
        f=TARGET/(a+'.jpg'); f.write_bytes(r.content)
        d={'product_id':p['id'],'brand':p['brand'],'article':a,'name':p['name'],'source_file':str(f.relative_to(l.C)).replace('\\','/'),'source_url_or_note':base,'image_url':u,'width':im.width,'height':im.height,'confidenceEvidence':'Supplier public image directory links exact filename p--LM-'+a+'--liquimoly.jpg. Pack size must be visually validated before main manifest inclusion.'}
        out.append(d);print('CANDIDATE',a,im.size,flush=True)
    except Exception as e:print('ERROR',a,str(e),flush=True)
with concurrent.futures.ThreadPoolExecutor(max_workers=3) as ex:
    for _ in ex.map(fetch,missing):pass
(l.C/'photos-liquimoly-candidates.json').write_text(json.dumps(out,ensure_ascii=False,indent=2),encoding='utf8')
tiles=[]
for r in sorted(out,key=lambda x:int(x['article'])):
    im=Image.open(l.C/r['source_file']).convert('RGB');im.thumbnail((220,260))
    tile=Image.new('RGB',(250,310),'white');tile.paste(im,((250-im.width)//2,0));d=ImageDraw.Draw(tile);d.text((8,265),r['article'],fill='black');d.text((8,285),f'{r["width"]}x{r["height"]}',fill='black');tiles.append(tile)
for start in range(0,len(tiles),12):
    group=tiles[start:start+12];sheet=Image.new('RGB',(1000,310*((len(group)+3)//4)),(230,230,230))
    for i,t in enumerate(group):sheet.paste(t,((i%4)*250,(i//4)*310))
    sheet.save(TARGET/f'sheet-{start//12}.jpg')
print('TOTAL',len(out))
