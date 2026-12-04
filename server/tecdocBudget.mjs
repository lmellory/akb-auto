export const TECDOC_BUDGET_LUA = `-- AKB_TECDOC_BUDGET_V1
local day = tonumber(redis.call('GET', KEYS[1]) or '0')
local month = tonumber(redis.call('GET', KEYS[2]) or '0')
if not day or not month then return {'ERROR'} end
if day >= tonumber(ARGV[1]) or month >= tonumber(ARGV[2]) then return {'EXHAUSTED'} end
redis.call('INCR', KEYS[1])
redis.call('EXPIRE', KEYS[1], ARGV[3])
redis.call('INCR', KEYS[2])
redis.call('EXPIRE', KEYS[2], ARGV[4])
return {'ALLOWED', day + 1, month + 1}
`;

export async function reserveTecdocBudget({kvUrl='',kvToken='',fetchImpl=fetch,stamp=Date.now(),dailyLimit=1000,monthlyLimit=20000}={}) {
  if (!kvUrl || !kvToken || !Number.isSafeInteger(dailyLimit) || dailyLimit<1 || !Number.isSafeInteger(monthlyLimit) || monthlyLimit<1) return {status:'unavailable'};
  const date=new Date(stamp);
  const day=date.toISOString().slice(0,10), month=day.slice(0,7);
  const dayEnd=Date.UTC(date.getUTCFullYear(),date.getUTCMonth(),date.getUTCDate()+1);
  const monthEnd=Date.UTC(date.getUTCFullYear(),date.getUTCMonth()+1,1);
  try {
    const response=await fetchImpl(kvUrl.replace(/\/+$/,''), {
      method:'POST',headers:{Authorization:`Bearer ${kvToken}`,'Content-Type':'application/json'},
      body:JSON.stringify(['EVAL',TECDOC_BUDGET_LUA,'2',`akb:budget:tecdoc:day:${day}`,`akb:budget:tecdoc:month:${month}`,
        String(dailyLimit),String(monthlyLimit),String(Math.max(60,Math.ceil((dayEnd-stamp)/1000)+60)),String(Math.max(60,Math.ceil((monthEnd-stamp)/1000)+60))]),
      signal:AbortSignal.timeout(3000),
    });
    const payload=response.ok?await response.json():null;
    if (payload?.error || !Array.isArray(payload?.result)) return {status:'unavailable'};
    const tag=payload.result[0];
    return {status:tag==='ALLOWED'?'allowed':tag==='EXHAUSTED'?'exhausted':'unavailable'};
  } catch { return {status:'unavailable'}; }
}
