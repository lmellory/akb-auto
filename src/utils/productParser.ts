import type {
  BatteryTech,
  CapacityBucket,
  EnrichedProduct,
  OilViscosityGroup,
  ParsedBatterySpecs,
  ParsedOilSpecs,
  Polarity,
  RawProduct,
} from '../types/akb';

export function getCapacityBucket(ah: number | null): CapacityBucket | null {
  if (ah === null || !Number.isFinite(ah)) return null;
  if (ah <= 25) return 'moto';
  if (ah <= 56) return '45-55';
  if (ah <= 68) return '60-65';
  if (ah <= 85) return '70-80';
  if (ah <= 115) return '90-110';
  return '120+';
}

export function parseBatterySpecs(rawName: string): ParsedBatterySpecs {
  const text = rawName.trim();

  // Capacity: e.g. "100 AH", "60Ah", "74 Ач", "3 AH"
  const capMatch = text.match(/\b(\d{1,3}(?:[.,]\d)?)\s*(?:AH|Ah|ah|А\/?ч|А·ч)\b/i);
  const capacityAh = capMatch ? Number(capMatch[1].replace(',', '.')) : null;

  // Cold cranking amps: e.g. "830A", "830 A", "950A"
  const crankMatch = text.match(/\b(\d{2,4})\s*A\b(?!H|h|G|g)/);
  const crankingA = crankMatch ? Number(crankMatch[1]) : null;

  // Polarity: "-+" is European/reverse (обратная), "+-" is direct (прямая)
  let polarity: Polarity | null = null;
  if (/(?:^|\s|[^\+\-])-\+(?:\s|$|[A-Za-zА-Яа-я0-9])/.test(text)) {
    polarity = 'reverse';
  } else if (/(?:^|\s|[^\+\-])\+\-(?:\s|$|[A-Za-zА-Яа-я0-9])/.test(text)) {
    polarity = 'direct';
  }

  // Technology
  let technology: BatteryTech = 'STD';
  if (/\bAGM\b/i.test(text)) {
    technology = 'AGM';
  } else if (/\bEFB\b/i.test(text)) {
    technology = 'EFB';
  } else if (/\b(?:GEL|гель)\b/i.test(text)) {
    technology = 'GEL';
  }

  // Dimensions: e.g. 353x175x190
  const dimMatch = text.match(/\b(\d{3})\s*[xх×*]\s*(\d{3})\s*[xх×*]\s*(\d{3})\b/i);
  const dimensionsMm = dimMatch ? `${dimMatch[1]}×${dimMatch[2]}×${dimMatch[3]} мм` : null;

  // Terminal / housing notes
  let terminalNote: string | null = null;
  if (/тонк\w*\s*клем/i.test(text)) terminalNote = 'Тонкие клеммы (Asia)';
  else if (/толс\w*\s*клем/i.test(text)) terminalNote = 'Стандартные клеммы';
  else if (/\bAsia\b/i.test(text)) terminalNote = 'Корпус Asia';
  else if (/\bнизк/i.test(text)) terminalNote = 'Низкий корпус (175 мм)';

  return {
    capacityAh,
    crankingA,
    polarity,
    technology,
    dimensionsMm,
    terminalNote,
    capacityBucket: getCapacityBucket(capacityAh),
  };
}

