/**
 * systems/OmniWarp.js (V293) — the warp for in-scene objects: the object breaks into small tiles and glowing particles that drift apart and fade ('out'), or the same thing backwards ('in').
 * Model: utils/OmniWarpModel.js. The tiles sit on the object's surface (sampled from its meshes) so the break-up starts from the shape it had. Web page panels (DOM) do not use this.
 *   SERVICES.warp: play(target, { direction:'out'|'in', ...options }) -> { ok, done: Promise }   target = a node id or an Object3D
 *                  stop(target) isPlaying() get() set(patch) list()
 *   Events out: omni:warp-done { id, direction }.  Saved: 'omni:warp:v1' { opts, autoIn }.  Reduced motion (or calm) = no tiles, the object just appears or goes.
 * autoIn (default off): a node that is created warps in.
 */
import * as THREE from 'three'
import { MeshSurfaceSampler } from 'three/addons/math/MeshSurfaceSampler.js'
import * as M from '../utils/OmniWarpModel.js'
import { SERVICES } from '../utils/OmniExtraKinds.js'

export const STORE_KEY = 'omni:warp:v1'
const send = (n, d) => { try { window.dispatchEvent(new CustomEvent(n, { detail: d })) } catch (_) { /* no window */ } }
const MAX_MESHES = 8

export default class OmniWarp {
  constructor (context, omniNode = null) {
    this.ctx = context; this.omniNode = omniNode ?? context?.omniNode ?? null; this._bound = []; this._inited = false; this._fx = []; this._prefs = { opts: M.sanitizeWarp({}), autoIn: false }; this._saveT = 0; this._calm = false
  }
  init () {
    if (this._inited) return; this._inited = true
    try { const s = JSON.parse(localStorage.getItem(STORE_KEY)); if (s && typeof s === 'object') this._prefs = { opts: M.sanitizeWarp(s.opts), autoIn: s.autoIn === true } } catch (_) { /* first run */ }
    try { const q = window.matchMedia?.('(prefers-reduced-motion: reduce)'); this._calm = !!q?.matches; const f = (e) => { this._calm = !!e.matches }; q?.addEventListener?.('change', f); this._bound.push(['__mq', f, q]) } catch (_) { /* no matchMedia */ }
    const on = (t, f) => { window.addEventListener(t, f); this._bound.push([t, f, window]) }
    on('omni:node-created', (e) => { if (!this._prefs.autoIn) return; const id = e.detail?.id ?? e.detail?.node?.id; if (id) setTimeout(() => { const m = this._mesh(id); if (m) this.play(m, { direction: 'in' }) }, 0) })
    SERVICES.warp = this
  }
  destroy () { clearTimeout(this._saveT); this._flush(); for (const fx of [...this._fx]) this._finish(fx, true); for (const [t, f, g] of this._bound) { if (t === '__mq') g?.removeEventListener?.('change', f); else g.removeEventListener(t, f) } this._bound = []; if (SERVICES.warp === this) SERVICES.warp = null; this._inited = false }
  onResize () {}
  _flush () { try { localStorage.setItem(STORE_KEY, JSON.stringify(this._prefs)) } catch (_) { /* private */ } }
  get () { return { ...this._prefs, opts: { ...this._prefs.opts }, calm: this._calm, lastError: this._lastError || '' } }
  set (patch = {}) { if (patch && typeof patch === 'object') { if ('autoIn' in patch) this._prefs.autoIn = patch.autoIn === true; const { autoIn, ...rest } = patch; this._prefs.opts = M.sanitizeWarp({ ...this._prefs.opts, ...rest }) } clearTimeout(this._saveT); this._saveT = setTimeout(() => this._flush(), 300); return this.get() }
  isPlaying () { return this._fx.length > 0 }
  list () { return this._fx.map(f => ({ id: f.id, direction: f.direction, t: +f.t.toFixed(3) })) }
  _mesh (id) { try { return this.omniNode?.getMeshById?.(id) ?? SERVICES.lineup?.omniNode?.getMeshById?.(id) ?? null } catch (_) { return null } }

  /** start a warp. Returns { ok, id, done } (done resolves when it has finished or been stopped) */
  play (target, opts = {}) {
    const obj = typeof target === 'string' ? this._mesh(target) : target; const scene = this.ctx?.scene
    if (!obj || !obj.isObject3D) return { ok: false, error: 'There is nothing to warp: ' + String(typeof target === 'string' ? 'no node ' + target : target) }
    this.stop(obj); const direction = M.sanitizeDirection(opts.direction); const o = M.sanitizeWarp({ ...this._prefs.opts, ...opts }); const id = obj.userData?.nodeId ?? obj.name ?? ''
    let resolve; const done = new Promise(r => { resolve = r })
    const fx = { obj, id, direction, o, t: 0, resolve, was: obj.visible, group: null, tiles: null, parts: null, calm: this._calm || opts.calm === true }
    if (fx.calm || !scene) { obj.visible = direction === 'in'; fx.t = 1; fx.instant = true; this._fx.push(fx); return { ok: true, id, done } }
    this._lastError = ''
    try { this._build(fx, scene) } catch (err) { this._lastError = String(err?.message ?? err); obj.visible = direction === 'in'; fx.t = 1; fx.instant = true; this._fx.push(fx); return { ok: true, id, done } }
    this._fx.push(fx); this._apply(fx); return { ok: true, id, done }
  }
  stop (target) { const obj = typeof target === 'string' ? this._mesh(target) : target; for (const fx of [...this._fx]) if (fx.obj === obj) this._finish(fx, true) }

