import { API_SECURITY_HEADERS, timingSafeEqualStrings } from './security.mjs';
import {
  canAssignRole,
  canManageMember,
  createTelegramRoleStore,
  normalizeChatId,
  normalizeUsername,
  resolveMemberRole,
  ROLE_LABELS,
} from './telegramRoles.mjs';

const SITE_URL = 'https://akb-auto.vercel.app';
const WELCOME_GIF_URL = `${SITE_URL}/assets/tg-welcome-banner.mp4?v=4`;

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...API_SECURITY_HEADERS,
    },
  });
}

function displayPerson(member) {
  const name = member?.name ? member.name.trim() : '';
  const uname = member?.username ? `@${member.username}` : '';
  if (name && uname) return `${name} (${uname})`;
  if (name) return name;
  if (uname) return uname;
  return `ID ${member?.chatId || ''}`;
}

export function formatTelegramOrderText(order, { activeSellersCount = 0, totalSellersCount = 0 } = {}) {
  const lines = [
    `🆕 Новая заявка ${order.id}`,
    `Клиент: ${order.customerName}`,
    `Телефон: ${order.customerPhone}`,
    `Получение: ${
      order.deliveryMethod === 'delivery'
        ? 'Доставка по ПМР'
        : 'Самовывоз (Тирасполь, ул. Котовского, 65)'
    }`,
  ];
  if (order.carLabel) {
    lines.push(`Авто: ${order.carLabel}`);
  }
  if (order.comment) {
    lines.push(`Комментарий: ${order.comment}`);
  }
  lines.push('', 'Позиции:');
  (order.items || []).forEach((item, idx) => {
    const meta = [item.brand, item.article ? `арт. ${item.article}` : ''].filter(Boolean).join(', ');
    lines.push(`${idx + 1}. ${item.name}${meta ? ` [${meta}]` : ''} — ${item.quantity} шт.`);
  });
  if (totalSellersCount > 0) {
    lines.push(
      '',
      activeSellersCount > 0
        ? `🟢 Продавцов на смене: ${activeSellersCount} из ${totalSellersCount}`
        : '⚠️ Сейчас нет продавцов с открытой сменой — заявка передана руководству',
    );
  }
  if (order.claimedBy?.name) {
    lines.push('', `✅ Взял в работу: ${order.claimedBy.name}`);
  }
  return lines.join('\n');
}

function buildReplyKeyboard(role, member) {
  if (role === 'owner' || role === 'chief') {
    const ordersLabel = member?.receiveOrders === false ? '🔕 Копии заказов: Выкл' : '📥 Копии заказов: Вкл';
    return {
      keyboard: [
        [{ text: '👑 Команда и роли' }, { text: ordersLabel }],
        [{ text: '📋 Последние заявки' }, { text: '🌐 Открыть сайт AKB' }],
      ],
      resize_keyboard: true,
    };
  }
  if (role === 'admin') {
    const ordersLabel = member?.receiveOrders === false ? '🔕 Копии заказов: Выкл' : '📥 Копии заказов: Вкл';
    return {
      keyboard: [
        [{ text: '👥 Продавцы и смены' }, { text: ordersLabel }],
        [{ text: '📋 Последние заявки' }, { text: '🌐 Открыть сайт AKB' }],
      ],
      resize_keyboard: true,
    };
  }
  if (role === 'seller') {
    const shiftBtn = member?.shiftOpen ? '🔴 Закрыть смену' : '🟢 Открыть смену';
    return {
      keyboard: [
        [{ text: shiftBtn }, { text: '📋 Последние заявки' }],
        [{ text: '🌐 Открыть сайт AKB' }, { text: '📍 Контакты магазина' }],
      ],
      resize_keyboard: true,
    };
  }
  return {
    keyboard: [
      [{ text: '🛒 Каталог и подбор АКБ' }, { text: '🚗 Подбор по авто' }],
      [{ text: '📍 Адрес и контакты' }, { text: '🌐 Открыть сайт AKB' }],
    ],
    resize_keyboard: true,
  };
}

function buildWelcomeCaption(role, member, inviteNotice = '') {
  const prefix = inviteNotice ? `${inviteNotice}\n\n` : '';
  if (role === 'owner' || role === 'chief' || role === 'admin') {
    const ordersStatus = member?.receiveOrders === false ? '🔕 отключены' : '📥 включены';
    return (
      `${prefix}` +
      `AKB · Автозапчасти и АКБ (Тирасполь)\n` +
      `Ваша роль: ${ROLE_LABELS[role]}\n` +
      `Получение заказов с сайта: ${ordersStatus}\n\n` +
      `Управление штатом, сменами и заявками доступно прямо в меню ниже.`
    );
  }
  if (role === 'seller') {
    const shiftText = member?.shiftOpen
      ? '🟢 Смена ОТКРЫТА — новые заявки с сайта приходят вам сюда.'
      : '🔴 Смена ЗАКРЫТА — откройте смену перед началом работы, чтобы получать заявки.';
    return (
      `${prefix}` +
      `AKB · Кабинет продавца\n` +
      `${shiftText}\n\n` +
      `Используйте кнопку смены внизу или панель управления.`
    );
  }
  return (
    `${prefix}` +
    `Добро пожаловать в магазин AKB (Тирасполь)!\n\n` +
    `🔋 Аккумуляторы Bosch, Varta, Optima, Perion\n` +
    `🛢 Моторные масла Shell, LIQUI MOLY и автохимия\n` +
    `🚗 Подбор запчастей по марке и году авто (TecDoc)\n\n` +
    `📍 Тирасполь, ул. Котовского, 65\n` +
    `📞 +373 (533) 65-088 · Пн–Пт 08:00–18:00, Сб 08:00–16:00`
  );
}

