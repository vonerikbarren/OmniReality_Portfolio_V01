/**
 * utils/OmniCityModel.js (V338) - OmniCity, the street outside the lobby, pure numbers.
 *
 * Layout (looking at the central square from the south): OmniStarCorp is on the left (west), OmniServices is in front (north), the right (east)
 * and the back (south) are reserved plots for other major buildings. The centre is a square plaza. Roads run on a grid; the blocks between them
 * are filled with seeded buildings (the same city every visit) that grow taller toward the middle. Two rivers cross the city, with a bridge wherever a
 * road meets one. This file holds the geometry as numbers and the merged building mesh as plain arrays (the module in modules/OmniCity.js draws it).
 * The OCGPs (the ground panels that replace sidewalks) come in V339: the blocks are laid out with room for them.
 * x grows east (right), z grows south (toward the viewer at the south edge), y is up.
 */
import * as LT from './OmniLabTunnelModel.js'
import { makeRng } from './OmniAtriumModel.js'
import { skyTargets } from './OmniDataSkyModel.js'

export const CITY = Object.freeze({
  half: 750, pitch: 70, road: 14, block: 56, plazaHalf: 80, eye: 2.5, riverW: 40, seed: 2027,
  corp: Object.freeze({ x: -190, z: 0, r: 60, h: 220 }),
  services: Object.freeze({ x: 0, z: -175, w: 120, d: 50, h: 45 }),
  east: Object.freeze({ x: 190, z: 0, w: 100, d: 100, h: 60 }),   // the OmniSchool (OmniEducationCenter) stands here (V342)
  south: Object.freeze({ x: 0, z: 190, w: 100, d: 100 })
})
/** Where the centre line of each river runs. A flows west to east in the north; B flows north to south and joins A. */
export const riverZ = (x) => -380 + 30 * Math.sin(x / 140)
export const riverX = (z) => 380 + 30 * Math.sin(z / 160)
export const RIVER_A = Object.freeze({ from: -CITY.half, to: CITY.half })
export const RIVER_B = Object.freeze({ from: -380, to: CITY.half })
/** Is (x, z) in a river, or within `pad` of its bank? */
export function inRiver (x, z, pad = 0) {
  const w = CITY.riverW / 2 + pad
  if (Math.abs(z - riverZ(x)) < w) return true
  return z >= RIVER_B.from - w && Math.abs(x - riverX(z)) < w
}
const rectHit = (x, z, hw, hd, r) => Math.abs(x - r.x) < hw + r.w / 2 && Math.abs(z - r.z) < hd + r.d / 2
export const inPlaza = (x, z, pad = 0) => Math.abs(x) < CITY.plazaHalf + pad && Math.abs(z) < CITY.plazaHalf + pad
/** Is a footprint (centre, half sizes) on a reserved site: the corp tower, OmniServices, or the two reserved plots? */
export function onReserved (x, z, hw, hd, pad = 0) {
  const c = CITY.corp; if (Math.hypot(x - c.x, z - c.z) < c.r + pad + Math.max(hw, hd)) return true
  const e = (r) => ({ x: r.x, z: r.z, w: r.w + pad * 2, d: r.d + pad * 2 })
  return [CITY.services, CITY.east, CITY.south].some(r => rectHit(x, z, hw, hd, e(r)))
}

/** Road lines at multiples of the pitch, from -10 to 10. */
export const LINES = Object.freeze(Array.from({ length: 21 }, (_, i) => (i - 10) * CITY.pitch))
/** The road segments between crossings: { x, z, len, axis: 'x'|'z' } (a segment along z has axis 'z'). Skipped inside the plaza and the reserved sites. */
export function roadSegments () {
  const out = [], P = CITY.pitch
  for (const a of LINES) for (let k = -10; k < 10; k++) {
    const m = (k + 0.5) * P
    for (const axis of ['z', 'x']) {
      const x = axis === 'z' ? a : m, z = axis === 'z' ? m : a
      if (inPlaza(x, z, 6) || onReserved(x, z, 2, 2, 4)) continue
      out.push({ x, z, len: P, axis })
    }
  }
  return out
}
/** Bridges: a deck wherever a road line crosses a river. { x, z, w, d } (deck centre and size). */
export function bridges () {
  const out = [], W = CITY.riverW + 16, R = CITY.road + 4
  for (const x of LINES) out.push({ id: 'A' + x, x, z: riverZ(x), w: R, d: W })
  for (const z of LINES) if (z >= RIVER_B.from + 10) out.push({ id: 'B' + z, x: riverX(z), z, w: W, d: R })
  return out
}

