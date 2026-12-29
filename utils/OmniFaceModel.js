/**
 * utils/OmniFaceModel.js (V328) - the receptionist's head, pure rules for the drawn face.
 *
 * The head is a flat circle that always turns to face you. Until a video is attached it shows a drawn face: two eyes that blink and a mouth that
 * moves while she talks. frame(mode, t) says what to draw as numbers in a unit circle (-1..1); `key` changes only when the picture does, so the
 * canvas is repainted only then (a few times a second while talking, a blink every few seconds when idle).
 * modes: idle, speaking. No drawing happens here.
 */
export const MODES = Object.freeze(['idle', 'speaking'])
export const BLINK_EVERY = 4.2
export const BLINK_LEN = 0.14
export const MOUTH_STEPS = 4
export const MOUTH_RATE = 7   // mouth changes per second while speaking

export function frame (mode, t) {
  const tt = Number.isFinite(t) && t >= 0 ? t : 0
  const m = mode === 'speaking' ? 'speaking' : 'idle'
  const blink = (tt % BLINK_EVERY) < BLINK_LEN
  const step = m === 'speaking' ? Math.floor(tt * MOUTH_RATE) % MOUTH_STEPS : 0
  const open = m === 'speaking' ? [0.12, 0.3, 0.18, 0.4][step] : 0.06   // mouth height
  const w = m === 'speaking' ? [0.5, 0.36, 0.44, 0.32][step] : 0.42     // mouth width
  return { mode: m, blink, mouth: { w, h: open, y: 0.4 }, eyes: { x: 0.36, y: -0.18, r: blink ? 0.02 : 0.11 }, key: m + ':' + (blink ? 'b' : 'o') + ':' + step }
}

/** Is this a video address the head may play? Same site, a blob, or https. Never javascript: or data:. */
export function okVideoUrl (u) {
  if (typeof u !== 'string' || u.length === 0 || u.length > 300) return false
  return /^(https:\/\/|blob:|assets\/|\.\/assets\/)/.test(u) && !/\s/.test(u)
}
