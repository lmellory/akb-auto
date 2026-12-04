import { assetUrl } from '../utils/assetUrl';
export const GENERATED_IMAGES = {
  heroBattery: assetUrl('src/assets/images/hero_agm_battery_1796236627901.jpg'),
  catBattery: assetUrl('src/assets/images/cat_battery_studio_1796236622206.jpg'),
  catOil: assetUrl('src/assets/images/cat_motor_oil_studio_1796236625318.jpg'),
  catAntifreeze: assetUrl('src/assets/images/cat_antifreeze_studio_1796236632889.jpg'),
  storeFacade: assetUrl('src/assets/images/store_tiraspol_facade_1796236630019.jpg'),
} as const;

export const STORE_INFO = {
  brandName: 'AKB',
  city: 'Тирасполь',
  address: 'ул. Котовского, 65',
  fullAddress: 'Тирасполь, ул. Котовского, 65',
  phoneDisplay: '+373 (533) 65-088',
  phoneHref: 'tel:+37353365088',
  scheduleWeekdays: 'Пн–Пт 08:00–18:00',
  scheduleSaturday: 'Сб 08:00–16:00',
  scheduleShort: 'Пн–Пт 08:00–18:00 · Сб 08:00–16:00',
  scheduleSunday: 'Вс — выходной',
  coords: { lat: 46.84172, lng: 29.61901 },
  googleMapsUrl: 'https://www.google.com/maps/search/?api=1&query=46.84172,29.61901',
  yandexMapsUrl: 'https://yandex.ru/maps/?pt=29.61901,46.84172&z=17&l=map',
  osmEmbedUrl:
    'https://www.openstreetmap.org/export/embed.html?bbox=29.6140%2C46.8390%2C29.6240%2C46.8445&layer=mapnik&marker=46.84172%2C29.61901',
} as const;

export interface PartnerBrand {
  slug: string;
  name: string;
  logo: string;
  /** Optical height adjustment so thin wide marks match square marks */
  heightClass: string;
}

export const PARTNER_BRANDS: PartnerBrand[] = [
  {
    slug: 'bosch',
    name: 'BOSCH',
    logo: assetUrl('akb/partners/bosch.png'),
    heightClass: 'h-12 sm:h-14 scale-[1.85]',
  },
  {
    slug: 'blueprint',
    name: 'Blue Print',
    logo: assetUrl('akb/partners/blueprint.png'),
    heightClass: 'h-9 sm:h-10',
  },
  {
    slug: 'febi',
    name: 'febi bilstein',
    logo: assetUrl('akb/partners/febi.png'),
    heightClass: 'h-9 sm:h-10',
  },
  {
    slug: 'elring',
    name: 'Elring',
    logo: assetUrl('akb/partners/elring.png'),
    heightClass: 'h-8 sm:h-9',
  },
  {
    slug: 'shell',
    name: 'Shell',
    logo: assetUrl('akb/partners/shell.png'),
    heightClass: 'h-9 sm:h-10',
  },
];
