/**
 * utils/OmniLobbyModel.js - the layout of the OmniStarCorp lobby (V325). Pure: no DOM, no Three, no clock, no randomness.
 *
 * The lobby is built from code only: a list of primitive PARTS (box, cylinder, sphere), each with a position, a size and a material key.
 * modules/OmniLobby.js turns the list into meshes (merged per material, so the whole room is a handful of draw calls).
 * Units are the app's own: the visitor's eye is 2.5 units high, the room is 40 wide and 48 deep and 14 high.
 *
 * The fall lands on SPAWN (0, 2.5, -20) looking toward -Z, so the room is laid out around that: the reception desk ahead, the elevators on the
 * far wall, benches on the sides. The roof is open over the middle (ribs only at the sides) because the camera falls through it from far above:
 * FALL_CORRIDOR is kept clear and a test checks that nothing crosses it.
 */

export const SPAWN = Object.freeze({ pos: Object.freeze([0, 2.5, -20]), look: Object.freeze([0, 2.5, -21]), orbitTarget: Object.freeze([0, 2.5, -30]) })
export const BOUNDS = Object.freeze({ minX: -20.5, maxX: 20.5, minZ: -52.6, maxZ: -4, maxY: 15 })
/** The straight line the camera falls along into the spawn: nothing may stand in it above eye height. */
export const FALL_CORRIDOR = Object.freeze({ minX: -1.6, maxX: 1.6, minZ: -21.6, maxZ: -18.4, minY: 3 })

/** Materials by key: pale colours (the scene has no lights, so these are flat), a few glowing strips, glass. `edges` draws a thin ink line along sharp edges. */
export const MATERIALS = Object.freeze({
  floor:    Object.freeze({ color: 0xeceef2, opacity: 1, edges: false }),
  wall:     Object.freeze({ color: 0xdfe3ea, opacity: 1, edges: true }),
  glass:    Object.freeze({ color: 0xcfe6f2, opacity: 0.16, edges: false }),
  column:   Object.freeze({ color: 0xf4f5f8, opacity: 1, edges: true }),
  trim:     Object.freeze({ color: 0xd8b45a, opacity: 1, edges: false }),
  desk:     Object.freeze({ color: 0xe8e4dc, opacity: 1, edges: true }),
  elevator: Object.freeze({ color: 0xc9ced8, opacity: 1, edges: true }),
  light:    Object.freeze({ color: 0xffffff, opacity: 1, edges: false }),
  bench:    Object.freeze({ color: 0xcfd4dd, opacity: 1, edges: true }),
  figure:   Object.freeze({ color: 0x3a3f4d, opacity: 1, edges: false }),
  panel:    Object.freeze({ color: 0xf7f8fa, opacity: 1, edges: true }),
  sign:     Object.freeze({ color: 0x2a2d36, opacity: 1, edges: false })
})
export const MATERIAL_KEYS = Object.freeze(Object.keys(MATERIALS))
export const SHAPES = Object.freeze(['box', 'cyl', 'sphere'])

/** V331: the fountain: its centre (x, z), the basin radius, and the height up to which it blocks you (fly over it). */
export const FOUNTAIN = Object.freeze({ pos: Object.freeze([7, -13]), radius: 1.9, top: 3.4, jetY: 2.1 })
const P = (id, shape, pos, size, mat) => Object.freeze({ id, shape, pos: Object.freeze(pos), size: Object.freeze(size), mat })

/**
 * The lobby, part by part (LAYOUT V2, V326). Standing at the spawn and facing 12 o'clock (toward -Z):
 *   10 o'clock  the reception desk and the receptionist (about 12 units away, left of the aisle, never in the way)
 *   12 o'clock  the badge gates across the aisle, and the elevators and the logo behind them
 *   3 o'clock   the feed: a wall of plane panels along the right glass wall
 * Order is fixed and ids are unique.
 */
