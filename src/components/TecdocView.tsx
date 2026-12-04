import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Car,
  ImageOff,
  Plus,
  RotateCcw,
  Search,
  ShoppingBag,
} from 'lucide-react';
import type { CarMake, GarageCar } from '../types/akb';
import {
  categoryTrail,
  childCategories,
  findQuickServiceCategories,
  formatGeneration,
  garageCarToTecdocSelection,
  partPhotos,
  rankSearchResults,
  readTecdocSelection,
  tecdocPartCartId,
  tecdocPath,
  type TecdocRow,
  type TecdocSelection,
} from '../utils/tecdoc';
import { STORE_INFO } from '../constants/assets';

const CONTROL =
  'min-w-0 w-full min-h-11 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#D51D3B] focus:outline-none focus:ring-2 focus:ring-[#D51D3B]/15 disabled:opacity-50';
const BUTTON =
  'inline-flex items-center justify-center gap-2 min-h-11 px-4 py-2 rounded-lg bg-[#111318] text-white text-sm font-semibold disabled:opacity-40 hover:bg-[#D51D3B] transition-colors';

const cache = new Map<string, { data: TecdocRow; expires: number }>();

function useTecdoc(op: string, params: Record<string, string | number>, enabled = true) {
  const searchParams = new URLSearchParams({
    op,
    ...Object.fromEntries(
      Object.entries(params)
        .filter(([, v]) => v !== '' && v != null)
        .map(([k, v]) => [k, String(v)]),
    ),
  });
  searchParams.sort();
  const query = searchParams.toString();

  const [result, setResult] = useState<{ key: string; data?: TecdocRow; error?: string }>({
    key: '',
  });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!enabled) return;
    const found = cache.get(query);
    if (found && found.expires > Date.now()) {
      setResult({ key: query, data: found.data });
      return;
    }

    const controller = new AbortController();
    setResult({ key: query });

    fetch(`/api/tecdoc?${query}`, { signal: controller.signal })
      .then(async (r) => {
        const json = await r.json().catch(() => ({}));
        if (!r.ok || !json.success) {
          throw Error(json.error || 'Не удалось загрузить каталог. Повторите запрос.');
        }
        if (!controller.signal.aborted) {
          if (cache.size >= 100) cache.delete(cache.keys().next().value!);
          cache.set(query, { data: json.data, expires: Date.now() + 600000 });
          setResult({ key: query, data: json.data });
        }
      })
      .catch((error) => {
        if (error.name !== 'AbortError') {
          setResult({ key: query, error: error.message });
        }
      });

    return () => controller.abort();
  }, [query, enabled, attempt]);

  return {
    data: enabled && result.key === query ? result.data : undefined,
    error: enabled && result.key === query ? result.error : '',
    loading: enabled && (result.key !== query || (!result.data && !result.error)),
    retry: () => {
      cache.delete(query);
      setAttempt((n) => n + 1);
    },
  };
}

function RequestState({ request }: { request: ReturnType<typeof useTecdoc> }) {
  if (request.loading) {
    return (
      <p role="status" className="py-6 text-sm text-slate-500 animate-pulse">
        Загружаем данные TecDoc…
      </p>
    );
  }
  if (request.error) {
    return (
      <div role="alert" className="p-4 my-4 rounded-lg bg-red-50 text-red-800 text-sm">
        <p>{request.error}</p>
        <button
          type="button"
          className="mt-3 underline inline-flex gap-2 items-center min-h-10"
          onClick={request.retry}
        >
          <RotateCcw size={16} />
          Повторить
        </button>
      </div>
    );
  }
  return null;
}

function Photo({ src, name }: { src?: string; name: string }) {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [src]);

  return (
    <div className="aspect-square bg-white flex items-center justify-center overflow-hidden rounded-xl p-5">
      {src && !failed ? (
        <img
          src={src}
          alt={name}
          loading="lazy"
          referrerPolicy="no-referrer"
          className="w-full h-full object-contain"
          onError={() => setFailed(true)}
        />
      ) : (
        <div className="text-slate-400 text-center text-xs space-y-2">
          <ImageOff className="mx-auto" size={32} />
          <p>Фото не предоставлено</p>
        </div>
      )}
    </div>
  );
}

