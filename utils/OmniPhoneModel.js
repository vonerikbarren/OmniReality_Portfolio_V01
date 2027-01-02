/**
 * utils/OmniPhoneModel.js (V340) - the pure side of the OmniPhone (the pad's outdoor cousin, with apps) and the OmniGlasses (the AR layer).
 * No THREE, no DOM. The phone and glasses files draw; this file decides what is shown.
 */
import * as C from './OmniCityModel.js'
import * as P from './OmniPanelsModel.js'

export const APPS = Object.freeze([
  { id: 'moves', label: 'Moves', hint: 'Step and roll the dice' },
  { id: 'places', label: 'Places', hint: 'Take Me There' },
  { id: 'map', label: 'Map', hint: 'The city from above' },
  { id: 'sparks', label: 'Sparks', hint: 'What you have found' },
  { id: 'glasses', label: 'Glasses', hint: 'Show names on the street' },
  { id: 'options', label: 'Options', hint: 'Time of day and ground panels' }
])
export const appById = (id) => APPS.find(a => a.id === id) || null
export const GLASS = Object.freeze({ radius: 42, maxLabels: 28, targetRange: 700 })

/** City coordinates to a point on a square map of `size` pixels (north, which is -z, is up). */
export function mapXY (x, z, size) { const h = C.CITY.half, k = size / (h * 2); return [Math.max(0, Math.min(size, (x + h) * k)), Math.max(0, Math.min(size, (z + h) * k))] }
/** Where a place is drawn on the map (the overlook hangs over the square, so it is drawn where you would stand to see it). */
export const mapSpot = (t) => (t.id === 'overlook' ? [t.stand[0], t.stand[2]] : [t.pos[0], t.pos[2]])
/** The Take Me There place nearest to a tap on the map, within `maxPx` pixels (only places on the ground or the overlook), or null. */
export function mapPick (px, py, size, maxPx = 24) {
  let best = null, bd = maxPx * maxPx
  for (const t of C.TARGETS.filter(x => x.group !== 'sky')) { const sp = mapSpot(t), [mx, my] = mapXY(sp[0], sp[1], size), d = (mx - px) ** 2 + (my - py) ** 2; if (d < bd) { bd = d; best = t.id } }
  return best
}
export const fmtDist = (d) => !Number.isFinite(d) ? '?' : d < 1000 ? Math.round(d) + ' m' : (d / 1000).toFixed(1) + ' km'
export const sparksLine = (sparks, visited, total) => { const pct = total > 0 ? Math.round(visited / total * 100) : 0; return sparks + (sparks === 1 ? ' spark' : ' sparks') + ', ' + visited + ' of ' + total + ' panels (' + pct + '%)' }
/** Panels that do something within the glasses' reach of a point, nearest first: [{ p, dist }] (plain panels are left out). */
export function glassPanels (x, z, r = GLASS.radius, max = GLASS.maxLabels) {
  const out = [], n = Math.ceil(r / P.STEP), ix = Math.round(x / P.STEP), iz = Math.round(z / P.STEP)
  for (let a = -n; a <= n; a++) for (let b = -n; b <= n; b++) { const p = P.panelAt((ix + a) * P.STEP, (iz + b) * P.STEP); if (!p || p.type === 'empty') continue; const dist = Math.hypot(p.x - x, p.z - z); if (dist <= r) out.push({ p, dist }) }
  out.sort((m, o) => m.dist - o.dist); return out.slice(0, max)
}
/** The named places within sight, nearest first: [{ id, label, dist, pos }]. */
export function glassTargets (x, y, z, range = GLASS.targetRange) {
  return C.TARGETS.map(t => ({ id: t.id, label: t.label, pos: t.pos, dist: Math.hypot(t.pos[0] - x, t.pos[1] - y, t.pos[2] - z) })).filter(t => t.dist <= range).sort((a, b) => a.dist - b.dist)
}