export function buildLayout (opts = {}) {
  const parts = [], city = opts.city !== false   // V337: the door to OmniCity (left out on a guest-only client site)
  parts.push(P('floor', 'box', [0, -0.06, -28], [40, 0.2, 48], 'floor'))
  for (let i = 0; i < 8; i++) parts.push(P('rung' + i, 'box', [0, 0.05, -8 - i * 3.4], [26 - i * 2.2, 0.02, 0.18], 'light'))   // light rungs that narrow toward the gates, like an arrow on the floor

  parts.push(P('backWall', 'box', [0, 7.5, -52.3], [40, 15, 0.6], 'wall'))
  for (const [i, x] of [-8, 0, 8].entries()) {
    parts.push(P('elevatorFrame' + i, 'box', [x, 3.45, -51.95], [3.9, 6.9, 0.2], 'trim'))
    parts.push(P('elevatorDoor' + i, 'box', [x, 3.2, -51.8], [3.2, 6.4, 0.3], 'elevator'))
    parts.push(P('elevatorLight' + i, 'box', [x, 7.2, -51.8], [1.2, 0.12, 0.1], 'light'))
  }
  if (city) {   // V337: behind the spawn, the way out to OmniCity
    parts.push(P('cityWall', 'box', [0, 7.5, -4.3], [40, 15, 0.6], 'wall'))
    parts.push(P('cityDoorFrame', 'box', [0, 3.45, -4.62], [5.2, 6.9, 0.2], 'trim'))
    parts.push(P('cityDoor', 'box', [0, 3.2, -4.75], [4.4, 6.4, 0.3], 'light'))
    parts.push(P('citySign', 'box', [0, 8.2, -4.62], [9, 1.6, 0.2], 'sign'))
  }
  parts.push(P('sign', 'box', [0, 10.8, -51.9], [14, 2.2, 0.2], 'sign'))

  for (const [i, x] of [-20, 20].entries()) {
    parts.push(P('sideGlass' + i, 'box', [x, 7, -28], [0.15, 12, 48], 'glass'))
    parts.push(P('sideBase' + i, 'box', [x, 0.5, -28], [0.5, 1, 48], 'wall'))
  }

  let c = 0
  for (const x of [-14.5, 14.5]) for (const z of [-12, -24, -40, -47]) {
    parts.push(P('column' + c, 'cyl', [x, 7, z], [0.7, 14], 'column'))
    parts.push(P('columnFoot' + c, 'cyl', [x, 0.2, z], [0.95, 0.32], 'trim'))
    parts.push(P('columnTop' + c, 'cyl', [x, 13.85, z], [0.95, 0.32], 'trim'))
    c++
  }

  for (const [i, x] of [-16, -10, -5, 5, 10, 16].entries()) {
    parts.push(P('rib' + i, 'box', [x, 14.4, -28], [0.5, 0.4, 44], 'wall'))
    parts.push(P('ribLight' + i, 'box', [x, 14.15, -28], [0.2, 0.1, 44], 'light'))
  }

  // 10 o'clock: reception
  parts.push(P('desk', 'box', [-10.4, 0.84, -26], [5.4, 1.6, 2.2], 'desk'))
  parts.push(P('deskTop', 'box', [-10.4, 1.7, -26], [5.8, 0.2, 2.6], 'trim'))
  parts.push(P('deskLight', 'box', [-10.4, 0.7, -24.85], [4.4, 0.15, 0.1], 'light'))
  // V329: there is no body geometry. The receptionist is one large circle (a full-body picture or video, modules/OmniLobby.js) standing behind the desk.

  // 12 o'clock: the gates (three lanes between four pillars), glass walls to each side, a strip of light on the floor
  for (const [i, x] of [-6, -2, 2, 6].entries()) {
    parts.push(P('gatePillar' + i, 'box', [x, 1.5, -34], [0.5, 3, 0.5], 'elevator'))
    parts.push(P('gateReader' + i, 'box', [x, 3.1, -34], [0.2, 0.12, 0.2], 'light'))
  }
  for (const [i, x] of [-4, 0, 4].entries()) parts.push(P('gateBeam' + i, 'box', [x, 2.2, -34], [3.4, 0.08, 0.08], 'light'))
  for (const [i, x] of [-13.15, 13.15].entries()) {
    parts.push(P('gateGlass' + i, 'box', [x, 1.75, -34], [13.7, 3.5, 0.15], 'glass'))
    parts.push(P('gateBase' + i, 'box', [x, 0.5, -34], [13.7, 1, 0.4], 'wall'))
  }
  parts.push(P('gateFloor', 'box', [0, 0.05, -34], [12, 0.02, 0.3], 'light'))

  // 3 o'clock: the feed wall, five plane panels on the right glass wall
  for (let i = 0; i < 5; i++) parts.push(P('feed' + i, 'box', [19.5, 5, -10 - i * 4.8], [0.12, 4, 4.4], 'panel'))

  // V331: the fountain, left of the feed wall's aisle: a low basin, a pillar and a bowl (the water is drawn in modules/OmniLobby.js)
  parts.push(P('fountainBasin', 'cyl', [FOUNTAIN.pos[0], 0.3, FOUNTAIN.pos[1]], [FOUNTAIN.radius, 0.6], 'bench'))
  parts.push(P('fountainPillar', 'cyl', [FOUNTAIN.pos[0], 1.1, FOUNTAIN.pos[1]], [0.3, 1.8], 'bench'))
  parts.push(P('fountainBowl', 'cyl', [FOUNTAIN.pos[0], 2.0, FOUNTAIN.pos[1]], [0.75, 0.22], 'trim'))

  let b = 0
  for (const [x, z] of [[-14, -12], [14, -12], [14, -30]]) { parts.push(P('bench' + b, 'box', [x, 0.4, z], [1.4, 0.7, 5], 'bench')); b++ }
  return parts
}

