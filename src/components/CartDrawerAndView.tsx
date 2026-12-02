import React, { useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  Minus,
  Phone,
  Plus,
  ShoppingBag,
  Trash2,
  X,
} from 'lucide-react';
import type { EnrichedProduct, GarageCar } from '../types/akb';
import { STORE_INFO } from '../constants/assets';
import { formatOrderListForMessenger } from '../utils/catalogFilter';

export interface HydratedCartLine {
  product: EnrichedProduct;
  quantity: number;
}

interface CartContentProps {
  lines: HydratedCartLine[];
  activeCar: GarageCar | null;
  compact?: boolean;
  onUpdateQty: (id: string, delta: number) => void;
  onRemove: (id: string) => void;
  onClearCart: () => void;
  onNavigate: (hashPath: string) => void;
  onCloseDrawer?: () => void;
}

function CartOrderFlow({
  lines,
  activeCar,
  compact = false,
  onUpdateQty,
  onRemove,
  onClearCart,
  onNavigate,
  onCloseDrawer,
}: CartContentProps) {
  const [copied, setCopied] = useState(false);
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [deliveryMethod, setDeliveryMethod] = useState<'pickup' | 'delivery'>('pickup');
  const [comment, setComment] = useState('');
  const [formError, setFormError] = useState('');
  const [submittedOrder, setSubmittedOrder] = useState<{
    orderCode: string;
    itemCount: number;
    name: string;
    phone: string;
    deliveryMethod: 'pickup' | 'delivery';
  } | null>(null);

  const totalUnits = lines.reduce((sum, l) => sum + l.quantity, 0);

  const handleCopyList = async () => {
    const text = formatOrderListForMessenger(lines, activeCar);
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanPhone = customerPhone.trim();
    const digits = cleanPhone.replace(/\D/g, '');
    if (customerName.trim().length < 2) {
      setFormError('Укажите ваше имя (минимум 2 символа).');
      return;
    }
    if (digits.length < 6) {
      setFormError('Укажите корректный номер телефона для обратной связи.');
      return;
    }
    setFormError('');
    const orderCode = `AKB-${Math.floor(1000 + Math.random() * 9000)}`;
    setSubmittedOrder({
      orderCode,
      itemCount: totalUnits,
      name: customerName.trim(),
      phone: cleanPhone,
      deliveryMethod,
    });
    onClearCart();
  };

  if (submittedOrder) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200/85 p-6 sm:p-8 text-center space-y-4">
        <div className="w-12 h-12 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto">
          <CheckCircle2 className="w-7 h-7" aria-hidden="true" />
        </div>
        <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#111318]">
          Заявка {submittedOrder.orderCode} оформлена
        </h2>
        <p className="text-sm text-slate-600 max-w-md mx-auto leading-relaxed">
          Спасибо, <strong>{submittedOrder.name}</strong>! Консультант AKB проверит
          наличие ({submittedOrder.itemCount} шт.) и свяжется с вами по номеру{' '}
          <span className="font-mono-num font-semibold text-[#111318]">
            {submittedOrder.phone}
          </span>
          .
        </p>
        <p className="text-xs text-slate-500">
          Получение:{' '}
          {submittedOrder.deliveryMethod === 'pickup'
            ? `Самовывоз (${STORE_INFO.fullAddress})`
            : 'Доставка по Тирасполю и ПМР'}
        </p>
        <div className="pt-2 flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={() => {
              setSubmittedOrder(null);
              onCloseDrawer?.();
              onNavigate('/catalog/batteries');
            }}
            className="h-10 px-5 rounded-lg bg-[#111318] hover:bg-[#D51D3B] text-white text-sm font-semibold transition-colors cursor-pointer"
          >
            Вернуться в каталог
          </button>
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
            Добавляйте аккумуляторы, масла и расходники из каталога, чтобы уточнить цены и наличие за один звонок.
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
          {lines.map(({ product, quantity }) => (
            <div key={product.id} className="p-4 flex items-center gap-3.5">
              <button
                type="button"
                onClick={() => {
                  onCloseDrawer?.();
                  onNavigate(`/product/${product.id}`);
                }}
                className="w-16 h-16 rounded-lg bg-[#F6F7F9] border border-slate-100 p-1.5 flex items-center justify-center shrink-0 cursor-pointer"
              >
                {product.imageSrc ? (
                  <img
                    src={product.imageSrc}
                    alt={product.displayTitle}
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
                    onNavigate(`/product/${product.id}`);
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
          ))}
        </div>

        <button
          type="button"
          onClick={handleCopyList}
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

      {/* Consultation / Order Form */}
      <form
        onSubmit={handleSubmit}
        noValidate
        className={`${
          compact ? '' : 'lg:col-span-5 sticky top-28'
        } bg-white rounded-xl border border-slate-200/85 p-5 space-y-4`}
      >
        <div className="flex items-baseline justify-between gap-2 pb-3 border-b border-slate-100">
          <h3 className="text-base font-semibold text-[#111318]">
            Запросить цену и наличие
          </h3>
          <span className="text-xs font-mono-num text-slate-500">
            {totalUnits} шт.
          </span>
        </div>

        <div className="space-y-3">
          <div>
            <label
              htmlFor={compact ? 'drawer-name' : 'cart-name'}
              className="block text-xs font-medium text-slate-600 mb-1"
            >
              Ваше имя *
            </label>
            <input
              id={compact ? 'drawer-name' : 'cart-name'}
              type="text"
              required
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
              Телефон (ПМР / Viber) *
            </label>
            <input
              id={compact ? 'drawer-phone' : 'cart-phone'}
              type="tel"
              required
              value={customerPhone}
              onChange={(e) => setCustomerPhone(e.target.value)}
              placeholder="+373 (777) 00-000"
              className="w-full h-10 px-3 rounded-lg bg-[#F6F7F9] border border-slate-200 text-sm font-mono-num text-[#111318] focus:bg-white focus:border-[#111318] focus:outline-none"
            />
          </div>

          <div>
            <span className="block text-xs font-medium text-slate-600 mb-1.5">
              Способ получения
            </span>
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

        <button
          type="submit"
          className="w-full h-11 rounded-lg bg-[#D51D3B] hover:bg-[#B31630] text-white text-sm font-semibold transition-colors cursor-pointer"
        >
          Отправить заявку на расчёт
        </button>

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
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="Список заказа"
    >
      <div
        className="fixed inset-0 bg-[#111318]/50 backdrop-blur-[2px]"
        onClick={onCloseDrawer}
        aria-hidden="true"
      />
      <div className="relative z-10 w-full max-w-md bg-[#F6F7F9] h-full shadow-2xl flex flex-col">
        <div className="bg-white px-5 h-16 border-b border-slate-200 flex items-center justify-between gap-3 shrink-0">
          <h2 className="font-display text-2xl font-bold text-[#111318]">
            Список заказа
          </h2>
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
    </div>
  );
}
