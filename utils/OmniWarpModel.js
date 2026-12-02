/**
 * utils/OmniWarpModel.js (V293) — the warp: how an in-scene object comes to the screen or leaves it. The object breaks into small tiles (and glowing particles) that drift apart and fade;
 * coming in is the same thing played backwards. Pure: no DOM, no three.js. Drawn by systems/OmniWarp.js. Deterministic: the same seed gives the same warp.
 *
 *   options = { tiles, size, spread, spin, swirl, stagger, dur, particles, glow, seed }
 *   direction 'out' = the object leaves (whole at p = 0, gone at p = 1); 'in' = it arrives (gone at p = 1, whole at p = 0), p = the amount it is broken up.
 *   tileState(plan, p, stagger) -> { t, scale, alpha, glow, spin } for one tile.
 * Only in-scene objects: web page panels (DOM) do not use this.
 */
const own = (o, k) => o && typeof o === 'object' && Object.prototype.hasOwnProperty.call(o, k) ? o[k] : undefined
const num = (v, [lo, hi], d) => { const n = typeof v === 'number' ? v : (typeof v === 'string' && v.trim() !== '' ? Number(v) : NaN); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d }
export const LIMITS = Object.freeze({ tiles: [8, 2000], size: [0.01, 0.3], spread: [0.1, 6], spin: [0, 4], swirl: [0, 2], stagger: [0, 0.9], dur: [0.2, 8], particles: [0, 1000] })
export const DEFAULTS = Object.freeze({ tiles: 240, size: 0.07, spread: 1.4, spin: 1, swirl: 0.6, stagger: 0.55, dur: 1.4, particles: 120, glow: 0x3fb6ff, seed: 7 })
export const DIRECTIONS = ['in', 'out']
/** while the object is still whole enough to show beside its tiles (p below this) */
export const SHOW_BELOW = 0.12
const hex = (v, d) => { if (typeof v === 'number' && Number.isFinite(v)) return Math.max(0, Math.min(0xffffff, v | 0)); if (typeof v === 'string' && /^#?[0-9a-fA-F]{6}$/.test(v.trim())) return parseInt(v.trim().replace('#', ''), 16); return d }

export function sanitizeWarp (raw) {
  const o = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {}; const L = LIMITS, D = DEFAULTS
  return {
    tiles: Math.round(num(own(o, 'tiles'), L.tiles, D.tiles)), size: num(own(o, 'size'), L.size, D.size), spread: num(own(o, 'spread'), L.spread, D.spread), spin: num(own(o, 'spin'), L.spin, D.spin),
    swirl: num(own(o, 'swirl'), L.swirl, D.swirl), stagger: num(own(o, 'stagger'), L.stagger, D.stagger), dur: num(own(o, 'dur'), L.dur, D.dur), particles: Math.round(num(own(o, 'particles'), L.particles, D.particles)),
    glow: hex(own(o, 'glow'), D.glow), seed: Math.round(num(own(o, 'seed'), [0, 2147483647], D.seed))
  }
}
export const sanitizeDirection = (d) => (d === 'in' ? 'in' : 'out')
function rng (seed) { let a = (seed >>> 0) || 1; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296 } }
function unit (r) { const z = r() * 2 - 1, a = r() * Math.PI * 2, s = Math.sqrt(Math.max(0, 1 - z * z)); return [s * Math.cos(a), z, s * Math.sin(a)] }
/** one entry per tile: { delay 0..1, dir (unit), dist 0.5..1.5, spin [x,y,z] turns, size 0.6..1.4 } */
export function tilePlan (opts) {
  const o = sanitizeWarp(opts); const r = rng(o.seed); const out = []
  for (let i = 0; i < o.tiles; i++) out.push({ delay: r(), dir: unit(r), dist: 0.5 + r(), spin: [(r() * 2 - 1) * o.spin, (r() * 2 - 1) * o.spin, (r() * 2 - 1) * o.spin], size: 0.6 + r() * 0.8 })
  return out
}
/** one entry per glowing particle: { delay, dir, speed, life 0.3..0.8 } */
export function particlePlan (opts) {
  const o = sanitizeWarp(opts); const r = rng(o.seed ^ 0x9e3779b9); const out = []
  for (let i = 0; i < o.particles; i++) out.push({ delay: r() * 0.7, dir: unit(r), speed: 0.6 + r() * 1.4, life: 0.3 + r() * 0.5 })
  return out
}
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v)
const inOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)
/** time (0..1) -> how broken up the object is (0 = whole, 1 = gone) */
export function phaseAt (direction, t) { const x = clamp01(Number.isFinite(t) ? t : 0); return sanitizeDirection(direction) === 'in' ? 1 - x : x }
/** the object itself shows only while it is nearly whole */
export const objectVisible = (p) => (Number.isFinite(p) ? p < SHOW_BELOW : true)
/** one tile at phase p: t = how far it has travelled (0..1), scale 1 to 0, alpha 1 to 0, glow peaks mid-flight, spin = turns so far */
export function tileState (tile, p, stagger = DEFAULTS.stagger) {
  const s = num(stagger, LIMITS.stagger, DEFAULTS.stagger); const d = clamp01(Number.isFinite(tile?.delay) ? tile.delay : 0)
  const lp = clamp01((clamp01(p) - d * s) / Math.max(1e-6, 1 - s)); const t = inOut(lp)
  return { t, scale: (1 - lp * lp) * (Number.isFinite(tile?.size) ? tile.size : 1), alpha: 1 - lp * lp * lp, glow: Math.sin(Math.PI * lp), spin: t }
}
/** one particle at phase p: { t, alpha } (a particle lives from its delay for `life`) */
export function particleState (pt, p) {
  const d = Number.isFinite(pt?.delay) ? pt.delay : 0, life = Number.isFinite(pt?.life) ? pt.life : 0.5; const t = clamp01((clamp01(p) - d * 0.5) / Math.max(1e-6, life))
  return { t, alpha: t <= 0 || t >= 1 ? 0 : Math.sin(Math.PI * t) }
}
/** how many tiles to use for a surface so the tiles are about the same size: more for a bigger object (never above the limit) */
export function tilesFor (maxDim, opts) { const o = sanitizeWarp(opts); const m = Number.isFinite(maxDim) && maxDim > 0 ? maxDim : 1; return Math.max(LIMITS.tiles[0], Math.min(o.tiles, Math.round(o.tiles * Math.min(1, m / 4 + 0.35)))) }
