/**
 * systems/OmniExpressionMode.js (V298) - Expression Mode (the performance layer) and the TakeNode.
 *   PERFORM: the keyboard drives effects (OmniFX) on nodes through a keymap. RECORD: the same, and the key events are kept with their time as a TAKE. PLAY: a take is replayed
 *   against the live scene from a clock (not the wall clock) with the take's seed, so it matches the performance; the viewer's camera stays free.
 *   data.take (utils/OmniPerformanceModel.js) is saved with the TakeNode. A take is events, never video.
 *   SERVICES.expressionmode: state() | create get set addKey removeKey list | perform(id?) exit() | record(id) stopRecord() | play(id, o) pause() resume() seek(ms) setSpeed(n) setCalm(b) stop()
 *   Events in: omni:take-node-create {opts}.  Events out: omni:expression-mode {mode}, omni:take-event {key, edge, t}, omni:take-ended {nodeId}, omni:take-changed {nodeId}.
 *   While performing or recording the mode owns the keyboard (other hotkeys are suspended, Ctrl/Cmd/Alt combinations pass through) and Esc always exits.
 *   Reduced motion: effects run with the calm rules (no flash or shake).
 */
import * as THREE from 'three'
import * as P from '../utils/OmniPerformanceModel.js'
import { KIND_TAKE, GEO_TAKE, SERVICES } from '../utils/OmniExtraKinds.js'

const PIN_DISTANCE = 8, PERSIST_MS = 300, PANEL_EVERY = 0.1
const send = (n, d) => { try { window.dispatchEvent(new CustomEvent(n, { detail: d })) } catch (_) { /* no window */ } }
const newId = () => 'omni_' + Math.random().toString(36).slice(2, 8)
const typing = (el) => !!el && (/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) || el.isContentEditable === true)

export default class OmniExpressionMode {
  constructor (context, omniNode = null) {
    this.ctx = context; this.omniNode = omniNode ?? context?.omniNode ?? null; this._inited = false; this._bound = []; this._persist = new Map(); this._calm = false
    this._mode = 'off'; this._id = null; this._perf = null; this._seed = 0; this._t = 0; this._prev = -1; this._events = []; this._take = null; this._speed = 1; this._paused = false; this._loop = false; this._viewerCalm = false; this._panel = null; this._since = 0
  }
  init () {
    if (this._inited) return; this._inited = true
    const on = (n, fn, cap = false) => { const h = (e) => fn(e.detail ?? {}, e); window.addEventListener(n, h, cap); this._bound.push([n, h, cap]) }
    on('omni:take-node-create', (d, e) => { const out = this.create(d); if (e.detail && typeof e.detail === 'object') e.detail.out = out })
    on('omni:node-created', (d) => this._fixNode(d.node)); on('omni:extra-mesh-released', (d) => { if (d.kind === KIND_TAKE && d.id === this._id) this.exit() })
    for (const n of ['keydown', 'keyup']) { const h = (e) => this._onKey(e, n === 'keydown' ? 'down' : 'up'); window.addEventListener(n, h, true); this._bound.push([n, h, true]) }
    try { const q = window.matchMedia?.('(prefers-reduced-motion: reduce)'); this._calm = !!q?.matches; const f = (e) => { this._calm = !!e.matches }; q?.addEventListener?.('change', f); this._bound.push(['__mq', f, q]) } catch (_) { /* no media query */ }
    this._syncAll(); SERVICES.expressionmode = this
  }
  destroy () { this.exit(); this._persist.forEach(t => clearTimeout(t)); this._persist.clear(); for (const [n, h, c] of this._bound) { if (n === '__mq') c?.removeEventListener?.('change', h); else window.removeEventListener(n, h, c) } this._bound = []; this._removePanel(); if (SERVICES.expressionmode === this) SERVICES.expressionmode = null; this._inited = false }
  onResize () {}

