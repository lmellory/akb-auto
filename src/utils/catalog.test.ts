import test from 'node:test';
import assert from 'node:assert/strict';
import { enrichProduct, parseBatterySpecs, parseOilSpecs } from './productParser';
import {
  addCarToGarage,
  filterCatalogProducts,
  formatOrderListForMessenger,
  getModelYears,
  modelMatchesYear,
  normalizeCartItems,
  normalizeGarageList,
  normalizeOrderHistory,
} from './catalogFilter';
import type { EnrichedProduct, RawProduct } from '../types/akb';

const sampleRaw: RawProduct[] = [
  {
    id: 'p1',
    article: '0092S50130',
    brand: 'BOSCH',
    name: 'акб 100 AH 830 A S5 BOSCH',
    quantity: '2',
    available: true,
    categories: ['batteries'],
    price: null,
  },
  {
    id: 'p2',
    article: '662799',
    brand: 'PERION',
    name: 'акб 100 AH 830A P100 -+ 353x175x190 mm',
    quantity: '1',
    available: true,
    categories: ['batteries'],
    price: null,
  },
  {
    id: 'p3',
    article: '0092S5A150',
    brand: 'BOSCH',
    name: 'акб 105 AH 950A AGM BOSCH',
    quantity: '1',
    available: true,
    categories: ['batteries'],
    price: null,
  },
  {
    id: 'p4',
    article: '560410054',
    brand: 'VARTA',
    name: 'акб 60 AH 540A Blue D47 Varta -+ Asia',
    quantity: '3',
    available: true,
    categories: ['batteries'],
    price: null,
  },
  {
    id: 'p5',
    article: '0092M4F290',
    brand: 'BOSCH',
    name: 'акб 11 AH 90A +- BOSCH 12V',
    quantity: '4',
    available: true,
    categories: ['batteries'],
    price: null,
  },
  {
    id: 'p6',
    article: '0044',
    brand: 'Alpine',
    name: 'Alpine 5W-30 Longlife III 5L',
    quantity: '4+',
    available: true,
    categories: ['oils'],
    price: null,
  },
  {
    id: 'p7',
    article: '004903',
    brand: 'Alpine',
    name: 'масло АКПП Alpine ATF14 MB236.14 5л',
    quantity: '2',
    available: true,
    categories: ['oils'],
    price: null,
  },
];

const enriched: EnrichedProduct[] = sampleRaw.map((raw) =>
  enrichProduct(raw, { p1: '/akb/products/p1.webp', p3: '/akb/products/p3.webp' }),
);

test('parseBatterySpecs extracts capacity, CCA, polarity, tech, and dimensions', () => {
  const s = parseBatterySpecs('акб 100 AH 830A P100 -+ 353x175x190 mm');
  assert.equal(s.capacityAh, 100);
  assert.equal(s.crankingA, 830);
  assert.equal(s.polarity, 'reverse');
  assert.equal(s.technology, 'STD');
  assert.equal(s.dimensionsMm, '353×175×190 мм');
  assert.equal(s.capacityBucket, '90-110');

  const agm = parseBatterySpecs('акб 105 AH 950A AGM BOSCH');
  assert.equal(agm.technology, 'AGM');
  assert.equal(agm.crankingA, 950);

  const direct = parseBatterySpecs('акб 11 AH 90A +- BOSCH 12V');
  assert.equal(direct.polarity, 'direct');
  assert.equal(direct.capacityBucket, 'moto');
});

test('parseOilSpecs extracts viscosity, group, and volume', () => {
  const motor = parseOilSpecs('Alpine 5W-30 Longlife III 5L');
  assert.equal(motor.viscosity, '5W-30');
  assert.equal(motor.oilGroup, '5W-30');
  assert.equal(motor.volumeL, 5);

  const atf = parseOilSpecs('масло АКПП Alpine ATF14 MB236.14 5л');
  assert.equal(atf.viscosity, 'ATF');
  assert.equal(atf.volumeL, 5);
  assert.equal(atf.oilGroup, 'trans');

  const atfClean = parseOilSpecs('масло АКПП Alpine ATF MVS 5л');
  assert.equal(atfClean.viscosity, 'ATF');
  assert.equal(atfClean.oilGroup, 'trans');
  assert.equal(atfClean.volumeL, 5);
});

test('enrichProduct cleans raw 1C titles into readable storefront names', () => {
  const p1 = enriched.find((p) => p.id === 'p1')!;
  assert.equal(p1.displayTitle, 'Bosch S5 · 100 А·ч');
  assert.deepEqual(p1.specChips, ['100 А·ч', '830 А']);

  const p2 = enriched.find((p) => p.id === 'p2')!;
  assert.equal(p2.displayTitle, 'Perion P100 · 100 А·ч');
  assert.deepEqual(p2.specChips, ['100 А·ч', '830 А', 'Обратная (-+)']);

  const p7 = enriched.find((p) => p.id === 'p7')!;
  assert.ok(p7.displayTitle.startsWith('Масло'));
});

