/**
 * utils/OmniLabTunnelModel.js (V345) - the tunnel from the OmniCity square to OmniLabs, pure.
 * A straight tube runs south along the road at x=70, raised so it clears the road, from the edge of the square to a lit gate at its far end.
 * Flying through it (Omni City lab) ends in the OmniLabs corridor. It needs a Member badge and LabAccess, which the callers check.
 * Only numbers here: the module draws it.
 */
export const TUNNEL = Object.freeze({ x: 70, y: 10, r: 7, z0: 84, z1: 390, ringEvery: 12, lines: 8 })
export const LENGTH = TUNNEL.z1 - TUNNEL.z0
/** z of every ring, mouth to gate. */
export function ringZs () { const out = []; for (let z = TUNNEL.z0; z <= TUNNEL.z1 + 0.001; z += TUNNEL.ringEvery) out.push(z); return out }
/** Is a point inside the tube (a little slack)? */
export function inside (x, y, z, slack = 0) { return z >= TUNNEL.z0 - slack && z <= TUNNEL.z1 + slack && Math.hypot(x - TUNNEL.x, y - TUNNEL.y) <= TUNNEL.r + slack }
/** The two Take Me There stands: the mouth (outside, looking in) and the gate (inside, at the far end). */
export const MOUTH = Object.freeze({ pos: Object.freeze([TUNNEL.x, TUNNEL.y, TUNNEL.z0]), stand: Object.freeze([TUNNEL.x, TUNNEL.y - 3, TUNNEL.z0 - 22]), look: Object.freeze([TUNNEL.x, TUNNEL.y, TUNNEL.z1]) })
export const GATE = Object.freeze({ pos: Object.freeze([TUNNEL.x, TUNNEL.y, TUNNEL.z1]), stand: Object.freeze([TUNNEL.x, TUNNEL.y, TUNNEL.z1 - 14]), look: Object.freeze([TUNNEL.x, TUNNEL.y, TUNNEL.z1 + 40]) })
/** A flight to the gate: to the mouth first (the usual glide, over the roofs), then straight through. */
export function planThrough (from) {
  const inTube = inside(from[0], from[1], from[2], 1)
  const start = inTube ? [...from] : [...MOUTH.stand]
  const pts = inTube ? [[...from]] : [[...from], start]
  pts.push([TUNNEL.x, TUNNEL.y, TUNNEL.z0 + 4]); pts.push([...GATE.stand]); return pts
}
/** Why you cannot go in, or null. level: badge level 0-3; access: has LabAccess. */
export function refusal (level, access) {
  if ((level || 0) < 2) return 'The lab tunnel needs a Member badge: upgrade at Reception or on the ID tab'
  if (!access) return 'OmniLabs needs LabAccess: finish the OmniDome tutorial (the floor manager can show you)'
  return null
}
