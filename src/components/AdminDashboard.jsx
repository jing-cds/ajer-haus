import React, { useEffect, useState } from 'react';
import OrdersBoard from './admin/OrdersBoard.jsx';
import { useSiteText, GiftingText } from './admin/WebsiteText.jsx';
import ProductsPanel from './admin/ProductsPanel.jsx';
import { RatesEditor, TiersEditor } from './admin/DesignServices.jsx';

const money = (cents, currency = 'AUD') => `$${(cents / 100).toFixed(2)} ${currency}`;

// Kept in sync with prisma/schema.prisma's BatchStatus/OrderStatus by
// tests/lib/statusChips.test.ts, which cross-checks these keys against the
// real Prisma enums, importing @prisma/client itself isn't safe here,
// since this component is bundled for the browser and the generated client
// pulls in Node-only query-engine bindings.
export const BATCH_CHIP = {
  UPCOMING: 'pending',
  LIVE: 'live',
  SOLD_OUT: 'sold',
  ARCHIVED: 'archived',
};
export const ORDER_CHIP = {
  PENDING_PAYMENT: 'pending',
  PAID: 'paid',
  PACKED: 'shipped',
  OUT_FOR_DELIVERY: 'shipped',
  DELIVERED: 'delivered',
  CANCELLED: 'cancelled',
  REFUNDED: 'cancelled',
};

function StatusChip({ status, map }) {
  // Falls back to the dashed/muted "archived" look, not "pending", an
  // unrecognized status should read as unknown, not as if it's waiting.
  const cls = map[status] || 'archived';
  return <span className={`adminChip ${cls}`}>{status.replace(/_/g, ' ')}</span>;
}

function AdminBar({ onLogout }) {
  return (
    <div className="adminBar">
      <div className="adminBarIn">
        <div className="adminBarL">
          <a href="/" aria-label="Ajer Haus, home"><img src="/logo.png" alt="Ajer Haus" /></a>
          <span className="eyebrow">Admin</span>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <a className="btn2 sm" href="/" target="_blank" rel="noopener">View shopfront</a>
          {onLogout && <button type="button" className="btn2 sm" onClick={onLogout}>Log out</button>}
        </div>
      </div>
    </div>
  );
}

function LoginForm({ onLoggedIn }) {
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const res = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        // Read the field itself: browser autofill can fill it without React noticing.
        body: JSON.stringify({ password: String(new FormData(e.currentTarget).get('password') || password) }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Login failed.');
      onLoggedIn();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="adminMain">
      <AdminBar />
      <div className="adminWrap" style={{ display: 'flex', justifyContent: 'center' }}>
        <form onSubmit={submit} className="poForm" style={{ maxWidth: 360, width: '100%', marginTop: 48 }}>
          <div className="eyebrow">Admin login</div>
          <h3 style={{ margin: 0 }}>Sign in</h3>
          <div className="poRow">
            <label htmlFor="admin-pw">Password</label>
            <input id="admin-pw" name="password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
          </div>
          {error && <p className="poErr">{error}</p>}
          <button type="submit" className="btn" disabled={busy}>{busy ? 'Checking…' : 'Log in'}</button>
        </form>
      </div>
    </div>
  );
}