  // ── nodes ──
  _data (id) { return this.omniNode?.getNodeData?.(id) ?? null }
  _mesh (id) { return this.omniNode?.getMeshById?.(id) ?? null }
  isNode (id) { return this._data(id)?.nodeKind === KIND_TAKE }
  list () { try { return (this.omniNode?.getAllNodes?.() ?? []).filter(d => d?.nodeKind === KIND_TAKE).map(d => d.id) } catch (_) { return [] } }
  get (id) { const d = this._data(id); if (!d || d.nodeKind !== KIND_TAKE) return null; const s = P.sanitizeTake({ ...d.take, id }); d.take = s; return s }
  _stateFor (id) { const t = this.get(id); return this._id === id && this._mode !== 'off' ? this._mode : (t && t.events.length ? 'idle' : 'empty') }
  _look (id) { this._mesh(id)?.userData?.takeView?.apply(this._stateFor(id)) }
  _persistSoon (id) { clearTimeout(this._persist.get(id)); this._persist.set(id, setTimeout(() => this.flush(id), PERSIST_MS)) }
  flush (id) { clearTimeout(this._persist.get(id)); this._persist.delete(id); const d = this._data(id); if (!d) return false; send('omni:force-save', {}); send('omni:node-updated', { id, data: d }); return true }
  _fixNode (d) { if (!d || d.nodeKind !== KIND_TAKE) return; d.take = P.sanitizeTake({ ...d.take, id: d.id }); if (!d.take.performance.layers.length) d.take.performance = P.defaultPerformance(); this._look(d.id) }
  _syncAll () { try { for (const d of this.omniNode?.getAllNodes?.() ?? []) this._fixNode(d) } catch (_) { /* none yet */ } }
  set (id, patch = {}) {
    const d = this._data(id); if (!d || d.nodeKind !== KIND_TAKE) return { ok: false, error: 'That is not a Take node.' }
    if (this._id === id && this._mode !== 'off') return { ok: false, error: 'Stop first: this take is in use.' }
    const p = patch && typeof patch === 'object' ? patch : {}; const cur = this.get(id); d.take = P.sanitizeTake({ ...cur, ...p, id }); this._look(id); send('omni:take-changed', { nodeId: id }); this._persistSoon(id); return { ok: true, take: d.take }
  }
  /** add a key to the node's keymap. fx = an OmniFX id; target = inView | selected | scene | <node id> */
  addKey (id, o = {}) {
    const cur = this.get(id); if (!cur) return { ok: false, error: 'That is not a Take node.' }
    const t = String(o.target ?? 'inView'); const target = ['inView', 'selected', 'scene'].includes(t) ? { type: t } : { type: 'node', id: t }
    const layer = P.sanitizeLayer({ key: o.key, when: o.when, call: { fx: o.fx, params: o.params, target, ease: o.ease } }); if (!layer) return { ok: false, error: 'Needs a key like KeyA and an effect id (see Omni FX list).' }
    const layers = [...cur.performance.layers, layer]; const next = P.sanitizePerformance({ ...cur.performance, layers }); if (next.layers.length === cur.performance.layers.length) return { ok: false, error: 'That key already has the most effects it can take.' }
    return this.set(id, { performance: next })
  }
  removeKey (id, key) { const cur = this.get(id); if (!cur) return { ok: false, error: 'That is not a Take node.' }; return this.set(id, { performance: { ...cur.performance, layers: cur.performance.layers.filter(l => l.key !== key) } }) }
  _positionFor (o) {
    const p = o.position; if (Array.isArray(p) && p.length >= 3 && p.slice(0, 3).every(Number.isFinite)) return [p[0], p[1], p[2]]
    const cam = this.ctx?.camera; if (!cam) return [0, 0, 0]; const dir = new THREE.Vector3(); cam.getWorldDirection(dir); const q = cam.position.clone().addScaledVector(dir, PIN_DISTANCE); return [q.x, q.y, q.z]
  }
  create (opts = {}) {
    try {
      const o = opts && typeof opts === 'object' ? opts : {}; const nodeId = typeof o.id === 'string' && /^[\w-]{1,64}$/.test(o.id) ? o.id : newId()
      if (this._data(nodeId)) return { ok: false, error: 'There is already a node called ' + nodeId }
      const take = P.sanitizeTake({ ...(o.take ?? {}), id: nodeId, name: o.name ?? o.take?.name ?? 'Take', seed: o.seed ?? o.take?.seed ?? Math.floor(Math.random() * 1e6) }); if (!take.performance.layers.length) take.performance = P.defaultPerformance()
      send('omni:node-create-request', { nodeKind: KIND_TAKE, take, id: nodeId, label: String(o.label || take.name || 'Take').slice(0, 40), geometry: GEO_TAKE, primitive: 'objective', color: '#59a8ff', position: this._positionFor(o), rotation: [0, 0, 0], scale: [1, 1, 1], noParent: true, noSelect: o.select !== true })
      if (this.omniNode && !this._data(nodeId)) return { ok: false, error: 'The node could not be created.' }
      return { ok: true, nodeId }
    } catch (err) { return { ok: false, error: String(err?.message ?? err) } }
  }

