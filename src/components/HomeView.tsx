import {
  ArrowRight,
  ArrowUpRight,
  Car,
  Clock,
  MapPin,
  Phone,
  Search,
  ShieldCheck,
  Truck,
} from 'lucide-react';
import type { Category, EnrichedProduct } from '../types/akb';
import { GENERATED_IMAGES, PARTNER_BRANDS, STORE_INFO } from '../constants/assets';
import { ProductCard } from './ProductCard';

interface HomeViewProps {
  categories: Category[];
  categoryCounts: Record<string, number>;
  featuredBatteries: EnrichedProduct[];
  cartQuantities: Record<string, number>;
  onNavigate: (hashPath: string) => void;
  onQuickBatteryFilter: (params: { capacityBucket?: string; technology?: string }) => void;
  onAddToCart: (product: EnrichedProduct) => void;
}

export function HomeView({
  categories,
  categoryCounts,
  featuredBatteries,
  cartQuantities,
  onNavigate,
  onQuickBatteryFilter,
  onAddToCart,
}: HomeViewProps) {
  const secondaryCategories = categories.filter(
    (c) => !['batteries', 'oils', 'antifreeze'].includes(c.id),
  );

  return (
    <div className="space-y-16 sm:space-y-20">
      {/* 1. Bright Editorial Storefront Hero — clean white retail canvas, studio product photography, zero dark AI slab */}
      <section className="bg-white border-b border-slate-200/80">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 pt-8 sm:pt-12 pb-10 sm:pb-12">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
            {/* Left editorial column */}
            <div className="lg:col-span-7 flex flex-col gap-6">
              <div className="space-y-4">
                <p className="text-xs font-medium tracking-wide text-slate-500 flex items-center gap-2">
                  <span className="w-5 h-0.5 bg-[#D51D3B] inline-block shrink-0" aria-hidden="true" />
                  <span>Аккумуляторы, масла и автозапчасти · Тирасполь</span>
                </p>

                <h1 className="font-display text-[2.75rem] sm:text-[3.75rem] lg:text-[4.25rem] font-bold leading-[0.96] tracking-tight text-[#111318]">
                  Запчасти для вашего{' '}
                  <span className="text-[#D51D3B]">авто.</span>
                </h1>

                <p className="text-sm sm:text-base text-slate-600 max-w-lg leading-relaxed">
                  {categoryCounts.batteries ?? 166} моделей аккумуляторов Bosch, Varta и
                  Optima, моторные масла и расходники. Найдите по артикулу или
                  подберите по параметрам за 10 секунд.
                </p>

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => onNavigate('/catalog/batteries')}
                    className="inline-flex items-center gap-2 h-11 px-6 rounded-lg bg-[#D51D3B] hover:bg-[#B31630] text-white text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <span>Выбрать аккумулятор</span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate('/tecdoc')}
                    className="inline-flex items-center gap-2 h-11 px-5 rounded-lg bg-white hover:bg-[#F4F5F7] border border-slate-300 text-[#111318] text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <Car className="w-4 h-4 text-slate-500" aria-hidden="true" />
                    <span>Подобрать по авто</span>
                  </button>
                </div>
              </div>

              {/* Instant battery capacity presets right in the hero */}
              <div className="pt-5 border-t border-slate-200/80">
                <p className="text-xs font-medium text-slate-500 mb-2.5">
                  Быстрый подбор АКБ по параметрам:
                </p>
                <div className="flex flex-wrap gap-2">
                  {[
                    { label: '45–55 А·ч', params: { capacityBucket: '45-55' } },
                    { label: '60–65 А·ч', params: { capacityBucket: '60-65' } },
                    { label: '70–80 А·ч', params: { capacityBucket: '70-80' } },
                    { label: '90–110 А·ч', params: { capacityBucket: '90-110' } },
                    { label: 'AGM / EFB', params: { technology: 'AGM' } },
                  ].map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => onQuickBatteryFilter(preset.params)}
                      className="h-9 px-3.5 rounded-lg bg-[#F4F5F7] hover:bg-[#111318] text-xs font-mono-num font-medium text-[#111318] hover:text-white border border-slate-200/90 hover:border-[#111318] transition-colors whitespace-nowrap cursor-pointer"
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Right clean studio product showcase on light neutral surface */}
            <div className="lg:col-span-5">
              <div className="rounded-2xl bg-[#F4F5F7] border border-slate-200/85 overflow-hidden">
                <div className="aspect-[4/3] bg-[#F4F5F7] overflow-hidden">
                  <img
                    src={GENERATED_IMAGES.heroBattery}
                    alt="Автомобильный аккумулятор 12V в каталоге AKB"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover object-center"
                  />
                </div>
                <div className="bg-white px-5 py-4 border-t border-slate-200/75 flex items-center justify-between gap-4">
                  <div>
                    <p className="text-[11px] font-mono-num uppercase tracking-wide text-slate-500">
                      BOSCH · VARTA · OPTIMA · PERION
                    </p>
                    <p className="text-sm font-semibold text-[#111318] mt-0.5">
                      Пусковые и AGM батареи 12V
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigate('/catalog/batteries')}
                    aria-label="Перейти к каталогу аккумуляторов"
                    className="w-9 h-9 rounded-lg bg-[#F4F5F7] hover:bg-[#D51D3B] text-[#111318] hover:text-white flex items-center justify-center transition-colors shrink-0 cursor-pointer"
                  >
                    <ArrowUpRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Clean 4-column service strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6 pt-8 mt-8 border-t border-slate-200/80">
            {[
              {
                icon: Search,
                title: 'Поиск по артикулу',
                desc: 'Точный подбор по OEM-номеру',
              },
              {
                icon: Car,
                title: 'Каталог по авто',
                desc: '260 марок, модели и годы выпуска',
              },
              {
                icon: Truck,
                title: 'Доставка Пн–Сб',
                desc: 'Тирасполь и районы Приднестровья',
              },
              {
                icon: ShieldCheck,
                title: 'Оригинальные бренды',
                desc: 'Bosch, Varta, Shell, LIQUI MOLY',
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.title} className="flex items-start gap-3">
                  <Icon
                    className="w-5 h-5 text-[#D51D3B] shrink-0 mt-0.5 stroke-[1.75]"
                    aria-hidden="true"
                  />
                  <div>
                    <p className="text-sm font-semibold text-[#111318]">{item.title}</p>
                    <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
                      {item.desc}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 2. Core Categories Showcase */}
      <section className="max-w-[1280px] mx-auto px-4 sm:px-6">
        <div className="flex items-end justify-between gap-4 mb-6">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">
              Направления каталога
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#111318] leading-tight">
              Для вашего автомобиля
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('/catalog')}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#111318] hover:text-[#D51D3B] transition-colors whitespace-nowrap cursor-pointer"
          >
            <span>Весь каталог</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* 3 primary visual category cards with uniform studio photography */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {[
            {
              id: 'batteries',
              title: 'Аккумуляторы',
              subtitle: 'Легковые, AGM/EFB, мото и грузовые',
              image: GENERATED_IMAGES.catBattery,
            },
            {
              id: 'oils',
              title: 'Моторные масла',
              subtitle: '5W-30, 5W-40, 10W-40 и трансмиссия',
              image: GENERATED_IMAGES.catOil,
            },
            {
              id: 'antifreeze',
              title: 'Антифриз и жидкости',
              subtitle: 'Охлаждающие концентраты и готовые составы',
              image: GENERATED_IMAGES.catAntifreeze,
            },
          ].map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => onNavigate(`/catalog/${cat.id}`)}
              className="group text-left bg-white rounded-xl border border-slate-200/85 hover:border-slate-300 hover:shadow-md transition-all duration-200 overflow-hidden flex flex-col cursor-pointer"
            >
              <div className="aspect-[4/3] bg-[#F4F5F7] overflow-hidden relative">
                <img
                  src={cat.image}
                  alt={cat.title}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover object-center transition-transform duration-300 group-hover:scale-[1.04]"
                />
              </div>
              <div className="p-5 flex items-end justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-lg font-semibold text-[#111318] group-hover:text-[#D51D3B] transition-colors">
                      {cat.title}
                    </h3>
                    <span className="text-xs font-mono-num text-slate-400">
                      {categoryCounts[cat.id] ?? 0}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 mt-1">{cat.subtitle}</p>
                </div>
                <span className="w-8 h-8 rounded-lg bg-[#F4F5F7] group-hover:bg-[#111318] group-hover:text-white text-slate-600 flex items-center justify-center transition-colors shrink-0">
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </span>
              </div>
            </button>
          ))}
        </div>

        {/* Secondary categories as clean segmented links */}
        <div className="mt-5 flex flex-wrap gap-2.5">
          {secondaryCategories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => onNavigate(`/catalog/${cat.id}`)}
              className="inline-flex items-center gap-2 h-10 px-4 rounded-lg bg-white border border-slate-200/90 hover:border-[#111318] text-sm font-medium text-[#111318] transition-colors whitespace-nowrap cursor-pointer"
            >
              <span>{cat.name}</span>
              <span className="text-xs font-mono-num text-slate-400">
                {categoryCounts[cat.id] ?? 0}
              </span>
              <ArrowRight className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
            </button>
          ))}
        </div>
      </section>

      {/* 3. Featured Batteries Grid (Clean parsed 1C cards) */}
      <section className="max-w-[1280px] mx-auto px-4 sm:px-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">
              Популярные позиции
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#111318] leading-tight">
              Аккумуляторы в каталоге
            </h2>
            <p className="text-sm text-slate-500 mt-1">
              Добавьте нужные модели в список — консультант подтвердит цену и наличие по телефону.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('/catalog/batteries')}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#111318] hover:text-[#D51D3B] transition-colors whitespace-nowrap self-start sm:self-end cursor-pointer"
          >
            <span>Все аккумуляторы ({categoryCounts.batteries ?? 166})</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {featuredBatteries.map((product) => (
            <ProductCard
              key={product.id}
              product={product}
              cartQuantity={cartQuantities[product.id] ?? 0}
              onAddToCart={onAddToCart}
              onOpenProduct={(id) => onNavigate(`/product/${id}`)}
            />
          ))}
        </div>
      </section>

      {/* 4. Optically balanced Brand Partners + Real Store Map in Tiraspol */}
      <section className="max-w-[1280px] mx-auto px-4 sm:px-6 space-y-12">
        {/* Partner brands bar */}
        <div className="bg-white rounded-2xl border border-slate-200/85 p-6 sm:p-8">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-6">
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#111318]">
              Проверенные производители
            </h2>
            <p className="text-sm text-slate-500">
              Нажмите на бренд, чтобы узнать подробнее об ассортименте
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 border border-slate-200/80 rounded-xl overflow-hidden divide-y sm:divide-y-0 sm:divide-x divide-slate-200/80">
            {PARTNER_BRANDS.map((brand) => (
              <button
                key={brand.slug}
                type="button"
                onClick={() => onNavigate(`/article/${brand.slug}`)}
                aria-label={`Подробнее о бренде ${brand.name}`}
                className="h-24 px-6 bg-white hover:bg-[#F6F7F9] flex items-center justify-center overflow-hidden transition-colors cursor-pointer"
              >
                <img
                  src={brand.logo}
                  alt={brand.name}
                  className={`${brand.heightClass} w-auto max-w-[130px] object-contain opacity-90 hover:opacity-100 transition-opacity`}
                />
              </button>
            ))}
          </div>
        </div>

        {/* Real Tiraspol Storefront + Interactive Map */}
        <div className="bg-white rounded-2xl border border-slate-200/85 overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
          <div className="lg:col-span-5 p-6 sm:p-10 flex flex-col justify-between gap-6">
            <div className="space-y-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#D51D3B]">
                Магазин в Тирасполе
              </p>
              <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#111318] leading-tight">
                Рядом, когда нужна деталь.
              </h2>
              <p className="text-sm text-slate-600 leading-relaxed">
                Поможем проверить совместимость, подобрать аккумулятор по
                габаритам и полярности или оформить доставку по Приднестровью.
              </p>

              <div className="pt-2 space-y-3 text-sm">
                <div className="flex items-start gap-3">
                  <MapPin className="w-4 h-4 text-[#D51D3B] shrink-0 mt-1" aria-hidden="true" />
                  <div>
                    <p className="font-semibold text-[#111318]">{STORE_INFO.fullAddress}</p>
                    <p className="text-xs text-slate-500">Удобный подъезд и парковка у входа</p>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <Phone className="w-4 h-4 text-[#D51D3B] shrink-0 mt-1" aria-hidden="true" />
                  <div>
                    <a
                      href={STORE_INFO.phoneHref}
                      className="font-semibold font-mono-num text-[#111318] hover:text-[#D51D3B] transition-colors"
                    >
                      {STORE_INFO.phoneDisplay}
                    </a>
                    <p className="text-xs text-slate-500">Консультация и уточнение наличия</p>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <Clock className="w-4 h-4 text-slate-400 shrink-0 mt-1" aria-hidden="true" />
                  <p className="text-slate-600">
                    {STORE_INFO.scheduleShort} · {STORE_INFO.scheduleSunday}
                  </p>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap gap-2.5 pt-2">
              <a
                href={STORE_INFO.googleMapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 h-10 px-4 rounded-lg bg-[#111318] hover:bg-[#D51D3B] text-white text-xs font-semibold transition-colors whitespace-nowrap"
              >
                <span>Маршрут в Google</span>
                <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
              </a>
              <a
                href={STORE_INFO.yandexMapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 h-10 px-4 rounded-lg border border-slate-200 hover:border-[#111318] text-[#111318] text-xs font-semibold transition-colors whitespace-nowrap"
              >
                <span>Яндекс Карты</span>
                <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
              </a>
            </div>
          </div>

          {/* Real interactive OpenStreetMap embed instead of abstract 3-box schematic */}
          <div className="lg:col-span-7 min-h-[320px] lg:min-h-full relative z-0 isolate overflow-hidden bg-[#EAECEF] border-t lg:border-t-0 lg:border-l border-slate-200/80">
            <iframe
              title="Карта проезда — AKB, Тирасполь, ул. Котовского, 65"
              src={STORE_INFO.osmEmbedUrl}
              loading="lazy"
              className="w-full h-full min-h-[320px] border-0"
            />
            <div className="absolute bottom-4 left-4 bg-white/95 backdrop-blur-sm border border-slate-200 rounded-lg px-3.5 py-2 shadow-sm pointer-events-none">
              <p className="text-xs font-semibold text-[#111318]">AKB · Котовского, 65</p>
              <p className="text-[11px] text-slate-500">Тирасполь, ПМР</p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