function PartCard({
  part,
  onOpen,
  onBrand,
  onAddPart,
  cartQty = 0,
}: {
  part: TecdocRow;
  onOpen: (id: string) => void;
  onBrand: (brand: string) => void;
  onAddPart?: (part: TecdocRow) => void;
  cartQty?: number;
}) {
  const brand = part.SUP_BRAND || part.ART_SUP_BRAND;
  return (
    <article className="bg-white rounded-xl border border-slate-200 overflow-hidden flex flex-col">
      {part.ART_ID ? (
        <button
          className="text-left"
          type="button"
          aria-label={`Подробнее: ${brand} ${part.ART_ARTICLE_NR}`}
          onClick={() => onOpen(String(part.ART_ID))}
        >
          <Photo src={partPhotos(part)[0]} name={part.ART_PRODUCT_NAME || part.ART_ARTICLE_NR} />
        </button>
      ) : null}
      <div className="p-4 flex flex-col flex-1 gap-2">
        <p className="text-xs font-semibold text-[#D51D3B]">{brand}</p>
        <h3 className="font-semibold text-slate-900 break-words">
          {part.ART_PRODUCT_NAME || 'Запчасть'}
        </h3>
        <p className="text-sm text-slate-600 break-all">Арт. {part.ART_ARTICLE_NR}</p>
        {part.TERM_OF_USE && (
          <p className="text-xs bg-amber-50 text-amber-900 rounded p-2">{part.TERM_OF_USE}</p>
        )}
        <p className="text-xs text-slate-500 mt-auto pt-2">Цену и наличие уточняйте в магазине</p>
        <div className="flex flex-col gap-2 mt-2">
          {onAddPart && (
            <button
              type="button"
              onClick={() => onAddPart(part)}
              className="inline-flex items-center justify-center gap-2 min-h-10 px-4 py-2 rounded-lg bg-[#D51D3B] hover:bg-[#B31630] text-white text-sm font-semibold transition-colors cursor-pointer"
            >
              <ShoppingBag size={15} />
              <span>{cartQty > 0 ? `В списке (${cartQty}) · +1` : 'В список заказа'}</span>
            </button>
          )}
          <button
            type="button"
            className={`${BUTTON} w-full`}
            onClick={() => (part.ART_ID ? onOpen(String(part.ART_ID)) : onBrand(brand))}
          >
            {part.ART_ID ? 'Подробнее' : 'Показать позиции бренда'}
            <ArrowRight size={16} />
          </button>
        </div>
      </div>
    </article>
  );
}

