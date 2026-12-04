import {
  AlertTriangle,
  ArrowRight,
  Car,
  CheckCircle2,
  Clock,
  LogOut,
  MapPin,
  Phone,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  ShoppingBag,
  User,
  Zap,
} from 'lucide-react';
import type { CarMake, GarageCar, OrderHistoryEntry } from '../types/akb';
import type { CloudSyncStatus } from '../utils/profileSync';
import { STORE_INFO } from '../constants/assets';
import { garageCarToTecdocSelection, tecdocPath } from '../utils/tecdoc';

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
  cloudSyncEnabled?: boolean;
  syncStatus?: CloudSyncStatus;
  syncError?: string | null;
  onRetrySync?: () => void;
  onAcceptCloudProfile?: () => void;
  authError: string | null;
  garage: GarageCar[];
  cars: CarMake[];
  orders?: OrderHistoryEntry[];
  cartCount: number;
  onRepeatOrder?: (order: OrderHistoryEntry) => void;
  onLogout: () => Promise<void>;
  onNavigate: (path: string) => void;
}

const ERROR_MESSAGES: Record<string, string> = {
  session_unavailable: 'Не удалось проверить вход. Проверьте соединение и обновите страницу. Локальные данные сохранены.',
  logout_failed: 'Не удалось завершить сессию. Вы ещё в аккаунте — проверьте соединение и повторите выход.',
  not_configured:
    'Вход через Google временно недоступен. Попробуйте позже.',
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
  cloudSyncEnabled = false,
  syncStatus = 'local',
  syncError = null,
  onRetrySync,
  onAcceptCloudProfile,
  authError,
  garage,
  cars,
  orders = [],
  cartCount,
  onRepeatOrder,
  onLogout,
  onNavigate,
}: AccountViewProps) {
  const activeCar = garage[0] ?? null;
  const errorText = authError
    ? ERROR_MESSAGES[authError] ?? 'Не удалось выполнить вход через Google. Попробуйте снова.'
    : null;

  const openCarParts = (car: GarageCar) => {
    onNavigate(tecdocPath(garageCarToTecdocSelection(car, cars)));
  };

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 pt-6 sm:pt-8 pb-10 space-y-8">
      {/* Light Page Header */}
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
              ? 'Ваш аккаунт Google подключён. Выберите машину из гаража для подбора запчастей или перейдите к заявке.'
              : 'Войдите через Google в один клик без пароля или подбирайте запчасти без регистрации.'}
          </p>
        </div>

        {user && (
          <button
            type="button"
            onClick={onLogout}
            className="inline-flex items-center justify-center gap-2 h-10 px-4 rounded-lg border border-slate-300 bg-white hover:border-[#D51D3B] hover:text-[#D51D3B] text-sm font-medium text-[#111318] transition-colors cursor-pointer self-start sm:self-end shrink-0"
          >
            <LogOut className="w-4 h-4" aria-hidden="true" />
            <span>Выйти</span>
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
          {/* Bright Light Logged-in Profile Card */}
          <div className="bg-white rounded-2xl border border-slate-200/85 overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
            <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-between gap-6">
              <div className="flex flex-col sm:flex-row sm:items-center gap-5">
                {user.picture ? (
                  <img
                    src={user.picture}
                    alt={user.name}
                    referrerPolicy="no-referrer"
                    className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl border border-slate-200 object-cover shrink-0 bg-[#F4F5F7]"
                  />
                ) : (
                  <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-[#F4F5F7] border border-slate-200 text-[#111318] flex items-center justify-center shrink-0">
                    <User className="w-8 h-8" aria-hidden="true" />
                  </div>
                )}

                <div className="min-w-0 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-emerald-50 border border-emerald-200/80 text-xs font-medium text-emerald-700">
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>Google аккаунт подключён</span>
                    </span>
                    <span
                      className={`inline-flex items-center px-2.5 py-1 rounded-md border text-xs font-medium ${
                        syncStatus === 'conflict' || syncStatus === 'error'
                          ? 'bg-amber-50 border-amber-200/80 text-amber-800'
                          : 'bg-[#F6F7F9] border-slate-200/80 text-slate-600'
                      }`}
                    >
                      {syncStatus === 'conflict'
                        ? 'Конфликт версий профиля'
                        : syncStatus === 'error'
                          ? 'Ошибка синхронизации'
                          : syncStatus === 'loading' || syncStatus === 'syncing'
                            ? 'Синхронизация с облаком…'
                            : cloudSyncEnabled
                              ? 'Облачная синхронизация активна'
                              : 'Локальное сохранение в браузере'}
                    </span>
                  </div>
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

              {(syncStatus === 'error' || syncStatus === 'conflict') && syncError && (
                <div
                  role="alert"
                  className="rounded-xl border border-amber-200 bg-amber-50/70 p-3.5 text-xs text-amber-900 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" aria-hidden="true" />
                    <span>{syncError}</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {onRetrySync && (
                      <button
                        type="button"
                        onClick={onRetrySync}
                        className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-white border border-amber-300 hover:border-amber-500 text-xs font-semibold text-amber-900 cursor-pointer"
                      >
                        <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Повторить</span>
                      </button>
                    )}
                    {syncStatus === 'conflict' && onAcceptCloudProfile && (
                      <button
                        type="button"
                        onClick={onAcceptCloudProfile}
                        className="inline-flex items-center h-8 px-3 rounded-lg bg-[#111318] hover:bg-[#D51D3B] text-xs font-semibold text-white cursor-pointer"
                      >
                        Загрузить с сервера
                      </button>
                    )}
                  </div>
                </div>
              )}

              <div className="pt-5 border-t border-slate-200/80 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() =>
                    activeCar ? openCarParts(activeCar) : onNavigate('/tecdoc?mode=garage')
                  }
                  className="inline-flex items-center gap-2 h-11 px-5 rounded-lg bg-[#D51D3B] hover:bg-[#B31630] text-white text-sm font-semibold transition-colors cursor-pointer"
                >
                  <Car className="w-4 h-4" aria-hidden="true" />
                  <span>
                    {activeCar
                      ? `Детали для ${activeCar.brand} ${activeCar.modelName}`
                      : 'Добавить авто в гараж'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('/catalog/batteries')}
                  className="inline-flex items-center gap-2 h-11 px-5 rounded-lg bg-[#F4F5F7] hover:bg-slate-200/80 text-[#111318] text-sm font-semibold transition-colors cursor-pointer"
                >
                  <span>Каталог магазина</span>
                  <ArrowRight className="w-4 h-4 text-slate-500" aria-hidden="true" />
                </button>
              </div>
            </div>

            {/* Clean Light Garage & Order Panel */}
            <div className="lg:col-span-5 bg-[#F6F7F9] border-t lg:border-t-0 lg:border-l border-slate-200/80 p-6 sm:p-8 flex flex-col justify-between gap-5">
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Мой гараж ({garage.length}/4)
                  </p>
                  <button
                    type="button"
                    onClick={() => onNavigate('/tecdoc?mode=garage')}
                    className="text-xs font-semibold text-[#D51D3B] hover:underline cursor-pointer"
                  >
                    Настроить
                  </button>
                </div>

                {garage.length > 0 ? (
                  <div className="space-y-2">
                    {garage.map((car) => (
                      <button
                        key={car.id}
                        type="button"
                        onClick={() => openCarParts(car)}
                        className="w-full text-left rounded-xl bg-white hover:border-[#D51D3B]/50 border border-slate-200/85 p-3.5 flex items-center justify-between gap-3 transition-colors cursor-pointer group"
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-[#111318] truncate group-hover:text-[#D51D3B] transition-colors">
                            {car.brand} {car.modelName}
                          </p>
                          <p className="text-xs text-slate-500 truncate mt-0.5">
                            {[car.year ? `${car.year} г.` : '', car.variantName]
                              .filter(Boolean)
                              .join(' · ') || 'Подобрать детали'}
                          </p>
                        </div>
                        <span className="text-xs font-semibold text-[#D51D3B] inline-flex items-center gap-1 shrink-0">
                          <span>Детали</span>
                          <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                        </span>
                      </button>
                    ))}
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => onNavigate('/tecdoc?mode=garage')}
                    className="w-full text-left rounded-xl bg-white hover:border-[#D51D3B]/50 border border-dashed border-slate-300 p-4 text-sm text-slate-600 transition-colors cursor-pointer"
                  >
                    Гараж пока пуст — нажмите, чтобы добавить свой автомобиль.
                  </button>
                )}
              </div>

              <div className="pt-4 border-t border-slate-200/80 flex items-center justify-between text-xs text-slate-500">
                <span>Список заказа: <strong className="font-mono-num text-[#111318]">{cartCount} поз.</strong></span>
                <button
                  type="button"
                  onClick={() => onNavigate('/cart')}
                  className="font-semibold text-[#111318] hover:text-[#D51D3B] transition-colors cursor-pointer"
                >
                  Открыть список →
                </button>
              </div>
            </div>
          </div>

          {/* 3 Light Action Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <button
              type="button"
              onClick={() =>
                activeCar ? openCarParts(activeCar) : onNavigate('/tecdoc')
              }
              className="group text-left bg-white rounded-xl border border-slate-200/85 hover:border-slate-300 hover:shadow-md transition-all p-6 space-y-3 cursor-pointer"
            >
              <div className="w-10 h-10 rounded-lg bg-[#F4F5F7] text-[#D51D3B] flex items-center justify-center">
                <Car className="w-5 h-5" aria-hidden="true" />
              </div>
              <div>
                <h3 className="text-base font-semibold text-[#111318] group-hover:text-[#D51D3B] transition-colors">
                  Подбор деталей TecDoc
                </h3>
                <p className="text-sm text-slate-600 mt-1 leading-relaxed">
                  {activeCar
                    ? `Быстрый поиск запчастей именно под ${activeCar.brand} ${activeCar.modelName}.`
                    : 'Выберите автомобиль и сразу смотрите подходящие узлы и артикулы.'}
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#111318]">
                <span>Найти детали</span>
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
                    ? 'Скопируйте готовый список для мессенджера или скачайте файл.'
                    : 'Добавляйте аккумуляторы, масла и запчасти для сверки у консультанта.'}
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#111318]">
                <span>Открыть список</span>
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
                    Магазин в Тирасполе
                  </h3>
                  <p className="text-sm text-slate-600 mt-1 leading-relaxed">
                    {STORE_INFO.fullAddress} · {STORE_INFO.scheduleShort}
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

          {/* Order History */}
          <section className="bg-white rounded-2xl border border-slate-200/85 p-6 sm:p-8 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-slate-200/80">
              <div>
                <h3 className="font-display text-2xl font-bold text-[#111318]">
                  История заявок
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Сохранённые черновики и заказы — можно повторить в список в один клик.
                </p>
              </div>
              <span className="text-xs font-mono-num font-semibold text-slate-500 bg-[#F6F7F9] border border-slate-200/80 px-2.5 py-1 rounded-md">
                {orders.length}
              </span>
            </div>

            {orders.length === 0 ? (
              <div className="rounded-xl bg-[#F6F7F9] border border-slate-200/80 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <p className="text-sm text-slate-600">
                  Пока нет сохранённых заявок. Подготовьте список деталей в корзине — он автоматически сохранится здесь.
                </p>
                <button
                  type="button"
                  onClick={() => onNavigate('/catalog')}
                  className="inline-flex items-center justify-center h-9 px-4 rounded-lg bg-white border border-slate-300 hover:border-[#D51D3B] text-xs font-semibold text-[#111318] shrink-0 cursor-pointer"
                >
                  В каталог
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                {orders.map((order) => (
                  <div
                    key={order.id}
                    className="rounded-xl border border-slate-200/85 bg-[#F6F7F9]/60 p-4 sm:p-5 space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="font-mono-num font-bold text-[#111318] bg-white border border-slate-200 px-2 py-0.5 rounded">
                          {order.id}
                        </span>
                        <span className="text-slate-500">
                          {new Date(order.createdAt).toLocaleString('ru-RU', {
                            day: '2-digit',
                            month: '2-digit',
                            year: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded border font-medium ${
                            order.status === 'received'
                              ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                              : 'bg-white border-slate-200 text-slate-500'
                          }`}
                        >
                          {order.status === 'received'
                            ? order.notificationDelivered
                              ? 'Получена · уведомление доставлено'
                              : 'Получена · ждёт подтверждения'
                            : 'Локальный черновик'}
                        </span>
                        <span className="px-2 py-0.5 rounded bg-white border border-slate-200 text-slate-600 font-medium">
                          {order.deliveryMethod === 'delivery' ? 'Доставка ПМР' : 'Самовывоз'}
                        </span>
                        {order.carLabel && (
                          <span className="text-slate-600 font-medium">· {order.carLabel}</span>
                        )}
                      </div>

                      {onRepeatOrder && (
                        <button
                          type="button"
                          onClick={() => onRepeatOrder(order)}
                          className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-white border border-slate-300 hover:border-[#D51D3B] hover:text-[#D51D3B] text-xs font-semibold text-[#111318] transition-colors cursor-pointer"
                        >
                          <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Повторить в список</span>
                        </button>
                      )}
                    </div>

                    <ul className="divide-y divide-slate-200/70 bg-white rounded-lg border border-slate-200/80 px-3">
                      {order.items.map((item) => (
                        <li
                          key={`${order.id}-${item.id}`}
                          className="py-2 flex items-center justify-between gap-3 text-xs"
                        >
                          <div className="min-w-0">
                            <span className="font-semibold text-[#111318]">{item.name}</span>
                            <span className="text-slate-400 font-mono-num ml-2">
                              {item.brand} · {item.article}
                            </span>
                          </div>
                          <span className="font-mono-num font-semibold text-[#111318] shrink-0">
                            ×{item.quantity}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            )}
          </section>
        </>
      ) : (
        /* Bright Light Logged-out Split Layout */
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
                  className="inline-flex items-center justify-center gap-3 h-11 px-5 rounded-lg bg-white hover:bg-[#F6F7F9] border border-slate-300 hover:border-slate-400 text-[#111318] text-sm font-semibold transition-colors whitespace-nowrap shadow-2xs"
                >
                  <GoogleMark />
                  <span>Войти через Google</span>
                </a>

                <button
                  type="button"
                  onClick={() => onNavigate('/catalog')}
                  className="inline-flex items-center justify-center gap-2 h-11 px-5 rounded-lg bg-[#D51D3B] hover:bg-[#B31630] text-sm font-semibold text-white transition-colors cursor-pointer whitespace-nowrap"
                >
                  <span>Открыть каталог</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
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

          {/* Right Light Card — Garage & Store Info */}
          <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200/85 p-6 sm:p-8 flex flex-col justify-between gap-6">
            <div className="space-y-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Сейчас в браузере
                </p>
                <h3 className="font-display text-2xl font-bold text-[#111318] mt-1">
                  Ваш гараж и список
                </h3>
              </div>

              <div className="space-y-2.5">
                {garage.length > 0 ? (
                  garage.map((car) => (
                    <button
                      key={car.id}
                      type="button"
                      onClick={() => openCarParts(car)}
                      className="w-full text-left rounded-xl bg-[#F6F7F9] hover:bg-white border border-slate-200/85 hover:border-[#D51D3B]/50 p-3.5 flex items-center justify-between gap-3 transition-colors cursor-pointer group"
                    >
                      <div className="min-w-0">
                        <p className="text-xs text-slate-500">Подобрать детали для</p>
                        <p className="text-sm font-semibold text-[#111318] truncate mt-0.5 group-hover:text-[#D51D3B] transition-colors">
                          {car.brand} {car.modelName} {car.year ? `(${car.year})` : ''}
                        </p>
                      </div>
                      <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-[#D51D3B] shrink-0" aria-hidden="true" />
                    </button>
                  ))
                ) : (
                  <button
                    type="button"
                    onClick={() => onNavigate('/tecdoc?mode=garage')}
                    className="w-full text-left rounded-xl bg-[#F6F7F9] hover:bg-white border border-slate-200/85 hover:border-slate-300 p-4 flex items-center justify-between gap-3 transition-colors cursor-pointer"
                  >
                    <div className="min-w-0">
                      <p className="text-xs text-slate-500">Моё авто</p>
                      <p className="text-sm font-semibold text-[#111318] truncate mt-0.5">
                        Выбрать автомобиль
                      </p>
                    </div>
                    <span className="text-xs font-mono-num font-semibold bg-white border border-slate-200 text-slate-600 px-2.5 py-1 rounded-md shrink-0">
                      0/4
                    </span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => onNavigate('/cart')}
                  className="w-full text-left rounded-xl bg-[#F6F7F9] hover:bg-white border border-slate-200/85 hover:border-slate-300 p-4 flex items-center justify-between gap-3 transition-colors cursor-pointer"
                >
                  <div>
                    <p className="text-xs text-slate-500">Список заказа</p>
                    <p className="text-sm font-semibold text-[#111318] mt-0.5">
                      {cartCount > 0 ? `Позиций: ${cartCount}` : 'Список пока пуст'}
                    </p>
                  </div>
                  <ArrowRight className="w-4 h-4 text-slate-400 shrink-0" aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="pt-5 border-t border-slate-200/80 space-y-2 text-xs text-slate-600">
              <div className="flex items-center gap-2">
                <MapPin className="w-3.5 h-3.5 text-[#D51D3B] shrink-0" aria-hidden="true" />
                <span>{STORE_INFO.fullAddress}</span>
              </div>
              <div className="flex items-center gap-2 text-slate-500">
                <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{STORE_INFO.scheduleShort}</span>
              </div>
              <a
                href={STORE_INFO.phoneHref}
                className="inline-flex items-center gap-2 text-[#111318] font-semibold font-mono-num hover:text-[#D51D3B] transition-colors pt-1"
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
