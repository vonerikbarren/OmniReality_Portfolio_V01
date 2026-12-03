/**
 * systems/OmniTimeTunnel.js (V301) - the runtime of the TimeTunnelNode: ONE sim clock drawn as a tunnel, with speed points (spheres) and a playhead ring. Skies attached to it
 * (sky.tunnel = this node's id) show the tunnel's time instead of their own.
 *   data.tunnel (utils/OmniTimeTunnelModel.js) is saved with the node. The play state (running / paused / seek) is a live thing and is not saved: a loaded tunnel plays from its start.
 *   The clock follows real time (a hidden page catches up), or Primary Time when clock.drive is 'primary'.
 *   SERVICES.timetunnel: create get set setClock addKey moveKey setKeyRate removeKey play pause seek hold now(id) attach detach skies list openPanel closePanel
 *   Events in: omni:timetunnel-create {opts}.  Events out: omni:timetunnel-changed {nodeId}.
 * Not built: a "ride the tunnel" camera (the tunnel moves, the viewer stays).
 */
import * as THREE from 'three'
import * as M from '../utils/OmniTimeTunnelModel.js'
import * as C from '../utils/OmniSimClockModel.js'
import { getCurrentSeconds } from '../utils/PrimaryTime.js'
import { KIND_TUNNEL, GEO_TUNNEL, KIND_SKY, SERVICES } from '../utils/OmniExtraKinds.js'
import { openTunnelPanel, closeTunnelPanel } from '../ui/OmniTimeTunnelPanel.js'

const PIN_DISTANCE = 12, PERSIST_MS = 300
const send = (n, d) => { try { window.dispatchEvent(new CustomEvent(n, { detail: d })) } catch (_) { /* no window */ } }
const newId = () => 'omni_' + Math.random().toString(36).slice(2, 8)
const okId = (v) => typeof v === 'string' && /^[\w-]{1,64}$/.test(v)
const nowS = () => (typeof performance !== 'undefined' ? performance.now() : Date.now()) / 1000
const NOT = { ok: false, error: 'That is not a Time tunnel node.' }

export default class OmniTimeTunnel {
  constructor (context, omniNode = null) { this.ctx = context; this.omniNode = omniNode ?? context?.omniNode ?? null; this._inited = false; this._bound = []; this._persist = new Map(); this._play = new Map(); this._ids = []; this._drawn = new Map() }
  init () {
    if (this._inited) return; this._inited = true
    const on = (n, fn) => { const h = (e) => fn(e.detail ?? {}, e); window.addEventListener(n, h); this._bound.push([n, h]) }
    on('omni:timetunnel-create', (d, e) => { const out = this.create(d); if (e.detail && typeof e.detail === 'object') e.detail.out = out })
    on('omni:node-created', (d) => this._fixNode(d.node)); on('omni:extra-mesh-released', (d) => { if (d.kind === KIND_TUNNEL) this._forget(d.id) })
    this._syncAll(); SERVICES.timetunnel = this
  }
  destroy () { this._persist.forEach(t => clearTimeout(t)); this._persist.clear(); closeTunnelPanel(); for (const [n, h] of this._bound) window.removeEventListener(n, h); this._bound = []; if (SERVICES.timetunnel === this) SERVICES.timetunnel = null; this._inited = false }
  onResize () {}

