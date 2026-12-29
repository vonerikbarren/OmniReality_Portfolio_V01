/**
 * utils/OmniFloorsModel.js (V332) - the rooms above the lobby, pure.
 *
 * The elevator takes a Member to the WORKSTATION floor: one big open room of desks with no barriers (a massive cubicle), your own desk marked
 * in gold. From there the way on is the CEO's office, and from the CEO's office the door to Omnimus. Each floor is a spec: parts (same shapes and
 * materials as the lobby), labels (signs), targets you can be walked to, a route map, bounds, a spawn, the pad's destinations and a few boxes
 * that stop you. Nothing here touches the page or the scene: modules/OmniUpperFloor.js draws it. A floor is a place in the context tree
 * (utils/OmniContextModel.js: 'workstation', 'ceo').
 */
import { partBox } from './OmniLobbyModel.js'

const P = (id, shape, pos, size, mat) => Object.freeze({ id, shape, pos: Object.freeze(pos), size: Object.freeze(size), mat })
const T = (id, label, group, pos, r, stand) => Object.freeze({ id, label, group, pos: Object.freeze(pos), r, stand })

/** The shell every floor shares: floor, four walls, a ceiling and strips of light. */
function shell (w, z0, z1, h) {
  const cz = (z0 + z1) / 2, d = z1 - z0, parts = []
  parts.push(P('floor', 'box', [0, -0.05, cz], [w, 0.1, d], 'floor'))
  parts.push(P('wallBack', 'box', [0, h / 2, z0 - 0.2], [w, h, 0.4], 'wall'))
  parts.push(P('wallFront', 'box', [0, h / 2, z1 + 0.2], [w, h, 0.4], 'wall'))
  parts.push(P('wallLeft', 'box', [-w / 2 - 0.2, h / 2, cz], [0.4, h, d], 'wall'))
  parts.push(P('wallRight', 'box', [w / 2 + 0.2, h / 2, cz], [0.4, h, d], 'wall'))
  parts.push(P('ceiling', 'box', [0, h + 0.2, cz], [w, 0.4, d], 'wall'))
  const n = Math.max(2, Math.floor(w / 8))
  for (let i = 0; i < n; i++) { const x = -w / 2 + (i + 0.5) * (w / n); parts.push(P('ceilLight' + i, 'box', [x, h - 0.1, cz], [0.4, 0.1, d - 2], 'light')) }
  return parts
}

function workstationParts () {
  const parts = shell(48, -50, -4, 12)
  let n = 0
  for (const x of [-20, -14, -8, 8, 14, 20]) for (const z of [-14, -20, -26, -32, -38, -44]) {
    parts.push(P('desk' + n, 'box', [x, 0.4, z], [3, 0.8, 1.4], 'desk'))
    parts.push(P('screen' + n, 'box', [x, 1.35, z - 0.45], [1.4, 0.8, 0.08], 'sign'))
    n++
  }
  // your own desk: gold top, a lit screen, a light bar on the floor in front of it, off the aisle so the way to the CEO stays clear
  parts.push(P('deskMine', 'box', [-4, 0.4, -26], [3.4, 0.8, 1.6], 'trim'))
  parts.push(P('screenMine', 'box', [-4, 1.4, -26.5], [1.6, 0.9, 0.08], 'light'))
  parts.push(P('floorMine', 'box', [-4, 0.03, -24.4], [3.4, 0.02, 0.3], 'light'))
  parts.push(P('doorCeo', 'box', [0, 2.4, -49.7], [4.4, 4.8, 0.3], 'elevator'))
  parts.push(P('doorCeoPanel', 'box', [0, 2.2, -49.5], [3.4, 4.2, 0.1], 'trim'))
  parts.push(P('doorLift', 'box', [0, 2.4, -4.3], [5, 4.8, 0.3], 'elevator'))
  parts.push(P('doorLiftPanel', 'box', [0, 2.2, -4.5], [4, 4.2, 0.1], 'light'))
  parts.push(P('aisle', 'box', [0, 0.02, -27], [1.2, 0.02, 40], 'light'))
  return parts
}

