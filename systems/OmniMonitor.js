/**
 * systems/OmniMonitor.js (V297) - the first slice of OmniMonitor: reads live numbers about the device the page runs on, keeps a short history of each, shows them on MetricNodes
 * (cubes or bars) and on a small HUD. Nothing leaves the device and nothing is stored but the node settings (data.metric).
 *   SERVICES.monitor: env() read(metricId) history(metricId) summary(metricId) | create(opts) get(id) set(id, patch) value(id) list() flush(id) | hud(on|off|toggle) isHud()
 *   Readings the device cannot give are null ("not available"): heap size is Chrome only, battery and network speed are not in every browser.
 *   Events in: omni:metric-node-create {opts}.  Events out: omni:metric-changed {nodeId}, omni:monitor-hud {on}.
 */
import * as THREE from 'three'
import * as M from '../utils/OmniMetricModel.js'
import { KIND_METRIC, GEO_METRIC, SERVICES } from '../utils/OmniExtraKinds.js'

const PIN_DISTANCE = 8, PERSIST_MS = 300, SAMPLE_S = 0.5, HUD_DEFAULT = ['fps', 'frameMs', 'heapMB', 'nodes', 'drawCalls']
const send = (n, d) => { try { window.dispatchEvent(new CustomEvent(n, { detail: d })) } catch (_) { /* no window */ } }
const newId = () => 'omni_' + Math.random().toString(36).slice(2, 8)
const finite = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null)

export default class OmniMonitor {
  constructor (context, omniNode = null) {
    this.ctx = context; this.omniNode = omniNode ?? context?.omniNode ?? null; this._inited = false; this._bound = []; this._persist = new Map()
    this._since = 0; this._frames = 0; this._acc = 0; this._env = {}; this._hist = new Map(); this._shownVal = new Map(); this._battery = null; this._hud = null; this._hudOn = false; this._ids = []
  }
  init () {
    if (this._inited) return; this._inited = true
    const on = (n, fn) => { const h = (e) => fn(e.detail ?? {}, e); window.addEventListener(n, h); this._bound.push([n, h]) }
    on('omni:metric-node-create', (d, e) => { const out = this.create(d); if (e.detail && typeof e.detail === 'object') e.detail.out = out })
    on('omni:node-created', (d) => this._fixNode(d.node)); on('omni:extra-mesh-released', (d) => { if (d.kind === KIND_METRIC) this._shownVal.delete(d.id) })
    try { navigator.getBattery?.().then(b => { this._battery = b }).catch(() => {}) } catch (_) { /* no battery api */ }
    this._syncAll(); SERVICES.monitor = this
  }
  destroy () { this._persist.forEach(t => clearTimeout(t)); this._persist.clear(); for (const [n, h] of this._bound) window.removeEventListener(n, h); this._bound = []; this._removeHud(); if (SERVICES.monitor === this) SERVICES.monitor = null; this._inited = false }
  onResize () {}

  // ── sampler ──
  /** the numbers the device can give right now (null = cannot) */
  _readEnv (dt) {
    const info = this.ctx?.renderer?.info; const mem = typeof performance !== 'undefined' ? performance.memory : null; const nav = typeof navigator !== 'undefined' ? navigator : {}
    const frameMs = this._frames ? (this._acc / this._frames) * 1000 : null
    let nodes = null; try { nodes = this.omniNode?.getAllNodes?.().length ?? null } catch (_) { nodes = null }
    return { fps: frameMs ? Math.round(1000 / frameMs) : null, frameMs, heapMB: mem?.usedJSHeapSize ? mem.usedJSHeapSize / 1048576 : null, nodes: finite(nodes), drawCalls: finite(info?.render?.calls), triangles: finite(info?.render?.triangles), batteryPct: this._battery ? Math.round(this._battery.level * 100) : null, netDown: finite(nav.connection?.downlink), cores: finite(nav.hardwareConcurrency), deviceMemoryGB: finite(nav.deviceMemory) }
  }
  env () { return { ...this._env } }
  read (metricId) { const d = M.getMetric(metricId); return d ? (this._env[d.env] ?? null) : null }
  history (metricId) { return [...(this._hist.get(metricId) ?? [])] }
  summary (metricId) { return M.summarize(this._hist.get(metricId)) }
  _sample () {
    this._env = this._readEnv(); this._frames = 0; this._acc = 0
    for (const d of M.METRICS) this._hist.set(d.id, M.pushSample(this._hist.get(d.id), this._env[d.env]))
    this._ids = this.list(); for (const id of this._ids) this._look(id)
    this._drawHud()
  }
  update (delta = 0.016) {
    if (delta > 0 && delta < 1) { this._frames++; this._acc += delta }
    this._since += delta; if (this._since >= SAMPLE_S) { this._since = 0; this._sample() }
    for (const id of this._ids) this._mesh(id)?.userData?.metricView?.tick(delta)
  }

