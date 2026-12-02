from oils_research import *
base='https://autoshop.waw.pl'
def run():
 pages=[]
 for u in ['/pl/producer/SHELL/25','/pl/producer/SHELL/25/2','/pl/producer/SHELL/25/3']:
  t=s.get(base+u,timeout=25).text;pages.append(t)
  (OUT/('shell-category-'+u.split('/')[-1]+'.html')).write_text(t,encoding='utf8')
 urls=set()
 for t in pages:
  urls.update(urljoin(base,x) for x in re.findall('href="([^"]+)"',t) if '/pl/p/' in x)
 print('product pages',len(urls),flush=True)
 results=[]
 def get(url):
  try:
   t=s.get(url,timeout=25).text
   slug=url.split('/')[-2].lower();(OUT/(slug+'.html')).write_text(t,encoding='utf8')
   tags=re.findall(r'<img[^>]*product-gallery__main-image[^>]*>',t,re.S)
   title=re.search('<title>(.*?)</title>',t,re.S)
   row={'url':url,'title':html.unescape(title.group(1)).strip() if title else slug,'images':[]}
   for tag in tags[:1]:
    srcs=re.findall(r'(/environment/cache/images/productGfx_[^"\s,]+_0_0/[^"\s,]+)',tag)
    if not srcs:
     srcs=re.findall(r'src="([^"]+)"',tag)
    if srcs:
     src=srcs[0];u=urljoin(base,src)
     r=s.get(u,timeout=25);r.raise_for_status();im=Image.open(io.BytesIO(r.content));fn=slug+Path(unquote(src)).suffix;(OUT/fn).write_bytes(r.content)
     row['images'].append({'image_url':u,'file':'photo-sources/oils/'+fn,'width':im.width,'height':im.height})
   return row
  except Exception as e:return {'url':url,'error':str(e)}
 for row in ThreadPoolExecutor(6).map(get,sorted(urls)):
  results.append(row);(ROOT/'oils-shell-research.json').write_text(json.dumps(results,ensure_ascii=False,indent=2),encoding='utf8')
 print(json.dumps(results,ensure_ascii=False,indent=2))
if __name__=='__main__':run()
