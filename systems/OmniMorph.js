/**
 * systems/OmniMorph.js (V295) — the runtime of the MorphNode: a body that changes between two solid shapes (and a colour) as `progress` goes 0 -> 1.
 *   data.morph (utils/OmniMorphModel.js) is saved with the node. Look morph only: a node turning into another KIND of node is a later stage.
 *   SERVICES.morph: create(opts) get(id) set(id, patch) go(id, target, dur) -> { ok, done } ; start(id, {loop, period}) stop(id) shown(id) list() flush(id)
 *   Events in: omni:morph-node-create {opts}.  Events out: omni:morph-changed {nodeId, reason}, omni:morph-done {nodeId}.
 *   Reduced motion: a go() jumps to its target and a loop stays at its stored progress (no animation).
 */
import * as THREE from 'three'
import * as M from '../utils/OmniMorphModel.js'
import { KIND_MORPH, GEO_MORPH, SERVICES } from '../utils/OmniExtraKinds.js'

const PIN_DISTANCE = 8, PERSIST_MS = 300
const send = (n, d) => { try { window.dispatchEvent(new CustomEvent(n, { detail: d })) } catch (_) { /* no window */ } }
const newId = () => 'omni_' + Math.random().toString(36).slice(2, 8)
const nowS = () => (typeof performance !== 'undefined' ? performance.now() : Date.now()) / 1000

export default class OmniMorph {
  constructor (context, omniNode = null) { this.ctx = context; this.omniNode = omniNode ?? context?.omniNode ?? null; this._inited = false; this._bound = []; this._persist = new Map(); this._tween = new Map(); this._loop = new Map(); this._shown = new Map(); this._calm = false }
  init () {
    if (this._inited) return; this._inited = true
    const on = (n, fn) => { const h = (e) => fn(e.detail ?? {}, e); window.addEventListener(n, h); this._bound.push([n, h]) }
    on('omni:morph-node-create', (d, e) => { const out = this.create(d); if (e.detail && typeof e.detail === 'object') e.detail.out = out })
    on('omni:node-created', (d) => this._fixNode(d.node)); on('omni:extra-mesh-released', (d) => { if (d.kind === KIND_MORPH) this._forget(d.id) })
    try { const q = window.matchMedia?.('(prefers-reduced-motion: reduce)'); this._calm = !!q?.matches; const f = (e) => { this._calm = !!e.matches }; q?.addEventListener?.('change', f); this._bound.push(['__mq', f, q]) } catch (_) { /* no media query */ }
    this._syncAll(); SERVICES.morph = this
  }
  destroy () { this._persist.forEach(t => clearTimeout(t)); this._persist.clear(); for (const [n, h, g] of this._bound) { if (n === '__mq') g?.removeEventListener?.('change', h); else window.removeEventListener(n, h) } this._bound = []; this._tween.clear(); this._loop.clear(); if (SERVICES.morph === this) SERVICES.morph = null; this._inited = false }
  onResize () {}

  // ── store ──
  _data (id) { return this.omniNode?.getNodeData?.(id) ?? null }
  _mesh (id) { return this.omniNode?.getMeshById?.(id) ?? null }
  isNode (id) { return this._data(id)?.nodeKind === KIND_MORPH }
  list () { try { return (this.omniNode?.getAllNodes?.() ?? []).filter(d => d?.nodeKind === KIND_MORPH).map(d => d.id) } catch (_) { return [] } }
  get (id) { const d = this._data(id); if (!d || d.nodeKind !== KIND_MORPH) return null; const s = M.sanitizeMorph(d.morph); d.morph = s; return s }
  /** the eased progress the body is showing right now */
  shown (id) { return this._shown.get(id) ?? null }
  _persistSoon (id) { clearTimeout(this._persist.get(id)); this._persist.set(id, setTimeout(() => this.flush(id), PERSIST_MS)) }
  flush (id) { clearTimeout(this._persist.get(id)); this._persist.delete(id); const d = this._data(id); if (!d) return false; send('omni:force-save', {}); send('omni:node-updated', { id, data: d }); return true }
  _forget (id) { this._tween.delete(id); this._loop.delete(id); this._shown.delete(id); clearTimeout(this._persist.get(id)); this._persist.delete(id) }
  _look (id, progress) { const mesh = this._mesh(id), m = this.get(id); if (mesh?.userData?.morphView && m) this._shown.set(id, mesh.userData.morphView.apply(m, progress)) }
  _fixNode (d) { if (!d || d.nodeKind !== KIND_MORPH) return; d.morph = M.sanitizeMorph(d.morph); this._look(d.id); if (d.morph.running && d.morph.loop !== 'none' && !this._calm) this._loop.set(d.id, nowS()) }
  _syncAll () { try { for (const d of this.omniNode?.getAllNodes?.() ?? []) this._fixNode(d) } catch (_) { /* none yet */ } }

