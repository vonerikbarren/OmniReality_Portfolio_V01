/**
 * systems/OmniMeta.js (V302) - the runtime of the OmniMetaNode: a node whose content is other nodes, text and other Meta nodes, laid out as layers on a timeline, with keys that move
 * nodes or the camera and can bring the Teleprompt out. Recursive (a layer can be another Meta node on its own clock) with a depth cap of 3 and a cycle check.
 *   data.meta (utils/OmniMetaModel.js) is saved with the node. A run (clock, what it moved, whether it holds the camera) is live and never saved.
 *   While a run is active it may move nodes (their position), hide nodes (show 'during') and, for camera keys, take the camera (orbit hand-off, Let go button, Esc).
 *   Stop puts everything back when meta.restore is on (the default). Viewers can only watch and press Esc.
 *   SERVICES.meta: create get set addLayer setLayer removeLayer addKey removeKey play pause stop seek now plan runs list openPanel closePanel
 *   Events in: omni:meta-node-create {opts}.  Events out: omni:meta-changed {nodeId}, omni:meta-play {nodeId, state: start|pause|stop|done}.
 */
import * as THREE from 'three'
import * as M from '../utils/OmniMetaModel.js'
import { KIND_META, GEO_META, SERVICES } from '../utils/OmniExtraKinds.js'
import { openMetaPanel, closeMetaPanel } from '../ui/OmniMetaPanel.js'

const PIN_DISTANCE = 6, PERSIST_MS = 300, MAX_RUNS = 4
const send = (n, d) => { try { window.dispatchEvent(new CustomEvent(n, { detail: d })) } catch (_) { /* no window */ } }
const newId = () => 'omni_' + Math.random().toString(36).slice(2, 8)
const okId = (v) => typeof v === 'string' && /^[\w-]{1,64}$/.test(v)
const NOT = { ok: false, error: 'That is not a Meta node.' }

