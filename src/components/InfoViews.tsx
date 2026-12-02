import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Banknote,
  Building2,
  Clock,
  CreditCard,
  MapPin,
  Phone,
  Truck,
} from 'lucide-react';
import type { PageArticle } from '../types/akb';
import { GENERATED_IMAGES, STORE_INFO } from '../constants/assets';

export function DeliveryView({ onNavigate }: { onNavigate: (path: string) => void }) {
  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 pt-6 sm:pt-8 space-y-10">
      <div className="border-b border-slate-200/80 pb-6">
        <p className="text-xs font-semibold uppercase tracking-wider text-[#D51D3B] mb-1">
          Информация для покупателей
        </p>
        <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#111318]">
          Доставка и оплата
        </h1>
        <p className="text-sm text-slate-500 mt-1 max-w-2xl">
          Доставка осуществляется с понедельника по субботу по Тирасполю и районам Приднестровья. Оплата производится в рублях ПМР.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {[
          {
            icon: Truck,
            title: 'Служба доставки Пн–Сб',
            body: 'Привозим аккумуляторы, масла и запчасти по Тирасполю и районам Приднестровья. Сроки и условия уточняются при подтверждении списка.',
          },
          {
            icon: Banknote,
            title: 'Наличными курьеру',
            body: 'Оплачивайте заказ в рублях ПМР непосредственно курьеру при получении товара и проверке комплектности.',
          },
          {
            icon: CreditCard,
            title: 'Банковским переводом',
            body: 'Выставим счёт для оплаты через банк после согласования позиций. Передаём заказ курьеру сразу после подтверждения оплаты.',
          },
        ].map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.title}
              className="bg-white rounded-xl border border-slate-200/85 p-6 space-y-3"
            >
              <div className="w-10 h-10 rounded-lg bg-[#F4F5F7] text-[#D51D3B] flex items-center justify-center">
                <Icon className="w-5 h-5" aria-hidden="true" />
              </div>
              <h2 className="text-base font-semibold text-[#111318]">{card.title}</h2>
              <p className="text-sm text-slate-600 leading-relaxed">{card.body}</p>
            </div>
          );
        })}
      </div>

      <div className="bg-[#111318] text-white rounded-2xl p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-2 text-xs text-slate-400">
            <Building2 className="w-4 h-4 text-[#D51D3B]" aria-hidden="true" />
            <span>Самовывоз из магазина</span>
          </div>
          <h2 className="font-display text-2xl sm:text-3xl font-bold">
            {STORE_INFO.fullAddress}
          </h2>
          <p className="text-sm text-slate-300">{STORE_INFO.scheduleShort}</p>
        </div>
        <div className="flex flex-wrap gap-3">
          <a
            href={STORE_INFO.phoneHref}
            className="inline-flex items-center gap-2 h-11 px-5 rounded-lg bg-[#D51D3B] hover:bg-[#B31630] text-white text-sm font-semibold font-mono-num transition-colors"
          >
            <Phone className="w-4 h-4" aria-hidden="true" />
            {STORE_INFO.phoneDisplay}
          </a>
          <button
            type="button"
            onClick={() => onNavigate('/catalog/batteries')}
            className="inline-flex items-center gap-2 h-11 px-5 rounded-lg bg-white/10 hover:bg-white/16 text-white text-sm font-medium transition-colors cursor-pointer"
          >
            <span>В каталог</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}

