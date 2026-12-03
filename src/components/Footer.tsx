import { Phone, MapPin, Clock, Zap, ArrowUpRight } from 'lucide-react';
import { STORE_INFO } from '../constants/assets';

interface FooterProps {
  onNavigate: (hashPath: string) => void;
}

export function Footer({ onNavigate }: FooterProps) {
  const linkClick = (path: string) => (e: React.MouseEvent) => {
    e.preventDefault();
    onNavigate(path);
  };

  return (
    <footer className="bg-[#111318] text-slate-300 mt-20 pb-20 md:pb-0">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-14">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-10 pb-12 border-b border-white/10">
          {/* Brand column */}
          <div>
            <a
              href="#/"
              onClick={linkClick('/')}
              className="inline-flex items-center gap-2.5 mb-4"
            >
              <span className="w-8 h-8 rounded-lg bg-[#D51D3B] text-white flex items-center justify-center">
                <Zap className="w-4 h-4 fill-current" aria-hidden="true" />
              </span>
              <span className="font-display text-2xl font-bold text-white tracking-tight">
                AKB
              </span>
            </a>
            <p className="text-sm text-slate-400 leading-relaxed max-w-xs">
              Аккумуляторы, моторные масла и автозапчасти в Тирасполе. Подбор по
              артикулу, характеристикам и марке автомобиля.
            </p>
          </div>

          {/* Catalog column */}
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-white mb-4">
              Каталог
            </h3>
            <ul className="space-y-2.5 text-sm">
              {[
                { label: 'Аккумуляторы', path: '/catalog/batteries' },
                { label: 'Моторные масла', path: '/catalog/oils' },
                { label: 'Антифриз', path: '/catalog/antifreeze' },
                { label: 'Автохимия LIQUI MOLY', path: '/catalog/liquimoly' },
                { label: 'Подбор по авто', path: '/tecdoc' },
              ].map((item) => (
                <li key={item.path}>
                  <a
                    href={`#${item.path}`}
                    onClick={linkClick(item.path)}
                    className="text-slate-400 hover:text-white transition-colors"
                  >
                    {item.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          {/* Info column */}
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-white mb-4">
              Покупателям
            </h3>
            <ul className="space-y-2.5 text-sm">
              {[
                { label: 'Доставка и оплата', path: '/delivery' },
                { label: 'Контакты магазина', path: '/contacts' },
                { label: 'Список заказа', path: '/cart' },
                { label: 'О бренде Bosch', path: '/article/bosch' },
                { label: 'О бренде Shell', path: '/article/shell' },
              ].map((item) => (
                <li key={item.path}>
                  <a
                    href={`#${item.path}`}
                    onClick={linkClick(item.path)}
                    className="text-slate-400 hover:text-white transition-colors"
                  >
                    {item.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          {/* Store column */}
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-white mb-4">
              Магазин в Тирасполе
            </h3>
            <ul className="space-y-3 text-sm text-slate-400">
              <li className="flex items-start gap-2.5">
                <MapPin className="w-4 h-4 text-[#D51D3B] shrink-0 mt-0.5" aria-hidden="true" />
                <span>{STORE_INFO.fullAddress}</span>
              </li>
              <li className="flex items-start gap-2.5">
                <Phone className="w-4 h-4 text-[#D51D3B] shrink-0 mt-0.5" aria-hidden="true" />
                <a
                  href={STORE_INFO.phoneHref}
                  className="text-white font-medium hover:text-[#FF4D6D] transition-colors font-mono-num"
                >
                  {STORE_INFO.phoneDisplay}
                </a>
              </li>
              <li className="flex items-start gap-2.5">
                <Clock className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <div>{STORE_INFO.scheduleWeekdays}</div>
                  <div>{STORE_INFO.scheduleSaturday}</div>
                </div>
              </li>
            </ul>
          </div>
        </div>

        <div className="pb-6 text-sm text-slate-400"><strong className="text-white">AKB на главном экране</strong><p className="mt-2">iPhone: Safari → «Поделиться» → «На экран Домой». Android: меню браузера → «Установить приложение». После первой загрузки каталог магазина и гараж доступны без интернета. Онлайн-подбор TecDoc требует подключения.</p></div>
        <div className="pt-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-slate-500">
          <p>AKB · Автозапчасти, масла и аккумуляторы · Тирасполь</p>
          <a
            href={STORE_INFO.googleMapsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-slate-400 hover:text-white transition-colors"
          >
            Открыть на карте
            <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
          </a>
        </div>
      </div>
    </footer>
  );
}
