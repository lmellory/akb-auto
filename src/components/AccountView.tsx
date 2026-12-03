import {
  ArrowRight,
  Car,
  CheckCircle2,
  Clock,
  LogOut,
  MapPin,
  Phone,
  ShieldCheck,
  ShoppingBag,
  User,
  Zap,
} from 'lucide-react';
import type { GarageCar } from '../types/akb';
import { STORE_INFO } from '../constants/assets';

export interface AuthUser {
  sub: string;
  name: string;
  email: string;
  picture?: string;
}

interface AccountViewProps {
  user: AuthUser | null;
  loading: boolean;
  configured: boolean;
  authError: string | null;
  garageCount: number;
  activeCar: GarageCar | null;
  cartCount: number;
  onLogout: () => Promise<void>;
  onNavigate: (path: string) => void;
}

const ERROR_MESSAGES: Record<string, string> = {
  not_configured:
    'Вход через Google ещё не настроен на сервере (нужны переменные GOOGLE_CLIENT_ID и GOOGLE_CLIENT_SECRET в Vercel).',
  access_denied: 'Вы отменили вход через Google.',
  invalid_state: 'Сессия входа устарела. Попробуйте войти ещё раз.',
  token_exchange_failed: 'Не удалось подтвердить вход в Google. Попробуйте снова.',
  userinfo_failed: 'Не удалось получить профиль Google. Попробуйте снова.',
  network_error: 'Ошибка сети при обращении к Google. Попробуйте снова.',
};

function GoogleMark() {
  return (
    <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
      />
    </svg>
  );
}

