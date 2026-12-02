"""Generate portable route entry files, app icons and an offline worker."""
from pathlib import Path
from urllib.parse import unquote, quote
from PIL import Image, ImageDraw
import json,hashlib,re
ROOT=Path(__file__).resolve().parents[1];PUB=ROOT/'public'
data=json.loads((PUB/'data.js').read_text(encoding='utf-8').split('=',1)[1].strip().removesuffix(';'))

def route(path):
    decoded=unquote(path)
    if decoded=='/':return '#/'
    if decoded.startswith('/catalog/list/'):return '#/catalog/'+decoded.split('/')[3]
    if decoded=='/article/delivery':return '#/delivery'
    if decoded.startswith('/article/'):return '#/article/'+decoded.split('/')[2]
    if decoded.startswith('/news/index/'):return '#/news/'+decoded.split('/')[3]
    if decoded.startswith('/tecdoc/car/'):return '#/tecdoc?brand='+quote(decoded.split('/')[5])
    if decoded.startswith('/tecdoc/model/'):return '#/model?path='+quote(path,safe='')
    if decoded.startswith('/tecdoc'):return '#/tecdoc'
    if decoded.startswith('/search/article/'):
        p=next((p for p in data['products'] if unquote(p['sourcePath'])==decoded),None)
        return '#/product/'+p['id'] if p else '#/search?q='+quote(decoded.split('/')[3])
    if decoded=='/contacts':return '#/contacts'
    if decoded=='/cart':return '#/cart'
    if decoded.startswith('/user/'):return '#/account/'+('register' if decoded.endswith('register') else 'recover' if decoded.endswith('lostpasswd') else 'login')
    return '#/404'

manifest_file=ROOT/'reference/manifest.json'
manifest=json.loads(manifest_file.read_text(encoding='utf-8')) if manifest_file.exists() else {'pages':[{'path':e['source']} for e in json.loads((ROOT/'route-map.json').read_text(encoding='utf-8'))]}
paths=set(v['path'] for v in manifest['pages'])
paths.update(p['sourcePath'] for p in data['products'])
paths.update(m['path'] for c in data['cars'] for m in c['models'])
paths.update(['/cart','/user/login','/user/register','/user/lostpasswd','/tecdoc'])
entries=[]
for path in sorted(paths):
    if path=='/':continue
    parts=[re.sub(r'[<>:"\\|?*]','_',unquote(p)) for p in path.strip('/').split('/')]
    target=PUB.joinpath(*parts,'index.html');target.parent.mkdir(parents=True,exist_ok=True)
    href='../'*len(parts)+'index.html'+route(path)
    text='<!doctype html><html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>AKB — раздел каталога</title></head><body><p><a id="open" href="'+href.replace('&','&amp;').replace('"','&quot;')+'">Открыть раздел AKB</a></p><script>location.replace(document.getElementById("open").href)</script></body></html>'
    target.write_text(text,encoding='utf-8');entries.append({'source':path,'entry':target.relative_to(PUB).as_posix(),'route':route(path)})
(ROOT/'route-map.json').write_text(json.dumps(entries,ensure_ascii=False,indent=2),encoding='utf-8')
for name,size in [('icon-192.png',192),('icon-512.png',512),('icon-maskable-512.png',512),('apple-touch-icon.png',180)]:
    scale=4;im=Image.new('RGB',(size*scale,size*scale),'#d51d3b');draw=ImageDraw.Draw(im);pad=.30 if 'maskable' in name else .23
    points=[(.57,.18),(.27,.55),(.47,.55),(.40,.83),(.75,.43),(.54,.43)]
    if 'maskable' in name:points=[(.5+(x-.5)*.8,.5+(y-.5)*.8) for x,y in points]
    draw.polygon([(int(x*size*scale),int(y*size*scale)) for x,y in points],fill='white');im.resize((size,size),Image.Resampling.LANCZOS).save(PUB/'assets'/name)
assets=['./','./index.html','./styles.css','./app.js','./domain.js','./media.js','./data.js','./pwa.js','./manifest.webmanifest']+['./'+p.relative_to(PUB).as_posix() for p in (PUB/'assets').iterdir() if p.is_file()]
index_path=PUB/'index.html'
canonical_index=re.sub(r'\?v=[a-f0-9]+','',index_path.read_text(encoding='utf-8'))
photo_bytes=b''.join(p.read_bytes() for p in sorted((PUB/'assets/products').rglob('*')) if p.is_file())
digest=hashlib.sha256(photo_bytes+b''.join((PUB/p[2:]).read_bytes() for p in assets if p not in ('./','./index.html'))+canonical_index.encode()+Path(__file__).read_bytes()).hexdigest()[:12]
versioned=['styles.css','data.js','media.js','domain.js','app.js','pwa.js']
index=canonical_index
for name in versioned:
    index=index.replace('"'+name+'"','"'+name+'?v='+digest+'"')
index_path.write_text(index,encoding='utf-8')
assets+=['./'+name+'?v='+digest for name in versioned]
sw="""'use strict';
const CACHE='akb-portfolio-__VERSION__', PREFIX='akb-portfolio-';
const FILES=__FILES__;
const ROUTES=__ROUTES__;
self.addEventListener('install',event=>{event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(FILES)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',event=>{event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith(PREFIX)&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',event=>{
 if(event.request.method!=='GET'||new URL(event.request.url).origin!==self.location.origin)return;
 if(event.request.mode==='navigate'){event.respondWith(fetch(event.request).catch(()=>{const index=new URL('index.html',self.registration.scope);const url=new URL(event.request.url);if(url.pathname===index.pathname||url.pathname===new URL(self.registration.scope).pathname)return caches.match(index.href);const relative='/'+decodeURIComponent(url.pathname.slice(new URL(self.registration.scope).pathname.length)).replace(/\\/index\\.html$/,'').replace(/\\/+$/,'');return Response.redirect(index.href+(ROUTES[relative]||'#/404'),302)}));return}
 event.respondWith(caches.match(event.request).then(hit=>hit||fetch(event.request).then(response=>{if(response.ok&&new URL(response.url).origin===self.location.origin){const clone=response.clone();caches.open(CACHE).then(cache=>cache.put(event.request,clone))}return response})))
});
""".replace('__VERSION__',digest).replace('__FILES__',json.dumps(assets)).replace('__ROUTES__',json.dumps({unquote(e['source']).rstrip('/'):e['route'] for e in entries},ensure_ascii=False,separators=(',',':')))
(PUB/'sw.js').write_text(sw,encoding='utf-8')
print(json.dumps({'route_entries':len(entries),'precache_files':len(assets),'cache_version':digest}))
