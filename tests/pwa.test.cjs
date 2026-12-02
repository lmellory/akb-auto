const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const pub=path.resolve(__dirname,'../public');
const manifest=JSON.parse(fs.readFileSync(path.join(pub,'manifest.webmanifest'),'utf8'));
test('manifest defines standalone launch, scope and install icons',()=>{
 assert.equal(manifest.display,'standalone');assert.equal(manifest.scope,'./');assert.equal(manifest.start_url,'./index.html#/');
 for(const size of ['192x192','512x512'])assert(manifest.icons.some(i=>i.sizes===size));
 assert(manifest.icons.some(i=>i.purpose==='maskable'));
 for(const icon of manifest.icons)assert(fs.existsSync(path.join(pub,icon.src)));
});
async function harness(){
 const handlers={},store=new Map(),deleted=[];let respond,wait;
 const ctx={URL,Response,Promise,console,fetch:async()=>{throw Error('offline')},caches:{open:async()=>({addAll:async files=>{for(const file of files){assert(fs.existsSync(path.join(pub,file==='./'?'index.html':file.split('?')[0])));store.set(new URL(file,'https://example.test/demo/').href,new Response(file))}},put:async()=>{}}),match:async key=>store.get(typeof key==='string'?key:key.url),keys:async()=>['akb-portfolio-old','another-app'],delete:async key=>deleted.push(key)},self:{location:{origin:'https://example.test'},registration:{scope:'https://example.test/demo/'},clients:{claim:async()=>{}},skipWaiting:async()=>{},addEventListener:(name,fn)=>handlers[name]=fn}};
 vm.runInNewContext(fs.readFileSync(path.join(pub,'sw.js'),'utf8'),ctx);
 await handlers.install({waitUntil:p=>wait=p});await wait;
 return {handlers,deleted,store,nav:async url=>{handlers.fetch({request:{url,method:'GET',mode:'navigate'},respondWith:p=>respond=p});return await respond},activate:async()=>{handlers.activate({waitUntil:p=>wait=p});await wait}};
}
test('offline install precaches only files that exist',async()=>{const h=await harness();assert(h.store.size>=40)});
test('offline root launch returns cached app document',async()=>{const h=await harness();const response=await h.nav('https://example.test/demo/index.html');assert.equal(await response.text(),'./index.html')});
test('offline deep catalog navigation redirects into the cached app route',async()=>{const h=await harness();const response=await h.nav('https://example.test/demo/catalog/list/batteries/');assert.equal(response.status,302);assert.equal(response.headers.get('location'),'https://example.test/demo/index.html#/catalog/batteries')});
test('activation deletes only this app previous caches',async()=>{const h=await harness();await h.activate();assert.deepEqual(h.deleted,['akb-portfolio-old'])});

test('a published app shell requests versioned scripts and styles',()=>{
 const html=fs.readFileSync(path.join(pub,'index.html'),'utf8');
 for(const asset of ['styles.css','data.js','media.js','domain.js','app.js','pwa.js']){
  assert(html.includes(asset+'?v='),'Unversioned resource: '+asset);
 }
});

test('offline install includes every versioned app-shell resource',async()=>{
 const h=await harness();
 const html=fs.readFileSync(path.join(pub,'index.html'),'utf8');
 const resources=[...html.matchAll(/(?:src|href)="([^"#]+\?v=[a-f0-9]+)"/g)].map(m=>m[1]);
 assert(resources.length>=6);
 for(const resource of resources)assert(h.store.has(new URL(resource,'https://example.test/demo/').href),resource);
});
