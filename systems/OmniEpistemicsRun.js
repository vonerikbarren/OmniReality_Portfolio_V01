/**
 * systems/OmniEpistemicsRun.js (V304) - run an Epistemics chain forward, and the fields that push on it.
 *   A FIELD is a node (nodeKind 'epistemicsField'): a sphere of influence of one kind (herd, emotional gravity, incentive, authority, identity). Nodes inside it feel it, most at the centre.
 *   A RUN starts at an Event and plays steps. Each step every node that has not passed its story on gets a seeded roll against a chance (utils/OmniEpistemicsRunModel.js); winners make the next layer
 *   through SERVICES.epistemics.derive (so each new node is append-only, has lineage, and is joined by a line that lights up). When it ends it makes ONE Documentary that summarises it. The numbers are
 *   model output with chosen coefficients; nothing here decides what is true. Same seed, same run. Undo deletes the nodes the run made.
 *   SERVICES.epirun: createField getField setField fields pressure startRun step play pause stop undo state summary
 *   Events in: omni:epifield-create {opts}.  Events out: omni:epirun-changed {state, step, nodes}.
 */
import * as THREE from 'three'
import * as R from '../utils/OmniEpistemicsRunModel.js'
import { KIND_EPISTEMICS, KIND_EPI_FIELD, GEO_EPI_FIELD, SERVICES } from '../utils/OmniExtraKinds.js'

const PIN_DISTANCE = 7, PERSIST_MS = 300
const send = (n, d) => { try { window.dispatchEvent(new CustomEvent(n, { detail: d })) } catch (_) { /* no window */ } }
const newId = () => 'omni_' + Math.random().toString(36).slice(2, 8)
const okId = (v) => typeof v === 'string' && /^[\w-]{1,64}$/.test(v)
const NOT = { ok: false, error: 'That is not an Epistemics field.' }
const nowMs = () => (typeof performance !== 'undefined' ? performance.now() : Date.now())

export default class OmniEpistemicsRun {
  constructor (context, omniNode = null) { this.ctx = context; this.omniNode = omniNode ?? context?.omniNode ?? null; this._inited = false; this._bound = []; this._persist = new Map(); this._run = null; this._seq = 1 }
  init () {
    if (this._inited) return; this._inited = true
    const on = (n, fn) => { const h = (e) => fn(e.detail ?? {}, e); window.addEventListener(n, h); this._bound.push([n, h]) }
    on('omni:epifield-create', (d, e) => { const out = this.createField(d); if (e.detail && typeof e.detail === 'object') e.detail.out = out })
    on('omni:node-deleted', (d) => { const r = this._run; if (r && (d?.id === r.from)) this.stop() })
    SERVICES.epirun = this
  }
  destroy () { this._persist.forEach(t => clearTimeout(t)); this._persist.clear(); for (const [n, h] of this._bound) window.removeEventListener(n, h); this._bound = []; this._run = null; if (SERVICES.epirun === this) SERVICES.epirun = null }
  onResize () {}