function ceoParts () {
  const parts = shell(32, -44, -4, 12)
  parts.push(P('deskCeo', 'box', [0, 0.8, -31], [6, 1.6, 2.4], 'desk'))
  parts.push(P('deskCeoTop', 'box', [0, 1.7, -31], [6.4, 0.2, 2.8], 'trim'))
  parts.push(P('shelfL', 'box', [-14.8, 2.2, -30], [0.8, 4.4, 14], 'bench'))
  parts.push(P('shelfR', 'box', [14.8, 2.2, -24], [0.8, 4.4, 8], 'bench'))
  parts.push(P('rug', 'box', [0, 0.03, -26], [8, 0.02, 6], 'light'))
  parts.push(P('doorOmni', 'box', [10, 3, -43.7], [4.6, 6, 0.3], 'elevator'))
  parts.push(P('doorOmniPanel', 'box', [10, 2.9, -43.5], [3.8, 5.4, 0.1], 'light'))
  parts.push(P('doorBack', 'box', [0, 2.4, -4.3], [4, 4.8, 0.3], 'elevator'))
  parts.push(P('doorBackPanel', 'box', [0, 2.2, -4.5], [3.2, 4.2, 0.1], 'trim'))
  return parts
}

export const FLOORS = Object.freeze({
  workstation: Object.freeze({
    id: 'workstation', name: 'Workstation floor', parts: workstationParts(),
    labels: Object.freeze([
      Object.freeze({ text: 'YOUR WORKSTATION', sub: 'one big room, no barriers', pos: Object.freeze([-4, 4.2, -26]), size: Object.freeze([4.6, 1.2]), rotY: 0 }),
      Object.freeze({ text: 'CEO OFFICE', sub: 'straight ahead', pos: Object.freeze([0, 6, -49.4]), size: Object.freeze([6, 1.4]), rotY: 0 }),
      Object.freeze({ text: 'LOBBY', sub: 'elevator', pos: Object.freeze([0, 6, -4.6]), size: Object.freeze([5, 1.2]), rotY: Math.PI })
    ]),
    targets: Object.freeze([
      T('workstation', 'My workstation', 'workstation', [-4, 2, -26], 2.4, 'ws'),
      T('ceodoor', "CEO's office", 'ceo', [0, 3, -49.3], 2.6, 'door'),
      T('liftback', 'Back to the lobby', 'lobby', [0, 3, -4.9], 2.4, 'lift')
    ]),
    nodes: Object.freeze({ lift: [0, -7.2], spawn: [0, -9], aisle: [0, -26], ws: [-1.8, -26], door: [0, -46.5] }),
    edges: Object.freeze([['lift', 'spawn'], ['spawn', 'aisle'], ['aisle', 'ws'], ['aisle', 'door']]),
    bounds: Object.freeze({ minX: -24, maxX: 24, minZ: -50, maxZ: -4, maxY: 12 }),
    spawn: Object.freeze({ pos: Object.freeze([0, 2.5, -9]), look: Object.freeze([0, 3, -30]), orbitTarget: Object.freeze([0, 2.5, -19]) }),
    destinations: Object.freeze([['workstation', 'My workstation'], ['ceodoor', "CEO's office"], ['liftback', 'Back to the lobby']]),
    blockers: Object.freeze(['desk', 'deskMine'])   // part ids (prefix match) that stop you below head height
  }),
  ceo: Object.freeze({
    id: 'ceo', name: "CEO's office", parts: ceoParts(),
    labels: Object.freeze([
      Object.freeze({ text: 'OMNIMUS', sub: 'the lab', pos: Object.freeze([10, 6.6, -43.4]), size: Object.freeze([4.4, 1.2]), rotY: 0 }),
      Object.freeze({ text: 'WORKSTATION FLOOR', sub: '', pos: Object.freeze([0, 5.8, -4.6]), size: Object.freeze([5.6, 1]), rotY: Math.PI })
    ]),
    targets: Object.freeze([
      T('ceo', 'The CEO', 'ceo', [0, 2.8, -36], 2.4, 'front'),
      T('omnidoor', 'Omnimus', 'omnimus', [10, 3, -43.2], 2.8, 'omni'),
      T('ceoback', 'Back to the workstation', 'back', [0, 3, -4.9], 2.4, 'spawn')
    ]),
    nodes: Object.freeze({ spawn: [0, -8], front: [0, -26.5], side: [8, -27], omni: [10, -40] }),
    edges: Object.freeze([['spawn', 'front'], ['front', 'side'], ['side', 'omni']]),
    bounds: Object.freeze({ minX: -16, maxX: 16, minZ: -44, maxZ: -4, maxY: 12 }),
    spawn: Object.freeze({ pos: Object.freeze([0, 2.5, -8]), look: Object.freeze([0, 3, -30]), orbitTarget: Object.freeze([0, 2.5, -18]) }),
    figure: Object.freeze({ pos: Object.freeze([0, 2.8, -36]), radius: 1.9 }),
    destinations: Object.freeze([['ceo', 'The CEO'], ['omnidoor', 'Omnimus'], ['ceoback', 'Back to the workstation']]),
    blockers: Object.freeze(['deskCeo', 'shelf'])
  })
})
export const FLOOR_IDS = Object.freeze(Object.keys(FLOORS))
export const isFloor = (id) => FLOOR_IDS.includes(id)
/** The places that use the pad, the walking map and the receiver: the lobby and every floor. */
export const isPlace = (id) => id === 'lobby' || isFloor(id)
export const floorTarget = (floor, id) => (FLOORS[floor] ? FLOORS[floor].targets.find(t => t.id === id) || null : null)

