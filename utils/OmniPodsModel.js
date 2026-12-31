/**
 * utils/OmniPodsModel.js (V334) - the floating pods and their curved monitors, pure.
 *
 * Every floor of the tower has about 24 pods floating at random places in the air (a seeded random, so the same tower every visit). A pod is a
 * seat in the middle with curved monitors around it: slices of a cylinder, four for now, and the same arithmetic gives eight. The seat looks
 * toward the spine. Your own pod is on floor 3 (OmniAtriumModel.USER_POD) and is always one of them. Angles follow three.js cylinders:
 * a point at angle t is (sin t, cos t) in (x, z), so t = 0 looks along +z.
 */
import { ATRIUM, USER_POD, floorY, makeRng } from './OmniAtriumModel.js'

export const POD = Object.freeze({ perFloor: 24, minGap: 12, rIn: 10, rOut: 50, lift: [4, 18], monitorR: 4.2, monitorH: 2.6, openBack: Math.PI / 3, fill: 0.87 })

/** The arcs of n curved monitors round a seat, relative to forward: [{ center, length }] radians. The back of the pod stays open. */
export function monitorArcs (n = 4) {
  const k = [4, 8].includes(n) ? n : 4, coverage = Math.PI * 2 - POD.openBack, slot = coverage / k, len = slot * POD.fill
  return Array.from({ length: k }, (_, i) => ({ center: -coverage / 2 + slot * (i + 0.5), length: len }))
}
/** Which way a seat at (x, z) faces to look at the spine (a cylinder angle). */
export const faceSpine = (x, z) => Math.atan2(-x, -z)

/** The pods of one floor: [{ x, y, z, yaw, mine }]. Floor 3 always has your pod. Spread out, off the spine, inside the wall. */
export function placePods (floor, count = POD.perFloor, seed = 99) {
  if (!Number.isInteger(floor) || floor < 1 || floor > ATRIUM.floors) return []
  const rng = makeRng(seed * 31 + floor * 7919), out = [], base = floorY(floor)
  if (floor === USER_POD.floor) out.push({ x: USER_POD.x, y: USER_POD.y, z: USER_POD.z, yaw: faceSpine(USER_POD.x, USER_POD.z), mine: true })
  let tries = 0
  while (out.length < count && tries++ < 4000) {
    const a = rng() * Math.PI * 2, r = POD.rIn + Math.sqrt(rng()) * (POD.rOut - POD.rIn), x = Math.cos(a) * r, z = Math.sin(a) * r, y = base + POD.lift[0] + rng() * (POD.lift[1] - POD.lift[0])
    if (out.every(p => Math.hypot(p.x - x, p.y - y, p.z - z) >= POD.minGap) && Math.hypot(x - 24, z - 9) > 7) out.push({ x, y, z, yaw: faceSpine(x, z), mine: false })
  }
  return out
}
