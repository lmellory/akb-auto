import test from 'node:test';
import assert from 'node:assert/strict';
import { assetUrl } from './assetUrl';
import {
  catalogPath,
  initialHashFromLocation,
  parseHashRoute,
  readFilters,
} from './routing';

test('catalog filters survive sharing, reload, and browser history', () => {
  const path = catalogPath('batteries', {
    q: 'S5 013',
    brand: 'BOSCH',
    technology: 'AGM',
    page: 3,
  });
  const f = readFilters(`#${path}`);
  assert.equal(f.q, 'S5 013');
  assert.equal(f.brand, 'BOSCH');
  assert.equal(f.technology, 'AGM');
  assert.equal(f.page, 3);
});

test('invalid URL parameters cannot poison the filter state', () => {
  const f = readFilters('#/catalog?page=Infinity&technology=wrong&oilVolume=-2');
  assert.equal(f.page, 1);
  assert.equal(f.technology, '');
  assert.equal(f.oilVolume, '');
});

test('public assets resolve at the deployment base including Pages', () => {
  assert.equal(
    assetUrl('/assets/vehicles/4403.json', '/akb-auto/'),
    '/akb-auto/assets/vehicles/4403.json',
  );
  assert.equal(assetUrl('./akb/products/test.webp', '/'), '/akb/products/test.webp');
});

test('parseHashRoute maps canonical and legacy storefront paths cleanly', () => {
  assert.equal(parseHashRoute('#/').view, 'home');
  assert.equal(parseHashRoute('#/contacts').view, 'contacts');
  assert.equal(parseHashRoute('#/user/login').view, 'account');
  assert.equal(parseHashRoute('#/model?path=/tecdoc/model/1').view, 'tecdoc');
  assert.equal(parseHashRoute('#/article/delivery').view, 'delivery');
  assert.deepEqual(parseHashRoute('#/catalog/list/batteries'), {
    view: 'catalog',
    category: 'batteries',
    productId: '',
    articleSlug: '',
  });
  assert.equal(
    initialHashFromLocation({ hash: '', pathname: '/contacts', search: '' }, '/'),
    '#/contacts',
  );
  assert.equal(
    initialHashFromLocation({ hash: '', pathname: '/', search: '?auth_error=access_denied' }, '/'),
    '#/',
  );
});
