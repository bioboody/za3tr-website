import { categories, menuProducts, pendingCategories } from './data/menu.js';
import { buildWhatsAppOrderUrl, getOrderSummary, formatArabicNumber } from './data/order.js';

const WHATSAPP = '201000827222';
const cart = new Map();
let selectedCategory = 'all';
let searchTerm = '';

const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => [...document.querySelectorAll(selector)];
const number = formatArabicNumber;
const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);

function renderCategories() {
  $('#category-list').innerHTML = categories.map((category) => `
    <button class="category-pill ${selectedCategory === category.id ? 'category-active' : ''}" role="tab" aria-selected="${selectedCategory === category.id}" data-category="${category.id}" type="button">
      ${category.label}${category.pending ? '<span class="soon-dot" title="قيد استكمال البيانات"></span>' : ''}
    </button>
  `).join('');
}

function renderProducts() {
  const grid = $('#menu-grid');
  const pending = $('#pending-category');
  const empty = $('#empty-search');
  pending.hidden = true;
  empty.hidden = true;

  if (pendingCategories.has(selectedCategory)) {
    const label = categories.find((category) => category.id === selectedCategory)?.label || '';
    grid.innerHTML = '';
    pending.innerHTML = `
      <div class="pending-icon">◷</div>
      <span class="pending-overline">COMING SOON TO THE MENU</span>
      <h3>${escapeHtml(label)}</h3>
      <p>تفاصيل الأصناف والأسعار في الفئة دي محتاجة تأكيد من المطعم. مش هنضيف أسعار أو منتجات بالتخمين.</p>
      <a href="https://wa.me/${WHATSAPP}?text=${encodeURIComponent(`ممكن تفاصيل ${label}؟`)}" target="_blank" rel="noreferrer">اسألنا على واتساب <span>↖</span></a>
    `;
    pending.hidden = false;
    return;
  }

  const filtered = menuProducts.filter((product) => {
    const categoryMatches = selectedCategory === 'all' || product.category === selectedCategory;
    const query = searchTerm.trim().toLocaleLowerCase('ar');
    const text = `${product.name} ${product.description}`.toLocaleLowerCase('ar');
    return categoryMatches && (!query || text.includes(query));
  });

  if (filtered.length === 0) {
    grid.innerHTML = '';
    empty.hidden = false;
    return;
  }

  grid.innerHTML = filtered.map((product) => {
    const quantity = cart.get(product.id)?.quantity || 0;
    return `
      <article class="menu-card ${product.featured ? 'menu-card-featured' : ''}">
        <div class="menu-card-image-wrap">
          <img class="menu-card-image" src="./${product.image}" alt="${escapeHtml(product.imageAlt)}" loading="lazy" />
          ${product.featured ? '<span class="popular-tag">✦ اختيار مميز</span>' : ''}
          <span class="image-index">ZA / ${product.id.slice(0, 2).toUpperCase()}</span>
        </div>
        <div class="menu-card-content">
          <div class="menu-card-heading"><h3>${escapeHtml(product.name)}</h3><span class="menu-price"><b>${number(product.price)}</b><small>ج.م</small></span></div>
          <p>${escapeHtml(product.description)}</p>
          <button class="add-button ${quantity ? 'added' : ''}" data-add="${product.id}" type="button">${quantity ? `✓ أضف تاني <span class="quantity-bubble">${number(quantity)}</span>` : '＋ أضف للطلب'}</button>
        </div>
      </article>
    `;
  }).join('');
  observeReveals(grid);
}

function renderCart() {
  const lines = [...cart.values()];
  const { itemCount, subtotal } = getOrderSummary(lines);
  $('#header-cart-count').textContent = number(itemCount);
  $('#floating-cart-count').textContent = number(itemCount);
  $('#cart-empty').hidden = lines.length > 0;
  $('#cart-items').hidden = lines.length === 0;
  $('#cart-form').hidden = lines.length === 0;
  $('#cart-summary').hidden = lines.length === 0;
  $('#cart-subtotal').textContent = number(subtotal);

  $('#cart-items').innerHTML = lines.map(({ product, quantity }) => `
    <div class="cart-line" data-line="${product.id}">
      <img src="./${product.image}" alt="" />
      <div class="cart-line-info"><b>${escapeHtml(product.name)}</b><span>${number(product.price)} ج.م</span><button class="remove-line" data-remove="${product.id}" type="button">⌫ حذف</button></div>
      <div class="quantity-control">
        <button data-change="${product.id}" data-delta="1" aria-label="زيادة ${escapeHtml(product.name)}" type="button">＋</button>
        <b>${number(quantity)}</b>
        <button data-change="${product.id}" data-delta="-1" aria-label="تقليل ${escapeHtml(product.name)}" type="button">−</button>
      </div>
    </div>
  `).join('');
  return { itemCount, subtotal };
}

