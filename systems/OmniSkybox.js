/**
 * systems/OmniSkybox.js (V300) - the runtime of the SkyboxNode: a small sky (a sphere you can be inside or look at from outside) that runs its own accelerated day.
 *   data.sky (utils/OmniSkyModel.js) is saved with the node: the clock (day length, speed keys, loop), the size, the light and the stars.
 *   Each sky shows its OWN time (skies never blend). Its light is a point light that fades in when the camera is inside and out when nobody is (at most 4 are on at once).
 *   The clock follows real time (a hidden page catches up when it returns) from the moment the sky was loaded, or Primary Time when drive is 'primary'.
 *   SERVICES.skybox: create get set setClock addKey removeKey hold now(id) list
 *   Events in: omni:sky-node-create {opts}.  Events out: omni:sky-changed {nodeId}.
 */
import * as THREE from 'three'
import * as S from '../utils/OmniSkyModel.js'
import * as C from '../utils/OmniSimClockModel.js'
import { getCurrentSeconds } from '../utils/PrimaryTime.js'
import { KIND_SKY, GEO_SKY, SERVICES } from '../utils/OmniExtraKinds.js'

const PIN_DISTANCE = 6, PERSIST_MS = 300, DRAW_EVERY = 0.25, DRAW_RANGE = 8
const send = (n, d) => { try { window.dispatchEvent(new CustomEvent(n, { detail: d })) } catch (_) { /* no window */ } }
const newId = () => 'omni_' + Math.random().toString(36).slice(2, 8)
const okId = (v) => typeof v === 'string' && /^[\w-]{1,64}$/.test(v)
const nowS = () => (typeof performance !== 'undefined' ? performance.now() : Date.now()) / 1000

export default class OmniSkybox {
  constructor (context, omniNode = null) { this.ctx = context; this.omniNode = omniNode ?? context?.omniNode ?? null; this._inited = false; this._bound = []; this._persist = new Map(); this._t0 = new Map(); this._fade = new Map(); this._drawn = new Map(); this._ids = []; this._since = 0; this._v = new THREE.Vector3(); this._cp = new THREE.Vector3() }
  init () {
    if (this._inited) return; this._inited = true
    const on = (n, fn) => { const h = (e) => fn(e.detail ?? {}, e); window.addEventListener(n, h); this._bound.push([n, h]) }
    on('omni:sky-node-create', (d, e) => { const out = this.create(d); if (e.detail && typeof e.detail === 'object') e.detail.out = out })
    on('omni:node-created', (d) => this._fixNode(d.node)); on('omni:extra-mesh-released', (d) => { if (d.kind === KIND_SKY) this._forget(d.id) })
    this._syncAll(); SERVICES.skybox = this
  }
  destroy () { this._persist.forEach(t => clearTimeout(t)); this._persist.clear(); for (const [n, h] of this._bound) window.removeEventListener(n, h); this._bound = []; if (SERVICES.skybox === this) SERVICES.skybox = null; this._inited = false }
  onResize () {}