function buildWelcomeInlineMarkup(role, member) {
  if (role === 'seller') {
    return {
      inline_keyboard: [
        [
          {
            text: member?.shiftOpen ? '🔴 Закрыть смену' : '🟢 Открыть смену',
            callback_data: 'shift:toggle',
          },
          { text: '📋 Заявки', callback_data: 'orders:list' },
        ],
        [{ text: '🌐 Открыть каталог AKB', url: `${SITE_URL}/#/catalog/batteries` }],
      ],
    };
  }
  if (role === 'owner' || role === 'chief' || role === 'admin') {
    return {
      inline_keyboard: [
        [
          { text: '👥 Команда и роли', callback_data: 'staff:menu' },
          {
            text: member?.receiveOrders === false ? '🔔 Включить заказы' : '🔕 Откл. себе заказы',
            callback_data: 'self:orders',
          },
        ],
        [
          { text: '📋 Последние заявки', callback_data: 'orders:list' },
          { text: '🌐 Открыть сайт', url: SITE_URL },
        ],
      ],
    };
  }
  return {
    inline_keyboard: [
      [{ text: '🛒 Каталог аккумуляторов и масел', url: `${SITE_URL}/#/catalog/batteries` }],
      [
        { text: '🚗 Подбор по авто', url: `${SITE_URL}/#/tecdoc` },
        { text: '📝 Оформить список', url: `${SITE_URL}/#/cart` },
      ],
    ],
  };
}

function buildStaffPanel({ actorRole, actorMember, state, ownerId }) {
  const members = Object.values(state.members || {});
  const sorted = [...members].sort((a, b) => {
    const rank = { owner: 0, chief: 1, admin: 2, seller: 3, buyer: 4 };
    const rA = rank[ownerId && a.chatId === ownerId ? 'owner' : a.role] ?? 9;
    const rB = rank[ownerId && b.chatId === ownerId ? 'owner' : b.role] ?? 9;
    return rA - rB || a.chatId.localeCompare(b.chatId);
  });

  const sellers = sorted.filter((m) => m.role === 'seller' && (!ownerId || m.chatId !== ownerId));
  const activeSellers = sellers.filter((m) => m.shiftOpen).length;
  const selfOrdersEnabled = actorMember?.receiveOrders !== false;

  const lines = [
    `👥 Управление командой (${ROLE_LABELS[actorRole]})`,
    `Продавцов на смене: ${activeSellers} из ${sellers.length}`,
    `Ваши уведомления о заказах: ${selfOrdersEnabled ? '📥 Вкл' : '🔕 Выкл'}`,
    '',
  ];

  if (sorted.length === 0) {
    lines.push('В штате пока нет добавленных сотрудников.');
  } else {
    sorted.forEach((m) => {
      const mRole = ownerId && m.chatId === ownerId ? 'owner' : m.role;
      const statusSuffix =
        mRole === 'seller'
          ? m.shiftOpen
            ? ' · 🟢 смена открыта'
            : ' · 🔴 смена закрыта'
          : m.receiveOrders !== false
            ? ' · 📥 получает заказы'
            : ' · 🔕 без копий';
      lines.push(`• ${ROLE_LABELS[mRole]} — ${displayPerson(m)}${statusSuffix}`);
    });
  }

  const keyboard = [];

  for (const m of sorted) {
    const mRole = ownerId && m.chatId === ownerId ? 'owner' : m.role;
    if (canManageMember(actorMember?.chatId, actorRole, m.chatId, mRole, ownerId)) {
      const tag =
        mRole === 'seller' ? (m.shiftOpen ? '🟢' : '🔴') : m.receiveOrders !== false ? '📥' : '🔕';
      keyboard.push([
        {
          text: `${tag} ${ROLE_LABELS[mRole].split(' ')[0]} ${displayPerson(m)}`.slice(0, 48),
          callback_data: `staff:user:${m.chatId}`,
        },
      ]);
    }
  }

  const addRow = [];
  if (canAssignRole(actorRole, 'chief')) {
    addRow.push({ text: '🌟 + Главный', callback_data: 'add:chief' });
  }
  if (canAssignRole(actorRole, 'admin')) {
    addRow.push({ text: '🛡 + Админ', callback_data: 'add:admin' });
  }
  if (canAssignRole(actorRole, 'seller')) {
    addRow.push({ text: '🧰 + Продавец', callback_data: 'add:seller' });
  }
  if (addRow.length > 0) keyboard.push(addRow);

  keyboard.push([
    {
      text: selfOrdersEnabled ? '🔕 Отключить мне заказы' : '📥 Включить мне заказы',
      callback_data: 'self:orders',
    },
    { text: '🔄 Обновить', callback_data: 'staff:menu' },
  ]);

  return { text: lines.join('\n'), reply_markup: { inline_keyboard: keyboard } };
}

