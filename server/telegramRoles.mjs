import { CLAIM_ORDER_LUA } from './orderStorage.mjs';
import crypto from 'node:crypto';

export const STAFF_KEY = 'akb:tg:staff';

const STAFF_CAS_LUA = `
local cur = redis.call('GET', KEYS[1])
local curVer = 0
if cur then
  local ok, decoded = pcall(cjson.decode, cur)
  if ok and type(decoded) == 'table' and type(decoded['version']) == 'number' then
    curVer = math.floor(decoded['version'])
  else
    curVer = 1
  end
end
if tonumber(ARGV[1]) ~= curVer then
  return {'CONFLICT', cur or ''}
end
redis.call('SET', KEYS[1], ARGV[2])
return {'OK', tostring(curVer + 1)}
`.trim();

export const ROLE_LABELS = {
  owner: '👑 Создатель',
  chief: '🌟 Главный',
  admin: '🛡 Админ',
  seller: '🧰 Продавец',
  buyer: '🛒 Покупатель',
};

export function normalizeChatId(value) {
  if (typeof value === 'number' && Number.isSafeInteger(value)) {
    return String(value);
  }
  const s = String(value || '').trim();
  return /^-?\d{3,20}$/.test(s) ? s : '';
}

export function normalizeUsername(value) {
  const s = String(value || '')
    .trim()
    .replace(/^@+/, '')
    .toLowerCase();
  return /^[a-z0-9_]{3,32}$/.test(s) ? s : '';
}

function emptyStaffState() {
  return { version: 0, members: {}, updatedAt: null };
}

function parseStaffState(raw) {
  if (!raw) return emptyStaffState();
  try {
    const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return emptyStaffState();
    }
    const members = {};
    if (parsed.members && typeof parsed.members === 'object') {
      for (const [id, entry] of Object.entries(parsed.members)) {
        const cleanId = normalizeChatId(id);
        if (!cleanId || !entry || typeof entry !== 'object') continue;
        const role = ['chief', 'admin', 'seller', 'owner'].includes(entry.role)
          ? entry.role
          : 'seller';
        members[cleanId] = {
          chatId: cleanId,
          role,
          name: String(entry.name || '').slice(0, 120),
          username: normalizeUsername(entry.username),
          receiveOrders: entry.receiveOrders !== false,
          shiftOpen: Boolean(entry.shiftOpen),
          shiftUpdatedAt: typeof entry.shiftUpdatedAt === 'number' ? entry.shiftUpdatedAt : null,
          addedBy: normalizeChatId(entry.addedBy),
          addedAt: typeof entry.addedAt === 'number' ? entry.addedAt : 0,
        };
      }
    }
    return {
      version:
        typeof parsed.version === 'number' && Number.isInteger(parsed.version) && parsed.version >= 0
          ? parsed.version
          : 1,
      members,
      updatedAt: typeof parsed.updatedAt === 'number' ? parsed.updatedAt : null,
    };
  } catch {
    return emptyStaffState();
  }
}

export function resolveMemberRole(state, chatId, ownerId) {
  const id = normalizeChatId(chatId);
  if (!id) return 'buyer';
  if (ownerId && id === normalizeChatId(ownerId)) return 'owner';
  const entry = state?.members?.[id];
  if (!entry) return 'buyer';
  return entry.role === 'owner' ? 'chief' : entry.role;
}

export function canAssignRole(actorRole, targetRole) {
  if (!['chief', 'admin', 'seller', 'buyer'].includes(targetRole)) return false;
  if (actorRole === 'owner') return true;
  if (actorRole === 'chief') return ['admin', 'seller', 'buyer'].includes(targetRole);
  if (actorRole === 'admin') return ['seller', 'buyer'].includes(targetRole);
  return false;
}

export function canManageMember(actorChatId, actorRole, targetChatId, targetRole, ownerId) {
  const cleanTarget = normalizeChatId(targetChatId);
  const cleanOwner = normalizeChatId(ownerId);
  if (!cleanTarget) return false;
  if (cleanOwner && cleanTarget === cleanOwner) return false;
  if (normalizeChatId(actorChatId) === cleanTarget) return false;
  if (actorRole === 'owner') return true;
  if (actorRole === 'chief') return targetRole === 'admin' || targetRole === 'seller';
  if (actorRole === 'admin') return targetRole === 'seller';
  return false;
}

