/**
 * OmniOrbitRideModel (V299): the pure rules of riding an OmniOrbitNode path (the path itself is utils/OmniOrbitModel.js).
 * A ride has three phases: IN (glide from where the rider is to the path), RIDE (follow the path by the clock), OUT (glide back). The model only moves numbers:
 * who moves (the camera or a node) and the real positions are the runtime's job (systems/OmniOrbitNode.js).
 * PURE: no THREE, no DOM, no timers. Time comes in as a delta in seconds, so a slow frame rate never changes where the rider is on the path.
 */
import { sanitizeOrbit, poseAt, totalDuration, orbitDuration, ORBIT_LIMITS } from './OmniOrbitModel.js'
export const RIDE_PHASES = Object.freeze(['off', 'in', 'ride', 'out'])
export const RIDE_LIMITS = Object.freeze({ glide: [0, 5], speed: [0.1, 8], look: 80, delta: 1 })
const num = (v, d) => { const n = Number(v); return Number.isFinite(n) ? n : d }
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v))
export const smooth = (k) => { const x = clamp(num(k, 0), 0, 1); return x * x * (3 - 2 * x) }

export const startRide = () => ({ phase: 'in', blend: 0, t: 0, done: false })
export function sanitizeRide (raw) {
  const o = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {}
  return { phase: RIDE_PHASES.includes(o.phase) ? o.phase : 'off', blend: clamp(num(o.blend, 0), 0, 1), t: Math.max(0, num(o.t, 0)), done: o.done === true }
}
/** one step. opts = { speed, paused, calm, glide (seconds), orbit }. Returns the next state; it also says whether the path finished (`finished`) and whether the ride is over (`ended`). */
export function stepRide (stateRaw, deltaS, opts = {}) {
  const s = sanitizeRide(stateRaw); const d = clamp(num(deltaS, 0), 0, RIDE_LIMITS.delta); const o = opts && typeof opts === 'object' ? opts : {}
  const glide = o.calm === true ? 0 : clamp(num(o.glide, 1), RIDE_LIMITS.glide[0], RIDE_LIMITS.glide[1]); const speed = clamp(num(o.speed, 1), RIDE_LIMITS.speed[0], RIDE_LIMITS.speed[1])
  const total = o.orbit ? totalDuration(o.orbit) : null
  let { phase, blend, t, done } = s; let finished = false, ended = false
  if (phase === 'in') { blend = glide > 0 ? blend + d / glide : 1; if (blend >= 1) { blend = 1; phase = 'ride' } }
  else if (phase === 'ride') {
    if (o.paused !== true) t += d * speed
    if (total !== null && t >= total) { t = total; done = true; finished = true; phase = 'out' }
  } else if (phase === 'out') { blend = glide > 0 ? blend - d / glide : 0; if (blend <= 0) { blend = 0; phase = 'off'; ended = true } }
  return { phase, blend, t, done, finished, ended }
}
/** let go: IN or RIDE becomes OUT, from wherever the blend is */
export const requestExit = (stateRaw) => { const s = sanitizeRide(stateRaw); return s.phase === 'off' || s.phase === 'out' ? s : { ...s, phase: 'out' } }
/** where the rider should be: base (a world point) plus the path pose at the ride time; blend 0..1 is how far the glide has gone (eased by the caller with `smooth`) */
export function riderPoint (orbit, stateRaw, base = [0, 0, 0]) {
  const o = sanitizeOrbit(orbit); const s = sanitizeRide(stateRaw); const p = poseAt(o, s.t); const b = Array.isArray(base) && base.length >= 3 ? base.map(v => num(v, 0)) : [0, 0, 0]
  return { pos: [b[0] + p.x, b[1] + p.y, b[2] + p.z], center: [b[0] + o.center.x, b[1] + o.center.y, b[2] + o.center.z], angle: p.angle, clock: p.clock, arcIndex: p.arcIndex, gliding: p.gliding, blend: smooth(s.blend) }
}
/** the look offset a drag gives the rider, kept inside a cone so they cannot lose the reality: degrees */
export const clampLook = (yaw, pitch) => ({ yaw: clamp(num(yaw, 0), -RIDE_LIMITS.look, RIDE_LIMITS.look), pitch: clamp(num(pitch, 0), -RIDE_LIMITS.look, RIDE_LIMITS.look) })
export const describeOrbit = (raw) => { const o = sanitizeOrbit(raw); const d = orbitDuration(o); const n = o.arcs.length; return (o.name || 'Orbit') + ': ' + n + ' arc' + (n === 1 ? '' : 's') + ', ' + Math.round(d * 10) / 10 + ' s per turn, ' + (o.iterations === 0 ? 'forever' : o.iterations + ' time' + (o.iterations === 1 ? '' : 's')) + ', ' + (o.mode === 'camera' ? 'the camera rides' : 'a node rides') }
export const RIDE_ARC_LIMIT = ORBIT_LIMITS.arcsMax
