import test from 'node:test';
import assert from 'node:assert/strict';
import { reserveTecdocBudget } from '../server/tecdocBudget.mjs';
import { createTecdocService } from '../server/tecdoc.mjs';

test('missing or failed budget storage never permits a paid upstream request',async()=>{
  assert.equal((await reserveTecdocBudget({})).status,'unavailable');
  for(const fetchImpl of [async()=>new Response('',{status:502}),async()=>Response.json({error:'failed'})]){
    assert.equal((await reserveTecdocBudget({kvUrl:'https://redis.test',kvToken:'test',fetchImpl})).status,'unavailable');
  }
});
test('budget reservation uses one shared atomic command with UTC day/month and validated limits',async()=>{
  let command;
  const result=await reserveTecdocBudget({kvUrl:'https://redis.test',kvToken:'test',stamp:Date.UTC(2026,11,5),dailyLimit:10,monthlyLimit:100,fetchImpl:async(_url,init)=>{
    command=JSON.parse(init.body);return Response.json({result:['ALLOWED',1,1]});
  }});
  assert.equal(result.status,'allowed');assert.equal(command[0],'EVAL');assert.equal(command[2],'2');
  assert.ok(command[3].endsWith('2026-12-05'));assert.ok(command[4].endsWith('2026-12'));
  assert.equal((await reserveTecdocBudget({dailyLimit:0})).status,'unavailable');
});
test('cache and concurrent dedup reserve once; exhausted budget prevents upstream calls',async()=>{
  let reservations=0,upstream=0;
  const svc=createTecdocService({apiKey:'test',reserveBudget:async()=>({status:++reservations===1?'allowed':'exhausted'}),fetchImpl:async()=>{upstream++;return Response.json({success:true,data:{list:[]}});}});
  const request=()=>new Request('https://akb-auto.vercel.app/api/tecdoc?op=makes');
  const results=await Promise.all([svc(request()),svc(request())]);
  assert.deepEqual(results.map(r=>r.status),[200,200]);assert.equal((await svc(request())).status,200);
  assert.equal(reservations,1);assert.equal(upstream,1);
  assert.equal((await svc(new Request('https://akb-auto.vercel.app/api/tecdoc?op=makes&type=CV'))).status,429);
  assert.equal(upstream,1);
});