export function computeOrderRecipients(state, { ownerId = '', fallbackChatId = '' } = {}) {
  const cleanOwner = normalizeChatId(ownerId);
  const cleanFallback = normalizeChatId(fallbackChatId);
  const recipientSet = new Set();

  let activeSellersCount = 0;
  let totalSellersCount = 0;

  const members = state?.members || {};
  for (const member of Object.values(members)) {
    const role = cleanOwner && member.chatId === cleanOwner ? 'owner' : member.role;
    if (role === 'seller') {
      totalSellersCount += 1;
      if (member.shiftOpen) {
        activeSellersCount += 1;
        recipientSet.add(member.chatId);
      }
    } else if (role === 'owner' || role === 'chief' || role === 'admin') {
      if (member.receiveOrders !== false) {
        recipientSet.add(member.chatId);
      }
    }
  }

  // Owner always receives orders by default unless explicitly opted out via members[ownerId].receiveOrders === false
  if (cleanOwner && !members[cleanOwner]) {
    recipientSet.add(cleanOwner);
  }

  if (recipientSet.size === 0 && cleanFallback && totalSellersCount === 0 && !members[cleanFallback]) {
    recipientSet.add(cleanFallback);
  }

  return {
    recipients: [...recipientSet],
    activeSellersCount,
    totalSellersCount,
  };
}

