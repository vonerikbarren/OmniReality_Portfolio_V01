/**
 * systems/OmniDatasets.js (V308) - the runtime of the OmniDataNode: a small table of data standing in the scene as bars, points or a table sheet.
 * Import / export CSV, edit rows, columns and cells, statistics, filter / sort, group and total, correlation, and a pointer to the SourceNode the numbers came from.
 * The node never fetches anything; data arrives by paste, file or command.
 *   data.dataset (utils/OmniDataModel.js) is saved with the node.
 *   SERVICES.datasets: create get set list info importCsv exportCsv setCell addRow removeRow addColumn removeColumn renameColumn stats query group correlate linkSource place aimPoint
 *   Events in: omni:data-create {opts}.  Events out: omni:data-changed {nodeId}.
 */
import * as THREE from 'three'
import * as D from '../utils/OmniDataModel.js'
import * as LM from '../utils/OmniLineModel.js'
import { cellCheck } from '../utils/OmniStorefrontModel.js'
import { KIND_DATA, GEO_DATA, SERVICES } from '../utils/OmniExtraKinds.js'

const PERSIST_MS = 300
const send = (n, d) => { try { window.dispatchEvent(new CustomEvent(n, { detail: d })) } catch (_) { /* no window */ } }
const newId = () => 'omni_' + Math.random().toString(36).slice(2, 8)
const okId = (v) => typeof v === 'string' && /^[\w-]{1,64}$/.test(v)
const NOT = { ok: false, error: 'That is not a Data node.' }

export default class OmniDatasets {
  constructor (context, omniNode = null) { this.ctx = context; this.omniNode = omniNode ?? context?.omniNode ?? null; this._inited = false; this._bound = []; this._persist = new Map(); this._clean = new WeakSet() }
  init () {
    if (this._inited) return; this._inited = true
    const on = (n, fn) => { const h = (e) => fn(e.detail ?? {}, e); window.addEventListener(n, h); this._bound.push([n, h]) }
    on('omni:data-create', (d, e) => { const out = this.create(d); if (e.detail && typeof e.detail === 'object') e.detail.out = out })
    on('omni:extra-mesh-released', (d) => { if (d.kind === KIND_DATA) this._forget(d.id) })
    SERVICES.datasets = this
  }
  destroy () { this._persist.forEach(t => clearTimeout(t)); this._persist.clear(); for (const [n, h] of this._bound) window.removeEventListener(n, h); this._bound = []; if (SERVICES.datasets === this) SERVICES.datasets = null; this._inited = false }
  update () {}
  onResize () {}

  _data (id) { return this.omniNode?.getNodeData?.(id) ?? null }
  _mesh (id) { return this.omniNode?.getMeshById?.(id) ?? null }
  isNode (id) { return this._data(id)?.nodeKind === KIND_DATA }
  list () { try { return (this.omniNode?.getAllNodes?.() ?? []).filter(d => d?.nodeKind === KIND_DATA).map(d => d.id) } catch (_) { return [] } }
  get (id) { const d = this._data(id); if (!d || d.nodeKind !== KIND_DATA) return null; if (!this._clean.has(d.dataset)) { d.dataset = D.sanitizeDataset(d.dataset); this._clean.add(d.dataset) } return d.dataset }
  _forget (id) { clearTimeout(this._persist.get(id)); this._persist.delete(id) }
  _persistSoon (id) { clearTimeout(this._persist.get(id)); this._persist.set(id, setTimeout(() => this.flush(id), PERSIST_MS)) }
  flush (id) { clearTimeout(this._persist.get(id)); this._persist.delete(id); const d = this._data(id); if (!d) return false; send('omni:force-save', {}); send('omni:node-updated', { id, data: d }); return true }
  info (id) { const ds = this.get(id); return ds ? { ok: true, dataset: ds, text: D.describeDataset(ds), draw: this._mesh(id)?.userData?.dataView?.info ?? null } : NOT }

  _commit (id, ds) {
    const d = this._data(id); if (!d) return NOT; d.dataset = D.sanitizeDataset(ds); this._clean.add(d.dataset); d.label = d.dataset.name
    try { this._mesh(id)?.userData?.dataView?.rebuild(d.dataset) } catch (_) { /* no mesh yet */ }
    send('omni:data-changed', { nodeId: id }); this._persistSoon(id); return { ok: true, dataset: d.dataset }
  }
  _edit (id, fn) { const ds = this.get(id); if (!ds) return NOT; const r = fn(ds); if (!r.ok) return r; const c = this._commit(id, r.dataset); return c.ok ? { ...r, dataset: c.dataset } : c }

