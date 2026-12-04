// Stateful Redis protocol double for service-level race and retry tests.
export function orderCommand(cmd, state = new Map()) {
  if (cmd[0] !== 'EVAL') return null;
  if (cmd[1].includes('AKB_CREATE_ORDER_V1')) {
    const [, , , orderKey, recentKey, requestKey, raw, fingerprint, , id] = cmd;
    const prev = state.get(requestKey);
    if (prev) return Response.json({result:prev.fingerprint !== fingerprint ? ['CONFLICT',''] : ['EXISTING',state.get(prev.orderKey)]});
    if (state.has(orderKey)) return Response.json({result:['ERROR','']});
    state.set(orderKey,raw);state.set(requestKey,{fingerprint,orderKey});
    state.set(recentKey,[id,...(state.get(recentKey)||[])].slice(0,200));
    return Response.json({result:['CREATED',raw]});
  }
  if (cmd[1].includes('AKB_CLAIM_ORDER_V1')) {
    const [, , , key, actor, name, time] = cmd;
    const raw=state.get(key);
    if (!raw) return Response.json({result:['MISSING','']});
    const order=JSON.parse(raw);
    if(order.claimedBy?.chatId && order.claimedBy.chatId!==actor) return Response.json({result:['CLAIMED',raw]});
    order.claimedBy ||= {chatId:actor,name,claimedAt:Number(time)};
    const saved=JSON.stringify(order);state.set(key,saved);
    return Response.json({result:['OK',saved]});
  }
  return null;
}