export function ContactsView() {
  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 pt-6 sm:pt-8 space-y-8">
      <div className="border-b border-slate-200/80 pb-6">
        <p className="text-xs font-semibold uppercase tracking-wider text-[#D51D3B] mb-1">
          Тирасполь · ПМР
        </p>
        <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#111318]">
          Контакты магазина AKB
        </h1>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200/85 p-6 sm:p-8 flex flex-col justify-between gap-6">
          <div className="space-y-5">
            <div className="flex items-start gap-3.5">
              <MapPin className="w-5 h-5 text-[#D51D3B] shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <p className="text-xs text-slate-500">Адрес</p>
                <p className="text-base font-semibold text-[#111318]">
                  {STORE_INFO.fullAddress}
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3.5">
              <Phone className="w-5 h-5 text-[#D51D3B] shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <p className="text-xs text-slate-500">Телефон консультанта</p>
                <a
                  href={STORE_INFO.phoneHref}
                  className="text-lg font-bold font-mono-num text-[#111318] hover:text-[#D51D3B] transition-colors"
                >
                  {STORE_INFO.phoneDisplay}
                </a>
              </div>
            </div>

            <div className="flex items-start gap-3.5">
              <Clock className="w-5 h-5 text-slate-400 shrink-0 mt-0.5" aria-hidden="true" />
              <div className="text-sm text-slate-700 space-y-1">
                <p className="text-xs text-slate-500">График работы</p>
                <p className="font-medium">{STORE_INFO.scheduleWeekdays}</p>
                <p className="font-medium">{STORE_INFO.scheduleSaturday}</p>
                <p className="text-slate-500">{STORE_INFO.scheduleSunday}</p>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-2.5 pt-4 border-t border-slate-100">
            <a
              href={STORE_INFO.googleMapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 h-10 px-4 rounded-lg bg-[#111318] hover:bg-[#D51D3B] text-white text-xs font-semibold transition-colors"
            >
              <span>Google Карты</span>
              <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
            </a>
            <a
              href={STORE_INFO.yandexMapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 h-10 px-4 rounded-lg border border-slate-200 hover:border-[#111318] text-[#111318] text-xs font-semibold transition-colors"
            >
              <span>Яндекс Карты</span>
              <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
            </a>
          </div>
        </div>

        <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200/85 overflow-hidden min-h-[340px]">
          <iframe
            title="Карта магазина AKB — Тирасполь, ул. Котовского, 65"
            src={STORE_INFO.osmEmbedUrl}
            loading="lazy"
            className="w-full h-full min-h-[340px] border-0"
          />
        </div>
      </div>

      {/* Store illustration is explicitly marked, not presented as a real facade. */}
      <div className="rounded-2xl overflow-hidden border border-slate-200/85 bg-white grid grid-cols-1 md:grid-cols-12 items-center">
        <div className="md:col-span-7 aspect-[16/9] bg-slate-100 overflow-hidden">
          <img
            src={GENERATED_IMAGES.storeFacade}
            alt="Иллюстрация магазина автозапчастей"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
        </div>
        <div className="md:col-span-5 p-6 sm:p-8 space-y-3">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Магазин в Тирасполе · изображение — иллюстрация
          </p>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#111318]">
            Подбор на месте и проверка совместимости
          </h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            Приезжайте на Котовского, 65 — поможем подобрать аккумулятор по размерам посадочной площадки и полярности, а также моторное масло по допускам производителя.
          </p>
        </div>
      </div>
    </div>
  );
}

export function BrandArticleView({
  article,
  slug,
  onNavigate,
  onFilterBrand,
}: {
  article: PageArticle | null;
  slug: string;
  onNavigate: (path: string) => void;
  onFilterBrand: (brandName: string) => void;
}) {
  const brandQueryMap: Record<string, string> = {
    bosch: 'BOSCH',
    optima: 'Optima',
    shell: 'Shell',
    febi: 'FEBI BILSTEIN',
    elring: 'Elring',
    blueprint: 'Blue Print',
  };
  const brandFilterName = brandQueryMap[slug.toLowerCase()];
  if(!article)return <section className="p-8"><h1 className="text-3xl font-bold">Материал не найден</h1><button className="akb-button mt-4" onClick={()=>onNavigate('/catalog')}>Открыть каталог</button></section>;

  return (
    <div className="max-w-[920px] mx-auto px-4 sm:px-6 pt-6 sm:pt-8 space-y-6">
      <button
        type="button"
        onClick={() => onNavigate('/')}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 hover:text-[#111318] transition-colors cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" aria-hidden="true" />
        <span>На главную</span>
      </button>

      <article className="bg-white rounded-2xl border border-slate-200/85 p-6 sm:p-10 space-y-5">
        <p className="text-xs font-semibold uppercase tracking-wider text-[#D51D3B]">
          Производитель в каталоге AKB
        </p>
        <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#111318]">
          {article?.title || slug.toUpperCase()}
        </h1>
        <div className="space-y-3 text-base text-slate-600 leading-relaxed">
          {(article?.paragraphs ?? [
            'Оригинальные комплектующие и расходники проверенного производителя в каталоге AKB.',
          ]).map((p, idx) => (
            <p key={idx}>{p}</p>
          ))}
        </div>

        <div className="pt-4 border-t border-slate-100 flex flex-wrap gap-3">
          {brandFilterName && (
            <button
              type="button"
              onClick={() => onFilterBrand(brandFilterName)}
              className="inline-flex items-center gap-2 h-11 px-5 rounded-lg bg-[#111318] hover:bg-[#D51D3B] text-white text-sm font-semibold transition-colors cursor-pointer"
            >
              <span>Смотреть товары {article?.title || brandFilterName}</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          )}
          <button
            type="button"
            onClick={() => onNavigate('/catalog')}
            className="inline-flex items-center gap-2 h-11 px-5 rounded-lg border border-slate-200 hover:border-[#111318] text-[#111318] text-sm font-semibold transition-colors cursor-pointer"
          >
            <span>Открыть весь каталог</span>
          </button>
        </div>
      </article>
    </div>
  );
}
