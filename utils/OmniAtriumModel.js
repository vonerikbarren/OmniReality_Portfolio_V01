/**
 * utils/OmniAtriumModel.js (V333) - the tower above the lobby, pure.
 *
 * A tall cylinder. Five numbered floors, forty units apart, so the desks of later builds can float in the air around each one. In the exact
 * centre stands the spine: a slim column with a numbered sign and ring at every floor (the "floor signal"). Take Me There to a floor glides you
 * there in a smooth 3D path that goes round the spine, never through it. The CEO's sphere (V335) hangs outside the wall at the top; until then a
 * placeholder door at the top floor leads to the CEO's office. This file also holds the small "thought" particles: a seeded cloud, and sparks that
 * hop between near neighbours. Nothing here touches the page, the scene or the clock (time and random numbers are passed in).
 */
export const ATRIUM = Object.freeze({ radius: 60, floors: 5, spacing: 40, spineR: 1.2, userFloor: 3, eye: 2.5, standR: 8, glideSpeed: 16 })
export const floorY = (n) => (Number.isInteger(n) && n >= 1 && n <= ATRIUM.floors ? (n - 1) * ATRIUM.spacing : NaN)
export const TOP_Y = floorY(ATRIUM.floors)
/** The floor a height belongs to: the nearest one. */
export const floorOf = (y) => Math.min(ATRIUM.floors, Math.max(1, 1 + Math.round((Number.isFinite(y) ? y : 0) / ATRIUM.spacing)))

/** V334: your pod floats on floor 3 (the seat is the middle of it, eye height); the floor manager stands beside it. */
export const USER_POD = Object.freeze({ floor: 3, x: 30, y: floorY(3) + 8, z: 0 })
export const MANAGER_POS = Object.freeze([24, floorY(3) + 7.4, 9])
/** V335: the CEO's sphere hangs outside the wall. It lives at the top (home) and travels to any floor to pick you up ("spatial elevator"). */
export const SPHERE = Object.freeze({ r: 18, x: ATRIUM.radius + 20, homeY: TOP_Y + 12, standX: ATRIUM.radius - 12, seconds: [1.6, 6] })
/** The height the sphere docks at for a floor (high on that floor; for the top floor that is its home). */
export const sphereDockY = (floor) => floorY(floor) + 12
/** Seconds for the sphere to travel dy units. */
export const sphereSeconds = (dy) => Math.min(SPHERE.seconds[1], Math.max(SPHERE.seconds[0], Math.abs(dy) / 12))
const T = (id, label, group, pos, r, stand) => Object.freeze({ id, label, group, pos: Object.freeze(pos), r, stand: Object.freeze(stand) })
/** Where to stand for each target (a glide ends here) and the marker the ring locks on. Floors: the spine's sign. */
export const TARGETS = Object.freeze([
  ...Array.from({ length: ATRIUM.floors }, (_, i) => { const n = i + 1, y = floorY(n); return T('floor' + n, 'Floor ' + n, 'floor', [0, y + 3, 0], 3.2, [0, y + ATRIUM.eye, ATRIUM.standR]) }),
  T('mydesk', 'Your desk (floor 3)', 'desk', [USER_POD.x, USER_POD.y, USER_POD.z], 3, [USER_POD.x, USER_POD.y, USER_POD.z]),
  T('manager', 'Floor manager', 'manager', [MANAGER_POS[0], MANAGER_POS[1], MANAGER_POS[2]], 3, [MANAGER_POS[0] - 5, MANAGER_POS[1], MANAGER_POS[2]]),
  T('labsdoor', 'OmniLabs (door, floor 3)', 'labs', [0, floorY(3) + 12, ATRIUM.radius - 2], 6, [0, floorY(3) + 12, ATRIUM.radius - 12]),
  T('ceotop', "CEO's office (top)", 'ceo', [ATRIUM.radius - 2, TOP_Y + 8, 0], 6, [ATRIUM.radius - 14, TOP_Y + ATRIUM.eye, 0]),
  T('liftback', 'Back to the lobby', 'lobby', [-(ATRIUM.radius - 2), 4, 0], 4, [-(ATRIUM.radius - 14), ATRIUM.eye, 0])
])
export const targetById = (id) => TARGETS.find(t => t.id === id) || null
export const SPAWN = Object.freeze({ pos: Object.freeze([0, floorY(1) + ATRIUM.eye, ATRIUM.standR]), look: Object.freeze([0, floorY(1) + 14, 0]) })