export function createTelegramRoleStore({
  kvUrl = '',
  kvToken = '',
  ownerId = '',
  fetchImpl = fetch,
  now = Date.now,
} = {}) {
  const cleanUrl = String(kvUrl || '').trim().replace(/\/+$/, '');
  const cleanToken = String(kvToken || '').trim();
  const cleanOwner = normalizeChatId(ownerId);
  const enabled = Boolean(cleanUrl && cleanToken);

  async function redisGet(key) {
    if (!enabled) return { ok: false, result: null };
    try {
      const res = await fetchImpl(`${cleanUrl}/get/${encodeURIComponent(key)}`, {
        headers: { Authorization: `Bearer ${cleanToken}` },
        signal: AbortSignal.timeout(4000),
      });
      if (!res.ok) return { ok: false, result: null };
      const payload = await res.json().catch(() => null);
      if (!payload || typeof payload !== 'object' || !('result' in payload)) {
        return { ok: false, result: null };
      }
      return { ok: true, result: payload.result };
    } catch {
      return { ok: false, result: null };
    }
  }

  async function redisCommand(cmd) {
    if (!enabled) return { ok: false, result: null };
    try {
      const res = await fetchImpl(cleanUrl, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${cleanToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(cmd),
        signal: AbortSignal.timeout(4000),
      });
      if (!res.ok) return { ok: false, result: null };
      const payload = await res.json().catch(() => null);
      if (!payload || typeof payload !== 'object' || payload.error || !('result' in payload)) return { ok: false, result: null };
      return { ok: true, result: payload.result };
    } catch {
      return { ok: false, result: null };
    }
  }

  async function loadStaffState() {
    if (!enabled) return { ok: false, state: emptyStaffState() };
    const got = await redisGet(STAFF_KEY);
    if (!got.ok) return { ok: false, state: emptyStaffState() };
    return { ok: true, state: parseStaffState(got.result) };
  }

  async function mutateStaffState(mutator) {
    if (!enabled) return { ok: false, error: 'Redis not configured', state: emptyStaffState() };
    for (let attempt = 0; attempt < 3; attempt++) {
      const loaded = await loadStaffState();
      if (!loaded.ok) return { ok: false, error: 'Storage read failed', state: loaded.state };

      const draft = structuredClone(loaded.state);
      const outcome = await mutator(draft);
      if (outcome && outcome.abort) {
        return { ok: false, error: outcome.error || 'Aborted', state: loaded.state };
      }

      const nextState = {
        version: loaded.state.version + 1,
        members: draft.members,
        updatedAt: now(),
      };

      const saved = await redisCommand([
        'EVAL',
        STAFF_CAS_LUA,
        '1',
        STAFF_KEY,
        String(loaded.state.version),
        JSON.stringify(nextState),
      ]);
      if (!saved.ok || !Array.isArray(saved.result)) {
        return { ok: false, error: 'Storage write failed', state: loaded.state };
      }
      if (saved.result[0] === 'OK') {
        return { ok: true, state: nextState, result: outcome?.result };
      }
      // On CONFLICT, retry with latest version
    }
    return { ok: false, error: 'Concurrent modification conflict', state: emptyStaffState() };
  }

  async function recordSeenUser(user) {
    if (!enabled || !user) return;
    const chatId = normalizeChatId(user.id ?? user.chatId);
    if (!chatId) return;
    const name = [user.first_name, user.last_name].filter(Boolean).join(' ').trim() || user.name || '';
    const username = normalizeUsername(user.username);
    const profile = {
      chatId,
      name: name.slice(0, 120),
      username,
      seenAt: now(),
    };
    const serialized = JSON.stringify(profile);
    const cmds = [['SET', `akb:tg:chat:${chatId}`, serialized, 'EX', String(60 * 60 * 24 * 180)]];
    if (username) {
      cmds.push(['SET', `akb:tg:users:${username}`, serialized, 'EX', String(60 * 60 * 24 * 180)]);
    }
    try {
      await fetchImpl(`${cleanUrl}/pipeline`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${cleanToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(cmds),
        signal: AbortSignal.timeout(3000),
      });
    } catch {
      // ignore non-critical profile cache error
    }

    // Keep staff member display name/username fresh if this user is staff
    const loaded = await loadStaffState();
    if (loaded.ok) {
      const existing = loaded.state.members[chatId];
      const isOwnerWithoutRecord = cleanOwner && chatId === cleanOwner && !existing;
      if (isOwnerWithoutRecord || (existing && (existing.name !== profile.name || existing.username !== profile.username))) {
        await mutateStaffState((draft) => {
          if (cleanOwner && chatId === cleanOwner && !draft.members[chatId]) {
            draft.members[chatId] = {
              chatId,
              role: 'owner',
              name: profile.name || 'Создатель',
              username: profile.username,
              receiveOrders: true,
              shiftOpen: false,
              shiftUpdatedAt: null,
              addedBy: 'system',
              addedAt: now(),
            };
          } else if (draft.members[chatId]) {
            draft.members[chatId].name = profile.name || draft.members[chatId].name;
            draft.members[chatId].username = profile.username || draft.members[chatId].username;
          }
        });
      }
    }
  }

  async function findUserByQuery(queryText) {
    const directId = normalizeChatId(queryText);
    if (directId) {
      const cached = await redisGet(`akb:tg:chat:${directId}`);
      if (cached.ok && typeof cached.result === 'string') {
        try {
          const parsed = JSON.parse(cached.result);
          if (parsed?.chatId) return parsed;
        } catch {
          // fallback to bare id
        }
      }
      return { chatId: directId, name: '', username: '' };
    }
    const uname = normalizeUsername(queryText);
    if (uname && enabled) {
      const got = await redisGet(`akb:tg:users:${uname}`);
      if (got.ok && typeof got.result === 'string') {
        try {
          return JSON.parse(got.result);
        } catch {
          return null;
        }
      }
    }
    return null;
  }

  async function assignRole({ actorChatId, targetChatId, targetRole, targetName = '', targetUsername = '' }) {
    const cleanTarget = normalizeChatId(targetChatId);
    if (!cleanTarget) return { ok: false, error: 'Некорректный ID пользователя.' };

    return mutateStaffState((draft) => {
      const actorRole = resolveMemberRole(draft, actorChatId, cleanOwner);
      if (!canAssignRole(actorRole, targetRole)) {
        return { abort: true, error: 'Недостаточно прав для назначения этой роли.' };
      }
      if (cleanOwner && cleanTarget === cleanOwner && targetRole !== 'owner') {
        return { abort: true, error: 'Нельзя изменить роль создателя.' };
      }

      const existing = draft.members[cleanTarget];
      if (existing && !canManageMember(actorChatId, actorRole, cleanTarget, existing.role, cleanOwner) && normalizeChatId(actorChatId) !== cleanTarget) {
        return { abort: true, error: 'Недостаточно прав для изменения этого сотрудника.' };
      }

      if (targetRole === 'buyer') {
        delete draft.members[cleanTarget];
        return { result: { action: 'removed', chatId: cleanTarget } };
      }

      draft.members[cleanTarget] = {
        chatId: cleanTarget,
        role: targetRole,
        name: String(targetName || existing?.name || '').slice(0, 120),
        username: normalizeUsername(targetUsername) || existing?.username || '',
        receiveOrders:
          targetRole === 'chief' || targetRole === 'admin'
            ? existing?.receiveOrders ?? true
            : true,
        shiftOpen: targetRole === 'seller' ? Boolean(existing?.shiftOpen) : false,
        shiftUpdatedAt: existing?.shiftUpdatedAt ?? null,
        addedBy: normalizeChatId(actorChatId),
        addedAt: existing?.addedAt || now(),
      };
      return { result: { action: 'assigned', member: draft.members[cleanTarget] } };
    });
  }

  async function toggleShift({ actorChatId, targetChatId = actorChatId, open }) {
    const cleanActor = normalizeChatId(actorChatId);
    const cleanTarget = normalizeChatId(targetChatId);
    if (!cleanTarget) return { ok: false, error: 'Некорректный ID.' };

    return mutateStaffState((draft) => {
      const actorRole = resolveMemberRole(draft, cleanActor, cleanOwner);
      const target = draft.members[cleanTarget];
      if (!target || target.role !== 'seller') {
        return { abort: true, error: 'Смена доступна только для роли Продавца.' };
      }
      const isSelf = cleanActor === cleanTarget;
      if (!isSelf && !['owner', 'chief', 'admin'].includes(actorRole)) {
        return { abort: true, error: 'Нет прав управлять чужой сменой.' };
      }
      const nextOpen = typeof open === 'boolean' ? open : !target.shiftOpen;
      target.shiftOpen = nextOpen;
      target.shiftUpdatedAt = now();
      return { result: target };
    });
  }

  async function toggleReceiveOrders({ actorChatId }) {
    const cleanActor = normalizeChatId(actorChatId);
    return mutateStaffState((draft) => {
      const actorRole = resolveMemberRole(draft, cleanActor, cleanOwner);
      if (!['owner', 'chief', 'admin'].includes(actorRole)) {
        return { abort: true, error: 'Эта настройка доступна только админам и главным.' };
      }
      const existing = draft.members[cleanActor] || {
        chatId: cleanActor,
        role: actorRole,
        name: 'Руководитель',
        username: '',
        receiveOrders: true,
        shiftOpen: false,
        shiftUpdatedAt: null,
        addedBy: 'system',
        addedAt: now(),
      };
      existing.receiveOrders = !(existing.receiveOrders !== false);
      draft.members[cleanActor] = existing;
      return { result: existing };
    });
  }

  async function createInvite({ actorChatId, role }) {
    if (!enabled) return { ok: false, error: 'Redis не подключён' };
    const loaded = await loadStaffState();
    const actorRole = resolveMemberRole(loaded.state, actorChatId, cleanOwner);
    if (!['chief', 'admin', 'seller'].includes(role) || !canAssignRole(actorRole, role)) {
      return { ok: false, error: 'Недостаточно прав для создания этого приглашения.' };
    }
    const code = crypto.randomBytes(6).toString('hex');
    const payload = JSON.stringify({
      role,
      createdBy: normalizeChatId(actorChatId),
      createdAt: now(),
    });
    const saved = await redisCommand(['SET', `akb:tg:invite:${code}`, payload, 'EX', '86400']);
    if (!saved.ok) return { ok: false, error: 'Не удалось создать приглашение.' };
    return { ok: true, code, role };
  }

  async function consumeInvite({ code, user }) {
    if (!enabled || !/^[a-f0-9]{12}$/i.test(String(code || ''))) {
      return { ok: false, error: 'Ссылка-приглашение недействительна или устарела.' };
    }
    const key = `akb:tg:invite:${code}`;
    const got = await redisGet(key);
    if (!got.ok || typeof got.result !== 'string') {
      return { ok: false, error: 'Ссылка-приглашение уже использована или истекла.' };
    }
    let invite;
    try {
      invite = JSON.parse(got.result);
    } catch {
      return { ok: false, error: 'Приглашение повреждено.' };
    }
    await redisCommand(['DEL', key]);

    const userId = normalizeChatId(user?.id);
    if (!userId) return { ok: false, error: 'Не удалось определить пользователя Telegram.' };
    if (cleanOwner && userId === cleanOwner) {
      return { ok: true, alreadyOwner: true, role: 'owner' };
    }

    const name = [user.first_name, user.last_name].filter(Boolean).join(' ').trim();
    const res = await assignRole({
      actorChatId: invite.createdBy,
      targetChatId: userId,
      targetRole: invite.role,
      targetName: name,
      targetUsername: user.username || '',
    });
    if (!res.ok) return res;
    return { ok: true, role: invite.role, member: res.result?.member };
  }

  async function setPendingPrompt(chatId, promptObj) {
    const cleanId = normalizeChatId(chatId);
    if (!enabled || !cleanId) return;
    if (!promptObj) {
      await redisCommand(['DEL', `akb:tg:prompt:${cleanId}`]);
      return;
    }
    await redisCommand(['SET', `akb:tg:prompt:${cleanId}`, JSON.stringify(promptObj), 'EX', '300']);
  }

  async function getPendingPrompt(chatId) {
    const cleanId = normalizeChatId(chatId);
    if (!enabled || !cleanId) return null;
    const got = await redisGet(`akb:tg:prompt:${cleanId}`);
    if (!got.ok || typeof got.result !== 'string') return null;
    try {
      return JSON.parse(got.result);
    } catch {
      return null;
    }
  }

  async function listRecentOrders(limit = 5) {
    if (!enabled) return [];
    const res = await redisCommand(['LRANGE', 'akb:orders:recent', '0', String(Math.max(0, limit - 1))]);
    if (!res.ok || !Array.isArray(res.result)) throw new Error('Не удалось загрузить список заявок');
    const out = [];
    for (const raw of res.result) {
      if (typeof raw !== 'string') continue;
      let id;
      try { id = raw.startsWith('{') ? JSON.parse(raw)?.id : raw; } catch { continue; }
      if (!/^AKB-[A-Z0-9-]+$/i.test(id || '')) continue;
      const got = await redisGet(`akb:order:${id}`);
      if (!got.ok) throw new Error('Не удалось загрузить актуальные заявки');
      if (typeof got.result !== 'string') continue;
      try { const current = JSON.parse(got.result); if (current?.id === id) out.push(current); } catch { /* skip corrupt record */ }
    }
    return out;
  }

  async function claimOrder({ orderId, actorChatId, actorName }) {
    const actor = normalizeChatId(actorChatId);
    if (!enabled || !actor || !/^AKB-[A-Z0-9-]+$/i.test(String(orderId || ''))) {
      return { ok: false, error: 'Некорректный номер заказа или сотрудник.' };
    }
    const saved = await redisCommand(['EVAL', CLAIM_ORDER_LUA, '1', `akb:order:${orderId}`,
      actor, String(actorName || 'Сотрудник').slice(0,80), String(now())]);
    if (!saved.ok || !Array.isArray(saved.result)) return { ok: false, error: 'Не удалось сохранить назначение. Повторите попытку.' };
    const [tag, raw] = saved.result;
    if (tag === 'MISSING') return { ok: false, error: 'Заказ не найден или срок хранения истёк.' };
    if (!['OK','CLAIMED'].includes(tag)) return { ok: false, error: 'Не удалось сохранить назначение.' };
    try {
      const order = JSON.parse(raw);
      if (tag === 'CLAIMED') return { ok: false, alreadyClaimed: true, claimedBy: order.claimedBy, order };
      return { ok: true, order };
    } catch { return { ok: false, error: 'Запись заказа повреждена.' }; }
  }

  async function getRecipients({ fallbackChatId = '' } = {}) {
    const loaded = await loadStaffState();
    return computeOrderRecipients(loaded.state, {
      ownerId: cleanOwner,
      fallbackChatId,
    });
  }

  return {
    enabled,
    ownerId: cleanOwner,
    loadStaffState,
    mutateStaffState,
    recordSeenUser,
    findUserByQuery,
    assignRole,
    toggleShift,
    toggleReceiveOrders,
    createInvite,
    consumeInvite,
    setPendingPrompt,
    getPendingPrompt,
    listRecentOrders,
    claimOrder,
    getRecipients,
  };
}
