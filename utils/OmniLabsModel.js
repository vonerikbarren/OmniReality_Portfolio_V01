/**
 * utils/OmniLabsModel.js (V336) - OmniLabs, the lab corridor, pure.
 *
 * 2000 units from the tower (along +z, at about the height of floor 3) lies a long tunnel: four big cylinders end to end with a gap between each
 * pair. In every gap sit 10 room spheres, 5 on each side, each with a door and a label (the diamond mark and a number, 01 to 30). Each lab will be a
 * tutorial for a skill needed in Omnimus (higher than the OmniHand level, not built yet), so the doors are closed for now. Everything here is
 * numbers: the model draws nothing and touches no page. The mark is made from its code point so source files stay plain.
 */
import { USER_POD } from './OmniAtriumModel.js'

export const MARK = String.fromCodePoint(0x27D0)
export const LABS = Object.freeze({ z0: 2000, y: USER_POD.y, tubeR: 24, cylLen: 160, gapLen: 72, cylinders: 4, sphereR: 6, perSide: 5, sphereGap: 15 })
export const GAPS = LABS.cylinders - 1
export const LENGTH = LABS.cylinders * LABS.cylLen + GAPS * LABS.gapLen
export const Z_END = LABS.z0 + LENGTH
export const labName = (n) => MARK + String(n).padStart(2, '0')
export const labId = (n) => 'lab' + String(n).padStart(2, '0')
/** z where cylinder k (0-based) starts, and where gap g (0-based) starts. */
export const cylStart = (k) => LABS.z0 + k * (LABS.cylLen + LABS.gapLen)
export const gapStart = (g) => cylStart(g) + LABS.cylLen
const T = (id, label, pos, r, stand, extra = {}) => Object.freeze({ id, label, group: 'lab', pos: Object.freeze(pos), r, stand: Object.freeze(stand), ...extra })

/** The 30 room spheres: n, gap, side (-1 left, +1 right), position, door position (the point on the sphere facing the tunnel axis). */
export function rooms () {
  const out = []; let n = 1
  for (let g = 0; g < GAPS; g++) for (const side of [-1, 1]) for (let i = 0; i < LABS.perSide; i++) {
    const z = gapStart(g) + LABS.sphereR + i * LABS.sphereGap, x = side * (LABS.tubeR + LABS.sphereR + 1)
    out.push({ n: n++, gap: g, side, i, id: labId(n - 1), label: labName(n - 1), pos: [x, LABS.y, z], door: [x - side * LABS.sphereR, LABS.y, z] })
  }
  return out
}
export const ROOMS = Object.freeze(rooms().map(r => Object.freeze(r)))
export const TARGETS = Object.freeze([
  T('labsent', 'Lab corridor entrance', [0, LABS.y, LABS.z0 + 12], 5, [0, LABS.y, LABS.z0 + 16], { look: [0, LABS.y, LABS.z0 + 56] }),
  ...Array.from({ length: GAPS }, (_, g) => T('labgap' + (g + 1), 'Labs ' + labName(g * 10 + 1) + ' to ' + labName(g * 10 + 10), [0, LABS.y, gapStart(g) + LABS.gapLen / 2], 5, [0, LABS.y, gapStart(g) + LABS.gapLen / 2], { look: [0, LABS.y, gapStart(g) + LABS.gapLen / 2 + 40] })),
  T('labsback', 'Back to the tower', [0, LABS.y, LABS.z0 + 3], 4, [0, LABS.y, LABS.z0 + 10], { look: [0, LABS.y, LABS.z0 - 30] }),
  ...ROOMS.map(r => T(r.id, 'Lab ' + r.label, r.door, LABS.sphereR * 0.8, [r.side * (LABS.tubeR - 12), LABS.y, r.pos[2]], { look: r.door, room: r.n }))
])
/** The pad's list inside the corridor (the 30 doors are reached by touching them). */
export const PAD_IDS = Object.freeze(['labsent', 'labgap1', 'labgap2', 'labgap3', 'labsback'])
export const targetById = (id) => TARGETS.find(t => t.id === id) || null

/** The corridor: a round tube along z. Keep a move inside it; out of its two ends too. { x, y, z, hit } */
export function constrain (prev, next) {
  let { x, y, z } = next, hit = null
  if (![x, y, z].every(Number.isFinite)) return { x: prev ? prev.x : 0, y: prev ? prev.y : LABS.y, z: prev ? prev.z : LABS.z0 + 10, hit: 'bounds' }
  const R = LABS.tubeR - 1.5, dy = y - LABS.y, r = Math.hypot(x, dy)
  if (r > R) { x *= R / r; y = LABS.y + dy * (R / r); hit = 'wall' }
  if (z < LABS.z0 + 2) { z = LABS.z0 + 2; hit = hit || 'end' } else if (z > Z_END - 2) { z = Z_END - 2; hit = hit || 'end' }
  return { x, y, z, hit }
}
/** Seconds for the sphere to fly (V337: always about 12, so you feel the distance; the easing makes the middle fast). */
export const FLIGHT_SECONDS = 12
export const flightSeconds = (_dist) => FLIGHT_SECONDS