/** What the elevator makes of the three steps, in order. */
export const JOURNEY = Object.freeze(['workstation', 'ceo', 'omnimus'])
/** The target to lock on first on a floor, given which steps are done. */
export function nextTarget (floor, steps) {
  const done = new Set(Array.isArray(steps) ? steps : [])
  if (floor === 'workstation') return done.has('workstation') ? 'ceodoor' : 'workstation'
  if (floor === 'ceo') return done.has('ceo') ? 'omnidoor' : 'ceo'
  return null
}

/** Boxes that stop a body on a floor: the parts named in `blockers`, grown by the body's width, up to 3.4 (above eye height: fly higher to pass over). */
export function blockBoxes (floor, grow = 0.45) {
  const f = FLOORS[floor]; if (!f) return []
  return f.parts.filter(p => f.blockers.some(b => p.id.startsWith(b)) && !p.id.startsWith('screen') && !p.id.startsWith('deskCeoTop')).map(p => { const b = partBox(p); return { minX: b.minX - grow, maxX: b.maxX + grow, minZ: b.minZ - grow, maxZ: b.maxZ + grow, maxY: 3.4 } })
}

/** Keep a camera move inside a floor: clamp to the bounds and slide out of any blocking box (low only; fly over). Returns { x, y, z, hit }. */
export function constrainFloor (floor, prev, next) {
  const f = FLOORS[floor]; let { x, y, z } = next, hit = null
  if (!f || ![x, y, z].every(Number.isFinite)) return { x: prev ? prev.x : 0, y: prev ? prev.y : 2.5, z: prev ? prev.z : 0, hit: 'bounds' }
  const b = f.bounds, M = 0.5, cl = (v, lo, hi) => Math.min(hi, Math.max(lo, v))
  const bx = cl(x, b.minX + M, b.maxX - M), bz = cl(z, b.minZ + M, b.maxZ - M), by = cl(y, 0.6, b.maxY - 0.3)
  if (bx !== x || bz !== z || by !== y) hit = 'bounds'
  x = bx; y = by; z = bz
  for (const box of blockBoxes(floor)) {
    if (y >= box.maxY || x <= box.minX || x >= box.maxX || z <= box.minZ || z >= box.maxZ) continue
    const out = [[x - box.minX, 'l'], [box.maxX - x, 'r'], [z - box.minZ, 'f'], [box.maxZ - z, 'n']].sort((p, q) => p[0] - q[0])[0][1]
    if (out === 'l') x = box.minX; else if (out === 'r') x = box.maxX; else if (out === 'f') z = box.minZ; else z = box.maxZ
    hit = hit || 'desk'
  }
  return { x, y, z, hit }
}

/** Tooth emitters for a floor: what the pad can sense. Everything on the floors is for Members (level 2), except the way back. */
export function floorEmitters (floor) {
  const f = FLOORS[floor]; if (!f) return []
  const type = { workstation: 'identity', ceodoor: 'space', liftback: 'space', ceo: 'identity', omnidoor: 'space', ceoback: 'space' }
  return f.targets.map(t => ({ id: t.id, label: t.label, type: type[t.id] || 'information', pos: [t.pos[0], t.pos[1], t.pos[2]], range: 60, needs: 0 }))
}
