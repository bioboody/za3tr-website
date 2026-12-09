import assert from 'node:assert/strict';
import { access } from 'node:fs/promises';
import { resolve } from 'node:path';
import { categories, menuProducts, pendingCategories } from '../src/data/menu.js';
import { buildWhatsAppOrderMessage, buildWhatsAppOrderUrl, getOrderSummary } from '../src/data/order.js';

const ids = new Set(menuProducts.map((item) => item.id));
assert.equal(ids.size, menuProducts.length, 'Menu product IDs must be unique');
assert.ok(menuProducts.length >= 20, 'Menu should include the readable items from the supplied menu');

const categoryIds = new Set(categories.map((category) => category.id));
for (const product of menuProducts) {
  assert.ok(Number.isFinite(product.price) && product.price > 0, `Invalid price for ${product.id}`);
  assert.ok(categoryIds.has(product.category), `Unknown category for ${product.id}`);
  if (/^https:\/\//i.test(product.image)) {
    assert.ok(product.image.includes('images.unsplash.com'), `Expected a licensed temporary image source for ${product.id}`);
    assert.ok(product.imageAlt.includes('توضيحية'), `Temporary image must be clearly labelled for ${product.id}`);
  } else {
    await access(resolve('images', product.image.replace(/^images\//, '')));
  }
}
for (const pending of pendingCategories) {
  assert.ok(categoryIds.has(pending), `Pending category ${pending} is missing from the categories list`);
}

const snack = menuProducts.find((item) => item.id === 'snack-box');
const sampleLines = [{ product: snack, quantity: 2 }];
const summary = getOrderSummary(sampleLines);
assert.deepEqual(summary, { itemCount: 2, subtotal: 220 }, 'Cart subtotal calculation must be correct');

const message = buildWhatsAppOrderMessage(sampleLines, {
  name: 'أحمد',
  address: 'ميدان الساعة',
  notes: 'من غير شطة',
});
assert.ok(message.startsWith('Hello ZA3TR, I would like to place an order through your website.'), 'WhatsApp message must include the requested English greeting');
assert.ok(message.includes('سناك بوكس'), 'WhatsApp message should contain the selected item');
assert.ok(message.includes('٢٢٠ ج.م'), 'WhatsApp message should include the calculated subtotal');
assert.ok(message.includes('العنوان: ميدان الساعة'), 'WhatsApp message should include optional customer details');

const url = new URL(buildWhatsAppOrderUrl(sampleLines, {}, '201000827222'));
assert.equal(url.hostname, 'wa.me');
assert.equal(url.pathname, '/201000827222');
assert.ok(decodeURIComponent(url.searchParams.get('text')).includes('سناك بوكس'));

console.log(`PASS: ${menuProducts.length} menu products, image paths, cart totals and WhatsApp order payload.`);
