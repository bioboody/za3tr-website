import { categories as localCategories, menuProducts as localProducts } from './data/menu.js';
import { buildWhatsAppOrderUrl, getOrderSummary, formatArabicNumber } from './data/order.js';
import { SUPABASE_URL, SUPABASE_ANON_KEY, GA4_MEASUREMENT_ID, ADMIN_ROLE, MENU_IMAGE_BUCKET } from './config.js';

const WHATSAPP = '201000827222';
const cart = new Map();
let products = localProducts.map((product, index) => ({ ...product, ingredients: product.ingredients || '', isAvailable: true, isPublished: true, sortOrder: index }));
let categories = localCategories.map((category, index) => ({ ...category, sortOrder: index }));
let selectedCategory = 'all';
let searchTerm = '';
let supabase = null;
let currentAdminUser = null;
let adminItems = [];
let adminReviews = [];
let activeProductId = null;
let selectedReviewRating = 5;

const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => [...document.querySelectorAll(selector)];
const number = formatArabicNumber;
const escapeHtml = (value) => String(value ?? '').replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
const imageSource = (value) => /^https?:\/\//i.test(String(value || '')) ? String(value) : `./${String(value || 'images/za3tr-logo.webp').replace(/^\.\//, '')}`;
const isBackendConfigured = () => Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);

function track(eventName, parameters = {}) {
  if (typeof window.gtag === 'function') window.gtag('event', eventName, parameters);
}

function setupAnalytics() {
  if (!GA4_MEASUREMENT_ID || !/^G-[A-Z0-9]+$/i.test(GA4_MEASUREMENT_ID) || !document.createElement || !document.head) return;
  const script = document.createElement('script');
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(GA4_MEASUREMENT_ID)}`;
  document.head.appendChild(script);
  window.dataLayer = window.dataLayer || [];
  window.gtag = function gtag() { window.dataLayer.push(arguments); };
  window.gtag('js', new Date());
  window.gtag('config', GA4_MEASUREMENT_ID, { anonymize_ip: true });
}

function renderCategories() {
  $('#category-list').innerHTML = categories.map((category) => `
    <button class="category-pill ${selectedCategory === category.id ? 'category-active' : ''}" role="tab" aria-selected="${selectedCategory === category.id}" data-category="${escapeHtml(category.id)}" type="button">
      ${escapeHtml(category.label)}${category.pending ? '<span class="soon-dot" title="قيد استكمال البيانات"></span>' : ''}
    </button>
  `).join('');
}

function renderProducts() {
  const grid = $('#menu-grid');
  const pending = $('#pending-category');
  const empty = $('#empty-search');
  pending.hidden = true;
  empty.hidden = true;

  if (categories.find((category) => category.id === selectedCategory)?.pending) {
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

  const filtered = products.filter((product) => {
    const categoryMatches = selectedCategory === 'all' || product.category === selectedCategory;
    const query = searchTerm.trim().toLocaleLowerCase('ar');
    const text = `${product.name} ${product.description}`.toLocaleLowerCase('ar');
    return product.isPublished !== false && categoryMatches && (!query || text.includes(query));
  });

  if (filtered.length === 0) {
    grid.innerHTML = '';
    empty.hidden = false;
    return;
  }

  grid.innerHTML = filtered.map((product) => {
    const quantity = cart.get(product.id)?.quantity || 0;
    const unavailable = product.isAvailable === false;
    const placeholder = product.imageIsPlaceholder || product.imageIsPlaceholder === undefined && product.imageIsPlaceholder !== false;
    return `
      <article class="menu-card ${product.featured ? 'menu-card-featured' : ''} ${unavailable ? 'menu-card-unavailable' : ''}">
        <div class="menu-card-image-wrap product-image-open" data-details="${escapeHtml(product.id)}" role="button" tabindex="0" aria-label="تفاصيل ${escapeHtml(product.name)}">
          <img class="menu-card-image" src="${escapeHtml(imageSource(product.image))}" alt="${escapeHtml(product.imageAlt || product.name)}" loading="lazy" />
          ${placeholder ? '<span class="temporary-image-tag">صورة توضيحية</span>' : ''}
          ${unavailable ? '<span class="out-of-stock-tag">نفد مؤقتًا</span>' : ''}
          ${product.featured ? '<span class="popular-tag">✦ اختيار مميز</span>' : ''}
          <span class="image-index">ZA / ${escapeHtml(product.id.slice(0, 2).toUpperCase())}</span>
        </div>
        <div class="menu-card-content">
          <div class="menu-card-heading"><h3><button class="product-title-button" data-details="${escapeHtml(product.id)}" type="button">${escapeHtml(product.name)}</button></h3><span class="menu-price"><b>${number(product.price)}</b><small>ج.م</small></span></div>
          <p>${escapeHtml(product.description)}</p>
          <div class="menu-card-actions">
            <button class="details-button" data-details="${escapeHtml(product.id)}" type="button">التفاصيل والتقييمات</button>
            <button class="add-button ${quantity ? 'added' : ''}" data-add="${escapeHtml(product.id)}" type="button" ${unavailable ? 'disabled' : ''}>${unavailable ? 'غير متاح حاليًا' : quantity ? `✓ أضف تاني <span class="quantity-bubble">${number(quantity)}</span>` : '＋ أضف للطلب'}</button>
          </div>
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

  $('#cart-items').innerHTML = lines.map(({ product, quantity }) => `
    <div class="cart-line" data-line="${escapeHtml(product.id)}">
      <img src="${escapeHtml(imageSource(product.image))}" alt="" />
      <div class="cart-line-info"><b>${escapeHtml(product.name)}</b><span>${number(product.price)} ج.م</span><button class="remove-line" data-remove="${escapeHtml(product.id)}" type="button">⌫ حذف</button></div>
      <div class="quantity-control">
        <button data-change="${escapeHtml(product.id)}" data-delta="1" aria-label="زيادة ${escapeHtml(product.name)}" type="button">＋</button>
        <b>${number(quantity)}</b>
        <button data-change="${escapeHtml(product.id)}" data-delta="-1" aria-label="تقليل ${escapeHtml(product.name)}" type="button">−</button>
      </div>
    </div>
  `).join('');
  $('#cart-subtotal').textContent = number(subtotal);
  return { itemCount, subtotal };
}