function buildMemberDetailPanel({ actorChatId, actorRole, target, ownerId }) {
  const tRole = ownerId && target.chatId === ownerId ? 'owner' : target.role;
  const lines = [
    `Карточка сотрудника`,
    `Имя: ${displayPerson(target)}`,
    `Telegram ID: ${target.chatId}`,
    `Текущая роль: ${ROLE_LABELS[tRole]}`,
  ];
  if (tRole === 'seller') {
    lines.push(`Смена: ${target.shiftOpen ? '🟢 Открыта' : '🔴 Закрыта'}`);
  } else {
    lines.push(`Получение заказов: ${target.receiveOrders !== false ? '📥 Включено' : '🔕 Выключено'}`);
  }

  const keyboard = [];
  if (tRole === 'seller') {
    keyboard.push([
      {
        text: target.shiftOpen ? '🔴 Закрыть смену продавца' : '🟢 Открыть смену продавца',
        callback_data: `staff:shift:${target.chatId}`,
      },
    ]);
  }
  if (canManageMember(actorChatId, actorRole, target.chatId, tRole, ownerId)) {
    const roleRow = [];
    if (tRole !== 'chief' && canAssignRole(actorRole, 'chief')) {
      roleRow.push({ text: '🌟 Сделать Главным', callback_data: `setrole:${target.chatId}:chief` });
    }
    if (tRole !== 'admin' && canAssignRole(actorRole, 'admin')) {
      roleRow.push({ text: '🛡 Сделать Админом', callback_data: `setrole:${target.chatId}:admin` });
    }
    if (tRole !== 'seller' && canAssignRole(actorRole, 'seller')) {
      roleRow.push({ text: '🧰 Сделать Продавцом', callback_data: `setrole:${target.chatId}:seller` });
    }
    if (roleRow.length > 0) keyboard.push(roleRow);

    keyboard.push([
      { text: '🗑 Снять роль (Покупатель)', callback_data: `setrole:${target.chatId}:buyer` },
    ]);
  }

  keyboard.push([{ text: '← Назад к команде', callback_data: 'staff:menu' }]);
  return { text: lines.join('\n'), reply_markup: { inline_keyboard: keyboard } };
}

function buildSellerPanel(member) {
  const open = Boolean(member?.shiftOpen);
  const text =
    `🧰 Кабинет продавца\n\n` +
    `Текущий статус смены: ${open ? '🟢 ОТКРЫТА' : '🔴 ЗАКРЫТА'}\n` +
    (open
      ? 'Вы сейчас получаете все новые заказы с сайта AKB. Не забудьте закрыть смену в конце рабочего дня.'
      : 'Пока смена закрыта, новые заказы с сайта вам не приходят. Нажмите кнопку ниже перед началом работы.');

  return {
    text,
    reply_markup: {
      inline_keyboard: [
        [
          {
            text: open ? '🔴 Закрыть смену' : '🟢 Открыть смену',
            callback_data: 'shift:toggle',
          },
        ],
        [{ text: '📋 Последние заявки', callback_data: 'orders:list' }],
      ],
    },
  };
}

