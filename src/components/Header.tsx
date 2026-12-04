import React, { useState, useEffect, useRef } from 'react';
import {
  Search,
  ShoppingBag,
  X,
  Phone,
  MapPin,
  Clock,
  Home,
  LayoutGrid,
  Car,
  ChevronDown,
  ArrowRight,
  Check,
  Zap,
  User,
} from 'lucide-react';
import { STORE_INFO } from '../constants/assets';
import type { CarMake, GarageCar } from '../types/akb';
import { garageCarToTecdocSelection, tecdocPath } from '../utils/tecdoc';
import type { AuthUser } from './AccountView';

export type ActiveRoute =
  | 'home'
  | 'catalog'
  | 'product'
  | 'tecdoc'
  | 'cart'
  | 'delivery'
  | 'contacts'
  | 'article'
  | 'account'
  | 'notfound';

interface HeaderProps {
  activeRoute: ActiveRoute;
  activeCategory?: string;
  searchQuery: string;
  cartCount: number;
  garageCount: number;
  garage?: GarageCar[];
  cars?: CarMake[];
  authUser?: AuthUser | null;
  onNavigate: (hashPath: string) => void;
  onSearchSubmit: (query: string) => void;
  onOpenCartDrawer: () => void;
  onSelectActiveCar?: (car: GarageCar) => void;
}