function showToast(message) {
  const toast = $('#toast-notice');
  $('#toast-text').textContent = message;
  toast.hidden = false;
  clearTimeout(showToast.timeout);
  showToast.timeout = setTimeout(() => { toast.hidden = true; }, 2600);
}

function addToCart(productId) {
  const product = products.find((item) => item.id === productId);
  if (!product) return;
  if (product.isAvailable === false) {
    showToast('الصنف غير متاح حاليًا');
    return;
  }
  const current = cart.get(productId);
  cart.set(productId, { product, quantity: (current?.quantity || 0) + 1 });
  renderProducts();
  renderCart();
  track('add_to_cart', { currency: 'EGP', value: product.price, items: [{ item_id: product.id, item_name: product.name, quantity: 1 }] });
  showToast(`اتضاف ${product.name} للطلب`);
}

function changeQuantity(productId, delta) {
  const line = cart.get(productId);
  if (!line) return;
  line.quantity += delta;
  if (line.quantity <= 0) {
    cart.delete(productId);
    track('remove_from_cart', { items: [{ item_id: productId, quantity: 1 }] });
  } else cart.set(productId, line);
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

function openWhatsApp(lines, customer) {
  const url = buildWhatsAppOrderUrl(lines, customer, WHATSAPP);
  track('whatsapp_order_click', { currency: 'EGP', value: getOrderSummary(lines).subtotal, item_count: getOrderSummary(lines).itemCount });
  window.open(url, '_blank', 'noopener,noreferrer');
}

async function revalidateAndSendOrder(lines, customer) {
  const ids = lines.map((line) => line.product.id);
  const { data, error } = await supabase.from('menu_items')
    .select('id,name,description,ingredients,price,category_id,image_url,image_alt,is_placeholder_image,is_available,is_published')
    .in('id', ids);
  if (error) {
    showToast('مش قادرين نتحقق من الأسعار والتوافر الآن. حاول تاني.');
    return;
  }
  const latest = new Map((data || []).map((row) => [row.id, row]));
  let changed = false;
  let blocked = false;
  for (const line of lines) {
    const row = latest.get(line.product.id);
    if (!row || !row.is_available || !row.is_published) {
      cart.delete(line.product.id);
      changed = true;
      blocked = true;
      continue;
    }
    if (Number(row.price) !== Number(line.product.price) || row.name !== line.product.name) changed = true;
    line.product = mapRemoteProduct(row);
    cart.set(line.product.id, line);
  }
  renderProducts();
  renderCart();
  if (blocked || changed) {
    showToast(blocked ? 'اتحدث توافر صنف أو أكثر. راجع سلتك قبل الإرسال.' : 'اتحدث سعر صنف. راجع الإجمالي ثم اضغط مرة أخرى.');
    return;
  }
  if (!lines.length) {
    showToast('الأصناف المختارة لم تعد متاحة.');
    return;
  }
  openWhatsApp(lines, customer);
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
  track('begin_checkout', { currency: 'EGP', value: getOrderSummary(lines).subtotal, item_count: getOrderSummary(lines).itemCount });
  if (supabase) {
    void revalidateAndSendOrder(lines, customer).catch(() => showToast('حصل خطأ أثناء التحقق من الطلب. حاول تاني.'));
  } else {
    if (lines.some((line) => line.product.isAvailable === false)) {
      showToast('احذف الأصناف غير المتاحة قبل إرسال الطلب.');
      return;
    }
    openWhatsApp(lines, customer);
  }
}

function renderProductDetails(product, reviews = []) {
  const approved = reviews.filter((review) => review.is_approved);
  const average = approved.length ? approved.reduce((sum, review) => sum + Number(review.rating), 0) / approved.length : 0;
  const imagePlaceholder = product.imageIsPlaceholder !== false;
  $('#product-detail-content').innerHTML = `
    <div class="product-detail-layout">
      <div class="product-detail-photo-wrap">
        <img class="product-detail-photo" src="${escapeHtml(imageSource(product.image))}" alt="${escapeHtml(product.imageAlt || product.name)}" />
        ${imagePlaceholder ? '<span class="temporary-image-tag detail-photo-tag">صورة توضيحية مؤقتة — ليست صورة طبق زعتر</span>' : ''}
      </div>
      <div class="product-detail-copy">
        <div class="section-eyebrow"><span></span> تفاصيل الصنف <span></span></div>
        <h2 id="product-modal-title">${escapeHtml(product.name)}</h2>
        <strong class="product-detail-price">${number(product.price)} <small>ج.م</small></strong>
        <p>${escapeHtml(product.description || 'لا يوجد وصف إضافي متاح حتى الآن.')}</p>
        <div class="product-ingredients"><b>المكونات</b><span>${escapeHtml(product.ingredients || 'التفاصيل الدقيقة للمكونات لم يؤكدها المطعم بعد.')}</span></div>
        <div class="product-rating-summary"><span class="rating-stars-display">${average ? '★'.repeat(Math.round(average)) + '☆'.repeat(5 - Math.round(average)) : '☆☆☆☆☆'}</span><b>${average ? average.toFixed(1) : '—'}</b><small>(${number(approved.length)} تقييم)</small></div>
        <button class="button-primary detail-add-button" data-detail-add="${escapeHtml(product.id)}" type="button" ${product.isAvailable === false ? 'disabled' : ''}>${product.isAvailable === false ? 'غير متاح حاليًا' : '＋ أضف للسلة'}</button>
      </div>
    </div>
    <div class="product-reviews-area">
      <div class="product-reviews-heading"><div><span class="section-eyebrow">CUSTOMER VOICE</span><h3>تقييمات وآراء العملاء</h3></div><span class="reviews-count">${number(approved.length)} تقييم</span></div>
      <div class="customer-review-list">${approved.length ? approved.map((review) => `
        <article class="customer-review"><div class="customer-review-top"><b>${escapeHtml(review.author_name)}</b><span>${'★'.repeat(Number(review.rating))}${'☆'.repeat(5 - Number(review.rating))}</span></div><p>${escapeHtml(review.comment)}</p></article>
      `).join('') : `<p class="no-reviews-note">${supabase ? 'لسه مفيش تقييمات منشورة للصنف ده.' : 'سيظهر نظام التقييمات بعد إعداد قاعدة بيانات المطعم.'}</p>`}</div>
      <form class="customer-review-form" id="customer-review-form">
        <h4>شاركنا رأيك</h4>
        <label>اسمك<input id="review-author" maxlength="60" required minlength="2" placeholder="اسمك" /></label>
        <div class="rating-picker" role="group" aria-label="اختار تقييمك">${[1,2,3,4,5].map((rating) => `<button type="button" data-rating="${rating}" aria-label="${rating} نجوم" class="${rating <= selectedReviewRating ? 'rating-selected' : ''}">★</button>`).join('')}</div>
        <label>تعليقك<textarea id="review-comment" maxlength="700" minlength="3" required rows="3" placeholder="إيه رأيك في الصنف؟"></textarea></label>
        <button class="button-primary" type="submit" ${supabase ? '' : 'disabled'}>إرسال التقييم</button>
        <p id="review-form-message" class="admin-message" role="status">${supabase ? 'سيظهر تقييمك بعد مراجعته من إدارة المطعم.' : 'التقييمات غير مفعّلة حتى يتم إعداد Supabase.'}</p>
      </form>
    </div>
  `;
}

async function openProductDetails(productId) {
  const product = products.find((item) => item.id === productId);
  if (!product) return;
  activeProductId = productId;
  selectedReviewRating = 5;
  track('select_item', { items: [{ item_id: product.id, item_name: product.name, price: product.price }] });
  track('view_item', { currency: 'EGP', value: product.price, items: [{ item_id: product.id, item_name: product.name }] });
  $('#product-modal-overlay').hidden = false;
  document.body.classList.add('cart-is-open');
  renderProductDetails(product, []);
  if (supabase) {
    const { data, error } = await supabase.from('reviews').select('id,author_name,rating,comment,is_approved,created_at').eq('product_id', productId).eq('is_approved', true).order('created_at', { ascending: false });
    if (!error && activeProductId === productId) renderProductDetails(product, data || []);
  }
}

function closeProductDetails() {
  $('#product-modal-overlay').hidden = true;
  activeProductId = null;
  if ($('#cart-overlay').hidden && $('#admin-overlay').hidden) document.body.classList.remove('cart-is-open');
}

async function submitReview(event) {
  event.preventDefault();
  if (!supabase || !activeProductId) {
    showToast('نظام التقييمات لم يتم تفعيله بعد.');
    return;
  }
  const authorName = $('#review-author').value.trim();
  const comment = $('#review-comment').value.trim();
  if (authorName.length < 2 || comment.length < 3) {
    $('#review-form-message').textContent = 'اكتب اسمًا وتعليقًا أطول قليلًا.';
    return;
  }
  try {
    const submittedAt = Number(sessionStorage.getItem('za3tr-review-time') || 0);
    if (Date.now() - submittedAt < 60_000) {
      $('#review-form-message').textContent = 'انتظر دقيقة قبل إرسال تقييم آخر من نفس المتصفح.';
      return;
    }
  } catch { /* Storage may be disabled; database RLS still validates the submission. */ }
  const { error } = await supabase.from('reviews').insert({
    product_id: activeProductId,
    author_name: authorName,
    rating: selectedReviewRating,
    comment,
    is_approved: false,
  });
  if (error) {
    $('#review-form-message').textContent = 'تعذر إرسال التقييم. راجع البيانات وحاول مرة أخرى.';
    return;
  }
  try { sessionStorage.setItem('za3tr-review-time', String(Date.now())); } catch { /* optional browser-side cooldown */ }
  $('#review-form-message').textContent = 'وصل تقييمك، وسيظهر بعد مراجعة إدارة المطعم. شكرًا لك.';
  $('#customer-review-form').reset();
  track('submit_review', { item_id: activeProductId, rating: selectedReviewRating });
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

function mapRemoteProduct(row) {
  return {
    id: row.id,
    name: row.name,
    description: row.description || '',
    ingredients: row.ingredients || '',
    price: Number(row.price),
    category: row.category_id,
    image: row.image_url || 'images/za3tr-logo.webp',
    imageAlt: row.image_alt || row.name,
    imageIsPlaceholder: Boolean(row.is_placeholder_image),
    isAvailable: row.is_available !== false,
    isPublished: row.is_published !== false,
    sortOrder: Number(row.sort_order || 0),
  };
}

function mapRemoteCategory(row) {
  return { id: row.id, label: row.label, pending: Boolean(row.is_pending), sortOrder: Number(row.sort_order || 0) };
}

async function refreshPublicMenu() {
  if (!supabase) return;
  const [itemsResult, categoriesResult] = await Promise.all([
    supabase.from('menu_items').select('id,name,description,ingredients,price,category_id,image_url,image_alt,is_placeholder_image,is_available,is_published,sort_order').eq('is_published', true).order('sort_order'),
    supabase.from('menu_categories').select('id,label,sort_order,is_pending').order('sort_order'),
  ]);
  if (itemsResult.error) {
    products = [];
    console.error('Public menu query failed:', itemsResult.error);
  } else {
    products = (itemsResult.data || []).map(mapRemoteProduct);
  }
  if (categoriesResult.error) {
    categories = [];
    console.error('Public categories query failed:', categoriesResult.error);
  } else {
    categories = (categoriesResult.data || []).map(mapRemoteCategory);
  }
  renderCategories();
  renderProducts();
  renderCart();
}

function setAdminMessage(message, selector = '#admin-login-message') {
  $(selector).textContent = message;
}

function showAdminLogin() {
  $('#admin-overlay').hidden = false;
  document.body.classList.add('cart-is-open');
  if (currentAdminUser && supabase) {
    setAdminAuthenticated(currentAdminUser);
    void loadAdminData();
  } else {
    $('#admin-login-view').hidden = false;
    $('#admin-panel-view').hidden = true;
    $('#admin-reset-view').hidden = true;
    $('#admin-email').focus();
  }
  if (!isBackendConfigured()) {
    $('#admin-connection-note').textContent = 'Supabase غير مُعد بعد. أضف رابط المشروع ومفتاح anon العام في src/config.js، ثم نفّذ ملفات SQL الموضحة في دليل الإعداد.';
  } else {
    $('#admin-connection-note').textContent = currentAdminUser ? 'أنت داخل لوحة الإدارة. التغييرات تُحفظ في قاعدة بيانات المطعم.' : 'الدخول متاح لحساب إداري مُصرّح به فقط.';
  }
}

function closeAdmin() {
  $('#admin-overlay').hidden = true;
  if ($('#cart-overlay').hidden && $('#product-modal-overlay').hidden) document.body.classList.remove('cart-is-open');
}

function setAdminAuthenticated(user) {
  currentAdminUser = user;
  $('#admin-login-view').hidden = true;
  $('#admin-reset-view').hidden = true;
  $('#admin-panel-view').hidden = false;
  $('#admin-user-label').textContent = user.email || 'مسؤول المطعم';
  $('#admin-connection-note').textContent = 'أنت داخل لوحة الإدارة. التغييرات تُحفظ في قاعدة بيانات المطعم.';
}

function showAdminPasswordReset(user) {
  currentAdminUser = user;
  $('#admin-overlay').hidden = false;
  document.body.classList.add('cart-is-open');
  $('#admin-login-view').hidden = true;
  $('#admin-panel-view').hidden = true;
  $('#admin-reset-view').hidden = false;
  $('#admin-connection-note').textContent = 'أنشئ كلمة مرور جديدة لحساب الإدارة.';
}

function renderAdminCategoryOptions(selected = '') {
  $('#admin-category').innerHTML = categories.map((category) => `<option value="${escapeHtml(category.id)}" ${category.id === selected ? 'selected' : ''}>${escapeHtml(category.label)}</option>`).join('');
}

function renderAdminItemList() {
  $('#admin-item-list').innerHTML = adminItems.map((item, index) => `
    <div class="admin-list-row"><div><b>${escapeHtml(item.name)}</b><small>${number(item.price)} ج.م · ${item.is_available ? 'متاح' : 'غير متاح'}</small></div>
      <div class="admin-row-actions"><button type="button" data-edit-item="${escapeHtml(item.id)}">تعديل</button><button type="button" data-move-item="${escapeHtml(item.id)}" data-direction="-1" ${index === 0 ? 'disabled' : ''}>↑</button><button type="button" data-move-item="${escapeHtml(item.id)}" data-direction="1" ${index === adminItems.length - 1 ? 'disabled' : ''}>↓</button><button type="button" data-delete-item="${escapeHtml(item.id)}">حذف</button></div>
    </div>
  `).join('') || '<p class="admin-empty-note">لا توجد أصناف بعد. شغّل ملف seed.sql لإضافة المنيو الأولي.</p>';
}

function renderAdminCategoryList() {
  $('#admin-category-list').innerHTML = categories.map((category) => `
    <div class="admin-list-row"><div><b>${escapeHtml(category.label)}</b><small>${escapeHtml(category.id)} ${category.pending ? '· قيد التجهيز' : ''}</small></div><div class="admin-row-actions"><button type="button" data-edit-category="${escapeHtml(category.id)}">تعديل</button><button type="button" data-delete-category="${escapeHtml(category.id)}">حذف</button></div></div>
  `).join('');
}

function renderAdminReviewList() {
  $('#admin-review-list').innerHTML = adminReviews.map((review) => {
    const product = adminItems.find((item) => item.id === review.product_id);
    return `<article class="admin-review-row"><div><b>${escapeHtml(review.author_name)} · ${escapeHtml(product?.name || review.product_id)}</b><span>${'★'.repeat(Number(review.rating))}${'☆'.repeat(5 - Number(review.rating))}</span><p>${escapeHtml(review.comment)}</p></div><div class="admin-row-actions">${!review.is_approved ? `<button type="button" data-approve-review="${escapeHtml(review.id)}">نشر</button>` : ''}<button type="button" data-delete-review="${escapeHtml(review.id)}">حذف</button></div></article>`;
  }).join('') || '<p class="admin-empty-note">لا توجد تقييمات تحتاج مراجعة.</p>';
}

async function loadAdminData() {
  const [items, cats, reviews] = await Promise.all([
    supabase.from('menu_items').select('*').order('sort_order'),
    supabase.from('menu_categories').select('*').order('sort_order'),
    supabase.from('reviews').select('*').order('created_at', { ascending: false }).limit(100),
  ]);
  const firstError = items.error || cats.error || reviews.error;
  if (firstError) {
    showToast('تعذر تحميل بيانات الإدارة. راجع صلاحيات قاعدة البيانات.');
    return;
  }
  adminItems = items.data || [];
  if (cats.data?.length) categories = cats.data.map(mapRemoteCategory);
  adminReviews = reviews.data || [];
  renderAdminCategoryOptions();
  renderAdminItemList();
  renderAdminCategoryList();
  renderAdminReviewList();
  await refreshPublicMenu();
}

function resetAdminProductForm() {
  $('#admin-product-form').reset();
  $('#admin-product-id').value = '';
  $('#admin-available').checked = true;
  $('#admin-published').checked = true;
  $('#admin-product-form-title').textContent = 'إضافة صنف جديد';
  renderAdminCategoryOptions();
}

function editAdminProduct(id) {
  const item = adminItems.find((entry) => entry.id === id);
  if (!item) return;
  $('#admin-product-id').value = item.id;
  $('#admin-name').value = item.name;
  $('#admin-price').value = item.price;
  $('#admin-description').value = item.description || '';
  $('#admin-ingredients').value = item.ingredients || '';
  $('#admin-available').checked = Boolean(item.is_available);
  $('#admin-published').checked = Boolean(item.is_published);
  $('#admin-image-file').value = '';
  renderAdminCategoryOptions(item.category_id);
  $('#admin-product-form-title').textContent = `تعديل: ${item.name}`;
  $('#admin-name').focus();
}

function slugify(value) {
  return String(value || '').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 50);
}

async function saveAdminProduct(event) {
  event.preventDefault();
  if (!supabase || !currentAdminUser) return;
  const existingId = $('#admin-product-id').value.trim();
  const name = $('#admin-name').value.trim();
  const price = Number($('#admin-price').value);
  const categoryId = $('#admin-category').value;
  if (!name || !Number.isInteger(price) || price <= 0 || !categoryId) {
    setAdminMessage('راجع الاسم والسعر والتصنيف.', '#admin-product-message');
    return;
  }
  const id = existingId || `${slugify(name) || 'item'}-${Date.now().toString(36)}`;
  const previous = adminItems.find((item) => item.id === existingId);
  let imageUrl = previous?.image_url || '';
  let imageAlt = previous?.image_alt || name;
  let isPlaceholderImage = previous?.is_placeholder_image ?? true;
  const file = $('#admin-image-file').files?.[0];
  if (file) {
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 5 * 1024 * 1024) {
      setAdminMessage('ارفع صورة JPG أو PNG أو WEBP، وحجمها لا يتجاوز 5 ميجابايت.', '#admin-product-message');
      return;
    }
    const extension = file.type === 'image/png' ? 'png' : file.type === 'image/webp' ? 'webp' : 'jpg';
    const path = `${id}/${Date.now()}.${extension}`;
    const { error: uploadError } = await supabase.storage.from(MENU_IMAGE_BUCKET).upload(path, file, { upsert: true, contentType: file.type });
    if (uploadError) {
      setAdminMessage('فشل رفع الصورة. تأكد من إعداد Storage وصلاحياته.', '#admin-product-message');
      return;
    }
    imageUrl = supabase.storage.from(MENU_IMAGE_BUCKET).getPublicUrl(path).data.publicUrl;
    imageAlt = `صورة ${name} المضافة من إدارة زعتر`;
    isPlaceholderImage = false;
  }
  const payload = {
    id,
    name,
    price,
    category_id: categoryId,
    description: $('#admin-description').value.trim(),
    ingredients: $('#admin-ingredients').value.trim(),
    image_url: imageUrl,
    image_alt: imageAlt,
    is_placeholder_image: isPlaceholderImage,
    is_available: $('#admin-available').checked,
    is_published: $('#admin-published').checked,
    sort_order: previous?.sort_order ?? adminItems.length,
    updated_at: new Date().toISOString(),
  };
  const { error } = await supabase.from('menu_items').upsert(payload);
  if (error) {
    setAdminMessage('لم يتم حفظ الصنف. راجع الحقول وسياسات RLS.', '#admin-product-message');
    return;
  }
  setAdminMessage('تم حفظ الصنف بنجاح.', '#admin-product-message');
  resetAdminProductForm();
  await loadAdminData();
}

