import React, { useMemo, useState } from 'react';
import { RATES as RATES_DEFAULT, calculateQuote, GIFTING_STAGES } from '../../lib/giftingQuote.ts';

const money = (cents) => `$${(cents / 100).toLocaleString('en-AU', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const when = (d) => new Date(d).toLocaleDateString('en-AU', { day: 'numeric', month: 'short' });
const ORDER_DONE = ['DELIVERED', 'CANCELLED', 'REFUNDED'];

async function postJson(url, body) {
  const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Update failed.');
  return data;
}

function Chip({ children, tone = '' }) {
  return <span className={`adminChip ${tone}`}>{children}</span>;
}

function detailValue(enquiry, label) {
  const row = (enquiry.details || []).find((r) => r[0] === label);
  return row ? row[1] : '';
}

function Calculator({ enquiry, onSaved, rates: ratesProp }) {
  const RATES = ratesProp || RATES_DEFAULT;
  const saved = enquiry.quote?.input;
  const qtyGuess = Number(detailValue(enquiry, 'Candles') || detailValue(enquiry, 'People')) || 24;
  const [form, setForm] = useState({
    quantity: saved?.quantity ?? qtyGuess,
    scent: saved?.scent ?? 'S0',
    label: saved?.label ?? 'L1',
    packaging: saved?.packaging ?? 'P0',
    packagingUnitDollars: saved?.packagingUnitCostCents ? saved.packagingUnitCostCents / 100 : '',
    extraUnitDollars: saved?.extraUnitCostCents ? saved.extraUnitCostCents / 100 : '',
    discountPercent: saved?.discountPercent ?? 0,
  });
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const input = {
    quantity: Number(form.quantity),
    scent: form.scent,
    label: form.label,
    packaging: form.packaging,
    packagingUnitCostCents: Math.round(Number(form.packagingUnitDollars || 0) * 100),
    extraUnitCostCents: Math.round(Number(form.extraUnitDollars || 0) * 100),
    discountPercent: Number(form.discountPercent) || 0,
  };
  const r = useMemo(() => calculateQuote(input, RATES), [JSON.stringify(input), JSON.stringify(RATES)]);
  const quoteOnly = RATES.packaging[form.packaging].unitCostCents === null;

  const save = async () => {
    setBusy(true);
    setMsg('');
    try {
      const data = await postJson('/api/admin/enquiries', { action: 'save-quote', enquiryId: enquiry.id, input });
      onSaved(data.enquiry);
      setMsg('Quote saved.');
    } catch (err) {
      setMsg(err.message);
    } finally {
      setBusy(false);
    }
  };

  const copy = async () => {
    const text = [
      `Quote for ${enquiry.name || 'your order'}`,
      `${input.quantity} candles at ${money(r.unitPriceCents)} = ${money(r.itemsCents)}`,
      r.designFeesCents ? `Design fees: ${money(r.designFeesCents)}` : null,
      r.discountCents ? `Discount: -${money(r.discountCents)}` : null,
      `Total: ${money(r.totalCents)} AUD`,
      `50% deposit to start: ${money(r.depositCents)}; balance ${money(r.balanceCents)} on delivery`,
      r.leadTimes.length ? `Lead time: ${r.leadTimes.join(', ')}` : null,
    ].filter(Boolean).join('\n');
    try { await navigator.clipboard.writeText(text); setMsg('Copied.'); } catch { setMsg('Copy failed.'); }
  };

  const select = (key, group) => (
    <select className="adminInput" value={form[key]} onChange={set(key)} style={{ width: '100%' }}>
      {Object.entries(group).map(([k, v]) => (
        <option key={k} value={k}>{k} · {v.label}{v.feeCents ? ` (+${money(v.feeCents)})` : ''}</option>
      ))}
    </select>
  );

  return (
    <div className="adminCalc">
      <h3 className="adminH3">Quote calculator</h3>
      <label>Candles<input className="adminInput" type="number" min="0" value={form.quantity} onChange={set('quantity')} style={{ width: '100%' }} /></label>
      <label>Scent{select('scent', RATES.scent)}</label>
      <label>Label{select('label', RATES.label)}</label>
      <label>Packaging{select('packaging', RATES.packaging)}</label>
      {quoteOnly && (
        <label>Packaging cost per candle ($)<input className="adminInput" type="number" min="0" step="0.01" value={form.packagingUnitDollars} onChange={set('packagingUnitDollars')} style={{ width: '100%' }} /></label>
      )}
      <label>Other cost per candle ($), e.g. postage or ribbon<input className="adminInput" type="number" min="0" step="0.01" value={form.extraUnitDollars} onChange={set('extraUnitDollars')} style={{ width: '100%' }} /></label>
      <label>Discount (%)<input className="adminInput" type="number" min="0" max="100" value={form.discountPercent} onChange={set('discountPercent')} style={{ width: '100%' }} /></label>

      <div className="adminCalcOut">
        <div><span>Price per candle</span><strong>{money(r.unitPriceCents)}</strong></div>
        <div><span>Candles</span><strong>{money(r.itemsCents)}</strong></div>
        <div><span>Design fees</span><strong>{money(r.designFeesCents)}</strong></div>
        {r.discountCents > 0 && <div><span>Discount</span><strong>-{money(r.discountCents)}</strong></div>}
        <div className="tot"><span>Total</span><strong>{money(r.totalCents)}</strong></div>
        <div><span>Deposit (50%)</span><strong>{money(r.depositCents)}</strong></div>
        <div><span>Gross margin</span><strong>{r.marginPercent}%</strong></div>
      </div>
      {r.warnings.map((w) => <p key={w} className="poErr" style={{ margin: '4px 0' }}>{w}</p>)}
      {enquiry.quote?.savedAt && <p className="adminNote">Last saved {when(enquiry.quote.savedAt)} at {money(enquiry.quote.result.totalCents)}.</p>}
      <div className="adminRowActions" style={{ marginTop: 8 }}>
        <button type="button" className="btn2 sm" disabled={busy} onClick={save}>Save quote</button>
        <button type="button" className="btn2 sm" onClick={copy}>Copy quote text</button>
        {msg && <span className="adminNote">{msg}</span>}
      </div>
    </div>
  );
}

function GiftingDetail({ enquiry, onUpdated, onDeleted, rates }) {
  const [by, setBy] = useState(() => { try { return localStorage.getItem('ah_admin_name') || ''; } catch { return ''; } });
  const [notes, setNotes] = useState(enquiry.notes || '');
  const [busy, setBusy] = useState(false);
  const stages = enquiry.stages || {};

  const run = async (body) => {
    setBusy(true);
    try {
      const data = await postJson('/api/admin/enquiries', { enquiryId: enquiry.id, ...body });
      onUpdated(data.enquiry);
    } catch (err) {
      alert(err.message);
    } finally {
      setBusy(false);
    }
  };
  const rememberName = (v) => { setBy(v); try { localStorage.setItem('ah_admin_name', v); } catch {} };

  return (
    <div className="adminSplit">
      <div>
        <h3 className="adminH3">Request</h3>
        <div className="adminItems" style={{ display: 'grid', gap: 4 }}>
          {(enquiry.details || []).map(([label, value], i) => <span key={i}><strong>{label}:</strong> {value}</span>)}
          {!enquiry.emailSent && <span className="poErr">The inbox email was not sent for this one.</span>}
        </div>

        <h3 className="adminH3" style={{ marginTop: 20 }}>Stages</h3>
        <label className="adminNote" style={{ display: 'block', marginBottom: 6 }}>
          Your name (recorded when you tick a stage)
          <input className="adminInput" value={by} onChange={(e) => rememberName(e.target.value)} style={{ display: 'block', width: 200 }} />
        </label>
        <div className="adminStages">
          {GIFTING_STAGES.map((s) => {
            const done = stages[s.key];
            return (
              <label key={s.key} className={done ? 'done' : ''}>
                <input type="checkbox" checked={!!done} disabled={busy} onChange={(e) => run({ action: 'set-stage', stage: s.key, done: e.target.checked, by })} />
                <span>{s.label}</span>
                {done && <em>{when(done.at)}{done.by ? ` · ${done.by}` : ''}</em>}
              </label>
            );
          })}
        </div>
        <p className="adminNote">Ticking a stage records it. Customer emails with a preview come next.</p>

        <h3 className="adminH3" style={{ marginTop: 20 }}>Internal note</h3>
        <textarea className="adminInput" rows={3} style={{ width: '100%', padding: 10 }} value={notes} onChange={(e) => setNotes(e.target.value)} />
        <div style={{ marginTop: 6 }}><button type="button" className="btn2 sm" disabled={busy} onClick={() => run({ action: 'save-notes', notes })}>Save note</button></div>
        <p style={{ marginTop: 12 }}><a href={`mailto:${enquiry.email}?subject=${encodeURIComponent('Re: ' + enquiry.summary)}`}>Email {enquiry.email}</a></p>
        <div className="adminRowActions" style={{ marginTop: 14 }}>
          {enquiry.status === 'CANCELLED'
            ? <button type="button" className="btn2 sm" disabled={busy} onClick={() => run({ action: 'set-status', status: 'IN_PROGRESS' })}>Reopen order</button>
            : <button type="button" className="btn2 sm" disabled={busy} onClick={() => { if (window.confirm('Cancel this gifting order? It stays in the list as Cancelled.')) run({ action: 'set-status', status: 'CANCELLED' }); }}>Cancel order</button>}
          <button type="button" className="btn2 sm" style={{ color: '#a33' }} disabled={busy} onClick={async () => {
            if (!window.confirm('Delete this gifting order permanently? This cannot be undone.')) return;
            setBusy(true);
            try { await postJson('/api/admin/enquiries', { action: 'delete-enquiry', enquiryId: enquiry.id }); onDeleted(enquiry.id); } catch (err) { alert(err.message); setBusy(false); }
          }}>Delete order</button>
        </div>
      </div>
      <Calculator enquiry={enquiry} onSaved={onUpdated} rates={rates} />
    </div>
  );
}

function AddressFields({ value, onChange }) {
  const f = (k, label, w) => (
    <label className="adminField" style={{ gridColumn: w }}>{label}
      <input className="adminInput" value={value[k] || ''} onChange={(e) => onChange({ ...value, [k]: e.target.value })} style={{ width: '100%' }} />
    </label>
  );
  return (
    <div className="adminAddr">
      {f('recipientName', 'Recipient', 'span 3')}
      {f('line1', 'Address line 1', 'span 2')}
      {f('line2', 'Line 2 (optional)')}
      {f('suburb', 'Suburb')}
      {f('state', 'State')}
      {f('postcode', 'Postcode')}
    </div>
  );
}

function FeeEditor({ order, feeSettings, onUpdated }) {
  const pay = order.payment;
  const gross = pay?.amountCents ?? order.totalCents;
  const fee = pay?.feeCents ?? 0;
  const guessPct = gross > 0 ? Math.max(0, ((fee - (feeSettings?.fixedCents || 0)) / gross) * 100) : feeSettings?.percent ?? 1.75;
  const [percent, setPercent] = useState(String(Math.round(guessPct * 100) / 100));
  const [fixed, setFixed] = useState(String((feeSettings?.fixedCents ?? 30) / 100));
  const [busy, setBusy] = useState(false);
  if (!pay) return <p className="adminNote">No payment recorded.</p>;
  const save = async () => {
    setBusy(true);
    try {
      const data = await postJson('/api/admin/orders', { action: 'set-fee', orderId: order.id, percent: Number(percent), fixedCents: Math.round(Number(fixed || 0) * 100) });
      onUpdated({ ...order, payment: { ...order.payment, feeCents: data.payment.feeCents } });
    } catch (err) { alert(err.message); } finally { setBusy(false); }
  };
  return (
    <div>
      <div className="adminCalcOut" style={{ maxWidth: 320 }}>
        <div><span>Paid ({pay.method})</span><strong>{money(gross)}</strong></div>
        <div><span>Transaction fee</span><strong>-{money(fee)}</strong></div>
        <div className="tot"><span>You receive</span><strong>{money(gross - fee)}</strong></div>
      </div>
      <div className="adminRowActions" style={{ marginTop: 8 }}>
        <label className="adminNote">Fee %<input className="adminInput" type="number" step="0.01" min="0" value={percent} onChange={(e) => setPercent(e.target.value)} style={{ width: 80, marginLeft: 6 }} /></label>
        <label className="adminNote">+ fixed $<input className="adminInput" type="number" step="0.01" min="0" value={fixed} onChange={(e) => setFixed(e.target.value)} style={{ width: 80, marginLeft: 6 }} /></label>
        <button type="button" className="btn2 sm" disabled={busy} onClick={save}>Update fee</button>
      </div>
    </div>
  );
}

function DropSaleDetail({ order, onUpdated, onDeleted, feeSettings }) {
  const [tracking, setTracking] = useState(order.trackingNumber || '');
  const [note, setNote] = useState(order.note || '');
  const [addr, setAddr] = useState(order.deliveryAddress || { recipientName: order.customer?.name || '', state: 'VIC' });
  const [busy, setBusy] = useState(false);
  const [pickup, setPickup] = useState('');
  const [mailMsg, setMailMsg] = useState('');
  const isPickup = order.deliveryMethod === 'PICKUP';
  const run = async (body) => {
    setBusy(true);
    try {
      const data = await postJson('/api/admin/orders', { orderId: order.id, ...body });
      onUpdated({ ...order, ...data.order });
      if (data.email) setMailMsg(data.email.sent ? 'Customer emailed.' : data.email.skipped ? 'Customer not emailed.' : `Status saved, but the email did not send: ${data.email.error || 'unknown error'}`);
    } catch (err) {
      alert(err.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="adminSplit">
      <div>
        <div className="adminItems" style={{ display: 'grid', gap: 4, maxWidth: 'none' }}>
          <span><strong>Customer:</strong> {order.customer?.name ? `${order.customer.name}, ` : ''}{order.customer?.email}</span>
          {order.items.map((it, i) => <span key={i}><strong>{it.quantity}×</strong> {it.product.name}</span>)}
          <span><strong>Total:</strong> {money(order.totalCents)} {order.currency} ({order.deliveryMethod === 'PICKUP' ? 'pickup' : 'delivery'})</span>
        </div>
        <h3 className="adminH3" style={{ marginTop: 16 }}>Fulfilment</h3>
        {isPickup ? (
          <>
            <textarea className="adminInput" rows={3} style={{ width: '100%', padding: 10 }} placeholder="Pickup point, day and time, e.g. Flinders St Station, Fri 19 Dec, 5 to 7pm" value={pickup} onChange={(e) => setPickup(e.target.value)} />
            <div className="adminRowActions" style={{ marginTop: 6 }}>
              <button type="button" className="btn2 sm" disabled={busy} onClick={() => run({ action: 'mark-ready', pickupDetails: pickup })}>Mark ready for pickup (emails customer)</button>
              <button type="button" className="btn2 sm" disabled={busy} onClick={() => run({ action: 'mark-delivered' })}>Mark collected</button>
            </div>
          </>
        ) : (
          <div className="adminRowActions">
            <input className="adminInput" placeholder="Tracking #" value={tracking} onChange={(e) => setTracking(e.target.value)} style={{ width: 160 }} />
            <button type="button" className="btn2 sm" disabled={busy} onClick={() => run({ action: 'mark-shipped', trackingNumber: tracking })}>Mark shipped (emails customer)</button>
            <button type="button" className="btn2 sm" disabled={busy} onClick={() => run({ action: 'mark-delivered' })}>Mark delivered</button>
          </div>
        )}
        {mailMsg ? <p className="adminNote" style={{ marginTop: 6 }}>{mailMsg}</p> : null}
        <h3 className="adminH3" style={{ marginTop: 16 }}>Delivery address</h3>
        <AddressFields value={addr} onChange={setAddr} />
        <h3 className="adminH3" style={{ marginTop: 16 }}>Internal note</h3>
        <textarea className="adminInput" rows={3} style={{ width: '100%', padding: 10 }} value={note} onChange={(e) => setNote(e.target.value)} />
        <div className="adminRowActions" style={{ marginTop: 6 }}>
          <button type="button" className="btn2 sm" disabled={busy} onClick={() => run({ action: 'save-details', note, address: addr })}>Save address and note</button>
          <button type="button" className="btn2 sm" disabled={busy} style={{ color: '#C4361F', borderColor: '#C4361F' }} onClick={async () => {
            if (!window.confirm(`Permanently delete order ${order.orderNumber}? This removes the order and its payment record and can't be undone. Stock goes back on sale.`)) return;
            setBusy(true);
            try { await postJson('/api/admin/orders', { action: 'delete-order', orderId: order.id }); onDeleted(order.id); } catch (err) { alert(err.message); setBusy(false); }
          }}>Delete order</button>
        </div>
      </div>
      <div className="adminCalc">
        <h3 className="adminH3">Payment</h3>
        <FeeEditor order={order} feeSettings={feeSettings} onUpdated={onUpdated} />
      </div>
    </div>
  );
}

