/**
 * OmniPerformanceModel (V298): Expression Mode data. A PERFORMANCE is a keymap (which key triggers which effect on which nodes); a TAKE is what was played, kept as
 * timestamped key events plus a seed (never pixels), so a replay drives the live scene again and the viewer's camera stays free.
 * PURE: no THREE, no DOM, no timers, no randomness. Effects are OmniFX calls (utils/OmniFXModel.js), so their limits, calm rules and seeds all apply.
 * Everything is driven by the take clock (ms from the start) and the seed, which is what makes a replay match the performance.
 *   performance = { v, id, name, seed, layers:[{ key, when:'down'|'up', call, velocity }] }
 *   take        = { v, id, name, seed, duration, performance, events:[{ t, key, edge, vel }] }
 */
import { sanitizeCall, seedFor, LIMITS as FXL } from './OmniFXModel.js'
export const PERF_VERSION = 1
export const EDGES = Object.freeze(['down', 'up'])
export const SPEEDS = Object.freeze([0.25, 0.5, 1, 2, 4])
export const LIMITS = Object.freeze({ layers: 40, perKey: 4, events: 5000, duration: 600000, perSecond: 30, name: 40, id: 64, seed: 2147483647, grid: [10, 1000], speed: [0.25, 4] })
const BAD = new Set(['__proto__', 'constructor', 'prototype'])
const num = (v, d) => { const n = Number(v); return Number.isFinite(n) ? n : d }
const clamp = (v, lo, hi, d) => Math.min(hi, Math.max(lo, num(v, d)))
const text = (v, max) => String(v ?? '').replace(/[\u0000-\u001f\u007f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max)
const okId = (v) => typeof v === 'string' && /^[\w-]{1,64}$/.test(v) && !BAD.has(v)
/** a KeyboardEvent.code such as KeyA, Digit1, Space, ArrowUp */
export const okKey = (v) => typeof v === 'string' && /^[A-Za-z][A-Za-z0-9]{1,15}$/.test(v) && !BAD.has(v)

export function sanitizeLayer (raw) {
  const o = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {}; if (!okKey(o.key)) return null
  const call = sanitizeCall(o.call ?? o); if (!call) return null
  return { key: o.key, when: EDGES.includes(o.when) ? o.when : 'down', call, velocity: o.velocity !== false }
}
export function sanitizePerformance (raw) {
  const o = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {}; const layers = []; const count = new Map()
  for (const l of (Array.isArray(o.layers) ? o.layers : [])) { const s = sanitizeLayer(l); if (!s) continue; const k = s.key + '|' + s.when; if ((count.get(k) ?? 0) >= LIMITS.perKey) continue; count.set(k, (count.get(k) ?? 0) + 1); layers.push(s); if (layers.length >= LIMITS.layers) break }
  return { v: PERF_VERSION, id: okId(o.id) ? o.id : '', name: text(o.name, LIMITS.name), seed: Math.round(clamp(o.seed, 0, LIMITS.seed, 0)), layers }
}
const L = (key, fx, extra = {}) => ({ key, call: { fx, params: extra.params ?? {}, target: { type: 'inView' } } })
/** a first keymap to play with: the home row moves nodes, Q and W warp them out and in */
export const DEFAULT_PERFORMANCE = Object.freeze(sanitizePerformance({ name: 'Home row', layers: [L('KeyA', 'pulse'), L('KeyS', 'bounce'), L('KeyD', 'squash'), L('KeyF', 'wobble'), L('KeyG', 'sway'), L('KeyH', 'breathe'), L('KeyJ', 'kick'), L('KeyK', 'flash'), L('KeyL', 'shake'), L('KeyQ', 'warpOut', { params: { tiles: 40 } }), L('KeyW', 'warpIn', { params: { tiles: 40 } })] }))
export const defaultPerformance = () => sanitizePerformance(DEFAULT_PERFORMANCE)

export function sanitizeEvent (raw, maxT = LIMITS.duration) {
  const o = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {}; if (!okKey(o.key)) return null
  return { t: Math.round(clamp(o.t, 0, maxT, 0)), key: o.key, edge: EDGES.includes(o.edge) ? o.edge : 'down', vel: Math.round(clamp(o.vel, 0, 1, 1) * 100) / 100 }
}
/** sort by time (stable for equal times), drop exact duplicates, keep at most perSecond events in any one second, cap the total */
export function compact (events, opts = {}) {
  const perSecond = Math.round(clamp(opts.perSecond, 1, 1000, LIMITS.perSecond)); const list = (Array.isArray(events) ? events : []).map(e => sanitizeEvent(e)).filter(Boolean).map((e, i) => ({ e, i }))
  list.sort((a, b) => a.e.t - b.e.t || a.i - b.i); const out = []; const seen = new Set(); const win = []
  for (const { e } of list) {
    const k = e.t + '|' + e.key + '|' + e.edge; if (seen.has(k)) continue
    while (win.length && win[0] <= e.t - 1000) win.shift(); if (win.length >= perSecond) continue
    seen.add(k); win.push(e.t); out.push(e); if (out.length >= LIMITS.events) break
  }
  return out
}
/** snap times to a grid in ms (10..1000); keeps order, then compacts */
export function quantize (events, gridMs) { const g = Math.round(clamp(gridMs, LIMITS.grid[0], LIMITS.grid[1], 50)); return compact((Array.isArray(events) ? events : []).map(e => { const s = sanitizeEvent(e); return s ? { ...s, t: Math.round(s.t / g) * g } : null }).filter(Boolean)) }
export function sanitizeTake (raw) {
  const o = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {}; const events = compact(o.events)
  const last = events.length ? events[events.length - 1].t : 0
  return { v: PERF_VERSION, id: okId(o.id) ? o.id : '', name: text(o.name, LIMITS.name), seed: Math.round(clamp(o.seed, 0, LIMITS.seed, 0)), duration: Math.round(clamp(Math.max(num(o.duration, 0), last), 0, LIMITS.duration, 0)), performance: sanitizePerformance(o.performance), events }
}
/** events with t0 < t <= t1 (a window that starts below zero also takes t = 0). The take must already be sanitized. */
export function eventsBetween (take, t0, t1) {
  const ev = Array.isArray(take?.events) ? take.events : []; const a = num(t0, 0), b = num(t1, 0); if (!(b >= a)) return []
  let lo = 0, hi = ev.length; while (lo < hi) { const m = (lo + hi) >> 1; if (ev[m].t <= a && !(a < 0 && ev[m].t === 0)) lo = m + 1; else hi = m }
  const out = []; for (let i = lo; i < ev.length && ev[i].t <= b; i++) out.push({ ...ev[i], index: i }); return out
}
export const layersFor = (perf, key, edge) => (Array.isArray(perf?.layers) ? perf.layers : []).filter(l => l.key === key && l.when === edge)
/** the effect calls one event sets off. index = the event's place in the take, so the same event always gets the same seed. Velocity scales "amount" when the layer asks. */
export function fireCalls (perf, ev, seed, index) {
  const e = sanitizeEvent(ev); if (!e) return []; const out = []; let n = 0
  for (const l of layersFor(sanitizePerformance(perf), e.key, e.edge)) {
    const c = { ...l.call, params: { ...l.call.params }, seed: seedFor(seed, index * 8 + n) }; n++
    if (l.velocity && 'amount' in c.params) c.params.amount = Math.round(c.params.amount * (0.25 + 0.75 * e.vel) * 1000) / 1000
    const s = sanitizeCall(c); if (s) out.push(s)
  }
  return out.slice(0, 8)
}
/** add one event to a take being recorded. Returns { events, accepted }; the list is never changed in place. */
export function appendEvent (events, raw, perSecond = LIMITS.perSecond) {
  const list = Array.isArray(events) ? events : []; const e = sanitizeEvent(raw); if (!e) return { events: list, accepted: false }
  if (list.length >= LIMITS.events) return { events: list, accepted: false }
  for (let i = list.length - 1; i >= 0 && list[i].t >= e.t; i--) if (list[i].t === e.t && list[i].key === e.key && list[i].edge === e.edge) return { events: list, accepted: false }
  let n = 0; for (let i = list.length - 1; i >= 0 && list[i].t > e.t - 1000; i--) n++; if (n >= perSecond) return { events: list, accepted: false }
  return { events: [...list, e], accepted: true }
}
/** one step of a playback clock. Returns { t, ended } (t in ms). Speed is clamped; a loop wraps, otherwise it stops at the duration. */
export function stepClock (t, deltaS, speed, duration, loop = false) {
  const sp = clamp(speed, LIMITS.speed[0], LIMITS.speed[1], 1); const d = Math.max(0, num(duration, 0)); let n = Math.max(0, num(t, 0)) + Math.max(0, Math.min(1, num(deltaS, 0))) * 1000 * sp
  if (n >= d) { if (loop && d > 0) return { t: n % d, ended: false, wrapped: true }; return { t: d, ended: true } }
  return { t: n, ended: false }
}
export const formatTime = (ms) => { const s = Math.max(0, Math.round(num(ms, 0) / 1000)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0') }
export const summarizeTake = (raw) => { const t = sanitizeTake(raw); return { events: t.events.length, seconds: Math.round(t.duration / 100) / 10, keys: [...new Set(t.events.map(e => e.key))].length, layers: t.performance.layers.length } }
export const describeTake = (raw) => { const t = sanitizeTake(raw); const s = summarizeTake(t); return (t.name || t.id || 'Take') + ': ' + s.events + ' event' + (s.events === 1 ? '' : 's') + ', ' + formatTime(t.duration) + ', ' + s.layers + ' key layer' + (s.layers === 1 ? '' : 's') }
export const FX_TARGET_LIMIT = FXL.targets
