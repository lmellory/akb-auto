import { useEffect, useState } from 'react';
import { ArrowRight, Car, ChevronLeft, ChevronRight, RotateCcw, ShoppingBag, SlidersHorizontal, X } from 'lucide-react';
import type {
  BatteryTech,
  CapacityBucket,
  CarMake,
  CatalogFilters,
  Category,
  EnrichedProduct,
  GarageCar,
  OilViscosityGroup,
  Polarity,
} from '../types/akb';
import type { QueryResult } from '../utils/catalogFilter';
import {
  garageCarToTecdocSelection,
  partPhotos,
  rankSearchResults,
  tecdocPartCartId,
  tecdocPath,
  type TecdocRow,
} from '../utils/tecdoc';
import { ProductCard } from './ProductCard';
import { BatteryWizard } from './BatteryWizard';

interface CatalogViewProps {
  categories: Category[];
  categoryCounts: Record<string, number>;
  totalAllCount: number;
  activeCategory: string;
  filters: CatalogFilters;
  queryResult: QueryResult;
  cartQuantities: Record<string, number>;
  compareIds?: string[];
  activeCar: GarageCar | null;
  garage?: GarageCar[];
  cars?: CarMake[];
  onUpdateFilters: (patch: Partial<CatalogFilters>) => void;
  onResetFilters: () => void;
  onSelectCategory: (categoryId: string) => void;
  onAddToCart: (product: EnrichedProduct) => void;
  onAddTecdocPart?: (part: TecdocRow) => void;
  onToggleCompare?: (product: EnrichedProduct) => void;
  onNavigate: (hashPath: string) => void;
}

const CAPACITY_OPTIONS: { value: CapacityBucket | ''; label: string }[] = [
  { value: '', label: 'Любая' },
  { value: '45-55', label: '45–55 А·ч' },
  { value: '60-65', label: '60–65 А·ч' },
  { value: '70-80', label: '70–80 А·ч' },
  { value: '90-110', label: '90–110 А·ч' },
  { value: '120+', label: '120+ А·ч' },
  { value: 'moto', label: 'Мото' },
];

const POLARITY_OPTIONS: { value: Polarity | ''; label: string }[] = [
  { value: '', label: 'Любая' },
  { value: 'reverse', label: 'Обратная (-+)' },
  { value: 'direct', label: 'Прямая (+-)' },
];

const TECH_OPTIONS: { value: BatteryTech | ''; label: string }[] = [
  { value: '', label: 'Любая' },
  { value: 'AGM', label: 'AGM / EFB' },
  { value: 'STD', label: 'Стандарт' },
];

const OIL_VISC_OPTIONS: { value: OilViscosityGroup | ''; label: string }[] = [
  { value: '', label: 'Все' },
  { value: '0W', label: '0W-20 / 0W-30' },
  { value: '5W-30', label: '5W-30' },
  { value: '5W-40', label: '5W-40' },
  { value: '10W-40', label: '10W-40' },
  { value: 'trans', label: 'Трансмиссия / ATF' },
];

const OIL_VOL_OPTIONS = [
  { value: '', label: 'Любой' },
  { value: '1', label: '1 л' },
  { value: '4', label: '4 л' },
  { value: '5', label: '5 л' },
];