  /** change some settings (sanitized and saved); a tween or loop in progress is left alone unless the patch sets progress */
  set (id, patch = {}, reason = 'edit') {
    const d = this._data(id); if (!d || d.nodeKind !== KIND_MORPH) return { ok: false, error: 'That is not a Morph node.' }
    const p = patch && typeof patch === 'object' ? patch : {}; if ('progress' in p) { this._tween.delete(id); this._loop.delete(id) }
    d.morph = M.sanitizeMorph({ ...d.morph, ...p }); this._look(id); send('omni:morph-changed', { nodeId: id, reason }); this._persistSoon(id); return { ok: true, morph: d.morph }
  }
  /** glide the progress to `target` (0..1) over `dur` seconds. done resolves when it gets there (or is cut short). */
  go (id, target = 1, dur = 1.2) {
    const m = this.get(id); if (!m) return { ok: false, error: 'That is not a Morph node.' }
    this._loop.delete(id); const prev = this._tween.get(id); if (prev) prev.resolve(false)
    if (this._calm) { this.set(id, { progress: target, running: false }, 'go'); return { ok: true, done: Promise.resolve(true) } }
    let resolve; const done = new Promise(r => { resolve = r }); this._tween.set(id, { from: m.progress, t0: nowS(), target: Math.min(1, Math.max(0, Number(target) || 0)), dur, resolve })
    const d = this._data(id); d.morph = { ...m, running: false }; return { ok: true, done }
  }
  /** start a loop: pingpong (0 -> 1 -> 0) or repeat (0 -> 1, again), one full cycle every `period` seconds */
  start (id, o = {}) {
    const d = this._data(id); if (!d || d.nodeKind !== KIND_MORPH) return { ok: false, error: 'That is not a Morph node.' }
    this._tween.get(id)?.resolve(false); this._tween.delete(id)
    d.morph = M.sanitizeMorph({ ...d.morph, loop: o.loop && o.loop !== 'none' ? o.loop : (d.morph.loop === 'none' ? 'pingpong' : d.morph.loop), period: o.period ?? d.morph.period, running: true })
    if (!this._calm) this._loop.set(id, nowS()); send('omni:morph-changed', { nodeId: id, reason: 'start' }); this._persistSoon(id); return { ok: true, morph: d.morph }
  }
  stop (id) {
    const d = this._data(id); if (!d || d.nodeKind !== KIND_MORPH) return { ok: false, error: 'That is not a Morph node.' }
    const shown = this._loop.has(id) ? M.progressAt(d.morph, nowS() - this._loop.get(id)) : d.morph.progress
    this._loop.delete(id); this._tween.get(id)?.resolve(false); this._tween.delete(id); d.morph = M.sanitizeMorph({ ...d.morph, running: false, progress: shown }); this._look(id)
    send('omni:morph-changed', { nodeId: id, reason: 'stop' }); this._persistSoon(id); return { ok: true, morph: d.morph }
  }

  update (delta = 0.016) {
    if (!this._tween.size && !this._loop.size) return
    for (const [id, tw] of [...this._tween]) {
      const d = this._data(id); if (!d || d.nodeKind !== KIND_MORPH) { tw.resolve(false); this._tween.delete(id); continue }
      const s = M.tweenAt(tw.from, tw.target, nowS() - tw.t0, tw.dur); d.morph = { ...d.morph, progress: s.value }; this._look(id)
      if (s.done) { this._tween.delete(id); tw.resolve(true); send('omni:morph-done', { nodeId: id }); this._persistSoon(id) }
    }
    for (const [id, t0] of [...this._loop]) {
      const d = this._data(id); if (!d || d.nodeKind !== KIND_MORPH) { this._loop.delete(id); continue }
      this._look(id, M.progressAt(d.morph, nowS() - t0))
    }
  }

  // ── create ──
  _positionFor (o) {
    const p = o.position; if (Array.isArray(p) && p.length >= 3 && p.slice(0, 3).every(Number.isFinite)) return [p[0], p[1], p[2]]
    const cam = this.ctx.camera; const dir = new THREE.Vector3(); cam.getWorldDirection(dir); const q = cam.position.clone().addScaledVector(dir, PIN_DISTANCE); return [q.x, q.y, q.z]
  }
  create (opts = {}) {
    try {
      const o = opts && typeof opts === 'object' ? opts : {}; const morph = M.sanitizeMorph({ from: o.from, to: o.to, progress: o.progress, ease: o.ease, colorFrom: o.colorFrom, colorTo: o.colorTo, size: o.size, detail: o.detail, loop: o.loop, period: o.period })
      const nodeId = typeof o.id === 'string' && /^[\w-]{1,64}$/.test(o.id) ? o.id : newId()
      if (this._data(nodeId)) return { ok: false, error: 'There is already a node called ' + nodeId }
      send('omni:node-create-request', { nodeKind: KIND_MORPH, morph, id: nodeId, label: String(o.label || 'Morph').slice(0, 40), geometry: GEO_MORPH, primitive: 'objective', color: '#59a8ff', position: this._positionFor(o), rotation: [0, 0, 0], scale: [1, 1, 1], noParent: true, noSelect: o.select !== true })
      if (this.omniNode && !this._data(nodeId)) return { ok: false, error: 'The node could not be created.' }
      return { ok: true, nodeId }
    } catch (err) { return { ok: false, error: String(err?.message ?? err) } }
  }
}
