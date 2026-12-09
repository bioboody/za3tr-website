import assert from 'node:assert/strict';

class FakeClassList {
  values = new Set();
  add(value) { this.values.add(value); }
  remove(value) { this.values.delete(value); }
  contains(value) { return this.values.has(value); }
  toggle(value) {
    if (this.values.has(value)) { this.values.delete(value); return false; }
    this.values.add(value); return true;
  }
}

class FakeElement {
  innerHTML = '';
  hidden = false;
  value = '';
  textContent = '';
  handlers = new Map();
  classList = new FakeClassList();
  attributes = new Map();
  addEventListener(name, callback) { this.handlers.set(name, callback); }
  querySelectorAll() { return []; }
  setAttribute(name, value) { this.attributes.set(name, value); }
  focus() {}
  scrollIntoView() {}
}

const elements = new Map();
const openedUrls = [];
const documentHandlers = new Map();
const getElement = (selector) => {
  if (!elements.has(selector)) elements.set(selector, new FakeElement());
  return elements.get(selector);
};

globalThis.document = {
  querySelector: getElement,
  querySelectorAll: () => [],
  addEventListener: (name, callback) => documentHandlers.set(name, callback),
  body: { classList: new FakeClassList() },
};
globalThis.window = {
  open: (url, target, options) => openedUrls.push({ url, target, options }),
};
globalThis.setTimeout = () => 1;
globalThis.clearTimeout = () => {};

await import('../src/main.js');

const dispatch = (selector, eventName, target = {}) => {
  const handler = getElement(selector).handlers.get(eventName);
  assert.equal(typeof handler, 'function', `Expected ${eventName} handler on ${selector}`);
  handler({ target, preventDefault() {} });
};

const addTarget = { closest: (selector) => selector === '[data-add]' ? { dataset: { add: 'snack-box' } } : null };
dispatch('#menu-grid', 'click', addTarget);
assert.equal(getElement('#header-cart-count').textContent, '١');
dispatch('#menu-grid', 'click', addTarget);
assert.equal(getElement('#header-cart-count').textContent, '٢');
assert.ok(getElement('#cart-items').innerHTML.includes('سناك بوكس'));

const incrementTarget = { closest: (selector) => selector === '[data-change]' ? { dataset: { change: 'snack-box', delta: '1' } } : null };
dispatch('#cart-items', 'click', incrementTarget);
assert.equal(getElement('#header-cart-count').textContent, '٣');
const decrementTarget = { closest: (selector) => selector === '[data-change]' ? { dataset: { change: 'snack-box', delta: '-1' } } : null };
dispatch('#cart-items', 'click', decrementTarget);
assert.equal(getElement('#header-cart-count').textContent, '٢');

getElement('#customer-name').value = 'اختبار';
getElement('#customer-address').value = 'ميدان الساعة';
dispatch('#checkout-button', 'click');
assert.equal(openedUrls.length, 1, 'Checkout should open one WhatsApp URL');
const checkoutUrl = new URL(openedUrls[0].url);
assert.equal(checkoutUrl.hostname, 'wa.me');
const whatsappText = decodeURIComponent(checkoutUrl.searchParams.get('text'));
assert.ok(whatsappText.includes('سناك بوكس'));
assert.ok(whatsappText.includes('الإجمالي المبدئي: ٢٢٠ ج.م'));
assert.ok(whatsappText.includes('الاسم: اختبار'));

// Confirm line removal updates the visible cart count.
const removeTarget = { closest: (selector) => selector === '[data-remove]' ? { dataset: { remove: 'snack-box' } } : null };
dispatch('#cart-items', 'click', removeTarget);
assert.equal(getElement('#header-cart-count').textContent, '٠');

// Drawer controls should toggle the modal and page scroll lock.
dispatch('#header-cart', 'click');
assert.equal(getElement('#cart-overlay').hidden, false);
assert.equal(document.body.classList.contains('cart-is-open'), true);
dispatch('#close-cart', 'click');
assert.equal(getElement('#cart-overlay').hidden, true);
assert.equal(document.body.classList.contains('cart-is-open'), false);

// Product details are opened from the menu card and preserve the selected item details.
getElement('#product-modal-overlay').hidden = true;
const detailsTarget = { closest: (selector) => selector === '[data-details]' ? { dataset: { details: 'snack-box' } } : null };
dispatch('#menu-grid', 'click', detailsTarget);
assert.equal(getElement('#product-modal-overlay').hidden, false);
assert.ok(getElement('#product-detail-content').innerHTML.includes('سناك بوكس'));
dispatch('#close-product-modal', 'click');
assert.equal(getElement('#product-modal-overlay').hidden, true);

// Ten rapid clicks on the original logo reveal the login window, not the dashboard itself.
getElement('#admin-overlay').hidden = true;
for (let click = 0; click < 10; click += 1) dispatch('#brand-logo', 'click');
assert.equal(getElement('#admin-overlay').hidden, false);
assert.equal(getElement('#admin-panel-view').hidden, true);

console.log('PASS: browser-event harness verified cart, WhatsApp, product details and 10-click admin entry.');
