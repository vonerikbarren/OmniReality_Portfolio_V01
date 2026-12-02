/**
 * OmniMorphModel: the maths of the OmniMorphNode (V295). PURE: no THREE, no DOM, no storage.
 *
 * A morph node shows ONE body that changes between two solid shapes as `progress` goes 0 -> 1. Every shape is drawn on the SAME
 * grid of directions (an icosphere), pushed out to the shape's surface along each direction, so the two shapes always have the
 * same vertex count and a vertex-by-vertex blend is exact. Shapes are convex solids, so a ray from the centre meets each surface once.
 *   data.morph = { from, to, progress, ease, colorFrom, colorTo, size, detail, loop, period, running }
 * Look morph only (shape + colour). Kind morph (a node becoming another kind of node) is a later stage and not here.
 */
export const MORPH_VERSION = 1
export const SHAPES = Object.freeze(['sphere', 'cube', 'octahedron', 'tetrahedron', 'icosahedron', 'dodecahedron', 'cylinder'])
export const EASES = Object.freeze(['linear', 'in', 'out', 'inOut'])
export const LOOPS = Object.freeze(['none', 'pingpong', 'repeat'])
export const LIMITS = Object.freeze({ size: [0.2, 20], detail: [1, 5], period: [0.2, 60], dur: [0.05, 30] })
export const DEFAULTS = Object.freeze({ from: 'sphere', to: 'cube', progress: 0, ease: 'inOut', colorFrom: 0x59a8ff, colorTo: 0xff6bd5, size: 1.5, detail: 4, loop: 'none', period: 4, running: false })