  aimPoint () {
    const cam = this.ctx.camera; const dir = new THREE.Vector3(); cam.getWorldDirection(dir)
    if (dir.y < -0.02) { const t = -cam.position.y / dir.y; if (t > 0 && t < 300) return [cam.position.x + dir.x * t, 0, cam.position.z + dir.z * t] }
    dir.y = 0; if (dir.lengthSq() < 1e-6) dir.set(0, 0, -1); dir.normalize(); return [cam.position.x + dir.x * 30, 0, cam.position.z + dir.z * 30]
  }
  _spot (o) {
    const p = o?.position; if (Array.isArray(p) && p.length >= 3 && p.slice(0, 3).every(Number.isFinite)) return { ok: true, position: [p[0], p[1], p[2]] }
    if (o?.on) { const s = SERVICES.map?.areaSurface?.(String(o.on), String(o.area ?? 'a1')); return s ? { ok: true, position: s } : { ok: false, error: 'There is no area ' + (o.area ?? 'a1') + ' on map ' + o.on + '.' } }
    if (o?.in) {
      const cid = String(o.in); const c = SERVICES.containers?.get?.(cid); const cm = this._mesh(cid); if (!c || !cm) return { ok: false, error: cid + ' is not a Container node.' }
      const chk = cellCheck(c, Array.isArray(o.cell) ? o.cell.map(Number) : [0, 1, 0]); if (!chk.ok) return chk
      cm.updateWorldMatrix(true, false); return { ok: true, position: cm.localToWorld(new THREE.Vector3(...chk.point)).toArray(), supported: chk.supported, cellSize: chk.cellSize }
    }
    return { ok: true, position: this.aimPoint() }
  }