/** Keep a camera move inside the tower: inside the wall, above the floor of floor 1, below the roof, outside the spine. { x, y, z, hit } */
export function constrain (prev, next) {
  let { x, y, z } = next, hit = null
  if (![x, y, z].every(Number.isFinite)) return { x: prev ? prev.x : 0, y: prev ? prev.y : ATRIUM.eye, z: prev ? prev.z : ATRIUM.standR, hit: 'bounds' }
  const R = ATRIUM.radius - 1.5, r = Math.hypot(x, z)
  if (r > R) { x *= R / r; z *= R / r; hit = 'wall' }
  const lo = 0.8, hi = TOP_Y + 34; if (y < lo) { y = lo; hit = hit || 'floor' } else if (y > hi) { y = hi; hit = hit || 'roof' }
  const S = ATRIUM.spineR + 0.8, rr = Math.hypot(x, z)
  if (rr < S) { const k = rr === 0 ? 1 : S / rr; x = rr === 0 ? S : x * k; z = rr === 0 ? 0 : z * k; hit = hit || 'spine' }
  return { x, y, z, hit }
}

const ang = (x, z) => Math.atan2(z, x)
const arcPoint = (a, r, y) => [Math.cos(a) * r, y, Math.sin(a) * r]
/** The waypoints of a glide: out to the glide radius, round the spine (arcs of at most 45 degrees) and up or down, then in to the stand. */
export function planGlide (from, to) {
  const clearR = ATRIUM.standR, pts = [[from[0], from[1], from[2]]]
  const fr = Math.hypot(from[0], from[2]), tr = Math.hypot(to[0], to[2])
  const a0 = fr < 0.5 ? ang(to[0], to[2]) : ang(from[0], from[2]), a1 = tr < 0.5 ? a0 : ang(to[0], to[2])
  const r0 = Math.max(clearR, Math.min(fr, ATRIUM.radius - 6)), r1 = Math.max(clearR, Math.min(tr, ATRIUM.radius - 6))
  if (fr < clearR - 0.01) pts.push(arcPoint(a0, r0, from[1]))
  // go round (the short way) at the destination height, with the climb folded in so the path is one smooth sweep
  let da = a1 - a0; while (da > Math.PI) da -= 2 * Math.PI; while (da < -Math.PI) da += 2 * Math.PI
  const steps = Math.max(1, Math.ceil(Math.abs(da) / (Math.PI / 4)))
  for (let i = 1; i <= steps; i++) { const f = i / steps; pts.push(arcPoint(a0 + da * f, r0 + (r1 - r0) * f, from[1] + (to[1] - from[1]) * f)) }
  pts.push([to[0], to[1], to[2]])
  return pts
}
export const pathLength = (pts) => { let L = 0; for (let i = 1; i < pts.length; i++) L += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1], pts[i][2] - pts[i - 1][2]); return L }
/** Time for a path: length over speed, but never under 1.2 s or over 7 s. */
export const glideSeconds = (len) => Math.min(7, Math.max(1.2, len / ATRIUM.glideSpeed))
const smooth = (t) => { const c = Math.min(1, Math.max(0, t)); return c * c * (3 - 2 * c) }
/** The point on a path after a fraction f of its time (eased at both ends). */
export function pointAt (pts, f) {
  const L = pathLength(pts); if (L === 0) return [...pts[0]]
  let d = smooth(f) * L
  for (let i = 1; i < pts.length; i++) {
    const seg = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1], pts[i][2] - pts[i - 1][2])
    if (d <= seg || i === pts.length - 1) { const u = seg === 0 ? 1 : Math.min(1, d / seg); return [0, 1, 2].map(k => pts[i - 1][k] + (pts[i][k] - pts[i - 1][k]) * u) }
    d -= seg
  }
  return [...pts[pts.length - 1]]
}
/** Does a straight segment pass through the spine (a vertical column of radius spineR plus a body's width)? */
export function hitsSpine (a, b, pad = 0.4) {
  const R = ATRIUM.spineR + pad, dx = b[0] - a[0], dz = b[2] - a[2], len2 = dx * dx + dz * dz
  const t = len2 === 0 ? 0 : Math.min(1, Math.max(0, -(a[0] * dx + a[2] * dz) / len2))
  return Math.hypot(a[0] + dx * t, a[2] + dz * t) < R
}

