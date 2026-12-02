import { useMemo, useState } from 'react';
import { ArrowRight, Car, Check, Search, Trash2 } from 'lucide-react';
import type { CarMake, GarageCar } from '../types/akb';
import { getModelYears, modelMatchesYear } from '../utils/catalogFilter';

interface VehiclePickerViewProps {
  cars: CarMake[];
  garage: GarageCar[];
  onSaveCar: (car: GarageCar) => void;
  onRemoveCar: (id: string) => void;
  onNavigate: (hashPath: string) => void;
}

const POPULAR_BRANDS = [
  'VOLKSWAGEN',
  'MERCEDES-BENZ',
  'BMW',
  'AUDI',
  'TOYOTA',
  'OPEL',
  'FORD',
  'RENAULT',
  'SKODA',
  'HYUNDAI',
  'NISSAN',
  'HONDA',
];

export function VehiclePickerView({
  cars,
  garage,
  onSaveCar,
  onRemoveCar,
  onNavigate,
}: VehiclePickerViewProps) {
  const [brandFilter, setBrandFilter] = useState('');
  const [selectedBrandName, setSelectedBrandName] = useState(
    garage[0]?.brand || 'VOLKSWAGEN',
  );
  const [selectedYear, setSelectedYear] = useState(garage[0]?.year || '');
  const [selectedModelPath, setSelectedModelPath] = useState(
    garage[0]?.modelPath || '',
  );
  const [savedNotice, setSavedNotice] = useState(false);

  const selectedMake = useMemo(
    () => cars.find((c) => c.name === selectedBrandName) ?? cars[0] ?? null,
    [cars, selectedBrandName],
  );

  const filteredMakes = useMemo(() => {
    const q = brandFilter.trim().toLowerCase();
    if (!q) return cars;
    return cars.filter((c) => c.name.toLowerCase().includes(q));
  }, [cars, brandFilter]);

  const availableYears = useMemo(
    () => (selectedMake ? getModelYears(selectedMake.models) : []),
    [selectedMake],
  );

  const filteredModels = useMemo(() => {
    if (!selectedMake) return [];
    return selectedMake.models.filter((m) => modelMatchesYear(m, selectedYear));
  }, [selectedMake, selectedYear]);

  const activeModel = useMemo(
    () => filteredModels.find((m) => m.path === selectedModelPath) ?? null,
    [filteredModels, selectedModelPath],
  );

  const handleSelectBrand = (name: string) => {
    setSelectedBrandName(name);
    setSelectedYear('');
    setSelectedModelPath('');
    setSavedNotice(false);
  };

  const handleSave = () => {
    if (!selectedMake || !activeModel) return;
    const car: GarageCar = {
      id: `${selectedMake.name}|${activeModel.path}|${selectedYear}`,
      brand: selectedMake.name,
      modelName: activeModel.name,
      modelPath: activeModel.path,
      year: selectedYear,
    };
    onSaveCar(car);
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2200);
  };

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 pt-6 sm:pt-8 space-y-8">
      <div className="border-b border-slate-200/80 pb-6">
        <p className="text-xs font-semibold uppercase tracking-wider text-[#D51D3B] mb-1">
          Подбор по автомобилю
        </p>
        <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#111318]">
          Моё авто и гараж
        </h1>
        <p className="text-sm text-slate-500 mt-1 max-w-2xl">
          Выберите марку, год выпуска и модель из базы ({cars.length} марок).
          Сохранённый автомобиль автоматически подставится в ваш список заказа
          для точной проверки совместимости у консультанта.
        </p>
      </div>

      {/* Saved Garage Strip */}
      {garage.length > 0 && (
        <section className="bg-white rounded-xl border border-slate-200/85 p-5 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Сохранённые автомобили ({garage.length}/4)
            </h2>
            <span className="text-xs text-slate-400">
              Первый автомобиль прикладывается к заявке
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {garage.map((car, idx) => (
              <div
                key={car.id}
                className={`p-3.5 rounded-lg border flex items-start justify-between gap-3 ${
                  idx === 0
                    ? 'bg-[#111318] text-white border-[#111318]'
                    : 'bg-[#F6F7F9] text-[#111318] border-slate-200'
                }`}
              >
                <div className="min-w-0">
                  <p className="text-xs font-semibold uppercase tracking-wide opacity-75">
                    {car.brand}
                  </p>
                  <p className="text-sm font-semibold truncate mt-0.5">
                    {car.modelName}
                  </p>
                  {car.year && (
                    <p className="text-xs font-mono-num opacity-70 mt-1">
                      {car.year} г.
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => onRemoveCar(car.id)}
                  aria-label={`Удалить ${car.brand} ${car.modelName} из гаража`}
                  className={`p-1.5 rounded-md transition-colors cursor-pointer ${
                    idx === 0
                      ? 'text-slate-400 hover:text-white hover:bg-white/10'
                      : 'text-slate-400 hover:text-[#D51D3B] hover:bg-white'
                  }`}
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Main 3-step Picker */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Step 1: Brand */}
        <div className="lg:col-span-5 bg-white rounded-xl border border-slate-200/85 p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-[#111318]">
              1. Выберите марку
            </h2>
            <span className="text-xs font-mono-num text-slate-400">
              {filteredMakes.length} марок
            </span>
          </div>

          {/* Popular quick buttons */}
          <div className="flex flex-wrap gap-1.5">
            {POPULAR_BRANDS.filter((b) => cars.some((c) => c.name === b)).map(
              (b) => (
                <button
                  key={b}
                  type="button"
                  onClick={() => handleSelectBrand(b)}
                  className={`h-8 px-2.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                    selectedMake?.name === b
                      ? 'bg-[#D51D3B] text-white'
                      : 'bg-[#F4F5F7] text-slate-700 hover:bg-slate-200/80'
                  }`}
                >
                  {b}
                </button>
              ),
            )}
          </div>

          <div className="relative flex items-center">
            <Search
              className="w-4 h-4 text-slate-400 absolute left-3 pointer-events-none"
              aria-hidden="true"
            />
            <label htmlFor="brand-filter-input" className="sr-only">
              Фильтр по марке автомобиля
            </label>
            <input
              id="brand-filter-input"
              type="search"
              value={brandFilter}
              onChange={(e) => setBrandFilter(e.target.value)}
              placeholder="Найти марку (например, Audi, Toyota...)"
              className="w-full h-10 pl-9 pr-3 rounded-lg bg-[#F6F7F9] border border-slate-200 text-sm text-[#111318] focus:bg-white focus:border-[#111318] focus:outline-none"
            />
          </div>

          <div className="max-h-64 overflow-y-auto divide-y divide-slate-100 border border-slate-200/80 rounded-lg">
            {filteredMakes.map((make) => (
              <button
                key={make.name}
                type="button"
                onClick={() => handleSelectBrand(make.name)}
                className={`w-full px-3.5 py-2.5 text-left text-sm flex items-center justify-between transition-colors cursor-pointer ${
                  selectedMake?.name === make.name
                    ? 'bg-[#111318] text-white font-semibold'
                    : 'bg-white text-slate-700 hover:bg-[#F6F7F9]'
                }`}
              >
                <span>{make.name}</span>
                <span
                  className={`text-xs font-mono-num ${
                    selectedMake?.name === make.name
                      ? 'text-slate-300'
                      : 'text-slate-400'
                  }`}
                >
                  {make.models.length}
                </span>
              </button>
            ))}
          </div>
        </div>

        {/* Step 2 & 3: Year + Model + Action */}
        <div className="lg:col-span-7 bg-white rounded-xl border border-slate-200/85 p-5 sm:p-6 space-y-5">
          <div className="flex items-center gap-2.5">
            <Car className="w-5 h-5 text-[#D51D3B]" aria-hidden="true" />
            <h2 className="text-base font-semibold text-[#111318]">
              2. Год и модель {selectedMake ? `— ${selectedMake.name}` : ''}
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="vehicle-year-select"
                className="block text-xs font-medium text-slate-500 mb-1.5"
              >
                Год выпуска
              </label>
              <select
                id="vehicle-year-select"
                value={selectedYear}
                onChange={(e) => {
                  setSelectedYear(e.target.value);
                  setSelectedModelPath('');
                }}
                className="w-full h-10 px-3 rounded-lg bg-[#F6F7F9] border border-slate-200 text-sm text-[#111318] font-mono-num focus:bg-white focus:border-[#111318] focus:outline-none cursor-pointer"
              >
                <option value="">Все годы ({availableYears.length})</option>
                {availableYears.map((y) => (
                  <option key={y} value={String(y)}>
                    {y}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="vehicle-model-select"
                className="block text-xs font-medium text-slate-500 mb-1.5"
              >
                Модель ({filteredModels.length})
              </label>
              <select
                id="vehicle-model-select"
                value={selectedModelPath}
                onChange={(e) => setSelectedModelPath(e.target.value)}
                className="w-full h-10 px-3 rounded-lg bg-[#F6F7F9] border border-slate-200 text-sm text-[#111318] focus:bg-white focus:border-[#111318] focus:outline-none cursor-pointer"
              >
                <option value="">Выберите модель…</option>
                {filteredModels.map((m) => (
                  <option key={m.path} value={m.path}>
                    {m.name} {m.years ? `(${m.years})` : ''}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              disabled={!activeModel}
              onClick={handleSave}
              className="inline-flex items-center gap-2 h-11 px-5 rounded-lg bg-[#D51D3B] hover:bg-[#B31630] disabled:bg-slate-200 disabled:text-slate-400 disabled:cursor-not-allowed text-white text-sm font-semibold transition-colors cursor-pointer"
            >
              {savedNotice ? (
                <>
                  <Check className="w-4 h-4" aria-hidden="true" />
                  <span>Сохранено в гараж</span>
                </>
              ) : (
                <span>Сохранить в «Мой гараж»</span>
              )}
            </button>
          </div>

          {/* Direct category shortcuts for the chosen car */}
          <div className="pt-5 border-t border-slate-100 space-y-3">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Подобрать расходники для автомобиля
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {[
                { label: 'Аккумуляторы 12V', path: '/catalog/batteries', desc: 'Подбор по ёмкости и полярности' },
                { label: 'Моторные масла', path: '/catalog/oils', desc: '5W-30, 5W-40, 10W-40, ATF' },
                { label: 'Антифриз и охлаждение', path: '/catalog/antifreeze', desc: 'Концентраты и готовые жидкости' },
                { label: 'Автохимия LIQUI MOLY', path: '/catalog/liquimoly', desc: 'Присадки, очистители, уход' },
              ].map((item) => (
                <button
                  key={item.path}
                  type="button"
                  onClick={() => onNavigate(item.path)}
                  className="p-3.5 rounded-lg bg-[#F6F7F9] hover:bg-[#111318] hover:text-white text-left transition-colors group flex items-center justify-between gap-2 cursor-pointer"
                >
                  <div>
                    <p className="text-sm font-semibold">{item.label}</p>
                    <p className="text-xs text-slate-500 group-hover:text-slate-300 mt-0.5">
                      {item.desc}
                    </p>
                  </div>
                  <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-white shrink-0" />
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
