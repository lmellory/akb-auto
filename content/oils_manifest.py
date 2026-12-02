from oils_research import *
data=json.loads((ROOT.parent/'public/data.js').read_text(encoding='utf8').removeprefix('window.AKB_DATA = ').strip().rstrip(';'))
products=data['products']
manifest=[]
def add(article,brand,r,evidence):
 p=next(p for p in products if p['article']==article and p['brand']==brand)
 manifest.append({'product_id':p['id'],'brand':brand,'article':article,'source_file':r['file'],'source_url_or_note':r['url'],'image_url':r['image_url'],'width':r['width'],'height':r['height'],'confidenceEvidence':evidence})
 (ROOT/'photos-oils.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2),encoding='utf8')
def manufacturer():
 rows=json.loads((ROOT/'oils-mitan-research.json').read_text(encoding='utf8'))
 mapping=[('0040','alpine-gear-oil-sae-80w-90-gl-4-en','80W-90 GL4, 1L; manufacturer 0100681'),('0044','alpine-syngear-sae-75w-90-en','Syngear 75W-90, API GL4/GL5, 1L'),('0050','alpine-2t-spezial-en','2T Special semi-synthetic, 1L'),('0051','alpine-2t-synthetic-en','2T Synthetic, 1L'),('0056','alpine-rs-0w-30-en','RS 0W-30, 5L'),('00596','alpine-pd-5w-40-en','PD 5W-40 VW505.01 Pump Duse, 5L'),('0071','alpine-rst-15w-40-en','RST 15W-40 SF/CD, 5L'),('0073','alpine-rsx20w-50-en','RSX 20W-50 SF/CD, 5L'),('43301L','alpine-2t-en','2T mineral, 1L')]
 for article,slug,description in mapping:
  r=next(r for r in rows if r['url'].endswith('/'+slug))
  im=r['images'][0].copy();im['url']=r['url']
  add(article,'Alpine',im,'Exact named line/formula/viscosity and displayed bottle volume match: '+description+'. Original manufacturer MITAN photo and product specification page. Catalog article '+article+' is an internal store code, not claimed to equal current MITAN product number. Volume visually verified on original label; not a generic representative bottle.')
def distributors():
 rows=json.loads((ROOT/'oils-dist-downloads.json').read_text(encoding='utf8'))
 mapping=[
 ('00808','Shell','motorovy-olej-shell-helix-hx7-professional-av-5w-30-5l','Helix HX7 Professional AV 5W-30 5L; VW505.01'),
 ('00806','Shell','motorovy-olej-shell-helix-hx7-professional-av-5w-30-1l','Helix HX7 Professional AV 5W-30 1L; VW505.01'),
 ('00601','Shell','motorovy-olej-shell-helix-hx7-10w-40-1l','Helix HX7 10W-40 1L'),
 ('00604','Shell','motorovy-olej-shell-helix-hx7-10w-40-4l','Helix HX7 10W-40 4L'),
 ('00401','Shell','motorovy-olej-shell-helix-hx6-10w-40-1l','Helix HX6 10W-40 1L'),
 ('00804','Shell','motorovy-olej-shell-helix-hx7-5w-40-4l','Helix HX7 5W-40 4L'),
 ('01301','Shell','motorovy-olej-shell-helix-ultra-ect-c3-5w-30-1l','Helix Ultra ECT C3 5W-30 1L; MB229.51 supported by official Shell https://www.shell.com/motorist/oils-lubricants/helix-for-cars/shell-helix-ultra/shell-helix-ultra-ect-c3-5w-30.html'),
 ('01304','Shell','motorovy-olej-shell-helix-ultra-ect-c3-5w-30-4l','Helix Ultra ECT C3 5W-30 4L'),
 ('01401','Shell','shell-helix-ultra-racing-10w-60-1l-pv1629','Helix Ultra Racing 10W-60 1L; source maximum image is 341x348'),
 ('01404','Shell','shell-helix-ultra-racing-10w-60-4l-pv1637','Helix Ultra Racing 10W-60 4L'),
 ('152A0E','Aral','aral-super-tronic-longlife-iii-5w-30-motoroel-5l-826290','SuperTronic Longlife III 5W-30 5L; exact manufacturer article 152A0E')]
 for article,brand,slug,description in mapping:
  r=next(r for r in rows if r['url'].endswith('/'+slug));im=r['images'][0].copy();im['url']=r['url']
  add(article,brand,im,'Matched exact product line, viscosity and packaging size: '+description+'. Visually verified clean product photo without retailer watermark. '+('Catalog article '+article+' is an internal store code and not claimed as a Shell manufacturer number.' if brand=='Shell' else 'Manufacturer article verified on source product page.'))
def hbt():
 rows=json.loads((ROOT/'oils-hbt-downloads.json').read_text(encoding='utf8'))
 mapping=[('00201',3080,'Helix HX3 15W-40 1L'),('00404',54345,'Helix HX6 10W-40 4L'),('00701',3062,'Helix HX7 Diesel 10W-40 1L'),('00704',3060,'Helix HX7 Diesel 10W-40 4L'),('00801',3042,'Helix HX7 5W-40 1L'),('00901',2937,'Helix Ultra 5W-40 1L, API SN/CF'),('00904',2932,'Helix Ultra 5W-40 4L, API SN/CF ACEA A3/B4'),('01001',2923,'Helix Ultra 5W-30 AB 1L MB229.5; distributor explicitly states previous product name Shell Helix Ultra AB 5W-30'),('01101',3164,'Helix Ultra Professional AG 5W-30 1L, GM dexos2 ACEA C3'),('01201',3104,'Helix Ultra Professional AV-L 5W-30 1L, ACEA C3 VW504.00/507.00'),('01401',2897,'Helix Ultra Racing 10W-60 1L')]
 for article,productid,description in mapping:
  manifest[:]=[x for x in manifest if not(x['brand']=='Shell' and x['article']==article)]
  r=next(r for r in rows if r['id']==productid);im=r['images'][0].copy();im['url']=r['url']
  add(article,'Shell',im,'Exact named product line/formula, viscosity and visibly labelled bottle volume verified: '+description+'. Original HBT Roltrac distributor product photo; public product page and public WooCommerce catalog metadata saved as evidence. Catalog '+article+' is an internal store article, not a Shell manufacturer code. Clean photo without retailer watermark. Rejected HBT 55L ECT listing because its image is a 4L bottle.')
def final_additions():
 rows=json.loads((ROOT/'oils-alpine-bg-downloads.json').read_text(encoding='utf8'))
 r=next(r for r in rows if r['url'].endswith('/alpine-longlife-iii-5w-30-1l'));im=r['images'][0].copy();im['url']=r['url']
 add('0058','Alpine',im,'Exact Longlife III 5W-30 1L bottle, photographed by Bulgarian Alpine distributor. Page names manufacturer article 0100281, ACEA C3, VW504.00/507.00, MB229.51 and BMWLL04. Catalog 0058 is an internal store code; not claimed as manufacturer code. Actual gold 1L bottle visually verified; no retailer watermark.')
 rows=json.loads((ROOT/'oils-castrol-downloads.json').read_text(encoding='utf8'))
 descriptions={'56847':'Magnatec 15W-40 A3/B4 1L','56844':'Magnatec 15W-40 A3/B4 4L','GTX4':'GTX 20W-50 4L','58635':'Magnatec 10W-40 A3/B4 5L (front label A/B, distributor explicitly lists A3/B4 specification and 5L volume)'}
 for r in rows:
  if r['article'] not in descriptions:continue
  im=r['images'][0].copy();im['url']=r['url'];article=r['article']
  add(article,'Castrol',im,'Exact named product line/viscosity and visibly labelled volume: '+descriptions[article]+'. Source public distributor/retailer product page and original downloaded image. Article '+article+' matched by all product characteristics rather than assuming it is the current Castrol manufacturer code. Clean product image without retailer watermark. Professional C3 4L result was rejected because its purported product image was only a brand logo.')
if __name__=='__main__':
 manufacturer();distributors();hbt();final_additions();print('saved',len(manifest))