function TecdocDetail({
  id,
  type,
  onBack,
  onNavigate,
  onOpen,
  onAddPart,
  cartQuantities = {},
}: {
  id: string;
  type: string;
  onBack: () => void;
  onNavigate: (path: string) => void;
  onOpen: (id: string) => void;
  onAddPart?: (part: TecdocRow) => void;
  cartQuantities?: Record<string, number>;
}) {
  const detail = useTecdoc('part', { id, type });
  const [tab, setTab] = useState('info');
  const [photo, setPhoto] = useState(0);
  const [copied, setCopied] = useState(false);
  const titleRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    setTab('info');
    setPhoto(0);
    setCopied(false);
    titleRef.current?.focus();
  }, [id]);

  const part = detail.data?.item;
  const analogs = useTecdoc(
    'analogs',
    { id, q: part?.ART_ARTICLE_NR || '', brand: part?.SUP_BRAND || '' },
    tab === 'analogs' && Boolean(part),
  );
  const fit = useTecdoc('applicability', { id, type }, tab === 'fit');

  useEffect(() => {
    if (part) titleRef.current?.focus();
  }, [part]);

  const photos = part ? partPhotos(part) : [];
  const detailCartQty = part ? cartQuantities[tecdocPartCartId(part)] || 0 : 0;
  const brand = part ? part.SUP_BRAND || part.ART_SUP_BRAND : '';

  return (
    <section className="space-y-6" aria-label="Карточка TecDoc">
      <button
        className="inline-flex gap-2 items-center min-h-11 text-sm font-medium"
        type="button"
        onClick={onBack}
      >
        <ArrowLeft size={18} />К результатам
      </button>
      <RequestState request={detail} />
      {detail.data && !part && (
        <p role="status" className="p-6 bg-white rounded-xl">
          Деталь не найдена. Вернитесь к результатам поиска.
        </p>
      )}
      {part && (
        <>
          <div className="grid md:grid-cols-2 gap-5 md:gap-8">
            <div>
              <Photo src={photos[photo]} name={part.ART_PRODUCT_NAME} />
              {photos.length > 1 && (
                <div className="flex gap-2 overflow-x-auto mt-3 pb-2">
                  {photos.map((src, i) => (
                    <button
                      key={src}
                      type="button"
                      onClick={() => setPhoto(i)}
                      aria-label={`Фото ${i + 1}`}
                      aria-pressed={i === photo}
                      className={`w-16 h-16 shrink-0 bg-white rounded-lg p-2 border-2 ${
                        i === photo ? 'border-[#D51D3B]' : 'border-slate-200'
                      }`}
                    >
                      <img src={src} alt="" className="object-contain w-full h-full" referrerPolicy="no-referrer" />
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="space-y-4">
              <p className="text-[#D51D3B] font-semibold">{brand}</p>
              <h1 tabIndex={-1} ref={titleRef} className="font-display text-3xl font-bold text-slate-950">
                {part.ART_PRODUCT_NAME}
              </h1>
              <p className="text-lg font-medium break-all">Артикул: {part.ART_ARTICLE_NR}</p>
              <button
                type="button"
                className="text-sm underline min-h-10"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(`${brand} ${part.ART_ARTICLE_NR}`);
                    setCopied(true);
                  } catch {
                    setCopied(false);
                  }
                }}
              >
                {copied ? 'Артикул скопирован' : 'Скопировать бренд и артикул'}
              </button>

              <div className="bg-white border border-slate-200 p-4 rounded-xl space-y-3">
                <p className="text-sm text-slate-600">
                  Данные каталога TecDoc. Цену, наличие и совместимость по VIN подтвердит консультант.
                </p>
                {onAddPart && (
                  <button
                    type="button"
                    onClick={() => onAddPart(part)}
                    className="inline-flex items-center justify-center gap-2 min-h-11 px-4 py-2 rounded-lg bg-[#D51D3B] hover:bg-[#B31630] text-white text-sm font-semibold w-full transition-colors cursor-pointer"
                  >
                    <Plus size={16} />
                    <span>
                      {detailCartQty > 0
                        ? `В списке заказа (${detailCartQty}) · Добавить ещё`
                        : 'Добавить в список заказа'}
                    </span>
                  </button>
                )}
                <button
                  type="button"
                  className={`${BUTTON} w-full`}
                  onClick={() => onNavigate(`/catalog?q=${encodeURIComponent(part.ART_ARTICLE_NR)}`)}
                >
                  Найти в ассортименте магазина
                </button>
                <a href={STORE_INFO.phoneHref} className="block text-center font-semibold text-sm py-2">
                  Уточнить: {STORE_INFO.phoneDisplay}
                </a>
              </div>

              {part.TERM_OF_USE && (
                <p className="text-sm p-3 bg-amber-50 text-amber-900 rounded-lg">
                  Условия применения: {part.TERM_OF_USE}
                </p>
              )}
              {part.ART_INFO && (
                <div className="text-sm text-slate-600">
                  {Array.isArray(part.ART_INFO)
                    ? part.ART_INFO.map((r: TecdocRow, i: number) => <p key={i}>{r.text}</p>)
                    : String(part.ART_INFO)}
                </div>
              )}
            </div>
          </div>

          <div
            role="tablist"
            aria-label="Информация о детали"
            className="flex gap-2 overflow-x-auto border-b border-slate-200 pb-3"
          >
            {[
              ['info', 'Характеристики'],
              ['fit', 'Применимость'],
              ['analogs', 'Аналоги'],
            ].map(([value, label]) => (
              <button
                key={value}
                type="button"
                role="tab"
                aria-selected={tab === value}
                onClick={() => setTab(value)}
                className={`shrink-0 rounded-lg px-4 min-h-11 text-sm font-semibold ${
                  tab === value ? 'bg-[#111318] text-white' : 'bg-white text-slate-700'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {tab === 'info' && (
            <div className="bg-white rounded-xl p-4 sm:p-6 space-y-5">
              <h2 className="font-semibold">Характеристики</h2>
              {part.ARTICLE_CRITERIA?.length ? (
                <dl>
                  {part.ARTICLE_CRITERIA.map((r: TecdocRow, i: number) => (
                    <div key={i} className="grid grid-cols-2 gap-4 border-b border-slate-100 py-3 text-sm">
                      <dt className="text-slate-500">{r.CRI_NAME}</dt>
                      <dd className="font-medium break-words">{r.CRI_DES || r.CRI_VALUE || '—'}</dd>
                    </div>
                  ))}
                </dl>
              ) : (
                <p className="text-sm text-slate-500">Дополнительные характеристики не предоставлены.</p>
              )}

              {part.OEM?.length > 0 && (
                <div>
                  <h2 className="font-semibold mb-3">Оригинальные номера (OEM)</h2>
                  <div className="flex gap-2 flex-wrap">
                    {part.OEM.filter((r: TecdocRow) => !r.ARL_TYPE || r.ARL_TYPE === 'OENumber')
                      .slice(0, 60)
                      .map((r: TecdocRow, i: number) => (
                        <span key={i} className="bg-slate-100 p-2 rounded text-xs break-all">
                          {r.ARL_BRAND || r.BRAND || r.SUP_BRAND} ·{' '}
                          {r.ARL_NUMBER || r.NUMBER || r.OEM_NUMBER || r.OEM_ARTICLE_NR}
                        </span>
                      ))}
                  </div>
                </div>
              )}

              {part.EAN_NUMBERS && <p className="text-sm break-all">EAN: {part.EAN_NUMBERS}</p>}
            </div>
          )}

          {tab === 'fit' && (
            <div className="bg-white p-4 sm:p-6 rounded-xl">
              <RequestState request={fit} />
              {fit.data && (
                <>
                  <h2 className="font-semibold mb-4">Применимость по данным TecDoc</h2>
                  {Object.entries(fit.data.list || {}).map(([make, models]) => (
                    <details key={make} className="border-b border-slate-200 py-3">
                      <summary className="cursor-pointer font-semibold min-h-8">
                        {make} ({Array.isArray(models) ? models.length : 0})
                      </summary>
                      <ul className="text-sm text-slate-600 space-y-2 pt-2">
                        {Array.isArray(models) &&
                          models.map((m: TecdocRow, i: number) => (
                            <li key={i}>{m.MODEL || m.NAME || m.SERIES}</li>
                          ))}
                      </ul>
                    </details>
                  ))}
                  {!Object.keys(fit.data.list || {}).length && (
                    <p className="text-sm text-slate-500">Список применимости не предоставлен.</p>
                  )}
                  <p className="text-xs text-slate-500 mt-4">
                    Уточняйте модификацию, дату производства и условия установки по VIN.
                  </p>
                </>
              )}
            </div>
          )}

          {tab === 'analogs' && (
            <>
              <RequestState request={analogs} />
              {analogs.data && (
                <>
                  <h2 className="font-semibold">Аналоги по данным TecDoc</h2>
                  <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {(analogs.data.list || []).map((p: TecdocRow, i: number) => (
                      <PartCard
                        key={`${p.ART_ID}-${i}`}
                        part={p}
                        onOpen={onOpen}
                        onBrand={() => {}}
                        onAddPart={onAddPart}
                        cartQty={cartQuantities[tecdocPartCartId(p)] || 0}
                      />
                    ))}
                  </div>
                  {!analogs.data.list?.length && (
                    <p className="text-sm text-slate-500">Аналоги не найдены.</p>
                  )}
                </>
              )}
            </>
          )}
        </>
      )}
    </section>
  );
}

export function TecdocView({
  onNavigate,
  cars = [],
  garage = [],
  onSaveCar,
  onAddTecdocPart,
  cartQuantities = {},
}: {
  onNavigate: (path: string) => void;
  cars?: CarMake[];
  garage?: GarageCar[];
  onSaveCar?: (car: GarageCar) => void;
  onAddTecdocPart?: (part: TecdocRow) => void;
  cartQuantities?: Record<string, number>;
}) {
  const [selection, setSelection] = useState(() => readTecdocSelection(window.location.hash));
  const [query, setQuery] = useState(selection.q);
  const lastSearch = useRef(selection.q);
  const [categoryFilter, setCategoryFilter] = useState('');
  const [browseAllNodes, setBrowseAllNodes] = useState(false);
  const autoAppliedGarageRef = useRef(false);

  useEffect(() => {
    const sync = () => {
      const next = readTecdocSelection(window.location.hash);
      setSelection(next);
      if (next.q !== lastSearch.current) {
        lastSearch.current = next.q;
        setQuery(next.q);
      }
    };
    window.addEventListener('hashchange', sync);
    return () => window.removeEventListener('hashchange', sync);
  }, []);

  const change = (patch: Partial<TecdocSelection>) => {
    const next = { ...selection, ...patch };
    setSelection(next);
    onNavigate(tecdocPath(next));
  };

  const selectGarageCar = (car: GarageCar) => {
    const mapped = garageCarToTecdocSelection(car, cars);
    setBrowseAllNodes(false);
    setCategoryFilter('');
    setSelection(mapped);
    onNavigate(tecdocPath(mapped));
  };

  useEffect(() => {
    if (autoAppliedGarageRef.current || !garage.length || !cars.length) return;
    if (selection.mfa_id || selection.ms_id || selection.gen_id || selection.q || selection.part) return;
    const mapped = garageCarToTecdocSelection(garage[0], cars);
    if (mapped.gen_id || mapped.mfa_id) {
      autoAppliedGarageRef.current = true;
      setBrowseAllNodes(false);
      setSelection(mapped);
      onNavigate(tecdocPath(mapped));
    }
  }, [garage, cars, selection.mfa_id, selection.ms_id, selection.gen_id, selection.q, selection.part, onNavigate]);

  const active = (!import.meta.env.PROD || import.meta.env.BASE_URL === '/') && !selection.part;

  useEffect(() => setCategoryFilter(''), [selection.gen_id]);

  const makes = useTecdoc('makes', { type: selection.type }, active);
  const models = useTecdoc(
    'models',
    { mfa_id: selection.mfa_id, year: selection.year, type: selection.type },
    active && Boolean(selection.mfa_id) && !selection.q,
  );
  const generations = useTecdoc(
    'generations',
    { ms_id: selection.ms_id, year: selection.year, type: selection.type },
    active && Boolean(selection.ms_id) && !selection.q,
  );
  const categories = useTecdoc(
    'categories',
    { gen_id: selection.gen_id, type: selection.type },
    active && Boolean(selection.gen_id) && !selection.q,
  );
  const parts = useTecdoc(
    'parts',
    { gen_id: selection.gen_id, str_id: selection.str_id, page: selection.page, type: selection.type },
    active &&
      Boolean(selection.gen_id) &&
      Boolean(selection.str_id) &&
      !selection.q &&
      Boolean(categories.data) &&
      !childCategories(categories.data?.list || [], selection.str_id).length,
  );
  const search = useTecdoc(
    'search',
    { q: selection.q, brand: selection.brand },
    active && Boolean(selection.q),
  );

  const selectedMake = makes.data?.list?.find((r: TecdocRow) => String(r.MFA_ID) === selection.mfa_id);
  const selectedModel = models.data?.list?.find((r: TecdocRow) => String(r.MS_ID) === selection.ms_id);
  const selectedGeneration = generations.data?.list?.find(
    (r: TecdocRow) => String(r.GEN_ID) === selection.gen_id,
  );
  const categoryList: TecdocRow[] = categories.data?.list || [];
  const quickLeaves = useMemo(() => findQuickServiceCategories(categoryList, 8), [categoryList]);

  useEffect(() => {
    if (!selection.gen_id || selection.str_id || selection.q || browseAllNodes) return;
    if (!quickLeaves.length) return;
    const firstLeafId = String(quickLeaves[0].STR_ID);
    const next = { ...selection, str_id: firstLeafId, page: 1 };
    setSelection(next);
    onNavigate(tecdocPath(next));
  }, [selection, quickLeaves, browseAllNodes, onNavigate]);

  const activeGarageCar = garage.find((car) => {
    const mapped = garageCarToTecdocSelection(car, cars);
    return (
      (mapped.gen_id && mapped.gen_id === selection.gen_id) ||
      (mapped.ms_id && mapped.ms_id === selection.ms_id && !selection.gen_id)
    );
  });

  const trail = categoryTrail(categoryList, selection.str_id);
  const visible = categoryFilter.trim()
    ? categoryList.filter((r) => r.NAME.toLowerCase().includes(categoryFilter.trim().toLowerCase()))
    : childCategories(categoryList, selection.str_id);
  const results = selection.q ? search : parts;
  const rows: TecdocRow[] = selection.q
    ? rankSearchResults(results.data?.list || [], selection.q, selection.brand)
    : results.data?.list || [];

  const openPart = (id: string) => change({ part: id });

  if (import.meta.env.PROD && import.meta.env.BASE_URL !== '/') {
    return (
      <div className="p-6 bg-white border rounded-xl space-y-4">
        <h1 className="text-2xl font-bold">Онлайн-каталог TecDoc</h1>
        <p className="text-sm text-slate-600">
          Подбор деталей и фотографии доступны в основной версии сайта.
        </p>
        <a className={BUTTON} href={`https://akb-auto.vercel.app/#${tecdocPath(selection)}`}>
          Открыть каталог TecDoc
          <ArrowRight size={18} />
        </a>
      </div>
    );
  }

  if (selection.part) {
    return (
      <TecdocDetail
        id={selection.part}
        type={selection.type}
        onNavigate={onNavigate}
        onBack={() => change({ part: '' })}
        onOpen={openPart}
        onAddPart={onAddTecdocPart}
        cartQuantities={cartQuantities}
      />
    );
  }

  return (
    <div className="space-y-6">
      <header>
        <p className="text-xs uppercase tracking-widest font-semibold text-[#D51D3B] mb-2">
          Каталог TecDoc
        </p>
        <h1 className="font-display text-3xl sm:text-4xl font-bold">Найдите нужную деталь</h1>
        <p className="text-sm text-slate-500 mt-2 max-w-2xl">
          Выберите машину из гаража или введите артикул — совместимые детали загрузятся автоматически.
          Цену и наличие подтвердит магазин.
        </p>
      </header>

      <form
        className="flex gap-2 bg-white p-3 rounded-xl border border-slate-200"
        onSubmit={(e) => {
          e.preventDefault();
          if (query.trim().length >= 2) {
            change({ q: query.trim(), brand: '', page: 1, str_id: '', part: '' });
          }
        }}
      >
        <label htmlFor="tecdoc-search" className="sr-only">
          Артикул для поиска в TecDoc
        </label>
        <input
          id="tecdoc-search"
          className={`${CONTROL} min-w-0`}
          value={query}
          maxLength={80}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Артикул, например W7030"
        />
        <button
          type="submit"
          aria-label="Найти в TecDoc"
          className={BUTTON}
          disabled={query.trim().length < 2}
        >
          <Search size={18} />
          <span className="hidden sm:inline">Найти</span>
        </button>
      </form>

      {selection.q ? (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-xl font-semibold break-all">
              Поиск: {selection.q}
              {selection.brand ? ` · ${selection.brand}` : ''}
            </h2>
            <button
              type="button"
              className="text-sm underline min-h-10"
              onClick={() => {
                setQuery('');
                change({ q: '', brand: '', page: 1 });
              }}
            >
              Вернуться к выбору автомобиля
            </button>
          </div>
          {selection.brand ? (
            <button
              type="button"
              className="underline text-sm min-h-10"
              onClick={() => change({ brand: '' })}
            >
              Все бренды для этого артикула
            </button>
          ) : (
            <p className="text-sm text-slate-500">
              Выберите бренд, чтобы открыть позиции, фотографии и аналоги.
            </p>
          )}
        </>
      ) : (
        <>
          <section className="bg-white border border-slate-200 rounded-xl p-4 sm:p-6 space-y-5" aria-label="Выбор автомобиля TecDoc">
            <div className="pb-4 border-b border-slate-200/80 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                  <Car className="w-3.5 h-3.5 text-[#D51D3B]" aria-hidden="true" />
                  <span>Выбрать авто из моего гаража</span>
                </p>
                <button
                  type="button"
                  onClick={() => onNavigate('/tecdoc?mode=garage')}
                  className="text-xs font-semibold text-[#D51D3B] hover:underline cursor-pointer"
                >
                  {garage.length ? 'Настроить гараж' : '+ Добавить авто в гараж'}
                </button>
              </div>
              {garage.length > 0 ? (
                <div className="flex flex-wrap gap-2">
                  {garage.map((car) => {
                    const isSelected = activeGarageCar?.id === car.id;
                    return (
                      <button
                        key={car.id}
                        type="button"
                        onClick={() => selectGarageCar(car)}
                        className={`text-left rounded-lg border px-3.5 py-2 transition-colors cursor-pointer ${
                          isSelected
                            ? 'border-[#D51D3B] bg-[#D51D3B]/6 text-[#111318]'
                            : 'border-slate-200 bg-[#F6F7F9] hover:border-slate-300 text-[#111318]'
                        }`}
                      >
                        <span className="block text-sm font-semibold">
                          {car.brand} {car.modelName}
                          {car.year ? ` (${car.year})` : ''}
                        </span>
                        {car.variantName && <span className="block text-xs text-slate-500">{car.variantName}</span>}
                      </button>
                    );
                  })}
                </div>
              ) : (
                <p className="text-xs text-slate-500">
                  В гараже пока нет сохранённых машин — добавьте авто во вкладке «Мой гараж», и детали будут подбираться автоматически.
                </p>
              )}
            </div>

            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <label className="text-xs font-semibold text-slate-600 space-y-2">
                <span>Тип транспорта</span>
                <select
                  className={CONTROL}
                  value={selection.type}
                  onChange={(e) => {
                    setBrowseAllNodes(false);
                    change({ type: e.target.value, mfa_id: '', ms_id: '', gen_id: '', str_id: '', page: 1 });
                  }}
                >
                  <option value="PC">Легковой автомобиль</option>
                  <option value="CV">Грузовой автомобиль</option>
                  <option value="Motorcycle">Мотоцикл</option>
                </select>
              </label>

              <label className="text-xs font-semibold text-slate-600 space-y-2">
                <span>Марка автомобиля</span>
                <select
                  className={CONTROL}
                  value={selection.mfa_id}
                  disabled={!makes.data}
                  onChange={(e) => {
                    setBrowseAllNodes(false);
                    change({ mfa_id: e.target.value, ms_id: '', gen_id: '', str_id: '', page: 1 });
                  }}
                >
                  <option value="">Выберите марку</option>
                  {makes.data?.list?.map((m: TecdocRow) => (
                    <option key={m.MFA_ID} value={m.MFA_ID}>
                      {m.MFA_BRAND}
                    </option>
                  ))}
                </select>
              </label>

              <label className="text-xs font-semibold text-slate-600 space-y-2">
                <span>Год выпуска</span>
                <select
                  className={CONTROL}
                  value={selection.year}
                  onChange={(e) => {
                    setBrowseAllNodes(false);
                    change({ year: e.target.value, ms_id: '', gen_id: '', str_id: '', page: 1 });
                  }}
                >
                  <option value="">Все годы</option>
                  {Array.from({ length: new Date().getFullYear() - 1899 }, (_, i) => new Date().getFullYear() - i).map(
                    (y) => (
                      <option key={y} value={y}>
                        {y}
                      </option>
                    ),
                  )}
                </select>
              </label>

              <label className="text-xs font-semibold text-slate-600 space-y-2">
                <span>Модель автомобиля</span>
                <select
                  className={CONTROL}
                  value={selection.ms_id}
                  disabled={!models.data}
                  onChange={(e) => {
                    setBrowseAllNodes(false);
                    change({ ms_id: e.target.value, gen_id: '', str_id: '', page: 1 });
                  }}
                >
                  <option value="">Выберите модель</option>
                  {models.data?.list?.map((m: TecdocRow) => (
                    <option key={m.MS_ID} value={m.MS_ID}>
                      {m.NAME} · {m.DATE_FROM?.slice(0, 4)}–{m.DATE_TO?.slice(0, 4) || 'н.в.'}
                    </option>
                  ))}
                </select>
              </label>

              <label className="text-xs font-semibold text-slate-600 space-y-2 sm:col-span-2">
                <span>Модификация и двигатель</span>
                <select
                  className={CONTROL}
                  value={selection.gen_id}
                  disabled={!generations.data}
                  onChange={(e) => {
                    setBrowseAllNodes(false);
                    change({ gen_id: e.target.value, str_id: '', page: 1 });
                  }}
                >
                  <option value="">Выберите двигатель</option>
                  {generations.data?.list?.map((m: TecdocRow) => (
                    <option key={m.GEN_ID} value={m.GEN_ID}>
                      {formatGeneration(m)}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <RequestState request={makes} />
            <RequestState request={models} />
            <RequestState request={generations} />

            {(selectedGeneration || activeGarageCar) && (
              <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-50 rounded-lg p-3">
                <p className="text-sm font-medium text-slate-800">
                  {selectedGeneration
                    ? `${selectedMake?.MFA_BRAND || activeGarageCar?.brand || ''} ${selectedModel?.NAME || activeGarageCar?.modelName || ''} · ${selection.year || activeGarageCar?.year || ''} · ${formatGeneration(selectedGeneration)}`
                    : `${activeGarageCar?.brand} ${activeGarageCar?.modelName} ${activeGarageCar?.year ? `· ${activeGarageCar.year} г.` : ''} ${activeGarageCar?.variantName ? `· ${activeGarageCar.variantName}` : ''}`}
                </p>
                {onSaveCar &&
                  selectedGeneration &&
                  selectedMake &&
                  selectedModel &&
                  !activeGarageCar &&
                  (() => {
                    const matchedMake =
                      cars.find((c) => c.path.match(/\/(?:car|make)\/(\d+)/)?.[1] === String(selectedMake.MFA_ID)) ||
                      cars.find((c) => c.name.toUpperCase() === String(selectedMake.MFA_BRAND).toUpperCase());
                    const matchedModel = matchedMake?.models.find(
                      (m) => m.path.match(/\/model\/(\d+)/)?.[1] === String(selectedModel.MS_ID),
                    );
                    if (!matchedMake || !matchedModel) return null;
                    return (
                      <button
                        type="button"
                        onClick={() =>
                          onSaveCar({
                            id: `${matchedMake.name}|${matchedModel.path}|${selection.year}|${selectedGeneration.GEN_ID}`,
                            brand: matchedMake.name,
                            modelName: matchedModel.name,
                            modelPath: matchedModel.path,
                            year: selection.year,
                            variantId: String(selectedGeneration.GEN_ID),
                            variantName: formatGeneration(selectedGeneration),
                          })
                        }
                        className="h-9 px-3 rounded-lg bg-white border border-slate-300 hover:border-[#D51D3B] hover:text-[#D51D3B] text-xs font-semibold text-[#111318] transition-colors cursor-pointer shrink-0"
                      >
                        + Сохранить в гараж
                      </button>
                    );
                  })()}
              </div>
            )}

            {generations.data && !generations.data.list?.length && (
              <p className="text-sm text-slate-500">
                Для выбранного года модификации не найдены. Проверьте год или модель.
              </p>
            )}
          </section>

          <RequestState request={categories} />

          {categories.data && (
            <section className="space-y-4" aria-label="Категории деталей TecDoc">
              {quickLeaves.length > 0 && (
                <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-2.5">
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Популярные детали под это авто
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {quickLeaves.map((leaf) => (
                      <button
                        key={leaf.STR_ID}
                        type="button"
                        onClick={() => {
                          setBrowseAllNodes(false);
                          setCategoryFilter('');
                          change({ str_id: String(leaf.STR_ID), page: 1 });
                        }}
                        className={`h-9 px-3.5 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                          String(leaf.STR_ID) === selection.str_id
                            ? 'bg-[#D51D3B] border-[#D51D3B] text-white'
                            : 'bg-[#F6F7F9] border-slate-200 text-[#111318] hover:border-slate-300'
                        }`}
                      >
                        {leaf.NAME}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2 text-sm">
                <button
                  type="button"
                  className="underline min-h-10"
                  onClick={() => {
                    setBrowseAllNodes(true);
                    setCategoryFilter('');
                    change({ str_id: '', page: 1 });
                  }}
                >
                  Все узлы
                </button>
                {trail.map((c) => (
                  <span key={c.STR_ID} className="inline-flex items-center gap-2">
                    <span>/</span>
                    <button
                      type="button"
                      className="underline min-h-10"
                      onClick={() => {
                        setBrowseAllNodes(true);
                        setCategoryFilter('');
                        change({ str_id: String(c.STR_ID), page: 1 });
                      }}
                    >
                      {c.NAME}
                    </button>
                  </span>
                ))}
              </div>

              <label className="block">
                <span className="sr-only">Найти категорию детали</span>
                <input
                  className={`${CONTROL} max-w-lg`}
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value)}
                  placeholder="Найти узел: фильтр, тормоза, подвеска"
                />
              </label>

              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2">
                {visible.map((c) => (
                  <button
                    type="button"
                    key={c.STR_ID}
                    className="bg-white border border-slate-200 rounded-lg p-3 text-sm text-left flex items-center justify-between gap-2 min-h-12 hover:border-[#D51D3B]"
                    onClick={() => {
                      setBrowseAllNodes(true);
                      setCategoryFilter('');
                      change({ str_id: String(c.STR_ID), page: 1 });
                    }}
                  >
                    <span>
                      {c.NAME}
                      {categoryFilter && (
                        <span className="block text-xs text-slate-400 mt-1">
                          {categoryTrail(categoryList, String(c.STR_ID))
                            .slice(0, -1)
                            .map((p) => p.NAME)
                            .join(' / ')}
                        </span>
                      )}
                    </span>
                    <ArrowRight size={16} className="shrink-0 text-slate-400" />
                  </button>
                ))}
              </div>
              {categoryFilter && !visible.length && (
                <p className="text-sm text-slate-500">Категории не найдены.</p>
              )}
            </section>
          )}
        </>
      )}

      {!selection.q && parts.data && (
        <p className="text-sm text-amber-900 bg-amber-50 rounded-lg p-3">
          Учитывайте условия применения у каждой позиции: дата производства, код двигателя и сторона установки могут отличаться.
        </p>
      )}
      {selection.q && selection.brand && (
        <p className="text-sm text-slate-500">
          Сначала точные совпадения, затем связанные позиции и замены из каталога. Проверяйте артикул и применимость.
        </p>
      )}

      <RequestState request={results} />

      {results.data && (
        <section aria-label="Результаты TecDoc" className="space-y-4">
          <h2 className="text-xl font-semibold">
            {selection.q ? 'Найденные позиции' : trail.at(-1)?.NAME || 'Детали'}{' '}
            <span className="text-slate-400 text-base">
              ({results.data.pagination?.total ?? results.data.total ?? rows.length})
            </span>
          </h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {rows.map((p, i) => (
              <PartCard
                key={`${p.ART_ID}-${p.SUP_BRAND}-${i}`}
                part={p}
                onOpen={openPart}
                onBrand={(brand) => change({ brand, page: 1 })}
                onAddPart={onAddTecdocPart}
                cartQty={cartQuantities[tecdocPartCartId(p)] || 0}
              />
            ))}
          </div>
          {!rows.length && (
            <div className="p-6 bg-white rounded-xl border text-sm text-slate-500">
              Детали не найдены. Попробуйте другой артикул, бренд или категорию.
            </div>
          )}
          {results.data.pagination && (
            <nav className="flex items-center justify-between gap-2 pt-4" aria-label="Страницы TecDoc">
              <button
                type="button"
                className={BUTTON}
                disabled={selection.page <= 1}
                onClick={() => change({ page: selection.page - 1 })}
              >
                <ArrowLeft size={16} />
                Назад
              </button>
              <span className="text-sm">
                {selection.page} / {results.data.pagination.lastPage}
              </span>
              <button
                type="button"
                className={BUTTON}
                disabled={selection.page >= results.data.pagination.lastPage}
                onClick={() => change({ page: selection.page + 1 })}
              >
                Далее
                <ArrowRight size={16} />
              </button>
            </nav>
          )}
        </section>
      )}
    </div>
  );
}
