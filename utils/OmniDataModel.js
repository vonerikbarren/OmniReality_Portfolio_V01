/**
 * utils/OmniDataModel.js (V308) - pure rules of the OmniDataNode: one small table of data (columns of numbers or text, rows of cells) that sits in the scene and can be looked at as bars,
 * points or a table. Import and export CSV, per-column statistics, filter / sort, group and total, correlation of two columns, and the numbers a chart needs.
 * A dataset can point at a SourceNode (where the numbers came from) by id; the node never fetches anything.
 * No scene, no storage, no clock, no random. Everything is hostile-input safe (sanitizeDataset is idempotent; caps on rows, columns and text).
 */
export const DATA_VERSION = 1
export const LIMITS = { rows: 2000, cols: 24, cell: 200, name: 60, note: 400, groups: 200, shown: 64, csv: 400000 }
export const TYPES = ['number', 'text']
export const MODES = ['bars', 'points', 'table']
export const AGGS = ['count', 'sum', 'mean', 'min', 'max']
export const OPS = ['=', '!=', '<', '<=', '>', '>=', 'contains']

const BAD = new Set(['__proto__', 'constructor', 'prototype'])
const own = (o, k) => (o && typeof o === 'object' && !BAD.has(k) && Object.prototype.hasOwnProperty.call(o, k) ? o[k] : undefined)
const okId = (v) => typeof v === 'string' && /^[\w-]{1,64}$/.test(v) && !BAD.has(v)
const clip = (t, n) => String(t ?? '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f<>]/g, '').slice(0, n)
const clipName = (t, n) => clip(t, n).replace(/\s+/g, ' ').trim()
const clampI = (v, lo, hi, d) => { const n = Math.round(Number(v)); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d }
const round6 = (n) => Math.round(n * 1e6) / 1e6
const isNum = (v) => typeof v === 'number' && Number.isFinite(v)
const toNum = (v) => { if (isNum(v)) return v; if (typeof v !== 'string') return null; const t = v.trim().replace(/,(?=\d{3}(\D|$))/g, ''); if (t === '' || !/^[-+]?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?$/i.test(t)) return null; const n = Number(t); return Number.isFinite(n) ? n : null }

function cleanCell (v, type) { if (type === 'number') return toNum(v); return v === null || v === undefined ? '' : clip(String(v), LIMITS.cell) }
const cleanView = (raw, nCols, cols) => {
  const r = raw && typeof raw === 'object' ? raw : {}; const mode = own(r, 'mode')
  const numericFirst = cols.findIndex(c => c.type === 'number')
  const pick = (v, d) => { const n = Math.round(Number(v)); return Number.isInteger(n) && n >= -1 && n < nCols ? n : d }
  let y = pick(own(r, 'y'), numericFirst); if (y >= 0 && cols[y]?.type !== 'number') y = numericFirst
  let x = pick(own(r, 'x'), -1); if (x === y) x = -1
  return { mode: MODES.includes(mode) ? mode : 'bars', x, y, shown: clampI(own(r, 'shown'), 1, LIMITS.shown, 24) }
}

/** a clean dataset: { v, name, note, columns:[{name,type}], rows:[[cell...]], sourceId, view:{mode,x,y,shown} } */
export function sanitizeDataset (raw) {
  const r = raw && typeof raw === 'object' ? raw : {}
  const rc = Array.isArray(own(r, 'columns')) ? r.columns.slice(0, LIMITS.cols) : []
  const seen = new Set(); const columns = rc.map((c, i) => {
    const o = c && typeof c === 'object' ? c : { name: c }; let name = clipName(own(o, 'name'), LIMITS.name) || 'col' + (i + 1); let n = 2; const base = name
    while (seen.has(name.toLowerCase())) name = base + '_' + n++
    seen.add(name.toLowerCase()); return { name, type: TYPES.includes(own(o, 'type')) ? o.type : 'text' }
  })
  const rr = Array.isArray(own(r, 'rows')) ? r.rows.slice(0, LIMITS.rows) : []
  const rows = rr.map(row => { const a = Array.isArray(row) ? row : []; return columns.map((c, i) => cleanCell(a[i], c.type)) })
  const sid = own(r, 'sourceId')
  return { v: DATA_VERSION, name: clipName(own(r, 'name'), LIMITS.name) || 'Data', note: clip(own(r, 'note'), LIMITS.note), columns, rows, sourceId: okId(sid) ? sid : '', view: cleanView(own(r, 'view'), columns.length, columns) }
}

// ── CSV ──
function splitCsv (text, delim) {
  const rows = []; let row = []; let cell = ''; let q = false
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]
    if (q) { if (ch === '"') { if (text[i + 1] === '"') { cell += '"'; i++ } else q = false } else cell += ch }
    else if (ch === '"' && cell === '') q = true
    else if (ch === delim) { row.push(cell); cell = '' }
    else if (ch === '\n' || ch === '\r') { if (ch === '\r' && text[i + 1] === '\n') i++; row.push(cell); cell = ''; rows.push(row); row = []; if (rows.length > LIMITS.rows + 1) break }
    else cell += ch
  }
  if (cell !== '' || row.length) { row.push(cell); rows.push(row) }
  return rows.filter(r => r.some(c => c.trim() !== ''))
}
const sniffDelim = (text) => { const head = text.split(/\r?\n/).slice(0, 5).join('\n'); const c = { ',': 0, ';': 0, '\t': 0, '|': 0 }; for (const ch of head) if (ch in c) c[ch]++; return Object.keys(c).sort((a, b) => c[b] - c[a])[0] && c[Object.keys(c).sort((a, b) => c[b] - c[a])[0]] > 0 ? Object.keys(c).sort((a, b) => c[b] - c[a])[0] : ',' }

