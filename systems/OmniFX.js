/**
 * systems/OmniFX.js (V294) — runs effects from the library (utils/OmniFXModel.js).
 *   SERVICES.fx: list(filter) get(id) run(call | [calls], { calm? }) -> { ok, ran, dropped, cost, done } ; active() stopAll() world()
 *   A call = { fx:'pulse', params:{...}, target:{ type:'node'|'nodes'|'kind'|'selected'|'inView'|'scene', ... }, seed, ease }.
 * Live today: the nine Rhythm animations (SERVICES.rhythm.oneShot), Warp out / in (SERVICES.warp.play) and Morph (SERVICES.morph.go). Planned entries are listed and refuse to run.
 * Safety: a cost budget and a cap on how many run at once (the plan drops the rest and says why); reduced motion = the calm version (flashing and trembling are skipped).
 * Event out: omni:fx-done { jobs }.  Nothing is saved.
 */
import * as THREE from 'three'
import * as M from '../utils/OmniFXModel.js'
import { SERVICES } from '../utils/OmniExtraKinds.js'

const send = (n, d) => { try { window.dispatchEvent(new CustomEvent(n, { detail: d })) } catch (_) { /* no window */ } }
const nowMs = () => (typeof performance !== 'undefined' ? performance.now() : Date.now())

export default class OmniFX {
  constructor (context, omniNode = null) { this.ctx = context; this.omniNode = omniNode ?? context?.omniNode ?? null; this._active = []; this._calm = false; this._bound = []; this._inited = false; this._frustum = new THREE.Frustum(); this._m = new THREE.Matrix4(); this._sphere = new THREE.Sphere() }
  init () {
    if (this._inited) return; this._inited = true
    try { const q = window.matchMedia?.('(prefers-reduced-motion: reduce)'); this._calm = !!q?.matches; const f = (e) => { this._calm = !!e.matches }; q?.addEventListener?.('change', f); this._bound.push(['__mq', f, q]) } catch (_) { /* no media query */ }
    SERVICES.fx = this
  }
  destroy () { for (const [t, f, g] of this._bound) { if (t === '__mq') g?.removeEventListener?.('change', f) } this._bound = []; this._active = []; if (SERVICES.fx === this) SERVICES.fx = null; this._inited = false }
  onResize () {}
  update () { if (!this._active.length) return; const t = nowMs(); const before = this._active.length; this._active = this._active.filter(j => j.end > t); if (before && !this._active.length) send('omni:fx-done', { jobs: before }) }

  list (filter = {}) { return M.listFx(filter).map(e => ({ id: e.id, name: e.name, category: e.category, status: e.status, summary: e.summary, cost: e.cost, targets: [...e.targets], params: Object.fromEntries(Object.entries(e.params).map(([k, [lo, hi, d]]) => [k, { min: lo, max: hi, default: d }])) })) }
  get (id) { return this.list().find(e => e.id === id) ?? null }
  active () { const t = nowMs(); return this._active.filter(j => j.end > t).length }
  stopAll () { this._active = []; try { SERVICES.warp?.list?.().forEach(f => SERVICES.warp.stop(f.id)) } catch (_) { /* warp gone */ } }

  /** the nodes the library can reach: { nodes:[{ id, kind, inView }], selected:[ids] } (in view = inside the camera frustum, by the node's centre) */
  world () {
    const cam = this.ctx?.camera; const on = this.omniNode; const nodes = []
    if (cam && on) { cam.updateMatrixWorld?.(); this._m.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); this._frustum.setFromProjectionMatrix(this._m) }
    for (const d of (on?.getAllNodes?.() ?? [])) {
      if (!d || typeof d.id !== 'string') continue
      const mesh = on.getMeshById?.(d.id); let inView = false
      if (mesh && cam) { this._sphere.center.setFromMatrixPosition(mesh.matrixWorld); this._sphere.radius = 1; inView = mesh.visible !== false && this._frustum.intersectsSphere(this._sphere) }
      nodes.push({ id: d.id, kind: String(d.nodeKind ?? d.geometry ?? d.kind ?? ''), inView })
    }
    const sel = on?.getSelectedId?.(); return { nodes, selected: sel ? [sel] : [] }
  }

  /** run one call or a list of calls. Never throws: problems come back in `dropped`. */
  run (calls, opts = {}) {
    const list = Array.isArray(calls) ? calls : [calls]
    const plan = M.planBatch(list, { world: this.world(), calm: opts.calm === true || this._calm, activeCount: this.active(), budget: opts.budget, maxActive: opts.maxActive })
    const dones = []; let ran = 0; const t0 = nowMs()
    for (const job of plan.jobs) {
      const e = M.getFx(job.fx); let ok = false; let done = null
      try {
        if (e.run.system === 'rhythm') ok = !!SERVICES.rhythm?.oneShot?.(job.target, e.run.op, { amount: job.params.amount, attack: job.params.attack, decay: job.params.decay, ease: job.ease })
        else if (e.run.system === 'morph') { const r = SERVICES.morph?.go?.(job.target, job.params.progress, job.params.dur); ok = !!r?.ok; done = r?.done ?? null }
        else if (e.run.system === 'warp') { const r = SERVICES.warp?.play?.(job.target, { direction: e.run.op, ...job.params, seed: job.seed, calm: job.calm }); ok = !!r?.ok; done = r?.done ?? null }
      } catch (_) { ok = false }
      if (!ok) { plan.dropped.push({ fx: job.fx, target: job.target, reason: 'the system for this effect is not running or the node is gone' }); continue }
      ran++; this._active.push({ fx: job.fx, target: job.target, end: t0 + job.duration * 1000 + 50 }); if (done) dones.push(done)
    }
    return { ok: ran > 0, ran, dropped: plan.dropped, cost: plan.cost, done: Promise.all(dones).then(() => ran) }
  }
}