function NewOrderForm({ products, feeSettings, onCreated, onClose }) {
  const first = products[0];
  const [f, setF] = useState({
    email: '', name: '', productId: first?.id || '', quantity: 1,
    unitPrice: first ? first.priceCents / 100 : 0, deliveryMethod: 'PICKUP', deliveryFee: 10.2,
    paymentMethod: 'BANK', feePercent: String(feeSettings.percent), feeFixed: String(feeSettings.fixedCents / 100), note: '',
  });
  const [addr, setAddr] = useState({ state: 'VIC' });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));
  const pickProduct = (e) => {
    const p = products.find((x) => x.id === e.target.value);
    setF((x) => ({ ...x, productId: e.target.value, unitPrice: p ? p.priceCents / 100 : x.unitPrice }));
  };
  const total = Math.round(Number(f.unitPrice) * 100) * Number(f.quantity || 0) + (f.deliveryMethod === 'DELIVERY' ? Math.round(Number(f.deliveryFee) * 100) : 0);
  const fee = f.paymentMethod === 'CASH' ? 0 : Math.round((total * Number(f.feePercent || 0)) / 100) + Math.round(Number(f.feeFixed || 0) * 100);

  const submit = async () => {
    setBusy(true); setErr('');
    try {
      await postJson('/api/admin/orders', {
        action: 'create-manual', orderId: 'new', email: f.email, name: f.name, productId: f.productId, quantity: Number(f.quantity),
        unitPriceCents: Math.round(Number(f.unitPrice) * 100), deliveryMethod: f.deliveryMethod, deliveryFeeCents: Math.round(Number(f.deliveryFee) * 100),
        paymentMethod: f.paymentMethod, feePercent: f.feePercent, feeFixedCents: Math.round(Number(f.feeFixed || 0) * 100), note: f.note,
        address: { ...addr, recipientName: addr.recipientName || f.name },
      });
      onCreated();
    } catch (e) { setErr(e.message); } finally { setBusy(false); }
  };

  return (
    <div className="adminPanel">
      <div className="adminPanelHead"><h3>New manual order</h3><button type="button" className="btn2 sm" onClick={onClose}>Close</button></div>
      {products.length === 0 && <p className="poErr">No products found. Run the seed or add a product first.</p>}
      <div className="adminAddr">
        <label className="adminField">Customer email<input className="adminInput" type="email" value={f.email} onChange={set('email')} style={{ width: '100%' }} /></label>
        <label className="adminField">Customer name<input className="adminInput" value={f.name} onChange={set('name')} style={{ width: '100%' }} /></label>
        <label className="adminField">Product
          <select className="adminInput" value={f.productId} onChange={pickProduct} style={{ width: '100%' }}>{products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
        </label>
        <label className="adminField">Quantity<input className="adminInput" type="number" min="1" value={f.quantity} onChange={set('quantity')} style={{ width: '100%' }} /></label>
        <label className="adminField">Price each ($)<input className="adminInput" type="number" min="0" step="0.01" value={f.unitPrice} onChange={set('unitPrice')} style={{ width: '100%' }} /></label>
        <label className="adminField">Delivery
          <select className="adminInput" value={f.deliveryMethod} onChange={set('deliveryMethod')} style={{ width: '100%' }}><option value="PICKUP">Pickup</option><option value="DELIVERY">Delivery</option></select>
        </label>
        {f.deliveryMethod === 'DELIVERY' && <label className="adminField">Delivery fee ($)<input className="adminInput" type="number" min="0" step="0.01" value={f.deliveryFee} onChange={set('deliveryFee')} style={{ width: '100%' }} /></label>}
        <label className="adminField">Paid by
          <select className="adminInput" value={f.paymentMethod} onChange={set('paymentMethod')} style={{ width: '100%' }}><option value="BANK">Bank transfer</option><option value="CASH">Cash</option><option value="OTHER">Other</option></select>
        </label>
        <label className="adminField">Fee %<input className="adminInput" type="number" min="0" step="0.01" value={f.feePercent} onChange={set('feePercent')} style={{ width: '100%' }} /></label>
        <label className="adminField">Fixed fee ($)<input className="adminInput" type="number" min="0" step="0.01" value={f.feeFixed} onChange={set('feeFixed')} style={{ width: '100%' }} /></label>
      </div>
      {f.deliveryMethod === 'DELIVERY' && (<><h3 className="adminH3" style={{ marginTop: 14 }}>Delivery address</h3><AddressFields value={addr} onChange={setAddr} /></>)}
      <label className="adminField" style={{ marginTop: 12 }}>Internal note<textarea className="adminInput" rows={2} style={{ width: '100%', padding: 10 }} value={f.note} onChange={set('note')} /></label>
      <div className="adminCalcOut" style={{ maxWidth: 320, marginTop: 12 }}>
        <div><span>Total</span><strong>{money(total)}</strong></div>
        <div><span>Fee</span><strong>-{money(fee)}</strong></div>
        <div className="tot"><span>You receive</span><strong>{money(total - fee)}</strong></div>
      </div>
      {err && <p className="poErr">{err}</p>}
      <div style={{ marginTop: 10 }}><button type="button" className="btn2 sm" disabled={busy} onClick={submit}>Create order</button></div>
    </div>
  );
}