/** read CSV text (comma, semicolon, tab or bar; quotes; the first line is the header unless header is false). Returns { ok, dataset, warnings } or { ok:false, error } */
export function parseCsv (text, opts = {}) {
  if (typeof text !== 'string' || !text.trim()) return { ok: false, error: 'There is no text to read.' }
  const warnings = []; let t = text; if (t.length > LIMITS.csv) { t = t.slice(0, LIMITS.csv); warnings.push('The text was cut at ' + LIMITS.csv + ' characters.') }
  const delim = typeof opts.delimiter === 'string' && opts.delimiter.length === 1 ? opts.delimiter : sniffDelim(t)
  const all = splitCsv(t.replace(/^﻿/, ''), delim); if (!all.length) return { ok: false, error: 'There are no rows in that text.' }
  const header = opts.header !== false; const width = Math.min(LIMITS.cols, Math.max(...all.slice(0, 200).map(r => r.length)))
  if (all.some(r => r.length > LIMITS.cols)) warnings.push('Columns past ' + LIMITS.cols + ' were dropped.')
  const names = header ? all[0].slice(0, width).map(c => c.trim()) : []; const body = (header ? all.slice(1) : all).slice(0, LIMITS.rows)
  if (all.length - (header ? 1 : 0) > LIMITS.rows) warnings.push('Rows past ' + LIMITS.rows + ' were dropped.')
  const cols = []; for (let c = 0; c < width; c++) { const vals = body.map(r => (r[c] ?? '').trim()).filter(v => v !== ''); cols.push({ name: names[c] || 'col' + (c + 1), type: vals.length && vals.every(v => toNum(v) !== null) ? 'number' : 'text' }) }
  const ds = sanitizeDataset({ name: opts.name, columns: cols, rows: body.map(r => cols.map((c, i) => (c.type === 'number' ? ((r[i] ?? '').trim() === '' ? null : toNum(r[i])) : (r[i] ?? '')))) })
  if (!ds.columns.length) return { ok: false, error: 'No columns were found.' }
  const missing = ds.rows.reduce((n, r) => n + r.filter((v, i) => v === null || (ds.columns[i].type === 'text' && v === '')).length, 0); if (missing) warnings.push(missing + ' empty cell' + (missing === 1 ? '' : 's') + '.')
  return { ok: true, dataset: ds, warnings }
}
const csvCell = (v, type) => { if (v === null || v === undefined) return ''; let s = String(v); if (type === 'text' && /^[=+\-@\t\r]/.test(s)) s = "'" + s; return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s }
/** CSV text of a dataset (text that starts with = + - @ gets a leading quote mark so a spreadsheet does not run it as a formula) */
export function toCsv (ds) { const d = sanitizeDataset(ds); return [d.columns.map(c => csvCell(c.name, 'text')).join(','), ...d.rows.map(r => r.map((v, i) => csvCell(v, d.columns[i].type)).join(','))].join('\n') + '\n' }