export function createTelegramWebhookService({
  botToken = '',
  botUsername = 'acb_md_bot',
  webhookSecret = '',
  kvUrl = '',
  kvToken = '',
  ownerId = '',
  fetchImpl = fetch,
  now = Date.now,
} = {}) {
  const cleanBotToken = String(botToken || '').trim();
  const cleanWebhookSecret = String(webhookSecret || '').trim();
  const cleanBotUsername = String(botUsername || 'acb_md_bot').trim().replace(/^@+/, '');

  const store = createTelegramRoleStore({
    kvUrl,
    kvToken,
    ownerId,
    fetchImpl,
    now,
  });

  async function tgCall(method, body) {
    if (!cleanBotToken) return { ok: false };
    try {
      const res = await fetchImpl(
        `https://api.telegram.org/bot${encodeURIComponent(cleanBotToken)}/${method}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
          signal: AbortSignal.timeout(5000),
          redirect: 'error',
        },
      );
      if (!res.ok) return { ok: false };
      return await res.json().catch(() => ({ ok: false }));
    } catch {
      return { ok: false };
    }
  }

  async function sendHomeMenu({ chatId, role, member, inviteNotice = '', withBanner = true }) {
    const caption = buildWelcomeCaption(role, member, inviteNotice);
    const inlineMarkup = buildWelcomeInlineMarkup(role, member);
    const replyKeyboard = buildReplyKeyboard(role, member);

    if (withBanner) {
      const animRes = await tgCall('sendAnimation', {
        chat_id: chatId,
        animation: WELCOME_GIF_URL,
        caption,
        reply_markup: inlineMarkup,
      });
      if (!animRes.ok) {
        await tgCall('sendMessage', {
          chat_id: chatId,
          text: caption,
          reply_markup: inlineMarkup,
          disable_web_page_preview: true,
        });
      }
      await tgCall('sendMessage', {
        chat_id: chatId,
        text:
          role === 'buyer'
            ? 'Выберите нужный раздел в меню ниже:'
            : `Меню роли (${ROLE_LABELS[role]}) готово:`,
        reply_markup: replyKeyboard,
      });
      return;
    }

    await tgCall('sendMessage', {
      chat_id: chatId,
      text: caption,
      reply_markup: replyKeyboard,
      disable_web_page_preview: true,
    });
  }

  async function sendOrdersList(chatId) {
    let recent;
    try { recent = await store.listRecentOrders(6); } catch {
      await tgCall('sendMessage', { chat_id: chatId, text: 'Не удалось загрузить заявки. Повторите попытку через минуту.' });
      return;
    }
    if (recent.length === 0) {
      await tgCall('sendMessage', {
        chat_id: chatId,
        text: '📋 Последних заявок пока нет.',
      });
      return;
    }
    const lines = ['📋 Последние заявки с сайта:', ''];
    recent.forEach((o) => {
      const claimed = o.claimedBy?.name ? ` · ✅ в работе: ${o.claimedBy.name}` : ' · ⏳ ожидает звонка';
      lines.push(
        `• ${o.id} — ${o.customerName || 'Клиент'} (${o.customerPhone || 'без тел.'}) · ${o.items?.length || 0} поз.${claimed}`,
      );
    });
    await tgCall('sendMessage', {
      chat_id: chatId,
      text: lines.join('\n'),
      disable_web_page_preview: true,
    });
  }

  async function showRoleAssignmentPrompt({ chatId, actorRole, targetRole }) {
    if (!canAssignRole(actorRole, targetRole)) {
      await tgCall('sendMessage', { chat_id: chatId, text: 'Недостаточно прав для этого действия.' });
      return;
    }
    await store.setPendingPrompt(chatId, { action: 'assign', role: targetRole, createdAt: now() });
    const invite = await store.createInvite({ actorChatId: chatId, role: targetRole });
    const linkLine = invite.ok
      ? `1) Отправьте человеку эту одноразовую ссылку (24 ч):\nhttps://t.me/${cleanBotUsername}?start=inv_${invite.code}\n\n`
      : '';

    await tgCall('sendMessage', {
      chat_id: chatId,
      text:
        `Назначение на роль: ${ROLE_LABELS[targetRole]}\n\n` +
        linkLine +
        `2) Или прямо сейчас отправьте в этот чат:\n` +
        `• числовой Telegram ID человека\n` +
        `• его @username (если он уже запускал бота)\n` +
        `• или просто перешлите его сообщение сюда.\n\n` +
        `Для отмены введите /cancel`,
      disable_web_page_preview: true,
    });
  }

  async function handleAssignInput({ chatId, message, promptObj }) {
    const roleToAssign = promptObj.role;
    let target = null;

    // 1. Forwarded message
    const fwdUser = message.forward_from || (message.forward_origin?.type === 'user' ? message.forward_origin.sender_user : null);
    if (fwdUser?.id) {
      target = {
        chatId: normalizeChatId(fwdUser.id),
        name: [fwdUser.first_name, fwdUser.last_name].filter(Boolean).join(' ').trim(),
        username: fwdUser.username || '',
      };
    } else if (message.forward_origin && !fwdUser) {
      await tgCall('sendMessage', {
        chat_id: chatId,
        text: 'У этого пользователя в настройках Telegram скрыт профиль при пересылке. Используйте одноразовую ссылку-приглашение или отправьте его числовой ID / @username.',
      });
      return;
    } else {
      target = await store.findUserByQuery(message.text || '');
      if (!target) {
        await tgCall('sendMessage', {
          chat_id: chatId,
          text:
            `Пользователь «${(message.text || '').trim()}» не найден среди запускавших бота.\n` +
            `Попросите его перейти по ссылке-приглашению или введите числовой Telegram ID. Для отмены: /cancel`,
        });
        return;
      }
    }

    await store.setPendingPrompt(chatId, null);
    const res = await store.assignRole({
      actorChatId: chatId,
      targetChatId: target.chatId,
      targetRole: roleToAssign,
      targetName: target.name,
      targetUsername: target.username,
    });

    if (!res.ok) {
      await tgCall('sendMessage', { chat_id: chatId, text: res.error || 'Не удалось назначить роль.' });
      return;
    }

    await tgCall('sendMessage', {
      chat_id: chatId,
      text: `Готово! Пользователь ${displayPerson(res.result.member)} назначен: ${ROLE_LABELS[roleToAssign]}.`,
    });

    // Notify assigned staff member with their new menu
    const member = res.result.member;
    await tgCall('sendMessage', {
      chat_id: member.chatId,
      text:
        `Вам выдана роль в боте магазина AKB: ${ROLE_LABELS[roleToAssign]}` +
        (roleToAssign === 'seller'
          ? '\nНажмите «🟢 Открыть смену», чтобы начать получать заказы с сайта.'
          : '\nВам доступны панель управления и получение заказов с сайта.'),
      reply_markup: buildReplyKeyboard(roleToAssign, member),
    });
  }

  async function handleMessage(message) {
    if (!message || !message.chat || !message.from) return;
    if (message.chat.type !== 'private') return;
    if (message.from.is_bot) return;

    const chatId = normalizeChatId(message.chat.id);
    if (!chatId) return;

    await store.recordSeenUser(message.from);
    const rawText = String(message.text || '').trim();

    // Handle /start [payload]
    if (rawText.startsWith('/start')) {
      await store.setPendingPrompt(chatId, null);
      const arg = rawText.slice(6).trim();
      let inviteNotice = '';
      if (arg.startsWith('inv_')) {
        const consumed = await store.consumeInvite({
          code: arg.slice(4),
          user: message.from,
        });
        if (consumed.ok) {
          inviteNotice = consumed.alreadyOwner
            ? 'Вы уже являетесь Создателем этого бота.'
            : `🎉 Приглашение принято! Ваша роль: ${ROLE_LABELS[consumed.role]}`;
        } else {
          inviteNotice = `⚠️ ${consumed.error}`;
        }
      }

      const loaded = await store.loadStaffState();
      const role = resolveMemberRole(loaded.state, chatId, store.ownerId);
      const member = loaded.state.members[chatId] || null;
      await sendHomeMenu({ chatId, role, member, inviteNotice, withBanner: true });
      return;
    }

    if (rawText === '/cancel') {
      await store.setPendingPrompt(chatId, null);
      await tgCall('sendMessage', { chat_id: chatId, text: 'Действие отменено.' });
      return;
    }

    const loaded = await store.loadStaffState();
    const role = resolveMemberRole(loaded.state, chatId, store.ownerId);
    const member = loaded.state.members[chatId] || null;

    // Pending interactive role assignment input for owner/chief/admin
    const pending = await store.getPendingPrompt(chatId);
    if (pending && pending.action === 'assign' && ['owner', 'chief', 'admin'].includes(role)) {
      if (!rawText.startsWith('/')) {
        await handleAssignInput({ chatId, message, promptObj: pending });
        return;
      }
      await store.setPendingPrompt(chatId, null);
    }

    // Shift toggle commands/buttons for sellers
    if (
      rawText === '/shift' ||
      rawText === '🟢 Открыть смену' ||
      rawText === '🔴 Закрыть смену'
    ) {
      if (role !== 'seller') {
        await tgCall('sendMessage', {
          chat_id: chatId,
          text:
            role === 'buyer'
              ? 'Управление сменой доступно только продавцам магазина.'
              : 'Для руководителей и админов заказы управляются кнопкой «📥 Копии заказов».',
        });
        return;
      }
      const explicitOpen =
        rawText === '🟢 Открыть смену' ? true : rawText === '🔴 Закрыть смену' ? false : undefined;
      const res = await store.toggleShift({ actorChatId: chatId, open: explicitOpen });
      if (!res.ok) {
        await tgCall('sendMessage', { chat_id: chatId, text: res.error || 'Не удалось изменить смену.' });
        return;
      }
      const updated = res.result;
      await tgCall('sendMessage', {
        chat_id: chatId,
        text: updated.shiftOpen
          ? '🟢 Смена ОТКРЫТА. Новые заявки с сайта будут приходить вам сюда.'
          : '🔴 Смена ЗАКРЫТА. Заказы больше не приходят до открытия следующей смены.',
        reply_markup: buildReplyKeyboard('seller', updated),
      });
      return;
    }

    // Admin / Chief / Owner controls
    if (
      rawText === '/menu' ||
      rawText === '👑 Команда и роли' ||
      rawText === '👥 Продавцы и смены'
    ) {
      if (role === 'owner' || role === 'chief' || role === 'admin') {
        const panel = buildStaffPanel({
          actorRole: role,
          actorMember: member || { chatId, role, receiveOrders: true },
          state: loaded.state,
          ownerId: store.ownerId,
        });
        await tgCall('sendMessage', { chat_id: chatId, ...panel });
        return;
      }
      if (role === 'seller') {
        await tgCall('sendMessage', { chat_id: chatId, ...buildSellerPanel(member) });
        return;
      }
      await sendHomeMenu({ chatId, role, member, withBanner: false });
      return;
    }

    if (
      rawText === '📥 Копии заказов: Вкл' ||
      rawText === '🔕 Копии заказов: Выкл'
    ) {
      if (!['owner', 'chief', 'admin'].includes(role)) return;
      const toggled = await store.toggleReceiveOrders({ actorChatId: chatId });
      if (!toggled.ok) {
        await tgCall('sendMessage', { chat_id: chatId, text: toggled.error || 'Ошибка настройки.' });
        return;
      }
      const updated = toggled.result;
      await tgCall('sendMessage', {
        chat_id: chatId,
        text: updated.receiveOrders
          ? '📥 Копии всех заявок с сайта для вас ВКЛЮЧЕНЫ.'
          : '🔕 Копии заявок для вас временно ВЫКЛЮЧЕНЫ (заказы идут продавцам на смене и другим администраторам).',
        reply_markup: buildReplyKeyboard(role, updated),
      });
      return;
    }

    if (rawText === '/orders' || rawText === '📋 Последние заявки') {
      if (['owner', 'chief', 'admin', 'seller'].includes(role)) {
        await sendOrdersList(chatId);
      } else {
        await tgCall('sendMessage', {
          chat_id: chatId,
          text: `Оформить список и посмотреть свои заявки можно на сайте: ${SITE_URL}/#/account`,
        });
      }
      return;
    }

    if (rawText === '/catalog' || rawText === '🛒 Каталог и подбор АКБ' || rawText === '🌐 Открыть сайт AKB') {
      await tgCall('sendMessage', {
        chat_id: chatId,
        text: 'Откройте каталог аккумуляторов, масел и расходников на сайте:',
        reply_markup: {
          inline_keyboard: [
            [{ text: '🔋 Аккумуляторы', url: `${SITE_URL}/#/catalog/batteries` }],
            [
              { text: '🛢 Моторные масла', url: `${SITE_URL}/#/catalog/oils` },
              { text: '🌐 Весь каталог', url: `${SITE_URL}/#/catalog` },
            ],
          ],
        },
      });
      return;
    }

    if (rawText === '🚗 Подбор по авто') {
      await tgCall('sendMessage', {
        chat_id: chatId,
        text: 'Выберите марку, модель и год автомобиля в каталоге TecDoc:',
        reply_markup: {
          inline_keyboard: [[{ text: '🚗 Перейти к подбору по авто', url: `${SITE_URL}/#/tecdoc` }]],
        },
      });
      return;
    }

    if (
      rawText === '/contacts' ||
      rawText === '📍 Адрес и контакты' ||
      rawText === '📍 Контакты магазина' ||
      rawText === '📞 Позвонить в магазин'
    ) {
      await tgCall('sendMessage', {
        chat_id: chatId,
        text:
          `📍 Магазин AKB в Тирасполе\n` +
          `Адрес: ул. Котовского, 65\n` +
          `Телефон: +373 (533) 65-088\n` +
          `График: Пн–Пт 08:00–18:00 · Сб 08:00–16:00 · Вс выходной`,
        reply_markup: {
          inline_keyboard: [
            [
              { text: '🗺 Google Карты', url: 'https://www.google.com/maps/search/?api=1&query=46.84172,29.61901' },
              { text: '🧭 Яндекс Карты', url: 'https://yandex.ru/maps/?pt=29.61901,46.84172&z=17&l=map' },
            ],
          ],
        },
      });
      return;
    }

    if (rawText === '/help') {
      await sendHomeMenu({ chatId, role, member, withBanner: false });
      return;
    }

    // Fallback reply so bot is always responsive
    await sendHomeMenu({ chatId, role, member, withBanner: false });
  }

  async function handleCallbackQuery(cq) {
    const chatId = normalizeChatId(cq?.from?.id);
    const messageChatId = normalizeChatId(cq?.message?.chat?.id);
    const messageId = cq?.message?.message_id;
    const data = String(cq?.data || '');
    if (!chatId || cq?.message?.chat?.type !== 'private' || chatId !== messageChatId) {
      await tgCall('answerCallbackQuery', { callback_query_id: cq.id });
      return;
    }

    await store.recordSeenUser(cq.from);
    const loaded = await store.loadStaffState();
    const role = resolveMemberRole(loaded.state, chatId, store.ownerId);
    const member = loaded.state.members[chatId] || { chatId, role, receiveOrders: true };

    if (data === 'shift:toggle') {
      if (role !== 'seller') {
        await tgCall('answerCallbackQuery', {
          callback_query_id: cq.id,
          text: 'Доступно только для продавцов.',
          show_alert: true,
        });
        return;
      }
      const toggled = await store.toggleShift({ actorChatId: chatId });
      if (!toggled.ok) {
        await tgCall('answerCallbackQuery', {
          callback_query_id: cq.id,
          text: toggled.error || 'Ошибка',
          show_alert: true,
        });
        return;
      }
      const updated = toggled.result;
      await tgCall('answerCallbackQuery', {
        callback_query_id: cq.id,
        text: updated.shiftOpen ? '🟢 Смена открыта!' : '🔴 Смена закрыта!',
      });
      if (messageId) {
        const panel = buildSellerPanel(updated);
        await tgCall('editMessageText', {
          chat_id: chatId,
          message_id: messageId,
          ...panel,
        });
      }
      await tgCall('sendMessage', {
        chat_id: chatId,
        text: updated.shiftOpen ? '🟢 Смена открыта — меню обновлено.' : '🔴 Смена закрыта — меню обновлено.',
        reply_markup: buildReplyKeyboard('seller', updated),
      });
      return;
    }

    if (data === 'self:orders') {
      if (!['owner', 'chief', 'admin'].includes(role)) {
        await tgCall('answerCallbackQuery', { callback_query_id: cq.id, text: 'Недостаточно прав.' });
        return;
      }
      const res = await store.toggleReceiveOrders({ actorChatId: chatId });
      if (!res.ok) {
        await tgCall('answerCallbackQuery', { callback_query_id: cq.id, text: res.error || 'Ошибка' });
        return;
      }
      const nextLoaded = await store.loadStaffState();
      const updatedMember = res.result;
      await tgCall('answerCallbackQuery', {
        callback_query_id: cq.id,
        text: updatedMember.receiveOrders ? '📥 Копии заказов включены' : '🔕 Копии заказов выключены',
      });
      if (messageId) {
        const panel = buildStaffPanel({
          actorRole: role,
          actorMember: updatedMember,
          state: nextLoaded.state,
          ownerId: store.ownerId,
        });
        await tgCall('editMessageText', { chat_id: chatId, message_id: messageId, ...panel });
      }
      await tgCall('sendMessage', {
        chat_id: chatId,
        text: updatedMember.receiveOrders ? '📥 Копии заказов для вас включены.' : '🔕 Копии заказов для вас отключены.',
        reply_markup: buildReplyKeyboard(role, updatedMember),
      });
      return;
    }

    if (data === 'staff:menu') {
      if (!['owner', 'chief', 'admin'].includes(role)) {
        await tgCall('answerCallbackQuery', { callback_query_id: cq.id, text: 'Недостаточно прав.' });
        return;
      }
      await tgCall('answerCallbackQuery', { callback_query_id: cq.id });
      const panel = buildStaffPanel({
        actorRole: role,
        actorMember: member,
        state: loaded.state,
        ownerId: store.ownerId,
      });
      if (messageId) {
        await tgCall('editMessageText', { chat_id: chatId, message_id: messageId, ...panel });
      } else {
        await tgCall('sendMessage', { chat_id: chatId, ...panel });
      }
      return;
    }

    if (data.startsWith('staff:user:')) {
      const targetId = normalizeChatId(data.slice('staff:user:'.length));
      const target = loaded.state.members[targetId];
      if (!target || !['owner', 'chief', 'admin'].includes(role)) {
        await tgCall('answerCallbackQuery', { callback_query_id: cq.id, text: 'Сотрудник не найден.' });
        return;
      }
      await tgCall('answerCallbackQuery', { callback_query_id: cq.id });
      const detail = buildMemberDetailPanel({
        actorChatId: chatId,
        actorRole: role,
        target,
        ownerId: store.ownerId,
      });
      if (messageId) {
        await tgCall('editMessageText', { chat_id: chatId, message_id: messageId, ...detail });
      }
      return;
    }

    if (data.startsWith('staff:shift:')) {
      const targetId = normalizeChatId(data.slice('staff:shift:'.length));
      const res = await store.toggleShift({ actorChatId: chatId, targetChatId: targetId });
      if (!res.ok) {
        await tgCall('answerCallbackQuery', { callback_query_id: cq.id, text: res.error || 'Ошибка', show_alert: true });
        return;
      }
      await tgCall('answerCallbackQuery', {
        callback_query_id: cq.id,
        text: res.result.shiftOpen ? '🟢 Смена продавца открыта' : '🔴 Смена продавца закрыта',
      });
      if (messageId) {
        const detail = buildMemberDetailPanel({
          actorChatId: chatId,
          actorRole: role,
          target: res.result,
          ownerId: store.ownerId,
        });
        await tgCall('editMessageText', { chat_id: chatId, message_id: messageId, ...detail });
      }
      return;
    }

    if (data.startsWith('setrole:')) {
      const parts = data.split(':');
      const targetId = normalizeChatId(parts[1]);
      const nextRole = parts[2];
      const targetBefore = loaded.state.members[targetId];
      const res = await store.assignRole({
        actorChatId: chatId,
        targetChatId: targetId,
        targetRole: nextRole,
        targetName: targetBefore?.name || '',
        targetUsername: targetBefore?.username || '',
      });
      if (!res.ok) {
        await tgCall('answerCallbackQuery', { callback_query_id: cq.id, text: res.error || 'Ошибка', show_alert: true });
        return;
      }
      await tgCall('answerCallbackQuery', {
        callback_query_id: cq.id,
        text: nextRole === 'buyer' ? 'Роль снята' : `Роль изменена: ${ROLE_LABELS[nextRole]}`,
      });
      await tgCall('sendMessage', {
        chat_id: targetId,
        text:
          nextRole === 'buyer'
            ? 'Ваши права сотрудника в боте AKB были сняты.'
            : `Ваша роль в боте AKB обновлена: ${ROLE_LABELS[nextRole]}`,
        reply_markup: buildReplyKeyboard(nextRole, res.result?.member || null),
      });
      const nextLoaded = await store.loadStaffState();
      if (messageId) {
        const panel = buildStaffPanel({
          actorRole: role,
          actorMember: nextLoaded.state.members[chatId] || member,
          state: nextLoaded.state,
          ownerId: store.ownerId,
        });
        await tgCall('editMessageText', { chat_id: chatId, message_id: messageId, ...panel });
      }
      return;
    }

    if (data.startsWith('add:')) {
      const targetRole = data.slice('add:'.length);
      await tgCall('answerCallbackQuery', { callback_query_id: cq.id });
      await showRoleAssignmentPrompt({ chatId, actorRole: role, targetRole });
      return;
    }

    if (data === 'orders:list') {
      if (!['owner', 'chief', 'admin', 'seller'].includes(role)) {
        await tgCall('answerCallbackQuery', { callback_query_id: cq.id, text: 'Недостаточно прав.' });
        return;
      }
      await tgCall('answerCallbackQuery', { callback_query_id: cq.id });
      await sendOrdersList(chatId);
      return;
    }

    if (data.startsWith('order:claim:')) {
      if (!['owner', 'chief', 'admin', 'seller'].includes(role)) {
        await tgCall('answerCallbackQuery', { callback_query_id: cq.id, text: 'Нет прав для обработки заказов.', show_alert: true });
        return;
      }
      const orderId = data.slice('order:claim:'.length);
      const actorName =
        [cq.from.first_name, cq.from.last_name].filter(Boolean).join(' ').trim() ||
        (cq.from.username ? `@${cq.from.username}` : 'Сотрудник');
      const claimed = await store.claimOrder({
        orderId,
        actorChatId: chatId,
        actorName,
      });

      if (!claimed.ok && claimed.alreadyClaimed) {
        await tgCall('answerCallbackQuery', {
          callback_query_id: cq.id,
          text: `Заявку уже взял в работу: ${claimed.claimedBy.name}`,
          show_alert: true,
        });
        if (messageId && claimed.order) {
          await tgCall('editMessageText', {
            chat_id: chatId,
            message_id: messageId,
            text: formatTelegramOrderText(claimed.order),
            reply_markup: { inline_keyboard: [] },
          });
        }
        return;
      }

      if (!claimed.ok) {
        await tgCall('answerCallbackQuery', {
          callback_query_id: cq.id,
          text: claimed.error || 'Не удалось взять заказ.',
          show_alert: true,
        });
        return;
      }

      await tgCall('answerCallbackQuery', {
        callback_query_id: cq.id,
        text: `✅ Заявка ${orderId} закреплена за вами!`,
      });
      if (messageId) {
        await tgCall('editMessageText', {
          chat_id: chatId,
          message_id: messageId,
          text: formatTelegramOrderText(claimed.order),
          reply_markup: { inline_keyboard: [] },
        });
      }
      return;
    }

    await tgCall('answerCallbackQuery', { callback_query_id: cq.id });
  }

  return async function handleTelegramWebhook(request) {
    if (request.method !== 'POST') {
      return json({ error: 'Method not allowed' }, 405);
    }

    if (!cleanBotToken || !cleanWebhookSecret) {
      return json({ error: 'Telegram webhook not configured' }, 503);
    }

    const headerSecret = String(request.headers.get('x-telegram-bot-api-secret-token') || '');
    if (!timingSafeEqualStrings(headerSecret, cleanWebhookSecret)) {
      return json({ error: 'Forbidden' }, 403);
    }

    let update;
    try {
      const rawText = await request.text();
      if (rawText.length > 131072) {
        return json({ error: 'Payload too large' }, 413);
      }
      update = JSON.parse(rawText);
    } catch {
      return json({ error: 'Invalid JSON' }, 400);
    }

    if (!update || typeof update !== 'object') {
      return json({ error: 'Invalid update' }, 400);
    }

    if (update.message) {
      await handleMessage(update.message);
    } else if (update.callback_query) {
      await handleCallbackQuery(update.callback_query);
    }

    return json({ ok: true });
  };
}