  _data (id) { return this.omniNode?.getNodeData?.(id) ?? null }
  _mesh (id) { return this.omniNode?.getMeshById?.(id) ?? null }
  isNode (id) { return this._data(id)?.nodeKind === KIND_TUNNEL }
  list () { try { return (this.omniNode?.getAllNodes?.() ?? []).filter(d => d?.nodeKind === KIND_TUNNEL).map(d => d.id) } catch (_) { return [] } }
  get (id) { const d = this._data(id); if (!d || d.nodeKind !== KIND_TUNNEL) return null; const t = M.sanitizeTunnel(d.tunnel); d.tunnel = t; return t }
  _forget (id) { this._play.delete(id); this._drawn.delete(id); clearTimeout(this._persist.get(id)); this._persist.delete(id); this._ids = this._ids.filter(x => x !== id) }
  _persistSoon (id) { clearTimeout(this._persist.get(id)); this._persist.set(id, setTimeout(() => this.flush(id), PERSIST_MS)) }
  flush (id) { clearTimeout(this._persist.get(id)); this._persist.delete(id); const d = this._data(id); if (!d) return false; send('omni:force-save', {}); send('omni:node-updated', { id, data: d }); return true }
  _fixNode (d) { if (!d || d.nodeKind !== KIND_TUNNEL) return; d.tunnel = M.sanitizeTunnel(d.tunnel); if (!this._play.has(d.id)) this._play.set(d.id, M.newPlay(true, nowS())); if (!this._ids.includes(d.id)) this._ids.push(d.id); this._drawn.set(d.id, -1) }
  _syncAll () { try { for (const d of this.omniNode?.getAllNodes?.() ?? []) this._fixNode(d) } catch (_) { /* none yet */ } }
  _elapsed (id, t) { return t.clock.drive === 'primary' ? getCurrentSeconds() : M.elapsedOf(this._play.get(id) ?? M.newPlay(true, nowS()), nowS()) }
  playing (id) { const p = this._play.get(id); return !!p && p.since !== null && p.since !== undefined }
  /** the time the tunnel shows right now: { hour, text, dayFraction, phase, held, rate, playing, tunnelX } */
  now (id) { const t = this.get(id); if (!t) return null; const x = M.timeOf(t, this._elapsed(id, t)); return { ...x, text: M.tickLabel(x.hour), playing: this.playing(id) || t.clock.drive === 'primary', tunnelX: M.xAt(t, x.phase) } }

