/**
 * systems/OmniSummon.js (V344) - the node summon. SERVICES.summon. Rules and numbers: utils/OmniSummonModel.js.
 * Every new node (omni:node-created) is summoned in three parts: its wireframe draws in (a line layer), little data streams fly in toward the
 * wireframe (one Points object), then the solid fades in from a bright flash while a scan ring sweeps up it. Afterwards everything extra is
 * removed and the node's own materials are put back exactly as they were, so it costs nothing once done. At most 8 run at once; the rest
 * wait their turn (the node is kept hidden until then). Modes: full, simple (a plain quick fade), off. Reduced motion asks for simple.
 * Events for sound effects later: 'omni:summon-phase' { id, stage: wire | stream | materialize | done }. Settings kept on this device.
 * Standard module contract: constructor(context, options) / init / update(delta) / destroy / onResize.
 */
import * as THREE from 'three'
import * as M from '../utils/OmniSummonModel.js'

const KEY = 'omni:summon-v1', WHITE = new THREE.Color(0xffffff)
const none = () => {}

export default class OmniSummon {
  constructor (context, options = {}) {
    this.ctx = context; this.o = options; this.S = options.services || {}; this.win = options.win || (typeof window !== 'undefined' ? window : null)
    this.mode = 'full'; this.seconds = M.LIMITS.seconds; this.active = []; this.queue = []; this._n = 0; this._h = []; this.count = 0
  }
  init () {
    try { const s = M.normalizeSaved(JSON.parse(localStorage.getItem(KEY) || 'null')); this.mode = s.mode; this.seconds = s.seconds } catch (_) { /* no storage */ }
    if (!this.win) return
    const h = (e) => { const d = e.detail; if (d && d.mesh && !d.quiet) this.summon(d.mesh, { id: d.node && d.node.id }) }
    this.win.addEventListener('omni:node-created', h); this._h.push(['omni:node-created', h])
  }
  onResize () {}
  _save () { try { localStorage.setItem(KEY, JSON.stringify({ mode: this.mode, seconds: this.seconds })) } catch (_) { /* no storage */ } }
  setMode (m) { if (!M.MODES.includes(m)) return { ok: false, error: 'mode must be full, simple or off' }; this.mode = m; this._save(); return { ok: true, mode: m } }
  setSeconds (s) { const v = M.clampSeconds(s); this.seconds = v; this._save(); return { ok: true, seconds: v } }
  get () { return { mode: this.mode, seconds: this.seconds, active: this.active.length, queued: this.queue.length, total: this.count } }
  _reduced () { try { return !!(this.win && this.win.matchMedia && this.win.matchMedia('(prefers-reduced-motion: reduce)').matches) } catch (_) { return false } }
  _emit (id, stage) { try { this.win && this.win.dispatchEvent(new CustomEvent('omni:summon-phase', { detail: { id, stage } })) } catch (_) { /* bare test */ } }