  _build (fx, scene) {
    const { obj, o } = fx; obj.updateWorldMatrix(true, true)
    const box = new THREE.Box3().setFromObject(obj); const size = box.getSize(new THREE.Vector3()); const maxDim = Math.max(size.x, size.y, size.z, 0.001); const center = box.getCenter(new THREE.Vector3())
    const meshes = []; obj.traverse(m => { if (m.isMesh && m.geometry?.attributes?.position && m.visible && meshes.length < MAX_MESHES) meshes.push(m) })
    if (!meshes.length) throw new Error('no meshes')
    const n = M.tilesFor(maxDim, o); const per = Math.max(1, Math.ceil(n / meshes.length)); const pts = []; const cols = []
    const p = new THREE.Vector3(); const base = new THREE.Color()
    for (const m of meshes) {
      const s = new MeshSurfaceSampler(m).build(); const mat = Array.isArray(m.material) ? m.material[0] : m.material; const c = mat?.color?.isColor ? mat.color : null
      for (let i = 0; i < per && pts.length < n; i++) { s.sample(p); m.localToWorld(p); pts.push(p.clone()); cols.push((c ? base.copy(c) : base.set(0x59607a)).clone()) }
    }
    const plan = M.tilePlan({ ...o, tiles: pts.length }); const group = new THREE.Group(); group.name = 'OmniWarp'
    const inst = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ transparent: true, opacity: 1, depthWrite: false, toneMapped: false }), pts.length); inst.frustumCulled = false   // normal blending: visible on the white wallpaper as well as on dark
    inst.setColorAt(0, new THREE.Color(0xffffff)); group.add(inst)
    let pp = null; const pplan = M.particlePlan(o)
    if (pplan.length) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pplan.length * 3), 3)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(pplan.length * 3), 3)); pp = new THREE.Points(g, new THREE.PointsMaterial({ size: Math.max(0.02, maxDim * 0.03), vertexColors: true, transparent: true, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending, sizeAttenuation: true })); pp.frustumCulled = false; group.add(pp) }
    scene.add(group); Object.assign(fx, { group, inst, pp, pts, cols, plan, pplan, center, maxDim, glow: new THREE.Color(o.glow), m4: new THREE.Matrix4(), q: new THREE.Quaternion(), e: new THREE.Euler(), v: new THREE.Vector3(), sc: new THREE.Vector3(), col: new THREE.Color() })
  }
  _apply (fx) {
    const p = M.phaseAt(fx.direction, Math.min(1, fx.t)); const o = fx.o; fx.obj.visible = M.objectVisible(p)
    if (!fx.inst) return
    const { m4, q, e, v, sc, col, center, maxDim } = fx; const reach = o.spread * maxDim
    for (let i = 0; i < fx.pts.length; i++) {
      const t = fx.plan[i], s = M.tileState(t, p, o.stagger), a = fx.pts[i]; const d = t.dist * reach * s.t
      v.set(a.x + t.dir[0] * d - center.x, a.y + t.dir[1] * d - center.y, a.z + t.dir[2] * d - center.z); const ang = o.swirl * s.t * Math.PI; const c = Math.cos(ang), sn = Math.sin(ang)
      v.set(v.x * c - v.z * sn + center.x, v.y + center.y, v.x * sn + v.z * c + center.z)
      e.set(t.spin[0] * s.spin * Math.PI * 2, t.spin[1] * s.spin * Math.PI * 2, t.spin[2] * s.spin * Math.PI * 2); q.setFromEuler(e); const k = Math.max(1e-4, o.size * maxDim * s.scale); sc.set(k, k, k)
      m4.compose(v, q, sc); fx.inst.setMatrixAt(i, m4); col.copy(fx.cols[i]).lerp(fx.glow, Math.min(1, s.glow * 1.2)); fx.inst.setColorAt(i, col)   // the tile shrinks away (scale reaches 0), so no darkening is needed to fade it
    }
    fx.inst.instanceMatrix.needsUpdate = true; if (fx.inst.instanceColor) fx.inst.instanceColor.needsUpdate = true
    if (fx.pp) {
      const pos = fx.pp.geometry.attributes.position, cl = fx.pp.geometry.attributes.color
      for (let i = 0; i < fx.pplan.length; i++) {
        const pt = fx.pplan[i], s = M.particleState(pt, p), a = fx.pts[i % fx.pts.length]; const d = pt.speed * reach * 0.8 * s.t
        pos.setXYZ(i, a.x + pt.dir[0] * d, a.y + pt.dir[1] * d, a.z + pt.dir[2] * d); cl.setXYZ(i, fx.glow.r * s.alpha, fx.glow.g * s.alpha, fx.glow.b * s.alpha)
      }
      pos.needsUpdate = true; cl.needsUpdate = true
    }
  }
  _finish (fx, quick) {
    const i = this._fx.indexOf(fx); if (i >= 0) this._fx.splice(i, 1)
    fx.obj.visible = fx.direction === 'in' ? true : (quick && fx.t < 1 ? fx.was : false)
    if (fx.group) { fx.group.removeFromParent(); fx.group.traverse(x => { x.geometry?.dispose?.(); x.material?.dispose?.() }) }
    send('omni:warp-done', { id: fx.id, direction: fx.direction }); fx.resolve?.({ id: fx.id, direction: fx.direction })
  }
  update (delta = 0.016) {
    if (!this._fx.length) return
    for (const fx of [...this._fx]) { fx.t += fx.instant ? 1 : Math.max(0, delta) / fx.o.dur; if (fx.t >= 1) this._finish(fx, false); else this._apply(fx) }
  }
}
