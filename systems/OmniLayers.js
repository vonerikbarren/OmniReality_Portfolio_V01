/**
 * systems/OmniLayers.js (V312) - stacks (layers) of nodes. A stack puts nodes one on top of another (or in any of six directions) using their measured size, so a kiosk, a Data pad and
 * a sphere stack neatly. The first node is the base: move it and the whole stack follows. Stack MODE: while it is on, every node you create lands on top of the selected node and
 * becomes the selected one, so you can keep adding. The stack is saved in each member's data.layer (utils/OmniLayerModel.js).
 *   SERVICES.layers: stacks stackOf get create add remove move flip set hide dissolve relayout mode openPanel closePanel list
 *   Events in: omni:stack-mode {on?}.  Events out: omni:layers-changed {stackId}.
 * Not built: stacks inside a Container cell grid (a stacked node is placed by its measured box, not by cells); nested stacks.
 */
import * as THREE from 'three'
import * as L from '../utils/OmniLayerModel.js'
import { SERVICES } from '../utils/OmniExtraKinds.js'
import { openLayerPanel, closeLayerPanel } from '../ui/OmniLayerPanel.js'

const send = (n, d) => { try { window.dispatchEvent(new CustomEvent(n, { detail: d })) } catch (_) { /* no window */ } }
const newId = () => 'stk_' + Math.random().toString(36).slice(2, 8)
const kindOf = (d) => d?.nodeKind ?? ''
const NOPE = (m) => ({ ok: false, error: m })
const notice = (name, desc) => send('omni:notify-info', { name, desc, holdMs: 2600 })

export default class OmniLayers {
  constructor (context, omniNode = null) { this.ctx = context; this.omniNode = omniNode ?? context?.omniNode ?? null; this._inited = false; this._bound = []; this._mode = false; this._sel = null; this._prev = null; this._baseAt = new Map(); this._age = 0; this._cacheAge = 0; this._cache = null; this._timers = new Set() }
  init () {
    if (this._inited) return; this._inited = true
    const on = (n, fn) => { const h = (e) => fn(e.detail ?? {}, e); window.addEventListener(n, h); this._bound.push([n, h]) }
    on('omni:layers-panel', () => this.openPanel())
    on('omni:stack-mode', (d) => this.mode(typeof d.on === 'boolean' ? d.on : undefined))
    on('omni:node-selected', (d) => { const id = d.node?.id; if (id && id !== this._sel) { this._prev = this._sel; this._sel = id } })
    on('omni:node-created', (d) => this._onCreated(d)); on('omni:extra-mesh-released', () => { this._cache = null }); on('omni:node-deleted', () => { this._cache = null }); on('omni:layers-changed', () => { this._cache = null })
    SERVICES.layers = this
  }
  destroy () { this._timers.forEach(t => clearTimeout(t)); this._timers.clear(); closeLayerPanel(); for (const [n, h] of this._bound) window.removeEventListener(n, h); this._bound = []; if (SERVICES.layers === this) SERVICES.layers = null; this._inited = false }
  onResize () {}

