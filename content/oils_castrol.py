from oils_research import *
urls=[
'https://autoplus.de/product/castol-edge-fst-5w30-5l-58674-1070',
'https://www.eoil.sk/castrol-magnatec-professional-c3-5w-30-4l/5255',
'https://www.motoroeldirekt.at/castrol-magnatec-15w-40-a3-b4-motoroel-1l-819933',
'https://www.micksgarage.com/d/engine-oils-and-lubricants/products/1457463/castrol-magnatec-10w40-a3-b4-semi-synthetic-engine-oil-5-litre',
'https://www.misteroil.eu/en-eu/shop/product/4211/castrol-gtx',
'https://www.kruno.si/trgovina/olje-castrol-magnatec-15w40-5l-10339126/'
]
def get(url):
 try:
  r=s.get(url,timeout=25);r.raise_for_status();t=r.text;slug=url.rstrip('/').split('/')[-1];(OUT/('castrol-'+slug+'.html')).write_text(t,encoding='utf8');title=re.search('<title>(.*?)</title>',t,re.S)
  return {'url':url,'title':html.unescape(title.group(1)) if title else slug,'length':len(t),'images':[tag for tag in re.findall(r'<img[^>]*>',t,re.S) if re.search('edge|castrol|gtx|magnatec|151B4',tag,re.I)]}
 except Exception as e:return {'url':url,'error':str(e)}
results=list(ThreadPoolExecutor(6).map(get,urls));(ROOT/'oils-castrol-research.json').write_text(json.dumps(results,ensure_ascii=False,indent=2),encoding='utf8');print(json.dumps(results,ensure_ascii=False,indent=2))
