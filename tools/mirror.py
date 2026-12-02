"""Read-only public content snapshot. No login, cart requests or form submissions."""
from pathlib import Path
from urllib.request import Request, build_opener, ProxyHandler
from urllib.parse import urljoin, urlsplit, urldefrag, quote
from html.parser import HTMLParser
from collections import deque
import json, re, time, hashlib, sys

ROOT = Path(__file__).resolve().parents[1]
REF = ROOT / 'reference'
REF.mkdir(exist_ok=True)
(REF / 'pages').mkdir(exist_ok=True)
(REF / 'assets').mkdir(exist_ok=True)
ORIGIN = 'https://akb.md'
opener = build_opener(ProxyHandler({}))
headers = {'User-Agent': 'Mozilla/5.0 (compatible; PortfolioContentSnapshot/1.0)', 'Accept-Language': 'ru,en;q=0.8'}

class Extract(HTMLParser):
    def __init__(self):
        super().__init__(); self.links=[]; self.images=[]; self.title=''; self.text=[]; self.in_title=False
    def handle_starttag(self,tag,attrs):
        a=dict(attrs)
        if tag=='a' and a.get('href'): self.links.append(a['href'])
        if tag=='img' and a.get('src'): self.images.append(a['src'])
        if tag=='title': self.in_title=True
    def handle_endtag(self,tag):
        if tag=='title': self.in_title=False
    def handle_data(self,data):
        if self.in_title: self.title+=data
        if data.strip(): self.text.append(data.strip())

def get(url):
    url=quote(url,safe=':/%?=&+#')
    with opener.open(Request(url,headers=headers),timeout=25) as r:
        if urlsplit(r.url).hostname not in ('akb.md','www.akb.md'): raise ValueError('External redirect skipped')
        return r.read(12_000_000),r.headers.get_content_type(),r.headers.get_content_charset() or 'utf-8'

def public_path(path):
    return path=='/' or path=='/contacts' or bool(re.match(r'^/(article/[^/]+|news/index/\d+|catalog/list/[^/]+|tecdoc(?:/car/[^?#]+)?)$',path))

def main():
    limit=int(sys.argv[1]) if len(sys.argv)>1 else 150
    manifest={'origin':ORIGIN,'retrieved_at':'2026-11-30','pages':[],'assets':[],'failed':[],'discovered':[], 'scope':'Public navigation, category tables, brand articles, news and vehicle selection. Excludes accounts, cart mutations, checkout and external links.'}
    previous=REF/'manifest.json'
    if previous.exists():
        manifest=json.loads(previous.read_text(encoding='utf-8'))
    seen={p['path'] for p in manifest['pages']}
    retry=[v['path'] for v in manifest['failed'] if 'path' in v]
    queue=deque(manifest.get('remaining',[]) + retry if seen else ['/'])
    queued=set(manifest.get('discovered',[])) | set(queue)
    images=set(); asset_urls={v['url'] for v in manifest['assets']}
    start=time.time()
    while queue and len(manifest['pages'])<limit:
        path=queue.popleft()
        if path in seen: continue
        seen.add(path)
        try:
            data,kind,encoding=get(ORIGIN+path)
            if kind not in ('text/html','application/xhtml+xml'): continue
            html=data.decode(encoding,errors='replace'); e=Extract();e.feed(html)
            name=hashlib.sha256(path.encode()).hexdigest()[:16]+'.html'
            (REF/'pages'/name).write_text(html,encoding='utf-8')
            manifest['pages'].append({'path':path,'file':'pages/'+name,'title':e.title.strip(),'bytes':len(data)})
            for link in e.links:
                u=urlsplit(urldefrag(urljoin(ORIGIN+path,link))[0])
                if u.hostname not in ('akb.md','www.akb.md') or u.query or not public_path(u.path): continue
                if u.path not in queued: queued.add(u.path);queue.append(u.path)
            for src in e.images:
                url=urljoin(ORIGIN+path,src)
                if urlsplit(url).hostname in ('akb.md','www.akb.md'): images.add(url)
            print(json.dumps({'page':len(manifest['pages']),'path':path,'queued':len(queue)},ensure_ascii=True),flush=True)
        except Exception as ex:
            manifest['failed'].append({'path':path,'error':str(ex)[:200]})
            print(json.dumps({'failed':path,'error':str(ex)[:160]}),flush=True)
            if path=='/': break
        time.sleep(.25)
        (REF/'manifest.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2),encoding='utf-8')
    for url in sorted(images-asset_urls):
        try:
            data,kind,_=get(url)
            if not kind.startswith('image/'): continue
            ext=Path(urlsplit(url).path).suffix.lower()
            if ext not in ('.png','.jpg','.jpeg','.gif','.svg','.webp'): ext='.img'
            name=hashlib.sha256(url.encode()).hexdigest()[:16]+ext
            (REF/'assets'/name).write_bytes(data)
            manifest['assets'].append({'url':url,'file':'assets/'+name,'bytes':len(data)})
        except Exception as ex: manifest['failed'].append({'asset':url,'error':str(ex)[:160]})
        time.sleep(.15)
    manifest['discovered']=sorted(queued)
    manifest['remaining']=list(queue)
    manifest['elapsed_seconds']=round(time.time()-start)
    (REF/'manifest.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2),encoding='utf-8')
    print(json.dumps({'pages':len(manifest['pages']),'assets':len(manifest['assets']),'failed':len(manifest['failed']),'remaining':len(queue)},ensure_ascii=True))

if __name__=='__main__': main()