  // ── modes ──
  state () { return { mode: this._mode, id: this._id, t: Math.round(this._t), duration: this._take?.duration ?? 0, speed: this._speed, paused: this._paused, calm: this._calm || this._viewerCalm, events: this._events.length, loop: this._loop } }
  _setMode (mode, id) { const old = this._id; this._mode = mode; this._id = mode === 'off' ? null : id; if (old) this._look(old); if (this._id) this._look(this._id); send('omni:expression-mode', { mode }); this._drawPanel(true) }
  /** the keyboard drives effects. id = a TakeNode whose keymap to use (default: the home-row keymap, nothing saved). */
  perform (id = null) {
    if (this._mode !== 'off') return { ok: false, error: 'Already in ' + this._mode + ' mode. Exit first.' }
    if (id !== null && !this.get(id)) return { ok: false, error: 'That is not a Take node.' }
    this._perf = id ? this.get(id).performance : P.defaultPerformance(); this._seed = id ? this.get(id).seed : 0; this._events = []; this._t = 0; this._take = id ? this.get(id) : null
    this._setMode('perform', id); return { ok: true }
  }
  /** perform and keep the key events in the TakeNode (a node is made if id is not given) */
  record (id = null) {
    if (this._mode !== 'off') return { ok: false, error: 'Already in ' + this._mode + ' mode. Exit first.' }
    let node = id; if (!node) { const r = this.create({ select: false }); if (!r.ok) return r; node = r.nodeId }
    const t = this.get(node); if (!t) return { ok: false, error: 'That is not a Take node.' }
    this._perf = t.performance; this._seed = t.seed; this._events = []; this._t = 0; this._take = t; this._setMode('record', node); return { ok: true, nodeId: node }
  }
  /** end a recording and save the take in its node. Returns { ok, nodeId, take }. */
  stopRecord () {
    if (this._mode !== 'record') return { ok: false, error: 'Not recording.' }
    const id = this._id; const d = this._data(id); const take = P.sanitizeTake({ ...(d?.take ?? {}), id, seed: this._seed, performance: this._perf, events: this._events, duration: Math.round(this._t) })
    if (d) { d.take = take; this._persistSoon(id); send('omni:take-changed', { nodeId: id }) }
    this._events = []; this._setMode('off'); return { ok: true, nodeId: id, take }
  }
  exit () {
    if (this._mode === 'record') return this.stopRecord()
    if (this._mode === 'play') return this.stop()
    if (this._mode === 'perform') { this._setMode('off'); return { ok: true } }
    return { ok: true }
  }
  /** replay a take from its start. The viewer keeps the camera. */
  play (id, o = {}) {
    const t = this.get(id); if (!t) return { ok: false, error: 'That is not a Take node.' }
    if (!t.events.length) return { ok: false, error: 'That take has nothing recorded yet.' }
    if (this._mode === 'record' || this._mode === 'perform') return { ok: false, error: 'Exit ' + this._mode + ' mode first.' }
    if (this._mode === 'play') this.stop()
    this._take = t; this._perf = t.performance; this._seed = t.seed; this._t = 0; this._prev = -1; this._paused = false; this._loop = o.loop === true; this._speed = P.SPEEDS.includes(Number(o.speed)) ? Number(o.speed) : 1; if (o.calm !== undefined) this._viewerCalm = o.calm === true
    this._setMode('play', id); return { ok: true, duration: t.duration }
  }
  pause () { if (this._mode !== 'play') return { ok: false, error: 'Nothing is playing.' }; this._paused = true; this._drawPanel(true); return { ok: true } }
  resume () { if (this._mode !== 'play') return { ok: false, error: 'Nothing is playing.' }; this._paused = false; this._drawPanel(true); return { ok: true } }
  /** jump to a time without setting off the events in between */
  seek (ms) { if (this._mode !== 'play') return { ok: false, error: 'Nothing is playing.' }; const t = Math.max(0, Math.min(this._take.duration, Number(ms) || 0)); this._t = t; this._prev = t <= 0 ? -1 : t; this._drawPanel(true); return { ok: true, t } }
  setSpeed (n) { const v = Number(n); if (!P.SPEEDS.includes(v)) return { ok: false, error: 'Speed can be ' + P.SPEEDS.join(', ') }; this._speed = v; this._drawPanel(true); return { ok: true } }
  setCalm (b) { this._viewerCalm = b === true; this._drawPanel(true); return { ok: true, calm: this._calm || this._viewerCalm } }
  stop () { if (this._mode !== 'play') return { ok: false, error: 'Nothing is playing.' }; const id = this._id; this._setMode('off'); this._paused = false; send('omni:take-ended', { nodeId: id }); return { ok: true } }