function NewGiftingForm({ onCreated, onClose }) {
  const [f, setF] = useState({ name: '', email: '', quantity: 24, occasion: '', neededBy: '', notes: '' });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));
  const submit = async () => {
    setBusy(true); setErr('');
    try {
      const data = await postJson('/api/admin/enquiries', { action: 'create-manual', enquiryId: 'new', ...f, quantity: Number(f.quantity) });
      onCreated(data.enquiry);
    } catch (e) { setErr(e.message); } finally { setBusy(false); }
  };
  return (
    <div className="adminPanel">
      <div className="adminPanelHead"><h3>New gifting order</h3><button type="button" className="btn2 sm" onClick={onClose}>Close</button></div>
      <div className="adminAddr">
        <label className="adminField">Name or business<input className="adminInput" value={f.name} onChange={set('name')} style={{ width: '100%' }} /></label>
        <label className="adminField">Email<input className="adminInput" type="email" value={f.email} onChange={set('email')} style={{ width: '100%' }} /></label>
        <label className="adminField">Candles<input className="adminInput" type="number" min="0" value={f.quantity} onChange={set('quantity')} style={{ width: '100%' }} /></label>
        <label className="adminField">Occasion<input className="adminInput" value={f.occasion} onChange={set('occasion')} style={{ width: '100%' }} /></label>
        <label className="adminField">Needed by<input className="adminInput" value={f.neededBy} onChange={set('neededBy')} style={{ width: '100%' }} /></label>
      </div>
      <label className="adminField" style={{ marginTop: 10 }}>Notes<textarea className="adminInput" rows={2} style={{ width: '100%', padding: 10 }} value={f.notes} onChange={set('notes')} /></label>
      {err && <p className="poErr">{err}</p>}
      <div style={{ marginTop: 10 }}><button type="button" className="btn2 sm" disabled={busy} onClick={submit}>Create and open</button></div>
    </div>
  );
}

