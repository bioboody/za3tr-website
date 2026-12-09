export function formatArabicNumber(value) {
  return new Intl.NumberFormat('ar-EG', { maximumFractionDigits: 0 }).format(value);
}

export function getOrderSummary(lines) {
  return {
    itemCount: lines.reduce((sum, line) => sum + line.quantity, 0),
    subtotal: lines.reduce((sum, line) => sum + line.product.price * line.quantity, 0),
  };
}

export function buildWhatsAppOrderMessage(lines, customer = {}) {
  const { name = '', address = '', notes = '' } = customer;
  const { subtotal } = getOrderSummary(lines);
  const rows = lines.map(({ product, quantity }) =>
    `• ${product.name} × ${formatArabicNumber(quantity)} = ${formatArabicNumber(product.price * quantity)} ج.م`,
  );

  return [
    'Hello ZA3TR, I would like to place an order through your website.',
    '',
    'أهلاً زعتر 👋',
    'عايز أأكد الطلب ده:',
    ...rows,
    `الإجمالي المبدئي: ${formatArabicNumber(subtotal)} ج.م`,
    name.trim() ? `الاسم: ${name.trim()}` : '',
    address.trim() ? `العنوان: ${address.trim()}` : '',
    notes.trim() ? `ملاحظات: ${notes.trim()}` : '',
    '',
    'من خلال موقع زعتر.',
  ].filter(Boolean).join('\n');
}

export function buildWhatsAppOrderUrl(lines, customer, phone) {
  const message = buildWhatsAppOrderMessage(lines, customer);
  return `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
}