  // ── fields ──
  _data (id) { return this.omniNode?.getNodeData?.(id) ?? null }
  isField (id) { return this._data(id)?.nodeKind === KIND_EPI_FIELD }
  fields () { try { return (this.omniNode?.getAllNodes?.() ?? []).filter(d => d?.nodeKind === KIND_EPI_FIELD).map(d => d.id) } catch (_) { return [] } }
  getField (id) {
    const d = this._data(id); if (!d || d.nodeKind !== KIND_EPI_FIELD) return null
    const f = R.sanitizeField(d.field); d.field = f; return f
  }
  _posOf (id) { const m = this.omniNode?.getMeshById?.(id); return m ? m.position.toArray() : null }
  _position (o) {
    const p = o?.position; if (Array.isArray(p) && p.length >= 3 && p.slice(0, 3).every(Number.isFinite)) return [p[0], p[1], p[2]]
    const cam = this.ctx.camera; const dir = new THREE.Vector3(); cam.getWorldDirection(dir); const q = cam.position.clone().addScaledVector(dir, PIN_DISTANCE); return [q.x, q.y, q.z]
  }
  createField (opts = {}) {
    try {
      const o = opts && typeof opts === 'object' ? opts : {}; const f = R.sanitizeField({ kind: o.kind, radius: o.radius, strength: o.strength, label: o.label })
      const id = okId(o.id) ? o.id : newId(); if (this._data(id)) return { ok: false, error: 'There is already a node called ' + id }
      send('omni:node-create-request', { nodeKind: KIND_EPI_FIELD, field: f, id, label: f.label, geometry: GEO_EPI_FIELD, primitive: 'objective', color: R.FIELD_INFO[f.kind].color, position: this._position(o), rotation: [0, 0, 0], scale: [1, 1, 1], noParent: true, noSelect: o.select !== true })
      if (this.omniNode && !this._data(id)) return { ok: false, error: 'The field could not be made.' }
      return { ok: true, nodeId: id, field: f }
    } catch (err) { return { ok: false, error: String(err?.message ?? err) } }
  }
  setField (id, patch) {
    const cur = this.getField(id); const d = this._data(id); if (!cur || !d) return NOT
    const p = patch && typeof patch === 'object' ? patch : {}; const next = R.sanitizeField({ ...cur, ...p })
    if (p.label === undefined && p.kind !== undefined && p.kind !== cur.kind && cur.label === R.FIELD_INFO[cur.kind].label) next.label = R.FIELD_INFO[next.kind].label
    d.field = next; d.label = next.label; try { this.omniNode?.getMeshById?.(id)?.userData?.fieldView?.setLook(next.kind, next.radius, next.strength) } catch (_) { /* no mesh */ }
    send('omni:epirun-changed', { field: id }); this._persistSoon(id); return { ok: true, field: next }
  }
  _persistSoon (id) { clearTimeout(this._persist.get(id)); this._persist.set(id, setTimeout(() => this.flush(id), PERSIST_MS)) }
  flush (id) { clearTimeout(this._persist.get(id)); this._persist.delete(id); const d = this._data(id); if (!d) return false; send('omni:force-save', {}); send('omni:node-updated', { id, data: d }); return true }
  _fieldList () { const out = []; for (const id of this.fields()) { const f = this.getField(id); const pos = this._posOf(id); if (f && pos) out.push({ id, kind: f.kind, radius: f.radius, strength: f.strength, pos }) } return out }
  /** the pressure on an Epistemics node right now: what each force is, and which fields act on it */
  pressure (nodeId) {
    const pos = this._posOf(nodeId); if (!pos) return { ok: false, error: 'There is no node ' + nodeId }
    const p = R.pressureAt(pos, this._fieldList()); return { ok: true, ...p }
  }