/**
 * Things you can lock onto and be walked to. `pos` is the centre of the lock (the ring circles it), `r` the tap and ring size,
 * `stand` the route node you are walked to. group is what the OmniPad lists.
 */
export const TARGETS = Object.freeze([
  Object.freeze({ id: 'receptionist', label: 'Reception', group: 'reception', pos: Object.freeze([-10.4, 2.4, -28.4]), r: 1.5, stand: 'reception' }),
  Object.freeze({ id: 'gate0', label: 'Gate 1', group: 'gates', pos: Object.freeze([-4, 1.6, -34]), r: 1.5, stand: 'gate0' }),
  Object.freeze({ id: 'gate1', label: 'Gate 2', group: 'gates', pos: Object.freeze([0, 1.6, -34]), r: 1.5, stand: 'gate1' }),
  Object.freeze({ id: 'gate2', label: 'Gate 3', group: 'gates', pos: Object.freeze([4, 1.6, -34]), r: 1.5, stand: 'gate2' }),
  Object.freeze({ id: 'elevator0', label: 'Elevator 1', group: 'elevators', pos: Object.freeze([-8, 3.2, -51.8]), r: 2.2, stand: 'elev0' }),
  Object.freeze({ id: 'elevator1', label: 'Elevator 2', group: 'elevators', pos: Object.freeze([0, 3.2, -51.8]), r: 2.2, stand: 'elev1' }),
  Object.freeze({ id: 'elevator2', label: 'Elevator 3', group: 'elevators', pos: Object.freeze([8, 3.2, -51.8]), r: 2.2, stand: 'elev2' }),
  Object.freeze({ id: 'citydoor', label: 'OmniCity (door)', group: 'city', pos: Object.freeze([0, 3.2, -4.75]), r: 2.4, stand: 'citydoor' }),
  Object.freeze({ id: 'feed', label: 'Feed', group: 'feed', pos: Object.freeze([19.2, 4.6, -20]), r: 3, stand: 'feed' })
])
/** What the OmniPad offers first: one target per group. */
export const PAD_DESTINATIONS = Object.freeze([['receptionist', 'Reception'], ['gate1', 'Gates'], ['elevator1', 'Elevators'], ['feed', 'Feed'], ['citydoor', 'OmniCity']])
export const targetById = (id) => TARGETS.find(t => t.id === id) || null

/** The floor route map: waypoints (x, z) and edges. An edge marked gate only counts when the gates are open (utils/OmniRouteModel.js). */
export const ROUTE_NODES = Object.freeze({
  spawn: [0, -20], citydoor: [0, -8], reception: [-8.6, -22.8], aisle: [0, -27], feed: [14.5, -20],
  gate0: [-4, -31.5], gate1: [0, -31.5], gate2: [4, -31.5],
  pass0: [-4, -37], pass1: [0, -37], pass2: [4, -37],
  elev0: [-8, -47], elev1: [0, -47], elev2: [8, -47]
})
export const ROUTE_EDGES = Object.freeze([
  ['spawn', 'reception'], ['spawn', 'citydoor'], ['spawn', 'aisle'], ['spawn', 'feed'], ['aisle', 'reception'],
  ['aisle', 'gate0'], ['aisle', 'gate1'], ['aisle', 'gate2'],
  ['gate0', 'pass0', { gate: true }], ['gate1', 'pass1', { gate: true }], ['gate2', 'pass2', { gate: true }],
  ['pass0', 'pass1'], ['pass1', 'pass2'], ['pass0', 'elev0'], ['pass1', 'elev1'], ['pass2', 'elev2']
])

