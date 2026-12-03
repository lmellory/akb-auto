import { Car, LogOut, ShoppingBag, User } from 'lucide-react';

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

export function AccountView({
  user,
  loading,
  configured,
  authError,
  garageCount,
  cartCount,
  onLogout,
  onNavigate,
}: AccountViewProps) {
  const errorText = authError
    ? ERROR_MESSAGES[authError] ?? 'Не удалось выполнить вход через Google. Попробуйте снова.'
    : null;

  return (
    <div className="max-w-[760px] mx-auto px-4 sm:px-6 pt-8 pb-16 space-y-6">
      <div>
        <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#111318]">
          Личный кабинет
        </h1>
        <p className="text-sm text-slate-500 mt-1">
          Вход через аккаунт Google, быстрый доступ к вашему гаражу и списку заказа.
        </p>
      </div>

      {errorText && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          {errorText}
        </div>
      )}

      {loading ? (
        <div className="bg-white rounded-2xl border border-slate-200/85 p-8 text-sm text-slate-500">
          Проверяем сессию…
        </div>
      ) : user ? (
        <div className="bg-white rounded-2xl border border-slate-200/85 p-6 sm:p-8 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-200/80">
            <div className="flex items-center gap-4">
              {user.picture ? (
                <img
                  src={user.picture}
                  alt={user.name}
                  referrerPolicy="no-referrer"
                  className="w-14 h-14 rounded-full border border-slate-200 object-cover shrink-0"
                />
              ) : (
                <div className="w-14 h-14 rounded-full bg-[#F4F5F7] border border-slate-200 flex items-center justify-center text-[#111318] shrink-0">
                  <User className="w-6 h-6" aria-hidden="true" />
                </div>
              )}
              <div className="min-w-0">
                <p className="text-lg font-semibold text-[#111318] truncate">{user.name}</p>
                {user.email && (
                  <p className="text-sm text-slate-500 truncate">{user.email}</p>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={onLogout}
              className="inline-flex items-center justify-center gap-2 h-10 px-4 rounded-lg border border-slate-300 bg-white hover:bg-[#F4F5F7] text-sm font-medium text-[#111318] transition-colors cursor-pointer shrink-0"
            >
              <LogOut className="w-4 h-4 text-slate-500" aria-hidden="true" />
              <span>Выйти</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <button
              type="button"
              onClick={() => onNavigate('/tecdoc')}
              className="text-left rounded-xl border border-slate-200/85 bg-[#F6F7F9] hover:border-slate-300 p-4 transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-2.5 text-sm font-semibold text-[#111318]">
                <Car className="w-4 h-4 text-[#D51D3B]" aria-hidden="true" />
                <span>Моё авто и гараж</span>
              </div>
              <p className="text-xs text-slate-500 mt-1">
                Сохранённых авто: {garageCount}
              </p>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('/cart')}
              className="text-left rounded-xl border border-slate-200/85 bg-[#F6F7F9] hover:border-slate-300 p-4 transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-2.5 text-sm font-semibold text-[#111318]">
                <ShoppingBag className="w-4 h-4 text-[#D51D3B]" aria-hidden="true" />
                <span>Список заказа</span>
              </div>
              <p className="text-xs text-slate-500 mt-1">
                Позиций в списке: {cartCount}
              </p>
            </button>
          </div>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200/85 p-6 sm:p-8 space-y-5">
          <div className="space-y-2">
            <h2 className="font-display text-2xl font-bold text-[#111318]">
              Войдите в профиль AKB
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed max-w-lg">
              Авторизация через Google позволяет заходить в один клик без пароля.
              Каталог и подбор запчастей по-прежнему доступны и без регистрации.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <a
              href="/api/auth/google?action=login"
              className="inline-flex items-center justify-center gap-3 h-11 px-5 rounded-lg border border-slate-300 bg-white hover:bg-[#F4F5F7] text-sm font-semibold text-[#111318] transition-colors shadow-2xs"
            >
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
              <span>Войти через Google</span>
            </a>

            <button
              type="button"
              onClick={() => onNavigate('/catalog')}
              className="inline-flex items-center justify-center h-11 px-5 rounded-lg bg-[#F4F5F7] hover:bg-slate-200/70 text-sm font-medium text-[#111318] transition-colors cursor-pointer"
            >
              Продолжить без входа
            </button>
          </div>

          {!configured && (
            <p className="text-xs text-slate-400">
              Примечание: серверная авторизация работает на Vercel при заданных{' '}
              <code>GOOGLE_CLIENT_ID</code> и <code>GOOGLE_CLIENT_SECRET</code>.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