const num = (v, d) => { const n = Number(v); return Number.isFinite(n) ? n : d }
const clamp = (v, lo, hi, d) => Math.min(hi, Math.max(lo, num(v, d)))
const r3 = (n) => Math.round(n * 1000) / 1000
const color = (v, d) => {
  if (typeof v === 'string') { const m = /^#?([0-9a-f]{6})$/i.exec(v.trim()); return m ? parseInt(m[1], 16) : d }
  const n = Number(v); return Number.isFinite(n) && n >= 0 && n <= 0xffffff ? Math.round(n) : d
}

export function sanitizeMorph (raw) {
  const o = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {}
  return {
    from: SHAPES.includes(o.from) ? o.from : DEFAULTS.from, to: SHAPES.includes(o.to) ? o.to : DEFAULTS.to,
    progress: r3(clamp(o.progress, 0, 1, DEFAULTS.progress)), ease: EASES.includes(o.ease) ? o.ease : DEFAULTS.ease,
    colorFrom: color(o.colorFrom, DEFAULTS.colorFrom), colorTo: color(o.colorTo, DEFAULTS.colorTo),
    size: r3(clamp(o.size, LIMITS.size[0], LIMITS.size[1], DEFAULTS.size)), detail: Math.round(clamp(o.detail, LIMITS.detail[0], LIMITS.detail[1], DEFAULTS.detail)),
    loop: LOOPS.includes(o.loop) ? o.loop : DEFAULTS.loop, period: r3(clamp(o.period, LIMITS.period[0], LIMITS.period[1], DEFAULTS.period)), running: o.running === true
  }
}

// ── easing, loops, tween ──
export function easeValue (name, t) {
  const x = Math.min(1, Math.max(0, num(t, 0)))
  switch (name) { case 'in': return x * x; case 'out': return 1 - (1 - x) * (1 - x); case 'inOut': return x * x * (3 - 2 * x); default: return x }
}
/** progress of a running loop `seconds` after it started (period = one full cycle). none = the stored progress. */
export function progressAt (m, seconds) {
  const s = sanitizeMorph(m); const x = ((Math.max(0, num(seconds, 0)) / s.period) % 1 + 1) % 1
  if (s.loop === 'pingpong') return r3(x < 0.5 ? x * 2 : (1 - x) * 2)
  if (s.loop === 'repeat') return r3(x)
  return s.progress
}
/** move `cur` toward `target` so the whole 0..1 span takes `dur` seconds; { value, done } */
export function stepProgress (cur, target, dt, dur) {
  const c = clamp(cur, 0, 1, 0), t = clamp(target, 0, 1, 0), d = clamp(dur, LIMITS.dur[0], LIMITS.dur[1], 1), step = Math.max(0, num(dt, 0)) / d
  if (Math.abs(t - c) <= step) return { value: t, done: true }
  return { value: c + Math.sign(t - c) * step, done: false }
}
/** where a glide that started at `from` is after `elapsed` seconds on its way to `target` over `dur` seconds (by the clock, so a slow frame rate does not slow it down); { value, done } */
export function tweenAt (from, target, elapsed, dur) {
  const a = clamp(from, 0, 1, 0), b = clamp(target, 0, 1, 0), d = clamp(dur, LIMITS.dur[0], LIMITS.dur[1], 1), x = Math.max(0, num(elapsed, 0)) / d
  return x >= 1 ? { value: b, done: true } : { value: a + (b - a) * x, done: false }
}
export function mixColor (a, b, e) {
  const k = Math.min(1, Math.max(0, num(e, 0))); const A = color(a, 0), B = color(b, 0)
  const ch = (s) => Math.round(((A >> s) & 255) * (1 - k) + ((B >> s) & 255) * k)
  return (ch(16) << 16) | (ch(8) << 8) | ch(0)
}

// ── the shapes ──
const PHI = (1 + Math.sqrt(5)) / 2
const unit = (v) => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l] }
const signs = (a, b, c) => { const out = []; for (const x of (a === 0 ? [0] : [a, -a])) for (const y of (b === 0 ? [0] : [b, -b])) for (const z of (c === 0 ? [0] : [c, -c])) out.push([x, y, z]); return out }
const PLANES = {
  tetrahedron: [[1, 1, 1], [1, -1, -1], [-1, 1, -1], [-1, -1, 1]].map(unit),
  cube: [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]],
  octahedron: signs(1, 1, 1).map(unit),
  dodecahedron: [...signs(0, 1, PHI), ...signs(1, PHI, 0), ...signs(PHI, 0, 1)].map(unit),   // the 12 face normals = icosahedron vertices
  icosahedron: [...signs(1, 1, 1), ...signs(0, 1 / PHI, PHI), ...signs(1 / PHI, PHI, 0), ...signs(PHI, 0, 1 / PHI)].map(unit)   // 20 face normals = dodecahedron vertices
}
/** where the ray from the centre along `dir` (a unit vector) meets the shape's surface (inradius 1): { r, n } with n the outward surface normal there. */
function rawPoint (shape, dir) {
  const [x, y, z] = dir
  if (shape === 'cylinder') {
    const side = Math.hypot(x, z), ts = side > 1e-9 ? 1 / side : Infinity, tc = Math.abs(y) > 1e-9 ? 1 / Math.abs(y) : Infinity
    return ts <= tc ? { r: ts, n: [x / side, 0, z / side] } : { r: tc, n: [0, Math.sign(y), 0] }
  }
  const planes = PLANES[shape]
  if (!planes) return { r: 1, n: [x, y, z] }
  let best = -Infinity, bn = planes[0]; for (const n of planes) { const d = n[0] * x + n[1] * y + n[2] * z; if (d > best) { best = d; bn = n } }
  return { r: 1 / best, n: bn }
}
const SCALE = {}
function scaleOf (shape) {   // each shape is sized to fit the same circumscribed sphere (radius 1)
  if (SCALE[shape] !== undefined) return SCALE[shape]
  if (!SHAPES.includes(shape)) return 1
  return (SCALE[shape] = 1 / circumRadius(shape))
}
/** the exact distance from the centre to the farthest corner of a solid whose faces are the planes n.x = 1 (found by meeting every three planes) */
function circumRadius (shape) {
  if (shape === 'cylinder') return Math.SQRT2
  const P = PLANES[shape]; if (!P) return 1
  let mx = 1
  for (let a = 0; a < P.length; a++) for (let b = a + 1; b < P.length; b++) for (let c = b + 1; c < P.length; c++) {
    const [A, B, C] = [P[a], P[b], P[c]]
    const det = A[0] * (B[1] * C[2] - B[2] * C[1]) - A[1] * (B[0] * C[2] - B[2] * C[0]) + A[2] * (B[0] * C[1] - B[1] * C[0]); if (Math.abs(det) < 1e-9) continue
    // Cramer's rule for A.x = B.x = C.x = 1
    const x = ((B[1] * C[2] - B[2] * C[1]) - (A[1] * C[2] - A[2] * C[1]) + (A[1] * B[2] - A[2] * B[1])) / det
    const y = (-(B[0] * C[2] - B[2] * C[0]) + (A[0] * C[2] - A[2] * C[0]) - (A[0] * B[2] - A[2] * B[0])) / det
    const z = ((B[0] * C[1] - B[1] * C[0]) - (A[0] * C[1] - A[1] * C[0]) + (A[0] * B[1] - A[1] * B[0])) / det
    if (P.every(n => n[0] * x + n[1] * y + n[2] * z <= 1 + 1e-7)) mx = Math.max(mx, Math.hypot(x, y, z))
  }
  return mx
}
export function shapePoint (shape, dir) {
  const d = unit(Array.isArray(dir) && dir.length >= 3 && dir.slice(0, 3).every(Number.isFinite) ? dir : [0, 1, 0]); const s = SHAPES.includes(shape) ? shape : 'sphere'
  const p = rawPoint(s, d); return { r: p.r * (s === 'sphere' ? 1 : scaleOf(s)), n: p.n }
}