// ── editing (immutable; each returns { ok, dataset } or { ok:false, error }) ──
const done = (ds) => ({ ok: true, dataset: sanitizeDataset(ds) })
const colIndex = (ds, c) => { if (Number.isInteger(c)) return c >= 0 && c < ds.columns.length ? c : -1; const i = ds.columns.findIndex(x => x.name.toLowerCase() === String(c).toLowerCase()); if (i >= 0) return i; const n = Number(c); return Number.isInteger(n) && n >= 0 && n < ds.columns.length && String(c).trim() !== '' ? n : -1 }
export { colIndex as columnIndex }
export function addColumn (ds, name, type = 'number') {
  const d = sanitizeDataset(ds); if (d.columns.length >= LIMITS.cols) return { ok: false, error: 'A dataset holds at most ' + LIMITS.cols + ' columns.' }
  if (!TYPES.includes(type)) return { ok: false, error: 'type is number or text' }
  return done({ ...d, columns: [...d.columns, { name, type }], rows: d.rows.map(r => [...r, type === 'number' ? null : '']) })
}
export function removeColumn (ds, c) { const d = sanitizeDataset(ds); const i = colIndex(d, c); if (i < 0) return { ok: false, error: 'There is no column ' + c + '.' }; return done({ ...d, columns: d.columns.filter((_, k) => k !== i), rows: d.rows.map(r => r.filter((_, k) => k !== i)) }) }
export function renameColumn (ds, c, name) { const d = sanitizeDataset(ds); const i = colIndex(d, c); if (i < 0) return { ok: false, error: 'There is no column ' + c + '.' }; return done({ ...d, columns: d.columns.map((x, k) => (k === i ? { ...x, name } : x)) }) }
export function addRow (ds, values = []) {
  const d = sanitizeDataset(ds); if (d.rows.length >= LIMITS.rows) return { ok: false, error: 'A dataset holds at most ' + LIMITS.rows + ' rows.' }
  const v = Array.isArray(values) ? values : []; return done({ ...d, rows: [...d.rows, d.columns.map((c, i) => (c.type === 'number' ? toNum(v[i]) : String(v[i] ?? '')))] })
}
export function removeRow (ds, r) { const d = sanitizeDataset(ds); const i = Number(r); if (!Number.isInteger(i) || i < 0 || i >= d.rows.length) return { ok: false, error: 'There is no row ' + r + ' (rows count from 0; there are ' + d.rows.length + ').' }; return done({ ...d, rows: d.rows.filter((_, k) => k !== i) }) }
export function setCell (ds, r, c, value) {
  const d = sanitizeDataset(ds); const ri = Number(r); const ci = colIndex(d, c)
  if (!Number.isInteger(ri) || ri < 0 || ri >= d.rows.length) return { ok: false, error: 'There is no row ' + r + '.' }; if (ci < 0) return { ok: false, error: 'There is no column ' + c + '.' }
  if (d.columns[ci].type === 'number' && value !== '' && value !== null && toNum(value) === null) return { ok: false, error: d.columns[ci].name + ' is a number column; "' + clip(value, 30) + '" is not a number.' }
  const rows = d.rows.map(x => x.slice()); rows[ri][ci] = d.columns[ci].type === 'number' ? toNum(value) : String(value ?? ''); return done({ ...d, rows })
}
/** join more rows from CSV text onto a dataset (the columns are matched by name; unknown columns are ignored) */
export function appendCsv (ds, text) {
  const d = sanitizeDataset(ds); const p = parseCsv(text); if (!p.ok) return p
  const map = d.columns.map(c => p.dataset.columns.findIndex(x => x.name.toLowerCase() === c.name.toLowerCase())); if (map.every(i => i < 0)) return { ok: false, error: 'None of the columns match by name.' }
  const room = LIMITS.rows - d.rows.length; const add = p.dataset.rows.slice(0, Math.max(0, room)).map(r => d.columns.map((c, i) => (map[i] < 0 ? (c.type === 'number' ? null : '') : (c.type === 'number' ? toNum(r[map[i]]) : String(r[map[i]] ?? '')))))
  return { ...done({ ...d, rows: [...d.rows, ...add] }), added: add.length, dropped: p.dataset.rows.length - add.length }
}