export default class OmniMeta {
  constructor (context, omniNode = null) { this.ctx = context; this.omniNode = omniNode ?? context?.omniNode ?? null; this._inited = false; this._bound = []; this._persist = new Map(); this._runs = new Map(); this._clean = new WeakSet(); this._cam = null; this._btn = null; this._caption = null; this._aim = new THREE.Camera(); this._v = new THREE.Vector3() }
  init () {
    if (this._inited) return; this._inited = true
    const on = (n, fn) => { const h = (e) => fn(e.detail ?? {}, e); window.addEventListener(n, h); this._bound.push([n, h]) }
    on('omni:meta-node-create', (d, e) => { const out = this.create(d); if (e.detail && typeof e.detail === 'object') e.detail.out = out })
    on('omni:extra-mesh-released', (d) => { if (d.kind === KIND_META) this._forget(d.id) })
    const kd = (e) => { if (e.key === 'Escape' && this._cam && !/^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName ?? '')) this.stop(this._cam) }; window.addEventListener('keydown', kd); this._bound.push(['keydown', kd])
    SERVICES.meta = this
  }
  destroy () { for (const id of [...this._runs.keys()]) this.stop(id); this._persist.forEach(t => clearTimeout(t)); this._persist.clear(); closeMetaPanel(); this._caption?.remove(); this._caption = null; for (const [n, h] of this._bound) window.removeEventListener(n, h); this._bound = []; if (SERVICES.meta === this) SERVICES.meta = null; this._inited = false }
  onResize () {}

  _data (id) { return this.omniNode?.getNodeData?.(id) ?? null }
  _mesh (id) { return this.omniNode?.getMeshById?.(id) ?? null }
  isNode (id) { return this._data(id)?.nodeKind === KIND_META }
  list () { try { return (this.omniNode?.getAllNodes?.() ?? []).filter(d => d?.nodeKind === KIND_META).map(d => d.id) } catch (_) { return [] } }
  get (id) { const d = this._data(id); if (!d || d.nodeKind !== KIND_META) return null; if (!this._clean.has(d.meta)) { d.meta = M.sanitizeMeta(d.meta); this._clean.add(d.meta) } return d.meta }
  _getMeta = (id) => this.get(id)
  _forget (id) { this.stop(id); clearTimeout(this._persist.get(id)); this._persist.delete(id) }
  _persistSoon (id) { clearTimeout(this._persist.get(id)); this._persist.set(id, setTimeout(() => this.flush(id), PERSIST_MS)) }
  flush (id) { clearTimeout(this._persist.get(id)); this._persist.delete(id); const d = this._data(id); if (!d) return false; send('omni:force-save', {}); send('omni:node-updated', { id, data: d }); return true }
  _commit (id, meta) { const d = this._data(id); if (!d) return NOT; d.meta = M.sanitizeMeta(meta); this._clean.add(d.meta); send('omni:meta-changed', { nodeId: id }); this._persistSoon(id); return { ok: true, meta: d.meta } }

  set (id, patch = {}) { const cur = this.get(id); if (!cur) return NOT; const p = patch && typeof patch === 'object' ? patch : {}; return this._commit(id, { ...cur, name: p.name ?? cur.name, length: p.length ?? cur.length, speed: p.speed ?? cur.speed, loop: p.loop ?? cur.loop, restore: p.restore ?? cur.restore }) }
  _refError (type, ref, parentId) {
    if (type === 'text') return null; const d = this._data(ref); if (!d) return 'There is no node ' + ref + '.'
    if (type === 'meta') { if (d.nodeKind !== KIND_META) return ref + ' is not a Meta node.'; return M.checkChild(parentId, ref, this._getMeta, this.list()) }
    if (ref === parentId) return 'A Meta node cannot move itself.'; return null
  }
  addLayer (id, spec = {}) {
    const cur = this.get(id); if (!cur) return NOT; const s = spec && typeof spec === 'object' ? spec : {}; const type = M.LAYER_TYPES.includes(s.type) ? s.type : 'node'; const err = this._refError(type, String(s.ref ?? ''), id); if (err) return { ok: false, error: err }
    const r = M.addLayer(cur, { ...s, type }); if (!r.ok) return r; const c = this._commit(id, r.meta); return c.ok ? { ok: true, meta: c.meta, layerId: r.layer.id } : c
  }
  setLayer (id, layerId, patch = {}) {
    const cur = this.get(id); if (!cur) return NOT; const old = cur.layers.find(l => l.id === layerId); if (!old) return { ok: false, error: 'No layer ' + layerId }; const p = patch && typeof patch === 'object' ? patch : {}; const type = M.LAYER_TYPES.includes(p.type) ? p.type : old.type
    if (p.ref !== undefined || p.type !== undefined) { const err = this._refError(type, String(p.ref ?? old.ref), id); if (err && !(type === 'meta' && (p.ref ?? old.ref) === old.ref && type === old.type)) return { ok: false, error: err } }
    const r = M.setLayer(cur, layerId, p); if (!r.ok) return r; return this._commit(id, r.meta)
  }
  removeLayer (id, layerId) { const cur = this.get(id); if (!cur) return NOT; const r = M.removeLayer(cur, layerId); return r.ok ? this._commit(id, r.meta) : r }
  addKey (id, spec = {}) { const cur = this.get(id); if (!cur) return NOT; const r = M.addKey(cur, spec); if (!r.ok) return r; const c = this._commit(id, r.meta); return c.ok ? { ok: true, meta: c.meta, keyId: r.key.id } : c }
  removeKey (id, keyId) { const cur = this.get(id); if (!cur) return NOT; const r = M.removeKey(cur, keyId); return r.ok ? this._commit(id, r.meta) : r }

  // ── playing ──
  runs () { return [...this._runs.keys()] }
  _state (id) { const r = this._runs.get(id); this._mesh(id)?.userData?.metaView?.setState(!r ? 'idle' : r.clock.playing ? 'playing' : 'paused') }
  play (id, o = {}) {
    const m = this.get(id); if (!m) return NOT; let r = this._runs.get(id)
    if (!r) { if (this._runs.size >= MAX_RUNS) return { ok: false, error: 'At most ' + MAX_RUNS + ' Meta nodes play at once.' }; r = { clock: M.newClock(), prevT: 0, base: new Map(), hidden: new Set(), speed: Number(o.speed) > 0 ? Number(o.speed) : null, camBase: null }; this._runs.set(id, r) }
    if (r.clock.done) r.clock = { ...M.newClock(), loops: 0 }; if (Number(o.speed) > 0) r.speed = Number(o.speed); r.clock = { ...r.clock, playing: true }; this._state(id); send('omni:meta-play', { nodeId: id, state: 'start' }); return { ok: true, now: this.now(id) }
  }
  pause (id) { const r = this._runs.get(id); if (!r) return { ok: false, error: 'It is not playing.' }; r.clock = { ...r.clock, playing: false }; this._state(id); send('omni:meta-play', { nodeId: id, state: 'pause' }); return { ok: true, now: this.now(id) } }
  seek (id, t) {
    const m = this.get(id); if (!m) return NOT; const n = Number(t); if (!Number.isFinite(n) || n < 0 || n > m.length) return { ok: false, error: 'Time must be 0 to ' + m.length + ' seconds.' }
    let r = this._runs.get(id); if (!r) { const p = this.play(id); if (!p.ok) return p; r = this._runs.get(id); r.clock = { ...r.clock, playing: false } }
    r.prevT = n; r.clock = { ...r.clock, t: n, done: false }; this._apply(id, r, n, true); this._state(id); return { ok: true, now: this.now(id) }
  }
  stop (id) {
    const r = this._runs.get(id); if (!r) return { ok: false, error: 'It is not playing.' }; const m = this.get(id)
    if (!m || m.restore !== false) {
      for (const [nid, b] of r.base) { const mesh = this._mesh(nid); if (mesh) { mesh.position.copy(b.pos); mesh.visible = b.visible } }
      if (r.camBase) { const cam = this.ctx?.camera; if (cam) { cam.position.copy(r.camBase.pos); cam.quaternion.copy(r.camBase.quat); cam.up.set(0, 1, 0) } }
    } else { for (const [nid, b] of r.base) { const mesh = this._mesh(nid); if (mesh) mesh.visible = b.visible } }
    if (r.camBase) { const cam = this.ctx?.camera; if (cam) { const ahead = new THREE.Vector3(0, 0, -4).applyQuaternion(cam.quaternion).add(cam.position); send('omni:orbit-target-set', { x: ahead.x, y: ahead.y, z: ahead.z }) } this._cam = null; this._hideBtn(); send('omni:orbit-enable', {}) }
    this._runs.delete(id); this._state(id); this._showCaption([]); send('omni:meta-play', { nodeId: id, state: 'stop' }); return { ok: true }
  }
  now (id) {
    const m = this.get(id); if (!m) return null; const r = this._runs.get(id); const t = r ? r.clock.t : 0; const plan = M.planAt(id, t, this._getMeta)
    return { t: Math.round(t * 100) / 100, length: m.length, playing: !!r?.clock.playing, active: !!r, done: !!r?.clock.done, loops: r?.clock.loops ?? 0, layers: plan.items.filter(i => !i.missing).map(i => i.layerId), texts: M.textAt(id, t, this._getMeta), camera: this._cam === id }
  }
  plan (id, t) { const m = this.get(id); return m ? M.planAt(id, Number.isFinite(Number(t)) ? Number(t) : (this._runs.get(id)?.clock.t ?? 0), this._getMeta) : null }
  openPanel (id) { if (!this.isNode(id)) return NOT; openMetaPanel(this, id); return { ok: true } }
  closePanel () { closeMetaPanel(); return { ok: true } }

  _worldPos (id) { const m = this._mesh(id); return m ? m.getWorldPosition(this._v.set(0, 0, 0)).clone() : new THREE.Vector3() }
  _treeDuring (id, seen = new Set(), out = new Set(), depth = 0) { if (seen.has(id) || depth > M.META_LIMITS.depth) return out; seen.add(id); const m = this.get(id); for (const l of m?.layers ?? []) { if (l.type !== 'text' && l.show === 'during' && l.ref) out.add(l.ref); if (l.type === 'meta' && l.ref) this._treeDuring(l.ref, seen, out, depth + 1) } return out }
  _takeCamera (id, r) {
    if (this._cam && this._cam !== id) return false; if (this._cam === id) return true; const cam = this.ctx?.camera; if (!cam) return false
    if (SERVICES.orbitnode?._cam || SERVICES.orbitTunnels?.state?.().riding) return false
    r.camBase = { pos: cam.position.clone(), quat: cam.quaternion.clone() }; this._cam = id; send('omni:orbit-disable', {}); this._showBtn(); return true
  }
  _apply (id, r, t, force = false) {
    const root = this.get(id); if (!root) return; const res = M.posesAt(id, t, this._getMeta)
    for (const [nid, pos] of Object.entries(res.nodes)) { const mesh = this._mesh(nid); if (!mesh || nid === id) continue; if (!r.base.has(nid)) r.base.set(nid, { pos: mesh.position.clone(), visible: mesh.visible }); mesh.position.set(pos[0], pos[1], pos[2]) }
    const active = new Set(res.plan.items.filter(i => !i.missing && i.type !== 'text').map(i => i.ref))
    for (const nid of this._treeDuring(id)) { const mesh = this._mesh(nid); if (!mesh || nid === id) continue; if (!r.base.has(nid)) r.base.set(nid, { pos: mesh.position.clone(), visible: mesh.visible }); mesh.visible = active.has(nid) }
    if (res.camera) { const cam = this.ctx?.camera; if (cam && this._takeCamera(id, r)) { cam.position.set(...res.camera.pos); const look = res.camera.look ? new THREE.Vector3(...res.camera.look) : this._worldPos(id); if (look.distanceToSquared(cam.position) > 1e-8) { this._aim.position.copy(cam.position); this._aim.up.set(0, 1, 0); this._aim.lookAt(look); cam.quaternion.copy(this._aim.quaternion) } } }
    this._showCaption(M.textAt(id, t, this._getMeta)); void force
  }
  update (delta = 0.016) {
    if (!this._runs.size) return
    for (const [id, r] of [...this._runs]) {
      const m = this.get(id); if (!m) { this.stop(id); continue }
      if (r.clock.playing) { const before = r.clock.t; r.clock = M.stepClock(r.clock, delta, m, r.speed); for (const s of M.sayDue(id, before, r.clock.t, this._getMeta)) send('omni:teleprompt-show', { title: s.say.title, text: s.say.text, edge: s.say.edge, seconds: s.say.seconds }) }
      this._apply(id, r, r.clock.t); r.prevT = r.clock.t
      if (r.clock.done && !r.announced) { r.announced = true; this._state(id); send('omni:meta-play', { nodeId: id, state: 'done' }) } else if (!r.clock.done) r.announced = false
    }
  }

  _showCaption (lines) {
    if (typeof document === 'undefined') return; if (!lines.length) { if (this._caption) this._caption.style.display = 'none'; return }
    if (!this._caption) { const c = document.createElement('div'); c.id = 'omni-meta-caption'; c.setAttribute('role', 'status'); c.style.cssText = 'position:fixed;left:50%;transform:translateX(-50%);bottom:calc(env(safe-area-inset-bottom,0px) + 130px);max-width:min(80vw,640px);z-index:915;font:600 18px system-ui,sans-serif;color:#fff;text-align:center;text-shadow:0 1px 4px #000;background:rgba(0,0,0,.45);padding:6px 14px;border-radius:8px;pointer-events:none;white-space:pre-line'; document.body.appendChild(c); this._caption = c }
    const txt = lines.join('\n'); if (this._caption.textContent !== txt) this._caption.textContent = txt; this._caption.style.display = ''
  }
  _showBtn () {
    if (this._btn || typeof document === 'undefined') return; const b = document.createElement('button'); b.id = 'omni-meta-letgo'; b.type = 'button'; b.textContent = 'Let go (Esc)'; b.setAttribute('aria-label', 'Stop the timeline and get control of the camera back')
    b.style.cssText = 'position:fixed;left:50%;transform:translateX(-50%);bottom:calc(env(safe-area-inset-bottom,0px) + 74px);z-index:920;font:13px system-ui,sans-serif;color:#fff;background:rgba(10,12,20,.85);border:1px solid rgba(255,255,255,.35);border-radius:8px;padding:8px 14px;cursor:pointer'
    b.addEventListener('click', () => { if (this._cam) this.stop(this._cam) }); document.body.appendChild(b); this._btn = b
  }
  _hideBtn () { this._btn?.remove?.(); this._btn = null }

  _positionFor (o) {
    const p = o.position; if (Array.isArray(p) && p.length >= 3 && p.slice(0, 3).every(Number.isFinite)) return [p[0], p[1], p[2]]
    const cam = this.ctx?.camera; if (!cam) return [0, 0, 0]; const dir = new THREE.Vector3(); cam.getWorldDirection(dir); const q = cam.position.clone().addScaledVector(dir, PIN_DISTANCE); return [q.x, q.y, q.z]
  }
  create (opts = {}) {
    try {
      const o = opts && typeof opts === 'object' ? opts : {}; const nodeId = okId(o.id) ? o.id : newId(); if (this._data(nodeId)) return { ok: false, error: 'There is already a node called ' + nodeId }
      const meta = M.sanitizeMeta({ name: o.name ?? 'Meta', length: o.length, speed: o.speed, loop: o.loop, restore: o.restore })
      send('omni:node-create-request', { nodeKind: KIND_META, meta, id: nodeId, label: String(o.label || meta.name).slice(0, 40), geometry: GEO_META, primitive: 'objective', color: '#6a7cff', position: this._positionFor(o), rotation: [0, 0, 0], scale: [1, 1, 1], noParent: true, noSelect: o.select !== true })
      if (this.omniNode && !this._data(nodeId)) return { ok: false, error: 'The node could not be created.' }
      return { ok: true, nodeId }
    } catch (err) { return { ok: false, error: String(err?.message ?? err) } }
  }
}
