/**
 * utils/OmniPanelsModel.js (V339) - OmniCityGroundPanels (OCGPs): the glowing floor tiles of OmniCity that stand where sidewalks would be.
 * Pure data, no THREE. The tiles sit on a lattice (every 7 units) along the road lines and across the square, so they join into a board.
 * Plain panels are drawn as road or cement; only the ones that do something glow. Landing on a tile can trigger something, by its type. Seeded: the same tiles every visit.
 * Panel: { key, x, z, ix, iz, type, id, label, text }.   Types: empty, info, shop, door, event, story, view.
 */
import * as C from './OmniCityModel.js'
import { makeRng } from './OmniAtriumModel.js'
import { DOMAINS, DOMAIN_IDS, structuresOf, structureById, colorOf as domainColor } from './OmniDataSkyModel.js'

export const STEP = 7
export const TYPES = Object.freeze(['empty', 'info', 'shop', 'door', 'event', 'story', 'view', 'gate'])   // V344: shop, event and story are no longer made (old saves may mention them); gate is the way up to the OmniDataSky
/** Tile colours by type (hex), and what the type is called. */
export const LOOK = Object.freeze({
  empty: { color: 0x2f7fd0, name: 'Plain panel' }, info: { color: 0x39d0e0, name: 'Info panel' }, shop: { color: 0xf09a3a, name: 'Shop panel' },
  door: { color: 0xe8c04a, name: 'Door panel' }, gate: { color: 0xffffff, name: 'Gateway panel' }, event: { color: 0xe05aa8, name: 'Event panel' }, story: { color: 0x9a6ae8, name: 'Story panel' }, view: { color: 0x4ad88a, name: 'View panel' }
})
export const DIRS = Object.freeze({ north: [0, -1], south: [0, 1], west: [-1, 0], east: [1, 0] })   // north is -z, the way OmniServices faces the square
export const DIR_NAMES = Object.freeze(Object.keys(DIRS))
const TEXT = Object.freeze({
  info: ['A notice board: the square is the middle of OmniCity, and every road leads back to it.', 'A notice board: OmniServices, in front of the square, will hold resident services.', 'A notice board: the OmniSchool stands east of the square, and the south plot is saved for another big building.', 'A notice board: the rivers run west to east and north to south, and the bridges are on the roads.'],
  shop: ['A shop panel. The OmniShop is not open yet; shelves arrive in a later build.', 'A shop panel. A chip shop will stand here one day.'],
  door: ['A door panel. The building behind it is not open yet.'],
  event: ['A spark pops up from the panel. +1 spark.', 'The panel hums and a spark floats up. +1 spark.', 'A small light jumps from the tile into your hand. +1 spark.'],
  story: ['A story panel: this road was the first one laid in OmniCity.', 'A story panel: they say the rivers were here before the roads.', 'A story panel: the lamps come on at dusk, and in OmniCity it is always dusk.'],
  view: ['A view panel: you can see a long way from here.'],
  empty: ['Nothing here. Keep going.']
})
/** A gateway panel to a sky structure: it takes its colour from the structure's domain. */
function gate (to, label) { const st = structureById(to); return { type: 'gate', id: 'gate:' + to, label, to, domain: st.domain, text: 'A gateway panel. It leads up to the ' + st.label + ' in the OmniDataSky (' + DOMAINS[st.domain].meaning + '). Press Go up.' } }
const SPECIAL = Object.freeze({
  '-126,0': { type: 'door', id: 'corpdoor', label: 'OmniStarCorp door', text: 'The OmniStarCorp door. Step through to go back inside.' },
  '0,-147': { type: 'door', id: 'services', label: 'OmniServices door', text: 'The OmniServices door. Resident services are not open yet; they are coming.' },
  '0,21': { type: 'info', id: 'square', label: 'The Square', text: 'The Square: the middle of OmniCity.' },
  '133,0': { type: 'door', id: 'school', label: 'OmniSchool door', text: 'The OmniSchool (the OmniEducationCenter). Classes are coming; the doors are not open yet.' },
  '-119,0': gate('corphall', 'Gateway to the OmniStarCorp Data Hall'),
  '0,-140': gate('forge', 'Gateway to the Tool Forge'),
  '126,0': gate('learning', 'Gateway to the Learning Hub'),
  '0,-14': gate('lifetree', 'Gateway to the Life Reality (under the big tree)'),
  '0,126': gate('hub', 'Gateway to the Path Hub'),
  '77,35': gate('events', 'Gateway to the Events Board'),
  '-77,-35': gate('voices', 'Gateway to the Voices Exchange'),
  '-35,77': gate('beacon', 'Gateway to the Status Beacon'),
  '35,-77': gate('cloud', 'Gateway to the OmniStar Cloud'),
  '0,133': { type: 'info', id: 'southplot', label: 'South plot', text: 'The south plot is reserved for a major building.' },
  '0,-378': { type: 'view', id: 'bridgenorth', label: 'North river bridge', text: 'The north river bridge: the river runs west to east below you.' },
  '378,0': { type: 'view', id: 'bridgeeast', label: 'East river bridge', text: 'The east river bridge: the river runs north to south below you.' }
})
const keyOf = (x, z) => x + ',' + z
let CACHE = null

