/**
 * OmniSkyModel (V300): the pure side of a SkyboxNode. A skybox is a small sky inside a reality that runs its own accelerated day (night, dawn, day, dusk) from a sim clock
 * (utils/OmniSimClockModel.js), has its own light that fades out when nobody is inside, and shows its own time (skies never blend).
 * PURE: no THREE, no DOM, no timers, no Math.random (stars are seeded). The runtime (systems/OmniSkybox.js) draws it.
 *   data.sky = { v, name, clock, size, light:{ on, intensity }, stars, seed, hold }
 *   tunnel = '' or the id of a TimeTunnelNode whose time this sky shows (V301)
 *   hold = null (the clock runs) or an hour 0..24 (the sky stays at that time)
 */
import { sanitizeClock, stateAt, defaultClock } from './OmniSimClockModel.js'
export const SKY_VERSION = 1
export const SKY_LIMITS = Object.freeze({ size: [1, 2000], sizeDefault: 25, intensity: [0, 3], intensityDefault: 1.2, stars: [0, 400], starsDefault: 160, seed: 2147483647, name: 24, lights: 4, fade: 1.5 })
const num = (v, d) => { const n = Number(v); return Number.isFinite(n) ? n : d }
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v))
const r3 = (v) => Math.round(v * 1000) / 1000
const text = (v, max) => String(v ?? '').replace(/[\u0000-\u001f\u007f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max)

export function sanitizeSky (raw) {
  const o = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {}; const li = o.light && typeof o.light === 'object' ? o.light : {}
  const hold = o.hold === null || o.hold === undefined || o.hold === '' ? null : (Number.isFinite(Number(o.hold)) ? r3(clamp(Number(o.hold), 0, 24)) : null)
  const clock = sanitizeClock(o.clock ?? { ...defaultClock(), name: 'Day' })
  return { v: SKY_VERSION, name: text(o.name, SKY_LIMITS.name) || 'Sky', clock, size: r3(clamp(num(o.size, SKY_LIMITS.sizeDefault), SKY_LIMITS.size[0], SKY_LIMITS.size[1])), light: { on: li.on !== false, intensity: r3(clamp(num(li.intensity, SKY_LIMITS.intensityDefault), SKY_LIMITS.intensity[0], SKY_LIMITS.intensity[1])) }, stars: Math.round(clamp(num(o.stars, SKY_LIMITS.starsDefault), SKY_LIMITS.stars[0], SKY_LIMITS.stars[1])), seed: Math.round(clamp(num(o.seed, 1), 0, SKY_LIMITS.seed)), hold, tunnel: typeof o.tunnel === 'string' && /^[\w-]{1,64}$/.test(o.tunnel) && o.tunnel !== '__proto__' ? o.tunnel : '' }
}
/** the time the sky shows. elapsed = seconds of the drive (own or Primary Time). hold overrides the clock. */
export function timeOf (skyRaw, elapsed) {
  const s = sanitizeSky(skyRaw); if (s.hold !== null) { const h = s.hold % 24; return { hour: h, dayFraction: r3(h / 24), held: true, rate: 0, done: false, loops: 0 } }
  const st = stateAt(s.clock, elapsed); return { hour: st.hourOfDay, dayFraction: st.dayFraction, held: false, rate: st.rate, done: st.done, loops: st.loops }
}
export const formatHour = (h) => { const m = Math.round(clamp(num(h, 0), 0, 24) * 60) % 1440; return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0') }
const mix = (a, b, k) => { const t = clamp(k, 0, 1); const ar = (a >> 16) & 255, ag = (a >> 8) & 255, ab = a & 255, br = (b >> 16) & 255, bg = (b >> 8) & 255, bb = b & 255; return (Math.round(ar + (br - ar) * t) << 16) | (Math.round(ag + (bg - ag) * t) << 8) | Math.round(ab + (bb - ab) * t) }
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t) }
// palette stops by sun elevation (degrees): [elev, zenith, horizon]
const STOPS = Object.freeze([[-18, 0x050816, 0x0b1230], [-6, 0x14183a, 0x4a3b5e], [0, 0x2c3e78, 0xff9a5c], [10, 0x3f78c8, 0xffcf9a], [35, 0x2f7fe0, 0x9ad0ff], [90, 0x1f6fe0, 0x8cc8ff]])
function paletteAt (elev) {
  const e = clamp(elev, STOPS[0][0], STOPS[STOPS.length - 1][0]); for (let i = 1; i < STOPS.length; i++) if (e <= STOPS[i][0]) { const a = STOPS[i - 1], b = STOPS[i]; const k = (e - a[0]) / (b[0] - a[0]); return { zenith: mix(a[1], b[1], k), horizon: mix(a[2], b[2], k) } }
  const l = STOPS[STOPS.length - 1]; return { zenith: l[1], horizon: l[2] }
}
/** the look of the sky at a day fraction (0 = midnight, 0.5 = noon): colours, where the sun and moon are, how bright, how many stars show, and the light colour and level */
export function skyAt (dayFraction) {
  const df = ((num(dayFraction, 0) % 1) + 1) % 1; const ang = (df - 0.25) * 2 * Math.PI; const sunElev = r3(90 * Math.sin(ang)); const sunAz = r3(((90 + (df - 0.25) * 360) % 360 + 360) % 360)
  const p = paletteAt(sunElev); const daylight = r3(smooth(-8, 18, sunElev)); const ground = mix(p.horizon, 0x000000, 0.65)
  const lightColor = mix(mix(0x6b7fb8, 0xffb070, smooth(-10, 2, sunElev)), 0xfff1d6, smooth(2, 30, sunElev))
  return { zenith: p.zenith, horizon: p.horizon, ground, sunElev, sunAz, moonElev: -sunElev, moonAz: r3((sunAz + 180) % 360), daylight, starAlpha: r3(clamp(1 - daylight * 1.4, 0, 1)), lightColor, lightLevel: r3(0.22 + 0.78 * daylight) }
}
function rng (seed) { let a = (Math.round(num(seed, 1)) >>> 0) || 1; return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 } }
/** the same stars for the same seed: [{ u, v, size, tw }] with u 0..1 round the sky and v 0..0.5 (the upper half) */
export function starsFor (seed, count) { const r = rng(seed); const n = Math.round(clamp(num(count, 0), 0, SKY_LIMITS.stars[1])); const out = []; for (let i = 0; i < n; i++) out.push({ u: r3(r()), v: r3(r() * 0.5), size: r3(0.6 + r() * 1.4), tw: r3(r() * Math.PI * 2) }); return out }
/** is the viewer inside the sky sphere */
export const isInside = (distance, size) => Number.isFinite(Number(distance)) && Number(distance) < Math.max(0, num(size, 0))
/** how lit the sky's own light should be: 1 when someone is inside and it is switched on, else 0 (the runtime eases toward it) */
export const lightTarget = (inside, on) => (inside && on ? 1 : 0)
export function stepFade (current, target, deltaS, seconds = SKY_LIMITS.fade) { const c = clamp(num(current, 0), 0, 1), t = clamp(num(target, 0), 0, 1); const step = Math.max(0, Math.min(1, num(deltaS, 0))) / Math.max(0.05, num(seconds, SKY_LIMITS.fade)); return c < t ? Math.min(t, c + step) : Math.max(t, c - step) }
/** at most `max` skies may have their light on at once: the ones the viewer is inside, nearest first. skies = [{ id, distance, size, want }]. Returns the set of ids allowed. */
export function lightBudget (skies, max = SKY_LIMITS.lights) {
  const list = (Array.isArray(skies) ? skies : []).filter(s => s && typeof s.id === 'string' && s.want && isInside(s.distance, s.size)).sort((a, b) => a.distance - b.distance || (a.id < b.id ? -1 : 1))
  return new Set(list.slice(0, Math.max(0, Math.round(num(max, SKY_LIMITS.lights)))).map(s => s.id))
}
export function describeSky (skyRaw, elapsed = 0) { const s = sanitizeSky(skyRaw); const t = timeOf(s, elapsed); const c = s.clock; return s.name + ': ' + formatHour(t.hour) + (t.held ? ' (held)' : '') + ', a ' + c.spanHours + ' h day in ' + (c.realSeconds >= 3600 ? Math.round(c.realSeconds / 360) / 10 + ' h' : c.realSeconds >= 60 ? Math.round(c.realSeconds / 6) / 10 + ' min' : c.realSeconds + ' s') + ', radius ' + s.size + ', light ' + (s.light.on ? 'on' : 'off') }
