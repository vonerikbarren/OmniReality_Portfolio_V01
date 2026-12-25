/**
 * utils/OmniPlacesModel.js (V321) - the PLACES tracker: where the camera has settled, with Back and Forward.
 * Pure rules, no scene, no storage, no clock of its own: the caller passes the seconds it has measured.
 *
 * A place is one camera pose that the user arrived at: { pos:[x,y,z], target:[x,y,z], label, t }.
 * The tracker never records every frame. A place is added only when the camera has been still for SETTLE_S
 * seconds AND is at least MIN_MOVE units away (position or look-at point) from the place we are standing in.
 * That one rule covers every way of travelling (Take Me There, a map or container goto, a storefront glide,
 * walking, orbiting), because it looks at where the camera ends up, not at who moved it.
 *
 * History works like a browser's: Back steps to the earlier place, Forward steps to the later one, and a new
 * arrival after going Back drops the places that were ahead. State is plain data and every function returns a
 * new state (the old one is never changed). This history is separate from the scene's undo stack.
 */
export const LIMITS = Object.freeze({ places: 60, label: 40, coord: 1e6 })
export const SETTLE_S = 0.8        // the camera must hold still this long before an arrival counts
export const STILL_EPS = 0.05      // "still" means the camera moved less than this between samples
export const MIN_MOVE = 6          // world units: a new place must be at least this far from the current one

const fin = (n) => typeof n === 'number' && Number.isFinite(n)
const vec = (v) => (Array.isArray(v) && v.length === 3 && v.every(fin) && v.every(c => Math.abs(c) <= LIMITS.coord)) ? [v[0], v[1], v[2]] : null
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])
const text = (s) => String(s ?? '').replace(/[\u0000-\u001f\u007f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, LIMITS.label)

/** one place from raw data, or null when it is not a usable pose */
export function sanitizePlace (raw) {
  if (!raw || typeof raw !== 'object') return null
  const pos = vec(raw.pos), target = vec(raw.target); if (!pos || !target) return null
  return { pos, target, label: text(raw.label), t: fin(raw.t) && raw.t >= 0 ? raw.t : 0 }
}

export function emptyState () { return { places: [], index: -1 } }

/** the state from saved data: unusable places are dropped, the index is put back inside the list */
export function sanitizeState (raw) {
  if (!raw || typeof raw !== 'object' || !Array.isArray(raw.places)) return emptyState()
  const places = raw.places.slice(0, LIMITS.places).map(sanitizePlace).filter(Boolean)
  const i = Number.isInteger(raw.index) ? raw.index : places.length - 1
  return { places, index: places.length ? Math.min(places.length - 1, Math.max(0, i)) : -1 }
}

export const current = (s) => (s.index >= 0 ? s.places[s.index] ?? null : null)
export const canBack = (s) => s.index > 0
export const canForward = (s) => s.index >= 0 && s.index < s.places.length - 1

/** how far a pose is from the place we are standing in (the larger of the position move and the look-at move); Infinity when there is none */
export function distanceFromHere (s, pose) {
  const c = current(s), pos = vec(pose?.pos), target = vec(pose?.target)
  if (!c || !pos || !target) return Infinity
  return Math.max(dist(c.pos, pos), dist(c.target, target))
}

/** is this pose a new place? true for the very first pose and for any pose far enough from the current place */
export function shouldRecord (s, pose) {
  if (!vec(pose?.pos) || !vec(pose?.target)) return false
  return !current(s) || distanceFromHere(s, pose) >= MIN_MOVE
}

/** add an arrival: places ahead of the current one are dropped (like a browser), the oldest go when the list is full */
export function record (s, pose, label = '', t = 0) {
  if (!shouldRecord(s, pose)) return s
  const p = sanitizePlace({ pos: pose.pos, target: pose.target, label, t }); if (!p) return s
  let places = s.places.slice(0, s.index + 1); places.push(p)
  if (places.length > LIMITS.places) places = places.slice(places.length - LIMITS.places)
  return { places, index: places.length - 1 }
}

/** step Back: { state, place } (place is null when there is nowhere to go; the state is then unchanged) */
export function back (s) { return canBack(s) ? { state: { places: s.places, index: s.index - 1 }, place: s.places[s.index - 1] } : { state: s, place: null } }
export function forward (s) { return canForward(s) ? { state: { places: s.places, index: s.index + 1 }, place: s.places[s.index + 1] } : { state: s, place: null } }

/** jump to the n-th place (1 is the oldest) */
export function goto (s, n) {
  const i = Math.floor(Number(n)) - 1
  if (!Number.isFinite(i) || i < 0 || i >= s.places.length) return { state: s, place: null }
  return { state: { places: s.places, index: i }, place: s.places[i] }
}

/** forget everything but where we are standing now */
export function clearHistory (s) { const c = current(s); return c ? { places: [c], index: 0 } : emptyState() }

/**
 * Settle detector. `s` is { last:[x,y,z]|null, still:seconds, fired:boolean }. Call once per sample with the camera
 * position and the seconds since the last sample (the caller keeps dt small). Returns { s, settled }: settled is true
 * ONCE per rest, when the camera has been still for SETTLE_S. Moving again re-arms it.
 */
export function settleStart () { return { last: null, still: 0, fired: false } }
export function settleStep (s, pos, dt) {
  const p = vec(pos); const d = fin(dt) && dt > 0 ? Math.min(dt, 0.5) : 0
  if (!p) return { s, settled: false }
  if (!s.last || dist(s.last, p) > STILL_EPS) return { s: { last: p, still: 0, fired: false }, settled: false }
  const still = s.still + d
  if (!s.fired && still >= SETTLE_S) return { s: { last: s.last, still, fired: true }, settled: true }
  return { s: { last: s.last, still, fired: s.fired }, settled: false }
}

/** the n-th place as one line, for the list command and the notice */
export function describePlace (p, n, isHere = false) {
  const c = (v) => v.map(x => Math.round(x * 10) / 10).join(', ')
  return `${isHere ? '> ' : '  '}${n}. ${p.label || 'Place ' + n}  (${c(p.pos)})`
}
export function describe (s) {
  if (!s.places.length) return 'No places yet. Fly somewhere and stop for a moment.'
  return s.places.map((p, i) => describePlace(p, i + 1, i === s.index)).join('\n')
}

/** a short default label for the n-th place */
export const autoLabel = (n) => 'Place ' + n

export default { LIMITS, SETTLE_S, STILL_EPS, MIN_MOVE, sanitizePlace, emptyState, sanitizeState, current, canBack, canForward, distanceFromHere, shouldRecord, record, back, forward, goto, clearHistory, settleStart, settleStep, describePlace, describe, autoLabel }
