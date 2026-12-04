import test from 'node:test';
import assert from 'node:assert/strict';
import { createOrdersService } from '../server/orders.mjs';
import { createTelegramRoleStore } from '../server/telegramRoles.mjs';
import { orderCommand } from './helpers/orderRedis.mjs';

const order = { customerName: 'Анна', customerPhone: '+37377712345', items: [{ id: 'p1', name: 'АКБ', quantity: 1 }] };
const request = (key, body = order) => new Request('https://akb-auto.vercel.app/api/orders', {
  method: 'POST', headers: { 'content-type': 'application/json', 'idempotency-key': key }, body: JSON.stringify(body),
});

test('a Redis command error inside HTTP 200 must not acknowledge or notify an order', async () => {
  let notifications = 0;
  const svc = createOrdersService({ kvUrl: 'https://redis.test', kvToken: 'test', webhookUrl: 'https://notify.test', fetchImpl: async (url, init) => {
    if (String(url).startsWith('https://notify.test')) { notifications++; return Response.json({ ok: true }); }
    if (String(url).endsWith('/pipeline') && JSON.parse(init.body)[0][0] === 'INCR') return Response.json([{result:1},{result:1},{result:1},{result:1}]);
    return Response.json([{error:'WRONGTYPE'},{result:1},{result:'OK'}]);
  }});
  assert.equal((await svc(request('request-storage-error-123'))).status, 502);
  assert.equal(notifications, 0);
});

test('a failed claim write cannot report success', async () => {
  const store = createTelegramRoleStore({ kvUrl: 'https://redis.test', kvToken:'test', fetchImpl: async (url) =>
    String(url).includes('/get/') ? Response.json({result:JSON.stringify({id:'AKB-261205-1234'})}) : Response.json({error:'write failed'}) });
  const result = await store.claimOrder({orderId:'AKB-261205-1234',actorChatId:'123',actorName:'Анна'});
  assert.equal(result.ok, false);
});

test('recent order summaries reflect the authoritative claim, including legacy list entries', async () => {
  const current = {id:'AKB-261205-1234',claimedBy:{chatId:'123',name:'Анна'}};
  const store = createTelegramRoleStore({ kvUrl:'https://redis.test',kvToken:'test',fetchImpl:async (url,init) => {
    if(String(url).includes('/get/')) return Response.json({result:JSON.stringify(current)});
    const cmd=JSON.parse(init.body);
    return Response.json({result:cmd[0]==='LRANGE'?[JSON.stringify({id:current.id})]:null});
  }});
  assert.equal((await store.listRecentOrders())[0]?.claimedBy?.chatId,'123');
});

test('concurrent retries across server instances create one order and one notification; changed payload conflicts', async () => {
  const state=new Map(); let notifications=0;
  const fetchImpl=async (url,init) => {
    if(String(url)==='https://notify.test/') {notifications++;return Response.json({ok:true});}
    if(String(url).endsWith('/pipeline')) return Response.json([{result:1},{result:1},{result:1},{result:1}]);
    return orderCommand(JSON.parse(init.body),state) || Response.json({error:'unexpected command'});
  };
  const config={kvUrl:'https://redis.test',kvToken:'test',webhookUrl:'https://notify.test/',fetchImpl};
  const a=createOrdersService(config),b=createOrdersService(config);
  const replies=await Promise.all([a(request('retry-test-request-1234')),b(request('retry-test-request-1234'))]);
  assert.deepEqual(replies.map(r=>r.status),[201,201]);
  const bodies=await Promise.all(replies.map(r=>r.json()));
  assert.equal(bodies[0].order.id,bodies[1].order.id);
  assert.equal(notifications,1);
  assert.equal(state.get('akb:orders:recent').length,1);
  assert.equal((await a(request('retry-test-request-1234',{...order,customerName:'Другой'}))).status,409);
});

test('two concurrent sellers cannot both claim the same order', async () => {
  const state=new Map([['akb:order:AKB-261205-ABCD',JSON.stringify({id:'AKB-261205-ABCD'})]]);
  const fetchImpl=async (_url,init)=>orderCommand(JSON.parse(init.body),state);
  const config={kvUrl:'https://redis.test',kvToken:'test',fetchImpl};
  const a=createTelegramRoleStore(config),b=createTelegramRoleStore(config);
  const results=await Promise.all([a.claimOrder({orderId:'AKB-261205-ABCD',actorChatId:'111',actorName:'A'}),b.claimOrder({orderId:'AKB-261205-ABCD',actorChatId:'222',actorName:'B'})]);
  assert.equal(results.filter(r=>r.ok).length,1);
  assert.equal(results.filter(r=>r.alreadyClaimed).length,1);
});

test('a failed recent-orders index read is not an empty successful list', async()=>{
  const store=createTelegramRoleStore({kvUrl:'https://redis.test',kvToken:'test',fetchImpl:async()=>Response.json({error:'Redis unavailable'})});
  await assert.rejects(()=>store.listRecentOrders(),/загрузить/);
});
