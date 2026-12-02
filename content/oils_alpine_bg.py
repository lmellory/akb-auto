from oils_research import *
base='https://www.alpine-oil.bg'
cats=['/catalog/motorni-masla/masla-za-leki-avtomobili','/catalog/motorni-masla/masla-za-leki-avtomobili?start=15','/catalog/transmisionni-masla/masla-za-skorostna-kutiq','/catalog/transmisionni-masla/masla-za-avtomatichna-skorostna-kutiq','/catalog/chetiritaktovi-i-dvutaktovi-masla','/catalog/spirachna-technost','/catalog/antifrizi','/catalog/technost-za-chistachki']
def fetch(url):
 try:return url,s.get(urljoin(base,url),timeout=25).text
 except Exception as e:return url,str(e)
urls=set()
for url,t in ThreadPoolExecutor(6).map(fetch,cats):
 for u in re.findall('href="([^"]+)"',t):
  if '/catalog/' in u and 'alpine-' in u and re.search(r'/alpine-[^/]+$',u):urls.add(u)
print('pages',len(urls),flush=True)
def get(url):
 try:
  _,t=fetch(url);slug=url.split('/')[-1];(OUT/('bg-'+slug+'.html')).write_text(t,encoding='utf8'); title=re.search('<title>(.*?)</title>',t,re.S)
  candidates=list(dict.fromkeys(x for x in re.findall('href="([^"]+)"',t) if '/files/' in x and re.search('[.](jpg|png)$',x)))
  row={'url':url,'title':html.unescape(title.group(1)) if title else slug,'images':[]}
  for i,u in enumerate(candidates[:1]):
   r=s.get(u,timeout=25);r.raise_for_status();im=Image.open(io.BytesIO(r.content));fn='bg-'+slug+Path(u).suffix;(OUT/fn).write_bytes(r.content);row['images'].append({'file':'photo-sources/oils/'+fn,'image_url':u,'width':im.width,'height':im.height})
  return row
 except Exception as e:return {'url':url,'error':str(e)}
results=[]
for row in ThreadPoolExecutor(6).map(get,sorted(urls)):
 results.append(row);(ROOT/'oils-alpine-bg-downloads.json').write_text(json.dumps(results,ensure_ascii=False,indent=2),encoding='utf8')
print(json.dumps(results,ensure_ascii=False,indent=2))
