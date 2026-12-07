// Tiny cart store, kept in localStorage and shared by every island via events.
// A bag holds quantities per product: { items: { shrine: 2, floating: 1 } }.
// The old shape { qty } meant the Shrine only and is still read and written.
const KEY = 'ajerhaus.cart.v1';
export const CART_EVENT = 'ah:cart';
const IDS = ['shrine', 'floating'];
const clamp = (n) => (Number.isInteger(n) && n > 0 ? Math.min(n, 12) : 0);

function load() {
  const items = { shrine: 0, floating: 0 };
  try {
    const c = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (c && c.items && typeof c.items === 'object') IDS.forEach((k) => { items[k] = clamp(c.items[k]); });
    else if (c) items.shrine = clamp(c.qty);
  } catch (e) { /* storage unavailable */ }
  return items;
}

export function readCart() {
  const items = load();
  return { id: 'shrine', qty: items.shrine, items };
}
export function writeCart(c) {
  const items = load();
  if (c && c.items) IDS.forEach((k) => { if (k in c.items) items[k] = clamp(c.items[k]); });
  else if (c && 'qty' in c) items.shrine = clamp(c.qty);
  try { localStorage.setItem(KEY, JSON.stringify({ items })); } catch (e) { /* ignore */ }
  window.dispatchEvent(new CustomEvent(CART_EVENT, { detail: { items, qty: items.shrine } }));
}
export function addToCart(qty, open = true) {
  const c = readCart();
  writeCart({ items: { shrine: Math.min(12, c.qty + qty) } });
  if (open) window.dispatchEvent(new Event('ah:cart-open'));
}