function FeeDefaults({ feeSettings, setFeeSettings }) {
  const [percent, setPercent] = useState(String(feeSettings.percent));
  const [fixed, setFixed] = useState(String(feeSettings.fixedCents / 100));
  const [msg, setMsg] = useState('');
  const save = async () => {
    try {
      const data = await postJson('/api/admin/orders', { action: 'save-fee-defaults', orderId: 'settings', percent: Number(percent), fixedCents: Math.round(Number(fixed || 0) * 100) });
      setFeeSettings(data.feeSettings);
      setMsg('Saved. New orders use this fee.');
    } catch (err) { setMsg(err.message); }
  };
  return (
    <div className="adminRowActions" style={{ margin: '0 0 14px' }}>
      <span className="adminNote">Default payment fee:</span>
      <input className="adminInput" type="number" step="0.01" min="0" value={percent} onChange={(e) => setPercent(e.target.value)} style={{ width: 80 }} /><span className="adminNote">% +</span>
      <input className="adminInput" type="number" step="0.01" min="0" value={fixed} onChange={(e) => setFixed(e.target.value)} style={{ width: 80 }} /><span className="adminNote">$</span>
      <button type="button" className="btn2 sm" onClick={save}>Save default</button>
      {msg && <span className="adminNote">{msg}</span>}
    </div>
  );
}