export function CatalogView({
  categories,
  categoryCounts,
  totalAllCount,
  activeCategory,
  filters,
  queryResult,
  cartQuantities,
  compareIds = [],
  activeCar,
  garage = [],
  cars = [],
  onUpdateFilters,
  onResetFilters,
  onSelectCategory,
  onAddToCart,
  onAddTecdocPart,
  onToggleCompare,
  onNavigate,
}: CatalogViewProps) {
  const currentCatObj = categories.find((c) => c.id === activeCategory);
  const heading = currentCatObj ? currentCatObj.name : 'Весь каталог';
  const isBatteries = activeCategory === 'batteries';
  const isOils = activeCategory === 'oils';
  const searchQuery = (filters.q || '').trim();
  const [tecdocHits, setTecdocHits] = useState<TecdocRow[]>([]);
  const [tecdocLoading, setTecdocLoading] = useState(false);

  useEffect(() => {
    const canSearchTecdoc = (!import.meta.env.PROD || import.meta.env.BASE_URL === '/') && searchQuery.length >= 2;
    if (!canSearchTecdoc) {
      setTecdocHits([]);
      setTecdocLoading(false);
      return;
    }
    const controller = new AbortController();
    setTecdocLoading(true);
    fetch(`/api/tecdoc?op=search&q=${encodeURIComponent(searchQuery)}`, { signal: controller.signal })
      .then(async (res) => {
        const json = await res.json().catch(() => null);
        if (!res.ok || !json?.success || !Array.isArray(json.data?.list)) return [];
        return rankSearchResults(json.data.list, searchQuery, '').slice(0, 4);
      })
      .then((items) => {
        if (!controller.signal.aborted) setTecdocHits(items);
      })
      .catch(() => {
        if (!controller.signal.aborted) setTecdocHits([]);
      })
      .finally(() => {
        if (!controller.signal.aborted) setTecdocLoading(false);
      });
    return () => controller.abort();
  }, [searchQuery]);

  const hasActiveTechnicalFilters = Boolean(
    filters.q ||
      filters.brand ||
      filters.capacityBucket ||
      filters.polarity ||
      filters.technology ||
      filters.oilGroup ||
      filters.oilVolume,
  );

  const startIdx = queryResult.total === 0 ? 0 : (queryResult.page - 1) * queryResult.pageSize + 1;
  const endIdx = Math.min(queryResult.total, queryResult.page * queryResult.pageSize);

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 pt-6 sm:pt-8">
      {/* Breadcrumbs */}
      <nav aria-label="Хлебные крошки" className="flex items-center gap-2 text-xs text-slate-500 mb-4">
        <button
          type="button"
          onClick={() => onNavigate('/')}
          className="hover:text-[#111318] transition-colors cursor-pointer"
        >
          Главная
        </button>
        <span aria-hidden="true">/</span>
        <button
          type="button"
          onClick={() => onSelectCategory('')}
          className={`transition-colors cursor-pointer ${
            activeCategory ? 'hover:text-[#111318]' : 'text-[#111318] font-medium'
          }`}
        >
          Каталог
        </button>
        {currentCatObj && (
          <>
            <span aria-hidden="true">/</span>
            <span className="text-[#111318] font-medium">{currentCatObj.name}</span>
          </>
        )}
      </nav>

      {/* Page heading row */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pb-6 border-b border-slate-200/80 mb-6">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#111318] leading-tight">
            {heading}
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Цены и актуальное наличие уточняются при согласовании списка заказа.
          </p>
        </div>
        <div className="text-sm text-slate-600 font-mono-num shrink-0" role="status">
          {queryResult.total > 0
            ? `${startIdx}–${endIdx} из ${queryResult.total} позиций`
            : '0 позиций'}
        </div>
      </div>

      {/* Mobile horizontal category switcher */}
      <div className="category-strip lg:hidden flex items-center gap-2 overflow-x-auto no-scrollbar pb-4 mb-2 pr-8">
        <button
          type="button"
          onClick={() => onSelectCategory('')}
          className={`h-9 px-3.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
            activeCategory === ''
              ? 'bg-[#111318] text-white'
              : 'bg-white border border-slate-200 text-slate-700'
          }`}
        >
          Все ({totalAllCount})
        </button>
        {categories.map((cat) => (
          <button
            key={cat.id}
            type="button"
            onClick={() => onSelectCategory(cat.id)}
            className={`h-9 px-3.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              activeCategory === cat.id
                ? 'bg-[#111318] text-white'
                : 'bg-white border border-slate-200 text-slate-700'
            }`}
          >
            {cat.name} ({categoryCounts[cat.id] ?? 0})
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
        {/* Desktop Sidebar */}
        <aside className="hidden lg:block lg:col-span-3 space-y-5 sticky top-28">
          <div className="bg-white rounded-xl border border-slate-200/85 p-3">
            <h2 className="px-3 pt-2 pb-2.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
              Категории
            </h2>
            <ul className="space-y-0.5">
              <li>
                <button
                  type="button"
                  onClick={() => onSelectCategory('')}
                  className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-sm transition-colors cursor-pointer ${
                    activeCategory === ''
                      ? 'bg-[#111318] text-white font-semibold'
                      : 'text-slate-700 hover:bg-[#F4F5F7]'
                  }`}
                >
                  <span>Все товары</span>
                  <span
                    className={`text-xs font-mono-num ${
                      activeCategory === '' ? 'text-slate-300' : 'text-slate-400'
                    }`}
                  >
                    {totalAllCount}
                  </span>
                </button>
              </li>
              {categories.map((cat) => {
                const active = activeCategory === cat.id;
                return (
                  <li key={cat.id}>
                    <button
                      type="button"
                      onClick={() => onSelectCategory(cat.id)}
                      className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-sm transition-colors text-left cursor-pointer ${
                        active
                          ? 'bg-[#111318] text-white font-semibold'
                          : 'text-slate-700 hover:bg-[#F4F5F7]'
                      }`}
                    >
                      <span className="truncate">{cat.name}</span>
                      <span
                        className={`text-xs font-mono-num shrink-0 ${
                          active ? 'text-slate-300' : 'text-slate-400'
                        }`}
                      >
                        {categoryCounts[cat.id] ?? 0}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>

          {/* Active vehicle card if selected in garage */}
          <div className="bg-white rounded-xl border border-slate-200/85 p-4">
            <div className="flex items-center justify-between gap-2 mb-2">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <Car className="w-4 h-4 text-[#D51D3B]" aria-hidden="true" />
                <span>Мой гараж</span>
              </div>
              {garage.length > 0 && (
                <button
                  type="button"
                  onClick={() => onNavigate('/tecdoc?mode=garage')}
                  className="text-xs font-medium text-slate-500 hover:text-[#D51D3B] cursor-pointer"
                >
                  Гараж ({garage.length})
                </button>
              )}
            </div>
            {garage.length > 0 ? (
              <div className="space-y-2">
                {garage.map((car) => (
                  <div
                    key={car.id}
                    className="rounded-lg bg-[#F6F7F9] border border-slate-200/80 p-2.5 space-y-1.5"
                  >
                    <p className="text-xs font-semibold text-[#111318]">
                      {car.brand} {car.modelName}
                      {car.year ? ` (${car.year})` : ''}
                    </p>
                    {car.variantName && (
                      <p className="text-[11px] text-slate-500 truncate">{car.variantName}</p>
                    )}
                    <button
                      type="button"
                      onClick={() => onNavigate(tecdocPath(garageCarToTecdocSelection(car, cars)))}
                      className="text-xs font-semibold text-[#D51D3B] hover:underline cursor-pointer"
                    >
                      Найти детали под это авто →
                    </button>
                  </div>
                ))}
              </div>
            ) : activeCar ? (
              <div className="space-y-2.5">
                <p className="text-sm font-semibold text-[#111318]">
                  {activeCar.brand} {activeCar.modelName}
                </p>
                {activeCar.year && (
                  <p className="text-xs font-mono-num text-slate-500">
                    Год выпуска: {activeCar.year}
                  </p>
                )}
                <button
                  type="button"
                  onClick={() => onNavigate(tecdocPath(garageCarToTecdocSelection(activeCar, cars)))}
                  className="text-xs font-semibold text-[#D51D3B] hover:underline cursor-pointer"
                >
                  Найти детали под авто →
                </button>
              </div>
            ) : (
              <div className="space-y-2.5">
                <p className="text-xs text-slate-500 leading-relaxed">
                  Сохраните авто в гараже, чтобы находить совместимые детали в один клик.
                </p>
                <button
                  type="button"
                  onClick={() => onNavigate('/tecdoc?mode=garage')}
                  className="inline-flex items-center h-9 px-3.5 rounded-lg bg-[#F4F5F7] hover:bg-[#111318] hover:text-white text-xs font-semibold text-[#111318] transition-colors cursor-pointer"
                >
                  Выбрать авто
                </button>
              </div>
            )}
          </div>
        </aside>

        {/* Main catalog region */}
        <section aria-label="Товары каталога" className="lg:col-span-9 min-w-0 space-y-4">
          {isBatteries && (
            <BatteryWizard filters={filters} onApply={onUpdateFilters} />
          )}

          {/* Filters stay accessible without pushing products off the first screen. */}
          <details className="bg-white rounded-xl border border-slate-200/85">
            <summary className="px-4 py-3 text-sm font-semibold cursor-pointer">Фильтры и сортировка{hasActiveTechnicalFilters ? ' · применены' : ''}</summary>
          <div className="bg-white rounded-xl border border-slate-200/85 p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <SlidersHorizontal className="w-4 h-4 text-[#111318]" aria-hidden="true" />
                <span>Параметры и сортировка</span>
              </div>
              {hasActiveTechnicalFilters && (
                <button
                  type="button"
                  onClick={onResetFilters}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#D51D3B] hover:text-[#B31630] transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Сбросить фильтры</span>
                </button>
              )}
            </div>

            {/* Active search query indicator (synced with header search) */}
            {filters.q && (
              <div className="flex items-center justify-between gap-3 px-3.5 py-2 rounded-lg bg-[#F6F7F9] border border-slate-200/80 text-sm">
                <span className="text-slate-600">
                  Поиск: <strong className="text-[#111318]">«{filters.q}»</strong>
                </span>
                <button
                  type="button"
                  onClick={() => onUpdateFilters({ q: '', page: 1 })}
                  aria-label="Сбросить поисковый запрос"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-[#111318] cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>Убрать</span>
                </button>
              </div>
            )}

            {/* Battery-specific technical filter buttons */}
            {isBatteries && (
              <div className="space-y-3 pt-1">
                <div>
                  <span className="block text-xs font-medium text-slate-500 mb-2">
                    Ёмкость аккумулятора
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {CAPACITY_OPTIONS.map((opt) => {
                      const active = (filters.capacityBucket || '') === opt.value;
                      return (
                        <button
                          key={opt.label}
                          type="button"
                          onClick={() =>
                            onUpdateFilters({
                              capacityBucket: opt.value,
                              page: 1,
                            })
                          }
                          aria-pressed={active}
                          className={`h-8 px-3 rounded-md text-xs font-medium font-mono-num transition-colors whitespace-nowrap cursor-pointer ${
                            active
                              ? 'bg-[#111318] text-white'
                              : 'bg-[#F4F5F7] text-slate-700 hover:bg-slate-200/80'
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  <div>
                    <span className="block text-xs font-medium text-slate-500 mb-2">
                      Полярность
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {POLARITY_OPTIONS.map((opt) => {
                        const active = (filters.polarity || '') === opt.value;
                        return (
                          <button
                            key={opt.label}
                            type="button"
                            onClick={() =>
                              onUpdateFilters({ polarity: opt.value, page: 1 })
                            }
                            aria-pressed={active}
                            className={`h-8 px-3 rounded-md text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                              active
                                ? 'bg-[#111318] text-white'
                                : 'bg-[#F4F5F7] text-slate-700 hover:bg-slate-200/80'
                            }`}
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <span className="block text-xs font-medium text-slate-500 mb-2">
                      Технология
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {TECH_OPTIONS.map((opt) => {
                        const active = (filters.technology || '') === opt.value;
                        return (
                          <button
                            key={opt.label}
                            type="button"
                            onClick={() =>
                              onUpdateFilters({ technology: opt.value, page: 1 })
                            }
                            aria-pressed={active}
                            className={`h-8 px-3 rounded-md text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                              active
                                ? 'bg-[#111318] text-white'
                                : 'bg-[#F4F5F7] text-slate-700 hover:bg-slate-200/80'
                            }`}
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Motor oil technical filter buttons */}
            {isOils && (
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 pt-1">
                <div className="sm:col-span-8">
                  <span className="block text-xs font-medium text-slate-500 mb-2">
                    Вязкость / тип
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {OIL_VISC_OPTIONS.map((opt) => {
                      const active = (filters.oilGroup || '') === opt.value;
                      return (
                        <button
                          key={opt.label}
                          type="button"
                          onClick={() =>
                            onUpdateFilters({ oilGroup: opt.value, page: 1 })
                          }
                          aria-pressed={active}
                          className={`h-8 px-3 rounded-md text-xs font-medium font-mono-num transition-colors whitespace-nowrap cursor-pointer ${
                            active
                              ? 'bg-[#111318] text-white'
                              : 'bg-[#F4F5F7] text-slate-700 hover:bg-slate-200/80'
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="sm:col-span-4">
                  <span className="block text-xs font-medium text-slate-500 mb-2">
                    Объём канистры
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {OIL_VOL_OPTIONS.map((opt) => {
                      const active = (filters.oilVolume || '') === opt.value;
                      return (
                        <button
                          key={opt.label}
                          type="button"
                          onClick={() =>
                            onUpdateFilters({ oilVolume: opt.value, page: 1 })
                          }
                          aria-pressed={active}
                          className={`h-8 px-3 rounded-md text-xs font-medium font-mono-num transition-colors whitespace-nowrap cursor-pointer ${
                            active
                              ? 'bg-[#111318] text-white'
                              : 'bg-[#F4F5F7] text-slate-700 hover:bg-slate-200/80'
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* Brand & Sort dropdowns */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-100">
              <div>
                <label
                  htmlFor="catalog-brand-select"
                  className="block text-xs font-medium text-slate-500 mb-1.5"
                >
                  Производитель
                </label>
                <select
                  id="catalog-brand-select"
                  value={filters.brand || ''}
                  onChange={(e) => onUpdateFilters({ brand: e.target.value, page: 1 })}
                  className="w-full h-10 px-3 rounded-lg bg-[#F6F7F9] border border-slate-200 text-sm text-[#111318] focus:bg-white focus:border-[#111318] focus:outline-none cursor-pointer"
                >
                  <option value="">Все производители ({queryResult.availableBrands.length})</option>
                  {queryResult.availableBrands.map((b) => (
                    <option key={b} value={b}>
                      {b}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="catalog-sort-select"
                  className="block text-xs font-medium text-slate-500 mb-1.5"
                >
                  Сортировка
                </label>
                <select
                  id="catalog-sort-select"
                  value={filters.sort || 'default'}
                  onChange={(e) =>
                    onUpdateFilters({
                      sort: e.target.value as CatalogFilters['sort'],
                      page: 1,
                    })
                  }
                  className="w-full h-10 px-3 rounded-lg bg-[#F6F7F9] border border-slate-200 text-sm text-[#111318] focus:bg-white focus:border-[#111318] focus:outline-none cursor-pointer"
                >
                  <option value="default">Рекомендуемый порядок</option>
                  <option value="brand">По производителю (А–Я)</option>
                  <option value="article">По артикулу</option>
                  {isBatteries && (
                    <>
                      <option value="capacity_asc">Ёмкость: по возрастанию</option>
                      <option value="capacity_desc">Ёмкость: по убыванию</option>
                    </>
                  )}
                </select>
              </div>
            </div>
          </div>

          </details>

          {garage.length > 0 && (
            <div className="lg:hidden bg-white rounded-xl border border-slate-200/85 p-3.5 space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                <Car className="w-3.5 h-3.5 text-[#D51D3B]" aria-hidden="true" />
                <span>Найти детали под моё авто</span>
              </p>
              <div className="flex flex-wrap gap-2">
                {garage.map((car) => (
                  <button
                    key={car.id}
                    type="button"
                    onClick={() => onNavigate(tecdocPath(garageCarToTecdocSelection(car, cars)))}
                    className="h-9 px-3 rounded-lg bg-[#F6F7F9] border border-slate-200 hover:border-[#D51D3B] text-xs font-semibold text-[#111318] transition-colors cursor-pointer"
                  >
                    {car.brand} {car.modelName} →
                  </button>
                ))}
              </div>
            </div>
          )}

          {filters.q && (
            <div className="bg-white rounded-xl border border-slate-200 p-4 sm:p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#D51D3B]">
                    Онлайн-поиск TecDoc
                  </p>
                  <p className="text-sm text-slate-600">
                    {tecdocLoading
                      ? `Ищем «${filters.q}» в базе TecDoc…`
                      : tecdocHits.length > 0
                        ? `Найдены детали по артикулу «${filters.q}» (фотографии, аналоги и подбор)`
                        : `Нужны характеристики, фотографии или аналоги для «${filters.q}»?`}
                  </p>
                </div>
                <button
                  type="button"
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#D51D3B] hover:underline min-h-9 cursor-pointer"
                  onClick={() => onNavigate('/tecdoc?q=' + encodeURIComponent(filters.q || ''))}
                >
                  <span>Открыть все в TecDoc</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>

              {tecdocHits.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3 pt-1">
                  {tecdocHits.map((part, idx) => {
                    const photo = partPhotos(part)[0];
                    const brand = String(part.SUP_BRAND || part.ART_SUP_BRAND || '');
                    const cartId = tecdocPartCartId(part);
                    const inCart = cartQuantities[cartId] || 0;
                    return (
                      <div
                        key={`${String(part.ART_ID || idx)}-${brand}`}
                        className="rounded-xl border border-slate-200 bg-[#F6F7F9] p-3 flex flex-col justify-between gap-2.5"
                      >
                        <div className="flex items-start gap-3">
                          <div className="w-14 h-14 rounded-lg bg-white border border-slate-200/80 p-1 flex items-center justify-center shrink-0 overflow-hidden">
                            {photo ? (
                              <img
                                src={photo}
                                alt={part.ART_PRODUCT_NAME || part.ART_ARTICLE_NR}
                                referrerPolicy="no-referrer"
                                className="w-full h-full object-contain"
                              />
                            ) : (
                              <span className="text-[10px] font-mono-num text-slate-400">
                                {brand || 'TD'}
                              </span>
                            )}
                          </div>
                          <div className="min-w-0">
                            <p className="text-[11px] font-semibold text-[#D51D3B] truncate">
                              {brand}
                            </p>
                            <p className="text-xs font-semibold text-[#111318] line-clamp-2">
                              {part.ART_PRODUCT_NAME || 'Запчасть'}
                            </p>
                            <p className="text-[11px] font-mono-num text-slate-500 mt-0.5 truncate">
                              Арт. {part.ART_ARTICLE_NR}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          {onAddTecdocPart && (
                            <button
                              type="button"
                              onClick={() => onAddTecdocPart(part)}
                              className="flex-1 h-8 px-2.5 rounded-lg bg-[#D51D3B] hover:bg-[#B31630] text-white text-xs font-semibold inline-flex items-center justify-center gap-1 transition-colors cursor-pointer"
                            >
                              <ShoppingBag className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>{inCart > 0 ? `В списке (${inCart})` : 'В список'}</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() =>
                              onNavigate(
                                part.ART_ID
                                  ? `/tecdoc?part=${encodeURIComponent(String(part.ART_ID))}`
                                  : `/tecdoc?q=${encodeURIComponent(filters.q || '')}&brand=${encodeURIComponent(brand)}`,
                              )
                            }
                            className="h-8 px-2.5 rounded-lg bg-white border border-slate-200 hover:border-slate-300 text-xs font-semibold text-[#111318] transition-colors cursor-pointer"
                          >
                            Детали
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Product Grid or Empty State */}
          {queryResult.items.length === 0 ? (
            <div className="bg-white rounded-xl border border-slate-200/85 p-10 text-center space-y-3">
              <p className="text-base font-semibold text-[#111318]">
                По выбранным параметрам ничего не найдено
              </p>
              <p className="text-sm text-slate-500 max-w-md mx-auto">
                Попробуйте ослабить фильтры или сбросить параметры, чтобы увидеть все доступные позиции.
              </p>
              <button
                type="button"
                onClick={onResetFilters}
                className="inline-flex items-center gap-2 h-10 px-5 rounded-lg bg-[#111318] hover:bg-[#D51D3B] text-white text-sm font-semibold transition-colors cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" aria-hidden="true" />
                <span>Сбросить фильтры</span>
              </button>
            </div>
          ) : (
            <div
              data-testid="catalog-product-grid"
              className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5"
            >
              {queryResult.items.map((product) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  cartQuantity={cartQuantities[product.id] ?? 0}
                  isCompared={compareIds.includes(product.id)}
                  onToggleCompare={onToggleCompare}
                  onAddToCart={onAddToCart}
                  onOpenProduct={(id) => onNavigate(`/product/${id}`)}
                />
              ))}
            </div>
          )}

          {/* Pagination */}
          {queryResult.pages > 1 && (
            <nav
              aria-label="Страницы каталога"
              className="flex flex-wrap items-center justify-between gap-4 pt-4 border-t border-slate-200/80"
            >
              <button
                type="button"
                disabled={queryResult.page <= 1}
                onClick={() => onUpdateFilters({ page: queryResult.page - 1 })}
                className="inline-flex items-center gap-1.5 h-10 px-4 rounded-lg border border-slate-200 bg-white text-sm font-medium text-[#111318] disabled:opacity-40 disabled:cursor-not-allowed hover:border-[#111318] transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                <span>Назад</span>
              </button>

              <div className="flex items-center gap-1.5">
                {Array.from({ length: queryResult.pages }, (_, i) => i + 1)
                  .filter(
                    (p) =>
                      p === 1 ||
                      p === queryResult.pages ||
                      Math.abs(p - queryResult.page) <= 1,
                  )
                  .map((p, idx, arr) => {
                    const prev = arr[idx - 1];
                    const showDots = prev && p - prev > 1;
                    return (
                      <span key={p} className="inline-flex items-center gap-1.5">
                        {showDots && (
                          <span className="px-1 text-xs text-slate-400">…</span>
                        )}
                        <button
                          type="button"
                          onClick={() => onUpdateFilters({ page: p })}
                          aria-current={p === queryResult.page ? 'page' : undefined}
                          className={`w-9 h-9 rounded-lg text-xs font-mono-num font-semibold transition-colors cursor-pointer ${
                            p === queryResult.page
                              ? 'bg-[#111318] text-white'
                              : 'bg-white border border-slate-200 text-slate-700 hover:border-[#111318]'
                          }`}
                        >
                          {p}
                        </button>
                      </span>
                    );
                  })}
              </div>

              <button
                type="button"
                disabled={queryResult.page >= queryResult.pages}
                onClick={() => onUpdateFilters({ page: queryResult.page + 1 })}
                className="inline-flex items-center gap-1.5 h-10 px-4 rounded-lg border border-slate-200 bg-white text-sm font-medium text-[#111318] disabled:opacity-40 disabled:cursor-not-allowed hover:border-[#111318] transition-colors cursor-pointer"
              >
                <span>Вперёд</span>
                <ChevronRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </nav>
          )}
        </section>
      </div>
    </div>
  );
}