  _data (id) { return this.omniNode?.getNodeData?.(id) ?? null }
  _mesh (id) { return this.omniNode?.getMeshById?.(id) ?? null }
  _all () { try { return this.omniNode?.getAllNodes?.() ?? [] } catch (_) { return [] } }
  /** every stack, read from the nodes: [{ id, name, dir, gap, align, members: [ids bottom..top] }] */
  stacks () {
    if (this._cache) return this._cache
    const by = new Map()
    for (const d of this._all()) { const r = L.readLayer(d?.layer); if (!r) continue; if (!by.has(r.stack)) by.set(r.stack, []); by.get(r.stack).push({ id: d.id, i: r.i, meta: r.meta }) }
    const out = []
    for (const [id, arr] of by) { arr.sort((a, b) => a.i - b.i || (a.id < b.id ? -1 : 1)); const meta = arr.find(m => m.meta)?.meta ?? L.sanitizeStack({}); out.push(L.sanitizeStack({ ...meta, id, members: arr.map(m => m.id) })) }
    this._cache = out; return out
  }
  list () { return this.stacks().map(s => s.id) }
  get (stackId) { return this.stacks().find(s => s.id === stackId) ?? null }
  stackOf (nodeId) { const r = L.readLayer(this._data(nodeId)?.layer); return r ? this.get(r.stack) : null }
  isHidden (nodeId) { return L.readLayer(this._data(nodeId)?.layer)?.hidden === true }
  _flush (ids) { send('omni:force-save', {}); for (const id of ids) { const d = this._data(id); if (d) send('omni:node-updated', { id, data: d }) } }
  /** write a stack into its members (and clear removed nodes) */
  _commit (stack, removed = []) {
    const s = L.sanitizeStack(stack); const touched = []
    for (const id of removed) { const d = this._data(id); if (d && d.layer) { delete d.layer; const m = this._mesh(id); if (m) m.visible = true; touched.push(id) } }
    for (const id of s.members) { const d = this._data(id); if (!d) continue; const hidden = L.readLayer(d.layer)?.hidden === true; d.layer = L.memberRecord(s, id, hidden); touched.push(id) }
    this._cache = null; this._flush(touched); send('omni:layers-changed', { stackId: s.id }); return s
  }
  _check (id) {
    const d = this._data(id); if (!d) return NOPE('No node called ' + id)
    if (!L.stackable(kindOf(d))) return NOPE((d.label || id) + ': ' + L.whyNot(kindOf(d)) + '.')
    if (!this._mesh(id)) return NOPE((d.label || id) + ' is not in the scene right now.')
    return { ok: true }
  }
  _box (id) { const m = this._mesh(id); if (!m) return null; m.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(m); return b.isEmpty() ? null : { min: b.min.toArray(), max: b.max.toArray() } }

  /** put the members in place (the base stays) */
  relayout (stackId) {
    const s = this.get(stackId); if (!s) return NOPE('No stack ' + stackId)
    const ids = s.members.filter(id => this._mesh(id)); const boxes = ids.map(id => this._box(id)); const deltas = L.layoutDeltas(boxes, s)
    ids.forEach((id, i) => { const dl = deltas[i]; if (!dl || (!dl[0] && !dl[1] && !dl[2])) return; const m = this._mesh(id); const p = [m.position.x + dl[0], m.position.y + dl[1], m.position.z + dl[2]]; send('omni:node-position-set', { id, position: { x: p[0], y: p[1], z: p[2] } }); m.position.set(p[0], p[1], p[2]); m.updateMatrixWorld(true) })
    const base = this._mesh(s.members[0]); if (base) this._baseAt.set(stackId, base.position.clone())
    this._applyHidden(s); send('omni:force-save', {}); send('omni:layers-changed', { stackId }); return { ok: true, moved: deltas.filter(d => d[0] || d[1] || d[2]).length }
  }
  _applyHidden (s) { for (const id of s.members) { const m = this._mesh(id); if (m) m.visible = !this.isHidden(id) } }

