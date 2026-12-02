import { useState } from 'react';
import {
  ArrowLeft,
  BatteryCharging,
  Check,
  Copy,
  Droplets,
  Minus,
  Phone,
  Plus,
  ShoppingBag,
  Wrench,
} from 'lucide-react';
import type { Category, EnrichedProduct } from '../types/akb';
import { STORE_INFO } from '../constants/assets';
import { ProductCard } from './ProductCard';

interface ProductDetailViewProps {
  product: EnrichedProduct;
  categories: Category[];
  relatedProducts: EnrichedProduct[];
  cartQuantities: Record<string, number>;
  onAddToCartWithQty: (product: EnrichedProduct, qty: number) => void;
  onAddToCart: (product: EnrichedProduct) => void;
  onNavigate: (hashPath: string) => void;
}

export function ProductDetailView({
  product,
  categories,
  relatedProducts,
  cartQuantities,
  onAddToCartWithQty,
  onAddToCart,
  onNavigate,
}: ProductDetailViewProps) {
  const [qty, setQty] = useState(1);
  const [copied, setCopied] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);

  const primaryCatId = product.categories[0] || '';
  const primaryCat = categories.find((c) => c.id === primaryCatId);
  const showImage = Boolean(product.imageSrc) && !imgFailed;
  const inCartQty = cartQuantities[product.id] ?? 0;

  const handleCopyArticle = async () => {
    try {
      await navigator.clipboard.writeText(product.article);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  // Build structured specs table from parsed 1C data
  const specs: { label: string; value: string }[] = [
    { label: 'Производитель', value: product.brand || '—' },
    { label: 'Артикул (OEM)', value: product.article },
  ];

  if (product.batterySpecs) {
    const b = product.batterySpecs;
    if (b.capacityAh !== null) specs.push({ label: 'Ёмкость', value: `${b.capacityAh} А·ч` });
    if (b.crankingA !== null) specs.push({ label: 'Пусковой ток (EN)', value: `${b.crankingA} А` });
    if (b.polarity) {
      specs.push({
        label: 'Полярность',
        value: b.polarity === 'reverse' ? 'Обратная (-+)' : 'Прямая (+-)',
      });
    }
    specs.push({
      label: 'Технология',
      value: b.technology === 'STD' ? 'Свинцово-кислотная (Стандарт)' : b.technology,
    });
    if (b.dimensionsMm) specs.push({ label: 'Габариты (Д×Ш×В)', value: b.dimensionsMm });
    if (b.terminalNote) specs.push({ label: 'Исполнение', value: b.terminalNote });
  }

  if (product.oilSpecs) {
    const o = product.oilSpecs;
    if (o.viscosity) specs.push({ label: 'Вязкость / стандарт', value: o.viscosity });
    if (o.volumeL !== null) specs.push({ label: 'Объём', value: `${o.volumeL} л` });
  }

  specs.push({ label: 'Наименование в прайсе', value: product.name });

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 pt-6 sm:pt-8 space-y-14">
      <div>
        <button
          type="button"
          onClick={() =>
            onNavigate(primaryCat ? `/catalog/${primaryCat.id}` : '/catalog')
          }
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 hover:text-[#111318] transition-colors mb-5 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>Назад в {primaryCat ? `«${primaryCat.name}»` : 'каталог'}</span>
        </button>

        {/* Contiguous PDP Module */}
        <div className="bg-white rounded-2xl border border-slate-200/85 overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
          {/* Left Studio Gallery */}
          <div className="lg:col-span-6 bg-white p-8 sm:p-12 flex items-center justify-center border-b lg:border-b-0 lg:border-r border-slate-100 min-h-[300px]">
            {showImage ? (
              <img
                src={product.imageSrc!}
                alt={product.displayTitle}
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                className="max-h-[380px] w-full object-contain"
              />
            ) : (
              <div className="w-full max-w-sm aspect-[4/3] rounded-xl bg-[#F6F7F9] flex flex-col items-center justify-center gap-3 text-slate-400">
                {product.categories.includes('batteries') ? (
                  <BatteryCharging className="w-12 h-12 stroke-[1.4]" />
                ) : product.categories.includes('oils') ? (
                  <Droplets className="w-12 h-12 stroke-[1.4]" />
                ) : (
                  <Wrench className="w-11 h-11 stroke-[1.4]" />
                )}
                <span className="text-xs font-mono-num uppercase tracking-wider">
                  {product.brand || 'AKB'} · {product.article}
                </span>
              </div>
            )}
          </div>

          {/* Right Purchase & Technical Spec Module */}
          <div className="lg:col-span-6 p-6 sm:p-10 flex flex-col justify-between gap-8">
            <div className="space-y-5">
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                <span className="font-semibold uppercase tracking-wider text-slate-700">
                  {product.brand}
                </span>
                {primaryCat && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>{primaryCat.name}</span>
                  </>
                )}
              </div>

              <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#111318] leading-tight">
                {product.displayTitle}
              </h1>

              {/* Copyable OEM Article */}
              <div className="flex items-center gap-3">
                <span className="text-xs text-slate-500">Артикул:</span>
                <button
                  type="button"
                  onClick={handleCopyArticle}
                  className="inline-flex items-center gap-2 h-8 px-3 rounded-md bg-[#F4F5F7] hover:bg-slate-200/80 text-xs font-mono-num font-semibold text-[#111318] transition-colors cursor-pointer"
                >
                  <span>{product.article}</span>
                  {copied ? (
                    <Check className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                  ) : (
                    <Copy className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
                  )}
                </button>
                {copied && (
                  <span className="text-xs text-emerald-700 font-medium">Скопировано</span>
                )}
              </div>

              {/* Purchase box */}
              <div className="p-5 rounded-xl bg-[#F6F7F9] border border-slate-200/80 space-y-4">
                <div className="flex items-baseline justify-between gap-4">
                  <div>
                    <p className="text-lg font-bold text-[#111318]">Цена по запросу</p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Уточняется в магазине в Тирасполе (рубли ПМР)
                    </p>
                  </div>
                  {inCartQty > 0 && (
                    <span className="text-xs font-semibold text-[#B31630] font-mono-num">
                      В списке: {inCartQty} шт.
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  {/* Quantity stepper */}
                  <div className="inline-flex items-center h-11 rounded-lg bg-white border border-slate-200">
                    <button
                      type="button"
                      onClick={() => setQty((q) => Math.max(1, q - 1))}
                      aria-label="Уменьшить количество"
                      className="w-10 h-full flex items-center justify-center text-slate-600 hover:text-[#111318] cursor-pointer"
                    >
                      <Minus className="w-4 h-4" />
                    </button>
                    <span className="w-9 text-center text-sm font-mono-num font-semibold text-[#111318]">
                      {qty}
                    </span>
                    <button
                      type="button"
                      onClick={() => setQty((q) => Math.min(99, q + 1))}
                      aria-label="Увеличить количество"
                      className="w-10 h-full flex items-center justify-center text-slate-600 hover:text-[#111318] cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => onAddToCartWithQty(product, qty)}
                    className="flex-1 min-w-[190px] inline-flex items-center justify-center gap-2 h-11 px-5 rounded-lg bg-[#D51D3B] hover:bg-[#B31630] text-white text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <ShoppingBag className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Добавить в список</span>
                  </button>
                </div>

                <div className="pt-3 border-t border-slate-200/80 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
                  <span>Нужна быстрая консультация по совместимости?</span>
                  <a
                    href={STORE_INFO.phoneHref}
                    className="inline-flex items-center gap-1.5 font-mono-num font-semibold text-[#111318] hover:text-[#D51D3B]"
                  >
                    <Phone className="w-3.5 h-3.5 text-[#D51D3B]" aria-hidden="true" />
                    {STORE_INFO.phoneDisplay}
                  </a>
                </div>
              </div>

              {/* Technical Specifications Table */}
              <div>
                <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-3">
                  Технические характеристики
                </h2>
                <dl className="divide-y divide-slate-100 border-t border-b border-slate-100 text-sm">
                  {specs.map((row) => (
                    <div
                      key={row.label}
                      className="py-2.5 flex items-baseline justify-between gap-4"
                    >
                      <dt className="text-slate-500 shrink-0">{row.label}</dt>
                      <dd className="font-medium text-[#111318] text-right font-mono-num">
                        {row.value}
                      </dd>
                    </div>
                  ))}
                </dl>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Related products */}
      {relatedProducts.length > 0 && (
        <section>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#111318] mb-5">
            Похожие товары
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {relatedProducts.map((item) => (
              <ProductCard
                key={item.id}
                product={item}
                cartQuantity={cartQuantities[item.id] ?? 0}
                onAddToCart={onAddToCart}
                onOpenProduct={(id) => onNavigate(`/product/${id}`)}
              />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
