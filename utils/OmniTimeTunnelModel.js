/**
 * OmniTimeTunnelModel (V301): the pure side of a TimeTunnelNode. A time tunnel is a node that holds ONE sim clock (utils/OmniSimClockModel.js: a day played faster or slower, with speed
 * points) drawn as a tunnel along its length, plus the maths of the shared timeline panel (ruler ticks, zoom, pan, pixel <-> phase, snapping). Skies (SkyboxNodes) can be attached
 * to it and then show the tunnel's time instead of their own. The speed points are the clock's rate keys; they are drawn as spheres in the tunnel.
 * PURE: no THREE, no DOM, no timers, no wall clock (callers pass `now`).
 *   data.tunnel = { v, name, clock, length, radius, hold, nodes }
 * V312: the points of a tunnel are NODES with a type. A speed node is a rate key of the clock (as before); the other types live in tunnel.nodes = [{ id, type, hour, label, link }]:
 *   marker (a named point, no effect), link (a scene node tied to this spot), stop (pauses the tunnel when the playhead reaches it).
 */
import { sanitizeClock, defaultClock, stateAt, addRateKey, addedKeyId, removeRateKey } from './OmniSimClockModel.js'
export const TUNNEL_VERSION = 1
export const NODE_TYPES = Object.freeze([
  { id: 'speed', label: 'Speed', summary: 'changes how fast the clock runs from this point on (a rate key)' },
  { id: 'marker', label: 'Marker', summary: 'a named point on the timeline; it does not change the clock' },
  { id: 'link', label: 'Link', summary: 'ties any scene node to this spot: that node sits here in the tunnel and follows it' },
  { id: 'stop', label: 'Stop', summary: 'pauses the tunnel when the playhead reaches it' }
])
export const NODE_LIMITS = Object.freeze({ nodes: 48, label: 24 })
export const TUNNEL_LIMITS = Object.freeze({ length: [5, 2000], lengthDefault: 60, radius: [0.5, 200], radiusDefault: 4, name: 24, zoomMin: 1 / 48, minSpanHours: 0.25 })
const num = (v, d) => { const n = Number(v); return Number.isFinite(n) ? n : d }
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v))
const r3 = (v) => Math.round(v * 1000) / 1000
const text = (v, max) => String(v ?? '').replace(/[\u0000-\u001f\u007f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max)

export function sanitizeTunnel (raw) {
  const o = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {}
  const hold = o.hold === null || o.hold === undefined || o.hold === '' ? null : (Number.isFinite(Number(o.hold)) ? r3(clamp(Number(o.hold), 0, 24)) : null)
  const clock = sanitizeClock(o.clock ?? { ...defaultClock(), name: 'Day' })
  return { v: TUNNEL_VERSION, name: text(o.name, TUNNEL_LIMITS.name) || 'Time tunnel', clock, length: r3(clamp(num(o.length, TUNNEL_LIMITS.lengthDefault), TUNNEL_LIMITS.length[0], TUNNEL_LIMITS.length[1])), radius: r3(clamp(num(o.radius, TUNNEL_LIMITS.radiusDefault), TUNNEL_LIMITS.radius[0], TUNNEL_LIMITS.radius[1])), hold, nodes: sanitizeNodes(o.nodes, clock.spanHours) }
}
const OTHER_TYPES = ['marker', 'link', 'stop']
const okId = (v) => typeof v === 'string' && /^[\w-]{1,64}$/.test(v) && v !== '__proto__' && v !== 'constructor' && v !== 'prototype'
/** the non-speed nodes, clean: [{ id, type, hour, label, link }] sorted by hour; bad ones dropped, ids kept unique */
export function sanitizeNodes (raw, spanHours = 24) {
  const span = Math.max(0.25, num(spanHours, 24)); const seen = new Set(); const out = []
  for (const n of Array.isArray(raw) ? raw : []) {
    if (!n || typeof n !== 'object' || out.length >= NODE_LIMITS.nodes) continue
    if (!OTHER_TYPES.includes(n.type) || !okId(n.id) || seen.has(n.id)) continue; seen.add(n.id)
    out.push({ id: n.id, type: n.type, hour: r3(clamp(num(n.hour, 0), 0, span)), label: text(n.label, NODE_LIMITS.label), link: n.type === 'link' && okId(n.link) ? n.link : '' })
  }
  return out.sort((a, b) => a.hour - b.hour || (a.id < b.id ? -1 : 1))
}
/** every node of a tunnel, speed and others, by hour: [{ id, type, hour, rate, label, link }] */
export function nodesOf (tunnelRaw) {
  const t = sanitizeTunnel(tunnelRaw); const span = t.clock.spanHours
  const speed = t.clock.keys.map(k => ({ id: k.id, type: 'speed', hour: r3(k.phase * span), rate: k.rate, label: '', link: '' }))
  return [...speed, ...t.nodes.map(n => ({ ...n, rate: 1 }))].sort((a, b) => a.hour - b.hour || (a.id < b.id ? -1 : 1))
}
export const nodeById = (tunnelRaw, id) => nodesOf(tunnelRaw).find(n => n.id === id) ?? null
export const describeNode = (n) => { const x = n && typeof n === 'object' ? n : {}; const at = tickLabel(num(x.hour, 0)); return x.type === 'speed' ? 'Speed ' + num(x.rate, 1) + 'x at ' + at : x.type === 'link' ? 'Link ' + (x.link ? 'to ' + x.link : '(no node yet)') + ' at ' + at : (x.type === 'stop' ? 'Stop' : 'Marker') + (x.label ? ' "' + x.label + '"' : '') + ' at ' + at }
const nextNodeId = (nodes) => { let m = 0; for (const n of nodes) { const k = /^tn(\d+)$/.exec(n.id); if (k) m = Math.max(m, Number(k[1])) } return 'tn' + (m + 1) }
/** add a non-speed node: { type, hour, label, link } -> { ok, tunnel, nodeId } */
export function addNode (tunnelRaw, spec) {
  const t = sanitizeTunnel(tunnelRaw); const sp = spec && typeof spec === 'object' ? spec : {}
  if (!OTHER_TYPES.includes(sp.type)) return { ok: false, error: 'Use addRateKey for a speed node; other types: ' + OTHER_TYPES.join(', ') }
  if (t.nodes.length >= NODE_LIMITS.nodes) return { ok: false, error: 'A tunnel holds at most ' + NODE_LIMITS.nodes + ' markers, links and stops.' }
  const id = nextNodeId(t.nodes); return { ok: true, nodeId: id, tunnel: sanitizeTunnel({ ...t, nodes: [...t.nodes, { id, type: sp.type, hour: sp.hour, label: sp.label, link: sp.link }] }) }
}
/** change a non-speed node: { hour, label, link } */
export function setNode (tunnelRaw, id, patch) {
  const t = sanitizeTunnel(tunnelRaw); const i = t.nodes.findIndex(n => n.id === id); if (i < 0) return { ok: false, error: 'No marker, link or stop ' + id }
  const p = patch && typeof patch === 'object' ? patch : {}; if (p.link !== undefined && p.link !== '' && !okId(p.link)) return { ok: false, error: 'link is the id of a node in the scene' }
  const nodes = t.nodes.map((n, j) => (j === i ? { ...n, ...(p.hour !== undefined ? { hour: p.hour } : {}), ...(p.label !== undefined ? { label: p.label } : {}), ...(p.link !== undefined && n.type === 'link' ? { link: p.link } : {}) } : n))
  return { ok: true, tunnel: sanitizeTunnel({ ...t, nodes }) }
}
export function removeNode (tunnelRaw, id) { const t = sanitizeTunnel(tunnelRaw); if (!t.nodes.some(n => n.id === id)) return { ok: false, error: 'No marker, link or stop ' + id }; return { ok: true, tunnel: sanitizeTunnel({ ...t, nodes: t.nodes.filter(n => n.id !== id) }) } }
/** change what kind of node a point is. speed <-> others moves it between the clock's rate keys and tunnel.nodes. Returns { ok, tunnel, nodeId } (a speed node gets a new id) */
export function retypeNode (tunnelRaw, id, type, opts = {}) {
  const t = sanitizeTunnel(tunnelRaw); const cur = nodeById(t, id); if (!cur) return { ok: false, error: 'No node ' + id }
  if (!NODE_TYPES.some(x => x.id === type)) return { ok: false, error: 'Node types: ' + NODE_TYPES.map(x => x.id).join(', ') }
  if (cur.type === type) return { ok: true, tunnel: t, nodeId: id }
  const span = t.clock.spanHours
  if (cur.type === 'speed') {   // out of the clock, into the list
    if (t.nodes.length >= NODE_LIMITS.nodes) return { ok: false, error: 'A tunnel holds at most ' + NODE_LIMITS.nodes + ' markers, links and stops.' }
    const clock = removeRateKey(t.clock, id); const nid = nextNodeId(t.nodes)
    return { ok: true, nodeId: nid, tunnel: sanitizeTunnel({ ...t, clock, nodes: [...t.nodes, { id: nid, type, hour: cur.hour, label: opts.label ?? '', link: opts.link ?? '' }] }) }
  }
  if (type === 'speed') {   // out of the list, into the clock
    const clock = addRateKey(t.clock, { phase: cur.hour / span, rate: num(opts.rate, 1) }); const kid = addedKeyId(t.clock, clock)
    if (!kid) return { ok: false, error: 'There is already a speed node at that hour (or the clock holds its limit); move this one first.' }
    return { ok: true, nodeId: kid, tunnel: sanitizeTunnel({ ...t, clock, nodes: t.nodes.filter(n => n.id !== id) }) }
  }
  return { ok: true, nodeId: id, tunnel: sanitizeTunnel({ ...t, nodes: t.nodes.map(n => (n.id === id ? { ...n, type, link: type === 'link' ? (opts.link ?? n.link) : '' } : n)) }) }
}
/** all nodes as they are drawn: [{ id, type, phase, hour, rate, x, kind }]; kind = slow | fast | normal for speed, else the type */
export function nodeMarkers (tunnelRaw) {
  const t = sanitizeTunnel(tunnelRaw); const span = t.clock.spanHours
  return nodesOf(t).map(n => ({ id: n.id, type: n.type, phase: r3(n.hour / span), hour: n.hour, rate: n.rate, x: xAt(t, n.hour / span), kind: n.type === 'speed' ? (n.rate < 1 ? 'slow' : n.rate > 1 ? 'fast' : 'normal') : n.type }))
}
/** which node (any type) is under a pixel, nearest first, or null */
export function hitNode (tunnelRaw, view, px, width, tol = 8) {
  const t = sanitizeTunnel(tunnelRaw); let best = null, bd = Infinity
  for (const n of nodesOf(t)) { const d = Math.abs(pixelAtHour(view, n.hour, width) - num(px, 0)); if (d <= tol && d < bd) { best = n.id; bd = d } }
  return best
}
/** did the playhead pass `hour` between two phases (0..1, wrapping)? */
export function crossed (prevPhase, nowPhase, hour, spanHours) {
  const span = Math.max(0.25, num(spanHours, 24)); const h = clamp(num(hour, 0), 0, span) / span; const a = num(prevPhase, 0), b = num(nowPhase, 0)
  if (a === b) return false; return b > a ? (h > a && h <= b) : (h > a || h <= b)
}

/** a play state kept by the runtime: { acc (seconds), since (the wall time it last started, or null when paused) }. now is passed in, so tests need no clock. */
export const newPlay = (playing = true, now = 0) => ({ acc: 0, since: playing ? num(now, 0) : null })
export const elapsedOf = (st, now) => { const s = st && typeof st === 'object' ? st : {}; return Math.max(0, num(s.acc, 0)) + (s.since === null || s.since === undefined ? 0 : Math.max(0, num(now, 0) - num(s.since, 0))) }
export const pausePlay = (st, now) => ({ acc: elapsedOf(st, now), since: null })
export const resumePlay = (st, now) => (st && st.since !== null && st.since !== undefined ? st : { acc: elapsedOf(st, now), since: num(now, 0) })
export const seekPlay = (st, seconds, now) => ({ acc: Math.max(0, num(seconds, 0)), since: st && st.since !== null && st.since !== undefined ? num(now, 0) : null })
/** the time the tunnel shows. elapsed = seconds of its clock (own play state or Primary Time). hold overrides. */
export function timeOf (tunnelRaw, elapsed) {
  const t = sanitizeTunnel(tunnelRaw); if (t.hold !== null) { const h = t.hold % 24; return { hour: h, dayFraction: r3(h / 24), phase: r3(t.hold / t.clock.spanHours), held: true, rate: 0, done: false, loops: 0 } }
  const s = stateAt(t.clock, elapsed); return { hour: s.hourOfDay, dayFraction: s.dayFraction, phase: s.phase, held: false, rate: s.rate, done: s.done, loops: s.loops }
}
/** the seconds of clock time at which the tunnel shows `hour` (hours into the cycle) in its first pass: used to seek */
export function elapsedForHour (tunnelRaw, hour) {
  const t = sanitizeTunnel(tunnelRaw); const c = t.clock; const phase = clamp(num(hour, 0) / c.spanHours, 0, 1); let lo = 0, hi = 1e6; const start = stateAt(c, 0).phase
  // find e with phase(e) = phase by bisection over the first cycle after the start phase (the model is monotonic inside a cycle)
  const target = phase >= start ? phase - start : phase + 1 - start; let a = 0, b = 1
  const cyc = stateAt(c, 1e9).cycleSeconds; if (!(cyc > 0)) return 0; const f = (e) => { const p = stateAt(c, e).phase; return p >= start ? p - start : p + 1 - start }
  lo = 0; hi = cyc; for (let i = 0; i < 48; i++) { const mid = (lo + hi) / 2; if (f(mid) < target) lo = mid; else hi = mid } void a; void b
  return r3((lo + hi) / 2)
}
/** where along the tunnel (-length/2 .. +length/2) a phase sits */
export const xAt = (tunnelRaw, phase) => { const t = sanitizeTunnel(tunnelRaw); return r3((clamp(num(phase, 0), 0, 1) - 0.5) * t.length) }
/** the speed points as they are drawn: [{ id, phase, hour, rate, x, kind }] kind = slow | fast | normal */
export function markers (tunnelRaw) { const t = sanitizeTunnel(tunnelRaw); return t.clock.keys.map(k => ({ id: k.id, phase: k.phase, hour: r3(k.phase * t.clock.spanHours), rate: k.rate, x: xAt(t, k.phase), kind: k.rate < 1 ? 'slow' : k.rate > 1 ? 'fast' : 'normal' })) }

// ── the timeline panel maths (a view is { start, end } in hours into the cycle) ──
export const fullView = (tunnelRaw) => ({ start: 0, end: sanitizeTunnel(tunnelRaw).clock.spanHours })
export function clampView (view, tunnelRaw) {
  const span = sanitizeTunnel(tunnelRaw).clock.spanHours; let s = num(view?.start, 0), e = num(view?.end, span); if (!(e > s)) { s = 0; e = span }
  const w = clamp(e - s, Math.min(TUNNEL_LIMITS.minSpanHours, span), span); s = clamp(s, 0, span - w); return { start: r3(s), end: r3(s + w) }
}
export function zoomView (view, tunnelRaw, factor, aroundHour) {
  const v = clampView(view, tunnelRaw); const f = clamp(num(factor, 1), 0.05, 20); const c = clamp(num(aroundHour, (v.start + v.end) / 2), v.start, v.end); const w = (v.end - v.start) * f
  const k = (c - v.start) / (v.end - v.start); return clampView({ start: c - w * k, end: c - w * k + w }, tunnelRaw)
}
export const panView = (view, tunnelRaw, hours) => { const v = clampView(view, tunnelRaw); return clampView({ start: v.start + num(hours, 0), end: v.end + num(hours, 0) }, tunnelRaw) }
export const hourAtPixel = (view, px, width) => { const v = view; const w = Math.max(1, num(width, 1)); return r3(num(v?.start, 0) + clamp(num(px, 0) / w, 0, 1) * (num(v?.end, 24) - num(v?.start, 0))) }
export const pixelAtHour = (view, hour, width) => { const v = view; const span = num(v?.end, 24) - num(v?.start, 0); return span > 0 ? r3(((num(hour, 0) - num(v?.start, 0)) / span) * Math.max(1, num(width, 1))) : 0 }
/** snap to a grid in hours (0 = no snapping) */
export const snapHour = (hour, grid) => { const g = num(grid, 0); const h = num(hour, 0); return g > 0 ? r3(Math.round(h / g) * g) : r3(h) }
const STEPS = Object.freeze([0.25, 0.5, 1, 2, 3, 6, 12, 24, 48, 168, 720])
/** ruler ticks for a view that is `width` px wide, at least `minPx` apart: [{ hour, label, major }] */
export function rulerTicks (view, width, minPx = 56) {
  const v = view; const span = num(v?.end, 24) - num(v?.start, 0); const w = Math.max(1, num(width, 1)); if (!(span > 0)) return []
  const want = (minPx / w) * span; const step = STEPS.find(s => s >= want) ?? STEPS[STEPS.length - 1]; const out = []; const first = Math.ceil(num(v.start, 0) / step - 1e-9) * step
  for (let h = first, i = 0; h <= num(v.end, 24) + 1e-9 && i < 400; h += step, i++) { const hh = r3(h); out.push({ hour: hh, label: hh % 24 === 0 && hh >= 24 ? 'day ' + (hh / 24 + 1) : tickLabel(hh), major: Math.abs(hh % (step >= 6 ? 24 : 6)) < 1e-9 }) }
  return out
}
export const tickLabel = (h) => { const m = Math.round(((num(h, 0) % 24) + 24) % 24 * 60); return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0') }
/** which speed point is under a pixel (within tolerance), nearest first, or null */
export function hitMarker (tunnelRaw, view, px, width, tol = 8) {
  const t = sanitizeTunnel(tunnelRaw); let best = null, bd = Infinity
  for (const k of t.clock.keys) { const d = Math.abs(pixelAtHour(view, k.phase * t.clock.spanHours, width) - num(px, 0)); if (d <= tol && d < bd) { best = k.id; bd = d } }
  return best
}
export function describeTunnel (raw, elapsed = 0) { const t = sanitizeTunnel(raw); const x = timeOf(t, elapsed); const n = t.clock.keys.length + t.nodes.length; return t.name + ': ' + tickLabel(x.hour) + (x.held ? ' (held)' : '') + ', ' + t.clock.spanHours + ' h cycle, ' + n + ' node' + (n === 1 ? '' : 's') + ', length ' + t.length }
