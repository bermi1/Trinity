// Import the invitation list: pick the Excel/CSV file, check which column is which (guessed from the headers),
// choose the passes for these guests, look at the preview, then import. Guests already listed (same phone,
// else same email) are updated instead of added twice.
import { useMemo, useState } from 'react';
import { importGuests } from '../api';
import { Modal, Note } from './ui';
import { readUpload } from './files';
import { FIELDS, guessMap, findHeader, mapRows, previewImport, contactFlags, fmtPhone, readSheet } from './logic';

export default function ImportGuests({ event, guests, onClose, onDone }) {
  const kinds = (event.passes || []).map(p => p.kind);
  const [file, setFile] = useState(null), [book, setBook] = useState(null), [header, setHeader] = useState(0), [map, setMap] = useState({});
  const [passes, setPasses] = useState(kinds), [err, setErr] = useState(''), [busy, setBusy] = useState(false), [raw, setRaw] = useState(null);
  const open = async f => {
    setErr('');
    if (!f) return;
    try {
      const b = await readUpload(f);
      if (!b.rows.length) { setErr('This file has no rows'); return; }
      // Keep the file to switch sheets.
      setRaw(/\.(csv|txt|tsv)$/i.test(f.name) ? await f.text() : await f.arrayBuffer());
      applyBook(b); setFile(f);
    } catch (e) { setErr('Could not read this file · save it as .xlsx or .csv and try again'); }
  };
  const applyBook = b => { const h = findHeader(b.rows); setBook(b); setHeader(h); setMap(guessMap(b.rows[h] || [])); };
  const heads = book ? book.rows[header] || [] : [];
  const rows = useMemo(() => (book ? mapRows(book.rows, header, map, passes) : []), [book, header, map, passes]);
  const pre = useMemo(() => previewImport(rows, guests), [rows, guests]);
  const hasName = 'full_name' in map || 'first_name' in map;
  const go = async () => {
    setBusy(true);
    const r = await importGuests(rows.filter(x => x.full_name.length >= 2));
    setBusy(false);
    if (r.error) setErr(r.error); else onDone(r);
  };
  const setCol = (field, v) => { const m = Object.assign({}, map); Object.keys(m).forEach(k => { if (String(m[k]) === v && v !== '') delete m[k]; }); if (v === '') delete m[field]; else m[field] = +v; setMap(m); };

  return (
    <Modal title="Import guests" onClose={onClose} wide foot={book ? <><button type="button" className="ec-btn" onClick={onClose}>Cancel</button><button type="button" className="ec-btn is-primary" disabled={busy || !hasName || !passes.length || !(pre.added + pre.updated)} onClick={go}>{busy ? 'Importing…' : 'Import ' + (pre.added + pre.updated) + ' guests'}</button></> : null}>
      <div className="ec-stack">
        <label className="ec-drop">
          <input type="file" accept=".xlsx,.xls,.csv,.txt" onChange={e => open(e.target.files[0])} />
          <b>{file ? file.name : 'Choose the Excel or CSV file'}</b>
          <small className="ec-muted">{file ? 'Choose another file' : 'Columns are found by their headers: name, title, phone, email, organisation, branch, zone, category.'}</small>
        </label>
        {err ? <Note tone="bad">{err}</Note> : null}
        {book ? (
          <>
            <div className="ec-form-row">
              {book.sheets.length > 1 ? <label className="ec-field"><span>Sheet</span><select value={book.sheet} onChange={e => applyBook(readSheet(raw, e.target.value))}>{book.sheets.map(s => <option key={s}>{s}</option>)}</select></label> : null}
              <label className="ec-field"><span>Header row</span><select value={header} onChange={e => { const h = +e.target.value; setHeader(h); setMap(guessMap(book.rows[h] || [])); }}>{book.rows.slice(0, 10).map((r, i) => <option key={i} value={i}>Row {i + 1}: {r.filter(Boolean).slice(0, 4).join(' · ').slice(0, 60)}</option>)}</select></label>
            </div>
            <h3>Which column is which</h3>
            <div className="ec-mapgrid">
              {FIELDS.map(([k, l]) => (
                <label key={k} className={'ec-field' + (k in map ? ' is-set' : '')}><span>{l}</span>
                  <select value={k in map ? String(map[k]) : ''} onChange={e => setCol(k, e.target.value)}>
                    <option value="">— not in this file —</option>
                    {heads.map((h, i) => <option key={i} value={i}>{h || 'Column ' + (i + 1)}</option>)}
                  </select>
                </label>
              ))}
            </div>
            {!hasName ? <Note tone="bad">Choose the column with the guests' names.</Note> : null}
            <fieldset className="ec-field"><legend>Passes for these guests</legend>
              {(event.passes || []).map(p => <label key={p.kind} className="ec-check"><input type="checkbox" checked={passes.includes(p.kind)} onChange={e => setPasses(e.target.checked ? passes.concat(p.kind) : passes.filter(k => k !== p.kind))} /> {p.label}</label>)}
            </fieldset>
            <div className="ec-kpis is-small">
              <div className="ec-kpi is-ok"><b>{pre.added}</b><span>new guests</span></div>
              <div className="ec-kpi"><b>{pre.updated}</b><span>already listed · updated</span></div>
              <div className="ec-kpi"><b>{pre.repeated}</b><span>repeated in the file · first row kept</span></div>
              <div className={'ec-kpi' + (pre.flagged ? ' is-warn' : '')}><b>{pre.flagged}</b><span>phone missing or to check</span></div>
              {pre.skipped ? <div className="ec-kpi is-bad"><b>{pre.skipped}</b><span>rows without a name · skipped</span></div> : null}
            </div>
            <h3>Preview <small className="ec-muted">first {Math.min(8, rows.length)} of {rows.length} rows</small></h3>
            <div className="ec-table-wrap">
              <table className="ec-table is-compact">
                <thead><tr><th>Name</th><th>Title</th><th>Phone</th><th>Email</th><th>Branch</th><th>Zone</th><th>Category</th></tr></thead>
                <tbody>{rows.slice(0, 8).map((r, i) => {
                  const fl = contactFlags(r);
                  return <tr key={i}><td>{r.full_name || <em className="ec-flag">no name</em>}</td><td>{r.title}</td><td>{fmtPhone(r.phone)}{fl.filter(x => /phone/.test(x)).map(x => <em key={x} className="ec-flag">{x}</em>)}</td><td>{r.email}{fl.includes('check email') ? <em className="ec-flag">check email</em> : null}</td><td>{r.branch}</td><td>{r.zone}</td><td>{r.category}</td></tr>;
                })}</tbody>
              </table>
            </div>
          </>
        ) : null}
      </div>
    </Modal>
  );
}
