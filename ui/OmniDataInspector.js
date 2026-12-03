/**
 * ui/OmniDataInspector.js (V308) - the Inspector block of an OmniDataNode: name, note, how it is drawn (bars / points / table, which columns), paste or pick a CSV, a preview of the first rows,
 * column statistics, the source it came from, export, and placing it. Text is plain (no emoji; glyphs are escapes). Everything from a file or paste is shown as text, never as markup.
 */
import { SERVICES } from '../utils/OmniExtraKinds.js'
import * as D from '../utils/OmniDataModel.js'
const esc = (t) => String(t ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))
const row = (label, inner, tip = '') => `<label style="display:flex;align-items:center;gap:6px;font-size:10px;margin:3px 0" title="${esc(tip)}"><span style="width:70px;opacity:.85">${esc(label)}</span>${inner}</label>`
const opt = (v, label, cur) => `<option value="${esc(v)}"${String(v) === String(cur) ? ' selected' : ''}>${esc(label)}</option>`

function preview (ds) {
  const cols = ds.columns.slice(0, 6); const rows = ds.rows.slice(0, 6)
  return `<div style="overflow:auto;max-height:130px;margin:4px 0"><table style="font-size:9px;border-collapse:collapse;width:100%"><tr>${cols.map(c => `<th style="text-align:left;border-bottom:1px solid #1c4a5a;padding:1px 4px">${esc(c.name)}${c.type === 'number' ? ' #' : ''}</th>`).join('')}</tr>${rows.map(r => `<tr>${cols.map((c, i) => `<td style="padding:1px 4px">${esc(r[i] === null ? '' : r[i])}</td>`).join('')}</tr>`).join('')}</table></div>`
}
function statsText (s) {
  if (!s?.ok) return s?.error ?? ''
  if (s.type === 'number') return s.count ? `${s.name}: ${s.count} numbers, min ${s.min}, max ${s.max}, mean ${s.mean}, median ${s.median}, sum ${s.sum}${s.missing ? ', ' + s.missing + ' empty' : ''}` : `${s.name}: no numbers${s.missing ? ' (' + s.missing + ' empty)' : ''}`
  return `${s.name}: ${s.count} values, ${s.distinct} different${s.top?.length ? '; most common ' + s.top.map(t => `${t.value} (${t.n})`).join(', ') : ''}${s.missing ? ', ' + s.missing + ' empty' : ''}`
}
export function dataKindBlockHTML (data) {
  const svc = SERVICES.datasets; const ds = svc?.get(data.id)
  if (!ds) return `<div class="oi-custom-section" id="oi-custom-data" data-kind="dataNode" data-node-id="${esc(data.id)}"><div class="oi-custom-title">▤ Data</div><div style="font-size:10px;opacity:.8">The Data module is not running.</div></div>`
  const v = ds.view
  return `<div class="oi-custom-section" id="oi-custom-data" data-kind="dataNode" data-node-id="${esc(data.id)}">
    <div class="oi-custom-title">▤ Data</div>
    <div style="font-size:10px;opacity:.85;margin:2px 0" data-testid="odi-sum">${esc(D.describeDataset(ds))}</div>
    ${row('Name', `<input type="text" maxlength="${D.LIMITS.name}" value="${esc(ds.name)}" data-odi="name" style="flex:1">`)}
    ${row('Note', `<input type="text" maxlength="${D.LIMITS.note}" value="${esc(ds.note)}" placeholder="what this is" data-odi="note" style="flex:1">`)}
    ${row('Shown as', `<select data-odi="mode">${D.MODES.map(m => opt(m, m, v.mode)).join('')}</select> <input type="number" min="1" max="${D.LIMITS.shown}" value="${v.shown}" data-odi="shown" style="width:44px" title="how many rows to draw">`)}
    ${row('Across (x)', `<select data-odi="x">${opt(-1, 'row order', v.x)}${ds.columns.map((c, i) => opt(i, c.name, v.x)).join('')}</select>`, 'The column along the bottom (points use it as a number)')}
    ${row('Height (y)', `<select data-odi="y">${ds.columns.map((c, i) => c.type === 'number' ? opt(i, c.name, v.y) : '').join('') || opt(-1, 'no number column', -1)}</select>`)}
    ${preview(ds)}
    ${row('Column', `<select data-odi-stat>${ds.columns.map((c, i) => opt(i, c.name, 0)).join('')}</select>`, 'Show numbers for this column')}
    <div style="font-size:10px;opacity:.85;margin:2px 0" data-testid="odi-stat">${esc(statsText(svc.stats(data.id, 0)))}</div>
    ${row('Source', `<input type="text" value="${esc(ds.sourceId)}" placeholder="a source node id" data-odi-source style="flex:1"><button class="oi-btn-small" data-odi-act="source">Link</button>`, 'The Source node where these numbers came from')}
    <textarea data-odi-csv rows="3" placeholder="Paste CSV here (first line = column names)" style="width:100%;font-size:10px;margin-top:3px"></textarea>
    <div style="margin:4px 0"><button class="oi-btn-small" data-odi-act="replace">Replace with this</button> <button class="oi-btn-small" data-odi-act="append">Add these rows</button> <label class="oi-btn-small" style="cursor:pointer">File...<input type="file" accept=".csv,.tsv,.txt,text/csv,text/plain" data-odi-file style="display:none"></label> <button class="oi-btn-small" data-odi-act="export">Export CSV</button> <button class="oi-btn-small" data-odi-act="aim">Place at aim</button></div>
    <div style="font-size:10px;opacity:.8" data-testid="odi-msg"></div>
  </div>`
}
export function wireDataKindBlock (root, data) {
  const sec = root.querySelector?.('#oi-custom-data'); if (!sec || sec.dataset.wired === '1') return; sec.dataset.wired = '1'
  const s = () => SERVICES.datasets; const q = (id) => sec.querySelector(`[data-testid="${id}"]`); const msg = (m) => { const e = q('odi-msg'); if (e) e.textContent = m || '' }
  const refresh = () => { const ds = s()?.get(data.id); if (ds) q('odi-sum').textContent = D.describeDataset(ds) }
  const stat = () => { const sel = sec.querySelector('[data-odi-stat]'); q('odi-stat').textContent = statsText(s()?.stats(data.id, Number(sel.value))) }
  sec.addEventListener('change', (e) => {
    const t = e.target; if (t.matches?.('[data-odi-stat]')) { stat(); return }
    if (t.matches?.('[data-odi-file]')) { const f = t.files?.[0]; if (!f) return; if (f.size > D.LIMITS.csv) { msg('That file is bigger than ' + Math.round(D.LIMITS.csv / 1000) + ' KB.'); return } const rd = new FileReader(); rd.onload = () => { sec.querySelector('[data-odi-csv]').value = String(rd.result ?? '').slice(0, D.LIMITS.csv); msg('File read. Choose Replace or Add rows.') }; rd.readAsText(f); return }
    const k = t.dataset?.odi; if (!k || !s()) return
    const val = (k === 'x' || k === 'y' || k === 'shown') ? Number(t.value) : t.value
    const r = s().set(data.id, { [k]: val }); msg(r.ok ? '' : r.error); refresh()
  })
  sec.addEventListener('click', (e) => {
    const b = e.target.closest?.('button'); if (!b || !s()) return; const a = b.dataset.odiAct; const csv = sec.querySelector('[data-odi-csv]')
    if (a === 'replace' || a === 'append') { const r = s().importCsv(data.id, csv.value, { append: a === 'append' }); msg(r.ok ? (a === 'append' ? `Added ${r.added} row(s)${r.dropped ? ', ' + r.dropped + ' did not fit' : ''}.` : (r.warnings?.join(' ') || 'Replaced.')) : r.error); if (r.ok) { csv.value = ''; refresh() } }
    else if (a === 'source') { const r = s().linkSource(data.id, sec.querySelector('[data-odi-source]').value.trim()); msg(r.ok ? 'Source linked.' : r.error) }
    else if (a === 'export') { const r = s().exportCsv(data.id); if (r.ok) { try { const url = URL.createObjectURL(new Blob([r.csv], { type: 'text/csv' })); const a2 = document.createElement('a'); a2.href = url; a2.download = (r.name.replace(/[^\w-]+/g, '_') || 'data') + '.csv'; a2.click(); setTimeout(() => URL.revokeObjectURL(url), 2000); msg('Exported.') } catch (_) { msg('The file could not be made here; use Omni Data export.') } } }
    else if (a === 'aim') { const r = s().place(data.id, {}); msg(r.ok ? '' : r.error) }
  })
  window.addEventListener('omni:data-changed', () => { if (sec.isConnected) refresh() })
}