  // ── input and playback ──
  _fire (ev, index) {
    const calls = P.fireCalls(this._perf, ev, this._seed, index)
    if (calls.length) { try { SERVICES.fx?.run?.(calls, { calm: this._calm || this._viewerCalm }) } catch (_) { /* fx gone */ } }
    send('omni:take-event', { key: ev.key, edge: ev.edge, t: ev.t, nodeId: this._id })
  }
  _onKey (e, edge) {
    if (this._mode === 'play') { if (edge === 'down' && e.code === 'Escape' && !typing(e.target)) { this.stop() } return }
    if (this._mode !== 'perform' && this._mode !== 'record') return
    if (typing(e.target) || e.ctrlKey || e.metaKey || e.altKey) return
    e.preventDefault?.(); e.stopImmediatePropagation?.()
    if (e.code === 'Escape') { if (edge === 'down') this.exit(); return }
    if (e.repeat || !P.okKey(e.code) || !P.layersFor(this._perf, e.code, edge).length) return   // keys with no effect are held back but not recorded
    const ev = { t: Math.round(this._t), key: e.code, edge, vel: 1 }; let index = this._events.length
    if (this._mode === 'record') { const r = P.appendEvent(this._events, ev); if (!r.accepted) return; this._events = r.events } else index = 0
    this._fire(ev, index)
  }
  update (delta = 0.016) {
    if (this._mode === 'off') return
    const d = Math.max(0, Math.min(1, Number(delta) || 0))
    if (this._mode === 'record' || this._mode === 'perform') { this._t += d * 1000; if (this._mode === 'record' && this._t >= P.LIMITS.duration) this.stopRecord() }
    else if (this._mode === 'play' && !this._paused) {
      const s = P.stepClock(this._t, d, this._speed, this._take.duration, this._loop); const take = this._take
      if (s.wrapped) { for (const ev of P.eventsBetween(take, this._prev, take.duration)) this._fire(ev, ev.index); this._prev = -1; for (const ev of P.eventsBetween(take, -1, s.t)) this._fire(ev, ev.index) }
      else for (const ev of P.eventsBetween(take, this._prev, s.t)) this._fire(ev, ev.index)
      this._t = s.t; this._prev = s.t; if (s.ended) { this.stop(); return }
    }
    this._since += d; if (this._since >= PANEL_EVERY) { this._since = 0; this._drawPanel(false) }
  }