// ── the shared grid ──
const GRID = new Map()
/** an icosphere of unit directions: { n, dirs: Float32Array(3n), index: Uint32Array } (detail 1..5 = 42 .. 10242 points). Cached. */
export function unitDirs (detail) {
  const L = Math.round(clamp(detail, LIMITS.detail[0], LIMITS.detail[1], DEFAULTS.detail)); if (GRID.has(L)) return GRID.get(L)
  let v = [[-1, PHI, 0], [1, PHI, 0], [-1, -PHI, 0], [1, -PHI, 0], [0, -1, PHI], [0, 1, PHI], [0, -1, -PHI], [0, 1, -PHI], [PHI, 0, -1], [PHI, 0, 1], [-PHI, 0, -1], [-PHI, 0, 1]].map(unit)
  let f = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]]
  for (let s = 0; s < L; s++) {
    const cache = new Map(); const mid = (a, b) => { const k = a < b ? a + '_' + b : b + '_' + a; if (cache.has(k)) return cache.get(k); const m = unit([(v[a][0] + v[b][0]) / 2, (v[a][1] + v[b][1]) / 2, (v[a][2] + v[b][2]) / 2]); v.push(m); cache.set(k, v.length - 1); return v.length - 1 }
    const nf = []; for (const [a, b, c] of f) { const ab = mid(a, b), bc = mid(b, c), ca = mid(c, a); nf.push([a, ab, ca], [b, bc, ab], [c, ca, bc], [ab, bc, ca]) } f = nf
  }
  const dirs = new Float32Array(v.length * 3); v.forEach((p, i) => { dirs[3 * i] = p[0]; dirs[3 * i + 1] = p[1]; dirs[3 * i + 2] = p[2] })
  const index = new Uint32Array(f.length * 3); f.forEach((t, i) => { index[3 * i] = t[0]; index[3 * i + 1] = t[1]; index[3 * i + 2] = t[2] })
  const g = { n: v.length, dirs, index }; GRID.set(L, g); return g
}

const ARR = new Map()
/** per-vertex radius and normal of both shapes on the shared grid. Cached by (from, to, detail). */
export function buildMorphArrays (from, to, detail) {
  const f = SHAPES.includes(from) ? from : DEFAULTS.from, t = SHAPES.includes(to) ? to : DEFAULTS.to; const g = unitDirs(detail); const key = f + '|' + t + '|' + g.n
  if (ARR.has(key)) return ARR.get(key)
  const n = g.n; const rA = new Float32Array(n), rB = new Float32Array(n), nA = new Float32Array(3 * n), nB = new Float32Array(3 * n)
  for (let i = 0; i < n; i++) {
    const d = [g.dirs[3 * i], g.dirs[3 * i + 1], g.dirs[3 * i + 2]]; const a = shapePoint(f, d), b = shapePoint(t, d)
    rA[i] = a.r; rB[i] = b.r; nA.set(a.n, 3 * i); nB.set(b.n, 3 * i)
  }
  const out = { n, dirs: g.dirs, index: g.index, rA, rB, nA, nB }
  if (ARR.size >= 12) ARR.delete(ARR.keys().next().value); ARR.set(key, out); return out
}
/** write the blended surface (e = eased progress 0..1, scaled by `size`) into positions and normals (Float32Array(3n) each) */
export function blendInto (arr, e, size, outPos, outNor) {
  const k = Math.min(1, Math.max(0, num(e, 0))), s = clamp(size, LIMITS.size[0], LIMITS.size[1], DEFAULTS.size)
  for (let i = 0; i < arr.n; i++) {
    const r = (arr.rA[i] * (1 - k) + arr.rB[i] * k) * s, j = 3 * i
    outPos[j] = arr.dirs[j] * r; outPos[j + 1] = arr.dirs[j + 1] * r; outPos[j + 2] = arr.dirs[j + 2] * r
    const nx = arr.nA[j] * (1 - k) + arr.nB[j] * k, ny = arr.nA[j + 1] * (1 - k) + arr.nB[j + 1] * k, nz = arr.nA[j + 2] * (1 - k) + arr.nB[j + 2] * k, l = Math.hypot(nx, ny, nz) || 1
    outNor[j] = nx / l; outNor[j + 1] = ny / l; outNor[j + 2] = nz / l
  }
}
export const describeMorph = (raw) => { const m = sanitizeMorph(raw); return m.from + ' to ' + m.to + ', ' + Math.round(m.progress * 100) + '%' + (m.loop !== 'none' ? ', ' + m.loop + ' every ' + m.period + ' s' : '') }
