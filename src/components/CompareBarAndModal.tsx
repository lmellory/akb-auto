import { useEffect, useState } from 'react';
import { Check, Plus, Scale, Trash2, X } from 'lucide-react';
import type { EnrichedProduct } from '../types/akb';

interface CompareBarAndModalProps {
  products: EnrichedProduct[];
  cartQuantities: Record<string, number>;
  onRemove: (productId: string) => void;
  onClear: () => void;
  onAddToCart: (product: EnrichedProduct) => void;
  onOpenProduct: (productId: string) => void;
}

export function CompareBarAndModal({
  products,
  cartQuantities,
  onRemove,
  onClear,
  onAddToCart,
  onOpenProduct,
}: CompareBarAndModalProps) {
  const [modalOpen, setModalOpen] = useState(false);

  useEffect(() => {
    if (products.length === 0) setModalOpen(false);
  }, [products.length]);

  useEffect(() => {
    if (!modalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setModalOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [modalOpen]);

  if (products.length === 0) return null;

  const maxAh = Math.max(...products.map((p) => p.batterySpecs?.capacityAh ?? 0));
  const maxCca = Math.max(...products.map((p) => p.batterySpecs?.crankingA ?? 0));

  return (
    <>
      {/* Floating compare strip */}
      <div className="fixed bottom-16 md:bottom-5 left-1/2 -translate-x-1/2 z-40 w-[calc(100%-2rem)] max-w-[760px]">
        <div className="bg-white border border-slate-300 shadow-xl rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-[#D51D3B]/10 text-[#D51D3B] flex items-center justify-center shrink-0">
              <Scale className="w-4 h-4" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-[#111318]">
                Сравнение моделей ({products.length}/3)
              </p>
              <p className="text-[11px] text-slate-500 truncate max-w-[320px]">
                {products.map((p) => p.displayTitle).join(' · ')}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onClear}
              className="h-9 px-3 rounded-lg bg-[#F4F5F7] hover:bg-slate-200/80 text-xs font-semibold text-slate-600 transition-colors cursor-pointer"
            >
              Очистить
            </button>
            <button
              type="button"
              onClick={() => setModalOpen(true)}
              className="h-9 px-4 rounded-lg bg-[#D51D3B] hover:bg-[#B31630] text-white text-xs font-semibold transition-colors cursor-pointer"
            >
              Сравнить характеристики
            </button>
          </div>
        </div>
      </div>

      {/* Comparison Modal */}
      {modalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Сравнение аккумуляторов"
          className="fixed inset-0 z-50 bg-[#111318]/45 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setModalOpen(false)}
        >
          <div
            className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-[960px] max-h-[90vh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-slate-200/80 flex items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-2xl font-bold text-[#111318]">
                  Сравнение аккумуляторов
                </h2>
                <p className="text-xs text-slate-500">
                  Выделены максимальные значения ёмкости и пускового тока
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Закрыть сравнение"
                className="w-9 h-9 rounded-lg hover:bg-[#F4F5F7] text-slate-500 flex items-center justify-center cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="overflow-auto p-5">
              <table className="w-full text-left border-collapse min-w-[540px]">
                <thead>
                  <tr className="border-b border-slate-200 align-top">
                    <th className="py-3 pr-4 w-40 text-xs font-semibold uppercase tracking-wider text-slate-400">
                      Модель
                    </th>
                    {products.map((p) => (
                      <th key={p.id} className="py-3 px-3 min-w-[180px] align-top">
                        <div className="space-y-2">
                          <div className="flex items-start justify-between gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                setModalOpen(false);
                                onOpenProduct(p.id);
                              }}
                              className="text-left group cursor-pointer"
                            >
                              <span className="block text-[11px] font-semibold uppercase tracking-wide text-[#D51D3B]">
                                {p.brand} · {p.article}
                              </span>
                              <span className="block text-sm font-semibold text-[#111318] group-hover:text-[#D51D3B] line-clamp-2 mt-0.5">
                                {p.displayTitle}
                              </span>
                            </button>
                            <button
                              type="button"
                              onClick={() => onRemove(p.id)}
                              aria-label={`Убрать ${p.displayTitle}`}
                              className="p-1 rounded hover:bg-red-50 text-slate-400 hover:text-[#D51D3B] shrink-0 cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                          {p.imageSrc && (
                            <div className="h-24 bg-[#F6F7F9] rounded-lg p-2 flex items-center justify-center">
                              <img
                                src={p.imageSrc}
                                alt={p.displayTitle}
                                className="h-full object-contain"
                              />
                            </div>
                          )}
                        </div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  <tr>
                    <td className="py-3 pr-4 text-xs font-medium text-slate-500">Ёмкость</td>
                    {products.map((p) => {
                      const ah = p.batterySpecs?.capacityAh;
                      const best = Boolean(ah && ah === maxAh && products.length > 1);
                      return (
                        <td key={p.id} className="py-3 px-3 font-mono-num">
                          <span
                            className={
                              best
                                ? 'inline-block px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 font-semibold'
                                : 'text-[#111318]'
                            }
                          >
                            {ah ? `${ah} А·ч` : '—'}
                          </span>
                        </td>
                      );
                    })}
                  </tr>
                  <tr>
                    <td className="py-3 pr-4 text-xs font-medium text-slate-500">Пусковой ток</td>
                    {products.map((p) => {
                      const cca = p.batterySpecs?.crankingA;
                      const best = Boolean(cca && cca === maxCca && products.length > 1);
                      return (
                        <td key={p.id} className="py-3 px-3 font-mono-num">
                          <span
                            className={
                              best
                                ? 'inline-block px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 font-semibold'
                                : 'text-[#111318]'
                            }
                          >
                            {cca ? `${cca} А` : '—'}
                          </span>
                        </td>
                      );
                    })}
                  </tr>
                  <tr>
                    <td className="py-3 pr-4 text-xs font-medium text-slate-500">Технология</td>
                    {products.map((p) => (
                      <td key={p.id} className="py-3 px-3 font-mono-num text-[#111318]">
                        {p.batterySpecs?.technology || '—'}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-3 pr-4 text-xs font-medium text-slate-500">Полярность</td>
                    {products.map((p) => (
                      <td key={p.id} className="py-3 px-3 text-[#111318]">
                        {p.batterySpecs?.polarity === 'reverse'
                          ? 'Обратная (-+)'
                          : p.batterySpecs?.polarity === 'direct'
                            ? 'Прямая (+-)'
                            : '—'}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-3 pr-4 text-xs font-medium text-slate-500">Габариты</td>
                    {products.map((p) => (
                      <td key={p.id} className="py-3 px-3 font-mono-num text-[#111318]">
                        {p.batterySpecs?.dimensionsMm || '—'}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-3 pr-4 text-xs font-medium text-slate-500">Наличие</td>
                    {products.map((p) => (
                      <td key={p.id} className="py-3 px-3 text-xs font-medium text-slate-600">
                        {p.available ? 'В наличии' : 'Под заказ'}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-3 pr-4" />
                    {products.map((p) => {
                      const qty = cartQuantities[p.id] || 0;
                      return (
                        <td key={p.id} className="py-3 px-3">
                          <button
                            type="button"
                            onClick={() => onAddToCart(p)}
                            className={`inline-flex items-center justify-center gap-1.5 h-9 px-3.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                              qty > 0
                                ? 'bg-[#D51D3B]/10 text-[#B31630] border border-[#D51D3B]/25'
                                : 'bg-[#111318] hover:bg-[#D51D3B] text-white'
                            }`}
                          >
                            {qty > 0 ? (
                              <>
                                <Check className="w-3.5 h-3.5" />
                                <span>В списке ({qty})</span>
                              </>
                            ) : (
                              <>
                                <Plus className="w-3.5 h-3.5" />
                                <span>В список</span>
                              </>
                            )}
                          </button>
                        </td>
                      );
                    })}
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
