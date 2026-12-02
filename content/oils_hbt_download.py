from oils_research import *
ids=[3080,54345,3060,3062,3042,2932,2937,3104,3164,2923,54343,2897]
products=json.loads((ROOT/'oils-hbt-products.json').read_text(encoding='utf8'))
def get(p):
 try:
  u=p['images'][0]['src'];r=s.get(u,timeout=25);r.raise_for_status();im=Image.open(io.BytesIO(r.content));fn='hbt-'+str(p['id'])+'.jpg';(OUT/fn).write_bytes(r.content)
  return {'id':p['id'],'name':html.unescape(p['name']),'url':p['permalink'],'description':p['description'],'images':[{'file':'photo-sources/oils/'+fn,'image_url':u,'width':im.width,'height':im.height}]}
 except Exception as e:return {'id':p['id'],'error':str(e)}
results=list(ThreadPoolExecutor(6).map(get,[x for x in products if x['id'] in ids]));(ROOT/'oils-hbt-downloads.json').write_text(json.dumps(results,ensure_ascii=False,indent=2),encoding='utf8');print([(x['id'],x.get('images',[{}])[0].get('width')) for x in results])
out=Image.new('RGB',(1000,240*((len(results)+4)//5)),'white');d=__import__('PIL.ImageDraw',fromlist=['Draw']).Draw(out)
from PIL import ImageOps
for i,x in enumerate(results):
 if x.get('images'):
  out.paste(ImageOps.contain(Image.open(ROOT/x['images'][0]['file']).convert('RGB'),(185,200)),((i%5)*200,(i//5)*240));d.text(((i%5)*200,(i//5)*240+200),str(x['id'])+' '+x['name'][:24],fill='black')
out.save(ROOT/'oils-hbt-contact.jpg')