export function Header({
  activeRoute,
  activeCategory = '',
  searchQuery,
  cartCount,
  garageCount,
  garage = [],
  cars = [],
  authUser = null,
  onNavigate,
  onSearchSubmit,
  onOpenCartDrawer,
  onSelectActiveCar,
}: HeaderProps) {
  const [inputValue, setInputValue] = useState(searchQuery);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [carMenuOpen, setCarMenuOpen] = useState(false);
  const carMenuRef = useRef<HTMLDivElement>(null);
  const activeCar = garage[0] ?? null;

  useEffect(() => {
    setInputValue(searchQuery);
  }, [searchQuery]);

  useEffect(() => {
    if (!carMenuOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (carMenuRef.current && !carMenuRef.current.contains(e.target as Node)) {
        setCarMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setCarMenuOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [carMenuOpen]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSearchSubmit(inputValue.trim());
    setMobileSearchOpen(false);
  };

  const handleClear = () => {
    setInputValue('');
    onSearchSubmit('');
  };

  return (
    <>
      <header className="sticky top-0 z-40 isolate bg-white/95 backdrop-blur-md border-b border-slate-200/80">
        {/* Ultra-slim utility info bar — desktop only so mobile stays compact (<15% height) */}
        <div className="hidden md:block bg-[#F6F7F9] text-slate-600 text-xs border-b border-slate-200/70">
          <div className="max-w-[1280px] mx-auto px-6 h-8 flex items-center justify-between gap-6">
            <div className="flex items-center gap-5 min-w-0">
              <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                <MapPin className="w-3.5 h-3.5 text-[#D51D3B] shrink-0" aria-hidden="true" />
                <span>{STORE_INFO.fullAddress}</span>
              </span>
              <span className="inline-flex items-center gap-1.5 text-slate-500 whitespace-nowrap">
                <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{STORE_INFO.scheduleShort}</span>
              </span>
            </div>
            <div className="flex items-center gap-4 shrink-0">
              <div ref={carMenuRef} className="relative">
                <button
                  type="button"
                  onClick={() => {
                    if (garage.length === 0) {
                      onNavigate('/tecdoc?mode=garage');
                      return;
                    }
                    setCarMenuOpen((v) => !v);
                  }}
                  aria-expanded={carMenuOpen}
                  aria-haspopup="menu"
                  className="inline-flex items-center gap-1.5 h-6 px-2.5 rounded-md bg-white border border-slate-200/90 hover:border-[#D51D3B] text-[11px] font-semibold text-[#111318] transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Car className="w-3.5 h-3.5 text-[#D51D3B] shrink-0" aria-hidden="true" />
                  <span className="max-w-[180px] truncate">
                    {activeCar
                      ? `${activeCar.brand} ${activeCar.modelName}${activeCar.year ? ` · ${activeCar.year}` : ''}`
                      : 'Выбрать авто'}
                  </span>
                  {garage.length > 0 && (
                    <ChevronDown className="w-3 h-3 text-slate-400 shrink-0" aria-hidden="true" />
                  )}
                </button>

                {carMenuOpen && garage.length > 0 && (
                  <div
                    role="menu"
                    aria-label="Выбор активного автомобиля"
                    className="absolute right-0 mt-1.5 w-72 rounded-xl bg-white border border-slate-200 shadow-xl p-2 z-50 space-y-1"
                  >
                    <p className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                      Мои авто в гараже
                    </p>
                    {garage.map((car, idx) => {
                      const isPrimary = idx === 0;
                      return (
                        <div
                          key={car.id}
                          className={`rounded-lg p-2 flex items-center justify-between gap-2 ${
                            isPrimary ? 'bg-[#D51D3B]/6 border border-[#D51D3B]/30' : 'hover:bg-[#F6F7F9]'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => {
                              onSelectActiveCar?.(car);
                              setCarMenuOpen(false);
                            }}
                            className="flex-1 min-w-0 text-left cursor-pointer"
                          >
                            <p className="text-xs font-semibold text-[#111318] truncate flex items-center gap-1.5">
                              {isPrimary && <Check className="w-3 h-3 text-[#D51D3B] shrink-0" />}
                              <span className="truncate">
                                {car.brand} {car.modelName}
                                {car.year ? ` (${car.year})` : ''}
                              </span>
                            </p>
                            {car.variantName && (
                              <p className="text-[11px] text-slate-500 truncate">{car.variantName}</p>
                            )}
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              onSelectActiveCar?.(car);
                              setCarMenuOpen(false);
                              onNavigate(tecdocPath(garageCarToTecdocSelection(car, cars)));
                            }}
                            className="h-7 px-2 rounded-md bg-white border border-slate-200 hover:border-[#D51D3B] text-[11px] font-semibold text-[#D51D3B] inline-flex items-center gap-1 shrink-0 cursor-pointer"
                          >
                            <span>Детали</span>
                            <ArrowRight className="w-3 h-3" aria-hidden="true" />
                          </button>
                        </div>
                      );
                    })}
                    <div className="pt-1 mt-1 border-t border-slate-100">
                      <button
                        type="button"
                        onClick={() => {
                          setCarMenuOpen(false);
                          onNavigate('/tecdoc?mode=garage');
                        }}
                        className="w-full text-left px-2.5 py-1.5 rounded-lg text-xs font-semibold text-slate-600 hover:text-[#D51D3B] hover:bg-[#F6F7F9] transition-colors cursor-pointer"
                      >
                        + Добавить / настроить гараж
                      </button>
                    </div>
                  </div>
                )}
              </div>

              <a
                href={STORE_INFO.phoneHref}
                className="inline-flex items-center gap-1.5 text-[#111318] font-semibold hover:text-[#D51D3B] transition-colors whitespace-nowrap font-mono-num"
              >
                <Phone className="w-3.5 h-3.5 text-[#D51D3B] shrink-0" aria-hidden="true" />
                {STORE_INFO.phoneDisplay}
              </a>
            </div>
          </div>
        </div>

        {/* Main navigation row */}
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-2 sm:gap-4 lg:gap-8">
          {/* Zone 1: Brand mark */}
          <a
            href="#/"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('/');
            }}
            className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#D51D3B] rounded-lg"
            aria-label="AKB — главная страница"
          >
            <span className="w-9 h-9 rounded-lg bg-[#D51D3B] text-white flex items-center justify-center shadow-xs group-hover:bg-[#B31630] transition-colors">
              <Zap className="w-5 h-5 fill-current" aria-hidden="true" />
            </span>
            <span className="font-display text-2xl font-bold tracking-tight text-[#111318] leading-none">
              AKB
            </span>
          </a>

          {/* Inline desktop search — properly vertically centered, cohesive graphite CTA */}
          <form
            onSubmit={handleSubmit}
            role="search"
            className="hidden md:flex flex-1 min-w-[190px] max-w-md lg:max-w-lg items-center relative"
          >
            <Search
              className="w-4 h-4 text-slate-400 absolute left-3.5 pointer-events-none"
              aria-hidden="true"
            />
            <label htmlFor="desktop-catalog-search" className="sr-only">
              Поиск по артикулу, названию или бренду
            </label>
            <input
              id="desktop-catalog-search"
              type="search"
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              placeholder="Артикул или бренд"
              className="w-full h-10 pl-10 pr-24 rounded-lg bg-[#F4F5F7] border border-slate-200/90 text-sm text-[#111318] placeholder:text-slate-400 focus:bg-white focus:border-[#111318] focus:outline-none transition-colors leading-normal"
            />
            {inputValue && (
              <button
                type="button"
                onClick={handleClear}
                aria-label="Очистить поиск"
                className="absolute right-[72px] p-1.5 text-slate-400 hover:text-slate-700 transition-colors cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
            <button
              type="submit"
              className="absolute right-1 top-1 bottom-1 px-3.5 rounded-md bg-[#111318] hover:bg-[#D51D3B] text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Найти
            </button>
          </form>

          {/* Zone 2: Clean single-line text nav links */}
          <nav
            aria-label="Основная навигация"
            className="hidden lg:flex items-center gap-4 xl:gap-5 text-sm font-medium"
          >
            {(() => {
              const isGarageMode =
                activeRoute === 'tecdoc' &&
                new URLSearchParams(window.location.hash.split('?')[1] || '').get('mode') === 'garage';
              return [
                { label: 'Каталог', path: '/catalog', active: activeRoute === 'catalog' && activeCategory !== 'batteries' },
                { label: 'Аккумуляторы', path: '/catalog/batteries', active: activeRoute === 'catalog' && activeCategory === 'batteries' },
                { label: 'Подбор по авто', path: '/tecdoc', active: activeRoute === 'tecdoc' && !isGarageMode },
                {
                  label: garageCount > 0 ? `Гараж (${garageCount})` : 'Гараж',
                  path: '/tecdoc?mode=garage',
                  active: isGarageMode,
                },
                { label: 'Доставка', path: '/delivery', active: activeRoute === 'delivery' },
                { label: 'Контакты', path: '/contacts', active: activeRoute === 'contacts' },
              ];
            })().map((item) => (
              <a
                key={item.path}
                href={`#${item.path}`}
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate(item.path);
                }}
                className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                  item.active
                    ? 'text-[#111318] border-[#D51D3B]'
                    : 'text-slate-600 border-transparent hover:text-[#111318] hover:border-slate-300'
                }`}
              >
                {item.label}
              </a>
            ))}
          </nav>

          {/* Zone 3: Mobile search trigger + Primary Cart/List CTA */}
          <div className="flex items-center gap-1 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setMobileSearchOpen((v) => !v)}
              aria-label="Открыть поиск по каталогу"
              aria-expanded={mobileSearchOpen}
              className="md:hidden w-10 h-10 rounded-lg border border-slate-200 flex items-center justify-center text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              {mobileSearchOpen ? <X className="w-4 h-4" /> : <Search className="w-4 h-4" />}
            </button>

            <a
              href={STORE_INFO.phoneHref}
              aria-label={`Позвонить ${STORE_INFO.phoneDisplay}`}
              className="md:hidden w-10 h-10 rounded-lg border border-slate-200 flex items-center justify-center text-slate-700 hover:bg-slate-50"
            >
              <Phone className="w-4 h-4" />
            </a>

            <button
              type="button"
              onClick={() => onNavigate('/account')}
              aria-label={authUser ? `Профиль: ${authUser.name}` : 'Войти в личный кабинет'}
              className={`inline-flex items-center justify-center gap-2 h-10 px-2.5 sm:px-3 rounded-lg border text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeRoute === 'account'
                  ? 'border-[#D51D3B] bg-[#D51D3B]/5 text-[#111318]'
                  : 'border-slate-200 bg-white hover:bg-[#F4F5F7] text-[#111318]'
              }`}
            >
              {authUser?.picture ? (
                <img
                  src={authUser.picture}
                  alt={authUser.name}
                  referrerPolicy="no-referrer"
                  className="w-5 h-5 rounded-full object-cover shrink-0"
                />
              ) : (
                <User className="w-4 h-4 text-slate-600 shrink-0" aria-hidden="true" />
              )}
              <span className="hidden xl:inline max-w-[110px] truncate">
                {authUser ? authUser.name.split(' ')[0] : 'Войти'}
              </span>
            </button>

            <button
              type="button"
              onClick={onOpenCartDrawer}
              aria-label={`Список заказа, позиций: ${cartCount}`}
              className="inline-flex items-center gap-2 h-10 px-2.5 sm:px-4 rounded-lg bg-[#111318] hover:bg-[#D51D3B] text-white text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ShoppingBag className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">Список</span>
              <span
                data-testid="header-cart-count"
                className={`min-w-5 h-5 px-1.5 rounded text-xs font-semibold font-mono-num inline-flex items-center justify-center ${
                  cartCount > 0 ? 'bg-[#D51D3B] text-white' : 'bg-white/15 text-slate-200'
                }`}
              >
                {cartCount}
              </span>
            </button>
          </div>
        </div>

        {/* Collapsible mobile search row */}
        {mobileSearchOpen && (
          <div className="md:hidden px-4 pb-3 pt-1 border-t border-slate-100 bg-white">
            <form onSubmit={handleSubmit} role="search" className="relative flex items-center">
              <Search
                className="w-4 h-4 text-slate-400 absolute left-3.5 pointer-events-none"
                aria-hidden="true"
              />
              <label htmlFor="mobile-catalog-search" className="sr-only">
                Поиск по артикулу или названию
              </label>
              <input
                id="mobile-catalog-search"
                type="search"
                autoFocus
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                placeholder="Артикул, название или бренд"
                className="w-full h-11 pl-10 pr-20 rounded-lg bg-[#F4F5F7] border border-slate-200 text-sm text-[#111318] placeholder:text-slate-400 focus:bg-white focus:border-[#111318] focus:outline-none"
              />
              <button
                type="submit"
                className="absolute right-1.5 top-1.5 bottom-1.5 px-3.5 rounded-md bg-[#111318] text-white text-xs font-semibold cursor-pointer"
              >
                Найти
              </button>
            </form>
          </div>
        )}

        {activeCar && (
          <div className="md:hidden px-4 h-8 bg-[#F6F7F9] border-t border-slate-200/70 flex items-center justify-between gap-2 text-xs">
            <button
              type="button"
              onClick={() => onNavigate('/tecdoc?mode=garage')}
              className="inline-flex items-center gap-1.5 min-w-0 font-semibold text-[#111318] cursor-pointer"
            >
              <Car className="w-3.5 h-3.5 text-[#D51D3B] shrink-0" aria-hidden="true" />
              <span className="truncate">
                {activeCar.brand} {activeCar.modelName}
                {activeCar.year ? ` · ${activeCar.year}` : ''}
              </span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate(tecdocPath(garageCarToTecdocSelection(activeCar, cars)))}
              className="font-semibold text-[#D51D3B] shrink-0 cursor-pointer"
            >
              Детали →
            </button>
          </div>
        )}
      </header>

      {/* Mobile bottom tabbar — compact 56px height so total sticky chrome stays under 15% */}
      <nav
        aria-label="Мобильное меню"
        className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200 h-14 px-2 grid grid-cols-4"
      >
        {[
          { label: 'Главная', path: '/', icon: Home, active: activeRoute === 'home' },
          { label: 'Каталог', path: '/catalog', icon: LayoutGrid, active: activeRoute === 'catalog' || activeRoute === 'product' },
          { label: 'Подбор авто', path: '/tecdoc', icon: Car, active: activeRoute === 'tecdoc' },
          { label: 'Список', path: '/cart', icon: ShoppingBag, active: activeRoute === 'cart', badge: cartCount },
        ].map((tab) => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.path}
              type="button"
              onClick={() => onNavigate(tab.path)}
              className={`relative flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors cursor-pointer ${
                tab.active ? 'text-[#D51D3B]' : 'text-slate-500'
              }`}
            >
              <span className="relative">
                <Icon className="w-5 h-5" aria-hidden="true" />
                {typeof tab.badge === 'number' && tab.badge > 0 && (
                  <span className="absolute -top-1.5 -right-2.5 min-w-4 h-4 px-1 rounded-full bg-[#D51D3B] text-white text-[10px] font-mono-num font-bold flex items-center justify-center">
                    {tab.badge}
                  </span>
                )}
              </span>
              <span>{tab.label}</span>
            </button>
          );
        })}
      </nav>
    </>
  );
}
