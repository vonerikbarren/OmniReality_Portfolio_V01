/**
 * utils/OmniDataSkyModel.js (V344) - the OmniDataSky, pure.
 *
 * The OmniDataSky is a second level above OmniCity: a sky city of data realities, built from nodes. It is literal: cloud servers are clouds, in the sky.
 * Each structure belongs to a DOMAIN. A domain gives a colour and a general meaning; the owner's icon library will add finer meaning on top (glyphs here are
 * placeholders drawn as simple shapes). At street level, glowing gateway panels (OmniPanelsModel) lead up to the structures; a gateway takes its colour
 * from its domain. Nothing here touches three.js or the page; modules/OmniDataSky.js draws it. The domain list and colours are proposals until the owner confirms them.
 */
import { makeRng } from './OmniAtriumModel.js'

/** Domains: colour (hex), general meaning, and the placeholder glyph drawn until the icon library arrives. */
export const DOMAINS = Object.freeze({
  path: { name: 'Path', color: 0xffffff, glyph: 'ring', meaning: 'links and ways between things' },
  official: { name: 'Official', color: 0xe8c04a, glyph: 'star', meaning: 'OmniStar itself: official, core' },
  life: { name: 'Life', color: 0x4ad88a, glyph: 'leaf', meaning: 'life, growth and wellbeing' },
  knowledge: { name: 'Knowledge', color: 0x39a0f0, glyph: 'book', meaning: 'knowledge, data, servers and learning' },
  people: { name: 'People', color: 0x9a6ae8, glyph: 'pair', meaning: 'people, voices and community' },
  events: { name: 'Events', color: 0xf09a3a, glyph: 'spark', meaning: 'events, time and what is local' },
  tools: { name: 'Tools', color: 0x39d0e0, glyph: 'gear', meaning: 'tools and building' },
  alert: { name: 'Alerts', color: 0xe05050, glyph: 'bang', meaning: 'status and alerts' }
})
export const DOMAIN_IDS = Object.freeze(Object.keys(DOMAINS))
/** The shape each domain's nodes take. */
export const SHAPES = Object.freeze({ path: 'torus', official: 'dodeca', life: 'sphere', knowledge: 'box', people: 'octa', events: 'tetra', tools: 'torus', alert: 'cone' })

const S = (id, label, domain, pos, size, kind, text) => Object.freeze({ id, label, domain, pos: Object.freeze(pos), size, kind, text })
/** The first structures. pos is [x, y, z] in city units; the sky sits above the 220-unit OmniStarCorp tower. */
export const STRUCTURES = Object.freeze([
  S('hub', 'Path Hub', 'path', [0, 380, 0], 10, 'hub', 'The Path Hub: every line in the sky meets here. The white lines are the ways between realities.'),
  S('cloud', 'OmniStar Cloud', 'knowledge', [-90, 300, -60], 12, 'cloud', 'The cloud servers: where the data lives. They are in the sky, because that is where clouds are.'),
  S('corphall', 'OmniStarCorp Data Hall', 'official', [-190, 315, 0], 11, 'cluster', 'The Data Hall: the official data reality of OmniStarCorp, above its tower.'),
  S('lifetree', 'Life Reality', 'life', [0, 290, 0], 11, 'cluster', 'The Life Reality: growth and wellbeing. The branches of the big tree reach up to it.'),
  S('voices', 'Voices Exchange', 'people', [60, 320, -90], 10, 'cluster', 'The Voices Exchange: where what visitors say is gathered. A server will feed it later.'),
  S('learning', 'Learning Hub', 'knowledge', [190, 300, 0], 11, 'cluster', 'The Learning Hub: the data reality of the OmniSchool, above it.'),
  S('forge', 'Tool Forge', 'tools', [0, 310, -175], 10, 'cluster', 'The Tool Forge: the builder tools will be made here, above OmniServices.'),
  S('events', 'Events Board', 'events', [120, 330, 120], 9, 'cluster', 'The Events Board: what is on in OmniCity, as a data reality.'),
  S('beacon', 'Status Beacon', 'alert', [-120, 320, 150], 8, 'cluster', 'The Status Beacon: alerts and the state of the whole system.')
])
export const structureById = (id) => STRUCTURES.find(s => s.id === id) || null
export const structuresOf = (domain) => STRUCTURES.filter(s => s.domain === domain)
export const colorOf = (domain) => (DOMAINS[domain] ? DOMAINS[domain].color : 0xffffff)

/** The satellite nodes round a structure: [{ pos: [x,y,z] (relative), size, shape, link: true }]. Deterministic. */
export function nodesOf (s) {
  if (!s) return []
  const rng = makeRng(s.id.split('').reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7)), n = s.kind === 'hub' ? 8 : 5 + Math.floor(rng() * 4), out = []
  for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2 + rng() * 0.4, r = s.size * (1.5 + rng() * 0.8); out.push({ pos: [Math.cos(a) * r, (rng() - 0.5) * s.size * 1.2, Math.sin(a) * r], size: s.size * (0.18 + rng() * 0.16), shape: SHAPES[s.domain] || 'sphere' }) }
  return out
}
/** Lines (pairs of points, relative to the structure): core to each node, and node to the next node round the ring. */
export function linksOf (s) {
  const N = nodesOf(s), out = []; N.forEach((n, i) => { out.push([[0, 0, 0], n.pos]); out.push([n.pos, N[(i + 1) % N.length].pos]) }); return out
}
/** The white lines between structures in the sky: the hub to every other structure. [[a, b], ...] in city units. */
export function skyLinks () { const h = structureById('hub'); return STRUCTURES.filter(s => s.id !== 'hub').map(s => [h.pos.slice(), s.pos.slice()]) }

/** Take Me There in the city for each structure: stand south of it at its height, look at it. Ids are sky-<id>. */
export function skyTargets () {
  return STRUCTURES.map(s => ({ id: 'sky-' + s.id, label: s.label + ' (sky)', group: 'sky', pos: [...s.pos], r: s.size * 1.5, stand: [s.pos[0], s.pos[1] + 6, s.pos[2] + 46 + s.size * 2], look: [...s.pos], panel: null, structure: s.id }))
}
