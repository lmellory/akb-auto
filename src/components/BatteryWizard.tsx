import { useState } from 'react';
import { BatteryCharging, Check, RotateCcw, Sparkles } from 'lucide-react';
import type { BatteryTech, CapacityBucket, CatalogFilters, Polarity } from '../types/akb';

interface BatteryWizardProps {
  filters: CatalogFilters;
  onApply: (patch: Partial<CatalogFilters>) => void;
}

const ENGINE_PRESETS: { value: CapacityBucket | ''; label: string; hint: string }[] = [
  { value: '45-55', label: 'До 1.6 л', hint: 'Бензин, малолитражки' },
  { value: '60-65', label: '1.6 – 2.4 л', hint: 'Седан / кроссовер' },
  { value: '70-80', label: '2.0 – 3.5 л', hint: 'Дизель / внедорожник' },
  { value: '90-110', label: 'Крупный дизель', hint: 'Микроавтобусы, SUV' },
  { value: '120+', label: 'Грузовые авто', hint: '120+ А·ч' },
  { value: 'moto', label: 'Мото / скутер', hint: 'Мототехника' },
];

const START_STOP_OPTIONS: { value: BatteryTech | ''; label: string }[] = [
  { value: '', label: 'Нет (обычный запуск)' },
  { value: 'AGM', label: 'Есть Start-Stop (AGM / EFB)' },
];

const POLARITY_STEPS: { value: Polarity | ''; label: string }[] = [
  { value: 'reverse', label: 'Плюс справа (-+)' },
  { value: 'direct', label: 'Плюс слева (+-)' },
  { value: '', label: 'Не знаю / все' },
];

export function BatteryWizard({ filters, onApply }: BatteryWizardProps) {
  const [open, setOpen] = useState(false);
  const [capacityBucket, setCapacityBucket] = useState<CapacityBucket | ''>(
    filters.capacityBucket || '',
  );
  const [technology, setTechnology] = useState<BatteryTech | ''>(filters.technology || '');
  const [polarity, setPolarity] = useState<Polarity | ''>(filters.polarity || '');

  const handleApply = () => {
    setOpen(false);
    onApply({
      capacityBucket,
      technology,
      polarity,
      page: 1,
    });
  };

  const handleReset = () => {
    setCapacityBucket('');
    setTechnology('');
    setPolarity('');
    onApply({
      capacityBucket: '',
      technology: '',
      polarity: '',
      page: 1,
    });
  };

  return (
    <div className="bg-white rounded-xl border border-slate-200/85 overflow-hidden">
      <div className="px-4 sm:px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 bg-[#F6F7F9]/70 border-b border-slate-200/70">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-[#D51D3B]/10 text-[#D51D3B] flex items-center justify-center shrink-0">
            <Sparkles className="w-4 h-4" aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-[#111318]">
              Подбор АКБ
            </h2>
            <p className="hidden sm:block text-xs text-slate-500">
              Не знаете точную модель? Выберите двигатель, Start-Stop и расположение плюса.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          aria-controls="battery-wizard-panel"
          className="h-8 px-3 rounded-lg bg-white border border-slate-200 hover:border-slate-300 text-xs font-semibold text-[#111318] transition-colors cursor-pointer"
        >
          {open ? 'Свернуть' : 'Подобрать за 3 клика'}
        </button>
      </div>

      {open && (
        <div id="battery-wizard-panel" className="p-4 sm:p-5 space-y-5">
          {/* Step 1: Engine / vehicle */}
          <div className="space-y-2">
            <p className="text-xs font-semibold text-slate-600">
              1. Какой у вас автомобиль / объём двигателя?
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
              {ENGINE_PRESETS.map((opt) => {
                const active = capacityBucket === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setCapacityBucket(active ? '' : opt.value)}
                    aria-pressed={active}
                    className={`text-left rounded-lg border px-3 py-2 transition-colors cursor-pointer ${
                      active
                        ? 'border-[#D51D3B] bg-[#D51D3B]/6 text-[#111318]'
                        : 'border-slate-200 bg-[#F6F7F9] hover:border-slate-300 text-[#111318]'
                    }`}
                  >
                    <span className="block text-xs font-semibold">{opt.label}</span>
                    <span className="block text-[11px] text-slate-500 mt-0.5 leading-tight">
                      {opt.hint}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Step 2: Start-Stop */}
            <div className="space-y-2">
              <p className="text-xs font-semibold text-slate-600">
                2. Есть ли система Start-Stop?
              </p>
              <div className="flex flex-wrap gap-2">
                {START_STOP_OPTIONS.map((opt) => {
                  const active = technology === opt.value;
                  return (
                    <button
                      key={opt.label}
                      type="button"
                      onClick={() => setTechnology(opt.value)}
                      aria-pressed={active}
                      className={`h-9 px-3.5 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#111318] border-[#111318] text-white'
                          : 'bg-[#F6F7F9] border-slate-200 text-[#111318] hover:border-slate-300'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Step 3: Polarity */}
            <div className="space-y-2">
              <p className="text-xs font-semibold text-slate-600">
                3. Где «+» клемма (если смотреть на клеммы спереди)?
              </p>
              <div className="flex flex-wrap gap-2">
                {POLARITY_STEPS.map((opt) => {
                  const active = polarity === opt.value;
                  return (
                    <button
                      key={opt.label}
                      type="button"
                      onClick={() => setPolarity(opt.value)}
                      aria-pressed={active}
                      className={`h-9 px-3.5 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#111318] border-[#111318] text-white'
                          : 'bg-[#F6F7F9] border-slate-200 text-[#111318] hover:border-slate-300'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={handleApply}
              className="inline-flex items-center gap-2 h-10 px-5 rounded-lg bg-[#D51D3B] hover:bg-[#B31630] text-white text-sm font-semibold transition-colors cursor-pointer"
            >
              <BatteryCharging className="w-4 h-4" aria-hidden="true" />
              <span>Показать подходящие АКБ</span>
              {(capacityBucket || technology || polarity) && (
                <Check className="w-4 h-4" aria-hidden="true" />
              )}
            </button>

            {(capacityBucket || technology || polarity) && (
              <button
                type="button"
                onClick={handleReset}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-[#D51D3B] transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Сбросить выбор</span>
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
