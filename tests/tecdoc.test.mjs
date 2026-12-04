import test from 'node:test';
import assert from 'node:assert/strict';
import { createTecdocService, mediaUrl } from '../server/tecdoc.mjs';
const request=(query,headers={})=>new Request('https://shop.test/api/tecdoc?'+query,{headers});
test('rejects unknown endpoints, invalid identifiers, oversized search and cross-site callers without spending API calls',async()=>{
 let count=0;const service=createTecdocService({reserveBudget:async()=>({status:'allowed'}),apiKey:'private-key',fetchImpl:async()=>{count++;throw Error('unexpected')}});
 for(const q of ['op=https://evil.test','op=models&mfa_id=-1','op=parts&gen_id=1&str_id=2&page=Infinity','op=search&q='+ 'a'.repeat(81),'op=part&id=1&api_key=stolen'])assert.equal((await service(request(q))).status,400,q);
 assert.equal((await service(request('op=makes',{'sec-fetch-site':'cross-site'}))).status,403);assert.equal(count,0);
});
test('sends key only in upstream header, applies bounded params and caches equivalent requests',async()=>{
 let count=0;const service=createTecdocService({reserveBudget:async()=>({status:'allowed'}),apiKey:'private-key',fetchImpl:async(url,opts)=>{count++;assert.equal(new URL(url).origin,'https://tecdoc.site');assert.ok(!url.includes('private-key'));assert.equal(opts.headers['X-API-KEY'],'private-key');assert.equal(new URL(url).searchParams.get('per_page'),'20');return Response.json({success:true,data:{list:[{ART_ID:12,IMAGES:['img/a.webp']}],pagination:{currentPage:1,lastPage:2}}})}});
 const q='op=parts&gen_id=3&str_id=4&page=1';const first=await service(request(q));assert.equal(first.status,200);assert.equal((await first.json()).data.list[0].IMAGES[0],'https://cdn.tecdoc.site/parts/img/a.webp');assert.equal((await service(request(q))).status,200);assert.equal(count,1);
});
test('provider errors never leak credentials or report success; missing credentials stays unavailable',async()=>{
 assert.equal((await createTecdocService({reserveBudget:async()=>({status:'allowed'}),apiKey:''})(request('op=makes'))).status,503);
 const service=createTecdocService({reserveBudget:async()=>({status:'allowed'}),apiKey:'private-key',fetchImpl:async()=>new Response('private-key internal detail',{status:401})});const r=await service(request('op=makes'));assert.equal(r.status,503);assert.ok(!(await r.text()).includes('private-key'));
});
test('success body redacts a reflected key and rejects bad media URLs',async()=>{
 const service=createTecdocService({reserveBudget:async()=>({status:'allowed'}),apiKey:'private-key',fetchImpl:async()=>Response.json({success:true,data:{list:[{NAME:'private-key',IMAGES:['https://evil.test/photo.png','https://cdn.tecdoc.site/parts/img/a.webp?key=private-key']}],total:1}})});const text=await (await service(request('op=makes'))).text();assert.ok(!text.includes('private-key'));assert.ok(!text.includes('evil.test'));
 assert.equal(mediaUrl('javascript:alert(1)'),null);assert.equal(mediaUrl('../private.png'),null);assert.equal(mediaUrl('https://cdn.tecdoc.site/parts/img/a.webp'),'https://cdn.tecdoc.site/parts/img/a.webp');
});
test('throttles repeated uncached requests and does not cache provider failures',async()=>{
 let count=0;const service=createTecdocService({reserveBudget:async()=>({status:'allowed'}),apiKey:'private-key',now:()=>1000,limit:2,fetchImpl:async()=>{count++;return new Response('',{status:500})}});
 assert.equal((await service(request('op=makes'),{ip:'a'})).status,502);assert.equal((await service(request('op=makes'),{ip:'a'})).status,502);assert.equal((await service(request('op=makes'),{ip:'a'})).status,429);assert.equal(count,2);
});

test('normalizes actual provider applicability groups without the documented list wrapper',async()=>{
 const service=createTecdocService({reserveBudget:async()=>({status:'allowed'}),apiKey:'private-key',fetchImpl:async()=>Response.json({success:true,data:{AUDI:[{MODEL:'A3',MS_ID:4955}],VW:[{MODEL:'Golf'}]}})});
 const response=await service(request('op=applicability&id=123&type=PC'));const data=(await response.json()).data;assert.equal(data.list.AUDI[0].MODEL,'A3');assert.equal(data.total,2);
});
test('analog search uses article and brand then drops the original and repeated ids',async()=>{
 const service=createTecdocService({reserveBudget:async()=>({status:'allowed'}),apiKey:'private-key',fetchImpl:async url=>{assert.equal(new URL(url).pathname,'/api/v2/search');assert.equal(new URL(url).searchParams.get('sup_brand'),'BOSCH');return Response.json({success:true,data:{list:[{ART_ID:1},{ART_ID:1},{ART_ID:2},{ART_ID:2}],total:4}})}});
 const response=await service(request('op=analogs&id=1&q=0092S50130&brand=BOSCH'));assert.equal(response.status,200);assert.deepEqual((await response.json()).data.list,[{ART_ID:2}]);
});
