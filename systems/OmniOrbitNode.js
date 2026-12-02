/**
 * systems/OmniOrbitNode.js (V299) - the runtime of the OrbitNode: a path of circular arcs (utils/OmniOrbitModel.js) that something rides around a centre.
 *   mode 'camera': the camera rides the path around a node (the node it is attached to, or this node), always facing the centre: an outside view of a reality.
 *                  There is no movement while riding (the controls are off); dragging only looks around (inside a cone). A "Let go" button and Esc always give control back.
 *   mode 'node':   the node named in `target` rides the path around this OrbitNode (the electron case). Its saved position is never changed; it goes back when the ride ends.
 *   data.orbit is saved with the node. Riding state is not saved.
 *   SERVICES.orbitnode: create get set preset addArc removeArc list | start(id, o) stop(id) pause(id) resume(id) setSpeed(id, n) state(id) riding()
 *   Events in: omni:orbit-node-create {opts}.  Events out: omni:orbit-node-ride {nodeId, state:'start'|'end'}, omni:orbit-node-done {nodeId}, omni:orbit-node-changed {nodeId};
 *   it also sends omni:orbit-disable / omni:orbit-enable / omni:orbit-target-set like the OrbitTunnel ride does.
 *   Reduced motion: no glides in or out.
 */
import * as THREE from 'three'
import * as O from '../utils/OmniOrbitModel.js'
import * as R from '../utils/OmniOrbitRideModel.js'
import { KIND_ORBIT, GEO_ORBIT, SERVICES } from '../utils/OmniExtraKinds.js'

const PIN_DISTANCE = 10, PERSIST_MS = 300, MAX_NODE_RIDES = 8
const send = (n, d) => { try { window.dispatchEvent(new CustomEvent(n, { detail: d })) } catch (_) { /* no window */ } }
const newId = () => 'omni_' + Math.random().toString(36).slice(2, 8)
const okId = (v) => typeof v === 'string' && /^[\w-]{1,64}$/.test(v)

