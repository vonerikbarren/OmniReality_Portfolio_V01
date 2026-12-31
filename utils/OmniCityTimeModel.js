/**
 * utils/OmniCityTimeModel.js (V341) - the time of day over OmniCity, pure. The hour comes from the real clock ("auto") or is held at day, dusk, dawn or night.
 * Sunrise is about 6:30 and sunset about 18:30, with an hour of twilight each side. Everything here returns plain numbers and colours (0xRRGGBB).
 */
export const MODES = Object.freeze(['auto', 'day', 'dusk', 'dawn', 'night'])
export const FIXED_HOUR = Object.freeze({ day: 12.5, dusk: 18.5, dawn: 6.5, night: 0.5 })
export const SUNRISE = 6.5
export const SUNSET = 18.5
export const TWILIGHT = 1

const smooth = (x) => { const t = Math.max(0, Math.min(1, x)); return t * t * (3 - 2 * t) }
/** The hour (0 to 24) a mode shows. `real` is the real local hour as a number (e.g. 18.25). */
export function hourFor (mode, real) {
  if (mode === 'auto' || !(mode in FIXED_HOUR)) { const h = Number(real); return Number.isFinite(h) ? ((h % 24) + 24) % 24 : FIXED_HOUR.day }
  return FIXED_HOUR[mode]
}
/** How much daylight there is: 0 at night, 1 in full day, smooth through the two twilights. */
export function dayAmount (h) {
  const up = smooth((h - (SUNRISE - TWILIGHT)) / (2 * TWILIGHT)), down = smooth(((SUNSET + TWILIGHT) - h) / (2 * TWILIGHT))
  return Math.min(up, down)
}
export const nightAmount = (h) => 1 - dayAmount(h)
/** Street lamps and the lit windows come on when it is darker than this. */
export const lampsOn = (h) => dayAmount(h) < 0.55
/** How bright the world is drawn (a multiplier): dim at night, full by day. */
export const shade = (h) => 0.5 + 0.5 * dayAmount(h)
const mix = (a, b, t) => { const ar = (a >> 16) & 255, ag = (a >> 8) & 255, ab = a & 255, br = (b >> 16) & 255, bg = (b >> 8) & 255, bb = b & 255; const k = Math.max(0, Math.min(1, t)); return (Math.round(ar + (br - ar) * k) << 16) | (Math.round(ag + (bg - ag) * k) << 8) | Math.round(ab + (bb - ab) * k) }
export const mixColor = mix
const NIGHT = Object.freeze({ top: 0x04061a, mid: 0x0d1236, low: 0x1c2250 }), DAY = Object.freeze({ top: 0x3f86d8, mid: 0x8fc3f0, low: 0xdfeaf2 }), GOLD = Object.freeze({ top: 0x2a3a78, mid: 0xc4708a, low: 0xf5a35a })
/** The sky gradient for an hour: { top, mid, low }. Warmer at sunrise and sunset. */
export function skyColors (h) {
  const d = dayAmount(h), warm = (1 - Math.abs(2 * d - 1)) * 0.85, out = {}
  for (const k of ['top', 'mid', 'low']) out[k] = mix(mix(NIGHT[k], DAY[k], d), GOLD[k], warm)
  return out
}
const unit = (v) => { const l = Math.hypot(...v) || 1; return [v[0] / l, v[1] / l, v[2] / l] }
/** Where the sun and moon are: unit directions from the viewer, and whether each is above the horizon. The sun rises in the east (+x) and sets in the west. */
export function bodies (h) {
  const a = Math.PI * (h - SUNRISE) / 12, sun = unit([Math.cos(a), Math.sin(a), 0.35]), moon = unit([-Math.cos(a), -Math.sin(a), -0.35])
  return { sun, moon, sunUp: sun[1] > -0.04, moonUp: moon[1] > -0.04 }
}
/** "6:30 am"-style words for the hour. */
export function clockWords (h) { const m = Math.round(((h % 24) + 24) % 24 * 60) % 1440, hh = Math.floor(m / 60), mm = m % 60; return ((hh % 12) || 12) + ':' + String(mm).padStart(2, '0') + (hh < 12 ? ' am' : ' pm') }
export const phaseWord = (h) => { const d = dayAmount(h); if (d > 0.9) return 'day'; if (d < 0.1) return 'night'; return h < 12 ? 'sunrise' : 'sunset' }