/** The axis-aligned box a part fills: { minX, maxX, minY, maxY, minZ, maxZ }. */
export function partBox (p) {
  const [x, y, z] = p.pos
  if (p.shape === 'box') { const [w, h, d] = p.size; return { minX: x - w / 2, maxX: x + w / 2, minY: y - h / 2, maxY: y + h / 2, minZ: z - d / 2, maxZ: z + d / 2 } }
  if (p.shape === 'cyl') { const [r, h] = p.size; return { minX: x - r, maxX: x + r, minY: y - h / 2, maxY: y + h / 2, minZ: z - r, maxZ: z + r } }
  const [r] = p.size; return { minX: x - r, maxX: x + r, minY: y - r, maxY: y + r, minZ: z - r, maxZ: z + r }
}

export const boxesOverlap = (a, b) => a.minX < b.maxX && a.maxX > b.minX && a.minY < b.maxY && a.maxY > b.minY && a.minZ < b.maxZ && a.maxZ > b.minZ

/** Parts that stand in the fall corridor above eye height (must be empty, or the fall would go through them). */
export function blockingFall (parts) {
  const corridor = { minX: FALL_CORRIDOR.minX, maxX: FALL_CORRIDOR.maxX, minZ: FALL_CORRIDOR.minZ, maxZ: FALL_CORRIDOR.maxZ, minY: FALL_CORRIDOR.minY, maxY: 1e9 }
  return parts.filter(p => p.mat !== 'glass' && boxesOverlap(partBox(p), corridor)).map(p => p.id)
}

/** Parts the visitor's eye would sit inside at the spawn (must be empty). */
export function insideAtSpawn (parts) {
  const [x, y, z] = SPAWN.pos, eye = { minX: x - 0.3, maxX: x + 0.3, minY: y - 0.3, maxY: y + 0.3, minZ: z - 0.3, maxZ: z + 0.3 }
  return parts.filter(p => p.mat !== 'glass' && boxesOverlap(partBox(p), eye)).map(p => p.id)
}

/** The parts grouped by material key: { mat: [parts] }, for merging. */
export function groupByMaterial (parts) {
  const out = {}
  for (const p of parts) (out[p.mat] || (out[p.mat] = [])).push(p)
  return out
}

/** A checked summary used by tests and by `Omni Context where`: counts and any problems. */
export function checkLayout (parts) {
  const problems = [], ids = new Set()
  for (const p of parts) {
    if (ids.has(p.id)) problems.push('duplicate id ' + p.id); ids.add(p.id)
    if (!SHAPES.includes(p.shape)) problems.push(p.id + ': bad shape')
    if (!MATERIALS[p.mat]) problems.push(p.id + ': bad material')
    if (![...p.pos, ...p.size].every(Number.isFinite)) problems.push(p.id + ': not a number')
    const b = partBox(p)
    if (b.minX < BOUNDS.minX || b.maxX > BOUNDS.maxX || b.minZ < BOUNDS.minZ || b.maxZ > BOUNDS.maxZ || b.maxY > BOUNDS.maxY) problems.push(p.id + ': outside the room')
  }
  return problems
}

/** The receptionist's circle: centre and radius (it stands behind the desk, bottom edge about knee height). */
export const FIGURE = Object.freeze({ pos: Object.freeze([-10.4, 2.1, -28.4]), radius: 1.65 })

/**
 * Walls you cannot walk through (V329). constrain(prev, next, { gatesOpen }) returns { x, y, z, hit } where hit is null or what stopped you:
 * 'bounds' (the room), 'gate' (the gate line: closed gates stop everyone, open gates let you through the three lanes only), 'column'.
 * Pure: it never moves anything itself, the lobby module applies the answer. Above the gates (y over GATE.top) you may fly over.
 */