  _data (id) { return this.omniNode?.getNodeData?.(id) ?? null }
  _mesh (id) { return this.omniNode?.getMeshById?.(id) ?? null }
  isNode (id) { return this._data(id)?.nodeKind === KIND_SKY }
  list () { try { return (this.omniNode?.getAllNodes?.() ?? []).filter(d => d?.nodeKind === KIND_SKY).map(d => d.id) } catch (_) { return [] } }
  get (id) { const d = this._data(id); if (!d || d.nodeKind !== KIND_SKY) return null; const s = S.sanitizeSky(d.sky); d.sky = s; return s }
  _forget (id) { this._t0.delete(id); this._fade.delete(id); this._drawn.delete(id); clearTimeout(this._persist.get(id)); this._persist.delete(id); this._ids = this._ids.filter(x => x !== id) }
  _persistSoon (id) { clearTimeout(this._persist.get(id)); this._persist.set(id, setTimeout(() => this.flush(id), PERSIST_MS)) }
  flush (id) { clearTimeout(this._persist.get(id)); this._persist.delete(id); const d = this._data(id); if (!d) return false; send('omni:force-save', {}); send('omni:node-updated', { id, data: d }); return true }
  _fixNode (d) { if (!d || d.nodeKind !== KIND_SKY) return; d.sky = S.sanitizeSky(d.sky); if (!this._t0.has(d.id)) this._t0.set(d.id, nowS()); if (!this._ids.includes(d.id)) this._ids.push(d.id); this._mesh(d.id)?.userData?.skyView?.setSize(d.sky.size); this._drawn.set(d.id, -1) }
  _syncAll () { try { for (const d of this.omniNode?.getAllNodes?.() ?? []) this._fixNode(d) } catch (_) { /* none yet */ } }
  /** the time a sky shows: its tunnel's (V301) when attached to a live one, else its own clock */
  _timeFor (id, s) { const tt = SERVICES.timetunnel; if (s.tunnel && tt?.isNode(s.tunnel) && s.hold === null) { const n = tt.now(s.tunnel); if (n) return { hour: n.hour, dayFraction: n.dayFraction, held: n.held, rate: n.rate, done: false, loops: 0 } } return S.timeOf(s, this._elapsed(id, s)) }
  _elapsed (id, sky) { return sky.clock.drive === 'primary' ? getCurrentSeconds() : nowS() - (this._t0.get(id) ?? nowS()) }
  /** the time this sky shows right now */
  now (id) { const s = this.get(id); if (!s) return null; const t = this._timeFor(id, s); return { ...t, text: S.formatHour(t.hour), inside: this.inside(id), light: Math.round((this._fade.get(id) ?? 0) * 100) / 100 } }
  inside (id) { const m = this._mesh(id), s = this.get(id), cam = this.ctx?.camera; if (!m || !s || !cam) return false; m.getWorldPosition(this._v); cam.getWorldPosition(this._cp); return S.isInside(this._v.distanceTo(this._cp), s.size) }

  set (id, patch = {}) {
    const d = this._data(id); if (!d || d.nodeKind !== KIND_SKY) return { ok: false, error: 'That is not a Sky node.' }
    const cur = this.get(id); const p = patch && typeof patch === 'object' ? patch : {}
    if (p.tunnel) { if (!SERVICES.timetunnel?.isNode(p.tunnel)) return { ok: false, error: 'That is not a Time tunnel node.' } }
    d.sky = S.sanitizeSky({ ...cur, ...p, light: { ...cur.light, ...(p.light ?? {}) }, clock: p.clock ?? cur.clock }); this._mesh(id)?.userData?.skyView?.setSize(d.sky.size); this._drawn.set(id, -1)
    send('omni:sky-changed', { nodeId: id }); this._persistSoon(id); return { ok: true, sky: d.sky }
  }
  /** change the clock: { preset: '10m', real: seconds, span: hours, loop, start: hour, base: rate, drive } */
  setClock (id, o = {}) {
    const cur = this.get(id); if (!cur) return { ok: false, error: 'That is not a Sky node.' }; let c = cur.clock
    if (o.preset !== undefined) { if (!C.CLOCK_PRESETS.some(p => p.id === o.preset)) return { ok: false, error: 'Day lengths: ' + C.CLOCK_PRESETS.map(p => p.id).join(', ') }; c = C.setPreset(c, o.preset) }
    if (o.span !== undefined || o.real !== undefined) c = C.setSpan(c, o.span ?? c.spanHours, o.real ?? c.realSeconds)
    if (o.loop !== undefined) c = C.setLoop(c, o.loop); if (o.base !== undefined) c = C.setBaseRate(c, Number(o.base)); if (o.drive !== undefined) { if (!C.DRIVES.includes(o.drive)) return { ok: false, error: 'Drive: ' + C.DRIVES.join(', ') }; c = C.setDrive(c, o.drive) }
    if (o.start !== undefined) c = C.setStartPhase(c, Number(o.start) / c.spanHours)
    this._t0.set(id, nowS()); return this.set(id, { clock: c, hold: o.hold === undefined ? cur.hold : o.hold })
  }
  /** slow down or speed up from an hour on: hour = hours into the day */
  addKey (id, o = {}) { const cur = this.get(id); if (!cur) return { ok: false, error: 'That is not a Sky node.' }; const next = C.addRateKey(cur.clock, { phase: Number(o.hour) / cur.clock.spanHours, rate: Number(o.rate) }); if (next.keys.length === cur.clock.keys.length) return { ok: false, error: 'A sky keeps at most ' + C.CLOCK_LIMITS.keysMax + ' speed points.' }; return this.set(id, { clock: next }) }
  removeKey (id, keyId) { const cur = this.get(id); if (!cur) return { ok: false, error: 'That is not a Sky node.' }; return this.set(id, { clock: C.removeRateKey(cur.clock, keyId) }) }
  /** hold the sky at an hour (0..24), or null to let the clock run */
  hold (id, hour) { return this.set(id, { hold: hour === null || hour === undefined || hour === '' ? null : hour }) }

