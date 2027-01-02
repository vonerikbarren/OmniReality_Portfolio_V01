/**
 * utils/OmniTrailsModel.js (V343) - the white trails ("skeleton") on every floor of the tower, pure.
 *
 * Each floor has a glowing white path from every pod to the centre (a small ring round the spine), like roots or nexus lines, drawn flat on the
 * floor, with a thin stem rising from the end of each path up to its pod. They slowly breathe. Nothing here touches the screen: this file only
 * gives the points, the ribbon triangles and the breathing level. The pods come from OmniPodsModel, so the trails always meet the pods.
 */
import { ATRIUM, floorY } from './OmniAtriumModel.js'
import { placePods } from './OmniPodsModel.js'

export const TRAIL = Object.freeze({ width: 0.3, glowWidth: 1.3, lift: 0.14, segs: 12, ringR: ATRIUM.spineR + 2.6, ringSegs: 48, bend: 0.16, period: 5.5, min: 0.3, max: 1 })

const fin = (n, d = 0) => (Number.isFinite(n) ? n : d)

/** The ring round the spine on a floor: closed list of [x, y, z]. */
export function ringPoints (floor) {
  const y = floorY(floor) + TRAIL.lift, out = []
  if (!Number.isFinite(y)) return out
  for (let i = 0; i <= TRAIL.ringSegs; i++) { const a = (i / TRAIL.ringSegs) * Math.PI * 2; out.push([Math.cos(a) * TRAIL.ringR, y, Math.sin(a) * TRAIL.ringR]) }
  return out
}

/** A gentle curve from the ring out to (x, z): a quadratic Bezier bending to one side. bendSign is 1 or -1. */
export function curve (from, to, bendSign = 1, segs = TRAIL.segs) {
  const dx = to[0] - from[0], dz = to[2] - from[2], len = Math.hypot(dx, dz) || 1, nx = -dz / len, nz = dx / len, k = TRAIL.bend * len * (bendSign < 0 ? -1 : 1)
  const c = [(from[0] + to[0]) / 2 + nx * k, from[1], (from[2] + to[2]) / 2 + nz * k], out = []
  for (let i = 0; i <= segs; i++) { const t = i / segs, u = 1 - t; out.push([u * u * from[0] + 2 * u * t * c[0] + t * t * to[0], from[1], u * u * from[2] + 2 * u * t * c[2] + t * t * to[2]]) }
  return out
}

/** Everything drawn on one floor: { floor, y, ring, paths: [{ id, mine, pts }], stems: [{ id, a, b }] }. An unknown floor gives nothing. */
export function trailsFor (floor) {
  const f = Math.round(fin(floor, NaN)), y = floorY(f)
  if (!Number.isFinite(y)) return { floor: f, y: NaN, ring: [], paths: [], stems: [] }
  const pods = placePods(f), yy = y + TRAIL.lift, paths = [], stems = []
  pods.forEach((p, i) => {
    const a = Math.atan2(p.z, p.x), start = [Math.cos(a) * TRAIL.ringR, yy, Math.sin(a) * TRAIL.ringR], end = [p.x, yy, p.z]
    paths.push({ id: 'f' + f + '-p' + i, mine: !!p.mine, pts: curve(start, end, i % 2 ? -1 : 1) })
    stems.push({ id: 'f' + f + '-s' + i, a: end, b: [p.x, p.y - 1.6, p.z] })
  })
  return { floor: f, y: yy, ring: ringPoints(f), paths, stems }
}

/** A flat ribbon along a list of points, as triangles: { positions: [x,y,z,...], indices: [...] }. Width is across the path on the floor. */
export function ribbon (pts, width = TRAIL.width) {
  const positions = [], indices = []; if (!Array.isArray(pts) || pts.length < 2) return { positions, indices }
  const h = Math.max(0.01, fin(width, TRAIL.width)) / 2
  for (let i = 0; i < pts.length; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], dx = b[0] - a[0], dz = b[2] - a[2], len = Math.hypot(dx, dz) || 1, nx = -dz / len * h, nz = dx / len * h
    positions.push(pts[i][0] + nx, pts[i][1], pts[i][2] + nz, pts[i][0] - nx, pts[i][1], pts[i][2] - nz)
    if (i > 0) { const k = i * 2; indices.push(k - 2, k - 1, k, k - 1, k + 1, k) }
  }
  return { positions, indices }
}

/** The breathing level, TRAIL.min..TRAIL.max, for a time in seconds and a phase (each floor has its own phase so they do not pulse together). */
export function breath (t, phase = 0) {
  const s = 0.5 + 0.5 * Math.sin((fin(t) / TRAIL.period) * Math.PI * 2 + fin(phase))
  return TRAIL.min + (TRAIL.max - TRAIL.min) * s
}

/** One merged ribbon for a whole floor: every path and the ring. */
export function floorRibbon (floor, width = TRAIL.width) {
  const tf = trailsFor(floor), positions = [], indices = []
  for (const list of [tf.ring, ...tf.paths.map(p => p.pts)]) { const r = ribbon(list, width), base = positions.length / 3; positions.push(...r.positions); for (const i of r.indices) indices.push(base + i) }
  return { positions, indices }
}
