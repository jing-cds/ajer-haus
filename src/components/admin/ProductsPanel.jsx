import React, { useEffect, useState } from 'react';
import { PLACE_BY_SLUG } from '../../lib/siteContent.ts';
import { PlaceText, FloatingText } from './WebsiteText.jsx';

async function call(body, method = 'POST') {
  const res = await fetch('/api/admin/products', { method, headers: { 'Content-Type': 'application/json' }, body: method === 'POST' ? JSON.stringify(body) : undefined });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Request failed.');
  return data;
}

const CATS = [['place', 'Place Collection'], ['floating', 'Floating candles'], ['moulded', 'Moulded candles']];

function ProductRow({ product, onSaved, renderBatches, textCtx }) {
  const [f, setF] = useState({ name: product.name, tagline: product.tagline || '', description: product.description || '', price: product.priceCents / 100, isActive: product.isActive, category: product.category || 'place' });
  const [msg, setMsg] = useState('');
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }));
  const save = async () => {
    try {
      const data = await call({ action: 'save', productId: product.id, name: f.name, tagline: f.tagline, description: f.description, priceCents: Math.round(Number(f.price) * 100), isActive: f.isActive, category: f.category });
      onSaved(data.product); setMsg('Saved.');
    } catch (e) { setMsg(e.message); }
  };
  return (
    <div className="adminPanel" style={{ margin: '0 0 14px' }}>
      <div className="adminPanelHead"><h3>{product.name} <span className="adminNote">{product.sku}</span></h3><label className="adminNote"><input type="checkbox" checked={f.isActive} onChange={set('isActive')} /> Active</label></div>
      <div className="adminAddr">
        <label className="adminField">Name<input className="adminInput" value={f.name} onChange={set('name')} style={{ width: '100%' }} /></label>
        <label className="adminField">Tagline<input className="adminInput" value={f.tagline} onChange={set('tagline')} style={{ width: '100%' }} /></label>
        <label className="adminField">Category
          <select className="adminInput" value={f.category} onChange={set('category')} style={{ width: '100%' }}>{CATS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
        </label>
        <label className="adminField">Price ($, charged at checkout)<input className="adminInput" type="number" min="0" step="0.01" value={f.price} onChange={set('price')} style={{ width: '100%' }} /></label>
      </div>
      <label className="adminField" style={{ marginTop: 10 }}>Description<textarea className="adminInput" rows={3} style={{ width: '100%', padding: 10 }} value={f.description} onChange={set('description')} /></label>
      <div className="adminRowActions" style={{ marginTop: 8 }}><button type="button" className="btn2 sm" onClick={save}>Save product</button>{msg && <span className="adminNote">{msg}</span>}</div>
      {renderBatches && renderBatches(product)}
      {PLACE_BY_SLUG[product.slug] && <PlaceText placeId={PLACE_BY_SLUG[product.slug]} ctx={textCtx} />}
    </div>
  );
}

export default function ProductsPanel({ onChanged, renderBatches, textCtx }) {
  const [products, setProducts] = useState([]);
  const [err, setErr] = useState('');
  const [adding, setAdding] = useState(false);
  const [n, setN] = useState({ name: '', sku: '', slug: '', price: 26, category: 'place' });

  const load = async () => {
    try { setProducts((await (await fetch('/api/admin/products')).json()).products || []); } catch (e) { setErr(e.message); }
  };
  useEffect(() => { load(); }, []);
  const create = async () => {
    setErr('');
    try {
      await call({ action: 'create', productId: 'new', name: n.name, sku: n.sku, slug: n.slug, priceCents: Math.round(Number(n.price) * 100), category: n.category });
      setAdding(false); setN({ name: '', sku: '', slug: '', price: 26, category: 'place' }); await load(); onChanged?.();
    } catch (e) { setErr(e.message); }
  };
  return (
    <div className="adminSection">
      <div className="adminSecHead"><h2>Products &amp; batches</h2><span className="adminCount">{products.length} total</span><button type="button" className="btn2 sm" onClick={() => setAdding((v) => !v)}>{adding ? 'Close' : 'New product'}</button></div>
      <p className="adminNote">The price here is what Stripe charges. The $26 shown on the website is typed into the page, so change both together for now.</p>
      {adding && (
        <div className="adminPanel">
          <div className="adminAddr">
            <label className="adminField">Name<input className="adminInput" value={n.name} onChange={(e) => setN({ ...n, name: e.target.value })} style={{ width: '100%' }} /></label>
            <label className="adminField">SKU<input className="adminInput" value={n.sku} onChange={(e) => setN({ ...n, sku: e.target.value })} placeholder="AH-P02" style={{ width: '100%' }} /></label>
            <label className="adminField">Slug (optional)<input className="adminInput" value={n.slug} onChange={(e) => setN({ ...n, slug: e.target.value })} style={{ width: '100%' }} /></label>
            <label className="adminField">Category
              <select className="adminInput" value={n.category} onChange={(e) => setN({ ...n, category: e.target.value })} style={{ width: '100%' }}>{CATS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
            </label>
            <label className="adminField">Price ($)<input className="adminInput" type="number" min="0" step="0.01" value={n.price} onChange={(e) => setN({ ...n, price: e.target.value })} style={{ width: '100%' }} /></label>
          </div>
          <div style={{ marginTop: 10 }}><button type="button" className="btn2 sm" onClick={create}>Create product</button></div>
        </div>
      )}
      {err && <p className="poErr">{err}</p>}
      {CATS.map(([cat, label]) => {
        const list = products.filter((p) => (p.category || 'place') === cat);
        if (!list.length && cat !== 'floating') return null;
        return (
          <div key={cat} style={{ marginBottom: 22 }}>
            <h3 className="adminH3">{label} <span className="adminCount">{list.length}</span></h3>
            {cat === 'floating' && <FloatingText ctx={textCtx} />}
            {cat === 'floating' && list.length === 0 && <div className="adminEmpty">No floating candle products yet. Create one with New product and choose the category.</div>}
            {list.map((p) => <ProductRow key={p.id} product={p} renderBatches={renderBatches} textCtx={textCtx} onSaved={(u) => setProducts((l) => l.map((x) => (x.id === u.id ? { ...x, ...u } : x)))} />)}
          </div>
        );
      })}
      {products.length === 0 && <div className="adminEmpty">No products yet. Run the seed or create one.</div>}
    </div>
  );
}