  _positionFor (o) {
    const p = o.position; if (Array.isArray(p) && p.length >= 3 && p.slice(0, 3).every(Number.isFinite)) return [p[0], p[1], p[2]]
    const cam = this.ctx?.camera; if (!cam) return [0, 0, 0]; if (o.here === true) return cam.position.toArray()
    const dir = new THREE.Vector3(); cam.getWorldDirection(dir); const q = cam.position.clone().addScaledVector(dir, PIN_DISTANCE); return [q.x, q.y, q.z]
  }
  create (opts = {}) {
    try {
      const o = opts && typeof opts === 'object' ? opts : {}; const nodeId = okId(o.id) ? o.id : newId(); if (this._data(nodeId)) return { ok: false, error: 'There is already a node called ' + nodeId }
      let clock = C.defaultClock(); if (o.preset !== undefined) { if (!C.CLOCK_PRESETS.some(p => p.id === o.preset)) return { ok: false, error: 'Day lengths: ' + C.CLOCK_PRESETS.map(p => p.id).join(', ') }; clock = C.setPreset(clock, o.preset) }
      if (o.real !== undefined) clock = C.setSpan(clock, clock.spanHours, Number(o.real)); if (o.start !== undefined) clock = C.setStartPhase(clock, Number(o.start) / clock.spanHours)
      const sky = S.sanitizeSky({ name: o.name ?? 'Sky', clock, size: o.size, stars: o.stars, seed: o.seed ?? Math.floor(Math.random() * 1e6), hold: o.hold, light: { on: o.light !== false } })
      send('omni:node-create-request', { nodeKind: KIND_SKY, sky, id: nodeId, label: String(o.label || sky.name).slice(0, 40), geometry: GEO_SKY, primitive: 'objective', color: '#2f7fe0', position: this._positionFor(o), rotation: [0, 0, 0], scale: [1, 1, 1], noParent: true, noSelect: o.select !== true })
      if (this.omniNode && !this._data(nodeId)) return { ok: false, error: 'The node could not be created.' }
      return { ok: true, nodeId }
    } catch (err) { return { ok: false, error: String(err?.message ?? err) } }
  }

  update (delta = 0.016) {
    if (!this._ids.length) return; const d = Math.max(0, Math.min(1, Number(delta) || 0)); this._since += d; const draw = this._since >= DRAW_EVERY; if (draw) this._since = 0
    const infos = []
    for (const id of this._ids) { const s = this.get(id), m = this._mesh(id); if (!s || !m?.userData?.skyView) continue; m.getWorldPosition(this._v); const cam = this.ctx?.camera; const dist = cam ? this._v.distanceTo(cam.getWorldPosition(this._cp)) : 1e9; infos.push({ id, s, m, distance: dist, size: s.size, want: s.light.on }) }
    const allowed = S.lightBudget(infos)
    for (const it of infos) {
      const { id, s, m } = it; const view = m.userData.skyView; const inside = S.isInside(it.distance, s.size); view.setInside(inside)
      const f = S.stepFade(this._fade.get(id) ?? 0, S.lightTarget(inside && allowed.has(id), s.light.on), d); this._fade.set(id, f)
      const t = this._timeFor(id, s); const look = S.skyAt(t.dayFraction); view.setLight(look.lightColor, f * s.light.intensity * look.lightLevel * 2)
      if ((draw && it.distance < s.size * DRAW_RANGE) || this._drawn.get(id) === -1) { view.draw(look, S.starsFor(s.seed, s.stars), nowS()); this._drawn.set(id, 1) }
    }
  }
}