export function AccountView({
  user,
  loading,
  configured,
  authError,
  garageCount,
  activeCar,
  cartCount,
  onLogout,
  onNavigate,
}: AccountViewProps) {
  const errorText = authError
    ? ERROR_MESSAGES[authError] ?? 'Не удалось выполнить вход через Google. Попробуйте снова.'
    : null;

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 pt-6 sm:pt-8 space-y-8">
      {/* Page Header — consistent with Delivery, Contacts, and Garage */}
      <div className="border-b border-slate-200/80 pb-6 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium tracking-wide text-slate-500 flex items-center gap-2 mb-1.5">
            <span className="w-5 h-0.5 bg-[#D51D3B] inline-block shrink-0" aria-hidden="true" />
            <span>AKB · Тирасполь</span>
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#111318]">
            {user ? 'Профиль покупателя' : 'Личный кабинет'}
          </h1>
          <p className="text-sm text-slate-500 mt-1 max-w-2xl">
            {user
              ? 'Ваш аккаунт Google подключён. Быстрый доступ к гаражу, списку заказа и подбору запчастей.'
              : 'Войдите через Google в один клик без пароля или продолжайте пользоваться каталогом свободно.'}
          </p>
        </div>

        {user && (
          <button
            type="button"
            onClick={onLogout}
            className="inline-flex items-center justify-center gap-2 h-10 px-4 rounded-lg border border-slate-300 bg-white hover:border-[#D51D3B] hover:text-[#D51D3B] text-sm font-medium text-[#111318] transition-colors cursor-pointer self-start sm:self-end shrink-0"
          >
            <LogOut className="w-4 h-4" aria-hidden="true" />
            <span>Выйти из аккаунта</span>
          </button>
        )}
      </div>

      {errorText && (
        <div
          role="alert"
          className="rounded-xl border border-[#D51D3B]/30 bg-[#D51D3B]/5 px-4 py-3 text-sm text-[#B31630]"
        >
          {errorText}
        </div>
      )}

      {loading ? (
        <div className="bg-white rounded-2xl border border-slate-200/85 p-8 flex items-center gap-3 text-sm text-slate-500">
          <span className="w-2.5 h-2.5 rounded-full bg-[#D51D3B] animate-pulse" aria-hidden="true" />
          <span>Проверяем текущую сессию…</span>
        </div>
      ) : user ? (
        <>
          {/* Logged-in Profile Hero */}
          <div className="bg-white rounded-2xl border border-slate-200/85 overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
            <div className="lg:col-span-8 p-6 sm:p-8 flex flex-col justify-between gap-6">
              <div className="flex flex-col sm:flex-row sm:items-center gap-5">
                {user.picture ? (
                  <img
                    src={user.picture}
                    alt={user.name}
                    referrerPolicy="no-referrer"
                    className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl border border-slate-200 object-cover shrink-0 bg-[#F4F5F7]"
                  />
                ) : (
                  <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-[#111318] text-white flex items-center justify-center shrink-0">
                    <User className="w-8 h-8" aria-hidden="true" />
                  </div>
                )}

                <div className="min-w-0 space-y-1.5">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-emerald-50 border border-emerald-200/80 text-xs font-medium text-emerald-700">
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>Google аккаунт подключён</span>
                  </span>
                  <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#111318] truncate">
                    {user.name}
                  </h2>
                  {user.email && (
                    <p className="text-sm font-mono-num text-slate-500 truncate">
                      {user.email}
                    </p>
                  )}
                </div>
              </div>

              <div className="pt-5 border-t border-slate-200/80 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => onNavigate('/catalog/batteries')}
                  className="inline-flex items-center gap-2 h-11 px-5 rounded-lg bg-[#D51D3B] hover:bg-[#B31630] text-white text-sm font-semibold transition-colors cursor-pointer"
                >
                  <span>Выбрать аккумулятор</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('/tecdoc')}
                  className="inline-flex items-center gap-2 h-11 px-5 rounded-lg bg-[#F4F5F7] hover:bg-slate-200/80 text-[#111318] text-sm font-semibold transition-colors cursor-pointer"
                >
                  <Car className="w-4 h-4 text-[#D51D3B]" aria-hidden="true" />
                  <span>Открыть гараж</span>
                </button>
              </div>
            </div>

            {/* Dark graphite summary side panel */}
            <div className="lg:col-span-4 bg-[#111318] text-white p-6 sm:p-8 flex flex-col justify-between gap-6">
              <div className="space-y-4">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Сводка профиля
                </p>

                <div className="space-y-3">
                  <div className="rounded-xl bg-white/6 border border-white/10 p-3.5 flex items-center justify-between gap-3">
                    <div>
                      <p className="text-xs text-slate-400">Авто в гараже</p>
                      <p className="text-sm font-semibold text-white mt-0.5 truncate max-w-[180px]">
                        {activeCar ? `${activeCar.brand} ${activeCar.modelName}` : 'Не выбрано'}
                      </p>
                    </div>
                    <span className="text-sm font-mono-num font-bold text-white bg-white/10 px-2.5 py-1 rounded-md">
                      {garageCount}/4
                    </span>
                  </div>

                  <div className="rounded-xl bg-white/6 border border-white/10 p-3.5 flex items-center justify-between gap-3">
                    <div>
                      <p className="text-xs text-slate-400">Список заказа</p>
                      <p className="text-sm font-semibold text-white mt-0.5">
                        {cartCount > 0 ? 'Готов к отправке' : 'Позиций пока нет'}
                      </p>
                    </div>
                    <span className="text-sm font-mono-num font-bold text-white bg-[#D51D3B] px-2.5 py-1 rounded-md">
                      {cartCount}
                    </span>
                  </div>
                </div>
              </div>

              <div className="pt-4 border-t border-white/10 text-xs text-slate-400 space-y-1">
                <p className="font-medium text-white">{STORE_INFO.fullAddress}</p>
                <p>{STORE_INFO.scheduleShort}</p>
              </div>
            </div>
          </div>

          {/* 3 Action Cards Grid — matches DeliveryView */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <button
              type="button"
              onClick={() => onNavigate('/tecdoc')}
              className="group text-left bg-white rounded-xl border border-slate-200/85 hover:border-slate-300 hover:shadow-md transition-all p-6 space-y-3 cursor-pointer"
            >
              <div className="w-10 h-10 rounded-lg bg-[#F4F5F7] text-[#D51D3B] flex items-center justify-center">
                <Car className="w-5 h-5" aria-hidden="true" />
              </div>
              <div>
                <h3 className="text-base font-semibold text-[#111318] group-hover:text-[#D51D3B] transition-colors">
                  Моё авто и TecDoc
                </h3>
                <p className="text-sm text-slate-600 mt-1 leading-relaxed">
                  {activeCar
                    ? `Основное авто: ${activeCar.brand} ${activeCar.modelName}${activeCar.year ? ` (${activeCar.year} г.)` : ''}.`
                    : 'Сохраните автомобиль, чтобы подбирать совместимые детали и передавать марку в заявку.'}
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#111318]">
                <span>Управлять гаражом</span>
                <ArrowRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-[#D51D3B] transition-colors" aria-hidden="true" />
              </span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('/cart')}
              className="group text-left bg-white rounded-xl border border-slate-200/85 hover:border-slate-300 hover:shadow-md transition-all p-6 space-y-3 cursor-pointer"
            >
              <div className="w-10 h-10 rounded-lg bg-[#F4F5F7] text-[#D51D3B] flex items-center justify-center">
                <ShoppingBag className="w-5 h-5" aria-hidden="true" />
              </div>
              <div>
                <h3 className="text-base font-semibold text-[#111318] group-hover:text-[#D51D3B] transition-colors">
                  Список заказа ({cartCount})
                </h3>
                <p className="text-sm text-slate-600 mt-1 leading-relaxed">
                  {cartCount > 0
                    ? 'Сформируйте текст заявки для мессенджера или скачайте список позиций.'
                    : 'Добавляйте аккумуляторы, масла и запчасти из каталога для сверки цены и наличия.'}
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#111318]">
                <span>Перейти к списку</span>
                <ArrowRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-[#D51D3B] transition-colors" aria-hidden="true" />
              </span>
            </button>

            <div className="bg-white rounded-xl border border-slate-200/85 p-6 space-y-3 flex flex-col justify-between">
              <div className="space-y-3">
                <div className="w-10 h-10 rounded-lg bg-[#F4F5F7] text-[#D51D3B] flex items-center justify-center">
                  <Phone className="w-5 h-5" aria-hidden="true" />
                </div>
                <div>
                  <h3 className="text-base font-semibold text-[#111318]">
                    Помощь консультанта
                  </h3>
                  <p className="text-sm text-slate-600 mt-1 leading-relaxed">
                    Подскажем наличие на складе в Тирасполе и проверим совместимость по VIN или артикулу.
                  </p>
                </div>
              </div>
              <a
                href={STORE_INFO.phoneHref}
                className="inline-flex items-center gap-2 text-sm font-bold font-mono-num text-[#D51D3B] hover:text-[#B31630] transition-colors"
              >
                <Phone className="w-4 h-4" aria-hidden="true" />
                <span>{STORE_INFO.phoneDisplay}</span>
              </a>
            </div>
          </div>
        </>
      ) : (
        /* Logged-out Sign-in Split Layout — matches HomeView & ContactsView */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200/85 p-6 sm:p-8 flex flex-col justify-between gap-8">
            <div className="space-y-5">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-md bg-[#F4F5F7] text-xs font-semibold text-[#111318]">
                <Zap className="w-3.5 h-3.5 text-[#D51D3B] fill-current" aria-hidden="true" />
                <span>Вход без пароля</span>
              </div>

              <div className="space-y-2.5">
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#111318] leading-tight">
                  Войдите в профиль{' '}
                  <span className="text-[#D51D3B]">AKB</span> через Google
                </h2>
                <p className="text-sm sm:text-base text-slate-600 leading-relaxed max-w-xl">
                  Быстрая авторизация через ваш аккаунт Google. Никаких отдельных логинов и паролей —
                  вы сразу попадаете в личный профиль магазина.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <a
                  href="/api/auth/google?action=login"
                  className="inline-flex items-center justify-center gap-3 h-11 px-6 rounded-lg bg-[#111318] hover:bg-[#D51D3B] text-white text-sm font-semibold transition-colors whitespace-nowrap"
                >
                  <span className="w-6 h-6 rounded bg-white flex items-center justify-center shrink-0">
                    <GoogleMark />
                  </span>
                  <span>Войти через Google</span>
                </a>

                <button
                  type="button"
                  onClick={() => onNavigate('/catalog')}
                  className="inline-flex items-center justify-center gap-2 h-11 px-5 rounded-lg bg-[#F4F5F7] hover:bg-slate-200/80 border border-slate-200/90 text-sm font-semibold text-[#111318] transition-colors cursor-pointer whitespace-nowrap"
                >
                  <span>Открыть каталог</span>
                  <ArrowRight className="w-4 h-4 text-slate-500" aria-hidden="true" />
                </button>
              </div>

              {!configured && (
                <p className="text-xs text-slate-400">
                  Примечание: серверная авторизация работает на Vercel при заданных{' '}
                  <code>GOOGLE_CLIENT_ID</code> и <code>GOOGLE_CLIENT_SECRET</code>.
                </p>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-6 border-t border-slate-200/80">
              {[
                {
                  icon: ShieldCheck,
                  title: 'Безопасный OAuth',
                  desc: 'Доступ только к имени, email и фото',
                },
                {
                  icon: Car,
                  title: 'Ваш гараж',
                  desc: 'Быстрый переход к сохранённым авто',
                },
                {
                  icon: ShoppingBag,
                  title: 'Список заказа',
                  desc: 'Позиции и подбор всегда под рукой',
                },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <div key={item.title} className="flex items-start gap-2.5">
                    <Icon className="w-4 h-4 text-[#D51D3B] shrink-0 mt-0.5" aria-hidden="true" />
                    <div>
                      <p className="text-xs font-semibold text-[#111318]">{item.title}</p>
                      <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">{item.desc}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Right AKB graphite info & current browser state card */}
          <div className="lg:col-span-5 bg-[#111318] text-white rounded-2xl p-6 sm:p-8 flex flex-col justify-between gap-6">
            <div className="space-y-5">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Сейчас в браузере
                </p>
                <h3 className="font-display text-2xl font-bold mt-1">
                  Ваш гараж и список
                </h3>
              </div>

              <div className="space-y-3">
                <button
                  type="button"
                  onClick={() => onNavigate('/tecdoc')}
                  className="w-full text-left rounded-xl bg-white/6 hover:bg-white/10 border border-white/10 p-4 flex items-center justify-between gap-3 transition-colors cursor-pointer"
                >
                  <div className="min-w-0">
                    <p className="text-xs text-slate-400">Моё авто</p>
                    <p className="text-sm font-semibold text-white truncate mt-0.5">
                      {activeCar ? `${activeCar.brand} ${activeCar.modelName}` : 'Выбрать автомобиль'}
                    </p>
                  </div>
                  <span className="text-xs font-mono-num font-semibold bg-white/12 px-2.5 py-1 rounded-md shrink-0">
                    {garageCount}/4
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => onNavigate('/cart')}
                  className="w-full text-left rounded-xl bg-white/6 hover:bg-white/10 border border-white/10 p-4 flex items-center justify-between gap-3 transition-colors cursor-pointer"
                >
                  <div>
                    <p className="text-xs text-slate-400">Список заказа</p>
                    <p className="text-sm font-semibold text-white mt-0.5">
                      {cartCount > 0 ? `Позиций: ${cartCount}` : 'Список пока пуст'}
                    </p>
                  </div>
                  <ArrowRight className="w-4 h-4 text-slate-400 shrink-0" aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="pt-5 border-t border-white/10 space-y-2 text-xs text-slate-300">
              <div className="flex items-center gap-2">
                <MapPin className="w-3.5 h-3.5 text-[#D51D3B] shrink-0" aria-hidden="true" />
                <span>{STORE_INFO.fullAddress}</span>
              </div>
              <div className="flex items-center gap-2 text-slate-400">
                <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{STORE_INFO.scheduleShort}</span>
              </div>
              <a
                href={STORE_INFO.phoneHref}
                className="inline-flex items-center gap-2 text-white font-semibold font-mono-num hover:text-[#FF4D6D] transition-colors pt-1"
              >
                <Phone className="w-3.5 h-3.5 text-[#D51D3B] shrink-0" aria-hidden="true" />
                <span>{STORE_INFO.phoneDisplay}</span>
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
