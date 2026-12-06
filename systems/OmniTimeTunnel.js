/**
 * systems/OmniTimeTunnel.js (V301) - the runtime of the TimeTunnelNode: ONE sim clock drawn as a tunnel, with speed points (spheres) and a playhead ring. Skies attached to it
 * (sky.tunnel = this node's id) show the tunnel's time instead of their own.
 *   data.tunnel (utils/OmniTimeTunnelModel.js) is saved with the node. The play state (running / paused / seek) is a live thing and is not saved: a loaded tunnel plays from its start.
 *   The clock follows real time (a hidden page catches up), or Primary Time when clock.drive is 'primary'.
 *   SERVICES.timetunnel: create get set setClock addKey moveKey setKeyRate removeKey play pause seek hold now(id) attach detach skies list openPanel closePanel
 *   V312 nodes (speed / marker / link / stop): nodes addNode setNode moveNode removeNode selectNode selectedNode.  A link node moves the scene node it names to that spot of the tunnel; a stop pauses the clock when the playhead passes it.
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
  constructor (context, omniNode = null) { this.ctx = context; this.omniNode = omniNode ?? context?.omniNode ?? null; this._inited = false; this._bound = []; this._persist = new Map(); this._play = new Map(); this._ids = []; this._drawn = new Map(); this._selNode = new Map(); this._prevPhase = new Map(); this._linkSig = new Map() }
  init () {
    if (this._inited) return; this._inited = true
    const on = (n, fn) => { const h = (e) => fn(e.detail ?? {}, e); window.addEventListener(n, h); this._bound.push([n, h]) }
    on('omni:timetunnel-create', (d, e) => { const out = this.create(d); if (e.detail && typeof e.detail === 'object') e.detail.out = out })
    on('omni:node-created', (d) => this._fixNode(d.node)); on('omni:extra-mesh-released', (d) => { if (d.kind === KIND_TUNNEL) this._forget(d.id) })
    this._syncAll(); SERVICES.timetunnel = this
  }
  destroy () { clearTimeout(this._lt); this._persist.forEach(t => clearTimeout(t)); this._persist.clear(); closeTunnelPanel(); for (const [n, h] of this._bound) window.removeEventListener(n, h); this._bound = []; if (SERVICES.timetunnel === this) SERVICES.timetunnel = null; this._inited = false }
  onResize () {}

  _data (id) { return this.omniNode?.getNodeData?.(id) ?? null }
  _mesh (id) { return this.omniNode?.getMeshById?.(id) ?? null }
  isNode (id) { return this._data(id)?.nodeKind === KIND_TUNNEL }
  list () { try { return (this.omniNode?.getAllNodes?.() ?? []).filter(d => d?.nodeKind === KIND_TUNNEL).map(d => d.id) } catch (_) { return [] } }
  get (id) { const d = this._data(id); if (!d || d.nodeKind !== KIND_TUNNEL) return null; const t = M.sanitizeTunnel(d.tunnel); d.tunnel = t; return t }
  _forget (id) { this._selNode.delete(id); this._prevPhase.delete(id); this._play.delete(id); this._drawn.delete(id); clearTimeout(this._persist.get(id)); this._persist.delete(id); this._ids = this._ids.filter(x => x !== id) }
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
    this._prevPhase.delete(id); this._play.set(id, M.newPlay(this.playing(id) || !this._play.has(id), nowS())); return this.set(id, { clock: c, hold: o.hold === undefined ? cur.hold : o.hold })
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
    this._prevPhase.delete(id); this._play.set(id, M.seekPlay(this._play.get(id) ?? M.newPlay(false, nowS()), M.elapsedForHour(t, h), nowS())); return { ok: true, now: this.now(id) }
  }
  /** skies attached to a tunnel */
  skies (id) { try { return (this.omniNode?.getAllNodes?.() ?? []).filter(d => d?.nodeKind === KIND_SKY && d.sky?.tunnel === id).map(d => d.id) } catch (_) { return [] } }
  attach (tunnelId, skyId) { if (!this.isNode(tunnelId)) return NOT; const S = SERVICES.skybox; if (!S?.isNode(skyId)) return { ok: false, error: 'That is not a Sky node.' }; const r = S.set(skyId, { tunnel: tunnelId }); if (r.ok) send('omni:timetunnel-changed', { nodeId: tunnelId }); return r.ok ? { ok: true, skies: this.skies(tunnelId) } : r }
  detach (skyId) { const S = SERVICES.skybox; if (!S?.isNode(skyId)) return { ok: false, error: 'That is not a Sky node.' }; const was = S.get(skyId)?.tunnel; const r = S.set(skyId, { tunnel: '' }); if (was) send('omni:timetunnel-changed', { nodeId: was }); return r }
  openPanel (id, o = {}) { if (!this.isNode(id)) return NOT; if (o.select && !M.nodeById(this.get(id), o.select)) return { ok: false, error: 'No node ' + o.select }; openTunnelPanel(this, id, o); return { ok: true } }
  closePanel () { closeTunnelPanel(); return { ok: true } }

  // ── V312: the points are NODES with a type (speed, marker, link, stop) ──
  nodes (id) { const t = this.get(id); return t ? M.nodesOf(t) : [] }
  selectedNode (id) { const n = this._selNode.get(id); return n && M.nodeById(this.get(id), n) ? n : '' }
  selectNode (id, nodeId) { if (!this.isNode(id)) return NOT; if (nodeId && !M.nodeById(this.get(id), nodeId)) return { ok: false, error: 'No node ' + nodeId + ' in this tunnel' }; this._selNode.set(id, nodeId || ''); this._drawn.set(id, -1); send('omni:timetunnel-changed', { nodeId: id }); return { ok: true, nodeId: nodeId || '' } }
  /** { type: speed|marker|link|stop, hour, rate (speed), label, link } */
  addNode (id, o = {}) {
    const cur = this.get(id); if (!cur) return NOT; const type = String(o.type ?? 'speed'); const hour = Number(o.hour); if (!Number.isFinite(hour)) return { ok: false, error: 'give hour(...) 0 to ' + cur.clock.spanHours }
    if (!M.NODE_TYPES.some(x => x.id === type)) return { ok: false, error: 'Node types: ' + M.NODE_TYPES.map(x => x.id).join(', ') }
    if (type === 'speed') { const r = this.addKey(id, { hour, rate: o.rate ?? 2 }); if (r.ok && r.keyId) this._selNode.set(id, r.keyId); return r.ok ? { ...r, nodeId: r.keyId } : r }
    if (type === 'link' && o.link !== undefined && o.link !== '' && !this._data(String(o.link))) return { ok: false, error: 'No node called ' + o.link }
    const r = M.addNode(cur, { type, hour, label: o.label, link: o.link }); if (!r.ok) return r
    this._selNode.set(id, r.nodeId); const out = this.set(id, { nodes: r.tunnel.nodes }); return out.ok ? { ...out, nodeId: r.nodeId } : out
  }
  /** change a node: { type, hour, rate, label, link }. Changing the type may give a speed node a new id; the result says which. */
  setNode (id, nodeId, p = {}) {
    let cur = this.get(id); if (!cur) return NOT; const n = M.nodeById(cur, nodeId); if (!n) return { ok: false, error: 'No node ' + nodeId }
    let nid = nodeId
    if (p.type !== undefined && p.type !== n.type) { const r = M.retypeNode(cur, nodeId, String(p.type), { rate: p.rate, label: p.label, link: p.link }); if (!r.ok) return r; cur = r.tunnel; nid = r.nodeId; const out = this.set(id, { clock: cur.clock, nodes: cur.nodes }); if (!out.ok) return out; if (this._selNode.get(id) === nodeId) this._selNode.set(id, nid) }
    const now = M.nodeById(this.get(id), nid); if (!now) return { ok: false, error: 'No node ' + nid }
    if (now.type === 'speed') { if (p.hour !== undefined) { const r = this.moveKey(id, nid, Number(p.hour)); if (!r.ok) return r } if (p.rate !== undefined) { const r = this.setKeyRate(id, nid, Number(p.rate)); if (!r.ok) return r } }
    else {
      if (p.link !== undefined && p.link !== '' && !this._data(String(p.link))) return { ok: false, error: 'No node called ' + p.link }
      const patch = {}; if (p.hour !== undefined) patch.hour = Number(p.hour); if (p.label !== undefined) patch.label = p.label; if (p.link !== undefined) patch.link = String(p.link)
      if (Object.keys(patch).length) { const r = M.setNode(this.get(id), nid, patch); if (!r.ok) return r; const out = this.set(id, { nodes: r.tunnel.nodes }); if (!out.ok) return out }
    }
    return { ok: true, nodeId: nid, node: M.nodeById(this.get(id), nid) }
  }
  moveNode (id, nodeId, hour) { return this.setNode(id, nodeId, { hour }) }
  removeNode (id, nodeId) {
    const cur = this.get(id); if (!cur) return NOT; const n = M.nodeById(cur, nodeId); if (!n) return { ok: false, error: 'No node ' + nodeId }
    if (this._selNode.get(id) === nodeId) this._selNode.set(id, '')
    if (n.type === 'speed') return this.removeKey(id, nodeId)
    const r = M.removeNode(cur, nodeId); if (!r.ok) return r; this._linkSig.delete(id + ':' + nodeId); return this.set(id, { nodes: r.tunnel.nodes })
  }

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
      const sel = this.selectedNode(id)
      const sig = JSON.stringify([t.length, t.radius, t.clock.keys, t.nodes, sel]); if (this._drawn.get(id) !== sig) { v.setSize(t.length, t.radius); v.setMarkers(M.nodeMarkers(t), sel); this._drawn.set(id, sig) }
      const x = M.timeOf(t, this._elapsed(id, t)); v.setPlayhead(M.xAt(t, x.phase))
      // stop nodes: pause when the playhead passes one (an own clock that is running)
      const prev = this._prevPhase.get(id); this._prevPhase.set(id, x.phase)
      if (prev !== undefined && t.clock.drive !== 'primary' && !x.held && this.playing(id)) for (const n of t.nodes) if (n.type === 'stop' && M.crossed(prev, x.phase, n.hour, t.clock.spanHours)) { this.pause(id); send('omni:timetunnel-stop', { nodeId: id, stopId: n.id }); break }
      // link nodes: the named scene node sits at that spot of the tunnel and follows it
      for (const n of t.nodes) {
        if (n.type !== 'link' || !n.link || n.link === id) continue; const tm = this._mesh(n.link); if (!tm) continue
        m.updateMatrixWorld(true); const w = new THREE.Vector3(M.xAt(t, n.hour / t.clock.spanHours), 0, 0).applyMatrix4(m.matrixWorld); const sg = [n.link, w.x.toFixed(3), w.y.toFixed(3), w.z.toFixed(3)].join('|'); const key = id + ':' + n.id
        if (this._linkSig.get(key) === sg) continue; this._linkSig.set(key, sg); send('omni:node-position-set', { id: n.link, position: { x: w.x, y: w.y, z: w.z } }); tm.position.copy(w); tm.updateMatrixWorld(true); this._persistLinks = true
      }
    }
    if (this._persistLinks && !this._lt) { this._lt = setTimeout(() => { this._lt = null; this._persistLinks = false; send('omni:force-save', {}) }, 400) }
  }
}