export function parseOilSpecs(rawName: string): ParsedOilSpecs {
  const text = rawName.trim();

  // SAE viscosity like 5W-30, 0W20, 75W-90, 80W-90, 10W-40
  const saeMatch = text.match(/\b(\d{1,2}W)[-\s]?(\d{2})\b/i);
  let viscosity: string | null = saeMatch
    ? `${saeMatch[1].toUpperCase()}-${saeMatch[2]}`
    : null;

  if (!viscosity && /\b(ATF|CVT|DCT|DSG|LHM)(?:\d|\b)/i.test(text)) {
    const transMatch = text.match(/\b(ATF|CVT|DCT|DSG|LHM)(?:\d|\b)/i);
    viscosity = transMatch ? transMatch[1].toUpperCase() : null;
  }

  // Volume: e.g. "5L", "5л", "4 л", "1L", "0.5L", "20л" (handle Cyrillic л without ASCII \b)
  const volMatch = text.match(/(?:^|[\s(,])(\d{1,3}(?:[.,]\d{1,2})?)\s*(?:L|л|l)(?=$|[\s),.;/])/i);
  const volumeL = volMatch ? Number(volMatch[1].replace(',', '.')) : null;

  let oilGroup: OilViscosityGroup | null = null;
  if (viscosity) {
    if (/^0W-/i.test(viscosity)) oilGroup = '0W';
    else if (viscosity === '5W-30') oilGroup = '5W-30';
    else if (viscosity === '5W-40') oilGroup = '5W-40';
    else if (viscosity === '10W-40') oilGroup = '10W-40';
    else if (/^(75W|80W|85W|ATF|CVT|DCT|DSG|LHM)/i.test(viscosity)) oilGroup = 'trans';
    else oilGroup = 'other';
  }

  return {
    viscosity,
    volumeL,
    oilGroup,
  };
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function formatBrandDisplay(brand: string): string {
  const b = brand.trim();
  if (!b) return '';
  if (b.toUpperCase() === 'BOSCH') return 'Bosch';
  if (b.toUpperCase() === 'VARTA') return 'Varta';
  if (b.toUpperCase() === 'PERION') return 'Perion';
  if (b.toUpperCase() === 'LIQUI MOLY') return 'LIQUI MOLY';
  if (b.toUpperCase() === 'GIGAWATT') return 'GigaWatt';
  if (b.toUpperCase() === 'OPTIMA') return 'Optima';
  return b;
}

export function buildCleanBatteryTitle(
  rawName: string,
  brand: string,
  specs: ParsedBatterySpecs,
): string {
  let clean = rawName
    .replace(/^акб\s+/i, '')
    .replace(/\b\d{1,3}(?:[.,]\d)?\s*(?:AH|Ah|ah|А\/?ч)\b/gi, '')
    .replace(/\b\d{2,4}\s*A\b(?!H|h|G|g)/g, '')
    .replace(/\b\d{3}\s*[xх×*]\s*\d{3}\s*[xх×*]\s*\d{3}\s*(?:mm|мм)?\b/gi, '')
    .replace(/(?:^|\s)(?:-\+|\+-)(?=\s|$|[A-Za-zА-Яа-я])/g, ' ')
    .replace(/\b12V\b/gi, '')
    .replace(/тонк\w*\s*клем\w*/gi, '')
    .replace(/толс\w*\s*клем\w*/gi, '')
    .replace(/\bнизк\w*/gi, '')
    .replace(/\bгель\b/gi, '');

  const cleanBrand = formatBrandDisplay(brand);
  if (brand.trim()) {
    clean = clean.replace(new RegExp(`\\b${escapeRegExp(brand.trim())}\\b`, 'gi'), '');
  }

  clean = clean.replace(/\s+/g, ' ').replace(/^[\s\-–·,/]+|[\s\-–·,/]+$/g, '');

  const seriesPart = clean ? ` ${clean}` : '';
  const ahPart = specs.capacityAh !== null ? `${specs.capacityAh} А·ч` : '';

  if (cleanBrand && seriesPart) {
    return `${cleanBrand}${seriesPart}${ahPart ? ` · ${ahPart}` : ''}`;
  }
  if (cleanBrand && ahPart) {
    return `Аккумулятор ${cleanBrand} ${ahPart}`;
  }
  return clean || rawName;
}

export function buildCleanGenericTitle(rawName: string): string {
  const trimmed = rawName.trim().replace(/\s+/g, ' ');
  if (!trimmed) return rawName;
  // Capitalize first letter if lowercase Cyrillic (e.g. "масло АКПП..." -> "Масло АКПП...")
  if (/^[а-яё]/.test(trimmed)) {
    return trimmed.charAt(0).toUpperCase() + trimmed.slice(1);
  }
  return trimmed;
}

export function enrichProduct(
  raw: RawProduct,
  mediaMap: Record<string, string>,
): EnrichedProduct {
  const isBattery = raw.categories.includes('batteries');
  const isOil = raw.categories.includes('oils');

  const batterySpecs = isBattery ? parseBatterySpecs(raw.name) : null;
  const oilSpecs = isOil ? parseOilSpecs(raw.name) : null;

  let displayTitle = buildCleanGenericTitle(raw.name);
  const specChips: string[] = [];

  if (batterySpecs) {
    displayTitle = buildCleanBatteryTitle(raw.name, raw.brand, batterySpecs);
    if (batterySpecs.capacityAh !== null) {
      specChips.push(`${batterySpecs.capacityAh} А·ч`);
    }
    if (batterySpecs.crankingA !== null) {
      specChips.push(`${batterySpecs.crankingA} А`);
    }
    if (batterySpecs.polarity === 'reverse') {
      specChips.push('Обратная (-+)');
    } else if (batterySpecs.polarity === 'direct') {
      specChips.push('Прямая (+-)');
    }
    if (batterySpecs.technology !== 'STD') {
      specChips.push(batterySpecs.technology);
    }
  } else if (oilSpecs) {
    if (oilSpecs.viscosity) specChips.push(oilSpecs.viscosity);
    if (oilSpecs.volumeL !== null) specChips.push(`${oilSpecs.volumeL} л`);
  }

  return {
    ...raw,
    displayTitle,
    imageSrc: mediaMap[raw.id] ?? null,
    batterySpecs,
    oilSpecs,
    specChips,
  };
}