async function deleteAdminProduct(id) {
  if (!supabase || !currentAdminUser) return;
  const { error } = await supabase.from('menu_items').delete().eq('id', id);
  if (error) {
    showToast('تعذر حذف الصنف. قد توجد مراجعات مرتبطة به.');
    return;
  }
  cart.delete(id);
  await loadAdminData();
  renderCart();
  showToast('تم حذف الصنف.');
}

async function moveAdminProduct(id, direction) {
  if (!supabase || !currentAdminUser) return;
  const sorted = [...adminItems].sort((a, b) => a.sort_order - b.sort_order);
  const index = sorted.findIndex((item) => item.id === id);
  const nextIndex = index + direction;
  if (index < 0 || nextIndex < 0 || nextIndex >= sorted.length) return;
  const first = sorted[index];
  const second = sorted[nextIndex];
  const firstOrder = first.sort_order;
  const secondOrder = second.sort_order;
  const results = await Promise.all([
    supabase.from('menu_items').update({ sort_order: secondOrder }).eq('id', first.id),
    supabase.from('menu_items').update({ sort_order: firstOrder }).eq('id', second.id),
  ]);
  if (results.some((result) => result.error)) showToast('تعذر تغيير ترتيب الأصناف.');
  await loadAdminData();
}

async function saveAdminCategory(event) {
  event.preventDefault();
  if (!supabase || !currentAdminUser) return;
  const id = $('#admin-category-id').value.trim();
  const label = $('#admin-category-label').value.trim();
  if (!/^[a-z0-9-]+$/.test(id) || !label) {
    setAdminMessage('استخدم معرّفًا إنجليزيًا بسيطًا واسمًا واضحًا.', '#admin-category-message');
    return;
  }
  const previous = categories.find((category) => category.id === id);
  const { error } = await supabase.from('menu_categories').upsert({ id, label, is_pending: $('#admin-category-pending').checked, sort_order: previous?.sort_order ?? categories.length });
  if (error) {
    setAdminMessage('تعذر حفظ التصنيف. تأكد من عدم تكرار المعرّف.', '#admin-category-message');
    return;
  }
  $('#admin-category-form').reset();
  setAdminMessage('تم حفظ التصنيف.', '#admin-category-message');
  await loadAdminData();
}