export default function OrdersBoard({ orders, enquiries, setOrders, setEnquiries, orderChip, StatusChip, products = [], feeSettings = { percent: 1.75, fixedCents: 30 }, setFeeSettings = () => {}, reload = () => {}, rates }) {
  const [creating, setCreating] = useState(false);
  const [creatingGift, setCreatingGift] = useState(false);
  const [filter, setFilter] = useState('all');
  const [q, setQ] = useState('');
  const [openKey, setOpenKey] = useState(null);

  const rows = useMemo(() => {
    const o = orders.map((x) => ({
      key: `o:${x.id}`, kind: 'order', ref: x.orderNumber, who: x.customer?.email || '', type: 'Drop sale',
      status: x.status, total: money(x.totalCents), date: x.createdAt, needs: x.status === 'PAID' || x.status === 'PENDING_PAYMENT',
      done: ORDER_DONE.includes(x.status), raw: x,
    }));
    const g = enquiries.filter((x) => x.kind === 'quote').map((x) => ({
      key: `g:${x.id}`, kind: 'gifting', ref: x.name || x.email, who: x.email, type: 'Gifting',
      status: x.status, total: x.quote ? money(x.quote.result.totalCents) : '-', date: x.createdAt,
      needs: x.status === 'NEW' || x.status === 'IN_PROGRESS', done: x.status === 'CLOSED' || x.status === 'CANCELLED' || !!x.stages?.balance_paid, raw: x,
    }));
    return [...o, ...g].sort((a, b) => new Date(b.date) - new Date(a.date));
  }, [orders, enquiries]);

  const counts = {
    all: rows.length,
    needs: rows.filter((r) => r.needs).length,
    order: rows.filter((r) => r.kind === 'order').length,
    gifting: rows.filter((r) => r.kind === 'gifting').length,
    done: rows.filter((r) => r.done).length,
  };
  const shown = rows.filter((r) => {
    if (filter === 'needs' && !r.needs) return false;
    if (filter === 'order' && r.kind !== 'order') return false;
    if (filter === 'gifting' && r.kind !== 'gifting') return false;
    if (filter === 'done' && !r.done) return false;
    const hay = `${r.ref} ${r.who} ${r.type} ${r.status}`.toLowerCase();
    return !q || hay.includes(q.toLowerCase());
  });
  const open = rows.find((r) => r.key === openKey);

  const updOrder = (u) => setOrders((p) => p.map((x) => (x.id === u.id ? { ...x, ...u } : x)));
  const updEnq = (u) => setEnquiries((p) => p.map((x) => (x.id === u.id ? { ...x, ...u } : x)));
  const chips = [['all', 'All'], ['needs', 'Needs action'], ['order', 'Drop sale'], ['gifting', 'Gifting'], ['done', 'Done']];

  return (
    <div className="adminSection">
      <div className="adminSecHead"><h2>Orders</h2><span className="adminCount">{rows.length} total</span><button type="button" className="btn2 sm" onClick={() => { setCreating(true); setCreatingGift(false); setOpenKey(null); }}>New manual order</button><button type="button" className="btn2 sm" onClick={() => { setCreatingGift(true); setCreating(false); setOpenKey(null); }}>New gifting order</button></div>
      <FeeDefaults feeSettings={feeSettings} setFeeSettings={setFeeSettings} />
      {creatingGift && <NewGiftingForm onClose={() => setCreatingGift(false)} onCreated={(enq) => { setCreatingGift(false); setEnquiries((p) => [enq, ...p]); setOpenKey(`g:${enq.id}`); }} />}
      {creating && <NewOrderForm products={products} feeSettings={feeSettings} onClose={() => setCreating(false)} onCreated={() => { setCreating(false); reload(); }} />}
      <div className="adminFilters">
        {chips.map(([k, label]) => (
          <button key={k} type="button" className={`adminFilter${filter === k ? ' on' : ''}`} onClick={() => setFilter(k)}>{label} ({counts[k]})</button>
        ))}
        <input className="adminInput" placeholder="Search name, email, order number" value={q} onChange={(e) => setQ(e.target.value)} style={{ flex: 1, minWidth: 200 }} />
      </div>

      {open && (
        <div className="adminPanel">
          <div className="adminPanelHead">
            <h3>{open.kind === 'order' ? `Order ${open.ref}` : `Gifting: ${open.ref}`}</h3>
            <button type="button" className="btn2 sm" onClick={() => setOpenKey(null)}>Close</button>
          </div>
          {open.kind === 'order'
            ? <DropSaleDetail key={open.raw.id} order={open.raw} onUpdated={updOrder} onDeleted={(id) => { setOpenKey(null); setOrders((p) => p.filter((x) => x.id !== id)); }} feeSettings={feeSettings} />
            : <GiftingDetail key={open.raw.id} enquiry={open.raw} onUpdated={updEnq} rates={rates} onDeleted={(id) => { setOpenKey(null); setEnquiries((p) => p.filter((x) => x.id !== id)); }} />}
        </div>
      )}

      <div className="adminTableWrap">
        <table className="adminTable">
          <thead><tr><th>Order</th><th>Customer</th><th>Type</th><th>Status</th><th>Total</th><th>Date</th></tr></thead>
          <tbody>
            {shown.map((r) => (
              <tr key={r.key} className="adminClick" onClick={() => { setCreating(false); setCreatingGift(false); setOpenKey(r.key === openKey ? null : r.key); }}>
                <td><strong>{r.ref}</strong></td>
                <td>{r.who}</td>
                <td><Chip tone={r.kind === 'gifting' ? 'shipped' : 'paid'}>{r.type}</Chip></td>
                <td>{r.kind === 'order' ? <StatusChip status={r.status} map={orderChip} /> : <Chip>{r.status.replace('_', ' ')}</Chip>}</td>
                <td>{r.total}</td>
                <td>{when(r.date)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {shown.length === 0 && <div className="adminEmpty">Nothing here yet. Use New manual order or New gifting order above, or send a test from the site's gifting form.</div>}
      </div>
    </div>
  );
}