// ── statistics ──
/** numbers of one column; numeric: count, missing, min, max, sum, mean, median, stdev; text: count, missing, distinct, top (the most common three) */
export function columnStats (ds, c) {
  const d = sanitizeDataset(ds); const i = colIndex(d, c); if (i < 0) return { ok: false, error: 'There is no column ' + c + '.' }
  const col = d.columns[i]; const cells = d.rows.map(r => r[i])
  if (col.type === 'number') {
    const v = cells.filter(isNum); const missing = cells.length - v.length; if (!v.length) return { ok: true, name: col.name, type: 'number', count: 0, missing }
    const s = v.slice().sort((a, b) => a - b); const sum = v.reduce((a, b) => a + b, 0); const mean = sum / v.length; const mid = s.length >> 1
    const median = s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2; const stdev = Math.sqrt(v.reduce((a, b) => a + (b - mean) ** 2, 0) / v.length)
    return { ok: true, name: col.name, type: 'number', count: v.length, missing, min: s[0], max: s[s.length - 1], sum: round6(sum), mean: round6(mean), median: round6(median), stdev: round6(stdev) }
  }
  const t = cells.filter(x => x !== ''); const tally = new Map(); for (const x of t) tally.set(x, (tally.get(x) ?? 0) + 1)
  const top = [...tally.entries()].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).slice(0, 3).map(([value, n]) => ({ value, n }))
  return { ok: true, name: col.name, type: 'text', count: t.length, missing: cells.length - t.length, distinct: tally.size, top }
}
/** Pearson correlation of two number columns over the rows where both have a number */
export function correlation (ds, a, b) {
  const d = sanitizeDataset(ds); const i = colIndex(d, a); const j = colIndex(d, b)
  if (i < 0 || j < 0) return { ok: false, error: 'Name two columns that exist.' }; if (d.columns[i].type !== 'number' || d.columns[j].type !== 'number') return { ok: false, error: 'Both columns must be number columns.' }
  const p = d.rows.filter(r => isNum(r[i]) && isNum(r[j])); if (p.length < 3) return { ok: true, n: p.length, r: null, strength: 'too few rows to say' }
  const mx = p.reduce((s, r) => s + r[i], 0) / p.length; const my = p.reduce((s, r) => s + r[j], 0) / p.length
  let sxy = 0; let sxx = 0; let syy = 0; for (const r of p) { sxy += (r[i] - mx) * (r[j] - my); sxx += (r[i] - mx) ** 2; syy += (r[j] - my) ** 2 }
  if (sxx === 0 || syy === 0) return { ok: true, n: p.length, r: null, strength: 'one column does not change' }
  const r = round6(sxy / Math.sqrt(sxx * syy)); const a2 = Math.abs(r)
  return { ok: true, n: p.length, r, strength: (a2 >= 0.8 ? 'strong' : a2 >= 0.5 ? 'moderate' : a2 >= 0.2 ? 'weak' : 'no clear') + (r < 0 ? ' negative' : r > 0 ? ' positive' : '') + ' relationship (it shows how two columns move together, not that one causes the other)' }
}

// ── asking questions of the rows ──
/** "price>2", "name contains bread", "qty != 0" -> { col, op, value } or null */
export function parseWhere (ds, text) {
  const d = sanitizeDataset(ds); const m = /^\s*(.+?)\s*(<=|>=|!=|=|<|>|\s+contains\s+)\s*(.*?)\s*$/i.exec(String(text ?? '')); if (!m) return null
  const col = colIndex(d, m[1].trim().replace(/^"|"$/g, '')); if (col < 0) return null; const op = /contains/i.test(m[2]) ? 'contains' : m[2]; return { col, op, value: m[3].replace(/^"|"$/g, '') }
}
const test = (cell, type, op, value) => {
  if (type === 'number') { const n = toNum(value); if (!isNum(cell) || n === null) return false; return op === '=' ? cell === n : op === '!=' ? cell !== n : op === '<' ? cell < n : op === '<=' ? cell <= n : op === '>' ? cell > n : op === '>=' ? cell >= n : false }
  const a = String(cell).toLowerCase(); const b = String(value).toLowerCase(); return op === '=' ? a === b : op === '!=' ? a !== b : op === 'contains' ? a.includes(b) : op === '<' ? a < b : op === '<=' ? a <= b : op === '>' ? a > b : op === '>=' ? a >= b : false
}
/** row numbers that pass every filter, in the sort order: where = [{col,op,value}], sort = { col, dir:'asc'|'desc' }, limit. Missing numbers sort last. */
export function query (ds, q = {}) {
  const d = sanitizeDataset(ds); const where = Array.isArray(q.where) ? q.where : []
  for (const w of where) if (!w || !Number.isInteger(w.col) || w.col < 0 || w.col >= d.columns.length || !OPS.includes(w.op)) return { ok: false, error: 'A filter needs an existing column and one of: ' + OPS.join(' ') }
  let idx = d.rows.map((_, i) => i).filter(i => where.every(w => test(d.rows[i][w.col], d.columns[w.col].type, w.op, w.value)))
  const s = q.sort; if (s && Number.isInteger(s.col) && s.col >= 0 && s.col < d.columns.length) {
    const t = d.columns[s.col].type; const dir = s.dir === 'desc' ? -1 : 1
    idx = idx.sort((a, b) => { const x = d.rows[a][s.col]; const y = d.rows[b][s.col]; if (t === 'number') { if (!isNum(x) && !isNum(y)) return a - b; if (!isNum(x)) return 1; if (!isNum(y)) return -1; return (x - y) * dir || a - b } return (String(x).localeCompare(String(y)) * dir) || a - b })
  }
  const lim = clampI(q.limit, 1, LIMITS.rows, LIMITS.rows); return { ok: true, rows: idx.slice(0, lim), total: idx.length }
}
/** total up a column per value of another: [{ key, value, n }] for count, sum, mean, min, max (keys in order of first appearance, capped) */
export function groupBy (ds, by, agg = 'count', of = -1) {
  const d = sanitizeDataset(ds); const bi = colIndex(d, by); if (bi < 0) return { ok: false, error: 'There is no column ' + by + '.' }
  if (!AGGS.includes(agg)) return { ok: false, error: 'agg is one of: ' + AGGS.join(', ') }
  const oi = agg === 'count' ? -1 : colIndex(d, of); if (agg !== 'count' && (oi < 0 || d.columns[oi].type !== 'number')) return { ok: false, error: agg + ' needs a number column to total (of).' }
  const m = new Map(); for (const r of d.rows) { const k = String(r[bi] ?? ''); if (!m.has(k) && m.size >= LIMITS.groups) continue; const g = m.get(k) ?? { key: k, n: 0, sum: 0, min: null, max: null, k: 0 }; g.n++; if (oi >= 0 && isNum(r[oi])) { g.sum += r[oi]; g.k++; g.min = g.min === null ? r[oi] : Math.min(g.min, r[oi]); g.max = g.max === null ? r[oi] : Math.max(g.max, r[oi]) } m.set(k, g) }
  const val = (g) => (agg === 'count' ? g.n : agg === 'sum' ? g.sum : agg === 'mean' ? (g.k ? g.sum / g.k : null) : agg === 'min' ? g.min : g.max)
  return { ok: true, groups: [...m.values()].map(g => ({ key: g.key, value: val(g) === null ? null : round6(val(g)), n: g.n })) }
}