async function deleteAdminCategory(id) {
  if (!supabase || !currentAdminUser) return;
  const { error } = await supabase.from('menu_categories').delete().eq('id', id);
  if (error) {
    showToast('لا يمكن حذف تصنيف يحتوي على أصناف. انقل الأصناف أولًا.');
    return;
  }
  await loadAdminData();
}

async function moderateReview(id, approve) {
  if (!supabase || !currentAdminUser) return;
  const result = approve
    ? await supabase.from('reviews').update({ is_approved: true }).eq('id', id)
    : await supabase.from('reviews').delete().eq('id', id);
  if (result.error) {
    showToast('تعذر تحديث التقييم.');
    return;
  }
  await loadAdminData();
  showToast(approve ? 'تم نشر التقييم.' : 'تم حذف التقييم.');
}

async function initializeBackend() {
  if (!isBackendConfigured()) return;
  try {
    const { createClient } = await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm');
    supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
    });
    supabase.auth.onAuthStateChange((event, session) => {
      const signedInUser = session?.user;
      if (event === 'PASSWORD_RECOVERY' && signedInUser?.app_metadata?.role === ADMIN_ROLE) {
        showAdminPasswordReset(signedInUser);
      } else if (signedInUser?.app_metadata?.role === ADMIN_ROLE) {
        setAdminAuthenticated(signedInUser);
        setTimeout(() => { void loadAdminData(); }, 0);
      } else if (signedInUser) {
        setTimeout(() => { void supabase.auth.signOut(); }, 0);
        setAdminMessage('هذا الحساب ليس لديه صلاحية إدارة زعتر.');
      } else {
        currentAdminUser = null;
        $('#admin-panel-view').hidden = true;
        $('#admin-reset-view').hidden = true;
        $('#admin-login-view').hidden = false;
      }
    });
    await refreshPublicMenu();
    const { data: sessionData } = await supabase.auth.getSession();
    const user = sessionData?.session?.user;
    const recoveryLink = typeof window.location?.href === 'string' && /type=recovery/i.test(window.location.href);
    if (user?.app_metadata?.role === ADMIN_ROLE && recoveryLink) {
      showAdminPasswordReset(user);
    } else if (user?.app_metadata?.role === ADMIN_ROLE) {
      setAdminAuthenticated(user);
      await loadAdminData();
    } else if (user) {
      await supabase.auth.signOut();
    }
    supabase.channel('za3tr-menu-live')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'menu_items' }, () => { void refreshPublicMenu(); })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'menu_categories' }, () => { void refreshPublicMenu(); })
      .subscribe();
    $('#admin-connection-note').textContent = 'اتصال قاعدة بيانات المطعم جاهز.';
  } catch (error) {
    console.error('Supabase initialization failed:', error);
    $('#admin-connection-note').textContent = 'تعذر الاتصال بـ Supabase. راجع رابط المشروع والمفتاح العام والاتصال بالإنترنت.';
  }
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
  if (categories.find((category) => category.id === selectedCategory)?.pending) {
    selectedCategory = 'all';
    renderCategories();
  }
  renderProducts();
});