  // ── nodes ──
  _data (id) { return this.omniNode?.getNodeData?.(id) ?? null }
  _mesh (id) { return this.omniNode?.getMeshById?.(id) ?? null }
  isNode (id) { return this._data(id)?.nodeKind === KIND_METRIC }
  list () { try { return (this.omniNode?.getAllNodes?.() ?? []).filter(d => d?.nodeKind === KIND_METRIC).map(d => d.id) } catch (_) { return [] } }
  get (id) { const d = this._data(id); if (!d || d.nodeKind !== KIND_METRIC) return null; const s = M.sanitizeMetric(d.metric); d.metric = s; return s }
  /** the smoothed value the node is showing (null = not available) */
  value (id) { return this._shownVal.has(id) ? this._shownVal.get(id) : null }
  _look (id) {
    const m = this.get(id); if (!m) return; const raw = this.read(m.metric); const v = M.smoothStep(this._shownVal.get(id), raw, m.smooth); this._shownVal.set(id, v)
    this._mesh(id)?.userData?.metricView?.set(M.bodyFor(v, m), m.shape)
  }
  _persistSoon (id) { clearTimeout(this._persist.get(id)); this._persist.set(id, setTimeout(() => this.flush(id), PERSIST_MS)) }
  flush (id) { clearTimeout(this._persist.get(id)); this._persist.delete(id); const d = this._data(id); if (!d) return false; send('omni:force-save', {}); send('omni:node-updated', { id, data: d }); return true }
  _fixNode (d) { if (!d || d.nodeKind !== KIND_METRIC) return; d.metric = M.sanitizeMetric(d.metric); if (!this._ids.includes(d.id)) this._ids.push(d.id); this._look(d.id) }
  _syncAll () { try { for (const d of this.omniNode?.getAllNodes?.() ?? []) this._fixNode(d) } catch (_) { /* none yet */ } }
  set (id, patch = {}) {
    const d = this._data(id); if (!d || d.nodeKind !== KIND_METRIC) return { ok: false, error: 'That is not a Metric node.' }
    const p = patch && typeof patch === 'object' ? patch : {}; if ('metric' in p && !M.getMetric(p.metric)) return { ok: false, error: 'Unknown metric. Try: ' + M.METRICS.map(x => x.id).join(', ') }
    if ('metric' in p && p.metric !== d.metric?.metric) this._shownVal.delete(id)
    d.metric = M.sanitizeMetric({ ...d.metric, ...p }); this._look(id); send('omni:metric-changed', { nodeId: id }); this._persistSoon(id); return { ok: true, metric: d.metric }
  }
  _positionFor (o) {
    const p = o.position; if (Array.isArray(p) && p.length >= 3 && p.slice(0, 3).every(Number.isFinite)) return [p[0], p[1], p[2]]
    const cam = this.ctx?.camera; if (!cam) return [0, 0, 0]; const dir = new THREE.Vector3(); cam.getWorldDirection(dir); const q = cam.position.clone().addScaledVector(dir, PIN_DISTANCE); return [q.x, q.y, q.z]
  }
  create (opts = {}) {
    try {
      const o = opts && typeof opts === 'object' ? opts : {}; const metric = M.sanitizeMetric({ metric: o.metric, label: o.label, shape: o.shape, size: o.size, min: o.min, max: o.max, smooth: o.smooth })
      if (o.metric !== undefined && !M.getMetric(o.metric)) return { ok: false, error: 'Unknown metric. Try: ' + M.METRICS.map(x => x.id).join(', ') }
      const nodeId = typeof o.id === 'string' && /^[\w-]{1,64}$/.test(o.id) ? o.id : newId()
      if (this._data(nodeId)) return { ok: false, error: 'There is already a node called ' + nodeId }
      send('omni:node-create-request', { nodeKind: KIND_METRIC, metric, id: nodeId, label: String(metric.label || M.getMetric(metric.metric).label).slice(0, 40), geometry: GEO_METRIC, primitive: 'objective', color: '#59a8ff', position: this._positionFor(o), rotation: [0, 0, 0], scale: [1, 1, 1], noParent: true, noSelect: o.select !== true })
      if (this.omniNode && !this._data(nodeId)) return { ok: false, error: 'The node could not be created.' }
      return { ok: true, nodeId }
    } catch (err) { return { ok: false, error: String(err?.message ?? err) } }
  }

  // ── HUD ──
  isHud () { return this._hudOn }
  hud (mode = 'toggle') {
    const on = mode === 'on' ? true : mode === 'off' ? false : !this._hudOn; this._hudOn = on
    if (on) { this._ensureHud(); this._drawHud() } else this._removeHud()
    send('omni:monitor-hud', { on }); return { ok: true, on }
  }
  _ensureHud () {
    if (this._hud || typeof document === 'undefined') return
    const el = document.createElement('div'); el.id = 'omni-monitor-hud'; el.setAttribute('role', 'status'); el.setAttribute('aria-label', 'Device readings')
    el.style.cssText = 'position:fixed;left:8px;top:calc(env(safe-area-inset-top,0px) + 96px);z-index:900;pointer-events:none;font:11px/1.35 system-ui,sans-serif;color:#fff;background:rgba(10,12,20,.72);border:1px solid rgba(255,255,255,.18);border-radius:6px;padding:5px 8px;max-width:46vw'
    document.body.appendChild(el); this._hud = el
  }
  _removeHud () { this._hud?.remove?.(); this._hud = null }
  _hudMetrics () { const ids = this.list().map(id => this.get(id)?.metric).filter(Boolean); return ids.length ? [...new Set(ids)] : HUD_DEFAULT }
  _drawHud () {
    if (!this._hud) return; const rows = []
    for (const id of this._hudMetrics()) { const v = this.read(id); rows.push({ id, text: (M.getMetric(id).label) + ': ' + M.formatValue(v, id), level: M.levelOf(v, id) }) }
    this._hud.replaceChildren(...rows.map(r => { const d = document.createElement('div'); const dot = document.createElement('span'); dot.textContent = '● '; dot.style.color = '#' + M.LEVEL_COLORS[r.level].toString(16).padStart(6, '0'); d.append(dot, document.createTextNode(r.text)); return d }))
  }
}