/** The seeded buildings: [{ x, z, w, d, h, tint }]. Blocks inside the plaza, on reserved sites or in a river are left out. */
export function buildings (seed = CITY.seed) {
  const rng = makeRng(seed), out = [], P = CITY.pitch
  for (let i = -11; i < 11; i++) for (let j = -11; j < 11; j++) {
    const cx = (i + 0.5) * P, cz = (j + 0.5) * P
    if (Math.abs(cx) > CITY.half - 20 || Math.abs(cz) > CITY.half - 20) continue
    if (inPlaza(cx, cz, CITY.block / 2 + 8)) continue
    const lots = 1 + Math.floor(rng() * 3), split = lots === 1 ? [[0, 0, 1, 1]] : lots === 2 ? [[-0.25, 0, 0.5, 1], [0.25, 0, 0.5, 1]] : [[-0.25, -0.25, 0.5, 0.5], [0.25, -0.25, 0.5, 0.5], [0, 0.25, 1, 0.5]]
    for (const [ox, oz, fw, fd] of split) {
      const x = cx + ox * CITY.block, z = cz + oz * CITY.block, w = Math.max(14, CITY.block * fw - 8 - rng() * 6), d = Math.max(14, CITY.block * fd - 8 - rng() * 6)
      if (onReserved(x, z, w / 2, d / 2, 8) || inRiver(x, z, Math.max(w, d) / 2 + 6)) continue
      const dist = Math.hypot(x, z), core = Math.max(0, 1 - dist / 700), h = 14 + rng() * 22 + core * core * rng() * 190
      out.push({ x, z, w, d, h, tint: 0.62 + rng() * 0.38 })
    }
  }
  return out
}

/** One merged mesh for all the buildings: { positions, uvs, colors, indices } as plain arrays. Windows tile every 32 units (the facade picture repeats). */
export function buildingMesh (list) {
  const pos = [], uv = [], col = [], idx = [], T = 32
  const quad = (a, b, c, d, u0, v0, u1, v1, k) => { const n = pos.length / 3; for (const p of [a, b, c, d]) { pos.push(...p); col.push(k, k, k) } uv.push(u0, v0, u1, v0, u1, v1, u0, v1); idx.push(n, n + 1, n + 2, n, n + 2, n + 3) }
  for (const b of list) {
    const x0 = b.x - b.w / 2, x1 = b.x + b.w / 2, z0 = b.z - b.d / 2, z1 = b.z + b.d / 2, h = b.h, k = b.tint
    quad([x0, 0, z1], [x1, 0, z1], [x1, h, z1], [x0, h, z1], 0, 0, b.w / T, h / T, k)           // south face
    quad([x1, 0, z0], [x0, 0, z0], [x0, h, z0], [x1, h, z0], 0, 0, b.w / T, h / T, k * 0.85)   // north face
    quad([x1, 0, z1], [x1, 0, z0], [x1, h, z0], [x1, h, z1], 0, 0, b.d / T, h / T, k * 0.9)    // east face
    quad([x0, 0, z0], [x0, 0, z1], [x0, h, z1], [x0, h, z0], 0, 0, b.d / T, h / T, k * 0.8)    // west face
    quad([x0, h, z1], [x1, h, z1], [x1, h, z0], [x0, h, z0], 0.01, 0.01, 0.02, 0.02, k * 0.7)  // roof (the dark corner of the picture)
  }
  return { positions: pos, uvs: uv, colors: col, indices: idx }
}