function onDeck (x, z) { return C.bridges().some(b => Math.abs(x - b.x) <= b.w / 2 && Math.abs(z - b.z) <= b.d / 2) }
function isNode (ix, iz) {
  const x = ix * STEP, z = iz * STEP, E = C.CITY.half - 14
  if (Math.abs(x) > E || Math.abs(z) > E) return false
  const line = (x % C.CITY.pitch === 0) || (z % C.CITY.pitch === 0), plaza = Math.abs(x) <= C.CITY.plazaHalf - 3 && Math.abs(z) <= C.CITY.plazaHalf - 3
  if (!line && !plaza) return false
  if (Math.hypot(x, z) < 9) return false   // the big tree stands in the middle of the square (V344)
  if (C.onReserved(x, z, 0, 0, 2)) return false
  if (C.inRiver(x, z, 0) && !onDeck(x, z)) return false
  return true
}
function make (ix, iz) {
  const x = ix * STEP, z = iz * STEP, key = keyOf(x, z), sp = SPECIAL[key]
  if (sp) return Object.freeze({ key, x, z, ix, iz, ...sp })
  const rng = makeRng(C.CITY.seed * 31 + (ix + 200) * 7919 + (iz + 200) * 104729); const r = rng()
  let type = r < 0.92 ? 'empty' : r < 0.96 ? 'info' : 'gate'   // V344: most of the board is plain road; a few info boards and a few gateways up to the OmniDataSky (the old shop, event and story panels are retired)
  if (x % C.CITY.pitch === 0 && z % C.CITY.pitch === 0 && ((x / C.CITY.pitch + z / C.CITY.pitch) & 1) === 0) type = 'view'   // street corners give views
  if (type === 'gate') { const dom = DOMAIN_IDS[Math.floor(rng() * DOMAIN_IDS.length)], list = structuresOf(dom), st = list.length ? list[Math.floor(rng() * list.length)] : structureById('hub'); return Object.freeze({ key, x, z, ix, iz, ...gate(st.id, 'Gateway to the ' + st.label), id: 'gate:' + key }) }
  const list = TEXT[type]; return Object.freeze({ key, x, z, ix, iz, type, id: type + ':' + key, label: LOOK[type].name, text: list[Math.floor(rng() * list.length)] })
}
/** Every panel of the city: [{ key, x, z, ix, iz, type, id, label, text }]. Built once. */
export function allPanels () {
  if (CACHE) return CACHE.list
  const list = [], map = new Map(), N = Math.floor((C.CITY.half - 14) / STEP)
  for (let ix = -N; ix <= N; ix++) for (let iz = -N; iz <= N; iz++) if (isNode(ix, iz)) { const p = make(ix, iz); list.push(p); map.set(p.key, p) }
  CACHE = { list, map }; return list
}
/** The panel at exact lattice coordinates, or null. */
export function panelAt (x, z) { allPanels(); return CACHE.map.get(keyOf(x, z)) || null }
/** The panel nearest to a point (flat distance), or null when none is within `max`. */
export function nearest (x, z, max = 30) {
  allPanels(); const ix = Math.round(x / STEP), iz = Math.round(z / STEP); let best = null, bd = max * max
  for (let a = -5; a <= 5; a++) for (let b = -5; b <= 5; b++) { const p = CACHE.map.get(keyOf((ix + a) * STEP, (iz + b) * STEP)); if (!p) continue; const d = (p.x - x) ** 2 + (p.z - z) ** 2; if (d < bd) { bd = d; best = p } }
  return best
}
/** The panel one step from `p` in a direction ('north' ...), or null if the way is blocked. */
export function neighbor (p, dir) { const d = DIRS[dir]; return p && d ? panelAt(p.x + d[0] * STEP, p.z + d[1] * STEP) : null }
export const openDirs = (p) => DIR_NAMES.filter(d => neighbor(p, d))
const OPPOSITE = Object.freeze({ north: 'south', south: 'north', east: 'west', west: 'east' })
/** How high a panel's top sits: on a bridge deck it rides above the water. */
export const panelY = (p) => (p && onDeck(p.x, p.z) ? 1.0 : 0.12)
/** The colour of a panel (hex): a gateway takes its domain's colour, the rest by type. */
export const colorOf = (p) => (p && p.type === 'gate' ? domainColor(p.domain) : (LOOK[p && p.type] || LOOK.empty).color)
/** What landing on a panel does: { type, id, label, text, door?, spark? } */
export function landing (p, visited) {
  if (!p) return null
  const first = !(visited && visited.has(p.key))
  return { type: p.type, id: p.id, label: p.label, text: p.text, first, door: p.type === 'door' && (p.id === 'corpdoor' || p.id === 'services') ? p.id : null, spark: p.type === 'event' && first ? 1 : 0, gate: p.type === 'gate' ? { to: p.to, domain: p.domain, color: domainColor(p.domain) } : null }
}