/** A small seeded random source (the same cloud every visit, and the same in tests). */
export function makeRng (seed) { let s = (Math.floor(seed) >>> 0) || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296 } }

export const PARTICLES = Object.freeze({ count: 520, lowCount: 240, radius: 56, spineClear: 4, size: 0.16, hopMax: 15, hops: [3, 6], sparkEvery: [1.6, 5.2], sparkSeconds: 0.9, maxSparks: 3 })
/** The cloud: n points inside the tower, clear of the spine, spread over the whole height. Flat array [x, y, z, ...]. */
export function makeCloud (n = PARTICLES.count, seed = 7) {
  const rng = makeRng(seed), out = new Array(n * 3), P = PARTICLES
  for (let i = 0; i < n; i++) {
    let x, z, r; do { const a = rng() * Math.PI * 2; r = Math.sqrt(rng()) * P.radius; x = Math.cos(a) * r; z = Math.sin(a) * r } while (r < P.spineClear)
    out[i * 3] = x; out[i * 3 + 1] = -4 + rng() * (TOP_Y + 46); out[i * 3 + 2] = z
  }
  return out
}
const d3 = (p, i, j) => Math.hypot(p[i * 3] - p[j * 3], p[i * 3 + 1] - p[j * 3 + 1], p[i * 3 + 2] - p[j * 3 + 2])
/** A thought: start at a random point and hop to a near neighbour not yet used, a few times. Returns point indices (2 or more), or [] if it went nowhere. */
export function planSpark (cloud, rng) {
  const n = cloud.length / 3, P = PARTICLES, hops = P.hops[0] + Math.floor(rng() * (P.hops[1] - P.hops[0] + 1))
  let cur = Math.floor(rng() * n); const path = [cur]
  for (let h = 0; h < hops; h++) {
    const near = []
    for (let j = 0; j < n; j++) if (!path.includes(j)) { const d = d3(cloud, cur, j); if (d > 1.2 && d < P.hopMax) near.push([d, j]) }
    if (!near.length) break
    near.sort((a, b) => a[0] - b[0]); const pick = near[Math.min(near.length - 1, Math.floor(rng() * Math.min(4, near.length)))][1]
    path.push(pick); cur = pick
  }
  return path.length >= 2 ? path : []
}
/** Seconds until the next spark (random, calm). */
export const nextSparkIn = (rng) => PARTICLES.sparkEvery[0] + rng() * (PARTICLES.sparkEvery[1] - PARTICLES.sparkEvery[0])
/** How bright segment i of a spark is at age t: a bright head travels along the path and the tail fades. 0..1. */
export function sparkLevel (i, segs, t) {
  const dur = PARTICLES.sparkSeconds, head = (t / dur) * (segs + 1.5), tail = 1.4
  if (t < 0 || t > dur) return 0
  const behind = head - i; if (behind < 0) return 0
  return Math.max(0, 1 - behind / tail) * Math.min(1, (dur - t) / 0.25 + 0.0)
}