function BatchRow({ batch, onUpdated, hideProduct }) {
  const [totalUnits, setTotalUnits] = useState(batch.totalUnits);
  const [code, setCode] = useState(batch.batchCode);
  const [releaseAt, setReleaseAt] = useState(batch.releaseAt ? String(batch.releaseAt).slice(0, 10) : '');
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);

  const post = async (body) => {
    setBusy(true);
    try {
      const res = await fetch('/api/admin/batches', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ batchId: batch.id, ...body }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Update failed.');
      onUpdated(data.batch);
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
    } catch (err) {
      alert(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <tr>
      {!hideProduct && <td><strong>{batch.product?.name}</strong></td>}
      <td>{batch.batchCode}{batch.releaseAt ? ` · ${String(batch.releaseAt).slice(0, 10)}` : ''}</td>
      <td><StatusChip status={batch.status} map={BATCH_CHIP} /></td>
      <td>{batch.availableStock}</td>
      <td>
        <div className="adminRowActions">
          <input
            type="number"
            min="0"
            className="adminInput"
            value={totalUnits}
            onChange={(e) => setTotalUnits(Number(e.target.value))}
            style={{ width: 70 }}
            aria-label="Total units"
          />
          <input className="adminInput" value={code} onChange={(e) => setCode(e.target.value)} style={{ width: 70 }} aria-label="Batch code" />
          <input type="date" className="adminInput" value={releaseAt} onChange={(e) => setReleaseAt(e.target.value)} aria-label="Release date" />
          <button type="button" className="btn2 sm" disabled={busy} onClick={() => post({ action: 'update-details', totalUnits, batchCode: code, releaseAt: releaseAt || null })}>
            Save
          </button>
          {saved && <span className="adminNote">Saved.</span>}
        </div>
      </td>
      <td>
        <select
          className="adminSelect"
          value={batch.status}
          disabled={busy}
          onChange={(e) => post({ action: 'set-status', status: e.target.value })}
        >
          {['UPCOMING', 'LIVE', 'SOLD_OUT', 'ARCHIVED'].map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
      </td>
    </tr>
  );
}

function OrderRow({ order, onUpdated }) {
  const [tracking, setTracking] = useState(order.trackingNumber || '');
  const [busy, setBusy] = useState(false);

  const post = async (body) => {
    setBusy(true);
    try {
      const res = await fetch('/api/admin/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderId: order.id, ...body }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Update failed.');
      onUpdated(data.order);
    } catch (err) {
      alert(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <tr>
      <td><strong>{order.orderNumber}</strong></td>
      <td>{order.customer?.email}</td>
      <td>
        <div className="adminItems">
          {order.items.map((it, i) => (
            <span key={i}>{it.quantity}× {it.product.name}</span>
          ))}
        </div>
      </td>
      <td>{money(order.totalCents, order.currency)}</td>
      <td><StatusChip status={order.status} map={ORDER_CHIP} /></td>
      <td>
        <div className="adminRowActions">
          <input
            placeholder="Tracking #"
            className="adminInput"
            value={tracking}
            onChange={(e) => setTracking(e.target.value)}
            style={{ width: 110 }}
          />
          <button type="button" className="btn2 sm" disabled={busy} onClick={() => post({ action: 'mark-shipped', trackingNumber: tracking })}>
            Mark shipped
          </button>
          <button type="button" className="btn2 sm" disabled={busy} onClick={() => post({ action: 'mark-delivered' })}>
            Mark delivered
          </button>
        </div>
      </td>
    </tr>
  );
}

function EnquiryRow({ enquiry, onUpdated }) {
  const [open, setOpen] = useState(false);
  const [notes, setNotes] = useState(enquiry.notes || '');
  const [busy, setBusy] = useState(false);

  const post = async (body) => {
    setBusy(true);
    try {
      const res = await fetch('/api/admin/enquiries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ enquiryId: enquiry.id, ...body }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Update failed.');
      onUpdated(data.enquiry);
    } catch (err) {
      alert(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <tr>
        <td>{new Date(enquiry.createdAt).toLocaleDateString('en-AU', { day: 'numeric', month: 'short' })}</td>
        <td><strong>{enquiry.kind}</strong></td>
        <td>{enquiry.name || '-'}<br /><a href={`mailto:${enquiry.email}?subject=${encodeURIComponent('Re: ' + enquiry.summary)}`}>{enquiry.email}</a></td>
        <td>{enquiry.summary}</td>
        <td>
          <select
            className="adminInput"
            value={enquiry.status}
            disabled={busy}
            onChange={(e) => post({ action: 'set-status', status: e.target.value })}
          >
            {['NEW', 'IN_PROGRESS', 'QUOTED', 'WON', 'CLOSED'].map((s) => (
              <option key={s} value={s}>{s.replace('_', ' ')}</option>
            ))}
          </select>
        </td>
        <td><button type="button" className="btn2 sm" onClick={() => setOpen(!open)}>{open ? 'Hide' : 'Details'}</button></td>
      </tr>
      {open && (
        <tr>
          <td colSpan={6}>
            <div className="adminItems" style={{ display: 'grid', gap: 6, padding: '8px 0' }}>
              {(enquiry.details || []).map(([label, value], i) => (
                <span key={i}><strong>{label}:</strong> {value}</span>
              ))}
              {!enquiry.emailSent && <span className="poErr">The inbox email was not sent for this one.</span>}
              <textarea
                className="adminInput"
                rows={3}
                placeholder="Private notes (quote amount, what you replied, follow-up date)"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
              <div><button type="button" className="btn2 sm" disabled={busy} onClick={() => post({ action: 'save-notes', notes })}>Save notes</button></div>
            </div>
          </td>
        </tr>
      )}
    </>
  );
}

function NewBatchForm({ products, onCreated }) {
  const [f, setF] = useState({ productId: products[0]?.id || '', batchCode: '', totalUnits: 40, status: 'UPCOMING', releaseAt: '' });
  const [err, setErr] = useState('');
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));
  const submit = async () => {
    setErr('');
    try {
      const res = await fetch('/api/admin/batches', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'create-batch', batchId: 'new', ...f, totalUnits: Number(f.totalUnits), releaseAt: f.releaseAt || null }) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Could not create the batch.');
      onCreated(data.batch);
    } catch (e) { setErr(e.message); }
  };
  return (
    <div className="adminPanel">
      <div className="adminAddr">
        <label className="adminField">Product<select className="adminInput" value={f.productId} onChange={set('productId')} style={{ width: '100%' }}>{products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
        <label className="adminField">Batch code<input className="adminInput" value={f.batchCode} onChange={set('batchCode')} placeholder="B002" style={{ width: '100%' }} /></label>
        <label className="adminField">Units<input className="adminInput" type="number" min="0" value={f.totalUnits} onChange={set('totalUnits')} style={{ width: '100%' }} /></label>
        <label className="adminField">Status<select className="adminInput" value={f.status} onChange={set('status')} style={{ width: '100%' }}>{['UPCOMING', 'LIVE', 'SOLD_OUT', 'ARCHIVED'].map((s) => <option key={s}>{s}</option>)}</select></label>
        <label className="adminField">Release date<input className="adminInput" type="date" value={f.releaseAt} onChange={set('releaseAt')} style={{ width: '100%' }} /></label>
      </div>
      {err && <p className="poErr">{err}</p>}
      <div style={{ marginTop: 10 }}><button type="button" className="btn2 sm" onClick={submit}>Create batch</button></div>
    </div>
  );
}

function Dashboard() {
  const [orders, setOrders] = useState([]);
  const [batches, setBatches] = useState([]);
  const [enquiries, setEnquiries] = useState([]);
  const [products, setProducts] = useState([]);
  const [newBatch, setNewBatch] = useState(false);
  const [feeSettings, setFeeSettings] = useState({ percent: 1.75, fixedCents: 30 });
  const [rates, setRates] = useState(null);
  const [tiers, setTiers] = useState(null);
  const [tab, setTab] = useState('orders');
  const textCtx = useSiteText();
  const [error, setError] = useState('');

  const load = async () => {
    try {
      const [ordersRes, batchesRes, enquiriesRes] = await Promise.all([
        fetch('/api/admin/orders'),
        fetch('/api/admin/batches'),
        fetch('/api/admin/enquiries'),
      ]);
      if (!ordersRes.ok || !batchesRes.ok || !enquiriesRes.ok) throw new Error('Failed to load admin data.');
      const ordersData = await ordersRes.json();
      const batchesData = await batchesRes.json();
      setOrders(ordersData.orders);
      setProducts(ordersData.products || []);
      if (ordersData.feeSettings) setFeeSettings(ordersData.feeSettings);
      setBatches(batchesData.batches);
      const enqData = await enquiriesRes.json();
      setEnquiries(enqData.enquiries);
      if (enqData.rates) setRates(enqData.rates);
      if (enqData.tiers) setTiers(enqData.tiers);
    } catch (err) {
      setError(err.message);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const logout = async () => {
    await fetch('/api/admin/logout', { method: 'POST' });
    window.location.reload();
  };

  return (
    <div className="adminMain">
      <AdminBar onLogout={logout} />
      <div className="adminWrap">
        <h1 className="adminH1">Ajer Haus admin</h1>
        {error && <p className="poErr">{error}</p>}

        <div className="adminFilters" style={{ marginBottom: 16 }}>
          {[['orders', 'Orders'], ['batches', 'Batches & products'], ['design', 'Design services'], ['messages', 'Messages']].map(([k, label]) => (
            <button key={k} type="button" className={`adminFilter${tab === k ? ' on' : ''}`} onClick={() => setTab(k)}>{label}</button>
          ))}
        </div>

        {tab === 'orders' && (
        <OrdersBoard orders={orders} enquiries={enquiries} setOrders={setOrders} setEnquiries={setEnquiries} orderChip={ORDER_CHIP} StatusChip={StatusChip} products={products} feeSettings={feeSettings} setFeeSettings={setFeeSettings} reload={load} rates={rates || undefined} />
        )}

        {tab === 'messages' && (
        <div className="adminSection">
          <div className="adminSecHead">
            <h2>Messages</h2>
            <span className="adminCount">{enquiries.filter((e) => e.kind !== 'quote' && e.status === 'NEW').length} new</span>
          </div>
          <p className="adminNote">Everything sent through the website's Contact us form and Suggest a place form lands here (and in your inbox). Mark each one as new, in progress or closed so nothing is missed. Gifting requests are on the Orders tab.</p>
          <div className="adminTableWrap">
            <table className="adminTable">
              <thead>
                <tr><th>Date</th><th>Type</th><th>From</th><th>Subject</th><th>Status</th><th></th></tr>
              </thead>
              <tbody>
                {enquiries.filter((e) => e.kind !== 'quote').map((q) => (
                  <EnquiryRow
                    key={q.id}
                    enquiry={q}
                    onUpdated={(updated) => setEnquiries((prev) => prev.map((x) => (x.id === updated.id ? { ...x, ...updated } : x)))}
                  />
                ))}
              </tbody>
            </table>
            {enquiries.filter((e) => e.kind !== 'quote').length === 0 && <div className="adminEmpty">No messages yet.</div>}
          </div>
        </div>

        )}

        {tab === 'batches' && (
          <ProductsPanel
            onChanged={load}
            textCtx={textCtx}
            renderBatches={(product) => {
              const mine = batches.filter((b) => b.productId === product.id);
              return (
                <div style={{ marginTop: 14 }}>
                  <div className="adminSecHead"><h3 className="adminH3" style={{ margin: 0 }}>Batches of {product.name}</h3><span className="adminCount">{mine.length}</span><button type="button" className="btn2 sm" onClick={() => setNewBatch(newBatch === product.id ? false : product.id)}>{newBatch === product.id ? 'Close' : 'New batch'}</button></div>
                  {newBatch === product.id && <NewBatchForm products={[product]} onCreated={(nb) => { setBatches((p) => [nb, ...p]); setNewBatch(false); }} />}
                  <div className="adminTableWrap">
                    <table className="adminTable">
                      <thead><tr><th>Batch</th><th>Status</th><th>Available</th><th>Units · code · release date</th><th>Change status</th></tr></thead>
                      <tbody>
                        {mine.map((b) => (
                          <BatchRow key={b.id} batch={b} hideProduct onUpdated={(updated) => setBatches((prev) => prev.map((x) => (x.id === updated.id ? { ...x, ...updated } : x)))} />
                        ))}
                      </tbody>
                    </table>
                    {mine.length === 0 && <div className="adminEmpty">No batches yet for this product.</div>}
                  </div>
                </div>
              );
            }}
          />
        )}

        {tab === 'design' && (rates && tiers
          ? (<><RatesEditor rates={rates} onSaved={setRates} /><TiersEditor tiers={tiers} onSaved={setTiers} /><GiftingText ctx={textCtx} /></>)
          : <div className="adminEmpty">Loading…</div>)}

      </div>
    </div>
  );
}

export default function AdminDashboard() {
  const [loggedIn, setLoggedIn] = useState(false);
  return loggedIn ? <Dashboard /> : <LoginForm onLoggedIn={() => setLoggedIn(true)} />;
}
