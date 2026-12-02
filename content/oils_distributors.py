from oils_research import *
urls=[
'https://www.oleje-shell.cz/osobni',
'https://www.automax-group.com/shell-helix-ultra-racing-10w-60-p1687',
'https://www.prodejoleju.cz/produkt/shell-helix-hx7-professional-av-5w-30-1l',
'https://www.motoroeldirekt.at/aral-super-tronic-longlife-iii-5w-30-motoroel-5l-826290',
'https://www.olejacek.cz/oleje-castrol/motorove-oleje-castrol/edge/motorove-oleje-castrol-edge-10w-60/'
]
def get(url):
 try:
  t=s.get(url,timeout=25).text
  slug=url.rstrip('/').split('/')[-1]
  (OUT/('dist-'+slug+'.html')).write_text(t,encoding='utf8')
  images=re.findall(r'<img[^>]*>',t,re.S)
  anchors=re.findall(r'<a[^>]+href="([^"]+)"[^>]*>',t)
  return {'url':url,'length':len(t),'images':[x for x in images if re.search('shell|helix|aral|tronic|castrol|10w.?60',x,re.I)],'links':[x for x in dict.fromkeys(anchors) if re.search('helix|super-tronic|10w-60',x,re.I)]}
 except Exception as e:return {'url':url,'error':str(e)}
if __name__=='__main__':
 results=list(ThreadPoolExecutor(5).map(get,urls));(ROOT/'oils-dist-research.json').write_text(json.dumps(results,ensure_ascii=False,indent=2),encoding='utf8');print(json.dumps(results,ensure_ascii=False,indent=2))