$('#menu-grid').addEventListener('click', (event) => {
  const addButton = event.target.closest('[data-add]');
  if (addButton) {
    addToCart(addButton.dataset.add);
    return;
  }
  const details = event.target.closest('[data-details]');
  if (details) void openProductDetails(details.dataset.details);
});

$('#menu-grid').addEventListener('keydown', (event) => {
  if ((event.key === 'Enter' || event.key === ' ') && event.target.matches?.('[data-details]')) {
    event.preventDefault();
    void openProductDetails(event.target.dataset.details);
  }
});

$('#cart-items').addEventListener('click', (event) => {
  const remove = event.target.closest('[data-remove]');
  if (remove) {
    cart.delete(remove.dataset.remove);
    renderProducts();
    renderCart();
    track('remove_from_cart', { items: [{ item_id: remove.dataset.remove }] });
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
$('#close-product-modal').addEventListener('click', closeProductDetails);
$('#product-modal-overlay').addEventListener('click', (event) => { if (event.target === $('#product-modal-overlay')) closeProductDetails(); });
$('#product-detail-content').addEventListener('click', (event) => {
  const add = event.target.closest('[data-detail-add]');
  if (add) {
    addToCart(add.dataset.detailAdd);
    closeProductDetails();
    openCart();
    return;
  }
  const rating = event.target.closest('[data-rating]');
  if (rating) {
    selectedReviewRating = Number(rating.dataset.rating);
    $$('.rating-picker [data-rating]').forEach((button) => button.classList.toggle('rating-selected', Number(button.dataset.rating) <= selectedReviewRating));
  }
});
$('#product-detail-content').addEventListener('submit', (event) => {
  if (event.target.id === 'customer-review-form') void submitReview(event);
});

let brandLogoClicks = 0;
let brandLogoClickTimer = null;
$('#brand-logo').addEventListener('click', (event) => {
  brandLogoClicks += 1;
  clearTimeout(brandLogoClickTimer);
  if (brandLogoClicks >= 10) {
    event.preventDefault();
    brandLogoClicks = 0;
    showAdminLogin();
  } else {
    brandLogoClickTimer = setTimeout(() => { brandLogoClicks = 0; }, 2200);
  }
});
$('#close-admin-modal').addEventListener('click', closeAdmin);
$('#admin-overlay').addEventListener('click', (event) => { if (event.target === $('#admin-overlay')) closeAdmin(); });
$('#admin-login-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  if (!supabase) {
    setAdminMessage('فعّل Supabase أولًا من ملف src/config.js ثم نفّذ ملف الإعداد.');
    return;
  }
  const { data, error } = await supabase.auth.signInWithPassword({ email: $('#admin-email').value.trim(), password: $('#admin-password').value });
  if (error) {
    setAdminMessage('تعذر تسجيل الدخول. تحقق من البيانات أو صلاحية الحساب.');
    return;
  }
  if (data.user?.app_metadata?.role !== ADMIN_ROLE) {
    await supabase.auth.signOut();
    setAdminMessage('هذا الحساب لا يمتلك صلاحية الإدارة.');
    return;
  }
  setAdminAuthenticated(data.user);
  await loadAdminData();
});
$('#admin-forgot-password').addEventListener('click', async () => {
  if (!supabase) {
    setAdminMessage('فعّل Supabase أولًا لإرسال رابط استعادة كلمة المرور.');
    return;
  }
  const email = $('#admin-email').value.trim();
  if (!email) {
    setAdminMessage('اكتب البريد الإلكتروني أولًا.');
    return;
  }
  const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: window.location.href.split('#')[0] });
  setAdminMessage(error ? 'تعذر إرسال رابط الاستعادة. راجع إعدادات البريد في Supabase.' : 'لو البريد مسجل، هيوصلك رابط استعادة كلمة المرور.');
});
$('#admin-reset-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  if (!supabase || !currentAdminUser) return;
  const password = $('#admin-new-password').value;
  const confirmPassword = $('#admin-confirm-password').value;
  if (password.length < 8 || password !== confirmPassword) {
    setAdminMessage(password.length < 8 ? 'كلمة المرور يجب أن تكون ٨ أحرف على الأقل.' : 'كلمتا المرور غير متطابقتين.', '#admin-reset-message');
    return;
  }
  const { error } = await supabase.auth.updateUser({ password });
  if (error) {
    setAdminMessage('تعذر تحديث كلمة المرور. افتح رابط الاستعادة مرة أخرى أو تحقق من الإعدادات.', '#admin-reset-message');
    return;
  }
  $('#admin-reset-view').hidden = true;
  setAdminAuthenticated(currentAdminUser);
  await loadAdminData();
  setAdminMessage('تم تحديث كلمة المرور بنجاح.', '#admin-login-message');
});
$('#admin-logout').addEventListener('click', async () => {
  if (supabase) await supabase.auth.signOut();
  currentAdminUser = null;
  $('#admin-panel-view').hidden = true;
  $('#admin-reset-view').hidden = true;
  $('#admin-login-view').hidden = false;
  setAdminMessage('تم تسجيل الخروج.');
});
$('#admin-product-form').addEventListener('submit', (event) => void saveAdminProduct(event));
$('#admin-cancel-edit').addEventListener('click', resetAdminProductForm);
$('#admin-item-list').addEventListener('click', (event) => {
  const edit = event.target.closest('[data-edit-item]');
  const del = event.target.closest('[data-delete-item]');
  const move = event.target.closest('[data-move-item]');
  if (edit) editAdminProduct(edit.dataset.editItem);
  if (del) void deleteAdminProduct(del.dataset.deleteItem);
  if (move) void moveAdminProduct(move.dataset.moveItem, Number(move.dataset.direction));
});
$('#admin-category-form').addEventListener('submit', (event) => void saveAdminCategory(event));
$('#admin-category-list').addEventListener('click', (event) => {
  const edit = event.target.closest('[data-edit-category]');
  const del = event.target.closest('[data-delete-category]');
  if (edit) {
    const category = categories.find((item) => item.id === edit.dataset.editCategory);
    if (category) {
      $('#admin-category-id').value = category.id;
      $('#admin-category-label').value = category.label;
      $('#admin-category-pending').checked = Boolean(category.pending);
    }
  }
  if (del) void deleteAdminCategory(del.dataset.deleteCategory);
});
$('#admin-review-list').addEventListener('click', (event) => {
  const approve = event.target.closest('[data-approve-review]');
  const del = event.target.closest('[data-delete-review]');
  if (approve) void moderateReview(approve.dataset.approveReview, true);
  if (del) void moderateReview(del.dataset.deleteReview, false);
});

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
$$('a[href*="wa.me"]').forEach((button) => button.addEventListener('click', () => track('whatsapp_contact_click')));

document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') {
    if (!$('#product-modal-overlay').hidden) closeProductDetails();
    else if (!$('#admin-overlay').hidden) closeAdmin();
    else if (!$('#cart-overlay').hidden) closeCart();
  }
});

$('#year').textContent = new Date().getFullYear();
setupAnalytics();
renderCategories();
renderProducts();
renderCart();
observeReveals();
void initializeBackend();