export default class OmniOrbitNode {
  constructor (context, omniNode = null) {
    this.ctx = context; this.omniNode = omniNode ?? context?.omniNode ?? null; this._inited = false; this._bound = []; this._persist = new Map(); this._rides = new Map(); this._calm = false
    this._cam = null; this._look = { yaw: 0, pitch: 0 }; this._drag = null; this._btn = null; this._tmp = new THREE.Camera(); this._v = new THREE.Vector3(); this._q = new THREE.Quaternion(); this._qe = new THREE.Quaternion(); this._eu = new THREE.Euler()
  }
  init () {
    if (this._inited) return; this._inited = true
    const on = (n, fn) => { const h = (e) => fn(e.detail ?? {}, e); window.addEventListener(n, h); this._bound.push([n, h]) }
    on('omni:orbit-node-create', (d, e) => { const out = this.create(d); if (e.detail && typeof e.detail === 'object') e.detail.out = out })
    on('omni:node-created', (d) => this._fixNode(d.node)); on('omni:extra-mesh-released', (d) => { if (d.kind === KIND_ORBIT) this._end(d.id, true) })
    const kd = (e) => { if (e.key === 'Escape' && this._cam && !/^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName ?? '')) this.stop(this._cam) }; window.addEventListener('keydown', kd); this._bound.push(['keydown', kd])
    try { const q = window.matchMedia?.('(prefers-reduced-motion: reduce)'); this._calm = !!q?.matches; const f = (e) => { this._calm = !!e.matches }; q?.addEventListener?.('change', f); this._bound.push(['__mq', f, q]) } catch (_) { /* no media query */ }
    this._syncAll(); SERVICES.orbitnode = this
  }
  destroy () { for (const id of [...this._rides.keys()]) this._end(id, true); this._persist.forEach(t => clearTimeout(t)); this._persist.clear(); for (const [n, h, q] of this._bound) { if (n === '__mq') q?.removeEventListener?.('change', h); else window.removeEventListener(n, h) } this._bound = []; if (SERVICES.orbitnode === this) SERVICES.orbitnode = null; this._inited = false }
  onResize () {}

  // ── nodes ──
  _data (id) { return this.omniNode?.getNodeData?.(id) ?? null }
  _mesh (id) { return this.omniNode?.getMeshById?.(id) ?? null }
  isNode (id) { return this._data(id)?.nodeKind === KIND_ORBIT }
  list () { try { return (this.omniNode?.getAllNodes?.() ?? []).filter(d => d?.nodeKind === KIND_ORBIT).map(d => d.id) } catch (_) { return [] } }
  get (id) { const d = this._data(id); if (!d || d.nodeKind !== KIND_ORBIT) return null; const s = O.sanitizeOrbit(d.orbit); d.orbit = s; return s }
  _look_ (id) { this._mesh(id)?.userData?.orbitView?.apply(this._rides.has(id) ? 'ride' : 'idle') }
  _persistSoon (id) { clearTimeout(this._persist.get(id)); this._persist.set(id, setTimeout(() => this.flush(id), PERSIST_MS)) }
  flush (id) { clearTimeout(this._persist.get(id)); this._persist.delete(id); const d = this._data(id); if (!d) return false; send('omni:force-save', {}); send('omni:node-updated', { id, data: d }); return true }
  _fixNode (d) { if (!d || d.nodeKind !== KIND_ORBIT) return; d.orbit = O.sanitizeOrbit(d.orbit); this._look_(d.id) }
  _syncAll () { try { for (const d of this.omniNode?.getAllNodes?.() ?? []) this._fixNode(d) } catch (_) { /* none yet */ } }
  _save (id, orbit) { const d = this._data(id); if (!d) return { ok: false, error: 'That is not an Orbit node.' }; d.orbit = O.sanitizeOrbit(orbit); send('omni:orbit-node-changed', { nodeId: id }); this._persistSoon(id); return { ok: true, orbit: d.orbit } }
  set (id, patch = {}) {
    const cur = this.get(id); if (!cur) return { ok: false, error: 'That is not an Orbit node.' }; const p = patch && typeof patch === 'object' ? patch : {}
    if (p.target !== undefined && p.target !== null && p.target !== '' && !(okId(p.target) && this._data(p.target))) return { ok: false, error: 'There is no node called ' + String(p.target).slice(0, 40) }
    if (p.target === id) return { ok: false, error: 'An Orbit node cannot ride itself. Pick another node.' }
    return this._save(id, { ...cur, ...p, center: { ...cur.center, ...(p.center ?? {}) }, tilt: { ...cur.tilt, ...(p.tilt ?? {}) }, target: p.target === '' ? null : (p.target ?? cur.target) })
  }
  preset (id, presetId) { const cur = this.get(id); if (!cur) return { ok: false, error: 'That is not an Orbit node.' }; if (!O.ORBIT_PRESETS.some(x => x.id === presetId)) return { ok: false, error: 'Presets: ' + O.ORBIT_PRESETS.map(x => x.id).join(', ') }; const p = O.fromPreset(presetId); return this._save(id, { ...cur, name: p.name, arcs: p.arcs }) }
  addArc (id, spec = {}) { const cur = this.get(id); if (!cur) return { ok: false, error: 'That is not an Orbit node.' }; const s = { ...spec }; for (const k of ['from', 'to']) if (s[k] !== undefined) { const d = O.clockToDeg(s[k]); s[k] = Number.isFinite(d) ? d : Number(s[k]) }; const next = O.addArc(cur, s); if (next.arcs.length === cur.arcs.length) return { ok: false, error: 'An orbit keeps at most ' + O.ORBIT_LIMITS.arcsMax + ' arcs.' }; return this._save(id, next) }
  removeArc (id, arcId) { const cur = this.get(id); if (!cur) return { ok: false, error: 'That is not an Orbit node.' }; return this._save(id, O.removeArc(cur, arcId)) }
  _positionFor (o) {
    const p = o.position; if (Array.isArray(p) && p.length >= 3 && p.slice(0, 3).every(Number.isFinite)) return [p[0], p[1], p[2]]
    const cam = this.ctx?.camera; if (!cam) return [0, 0, 0]; const dir = new THREE.Vector3(); cam.getWorldDirection(dir); const q = cam.position.clone().addScaledVector(dir, PIN_DISTANCE); return [q.x, q.y, q.z]
  }
  create (opts = {}) {
    try {
      const o = opts && typeof opts === 'object' ? opts : {}; const nodeId = okId(o.id) ? o.id : newId(); if (this._data(nodeId)) return { ok: false, error: 'There is already a node called ' + nodeId }
      if (o.target && !(okId(o.target) && this._data(o.target))) return { ok: false, error: 'There is no node called ' + String(o.target).slice(0, 40) }
      let orbit = O.fromPreset(o.preset ?? 'circle'); orbit = O.sanitizeOrbit({ ...orbit, name: o.name ?? orbit.name, mode: o.mode, target: o.target ?? null, radius: o.radius, iterations: o.iterations })
      send('omni:node-create-request', { nodeKind: KIND_ORBIT, orbit, id: nodeId, label: String(o.label || orbit.name || 'Orbit').slice(0, 40), geometry: GEO_ORBIT, primitive: 'objective', color: '#b48cff', position: this._positionFor(o), rotation: [0, 0, 0], scale: [1, 1, 1], noParent: true, noSelect: o.select !== true })
      if (this.omniNode && !this._data(nodeId)) return { ok: false, error: 'The node could not be created.' }
      return { ok: true, nodeId }
    } catch (err) { return { ok: false, error: String(err?.message ?? err) } }
  }

  // ── riding ──
  riding () { return [...this._rides.keys()] }
  state (id) { const r = this._rides.get(id); return r ? { riding: true, phase: r.s.phase, t: Math.round(r.s.t * 100) / 100, paused: r.paused, speed: r.speed, mode: r.mode } : { riding: false } }
  _worldPos (id, out) { const m = this._mesh(id); if (!m) return null; m.updateWorldMatrix?.(true, false); return m.getWorldPosition(out) }
  start (id, o = {}) {
    const orbit = this.get(id); if (!orbit) return { ok: false, error: 'That is not an Orbit node.' }; if (!orbit.arcs.length) return { ok: false, error: 'The orbit has no arcs. Add one first.' }
    if (this._rides.has(id)) return { ok: false, error: 'It is already riding.' }; const cam = this.ctx?.camera; const r = { mode: orbit.mode, s: R.startRide(), paused: false, speed: Number(o.speed) > 0 ? Math.min(8, Math.max(0.1, Number(o.speed))) : 1 }
    if (orbit.mode === 'camera') {
      if (!cam) return { ok: false, error: 'There is no camera to ride.' }; if (this._cam) return { ok: false, error: 'The camera is already riding another orbit. Let go first.' }
      if (SERVICES.orbitTunnels?.state?.().riding) return { ok: false, error: 'The camera is riding a tunnel. Let go first.' }
      if (orbit.target && !this._mesh(orbit.target)) return { ok: false, error: 'The node it is attached to is gone.' }
      r.startPos = cam.position.clone(); r.startQuat = cam.quaternion.clone(); this._cam = id; this._look = { yaw: 0, pitch: 0 }; send('omni:orbit-disable', {}); this._attachLook(); this._showBtn()
    } else {
      if (!orbit.target || !this._mesh(orbit.target)) return { ok: false, error: 'Pick the node that rides: set target(node id).' }; if ([...this._rides.values()].some(x => x.target === orbit.target)) return { ok: false, error: 'That node is already riding an orbit.' }
      if (this._rides.size >= MAX_NODE_RIDES) return { ok: false, error: 'At most ' + MAX_NODE_RIDES + ' orbits ride at once.' }
      const m = this._mesh(orbit.target); r.target = orbit.target; r.startLocal = m.position.clone(); r.startWorld = this._worldPos(orbit.target, new THREE.Vector3())
    }
    this._rides.set(id, r); this._look_(id); send('omni:orbit-node-ride', { nodeId: id, state: 'start' }); return { ok: true, mode: orbit.mode }
  }
  stop (id) { const r = this._rides.get(id); if (!r) return { ok: false, error: 'Not riding.' }; r.s = R.requestExit(r.s); return { ok: true } }
  pause (id) { const r = this._rides.get(id); if (!r) return { ok: false, error: 'Not riding.' }; r.paused = true; return { ok: true } }
  resume (id) { const r = this._rides.get(id); if (!r) return { ok: false, error: 'Not riding.' }; r.paused = false; return { ok: true } }
  setSpeed (id, n) { const r = this._rides.get(id); if (!r) return { ok: false, error: 'Not riding.' }; const v = Number(n); if (!(v >= 0.1 && v <= 8)) return { ok: false, error: 'Speed 0.1 to 8.' }; r.speed = v; return { ok: true } }
  /** end a ride now (a hard end) or let the glide finish (update does that). hard = true restores at once. */
  _end (id, hard) {
    const r = this._rides.get(id); if (!r) return
    if (r.mode === 'node') { const m = this._mesh(r.target); if (m && r.startLocal) m.position.copy(r.startLocal) }
    else { const cam = this.ctx?.camera; if (cam && r.startPos) { cam.position.copy(r.startPos); cam.quaternion.copy(r.startQuat) } if (cam) { cam.up.set(0, 1, 0); const ahead = new THREE.Vector3(0, 0, -4).applyQuaternion(cam.quaternion).add(cam.position); send('omni:orbit-target-set', { x: ahead.x, y: ahead.y, z: ahead.z }) } this._cam = null; this._detachLook(); this._hideBtn(); send('omni:orbit-enable', {}) }
    this._rides.delete(id); this._look_(id); send('omni:orbit-node-ride', { nodeId: id, state: 'end' })
  }
  update (delta = 0.016) {
    if (!this._rides.size) return
    for (const [id, r] of [...this._rides]) {
      const orbit = this.get(id); const d = this._data(id); if (!orbit || !d) { this._end(id, true); continue }
      const next = R.stepRide(r.s, delta, { speed: r.speed, paused: r.paused, calm: this._calm, orbit }); r.s = next
      if (next.finished) send('omni:orbit-node-done', { nodeId: id })
      if (next.ended) { this._end(id, false); continue }
      if (r.mode === 'node') this._applyNode(id, r, orbit); else this._applyCamera(id, r, orbit)
    }
  }
  _applyNode (id, r, orbit) {
    const m = this._mesh(r.target); if (!m) { this._end(id, true); return }
    const base = this._worldPos(id, this._v); if (!base) return; const rp = R.riderPoint(orbit, r.s, [base.x, base.y, base.z])
    const w = new THREE.Vector3().fromArray(r.startWorld.toArray()).lerp(new THREE.Vector3(...rp.pos), rp.blend); if (m.parent) m.parent.worldToLocal(w); m.position.copy(w)
  }
  _applyCamera (id, r, orbit) {
    const cam = this.ctx?.camera; const at = orbit.target ?? id; const base = this._worldPos(at, this._v); if (!cam || !base) { this._end(id, true); return }
    const rp = R.riderPoint(orbit, r.s, [base.x, base.y, base.z]); const pos = r.startPos.clone().lerp(new THREE.Vector3(...rp.pos), rp.blend)
    this._tmp.position.set(...rp.pos); this._tmp.up.set(0, 1, 0); this._tmp.lookAt(new THREE.Vector3(...rp.center)); this._q.copy(this._tmp.quaternion)
    if (orbit.freeLook) { const l = R.clampLook(this._look.yaw, this._look.pitch); this._eu.set(l.pitch * Math.PI / 180, l.yaw * Math.PI / 180, 0, 'YXZ'); this._qe.setFromEuler(this._eu); this._q.multiply(this._qe) }
    cam.position.copy(pos); cam.quaternion.copy(r.startQuat).slerp(this._q, rp.blend)
  }
  // ── looking around (drag) and the Let go button ──
  _attachLook () {
    const el = this.ctx?.renderer?.domElement; if (!el || this._lookH) return
    const dn = (e) => { if (e.button === 0 || e.pointerType === 'touch') this._drag = { x: e.clientX, y: e.clientY } }
    const mv = (e) => { if (!this._drag || !this._cam || !this.get(this._cam)?.freeLook) return; const dx = e.clientX - this._drag.x, dy = e.clientY - this._drag.y; this._drag = { x: e.clientX, y: e.clientY }; this._look = R.clampLook(this._look.yaw - dx * 0.2, this._look.pitch - dy * 0.2) }
    const up = () => { this._drag = null }
    el.addEventListener('pointerdown', dn); window.addEventListener('pointermove', mv); window.addEventListener('pointerup', up); this._lookH = { el, dn, mv, up }
  }
  _detachLook () { const h = this._lookH; if (!h) return; h.el.removeEventListener('pointerdown', h.dn); window.removeEventListener('pointermove', h.mv); window.removeEventListener('pointerup', h.up); this._lookH = null; this._drag = null }
  _showBtn () {
    if (this._btn || typeof document === 'undefined') return; const b = document.createElement('button'); b.id = 'omni-orbit-letgo'; b.type = 'button'; b.textContent = 'Let go (Esc)'; b.setAttribute('aria-label', 'Let go of the orbit and get control back')
    b.style.cssText = 'position:fixed;left:50%;transform:translateX(-50%);bottom:calc(env(safe-area-inset-bottom,0px) + 74px);z-index:920;font:13px system-ui,sans-serif;color:#fff;background:rgba(10,12,20,.85);border:1px solid rgba(255,255,255,.35);border-radius:8px;padding:8px 14px;cursor:pointer'
    b.addEventListener('click', () => { if (this._cam) this.stop(this._cam) }); document.body.appendChild(b); this._btn = b
  }
  _hideBtn () { this._btn?.remove?.(); this._btn = null }
}
