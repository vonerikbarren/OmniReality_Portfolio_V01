/**
 * utils/OmniPostModel.js (V329) - the look of the lobby's post-processing, as plain numbers. Pure.
 *
 * Why these and not a bloom: the lobby is a white room, so a bloom would haze everything. What helps a flat pale room is depth and finish:
 *   fog        far walls fade a little towards the background (depth you can read)
 *   vignette   the corners darken a touch (draws the eye to the middle)
 *   curve      a gentle S-curve and a hair more colour (the pale greys stop looking flat)
 *   dither     one grey level of noise so soft gradients do not band on a phone screen
 * LOOKS holds three strengths: off, low (fog only, drawn the normal way, nearly free) and on (fog plus the full finish through a render target).
 * modeFor decides where to start.
 */
export const MODES = Object.freeze(['off', 'low', 'on'])
export const LOOKS = Object.freeze({
  off: Object.freeze({ fog: false, fogNear: 0, fogFar: 0, vignette: 0, curve: 0, sat: 1, dither: 0, pixelRatio: 1, msaa: 0 }),
  low: Object.freeze({ fog: true, fogNear: 26, fogFar: 90, vignette: 0, curve: 0, sat: 1, dither: 0, pixelRatio: 1, msaa: 0 }),
  on:  Object.freeze({ fog: true, fogNear: 20, fogFar: 78, vignette: 0.26, curve: 0.32, sat: 1.05, dither: 1, pixelRatio: 1.5, msaa: 4 })
})
export const SLOW_FRAME = 1 / 28      // average frame time above this (under 28 fps) for AUTO_SECONDS turns the look down one step
export const AUTO_SECONDS = 3

/** The mode to start in: a saved choice wins; otherwise automation and tiny screens start off, everything else on. */
export function modeFor ({ saved, automated, saveData }) {
  if (MODES.includes(saved)) return saved
  if (automated) return 'off'
  return saveData ? 'low' : 'on'
}
/** One step down (on to low to off), used when the frame rate is poor. */
export const stepDown = (m) => (m === 'on' ? 'low' : 'off')

/** Running average of frame times that forgets the past: feed it each frame, ask `slow()` after AUTO_SECONDS of samples. */
export function makeMeter () {
  let sum = 0, n = 0, t = 0
  return {
    add (dt) { if (Number.isFinite(dt) && dt > 0 && dt < 1) { sum += dt; n++; t += dt } },
    slow () { return t >= AUTO_SECONDS && n > 0 && sum / n > SLOW_FRAME },
    ready () { return t >= AUTO_SECONDS },
    reset () { sum = 0; n = 0; t = 0 },
    average () { return n ? sum / n : 0 }
  }
}