  // ── a run ──
  /** a stable name for the next node of a run, so the same seed rolls the same dice (a clash gets a short suffix) */
  _nameFor (tag) { const r = this._run; let id = ('rn' + r.cfg.seed + '_' + tag).slice(0, 60); let n = 2; while (this._data(id)) id = ('rn' + r.cfg.seed + '_' + tag).slice(0, 56) + '_' + (n++); return id }
  _snapshot (ids) {
    const E = SERVICES.epistemics; const members = new Set(ids); const out = []
    for (const id of ids) {
      const e = E?.get(id); if (!e) continue; const pos = this._posOf(id) ?? [0, 0, 0]
      let kids = 0; for (const o of ids) { if (o !== id && E.get(o)?.derivedFrom?.includes(id) && members.has(o)) kids++ }
      out.push({ id, layer: e.layer, attrs: e.attrs, pos, kids, text: e.text })
    }
    return out
  }
  startRun (opts = {}) {
    try {
      const E = SERVICES.epistemics; if (!E) return { ok: false, error: 'The epistemics module is not running.' }
      if (this._run && this._run.state !== 'done') return { ok: false, error: 'A run is already going; stop it first.' }
      const o = opts && typeof opts === 'object' ? opts : {}; const from = String(o.from ?? this.omniNode?.getSelectedId?.() ?? '')
      const e = E.get(from); if (!e) return { ok: false, error: 'Start from an Epistemics node (select an Event, or give from(id)).' }
      if (e.layer !== 'event') return { ok: false, error: 'A run starts at an Event; that node is a ' + e.layer + '.' }
      const cfg = R.sanitizeRun({ from, steps: o.steps, seed: o.seed, witnesses: o.witnesses, every: o.every, auto: o.auto })
      this._run = { cfg, from, ids: [from], step: 0, state: 'paused', t: 0, lastSeed: cfg.seed, doc: null, log: [] }
      if (cfg.auto) this.play()
      this._announce(); return { ok: true, from, seed: cfg.seed, steps: cfg.steps, state: this._run.state }
    } catch (err) { return { ok: false, error: String(err?.message ?? err) } }
  }
  /** one step of the run; ends it (and makes the Documentary) when the steps are used up or nothing more can happen */
  step () {
    try {
      const r = this._run; if (!r) return { ok: false, error: 'There is no run; start one first.' }; if (r.state === 'done') return { ok: false, error: 'The run is finished.' }
      const E = SERVICES.epistemics; const c = r.cfg; r.step++
      const snap = this._snapshot(r.ids); const room = R.RUN_LIMITS.maxNodes - r.ids.length
      const plan = R.planStep(snap, r.step, { seed: c.seed, witnesses: c.witnesses, fields: this._fieldList(), room })
      const made = []
      for (const a of plan) {
        if (!a.spawn) continue
        const out = E.derive(a.from, a.step, { seed: a.seed, id: this._nameFor(String(r.ids.length)) }); if (!out.ok) { r.log.push({ step: r.step, from: a.from, error: out.error }); continue }
        r.ids.push(out.nodeId); made.push(out.nodeId); try { SERVICES.lines?.pulse({ from: a.from, to: out.nodeId }) } catch (_) { /* the light is a bonus */ }
      }
      r.log.push({ step: r.step, planned: plan.length, made: made.length })
      const after = this._snapshot(r.ids)
      if (r.step >= c.steps || r.ids.length >= R.RUN_LIMITS.maxNodes || !R.canContinue(after, c.witnesses)) this._finish()
      this._announce(); return { ok: true, step: r.step, made, state: r.state, nodes: r.ids.length }
    } catch (err) { return { ok: false, error: String(err?.message ?? err) } }
  }
  _finish () {
    const r = this._run; if (!r || r.state === 'done') return; const E = SERVICES.epistemics
    const snap = this._snapshot(r.ids); const sum = R.summaryOf(snap, this._fieldList()); const top = R.strongest(snap)
    const src = top && ['narrative', 'observation', 'event'].includes(top.layer) ? top.id : r.from
    const out = E.derive(src, 'represent', { text: sum.text, seed: r.cfg.seed, id: this._nameFor('doc') })
    if (out.ok) { r.ids.push(out.nodeId); r.doc = out.nodeId; try { SERVICES.lines?.pulse({ from: src, to: out.nodeId }) } catch (_) { /* bonus */ } } else r.log.push({ error: out.error })
    r.summary = { ...sum, documentary: r.doc }; r.state = 'done'
  }
  play () { const r = this._run; if (!r) return { ok: false, error: 'There is no run; start one first.' }; if (r.state === 'done') return { ok: false, error: 'The run is finished.' }; r.state = 'playing'; r.t = nowMs(); this._announce(); return { ok: true, state: 'playing' } }
  pause () { const r = this._run; if (!r) return { ok: false, error: 'There is no run.' }; if (r.state === 'playing') r.state = 'paused'; this._announce(); return { ok: true, state: r.state } }
  stop () { const r = this._run; if (!r) return { ok: true, state: 'none' }; if (r.state !== 'done') this._finish(); this._announce(); return { ok: true, state: r.state, documentary: r.doc } }
  /** delete every node the run made (the Event it started from stays) */
  undo () {
    const r = this._run; if (!r) return { ok: false, error: 'There is no run to undo.' }
    const gone = r.ids.filter(id => id !== r.from); for (const id of gone) send('omni:node-delete-request', { id }); this._run = null; this._announce(); return { ok: true, removed: gone.length }
  }
  update () { const r = this._run; if (!r || r.state !== 'playing') return; const t = nowMs(); if (t - r.t >= r.cfg.every * 1000) { r.t = t; this.step() } }
  state () { const r = this._run; return r ? { state: r.state, from: r.from, step: r.step, steps: r.cfg.steps, seed: r.cfg.seed, nodes: r.ids.length, documentary: r.doc } : { state: 'none' } }
  summary () { const r = this._run; if (!r) return null; return r.summary ?? R.summaryOf(this._snapshot(r.ids), this._fieldList()) }
  members () { return this._run ? [...this._run.ids] : [] }
  _announce () { send('omni:epirun-changed', this.state()) }
}