function showToast(message) {
  const toast = $('#toast-notice');
  $('#toast-text').textContent = message;
  toast.hidden = false;
  clearTimeout(showToast.timeout);
  showToast.timeout = setTimeout(() => { toast.hidden = true; }, 2300);
}

function addToCart(productId) {
  const product = menuProducts.find((item) => item.id === productId);
  if (!product) return;
  const current = cart.get(productId);
  cart.set(productId, { product, quantity: (current?.quantity || 0) + 1 });
  renderProducts();
  renderCart();
  showToast(`اتضاف ${product.name} للطلب`);
}

function changeQuantity(productId, delta) {
  const line = cart.get(productId);
  if (!line) return;
  line.quantity += delta;
  if (line.quantity <= 0) cart.delete(productId);
  else cart.set(productId, line);
  renderProducts();
  renderCart();
}

function openCart() {
  $('#cart-overlay').hidden = false;
  document.body.classList.add('cart-is-open');
  $('#close-cart').focus();
}

function closeCart() {
  $('#cart-overlay').hidden = true;
  document.body.classList.remove('cart-is-open');
}

function sendOrder() {
  const lines = [...cart.values()];
  if (!lines.length) {
    showToast('السلة فاضية — اختار حاجة من المنيو الأول');
    return;
  }
  const customer = {
    name: $('#customer-name').value,
    address: $('#customer-address').value,
    notes: $('#order-notes').value,
  };
  const url = buildWhatsAppOrderUrl(lines, customer, WHATSAPP);
  window.open(url, '_blank', 'noopener,noreferrer');
}

function observeReveals(root = document) {
  const elements = root.querySelectorAll('[data-reveal]:not(.is-visible)');
  if (!('IntersectionObserver' in window)) {
    elements.forEach((element) => element.classList.add('is-visible'));
    return;
  }
  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add('is-visible');
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: 0.12 });
  elements.forEach((element) => observer.observe(element));
}

$('#category-list').addEventListener('click', (event) => {
  const button = event.target.closest('[data-category]');
  if (!button) return;
  selectedCategory = button.dataset.category;
  searchTerm = '';
  $('#menu-search').value = '';
  renderCategories();
  renderProducts();
});

$('#menu-search').addEventListener('input', (event) => {
  searchTerm = event.target.value;
  if (pendingCategories.has(selectedCategory)) {
    selectedCategory = 'all';
    renderCategories();
  }
  renderProducts();
});

$('#menu-grid').addEventListener('click', (event) => {
  const button = event.target.closest('[data-add]');
  if (button) addToCart(button.dataset.add);
});

$('#cart-items').addEventListener('click', (event) => {
  const remove = event.target.closest('[data-remove]');
  if (remove) {
    cart.delete(remove.dataset.remove);
    renderProducts();
    renderCart();
    return;
  }
  const change = event.target.closest('[data-change]');
  if (change) changeQuantity(change.dataset.change, Number(change.dataset.delta));
});

$('#header-cart').addEventListener('click', openCart);
$('#floating-cart').addEventListener('click', openCart);
$('#close-cart').addEventListener('click', closeCart);
$('#cart-overlay').addEventListener('click', (event) => { if (event.target === $('#cart-overlay')) closeCart(); });
$('#cart-browse').addEventListener('click', () => { closeCart(); $('#menu').scrollIntoView({ behavior: 'smooth' }); });
$('#checkout-button').addEventListener('click', sendOrder);
$('#clear-search').addEventListener('click', () => { searchTerm = ''; $('#menu-search').value = ''; renderProducts(); });

$('#mobile-menu-toggle').addEventListener('click', () => {
  const button = $('#mobile-menu-toggle');
  const nav = $('#main-nav');
  const open = nav.classList.toggle('nav-open');
  button.setAttribute('aria-expanded', String(open));
});
$('#main-nav').addEventListener('click', (event) => {
  if (event.target.closest('a')) {
    $('#main-nav').classList.remove('nav-open');
    $('#mobile-menu-toggle').setAttribute('aria-expanded', 'false');
  }
});

document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && !$('#cart-overlay').hidden) closeCart();
});

$('#year').textContent = new Date().getFullYear();
renderCategories();
renderProducts();
renderCart();
observeReveals();