test('filterCatalogProducts filters by technical specs, brand, and article query', () => {
  const byBucket = filterCatalogProducts(enriched, {
    category: 'batteries',
    capacityBucket: '60-65',
  });
  assert.equal(byBucket.total, 1);
  assert.equal(byBucket.items[0].id, 'p4');

  const byAgm = filterCatalogProducts(enriched, {
    category: 'batteries',
    technology: 'AGM',
  });
  assert.equal(byAgm.total, 1);
  assert.equal(byAgm.items[0].id, 'p3');

  const byPolarity = filterCatalogProducts(enriched, {
    category: 'batteries',
    polarity: 'direct',
  });
  assert.equal(byPolarity.total, 1);
  assert.equal(byPolarity.items[0].id, 'p5');

  const byArticle = filterCatalogProducts(enriched, { q: '0092S50130' });
  assert.equal(byArticle.total, 1);
  assert.equal(byArticle.items[0].id, 'p1');

  const byOil = filterCatalogProducts(enriched, {
    category: 'oils',
    oilGroup: '5W-30',
    oilVolume: '5',
  });
  assert.equal(byOil.total, 1);
  assert.equal(byOil.items[0].id, 'p6');
});

test('normalizeCartItems deduplicates, clamps quantities, and drops invalid ids', () => {
  const valid = new Set(['p1', 'p2']);
  const normalized = normalizeCartItems(
    [
      { id: 'p1', quantity: 2 },
      { id: 'p1', quantity: 3 },
      { id: 'p2', quantity: 150 },
      { id: 'missing', quantity: 1 },
      { id: 'p2', quantity: 0 },
    ],
    valid,
  );
  assert.deepEqual(normalized, [
    { id: 'p1', quantity: 5 },
    { id: 'p2', quantity: 99 },
  ]);

  const withCustom = normalizeCartItems(
    [
      {
        id: 'tecdoc:100',
        quantity: 2,
        custom: {
          id: 'tecdoc:100',
          article: 'W7030',
          brand: 'MANN-FILTER',
          name: 'Масляный фильтр',
          tecdocId: '100',
        },
      },
      { id: 'tecdoc:bad', quantity: 1 },
    ],
    valid,
  );
  assert.equal(withCustom.length, 1);
  assert.equal(withCustom[0].custom?.article, 'W7030');
});

test('vehicle year helpers and garage cap work deterministically', () => {
  const models = [
    { name: 'Golf V', path: '/m1', years: '10.2003 - 02.2009' },
    { name: 'Golf VII', path: '/m2', years: '08.2012 - 2020', availableYears: [2012, 2015, 2020] },
  ];
  const years = getModelYears(models, 2026);
  assert.equal(years[0], 2020);
  assert.ok(years.includes(2005));
  assert.equal(modelMatchesYear(models[0], '2006'), true);
  assert.equal(modelMatchesYear(models[0], '2015'), false);

  let garage = addCarToGarage([], { id: 'a', brand: 'VW', modelName: 'Golf', modelPath: '/m1', year: '2006' });
  garage = addCarToGarage(garage, { id: 'a', brand: 'VW', modelName: 'Golf', modelPath: '/m1', year: '2006' });
  assert.equal(garage.length, 1);
});

test('formatOrderListForMessenger formats readable parts request', () => {
  const text = formatOrderListForMessenger(
    [{ product: enriched[0], quantity: 2 }],
    { id: 'vw', brand: 'VOLKSWAGEN', modelName: 'PASSAT B6', modelPath: '/p', year: '2008' },
  );
  assert.ok(text.includes('VOLKSWAGEN PASSAT B6 (2008)'));
  assert.ok(text.includes('0092S50130'));
  assert.ok(text.includes('2 шт.'));
});

test('invalid persisted garage year cannot claim a different model period', () => {
  const cars = [{name:'VW',path:'/vw',models:[{name:'Golf',path:'/golf',years:'2003 - 2009',availableYears:[2003,2004]}]}];
  assert.deepEqual(normalizeGarageList([{brand:'VW',modelPath:'/golf',year:'1990'}],cars), []);
});
test('invalid pagination sizes never produce empty or infinite pages', () => {
  const result = filterCatalogProducts(enriched,{pageSize:0,page:Infinity});
  assert.equal(result.pageSize,24);
  assert.ok(Number.isFinite(result.pages));
  assert.equal(result.items.length,enriched.length);
});

test('normalizeOrderHistory discards malformed records and untrusted imageSrc URLs', () => {
  const out = normalizeOrderHistory([
    null,
    { id: 'broken-no-items' },
    { id: 'empty-items', items: [] },
    {
      id: 'ok-1',
      createdAt: -5,
      deliveryMethod: 'delivery',
      items: [
        { id: 'tecdoc:1', name: 'Filter', quantity: 999, imageSrc: 'https://evil.test/x.png' },
        { id: 'tecdoc:2', name: 'Pad', quantity: 2, imageSrc: 'https://cdn.tecdoc.site/parts/pad.webp' },
      ],
    },
  ]);
  assert.equal(out.length, 1);
  assert.equal(out[0].items.length, 2);
  assert.equal(out[0].items[0].quantity, 99);
  assert.equal(out[0].items[0].imageSrc, null);
  assert.equal(out[0].items[1].imageSrc, 'https://cdn.tecdoc.site/parts/pad.webp');
  assert.ok(out[0].createdAt > 0);
});