  set (id, patch = {}) {
    const d = this._data(id); if (!d || d.nodeKind !== KIND_TUNNEL) return NOT
    const cur = this.get(id); const p = patch && typeof patch === 'object' ? patch : {}
    d.tunnel = M.sanitizeTunnel({ ...cur, ...p, clock: p.clock ?? cur.clock }); this._drawn.set(id, -1)
    send('omni:timetunnel-changed', { nodeId: id }); this._persistSoon(id); return { ok: true, tunnel: d.tunnel }
  }
  /** change the clock: { preset, real, span, loop, start (hour), base, drive, hold } */
  setClock (id, o = {}) {
    const cur = this.get(id); if (!cur) return NOT; let c = cur.clock
    if (o.preset !== undefined) { if (!C.CLOCK_PRESETS.some(p => p.id === o.preset)) return { ok: false, error: 'Day lengths: ' + C.CLOCK_PRESETS.map(p => p.id).join(', ') }; c = C.setPreset(c, o.preset) }
    if (o.span !== undefined || o.real !== undefined) c = C.setSpan(c, o.span ?? c.spanHours, o.real ?? c.realSeconds)
    if (o.loop !== undefined) c = C.setLoop(c, o.loop); if (o.base !== undefined) c = C.setBaseRate(c, Number(o.base)); if (o.drive !== undefined) { if (!C.DRIVES.includes(o.drive)) return { ok: false, error: 'Drive: ' + C.DRIVES.join(', ') }; c = C.setDrive(c, o.drive) }
    if (o.start !== undefined) c = C.setStartPhase(c, Number(o.start) / c.spanHours)
    this._play.set(id, M.newPlay(this.playing(id) || !this._play.has(id), nowS())); return this.set(id, { clock: c, hold: o.hold === undefined ? cur.hold : o.hold })
  }
  addKey (id, o = {}) { const cur = this.get(id); if (!cur) return NOT; const next = C.addRateKey(cur.clock, { phase: Number(o.hour) / cur.clock.spanHours, rate: Number(o.rate) }); if (next.keys.length === cur.clock.keys.length) return { ok: false, error: 'A tunnel keeps at most ' + C.CLOCK_LIMITS.keysMax + ' speed points.' }; const r = this.set(id, { clock: next }); return r.ok ? { ...r, keyId: C.addedKeyId(cur.clock, r.tunnel.clock) } : r }
  moveKey (id, keyId, hour) { const cur = this.get(id); if (!cur) return NOT; if (!cur.clock.keys.some(k => k.id === keyId)) return { ok: false, error: 'No speed point ' + keyId }; return this.set(id, { clock: C.moveRateKey(cur.clock, keyId, Number(hour) / cur.clock.spanHours) }) }
  setKeyRate (id, keyId, rate) { const cur = this.get(id); if (!cur) return NOT; if (!cur.clock.keys.some(k => k.id === keyId)) return { ok: false, error: 'No speed point ' + keyId }; return this.set(id, { clock: C.setRateKey(cur.clock, keyId, Number(rate)) }) }
  removeKey (id, keyId) { const cur = this.get(id); if (!cur) return NOT; return this.set(id, { clock: C.removeRateKey(cur.clock, keyId) }) }
  hold (id, hour) { return this.set(id, { hold: hour === null || hour === undefined || hour === '' ? null : hour }) }
  play (id) { if (!this.isNode(id)) return NOT; this._play.set(id, M.resumePlay(this._play.get(id) ?? M.newPlay(false, nowS()), nowS())); return { ok: true, now: this.now(id) } }
  pause (id) { if (!this.isNode(id)) return NOT; this._play.set(id, M.pausePlay(this._play.get(id) ?? M.newPlay(false, nowS()), nowS())); return { ok: true, now: this.now(id) } }
  /** jump to an hour into the cycle; clears a hold so the jump is visible */
  seek (id, hour) {
    const t = this.get(id); if (!t) return NOT; const h = Number(hour); if (!Number.isFinite(h) || h < 0 || h > t.clock.spanHours) return { ok: false, error: 'Hour must be 0 to ' + t.clock.spanHours }
    if (t.clock.drive === 'primary') return { ok: false, error: 'This tunnel follows Primary Time; switch it to its own clock to seek.' }
    if (t.hold !== null) this.set(id, { hold: null })
    this._play.set(id, M.seekPlay(this._play.get(id) ?? M.newPlay(false, nowS()), M.elapsedForHour(t, h), nowS())); return { ok: true, now: this.now(id) }
  }
  /** skies attached to a tunnel */
  skies (id) { try { return (this.omniNode?.getAllNodes?.() ?? []).filter(d => d?.nodeKind === KIND_SKY && d.sky?.tunnel === id).map(d => d.id) } catch (_) { return [] } }
  attach (tunnelId, skyId) { if (!this.isNode(tunnelId)) return NOT; const S = SERVICES.skybox; if (!S?.isNode(skyId)) return { ok: false, error: 'That is not a Sky node.' }; const r = S.set(skyId, { tunnel: tunnelId }); if (r.ok) send('omni:timetunnel-changed', { nodeId: tunnelId }); return r.ok ? { ok: true, skies: this.skies(tunnelId) } : r }
  detach (skyId) { const S = SERVICES.skybox; if (!S?.isNode(skyId)) return { ok: false, error: 'That is not a Sky node.' }; const was = S.get(skyId)?.tunnel; const r = S.set(skyId, { tunnel: '' }); if (was) send('omni:timetunnel-changed', { nodeId: was }); return r }
  openPanel (id) { if (!this.isNode(id)) return NOT; openTunnelPanel(this, id); return { ok: true } }
  closePanel () { closeTunnelPanel(); return { ok: true } }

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
      const tunnel = M.sanitizeTunnel({ name: o.name ?? 'Time tunnel', clock, length: o.length, radius: o.radius, hold: o.hold })
      send('omni:node-create-request', { nodeKind: KIND_TUNNEL, tunnel, id: nodeId, label: String(o.label || tunnel.name).slice(0, 40), geometry: GEO_TUNNEL, primitive: 'objective', color: '#4aa3ff', position: this._positionFor(o), rotation: [0, 0, 0], scale: [1, 1, 1], noParent: true, noSelect: o.select !== true })
      if (this.omniNode && !this._data(nodeId)) return { ok: false, error: 'The node could not be created.' }
      return { ok: true, nodeId }
    } catch (err) { return { ok: false, error: String(err?.message ?? err) } }
  }

  update () {
    for (const id of this._ids) {
      const t = this.get(id), m = this._mesh(id), v = m?.userData?.tunnelView; if (!t || !v) continue
      const sig = JSON.stringify([t.length, t.radius, t.clock.keys]); if (this._drawn.get(id) !== sig) { v.setSize(t.length, t.radius); v.setMarkers(M.markers(t)); this._drawn.set(id, sig) }
      v.setPlayhead(M.xAt(t, M.timeOf(t, this._elapsed(id, t)).phase))
    }
  }
}
