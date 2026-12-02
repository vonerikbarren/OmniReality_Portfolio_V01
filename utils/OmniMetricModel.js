/**
 * OmniMetricModel (V297): a metric is one live number about the device the page runs on (the first slice of OmniMonitor), and a MetricNode shows it as a cube or a bar.
 * PURE: no THREE, no DOM, no timers. The sampler (systems/OmniMonitor.js) gathers an env snapshot and the model turns numbers into a body, a colour and a reading.
 * A reading the device cannot give is null and shown as "not available", never a made-up number.
 *   data.metric = { metric, label, shape, size, min, max, smooth }
 */
export const METRIC_VERSION = 1
export const SHAPES = Object.freeze(['cube', 'bar'])
export const LEVELS = Object.freeze(['ok', 'warn', 'bad', 'info', 'none'])
export const LEVEL_COLORS = Object.freeze({ ok: 0x5adf8a, warn: 0xffb15a, bad: 0xff5a5a, info: 0x59a8ff, none: 0x7a7f8a })
export const LIMITS = Object.freeze({ history: 120, label: 40, size: [0.3, 10], smooth: [0, 0.95] })
const BAD = new Set(['__proto__', 'constructor', 'prototype'])
/** good: 'high' (more is better), 'low' (less is better) or 'info' (no judgement). warn/bad are the thresholds; the env key is where the sampler puts it. */
const D = (id, label, unit, env, min, max, good, warn, bad, digits = 0) => Object.freeze({ id, label, unit, env, min, max, good, warn, bad, digits })
export const METRICS = Object.freeze([
  D('fps', 'Frames per second', 'fps', 'fps', 0, 120, 'high', 30, 15),
  D('frameMs', 'Frame time', 'ms', 'frameMs', 0, 50, 'low', 25, 40, 1),
  D('heapMB', 'JS memory used', 'MB', 'heapMB', 0, 1024, 'low', 400, 800),
  D('nodes', 'Nodes in the reality', 'nodes', 'nodes', 0, 500, 'low', 300, 600),
  D('drawCalls', 'Draw calls', 'calls', 'drawCalls', 0, 1000, 'low', 400, 800),
  D('triangles', 'Triangles drawn', 'tris', 'triangles', 0, 2000000, 'low', 1000000, 2000000),
  D('battery', 'Battery', '%', 'batteryPct', 0, 100, 'high', 30, 15),
  D('netDown', 'Network speed', 'Mbps', 'netDown', 0, 100, 'high', 2, 0.5, 1),
  D('cores', 'CPU cores', 'cores', 'cores', 0, 16, 'info', 0, 0),
  D('deviceMemory', 'Device memory', 'GB', 'deviceMemoryGB', 0, 8, 'info', 0, 0)
])
const BY_ID = new Map(METRICS.map(d => [d.id, d]))
export const listMetrics = () => METRICS.map(d => ({ id: d.id, label: d.label, unit: d.unit, good: d.good }))
export const getMetric = (id) => (typeof id === 'string' && !BAD.has(id) ? BY_ID.get(id) ?? null : null)

const num = (v, d) => { const n = Number(v); return Number.isFinite(n) ? n : d }
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v))
const text = (v, max) => String(v ?? '').replace(/[\u0000-\u001f\u007f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max)

export function sanitizeMetric (raw) {
  const o = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {}; const def = getMetric(o.metric) ?? BY_ID.get('fps')
  let min = num(o.min, def.min), max = num(o.max, def.max); if (!(max > min)) { min = def.min; max = def.max }
  return { metric: def.id, label: text(o.label, LIMITS.label), shape: SHAPES.includes(o.shape) ? o.shape : 'cube', size: clamp(num(o.size, 2), LIMITS.size[0], LIMITS.size[1]), min, max, smooth: clamp(num(o.smooth, 0.3), LIMITS.smooth[0], LIMITS.smooth[1]) }
}
/** value -> 0..1 on the node's own range; null stays null */
export function normalize (value, raw) { const m = sanitizeMetric(raw); if (value === null || value === undefined || !Number.isFinite(Number(value))) return null; return clamp((Number(value) - m.min) / (m.max - m.min), 0, 1) }
/** ok | warn | bad | info | none (none = no reading) */
export function levelOf (value, metricId) {
  const d = getMetric(metricId); const v = value === null || value === undefined || value === '' ? NaN : Number(value); if (!d || !Number.isFinite(v)) return 'none'
  if (d.good === 'info') return 'info'
  if (d.good === 'high') return v < d.bad ? 'bad' : v < d.warn ? 'warn' : 'ok'
  return v > d.bad ? 'bad' : v > d.warn ? 'warn' : 'ok'
}
/** one step of smoothing, 0 = follow at once, 0.95 = very slow. A missing reading clears it. */
export const smoothStep = (prev, v, k) => { if (v === null || v === undefined || !Number.isFinite(Number(v))) return null; const n = Number(v); if (prev === null || prev === undefined || !Number.isFinite(prev)) return n; const a = clamp(num(k, 0.3), 0, 0.95); return prev * a + n * (1 - a) }
/** a new history with one more sample (the old one is untouched), capped */
export function pushSample (history, v, cap = LIMITS.history) { const c = Math.round(clamp(num(cap, LIMITS.history), 1, LIMITS.history)); const h = (Array.isArray(history) ? history : []).filter(Number.isFinite); if (v !== null && v !== undefined && Number.isFinite(Number(v))) h.push(Number(v)); return h.slice(-c) }
export function summarize (history) { const h = (Array.isArray(history) ? history : []).filter(Number.isFinite); if (!h.length) return { n: 0, min: null, max: null, avg: null, last: null }; let s = 0, lo = Infinity, hi = -Infinity; for (const x of h) { s += x; if (x < lo) lo = x; if (x > hi) hi = x } return { n: h.length, min: lo, max: hi, avg: s / h.length, last: h[h.length - 1] } }
export function formatValue (value, metricId) { const d = getMetric(metricId); if (!d || value === null || value === undefined || !Number.isFinite(Number(value))) return 'not available'; const v = Number(value); const s = d.id === 'triangles' && v >= 1e6 ? (v / 1e6).toFixed(2) + 'M' : d.id === 'triangles' && v >= 1000 ? (v / 1000).toFixed(0) + 'k' : v.toFixed(d.digits); return s + ' ' + d.unit }
/** what the body should look like: { n, level, color, scale:[x,y,z], height } (bar: height grows from the base; cube: it grows evenly) */
export function bodyFor (value, raw) {
  const m = sanitizeMetric(raw); const n = normalize(value, m); const level = levelOf(value, m.metric); const g = n === null ? 0.15 : 0.15 + 0.85 * n
  return { n, level, color: LEVEL_COLORS[level], scale: m.shape === 'bar' ? [m.size * 0.5, m.size * g, m.size * 0.5] : [m.size * g, m.size * g, m.size * g] }
}
/** what the sampler must give for these nodes: the env keys the loaded metrics need (so unneeded probes can stay off) */
export const envKeysFor = (list) => [...new Set((Array.isArray(list) ? list : []).map(x => getMetric(x?.metric ?? x)?.env).filter(Boolean))]
export const describeMetric = (raw, value) => { const m = sanitizeMetric(raw); return (m.label || getMetric(m.metric).label) + ': ' + formatValue(value, m.metric) + ' (' + levelOf(value, m.metric) + ')' }
