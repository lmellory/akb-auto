from oils_research import *
rootpage='https://www.oleje-shell.cz'
urls=[
rootpage+'/motorovy-olej-shell-helix-hx7-professional-av-5w-30-5l',
rootpage+'/motorovy-olej-shell-helix-hx7-professional-av-5w-30-1l',
rootpage+'/motorovy-olej-shell-helix-hx7-10w-40-1l',
rootpage+'/motorovy-olej-shell-helix-hx7-10w-40-4l',
rootpage+'/motorovy-olej-shell-helix-hx6-10w-40-1l',
rootpage+'/motorovy-olej-shell-helix-hx7-5w-40-4l',
rootpage+'/motorovy-olej-shell-helix-ultra-5w-40-1l',
rootpage+'/motorovy-olej-shell-helix-ultra-5w-40-4l',
rootpage+'/motorovy-olej-shell-helix-ultra-ect-c3-5w-30-1l',
rootpage+'/motorovy-olej-shell-helix-ultra-ect-c3-5w-30-4l',
rootpage+'/motorovy-olej-shell-helix-ultra-ect-c3-5w-30-55l',
'https://www.automax-group.com/shell-helix-ultra-racing-10w-60-1l-pv1629',
'https://www.automax-group.com/shell-helix-ultra-racing-10w-60-4l-pv1637',
'https://www.automax-group.com/shell-helix-ultra-5w-40-p412',
'https://www.prodejoleju.cz/produkt/shell-helix-hx7-professional-av-5w-30-1l',
'https://www.motoroeldirekt.at/aral-super-tronic-longlife-iii-5w-30-motoroel-5l-826290'
]
def get(url):
 try:
  r=s.get(url,timeout=25);r.raise_for_status();t=r.text;slug=url.rstrip('/').split('/')[-1];(OUT/('dist-'+slug+'.html')).write_text(t,encoding='utf8')
  row={'url':url,'images':[]}
  if 'oleje-shell.cz' in url:
   srcs=re.findall(r'(?:href|src|data-src)="([^"]+)"',t)
   srcs=[urljoin(url,x) for x in srcs if re.search(r'/fotky\d+/fotos/_vyr_[^"<>]*[.](?:jpg|png|webp)$',x)]
  elif 'prodejoleju' in url:srcs=re.findall(r'href="([^" ]+/storage/photo/[^" ]+[.]jpg)"',t)
  elif 'automax' in url:srcs=re.findall(r'(?:href|data-src)="([^" ]*(?:product-images|[.]jpg)[^" ]*)"',t)
  else:srcs=re.findall(r'data-zoom-image="([^"]+)"',t)
  row['candidate_images']=list(dict.fromkeys(srcs))
  for i,src in enumerate(row['candidate_images'][:2]):
   u=urljoin(url,src);r=s.get(u,timeout=20);r.raise_for_status();im=Image.open(io.BytesIO(r.content));fn='dist-'+slug+('-'+str(i) if i else '')+('.webp' if im.format=='WEBP' else '.jpg');(OUT/fn).write_bytes(r.content)
   row['images'].append({'image_url':u,'file':'photo-sources/oils/'+fn,'width':im.width,'height':im.height})
  return row
 except Exception as e:return {'url':url,'error':str(e)}
if __name__=='__main__':
 results=list(ThreadPoolExecutor(6).map(get,urls));(ROOT/'oils-dist-downloads.json').write_text(json.dumps(results,ensure_ascii=False,indent=2),encoding='utf8');print(json.dumps(results,ensure_ascii=False,indent=2))