  /** Summon a node (a mesh or a group). Returns { ok, state: started | queued | skipped | off }. opts: { id, seconds, delay }. */
  summon (obj, opts = {}) {
    if (!obj || !obj.isObject3D || this.mode === 'off') return { ok: false, state: 'off' }
    if (obj.userData && obj.userData.omniSummoning) return { ok: false, state: 'skipped' }
    const sl = M.slot(this.active.length, this.queue.length); if (sl === 'skip') return { ok: false, state: 'skipped' }
    const meshes = []; obj.traverse((o) => { if (meshes.length < M.LIMITS.meshes && o.isMesh && o.geometry && o.material && !o.userData.omniSummonFx) meshes.push(o) })
    if (!meshes.length) return { ok: false, state: 'skipped' }
    const job = { obj, id: opts.id ?? obj.name ?? ('n' + this._n), seed: (++this._n) * 7919, seconds: M.clampSeconds(opts.seconds ?? this.seconds), delay: Math.max(0, Number(opts.delay) || 0), t: 0, meshes, states: [], fx: [], geos: [], mats: [], stage: null, simple: this.mode === 'simple' || this._reduced(), began: false, onDone: opts.onDone || null }
    if (job.simple) job.seconds = M.LIMITS.simpleSeconds
    obj.userData.omniSummoning = true; this._capture(job); this._apply(job, M.phaseOf(0))
    this.count++; if (sl === 'start') { this._begin(job); this.active.push(job) } else this.queue.push(job)
    return { ok: true, state: sl === 'start' ? 'started' : 'queued' }
  }
  _capture (job) {
    const seen = new Set()
    for (const m of job.meshes) for (const mat of (Array.isArray(m.material) ? m.material : [m.material])) {
      if (!mat || seen.has(mat)) continue; seen.add(mat)
      job.states.push({ mat, opacity: mat.opacity, transparent: mat.transparent, depthWrite: mat.depthWrite, color: mat.color ? mat.color.clone() : null })
    }
  }
  _apply (job, ph) {
    for (const s of job.states) {
      s.mat.transparent = true; s.mat.opacity = s.opacity * ph.material; s.mat.depthWrite = ph.material > 0.98 ? s.depthWrite : false
      if (s.color && s.mat.color) s.mat.color.copy(s.color).lerp(WHITE, ph.flash)
    }
  }
  _begin (job) {
    job.began = true; this._emit(job.id, 'wire'); job.stage = 'wire'; if (job.simple) return
    let budget = M.LIMITS.wireVerts
    const lineMat = new THREE.LineBasicMaterial({ color: 0x9fe8ff, transparent: true, opacity: 0.95, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }); job.mats.push(lineMat); job.lineMat = lineMat; job.lines = []
    for (const m of job.meshes) {
      if (budget <= 0) break
      let g = new THREE.EdgesGeometry(m.geometry, 25); if (g.attributes.position.count < 24) { g.dispose(); g = new THREE.WireframeGeometry(m.geometry) }
      const n = g.attributes.position.count; if (n > budget) { g.dispose(); continue } budget -= n
      const l = new THREE.LineSegments(g, lineMat); l.userData.omniSummonFx = true; l.raycast = none; l.renderOrder = 6; l.frustumCulled = false; m.add(l); job.fx.push(l); job.geos.push(g); job.lines.push({ l, g, total: n })
    }
    const P = job.meshes[0]; if (!P.geometry.boundingSphere) P.geometry.computeBoundingSphere(); if (!P.geometry.boundingBox) P.geometry.computeBoundingBox()
    const bs = P.geometry.boundingSphere, bb = P.geometry.boundingBox, R = Math.max(1e-3, bs.radius)
    const first = job.lines.find(x => x.l.parent === P), pos = first ? first.g.attributes.position : null, targets = []
    if (pos) for (let i = 0; i < pos.count && targets.length < 16; i += Math.max(1, Math.floor(pos.count / 16))) targets.push([(pos.getX(i) - bs.center.x) / R, (pos.getY(i) - bs.center.y) / R, (pos.getZ(i) - bs.center.z) / R])
    job.targets = targets; job.n = Math.min(M.LIMITS.streams, 16 + targets.length * 2)
    const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(job.n * 3), 3)); job.geos.push(pg)
    const pm = new THREE.PointsMaterial({ color: 0xc8f4ff, size: 0.09, sizeAttenuation: true, transparent: true, opacity: 0, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }); job.mats.push(pm)
    const pts = new THREE.Points(pg, pm); pts.position.copy(bs.center); pts.scale.setScalar(R); pts.userData.omniSummonFx = true; pts.raycast = none; pts.frustumCulled = false; pts.renderOrder = 6; P.add(pts); job.fx.push(pts); job.pts = pts; job.pm = pm; pm.size = 0.09
    const rr = Math.max(bb.max.x - bb.min.x, bb.max.z - bb.min.z) / 2 * 1.08 || R, ringG = new THREE.RingGeometry(0.93, 1, 48); job.geos.push(ringG)
    const ringM = new THREE.MeshBasicMaterial({ color: 0xbff6ff, transparent: true, opacity: 0, side: THREE.DoubleSide, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }); job.mats.push(ringM)
    const ring = new THREE.Mesh(ringG, ringM); ring.rotation.x = -Math.PI / 2; ring.scale.setScalar(rr); ring.userData.omniSummonFx = true; ring.raycast = none; ring.frustumCulled = false; ring.renderOrder = 6; P.add(ring); job.fx.push(ring); job.ring = ring; job.ringM = ringM; job.minY = bb.min.y; job.maxY = bb.max.y
  }
  _finish (job) {
    for (const s of job.states) { s.mat.opacity = s.opacity; s.mat.transparent = s.transparent; s.mat.depthWrite = s.depthWrite; if (s.color && s.mat.color) s.mat.color.copy(s.color) }
    for (const f of job.fx) if (f.parent) f.parent.remove(f)
    job.geos.forEach(g => g.dispose()); job.mats.forEach(m => m.dispose())
    if (job.obj.userData) delete job.obj.userData.omniSummoning
    this._emit(job.id, 'done'); if (job.onDone) job.onDone()
  }
  update (delta) {
    const dt = Math.min(0.1, Math.max(0, Number.isFinite(delta) ? delta : 0))
    while (this.queue.length && this.active.length < M.LIMITS.active) { const j = this.queue.shift(); this._begin(j); this.active.push(j) }
    for (const job of this.active.slice()) {
      if (job.delay > 0) { job.delay -= dt; continue }
      if (!job.began) this._begin(job)
      job.t += dt; const p = job.t / job.seconds, ph = M.phaseOf(p), st = M.stageOf(p)
      if (st !== job.stage && st !== 'done') { job.stage = st; this._emit(job.id, st) }
      this._apply(job, ph)
      if (!job.simple) {
        for (const x of job.lines) x.g.setDrawRange(0, M.wireCount(x.total, ph.wire)); job.lineMat.opacity = 0.95 * ph.wireAlpha
        const arr = M.streamPositions(job.n, job.seed, job.targets, ph.stream), a = job.pts.geometry.attributes.position
        for (let i = 0; i < arr.length; i++) a.array[i] = arr[i]; a.needsUpdate = true; job.pm.opacity = ph.stream > 0 ? Math.min(1, ph.stream * 4) * (1 - ph.material) : 0
        job.ring.position.y = M.scanY(job.minY, job.maxY, ph.material); job.ringM.opacity = ph.scan * 0.9
      }
      if (p >= 1) { this.active.splice(this.active.indexOf(job), 1); this._finish(job) }
    }
  }
  /** A demonstration: a small shape in front of the camera is summoned, then removed. { ok } */
  demo (seconds) {
    const cam = this.ctx.camera, sc = this.ctx.scene; if (!cam || !sc) return { ok: false, error: 'nothing to show it in' }
    const g = new THREE.IcosahedronGeometry(1.6, 1), m = new THREE.MeshBasicMaterial({ color: 0x4aa8ff, toneMapped: false }), mesh = new THREE.Mesh(g, m), d = new THREE.Vector3(); cam.getWorldDirection(d)
    mesh.position.copy(cam.position).addScaledVector(d, 9); sc.add(mesh)
    const r = this.summon(mesh, { id: 'demo', seconds: seconds ?? this.seconds }); if (!r.ok) { sc.remove(mesh); g.dispose(); m.dispose(); return { ok: false, error: this.mode === 'off' ? 'the summon effect is off' : 'too many summons at once' } }
    const job = this.active.concat(this.queue).find(j => j.obj === mesh); if (job) job.onDone = () => { setTimeout(() => { sc.remove(mesh); g.dispose(); m.dispose() }, 1500) }
    return { ok: true }
  }
  destroy () { for (const [n, f] of this._h) this.win.removeEventListener(n, f); this._h = []; for (const j of [...this.active, ...this.queue]) this._finish(j); this.active = []; this.queue = [] }
}
