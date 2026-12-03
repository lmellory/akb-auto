import { useState } from 'react';
import { BatteryCharging, Check, Droplets, Plus, Scale, Wrench } from 'lucide-react';
import type { EnrichedProduct } from '../types/akb';

interface ProductCardProps {
  product: EnrichedProduct;
  cartQuantity: number;
  isCompared?: boolean;
  onToggleCompare?: (product: EnrichedProduct) => void;
  onAddToCart: (product: EnrichedProduct) => void;
  onOpenProduct: (productId: string) => void;
}

export function ProductCard({
  product,
  cartQuantity,
  isCompared = false,
  onToggleCompare,
  onAddToCart,
  onOpenProduct,
}: ProductCardProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const showImage = Boolean(product.imageSrc) && !imgFailed;

  const isBattery = product.categories.includes('batteries');
  const isOil = product.categories.includes('oils') || product.categories.includes('antifreeze');

  return (
    <article className="group bg-white rounded-xl border border-slate-200/85 hover:border-slate-300 hover:shadow-md transition-all duration-200 flex flex-col overflow-hidden">
      {/* Clean uniform pure-white studio stage — zero badge spam, uniform scale */}
      <a
        href={`#/product/${product.id}`}
        onClick={(e) => {
          e.preventDefault();
          onOpenProduct(product.id);
        }}
        className="relative aspect-[4/3] bg-white border-b border-slate-100 flex items-center justify-center p-3 overflow-hidden"
        aria-label={`Подробнее о ${product.displayTitle}`}
      >
        {showImage ? (
          <img
            src={product.imageSrc!}
            alt={product.displayTitle}
            loading="lazy"
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className={`w-full h-full object-contain transition-transform duration-300 ${
              isBattery &&
              product.brand.toUpperCase() === 'BOSCH' &&
              (product.batterySpecs?.capacityAh ?? 0) >= 40
                ? 'scale-[1.32] group-hover:scale-[1.38]'
                : 'group-hover:scale-[1.04]'
            }`}
          />
        ) : (
          <div className="w-full h-full rounded-lg bg-[#F6F7F9] flex flex-col items-center justify-center gap-2 text-slate-400">
            {isBattery ? (
              <BatteryCharging className="w-9 h-9 stroke-[1.5]" aria-hidden="true" />
            ) : isOil ? (
              <Droplets className="w-9 h-9 stroke-[1.5]" aria-hidden="true" />
            ) : (
              <Wrench className="w-8 h-8 stroke-[1.5]" aria-hidden="true" />
            )}
            <span className="text-[11px] font-mono-num text-slate-400 uppercase tracking-wider">
              {product.brand || 'AKB'}
            </span>
          </div>
        )}
      </a>

      {/* Structured card body */}
      <div className="p-4 sm:p-5 flex-1 flex flex-col">
        {/* Unboxed Brand · Article metadata line */}
        <div className="flex items-center gap-1.5 text-xs text-slate-500 mb-1.5 min-w-0">
          <span className="font-semibold uppercase tracking-wide text-slate-600 shrink-0">
            {product.brand || 'Оригинал'}
          </span>
          <span aria-hidden="true" className="text-slate-300">
            ·
          </span>
          <span className="font-mono-num text-slate-400 truncate" title={`Артикул ${product.article}`}>
            {product.article}
          </span>
        </div>

        {/* Clean parsed product title */}
        <a
          href={`#/product/${product.id}`}
          onClick={(e) => {
            e.preventDefault();
            onOpenProduct(product.id);
          }}
          className="text-[15px] font-semibold text-[#111318] leading-snug line-clamp-2 group-hover:text-[#D51D3B] transition-colors mb-2"
        >
          {product.displayTitle}
        </a>

        {/* Parsed technical specifications as quiet inline monospace text */}
        {product.specChips.length > 0 && (
          <p className="text-xs font-mono-num text-slate-600 mb-4 leading-relaxed">
            {product.specChips.join(' · ')}
          </p>
        )}

        {/* Baseline-aligned action row */}
        <div className="mt-auto pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
          <div className="min-w-0 flex items-center gap-2">
            {isBattery && onToggleCompare ? (
              <button
                type="button"
                onClick={() => onToggleCompare(product)}
                aria-pressed={isCompared}
                className={`inline-flex items-center gap-1 h-8 px-2.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                  isCompared
                    ? 'border-[#D51D3B] bg-[#D51D3B]/8 text-[#B31630]'
                    : 'border-slate-200 bg-[#F6F7F9] text-slate-600 hover:border-slate-300 hover:text-[#111318]'
                }`}
              >
                <Scale className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{isCompared ? 'В сравн.' : 'Сравнить'}</span>
              </button>
            ) : (
              <span className="block text-sm font-semibold text-[#111318] whitespace-nowrap">
                Цена по запросу
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={() => onAddToCart(product)}
            aria-label={`Добавить ${product.displayTitle} (${product.article}) в список`}
            className={`inline-flex items-center justify-center gap-1.5 h-9 px-3.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              cartQuantity > 0
                ? 'bg-[#D51D3B]/10 text-[#B31630] border border-[#D51D3B]/25 hover:bg-[#D51D3B]/15'
                : 'bg-[#111318] text-white hover:bg-[#D51D3B]'
            }`}
          >
            {cartQuantity > 0 ? (
              <>
                <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span className="tabular-nums">В списке ({cartQuantity})</span>
              </>
            ) : (
              <>
                <Plus className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>В список</span>
              </>
            )}
          </button>
        </div>
      </div>
    </article>
  );
}