// ── what a view needs ──
/** { mode, points:[{ row, label, x, y }], xMin, xMax, yMin, yMax, note } for bars (one value per row), points (x and y numbers) or table (nothing to plot) */
export function chartData (ds) {
  const d = sanitizeDataset(ds); const v = d.view; const yi = v.y; const out = { mode: v.mode, points: [], xMin: 0, xMax: 1, yMin: 0, yMax: 1, note: '' }
  if (v.mode === 'table') return out
  if (yi < 0) { out.note = 'This dataset has no number column to draw.'; return out }
  const labelOf = (r, i) => (v.x >= 0 ? String(d.rows[i][v.x] ?? '') : String(i + 1)); const take = []
  for (let i = 0; i < d.rows.length && take.length < v.shown; i++) { const y = d.rows[i][yi]; if (!isNum(y)) continue; if (v.mode === 'points') { const x = v.x >= 0 && d.columns[v.x].type === 'number' ? d.rows[i][v.x] : i; if (!isNum(x)) continue; take.push({ row: i, label: labelOf(null, i), x, y }) } else take.push({ row: i, label: labelOf(null, i), x: take.length, y }) }
  if (!take.length) { out.note = 'No rows have a number in ' + d.columns[yi].name + '.'; return out }
  out.points = take; const xs = take.map(p => p.x); const ys = take.map(p => p.y)
  out.xMin = Math.min(...xs); out.xMax = Math.max(...xs); out.yMin = v.mode === 'bars' ? Math.min(0, ...ys) : Math.min(...ys); out.yMax = v.mode === 'bars' ? Math.max(0, ...ys) : Math.max(...ys)
  if (out.xMax === out.xMin) out.xMax = out.xMin + 1; if (out.yMax === out.yMin) out.yMax = out.yMin + 1
  return out
}
export const describeDataset = (ds) => { const d = sanitizeDataset(ds); return `"${d.name}": ${d.rows.length} row${d.rows.length === 1 ? '' : 's'} x ${d.columns.length} column${d.columns.length === 1 ? '' : 's'} (${d.columns.map(c => c.name + (c.type === 'number' ? '#' : '')).join(', ')}), shown as ${d.view.mode}` }
/** two small examples, clearly invented, so there is something to look at */
export const SAMPLES = {
  demo: 'month,sales,visits\nJan,120,900\nFeb,135,1000\nMar,150,1100\nApr,142,1050\nMay,170,1300\nJun,190,1450\nJul,185,1400\nAug,210,1600\n',
  shop: 'item,price,stock,category\nbread,3.5,40,bakery\nmilk,2.2,60,dairy\ncheese,6.8,25,dairy\ncake,12,8,bakery\napples,4.1,80,produce\npears,4.6,55,produce\n'
}