const T = (id, label, group, pos, r, stand, look, panel) => Object.freeze({ id, label, group, pos: Object.freeze(pos), r, stand: Object.freeze(stand), look: Object.freeze(look), panel: panel ? Object.freeze(panel) : null })   // panel: [x, z] of the panel you land on
export const SPAWN = Object.freeze({ pos: Object.freeze([CITY.corp.x + CITY.corp.r + 18, CITY.eye, 0]), look: Object.freeze([0, CITY.eye, 0]) })
/** Take Me There in the city. corpdoor is the way back in (a fade to the lobby); the rest are places to see. */
export const TARGETS = Object.freeze([
  T('square', 'The Square', 'place', [0, 6, 0], 9, [0, CITY.eye, 21], [0, 8, 0], [0, 21]),
  T('corpdoor', 'OmniStarCorp (door)', 'door', [CITY.corp.x + CITY.corp.r + 1, 4, 0], 5, [-126, CITY.eye, 0], [CITY.corp.x + CITY.corp.r, 4, 0], [-126, 0]),
  T('services', 'OmniServices (door)', 'building', [0, 5, CITY.services.z + CITY.services.d / 2 + 1], 9, [0, CITY.eye, -147], [0, 10, CITY.services.z], [0, -147]),
  T('school', 'OmniSchool (door)', 'building', [CITY.east.x - 40, 5, 0], 9, [133, CITY.eye, 0], [CITY.east.x - 40, 12, 0], [133, 0]),
  T('southplot', 'South plot (reserved)', 'reserved', [0, 6, CITY.south.z], 9, [0, CITY.eye, 133], [0, 12, CITY.south.z], [0, 133]),
  T('bridgenorth', 'North river bridge', 'view', [0, 3, riverZ(0)], 8, [0, CITY.eye + 1, -378], [0, 0, riverZ(0)], [0, -378]),
  T('bridgeeast', 'East river bridge', 'view', [riverX(0), 3, 0], 8, [378, CITY.eye + 1, 0], [riverX(0), 0, 0], [378, 0]),
  T('overlook', 'Overlook (high above)', 'view', [0, 300, 0], 12, [0, 330, 420], [0, 0, 0], null),
  T('labtunnel', 'OmniLabs tunnel (mouth)', 'door', [...LT.MOUTH.pos], 9, [...LT.MOUTH.stand], [...LT.MOUTH.look], null),   // V345
  T('labgate', 'OmniLabs tunnel (gate)', 'door', [...LT.GATE.pos], 9, [...LT.GATE.stand], [...LT.GATE.look], null),
  ...skyTargets().map(t => T(t.id, t.label, t.group, t.pos, t.r, t.stand, t.look, null))   // V344: the OmniDataSky structures
])
export const targetById = (id) => TARGETS.find(t => t.id === id) || null
export const PAD_IDS = Object.freeze(TARGETS.map(t => t.id))

/** Keep a move inside the city: map edge, the ground, the corp tower, OmniServices and every building. { x, y, z, hit } */
export function constrain (prev, next, list) {
  let { x, y, z } = next, hit = null
  if (![x, y, z].every(Number.isFinite)) return { x: prev ? prev.x : SPAWN.pos[0], y: prev ? prev.y : CITY.eye, z: prev ? prev.z : 0, hit: 'bounds' }
  const E = CITY.half - 5; if (Math.abs(x) > E) { x = Math.sign(x) * E; hit = 'edge' } if (Math.abs(z) > E) { z = Math.sign(z) * E; hit = 'edge' }
  if (y < 1.5) { y = 1.5; hit = hit || 'ground' } else if (y > 1200) { y = 1200; hit = hit || 'sky' }
  const c = CITY.corp, dx = x - c.x, dz = z - c.z, dd = Math.hypot(dx, dz), R = c.r + 1.5
  if (y < c.h + 2 && dd < R) { const k = dd === 0 ? 1 : R / dd; x = c.x + (dd === 0 ? R : dx * k); z = c.z + (dd === 0 ? 0 : dz * k); hit = hit || 'corp' }
  const boxes = [{ x: 0, z: 0, w: 9, d: 9, h: 26 }, { x: CITY.services.x, z: CITY.services.z, w: CITY.services.w, d: CITY.services.d, h: CITY.services.h }, { x: CITY.east.x, z: CITY.east.z, w: CITY.east.w, d: CITY.east.d, h: CITY.east.h || 60 }, ...(list || [])]
  for (const b of boxes) {
    if (y >= b.h + 1.5) continue
    const hw = b.w / 2 + 1.2, hd = b.d / 2 + 1.2, ox = x - b.x, oz = z - b.z
    if (Math.abs(ox) < hw && Math.abs(oz) < hd) { const px = hw - Math.abs(ox), pz = hd - Math.abs(oz); if (px < pz) x = b.x + Math.sign(ox || 1) * hw; else z = b.z + Math.sign(oz || 1) * hd; hit = hit || 'building' }
  }
  return { x, y, z, hit }
}
/** A glide across the city: up over the roofs, along, and down again (short hops stay low). Waypoints [[x,y,z]...]. */
export function planGlide (from, to) {
  const d = Math.hypot(to[0] - from[0], to[2] - from[2])
  if (d < 45) return [[...from], [...to]]
  const up = Math.max(from[1], to[1], Math.min(120, 40 + d / 6))
  return [[...from], [from[0], up, from[2]], [to[0], up, to[2]], [...to]]
}
export const glideSeconds = (len) => Math.min(10, Math.max(1.5, len / 70))