export const GATE = Object.freeze({ z: -34, half: 0.45, top: 3.8, lanes: Object.freeze([-4, 0, 4]), laneHalf: 1.4 })
export const COLUMN_XZ = Object.freeze([[-14.5, -12], [14.5, -12], [-14.5, -24], [14.5, -24], [-14.5, -40], [14.5, -40], [-14.5, -47], [14.5, -47]])
const COLUMN_R = 1.35   // the column's radius plus a body's width
const MARGIN = 0.4
export const insideRoom = (p) => p.x > BOUNDS.minX - 1 && p.x < BOUNDS.maxX + 1 && p.z > BOUNDS.minZ - 1 && p.z < BOUNDS.maxZ + 1 && p.y > -1 && p.y < BOUNDS.maxY + 1
export function constrain (prev, next, opts = {}) {
  let { x, y, z } = next, hit = null
  if (![x, y, z].every(Number.isFinite)) return { x: prev.x, y: prev.y, z: prev.z, hit: 'bounds' }
  const cl = (v, lo, hi) => Math.min(hi, Math.max(lo, v))
  const bx = cl(x, BOUNDS.minX + MARGIN, BOUNDS.maxX - MARGIN), bz = cl(z, BOUNDS.minZ + MARGIN, BOUNDS.maxZ - MARGIN), by = cl(y, 0.6, BOUNDS.maxY - 0.2)
  if (bx !== x || bz !== z || by !== y) hit = 'bounds'
  x = bx; z = bz; y = by
  if (prev && Number.isFinite(prev.z) && y < GATE.top) {
    const a = prev.z - GATE.z, b = z - GATE.z, crosses = a * b < 0 || Math.abs(b) < GATE.half
    if (crosses) {
      const t = a === b ? 0 : a / (a - b), xAt = prev.x + (x - prev.x) * Math.min(1, Math.max(0, t))
      const lane = GATE.lanes.some(l => Math.abs(xAt - l) <= GATE.laneHalf && Math.abs(x - l) <= GATE.laneHalf + 0.2)
      if (!(opts.gatesOpen && lane)) { z = GATE.z + (a >= 0 ? 1 : -1) * GATE.half; hit = 'gate' }
    }
  }
  for (const [cx, cz] of COLUMN_XZ) {
    const dx = x - cx, dz = z - cz, d = Math.hypot(dx, dz)
    if (d < COLUMN_R) { const k = d === 0 ? 1 : COLUMN_R / d; x = cx + (d === 0 ? COLUMN_R : dx * k); z = cz + (d === 0 ? 0 : dz * k); hit = hit || 'column' }
  }
  if (y < FOUNTAIN.top) {
    const dx = x - FOUNTAIN.pos[0], dz = z - FOUNTAIN.pos[1], d = Math.hypot(dx, dz), R = FOUNTAIN.radius + 0.5
    if (d < R) { const k = d === 0 ? 1 : R / d; x = FOUNTAIN.pos[0] + (d === 0 ? R : dx * k); z = FOUNTAIN.pos[1] + (d === 0 ? 0 : dz * k); hit = hit || 'fountain' }
  }
  return { x, y, z, hit }
}

/** The height band a walking body fills (knee to head, under the gate beams): solids in this band block the floor route. */
export const BODY = Object.freeze({ minY: 0.3, maxY: 2.0, radius: 0.35 })

/** Route nodes whose spot is inside a part the body would hit (must be empty). */
export function blockedNodes (parts, nodes = ROUTE_NODES) {
  const bad = []
  for (const id of Object.keys(nodes)) {
    const [x, z] = nodes[id], body = { minX: x - BODY.radius, maxX: x + BODY.radius, minY: BODY.minY, maxY: BODY.maxY, minZ: z - BODY.radius, maxZ: z + BODY.radius }
    if (parts.some(p => p.id !== 'floor' && !p.id.startsWith('rung') && !p.id.startsWith('gateFloor') && p.mat !== 'light' && boxesOverlap(partBox(p), body))) bad.push(id)
  }
  return bad
}
/** Route edges (not gate edges: those pass through the gate lanes on purpose) that walk through a part (must be empty). */
export function blockedEdges (parts, nodes = ROUTE_NODES, edges = ROUTE_EDGES) {
  const bad = []
  for (const [a, b, o] of edges) {
    if (o && o.gate) continue
    const A = nodes[a], B = nodes[b], n = Math.ceil(Math.hypot(B[0] - A[0], B[1] - A[1]) / 0.25)
    let hit = false
    for (let i = 0; i <= n && !hit; i++) {
      const t = i / n, x = A[0] + (B[0] - A[0]) * t, z = A[1] + (B[1] - A[1]) * t, body = { minX: x - BODY.radius, maxX: x + BODY.radius, minY: BODY.minY, maxY: BODY.maxY, minZ: z - BODY.radius, maxZ: z + BODY.radius }
      hit = parts.some(p => p.id !== 'floor' && p.mat !== 'light' && boxesOverlap(partBox(p), body))
    }
    if (hit) bad.push(a + '-' + b)
  }
  return bad
}