  /** make a stack of nodes, bottom to top: { name, dir, gap, align, id } */
  create (ids, o = {}) {
    const list = [...new Set((Array.isArray(ids) ? ids : []).map(String))]; if (!list.length) return NOPE('Give the nodes to stack: ids(a,b,c)')
    for (const id of list) { const c = this._check(id); if (!c.ok) return c }
    let s = L.sanitizeStack({ id: L.sanitizeStack({ id: o.id }).id || newId(), name: o.name, dir: o.dir, gap: o.gap, align: o.align, members: list })
    if (this.get(s.id)) return NOPE('There is already a stack called ' + s.id)
    if (s.members.length !== list.length) return NOPE('A stack holds at most ' + L.LIMITS.members + ' nodes.')
    const s2 = L.setStack(s, { dir: o.dir ?? s.dir, gap: o.gap ?? s.gap, align: o.align ?? s.align }); if (!s2.ok) return s2; s = s2.stack
    for (const id of list) { const old = this.stackOf(id); if (old) this._leave(old, id) }
    this._commit(s); const r = this.relayout(s.id); return { ok: true, stackId: s.id, stack: s, moved: r.moved }
  }
  /** target = a stack id or any node (which becomes the base of a new stack) */
  add (target, id, at) {
    const c = this._check(id); if (!c.ok) return c
    let s = this.get(target)
    if (!s) { const c2 = this._check(target); if (!c2.ok) return NOPE('No stack or node called ' + target); s = this.stackOf(target) ?? L.sanitizeStack({ id: newId(), members: [target] }) }
    if (s.members.includes(id) && at === undefined) return NOPE('That node is already in the stack.')
    const old = this.stackOf(id); if (old && old.id !== s.id) this._leave(old, id)
    const r = L.addMember(s, id, at); if (!r.ok) return r
    this._commit(r.stack); const rl = this.relayout(r.stack.id); return { ok: true, stackId: r.stack.id, stack: this.get(r.stack.id), moved: rl.moved }
  }
  _leave (s, id) { const r = L.removeMember(s, id); if (!r.ok) return; if (r.stack.members.length < 2) this._dissolveStack(r.stack, [id, ...r.stack.members]); else this._commit(r.stack, [id]) }
  remove (id) { const s = this.stackOf(id); if (!s) return NOPE('That node is not in a stack.'); this._leave(s, id); return { ok: true } }
  _dissolveStack (s, ids) { this._commit(L.sanitizeStack({ ...s, members: [] }), ids); this._baseAt.delete(s.id) }
  dissolve (stackId) { const s = this.get(stackId); if (!s) return NOPE('No stack ' + stackId); this._dissolveStack(s, s.members); return { ok: true, released: s.members.length } }
  move (id, by) { const s = this.stackOf(id); if (!s) return NOPE('That node is not in a stack.'); const r = L.moveMember(s, id, by); if (!r.ok) return r; this._commit(r.stack); this.relayout(s.id); return { ok: true, from: r.from, to: r.to } }
  flip (stackId) { const s = this.get(stackId); if (!s) return NOPE('No stack ' + stackId); const f = L.flipStack(s); this._commit(f); this.relayout(f.id); return { ok: true } }
  set (stackId, patch) { const s = this.get(stackId); if (!s) return NOPE('No stack ' + stackId); const r = L.setStack(s, patch); if (!r.ok) return r; this._commit(r.stack); this.relayout(stackId); return { ok: true, stack: this.get(stackId) } }
  /** show or hide one layer without leaving the stack */
  hide (id, on = true) { const d = this._data(id); const r = L.readLayer(d?.layer); if (!r) return NOPE('That node is not in a stack.'); d.layer.hidden = on === true; const m = this._mesh(id); if (m) m.visible = !on; this._cache = null; this._flush([id]); send('omni:layers-changed', { stackId: r.stack }); return { ok: true, hidden: on === true } }
  info (stackId) { const s = this.get(stackId); if (!s) return NOPE('No stack ' + stackId); return { ok: true, text: L.describeStack(s), stack: s, members: s.members.map(id => ({ id, label: this._data(id)?.label ?? id, kind: kindOf(this._data(id)) || 'node', hidden: this.isHidden(id) })) } }

  mode (on) { this._mode = on === undefined ? !this._mode : on === true; notice('Stack mode ' + (this._mode ? 'on' : 'off'), this._mode ? 'New nodes land on top of the selected node.' : 'New nodes go where you aim.'); send('omni:stack-mode-changed', { on: this._mode }); return { ok: true, on: this._mode } }
  get stackMode () { return this._mode }
  _onCreated (d) {
    const data = d?.node; if (!this._mode || !data?.id || d.quiet) return
    const id = data.id; const base = this._sel && this._sel !== id ? this._sel : (this._prev && this._prev !== id ? this._prev : this.omniNode?.getSelectedId?.())
    if (!base || base === id || !this._data(base)) return
    const t = setTimeout(() => {
      this._timers.delete(t)
      const r = this.add(base, id); if (!r.ok) { notice('Not stacked', r.error); return }
      send('omni:node-select-by-id', { id })
    }, 90); this._timers.add(t)
  }
  openPanel () { openLayerPanel(this); return { ok: true } }
  closePanel () { closeLayerPanel(); return { ok: true } }

  /** the base moves, the stack follows; hidden layers stay hidden */
  update (delta) {
    this._age += delta; this._cacheAge += delta; if (this._age < 0.1) return; this._age = 0
    if (this._cacheAge > 1) { this._cacheAge = 0; this._cache = null }   // pick up stacks that came from a loaded scene
    for (const s of this.stacks()) {
      const m = this._mesh(s.members[0]); if (!m) continue; const was = this._baseAt.get(s.id)
      if (!was) { this._baseAt.set(s.id, m.position.clone()); this._applyHidden(s); continue }
      if (was.distanceToSquared(m.position) > 1e-8) this.relayout(s.id)
    }
  }
}
