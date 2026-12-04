// Validate key types before writes: Redis scripts are atomic, but runtime errors do not roll back.
export const CREATE_ORDER_LUA = `-- AKB_CREATE_ORDER_V1
local previous = redis.call('GET', KEYS[3])
if previous then
  local record = cjson.decode(previous)
  if record.fingerprint ~= ARGV[2] then return {'CONFLICT', ''} end
  local saved = redis.call('GET', record.orderKey)
  if not saved then return {'ERROR', ''} end
  return {'EXISTING', saved}
end
local recentType = redis.call('TYPE', KEYS[2]).ok
if recentType ~= 'none' and recentType ~= 'list' then return {'ERROR', ''} end
if redis.call('EXISTS', KEYS[1]) == 1 then return {'ERROR', ''} end
redis.call('SET', KEYS[1], ARGV[1], 'EX', ARGV[3])
redis.call('LPUSH', KEYS[2], ARGV[4])
redis.call('LTRIM', KEYS[2], 0, 199)
redis.call('SET', KEYS[3], cjson.encode({fingerprint=ARGV[2],orderKey=KEYS[1]}), 'EX', ARGV[3])
return {'CREATED', ARGV[1]}
`;

export const CLAIM_ORDER_LUA = `-- AKB_CLAIM_ORDER_V1
local raw = redis.call('GET', KEYS[1])
if not raw then return {'MISSING', ''} end
local ok, order = pcall(cjson.decode, raw)
if not ok or type(order) ~= 'table' then return {'ERROR', ''} end
if order.claimedBy and order.claimedBy.chatId then
  if order.claimedBy.chatId ~= ARGV[1] then return {'CLAIMED', raw} end
  return {'OK', raw}
end
order.claimedBy = {chatId=ARGV[1],name=ARGV[2],claimedAt=tonumber(ARGV[3])}
local encoded = cjson.encode(order)
redis.call('SET', KEYS[1], encoded, 'KEEPTTL')
return {'OK', encoded}
`;
