from oils_research import *
rows=[]
def add(article,url,image_url):
 r=s.get(image_url,timeout=25);r.raise_for_status();im=Image.open(io.BytesIO(r.content));fn='castrol-'+article+('.png' if im.format=='PNG' else '.jpg');(OUT/fn).write_bytes(r.content)
 rows.append({'article':article,'url':url,'images':[{'file':'photo-sources/oils/'+fn,'image_url':image_url,'width':im.width,'height':im.height}]})
 (ROOT/'oils-castrol-downloads.json').write_text(json.dumps(rows,ensure_ascii=False,indent=2),encoding='utf8')
add('56834','https://www.eoil.sk/castrol-magnatec-professional-c3-5w-30-4l/5255','https://www.eoil.sk/files/photo/2017-02/3098/42d7c1/650x800.png')
add('56847','https://www.motoroeldirekt.at/castrol-magnatec-15w-40-a3-b4-motoroel-1l-819933','https://www.motoroeldirekt.at/media/catalog/product/cache/2/image/9df78eab33525d08d6e5fb8d27136e95/pim/CA00390_Vorne.jpg')
add('56844','https://hbt.com.pl/produkt/olej-silnikowy-castrol-magnatec-15w-40-polsyntetyczny-4-l-151b4b/','https://hbt.com.pl/wp-content/uploads/2026/11/151B4B.jpg')
add('GTX4','https://www.misteroil.eu/en-eu/shop/product/4211/castrol-gtx','https://www.misteroil.eu/images/shop_product/c_c/W1250x1250/castrol-gtx-20w50-4l-1.png')
add('58635','https://www.micksgarage.com/d/engine-oils-and-lubricants/products/1457463/castrol-magnatec-10w40-a3-b4-semi-synthetic-engine-oil-5-litre','https://imagetin.micksgarage.com/images/micksgarage-ie/3486a2de-a/castrol_magnatec_10w40_a3_-_b4_semi_synthetic_engine_oil_-_bottle_front_277a6b.jpg')
print([(x['article'],x['images'][0]['width'],x['images'][0]['height']) for x in rows])
from PIL import ImageOps,ImageDraw
out=Image.new('RGB',(1000,250),'white');d=ImageDraw.Draw(out)
for i,x in enumerate(rows):
 out.paste(ImageOps.contain(Image.open(ROOT/x['images'][0]['file']).convert('RGB'),(185,210)),(i*200,0));d.text((i*200,215),x['article'],fill='black')
out.save(ROOT/'oils-castrol-contact.jpg')
