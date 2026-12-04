import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  Minus,
  Phone,
  Plus,
  Send,
  ShoppingBag,
  Trash2,
  X,
} from 'lucide-react';
import type { EnrichedProduct, GarageCar, OrderHistoryEntry } from '../types/akb';
import { STORE_INFO } from '../constants/assets';
import { formatOrderListForMessenger } from '../utils/catalogFilter';

export interface HydratedCartLine {
  product: EnrichedProduct;
  quantity: number;
}

interface CartContentProps {
  lines: HydratedCartLine[];
  activeCar: GarageCar | null;
  defaultCustomerName?: string;
  compact?: boolean;
  onUpdateQty: (id: string, delta: number) => void;
  onRemove: (id: string) => void;
  onClearCart: () => void;
  onSaveOrder?: (order: OrderHistoryEntry, clearCurrentCart?: boolean) => void;
  onNavigate: (hashPath: string) => void;
  onCloseDrawer?: () => void;
}

interface SubmittedReceipt {
  order: OrderHistoryEntry;
  notificationDelivered: boolean;
  replayed?: boolean;
  channels: string[];
  summaryText: string;
}

function CartOrderFlow({
  lines,
  activeCar,
  defaultCustomerName = '',
  compact = false,
  onUpdateQty,
  onRemove,
  onClearCart,
  onSaveOrder,
  onNavigate,
  onCloseDrawer,
}: CartContentProps) {
  const [copied, setCopied] = useState(false);
  const sendingRef = useRef(false);
  const submissionRef = useRef<{ fingerprint: string; key: string } | null>(null);
  const [customerName, setCustomerName] = useState(defaultCustomerName);
  const [customerPhone, setCustomerPhone] = useState('');
  const [deliveryMethod, setDeliveryMethod] = useState<'pickup' | 'delivery'>('pickup');
  const [comment, setComment] = useState('');
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [draft, setDraft] = useState('');
  const [receipt, setReceipt] = useState<SubmittedReceipt | null>(null);

  useEffect(() => {
    if (!customerName && defaultCustomerName) {
      setCustomerName(defaultCustomerName);
    }
  }, [defaultCustomerName, customerName]);

  useEffect(() => {
    if (lines.length > 0 && receipt) {
      setReceipt(null);
    }
  }, [lines.length, receipt]);

  const totalUnits = lines.reduce((sum, l) => sum + l.quantity, 0);

  const carLabel = activeCar
    ? [
        activeCar.brand,
        activeCar.modelName,
        activeCar.year ? `${activeCar.year} г.` : '',
        activeCar.variantName,
      ]
        .filter(Boolean)
        .join(' · ')
    : undefined;

  const buildSummaryText = (overrideCarLabel = carLabel) =>
    [
      formatOrderListForMessenger(lines, activeCar),
      overrideCarLabel && !activeCar ? `Авто: ${overrideCarLabel}` : '',
      '',
      customerName.trim() ? `Имя: ${customerName.trim()}` : '',
      customerPhone.trim() ? `Телефон: ${customerPhone.trim()}` : '',
      `Получение: ${deliveryMethod === 'pickup' ? 'Самовывоз' : 'Доставка ПМР'}`,
      comment.trim() ? `Комментарий: ${comment.trim()}` : '',
    ]
      .filter(Boolean)
      .join('\n');

  const handleCopyText = async (textToCopy: string) => {
    try {
      await navigator.clipboard.writeText(textToCopy);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
      setFormError('Не удалось скопировать. Выделите текст вручную или скачайте файл.');
    }
  };

  const downloadText = (textToSave: string, filename = 'AKB-список-деталей.txt') => {
    const url = URL.createObjectURL(
      new Blob([`\uFEFF${textToSave}`], { type: 'text/plain;charset=utf-8' }),
    );
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const buildDraftEntry = (): OrderHistoryEntry => ({
    id: `AKB-${Date.now().toString(36).toUpperCase()}`,
    createdAt: Date.now(),
    status: 'draft',
    carLabel,
    deliveryMethod,
    customerName: customerName.trim() || undefined,
    customerPhone: customerPhone.trim() || undefined,
    comment: comment.trim() || undefined,
    items: lines.map(({ product, quantity }) => ({
      id: product.id,
      brand: product.brand,
      article: product.article,
      name: product.displayTitle,
      quantity,
      imageSrc: product.imageSrc ?? null,
      tecdocId: product.id.startsWith('tecdoc:')
        ? product.id.slice(7).match(/^\d+$/)?.[0]
        : undefined,
    })),
  });

  const handleSaveDraftOnly = () => {
    setFormError('');
    const text = buildSummaryText();
    setDraft(text);
    onSaveOrder?.(buildDraftEntry(), false);
  };

  const handleSubmitOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (sendingRef.current) return;
    setFormError('');

    const cleanName = customerName.trim();
    const cleanPhone = customerPhone.trim();
    const digits = cleanPhone.replace(/\D/g, '');

    if (cleanName.length < 2) {
      setFormError('Укажите ваше имя (минимум 2 символа), чтобы менеджер знал, как обратиться.');
      return;
    }
    if (digits.length < 6 || digits.length > 20) {
      setFormError('Укажите корректный номер телефона (от 6 цифр) для подтверждения наличия.');
      return;
    }

    const orderItems = lines.map(({ product, quantity }) => ({
      id: product.id,
      brand: product.brand,
      article: product.article,
      name: product.displayTitle,
      quantity,
      imageSrc: product.imageSrc ?? null,
      tecdocId: product.id.startsWith('tecdoc:')
        ? product.id.slice(7).match(/^\d+$/)?.[0]
        : undefined,
    }));

    sendingRef.current = true;
    setSubmitting(true);
    const summaryText = buildSummaryText();

    try {
      const body = JSON.stringify({ customerName: cleanName, customerPhone: cleanPhone,
        deliveryMethod, carLabel, comment: comment.trim(), items: orderItems });
      const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(body));
      const fingerprint = Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join('');
      let attempt = submissionRef.current;
      try { attempt = attempt || JSON.parse(sessionStorage.getItem('akb_pending_order_v1') || 'null'); } catch { /* storage unavailable */ }
      if (!attempt || attempt.fingerprint !== fingerprint || !/^[a-f0-9-]{36}$/.test(attempt.key)) {
        attempt = { fingerprint, key: crypto.randomUUID() };
      }
      submissionRef.current = attempt;
      try { sessionStorage.setItem('akb_pending_order_v1', JSON.stringify(attempt)); } catch { /* retain in memory */ }
      const res = await fetch('/api/orders', {
        method: 'POST', credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json', 'Idempotency-Key': attempt.key }, body,
      });

      const payload = await res.json().catch(() => null);
      if (!res.ok || !payload?.ok || !payload?.order) {
        setFormError(
          payload?.error ||
            'Не удалось отправить заявку на сервер. Сохраните черновик или позвоните нам напрямую.',
        );
        setDraft(summaryText);
        return;
      }

      const receivedOrder: OrderHistoryEntry = {
        ...payload.order,
        status: 'received',
        notificationDelivered: Boolean(payload.notification?.delivered),
      };

      try { sessionStorage.removeItem('akb_pending_order_v1'); } catch { /* storage unavailable */ }
      submissionRef.current = null;
      onSaveOrder?.(receivedOrder, true);
      setDraft('');
      setReceipt({
        order: receivedOrder,
        replayed: Boolean(payload.replayed),
        notificationDelivered: Boolean(payload.notification?.delivered),
        channels: Array.isArray(payload.notification?.channels) ? payload.notification.channels : [],
        summaryText: `Заявка ${receivedOrder.id}\n\n${summaryText}`,
      });
    } catch {
      setFormError(
        'Ошибка сети при отправке заявки. Список остался в корзине — ниже можно скачать черновик или позвонить в магазин.',
      );
      setDraft(summaryText);
    } finally {
      sendingRef.current = false;
      setSubmitting(false);
    }
  };

  if (receipt) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="bg-white rounded-2xl border border-emerald-200 p-6 sm:p-8 space-y-5 max-w-xl mx-auto"
      >
        <div className="flex items-start gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-6 h-6" aria-hidden="true" />
          </div>
          <div className="space-y-1 min-w-0">
            <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700">
              Заявка принята сервером
            </p>
            <h2 className="font-display text-2xl font-bold text-[#111318]">
              Номер заказа: <span className="font-mono-num break-all">{receipt.order.id}</span>
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              {receipt.replayed
                ? 'Заявка уже зарегистрирована. Повторная отправка не создала дубликат. Статус доставки уведомления уточняется — при необходимости позвоните в магазин.'
                : receipt.notificationDelivered
                ? 'Уведомление доставлено в канал магазина. Консультант свяжется с вами по указанному телефону, чтобы подтвердить наличие и цену.'
                : 'Заявка сохранена в системе магазина и в вашей истории заказов. Доставку уведомления пока не удалось подтвердить — для максимально быстрого ответа также позвоните или отправьте текст в Viber / Telegram.'}
            </p>
          </div>
        </div>

        <div className="rounded-xl bg-[#F6F7F9] border border-slate-200/80 p-4 text-xs text-slate-600 space-y-1">
          <p>
            Получатель: <strong className="text-[#111318]">{receipt.order.customerName}</strong> ·{' '}
            <span className="font-mono-num text-[#111318]">{receipt.order.customerPhone}</span>
          </p>
          <p>
            Способ:{' '}
            <strong className="text-[#111318]">
              {receipt.order.deliveryMethod === 'delivery' ? 'Доставка по ПМР' : 'Самовывоз (ул. Котовского, 65)'}
            </strong>
          </p>
          <p>Позиций в заявке: {receipt.order.items.length}</p>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={() => handleCopyText(receipt.summaryText)}
            className="h-10 px-4 rounded-lg border border-slate-200 bg-white hover:border-[#111318] text-xs font-semibold text-[#111318] inline-flex items-center gap-2 transition-colors cursor-pointer"
          >
            {copied ? (
              <>
                <Check className="w-4 h-4 text-emerald-600" aria-hidden="true" />
                <span>Скопировано</span>
              </>
            ) : (
              <>
                <Copy className="w-4 h-4 text-slate-400" aria-hidden="true" />
                <span>Скопировать текст</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => downloadText(receipt.summaryText, `${receipt.order.id}.txt`)}
            className="h-10 px-4 rounded-lg border border-slate-200 bg-white hover:border-[#111318] text-xs font-semibold text-[#111318] cursor-pointer"
          >
            Скачать квитанцию (.txt)
          </button>

          <button
            type="button"
            onClick={() => {
              setReceipt(null);
              onCloseDrawer?.();
              onNavigate('/account');
            }}
            className="h-10 px-4 rounded-lg bg-[#111318] hover:bg-[#D51D3B] text-white text-xs font-semibold transition-colors cursor-pointer"
          >
            История заявок
          </button>
        </div>

        <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
          <span>Телефон магазина:</span>
          <a
            href={STORE_INFO.phoneHref}
            className="inline-flex items-center gap-1.5 font-mono-num font-semibold text-[#111318] hover:text-[#D51D3B]"
          >
            <Phone className="w-3.5 h-3.5 text-[#D51D3B]" aria-hidden="true" />
            {STORE_INFO.phoneDisplay}
          </a>
        </div>
      </div>
    );
  }

  if (lines.length === 0) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200/85 p-8 sm:p-10 text-center space-y-4">
        <div className="w-12 h-12 rounded-xl bg-[#F4F5F7] text-slate-400 flex items-center justify-center mx-auto">
          <ShoppingBag className="w-6 h-6" aria-hidden="true" />
        </div>
        <div className="space-y-1">
          <h2 className="text-lg font-semibold text-[#111318]">Список заказа пуст</h2>
          <p className="text-sm text-slate-500 max-w-sm mx-auto">
            Добавляйте аккумуляторы, масла и расходники из каталога, чтобы отправить заявку магазину или уточнить наличие.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            onCloseDrawer?.();
            onNavigate('/catalog/batteries');
          }}
          className="inline-flex items-center h-10 px-5 rounded-lg bg-[#D51D3B] hover:bg-[#B31630] text-white text-sm font-semibold transition-colors cursor-pointer"
        >
          Перейти в каталог
        </button>
      </div>
    );
  }

  return (
    <div className={compact ? 'space-y-6' : 'grid grid-cols-1 lg:grid-cols-12 gap-7 items-start'}>
      {/* Itemized list */}
      <div className={compact ? 'space-y-3' : 'lg:col-span-7 space-y-3'}>
        {activeCar && (
          <div className="px-4 py-3 rounded-xl bg-[#111318] text-white text-xs flex items-center justify-between gap-2">
            <span>
              Авто для проверки:{' '}
              <strong>
                {activeCar.brand} {activeCar.modelName}
                {activeCar.year ? ` (${activeCar.year})` : ''}
              </strong>
            </span>
          </div>
        )}

        <div className="bg-white rounded-xl border border-slate-200/85 divide-y divide-slate-100">
          {lines.map(({ product, quantity }) => {
            const targetPath = product.id.startsWith('tecdoc:')
              ? product.sourcePath || `/tecdoc?q=${encodeURIComponent(product.article)}`
              : `/product/${product.id}`;
            return (
              <div key={product.id} className="p-4 flex items-center gap-3.5">
                <button
                  type="button"
                  onClick={() => {
                    onCloseDrawer?.();
                    onNavigate(targetPath);
                  }}
                  className="w-16 h-16 rounded-lg bg-[#F6F7F9] border border-slate-100 p-1.5 flex items-center justify-center shrink-0 cursor-pointer"
                >
                  {product.imageSrc ? (
                    <img
                      src={product.imageSrc}
                      alt={product.displayTitle}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-contain"
                    />
                  ) : (
                    <span className="text-[10px] font-mono-num text-slate-400">
                      {product.brand}
                    </span>
                  )}
                </button>

                <div className="flex-1 min-w-0">
                  <p className="text-[11px] font-mono-num text-slate-400">
                    {product.brand} · {product.article}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      onCloseDrawer?.();
                      onNavigate(targetPath);
                    }}
                    className="text-sm font-semibold text-[#111318] hover:text-[#D51D3B] text-left line-clamp-1 cursor-pointer"
                  >
                    {product.displayTitle}
                  </button>
                  {product.specChips.length > 0 && (
                    <p className="text-xs font-mono-num text-slate-500 mt-0.5 truncate">
                      {product.specChips.join(' · ')}
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <div className="inline-flex items-center h-8 rounded-lg border border-slate-200 bg-[#F6F7F9]">
                    <button
                      type="button"
                      onClick={() => onUpdateQty(product.id, -1)}
                      aria-label={`Уменьшить количество ${product.displayTitle}`}
                      className="w-7 h-full flex items-center justify-center text-slate-600 hover:text-[#111318] cursor-pointer"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <span className="w-6 text-center text-xs font-mono-num font-semibold">
                      {quantity}
                    </span>
                    <button
                      type="button"
                      onClick={() => onUpdateQty(product.id, 1)}
                      aria-label={`Увеличить количество ${product.displayTitle}`}
                      className="w-7 h-full flex items-center justify-center text-slate-600 hover:text-[#111318] cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => onRemove(product.id)}
                    aria-label={`Удалить ${product.displayTitle} из списка`}
                    className="w-8 h-8 rounded-lg text-slate-400 hover:text-[#D51D3B] hover:bg-red-50 flex items-center justify-center transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => handleCopyText(draft || buildSummaryText())}
          className="w-full h-10 px-4 rounded-lg border border-slate-200 bg-white hover:border-[#111318] text-xs font-semibold text-[#111318] inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
        >
          {copied ? (
            <>
              <Check className="w-4 h-4 text-emerald-600" aria-hidden="true" />
              <span>Список скопирован для Viber / Telegram</span>
            </>
          ) : (
            <>
              <Copy className="w-4 h-4 text-slate-400" aria-hidden="true" />
              <span>Скопировать список для Viber / Telegram</span>
            </>
          )}
        </button>
      </div>

      {/* Order Form */}
      <form
        onSubmit={handleSubmitOrder}
        noValidate
        className={`${
          compact ? '' : 'lg:col-span-5 sticky top-28'
        } bg-white rounded-xl border border-slate-200/85 p-5 space-y-4`}
      >
        <div className="flex items-baseline justify-between gap-2 pb-3 border-b border-slate-100">
          <h3 className="text-base font-semibold text-[#111318]">Отправить заявку в магазин</h3>
          <div className="flex items-center gap-3">
            <span className="text-xs font-mono-num text-slate-500">{totalUnits} шт.</span>
            <button
              type="button"
              onClick={onClearCart}
              className="text-xs font-medium text-slate-400 hover:text-[#D51D3B] transition-colors cursor-pointer"
            >
              Очистить
            </button>
          </div>
        </div>

        <p className="text-xs text-slate-600 leading-relaxed">
          Укажите контакты — заявка будет принята магазином, а консультант свяжется с вами для подтверждения цены и наличия.
        </p>

        <div className="space-y-3">
          <div>
            <label
              htmlFor={compact ? 'drawer-name' : 'cart-name'}
              className="block text-xs font-medium text-slate-600 mb-1"
            >
              Ваше имя <span className="text-[#D51D3B]">*</span>
            </label>
            <input
              id={compact ? 'drawer-name' : 'cart-name'}
              type="text"
              required
              maxLength={100}
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              placeholder="Александр"
              className="w-full h-10 px-3 rounded-lg bg-[#F6F7F9] border border-slate-200 text-sm text-[#111318] focus:bg-white focus:border-[#111318] focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor={compact ? 'drawer-phone' : 'cart-phone'}
              className="block text-xs font-medium text-slate-600 mb-1"
            >
              Телефон для связи <span className="text-[#D51D3B]">*</span>
            </label>
            <input
              id={compact ? 'drawer-phone' : 'cart-phone'}
              type="tel"
              required
              maxLength={40}
              value={customerPhone}
              onChange={(e) => setCustomerPhone(e.target.value)}
              placeholder="+373 (777) 00-000"
              className="w-full h-10 px-3 rounded-lg bg-[#F6F7F9] border border-slate-200 text-sm font-mono-num text-[#111318] focus:bg-white focus:border-[#111318] focus:outline-none"
            />
          </div>

          <div>
            <span className="block text-xs font-medium text-slate-600 mb-1.5">Способ получения</span>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setDeliveryMethod('pickup')}
                className={`h-9 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                  deliveryMethod === 'pickup'
                    ? 'bg-[#111318] text-white border-[#111318]'
                    : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300'
                }`}
              >
                Самовывоз
              </button>
              <button
                type="button"
                onClick={() => setDeliveryMethod('delivery')}
                className={`h-9 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                  deliveryMethod === 'delivery'
                    ? 'bg-[#111318] text-white border-[#111318]'
                    : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300'
                }`}
              >
                Доставка ПМР
              </button>
            </div>
          </div>

          <div>
            <label
              htmlFor={compact ? 'drawer-comment' : 'cart-comment'}
              className="block text-xs font-medium text-slate-600 mb-1"
            >
              VIN-код или комментарий
            </label>
            <textarea
              id={compact ? 'drawer-comment' : 'cart-comment'}
              rows={2}
              maxLength={400}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Например, нужен подбор полярности или доставка после 15:00"
              className="w-full p-3 rounded-lg bg-[#F6F7F9] border border-slate-200 text-sm text-[#111318] focus:bg-white focus:border-[#111318] focus:outline-none resize-none"
            />
          </div>
        </div>

        {formError && (
          <p role="alert" className="text-xs font-medium text-[#D51D3B]">
            {formError}
          </p>
        )}

        <div className="space-y-2">
          <button
            type="submit"
            disabled={submitting}
            className="w-full h-11 rounded-lg bg-[#D51D3B] hover:bg-[#B31630] disabled:opacity-60 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <Send className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{submitting ? 'Отправка заявки…' : 'Отправить заявку в магазин'}</span>
          </button>

          <button
            type="button"
            onClick={handleSaveDraftOnly}
            className="w-full h-9 rounded-lg border border-slate-200 hover:border-slate-300 text-xs font-medium text-slate-600 hover:text-[#111318] transition-colors cursor-pointer"
          >
            Сохранить только как черновик
          </button>
        </div>

        {draft && (
          <div className="space-y-3 pt-2 border-t border-slate-100">
            <p role="status" className="text-xs font-semibold text-slate-700">
              Локальный черновик готов (в магазин он ещё не передан).
            </p>
            <label className="sr-only" htmlFor={compact ? 'drawer-draft' : 'cart-draft'}>
              Черновик списка
            </label>
            <textarea
              id={compact ? 'drawer-draft' : 'cart-draft'}
              className="w-full border border-slate-200 rounded-lg p-3 text-xs font-mono-num"
              rows={7}
              readOnly
              value={draft}
            />
            <button
              type="button"
              className="akb-button w-full text-xs"
              onClick={() => downloadText(draft)}
            >
              Скачать список (.txt)
            </button>
          </div>
        )}

        <div className="pt-2 flex items-center justify-between text-xs text-slate-500">
          <span>Или позвоните напрямую:</span>
          <a
            href={STORE_INFO.phoneHref}
            className="inline-flex items-center gap-1 font-mono-num font-semibold text-[#111318] hover:text-[#D51D3B]"
          >
            <Phone className="w-3.5 h-3.5 text-[#D51D3B]" />
            {STORE_INFO.phoneDisplay}
          </a>
        </div>
      </form>
    </div>
  );
}

export function CartPageView(props: Omit<CartContentProps, 'compact' | 'onCloseDrawer'>) {
  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 pt-6 sm:pt-8 space-y-6">
      <div className="border-b border-slate-200/80 pb-5">
        <p className="text-xs font-semibold uppercase tracking-wider text-[#D51D3B] mb-1">
          Оформление запроса
        </p>
        <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#111318]">
          Список заказа
        </h1>
      </div>
      <CartOrderFlow {...props} />
    </div>
  );
}

interface CartDrawerProps extends Omit<CartContentProps, 'compact'> {
  open: boolean;
}

export function CartDrawer({ open, onCloseDrawer, ...rest }: CartDrawerProps) {
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const el = dialog.current;
    if (!el) return;
    if (open && !el.open) {
      el.showModal();
    } else if (!open && el.open) {
      el.close();
    }
    if (!open) return;

    const prior = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prior;
      if (el.open) el.close();
    };
  }, [open]);

  return (
    <dialog
      ref={dialog}
      onCancel={() => onCloseDrawer?.()}
      onClose={() => {
        if (open) onCloseDrawer?.();
      }}
      className="akb-drawer"
      aria-label="Список заказа"
    >
      <div
        className="fixed inset-0 bg-[#111318]/50 backdrop-blur-[2px]"
        onClick={onCloseDrawer}
        aria-hidden="true"
      />
      <div className="relative z-10 w-full max-w-md bg-[#F6F7F9] h-full shadow-2xl flex flex-col">
        <div className="bg-white px-5 h-16 border-b border-slate-200 flex items-center justify-between gap-3 shrink-0">
          <h2 className="font-display text-2xl font-bold text-[#111318]">Список заказа</h2>
          <button
            type="button"
            onClick={onCloseDrawer}
            aria-label="Закрыть список заказа"
            className="w-9 h-9 rounded-lg hover:bg-slate-100 flex items-center justify-center text-slate-600 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5">
          <CartOrderFlow {...rest} compact onCloseDrawer={onCloseDrawer} />
        </div>
      </div>
    </dialog>
  );
}
