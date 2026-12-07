import React, { useEffect, useState } from 'react';
import { PLACES, GLOBAL_FIELDS, GIFTING_FIELDS, placeFields, readDefault } from '../../lib/siteContent.ts';

// One shared store for all editable website text, used inside each product and the gifting panel.
export function useSiteText() {
  const [saved, setSaved] = useState(null);
  const [vals, setVals] = useState({});
  const [defaults, setDefaults] = useState({});
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  useEffect(() => {
    (async () => {
      try {
        const res = await fetch('/api/admin/content');
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Could not load.');
        setSaved(data.text || {});
        setVals(data.text || {});
      } catch (e) { setErr(e.message); setSaved({}); }
      try {
        // Read the shop page's own text so you can see what is there now.
        const html = await (await fetch('/')).text();
        const doc = new DOMParser().parseFromString(html, 'text/html');
        const d = {};
        const all = [...PLACES.flatMap((pl) => placeFields(pl.id).flatMap((g) => g.fields)), ...GLOBAL_FIELDS, ...GIFTING_FIELDS];
        for (const fld of all) d[fld.key] = readDefault(doc, fld);
        setDefaults(d);
      } catch { /* defaults stay empty */ }
    })();
  }, []);

  const set = (k, v) => setVals((x) => ({ ...x, [k]: v }));
  const save = async () => {
    setMsg(''); setErr('');
    try {
      const res = await fetch('/api/admin/content', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'save', contentId: 'site', text: vals }) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Save failed.');
      setSaved(data.text); setVals(data.text); setMsg('Saved. The website shows it within a minute.');
    } catch (e) { setErr(e.message); }
  };
  return { saved, vals, defaults, set, save, msg, err };
}

function Row({ fld, ctx }) {
  const v = ctx.vals[fld.key] ?? '';
  const changed = !!ctx.saved?.[fld.key];
  const Tag = fld.long ? 'textarea' : 'input';
  return (
    <label className="adminField" style={{ display: 'block', marginBottom: 12 }}>
      {fld.label}{changed && <em className="adminNote"> · edited</em>}
      {fld.hint && <span className="adminNote" style={{ display: 'block' }}>{fld.hint}</span>}
      <Tag className="adminInput" rows={fld.long ? 3 : undefined} style={{ width: '100%', padding: 10 }} value={v} placeholder={ctx.defaults[fld.key] || 'Currently the website’s own text'} onChange={(e) => ctx.set(fld.key, e.target.value)} />
      {v && <button type="button" className="btn2 sm" style={{ marginTop: 4 }} onClick={() => ctx.set(fld.key, '')}>Use the website’s own text</button>}
    </label>
  );
}

function SaveBar({ ctx }) {
  return (
    <div className="adminRowActions" style={{ marginTop: 8 }}>
      <button type="button" className="btn2 sm" onClick={ctx.save}>Save website text</button>
      {ctx.msg && <span className="adminNote">{ctx.msg}</span>}
      {ctx.err && <span className="poErr">{ctx.err}</span>}
    </div>
  );
}

/** Website text for one place, shown inside that product. */
export function PlaceText({ placeId, ctx }) {
  if (!ctx) return null;
  return (
    <details className="adminPanel" style={{ margin: '14px 0 0' }}>
      <summary><strong>Website text for this product</strong> <span className="adminNote">quote, scent notes, story, specs, field notes, playlist</span></summary>
      <p className="adminNote">Empty boxes keep the text the page already has (greyed out). Plain text only.</p>
      {ctx.saved === null && <div className="adminEmpty">Loading…</div>}
      {placeFields(placeId).map((g) => (
        <div key={g.group} style={{ marginTop: 14 }}>
          <h3 className="adminH3">{g.group}</h3>
          {g.fields.map((fld) => <Row key={fld.key} fld={fld} ctx={ctx} />)}
        </div>
      ))}
      <SaveBar ctx={ctx} />
    </details>
  );
}

export function FloatingText({ ctx }) {
  if (!ctx) return null;
  return (
    <div className="adminPanel" style={{ margin: '0 0 14px' }}>
      <h3 className="adminH3">Floating candles section on the website</h3>
      {GLOBAL_FIELDS.map((fld) => <Row key={fld.key} fld={fld} ctx={ctx} />)}
      <SaveBar ctx={ctx} />
    </div>
  );
}

export function GiftingText({ ctx }) {
  if (!ctx) return null;
  return (
    <div className="adminSection">
      <div className="adminSecHead"><h2>Gifting page text and catalogue</h2></div>
      <p className="adminNote">The wording on the custom gifting page, the catalogue PDF link and the six "How it works" steps. Empty boxes keep the page's own text.</p>
      <div className="adminPanel">
        {GIFTING_FIELDS.map((fld) => <Row key={fld.key} fld={fld} ctx={ctx} />)}
        <SaveBar ctx={ctx} />
      </div>
    </div>
  );
}
