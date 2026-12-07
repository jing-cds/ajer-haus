import React, { useState } from 'react';

async function postJson(body) {
  const res = await fetch('/api/admin/enquiries', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Save failed.');
  return data;
}
const d = (cents) => (cents === null || cents === undefined ? '' : String(cents / 100));
const toCents = (v) => Math.round(Number(v || 0) * 100);

function LevelTable({ title, group, rates, setRates }) {
  const set = (key, field, value) => setRates((r) => ({ ...r, [group]: { ...r[group], [key]: { ...r[group][key], [field]: value } } }));
  return (
    <div className="adminTableWrap" style={{ marginBottom: 18 }}>
      <table className="adminTable">
        <thead><tr><th>{title}</th><th>Name</th><th>Design fee ($)</th><th>Min candles</th><th>Cost per candle ($)</th><th>Lead time</th></tr></thead>
        <tbody>
          {Object.entries(rates[group]).map(([key, lv]) => (
            <tr key={key}>
              <td><strong>{key}</strong></td>
              <td><input className="adminInput" value={lv.label} onChange={(e) => set(key, 'label', e.target.value)} style={{ width: 220 }} /></td>
              <td><input className="adminInput" type="number" min="0" step="0.01" value={d(lv.feeCents)} onChange={(e) => set(key, 'feeCents', toCents(e.target.value))} style={{ width: 100 }} /></td>
              <td><input className="adminInput" type="number" min="0" value={lv.moq} onChange={(e) => set(key, 'moq', Number(e.target.value))} style={{ width: 80 }} /></td>
              <td>
                <input className="adminInput" type="number" min="0" step="0.01" placeholder="quote each time" value={d(lv.unitCostCents)} onChange={(e) => set(key, 'unitCostCents', e.target.value === '' ? null : toCents(e.target.value))} style={{ width: 120 }} />
              </td>
              <td><input className="adminInput" value={lv.lead} onChange={(e) => set(key, 'lead', e.target.value)} style={{ width: 110 }} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function RatesEditor({ rates, onSaved }) {
  const [r, setR] = useState(rates);
  const [msg, setMsg] = useState('');
  const save = async () => {
    try { const data = await postJson({ action: 'save-rates', enquiryId: 'settings', rates: r }); onSaved(data.rates); setMsg('Saved. The calculator uses these now.'); } catch (e) { setMsg(e.message); }
  };
  return (
    <div className="adminSection">
      <div className="adminSecHead"><h2>Quote calculator values</h2></div>
      <p className="adminNote">These feed the quote calculator on every gifting order. Leave a cost blank to be asked for it on each quote (for example custom fabric).</p>
      <div className="adminAddr" style={{ margin: '12px 0 18px' }}>
        <label className="adminField">Retail price per candle ($)<input className="adminInput" type="number" min="0" step="0.01" value={d(r.retailCents)} onChange={(e) => setR({ ...r, retailCents: toCents(e.target.value) })} style={{ width: '100%' }} /></label>
        <label className="adminField">Cost of one candle ($)<input className="adminInput" type="number" min="0" step="0.01" value={d(r.baseUnitCostCents)} onChange={(e) => setR({ ...r, baseUnitCostCents: toCents(e.target.value) })} style={{ width: '100%' }} /></label>
        <label className="adminField">Margin target (%)<input className="adminInput" type="number" min="0" max="95" value={Math.round(r.marginTarget * 100)} onChange={(e) => setR({ ...r, marginTarget: Number(e.target.value) / 100 })} style={{ width: '100%' }} /></label>
        <label className="adminField">Deposit (%)<input className="adminInput" type="number" min="0" max="100" value={Math.round(r.depositShare * 100)} onChange={(e) => setR({ ...r, depositShare: Number(e.target.value) / 100 })} style={{ width: '100%' }} /></label>
      </div>
      <LevelTable title="Scent" group="scent" rates={r} setRates={setR} />
      <LevelTable title="Label" group="label" rates={r} setRates={setR} />
      <LevelTable title="Packaging" group="packaging" rates={r} setRates={setR} />
      <div className="adminRowActions"><button type="button" className="btn2 sm" onClick={save}>Save calculator values</button>{msg && <span className="adminNote">{msg}</span>}</div>
    </div>
  );
}

export function TiersEditor({ tiers, onSaved }) {
  const [t, setT] = useState(tiers);
  const [msg, setMsg] = useState('');
  const upd = (i, patch) => setT((list) => list.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  const save = async () => {
    try { const data = await postJson({ action: 'save-tiers', enquiryId: 'settings', tiers: t }); onSaved(data.tiers); setMsg('Saved. The website shows this within a minute.'); } catch (e) { setMsg(e.message); }
  };
  return (
    <div className="adminSection">
      <div className="adminSecHead"><h2>Gifting tier cards on the website</h2></div>
      <p className="adminNote">What visitors see under "Choose your starting point": package names, headings, bullet points and add-on button names.</p>
      <div style={{ display: 'grid', gap: 14, marginTop: 12 }}>
        {t.map((tier, i) => (
          <div className="adminPanel" key={tier.id} style={{ margin: 0 }}>
            <h3 className="adminH3">Package {tier.id}</h3>
            <div className="adminAddr">
              <label className="adminField">Package name<input className="adminInput" value={tier.name || ''} onChange={(e) => upd(i, { name: e.target.value })} style={{ width: '100%' }} /></label>
              <label className="adminField">Small heading<input className="adminInput" value={tier.from} onChange={(e) => upd(i, { from: e.target.value })} style={{ width: '100%' }} /></label>
              <label className="adminField">Title<input className="adminInput" value={tier.lead} onChange={(e) => upd(i, { lead: e.target.value })} style={{ width: '100%' }} /></label>
              <label className="adminField">Title, italic part<input className="adminInput" value={tier.em} onChange={(e) => upd(i, { em: e.target.value })} style={{ width: '100%' }} /></label>
            </div>
            <div className="adminAddr" style={{ marginTop: 10 }}>
              {Object.entries(tier.addons || {}).map(([k, label]) => (
                <label className="adminField" key={k}>Add-on button: {k}<input className="adminInput" value={label} onChange={(e) => upd(i, { addons: { ...tier.addons, [k]: e.target.value } })} style={{ width: '100%' }} /></label>
              ))}
            </div>
            <label className="adminField" style={{ marginTop: 10 }}>Bullet points, one per line
              <textarea className="adminInput" rows={4} style={{ width: '100%', padding: 10 }} value={tier.bullets.join('\n')} onChange={(e) => upd(i, { bullets: e.target.value.split('\n') })} />
            </label>
          </div>
        ))}
      </div>
      <div className="adminRowActions" style={{ marginTop: 12 }}><button type="button" className="btn2 sm" onClick={save}>Save tier cards</button>{msg && <span className="adminNote">{msg}</span>}</div>
    </div>
  );
}