  // ── panel (built from DOM nodes) ──
  _removePanel () { this._panel?.root?.remove?.(); this._panel = null }
  _mk (tag, props = {}, style = '') { const el = document.createElement(tag); Object.assign(el, props); if (style) el.style.cssText = style; return el }
  _buildPanel () {
    if (this._panel || typeof document === 'undefined') return
    const root = this._mk('div', { id: 'omni-take-panel' }, 'position:fixed;left:50%;transform:translateX(-50%);bottom:calc(env(safe-area-inset-bottom,0px) + 74px);z-index:910;font:12px/1.35 system-ui,sans-serif;color:#fff;background:rgba(10,12,20,.82);border:1px solid rgba(255,255,255,.2);border-radius:8px;padding:6px 10px;display:flex;gap:8px;align-items:center;flex-wrap:wrap;max-width:94vw')
    root.setAttribute('role', 'group'); root.setAttribute('aria-label', 'Take controls')
    const status = this._mk('span'); const pick = this._mk('select', { title: 'Choose a take' }); const playBtn = this._mk('button', { textContent: 'Pause', title: 'Pause or resume' }); const stopBtn = this._mk('button', { textContent: 'Stop', title: 'Stop (Esc)' })
    const scrub = this._mk('input', { type: 'range', min: 0, max: 1000, step: 1, value: 0, title: 'Scrub' }, 'width:140px'); const speed = this._mk('select', { title: 'Speed' }); const calmBox = this._mk('input', { type: 'checkbox', title: 'Calm: no flashing or shaking' }); const calmLab = this._mk('label', {}, 'display:flex;gap:3px;align-items:center'); calmLab.append(calmBox, document.createTextNode('Calm'))
    for (const sp of P.SPEEDS) speed.append(this._mk('option', { value: String(sp), textContent: sp + 'x' }))
    pick.addEventListener('change', () => { if (pick.value) { this.stop(); this.play(pick.value, { calm: this._viewerCalm }) } })
    playBtn.addEventListener('click', () => (this._paused ? this.resume() : this.pause())); stopBtn.addEventListener('click', () => this.exit())
    scrub.addEventListener('input', () => this.seek((Number(scrub.value) / 1000) * (this._take?.duration ?? 0))); speed.addEventListener('change', () => this.setSpeed(Number(speed.value))); calmBox.addEventListener('change', () => this.setCalm(calmBox.checked))
    root.append(status, pick, playBtn, scrub, speed, calmLab, stopBtn); document.body.appendChild(root); this._panel = { root, status, pick, playBtn, stopBtn, scrub, speed, calmBox, calmLab }
  }
  _drawPanel (rebuild) {
    if (this._mode === 'off') { this._removePanel(); return }
    this._buildPanel(); const p = this._panel; if (!p) return; const play = this._mode === 'play'
    for (const el of [p.pick, p.playBtn, p.scrub, p.speed, p.calmLab]) el.style.display = play ? '' : 'none'
    if (rebuild && play) { p.pick.replaceChildren(...this.list().filter(id => this.get(id).events.length).map(id => { const o = this._mk('option', { value: id, textContent: this.get(id).name || id }); o.selected = id === this._id; return o })); p.speed.value = String(this._speed); p.calmBox.checked = this._viewerCalm; p.playBtn.textContent = this._paused ? 'Play' : 'Pause' }
    if (play) p.scrub.value = String(this._take.duration ? Math.round((this._t / this._take.duration) * 1000) : 0)
    p.status.textContent = this._mode === 'record' ? 'REC ' + P.formatTime(this._t) + ' - play keys, Esc to finish' : this._mode === 'perform' ? 'Expression Mode - play keys, Esc to exit' : (this._take?.name || 'Take') + ' ' + P.formatTime(this._t) + ' / ' + P.formatTime(this._take?.duration ?? 0)
    p.stopBtn.textContent = this._mode === 'record' ? 'Finish' : this._mode === 'perform' ? 'Exit' : 'Stop'
  }
}
