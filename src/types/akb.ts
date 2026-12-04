export interface Category {
  id: string;
  name: string;
  path: string;
}

export interface RawProduct {
  id: string;
  article: string;
  brand: string;
  name: string;
  quantity: string;
  available: boolean;
  categories: string[];
  sourcePath?: string;
  price: number | null;
}

export type Polarity = 'reverse' | 'direct';
export type BatteryTech = 'AGM' | 'EFB' | 'GEL' | 'STD';
export type CapacityBucket = 'moto' | '45-55' | '60-65' | '70-80' | '90-110' | '120+';
export type OilViscosityGroup = '0W' | '5W-30' | '5W-40' | '10W-40' | 'trans' | 'other';

export interface ParsedBatterySpecs {
  capacityAh: number | null;
  crankingA: number | null;
  polarity: Polarity | null;
  technology: BatteryTech;
  dimensionsMm: string | null;
  terminalNote: string | null;
  capacityBucket: CapacityBucket | null;
}

export interface ParsedOilSpecs {
  viscosity: string | null;
  volumeL: number | null;
  oilGroup: OilViscosityGroup | null;
}

export interface EnrichedProduct extends RawProduct {
  displayTitle: string;
  imageSrc: string | null;
  batterySpecs: ParsedBatterySpecs | null;
  oilSpecs: ParsedOilSpecs | null;
  specChips: string[];
}

export interface CarModel {
  name: string;
  path: string;
  years: string;
  availableYears?: number[];
}

export interface CarMake {
  name: string;
  path: string;
  models: CarModel[];
}

export interface VehicleVariant {id:string;name:string;years:string;motor:string;path:string;}

export interface GarageCar {
  id: string;
  brand: string;
  modelName: string;
  modelPath: string;
  year: string;
  variantId?: string;
  variantName?: string;
}

export interface CartCustomProduct {
  id: string;
  article: string;
  brand: string;
  name: string;
  imageSrc?: string | null;
  tecdocId?: string;
}

export interface CartItem {
  id: string;
  quantity: number;
  custom?: CartCustomProduct;
}

export interface OrderHistoryItemSummary {
  id: string;
  brand: string;
  article: string;
  name: string;
  quantity: number;
  imageSrc?: string | null;
  tecdocId?: string;
}

export interface OrderHistoryEntry {
  id: string;
  createdAt: number;
  status?: 'draft' | 'received';
  notificationDelivered?: boolean;
  carLabel?: string;
  deliveryMethod: 'pickup' | 'delivery';
  customerName?: string;
  customerPhone?: string;
  comment?: string;
  items: OrderHistoryItemSummary[];
}

export interface PageArticle {
  title: string;
  paragraphs: string[];
  images: string[];
  sourcePath: string;
}

export interface CatalogDataset {
  date: string;
  categories: Category[];
  products: RawProduct[];
  pages: Record<string, PageArticle>;
  cars: CarMake[];
  media: Record<string, string>;
}

export interface CatalogFilters {
  category?: string;
  q?: string;
  brand?: string;
  sort?: 'default' | 'brand' | 'article' | 'capacity_asc' | 'capacity_desc';
  capacityBucket?: CapacityBucket | '';
  polarity?: Polarity | '';
  technology?: BatteryTech | '';
  oilGroup?: OilViscosityGroup | '';
  oilVolume?: string;
  page?: number;
  pageSize?: number;
}
