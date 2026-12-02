from oils_research import *
def save_page(url,slug):
 t=s.get(url,timeout=25).text;(OUT/(slug+'.html')).write_text(t,encoding='utf8');return t
if __name__=='__main__':
 t=save_page('https://autoshop.waw.pl/pl/p/Shell-HELIX-Ultra-5W40-4L/132','shell-ultra-5w40-4l')
 print(len(t));print('\n'.join(re.findall(r'<img[^>]*>',t)[:30]))
 print('\n'.join(re.findall(r'<a[^>]+href="[^"]*(?:[.]jpg|[.]png)[^"]*"[^>]*>',t)))