  /** make a data node: from csv(text), from sample('demo'|'shop'), or from columns + rows; placed at a point, on a map area, in a container cell, or where you aim */
  create (opts = {}) {
    try {
      const o = opts && typeof opts === 'object' ? opts : {}; let ds
      const text = o.csv ?? (o.sample ? D.SAMPLES[String(o.sample)] : undefined); if (o.sample && !D.SAMPLES[String(o.sample)]) return { ok: false, error: 'Samples: ' + Object.keys(D.SAMPLES).join(', ') }
      if (text !== undefined) { const p = D.parseCsv(String(text), { name: o.name }); if (!p.ok) return p; ds = { ...p.dataset, name: o.name ?? (o.sample ? 'Sample ' + o.sample : 'Data') } }
      else ds = { name: o.name, columns: Array.isArray(o.columns) ? o.columns : [{ name: 'label', type: 'text' }, { name: 'value', type: 'number' }], rows: Array.isArray(o.rows) ? o.rows : [] }
      ds = D.sanitizeDataset({ ...ds, note: o.note, view: { ...(ds.view ?? {}), ...(o.view ?? {}), mode: o.mode ?? o.view?.mode ?? ds.view?.mode } })
      const sp = this._spot(o); if (!sp.ok) return sp
      const id = okId(o.id) ? o.id : newId(); if (this._data(id)) return { ok: false, error: 'There is already a node called ' + id }
      send('omni:node-create-request', { nodeKind: KIND_DATA, dataset: ds, id, label: ds.name, geometry: GEO_DATA, primitive: 'objective', color: '#060a14', position: sp.position, rotation: [0, 0, 0], scale: [1, 1, 1], noParent: true, noSelect: o.select !== true })
      if (this.omniNode && !this._data(id)) return { ok: false, error: 'The data node could not be made.' }
      return { ok: true, nodeId: id, dataset: ds, position: sp.position }
    } catch (err) { return { ok: false, error: String(err?.message ?? err) } }
  }
  /** change the name, note or view (mode, x, y, shown) */
  set (id, patch = {}) {
    return this._edit(id, (ds) => {
      const p = patch && typeof patch === 'object' ? patch : {}; const v = { ...ds.view }
      if (p.mode !== undefined) { if (!D.MODES.includes(p.mode)) return { ok: false, error: 'mode is one of: ' + D.MODES.join(', ') }; v.mode = p.mode }
      for (const k of ['x', 'y']) if (p[k] !== undefined) { const i = p[k] === -1 || p[k] === 'row' || p[k] === 'none' ? -1 : D.columnIndex(ds, p[k]); if (i < 0 && !(p[k] === -1 || p[k] === 'row' || p[k] === 'none')) return { ok: false, error: 'There is no column ' + p[k] + '.' }; if (k === 'y' && i >= 0 && ds.columns[i].type !== 'number') return { ok: false, error: 'y must be a number column.' }; v[k] = i }
      if (p.shown !== undefined) v.shown = Number(p.shown)
      return { ok: true, dataset: { ...ds, name: p.name ?? ds.name, note: p.note ?? ds.note, view: v } }
    })
  }
  importCsv (id, text, o = {}) {
    const ds = this.get(id); if (!ds) return NOT
    if (o.append) { const r = D.appendCsv(ds, text); if (!r.ok) return r; const c = this._commit(id, r.dataset); return { ...c, added: r.added, dropped: r.dropped } }
    const p = D.parseCsv(text, { name: ds.name }); if (!p.ok) return p
    const c = this._commit(id, { ...p.dataset, name: ds.name, note: ds.note, sourceId: ds.sourceId, view: { ...ds.view, x: -1, y: -2 } }); return { ...c, warnings: p.warnings }
  }
  exportCsv (id) { const ds = this.get(id); return ds ? { ok: true, csv: D.toCsv(ds), name: ds.name } : NOT }
  setCell (id, row, col, value) { return this._edit(id, (ds) => D.setCell(ds, row, col, value)) }
  addRow (id, values) { return this._edit(id, (ds) => D.addRow(ds, values)) }
  removeRow (id, row) { return this._edit(id, (ds) => D.removeRow(ds, row)) }
  addColumn (id, name, type) { return this._edit(id, (ds) => D.addColumn(ds, name, type)) }
  removeColumn (id, col) { return this._edit(id, (ds) => D.removeColumn(ds, col)) }
  renameColumn (id, col, name) { return this._edit(id, (ds) => D.renameColumn(ds, col, name)) }
  stats (id, col) { const ds = this.get(id); return ds ? D.columnStats(ds, col) : NOT }
  correlate (id, a, b) { const ds = this.get(id); return ds ? D.correlation(ds, a, b) : NOT }
  group (id, by, agg, of) { const ds = this.get(id); return ds ? D.groupBy(ds, by, agg, of) : NOT }
  /** where: ["price>2", ...] (text) or [{col,op,value}]; sort: "price" | "price desc" | {col,dir}; limit */
  query (id, q = {}) {
    const ds = this.get(id); if (!ds) return NOT
    const where = []; for (const w of (Array.isArray(q.where) ? q.where : q.where ? [q.where] : [])) { const x = typeof w === 'string' ? D.parseWhere(ds, w) : w; if (!x) return { ok: false, error: 'I could not read the filter "' + w + '". Use a column, a sign and a value, like price>2 or item contains bread.' }; where.push(x) }
    let sort = q.sort; if (typeof sort === 'string') { const m = /^(.+?)(?:\s+(asc|desc))?$/i.exec(sort.trim()); const c = m ? D.columnIndex(ds, m[1].trim()) : -1; if (c < 0) return { ok: false, error: 'There is no column ' + sort + '.' }; sort = { col: c, dir: (m[2] ?? 'asc').toLowerCase() } }
    const r = D.query(ds, { where, sort, limit: q.limit }); return r.ok ? { ...r, columns: ds.columns.map(c => c.name), data: r.rows.map(i => ds.rows[i]) } : r
  }
  /** point the dataset at a SourceNode (where the numbers came from); a "cites" line joins them; '' clears it */
  linkSource (id, sourceId) {
    const ds = this.get(id); if (!ds) return NOT
    if (sourceId && !SERVICES.sources?.isNode?.(sourceId)) return { ok: false, error: 'The second node must be a source node.' }
    try { if (ds.sourceId && ds.sourceId !== sourceId) this.omniNode?.disconnectNodes?.(id, ds.sourceId); if (sourceId && this.omniNode?.connectNodes?.(id, sourceId)) this.omniNode?.setEdgeStyle?.(id, sourceId, LM.applyMeaning(null, 'cites')) } catch (_) { /* the line is a bonus */ }
    return this._commit(id, { ...ds, sourceId: sourceId || '' })
  }
  place (id, o = {}) {
    const m = this._mesh(id); if (!this.get(id) || !m) return NOT; const sp = this._spot(o); if (!sp.ok) return sp; const p = sp.position
    send('omni:node-position-set', { id, position: { x: p[0], y: p[1], z: p[2] } }); m.position.set(p[0], p[1], p[2]); m.updateMatrixWorld(true); send('omni:force-save', {}); send('omni:data-changed', { nodeId: id })
    return { ok: true, position: p, supported: sp.supported }
  }
}
