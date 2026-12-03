/**
 * utils/OmniContainerModel.js (V306) - the pure model of an OmniContainer: any space that has a definition, built from voxels.
 *
 *   A container is a block of voxel CELLS on a grid. Every cell has a role (wall, floor, glass, door); an empty cell is open. What is enclosed (empty cells sealed in by cells on every side) is the
 *   container's INTERIOR: that is the space it defines. Containers hold smaller containers: a child sits on its parent's grid at a whole-cell offset and has finer cells (k = 1, 2, 4 or 8 times finer).
 *   The unit grid is the voxel system's own: a cell is ROOM_SIZE / unit world units, so a container lines up with the voxel rooms (unit 1 = a whole room, 4 = quarter rooms, ...).
 *   No physics: nothing falls or collides on its own. The rules are occupancy rules: a child must fit (inside the parent's bounds, not in a parent cell, not in a sibling's cells), and probe() says what is at a point.
 *
 *   data.container = { v, name, unit, look, preset, edited, size:[w,h,d], cells:[[x,y,z,role]...], doors:{"x,y,z":{name,link}}, children:[{id,name,k,offset:[x,y,z],container}] }
 *   Coordinates are cells from the low corner. In the world a container's node sits at the middle of its footprint on its floor level: cell (x,y,z) has its low corner at ((x - w/2) * s, y * s, (z - d/2) * s), s = cell size.
 *   Hostile-input safe and idempotent; nothing random, no clock, no page, no three.
 */
import { ROOM_SIZE } from './OmniVoxelGrid.js'

export const CONTAINER_VERSION = 1
export const UNITS = Object.freeze([1, 2, 4, 8, 16])
export const KS = Object.freeze([1, 2, 4, 8])
export const ROLES = Object.freeze(['wall', 'floor', 'glass', 'door'])
export const ROLE_INFO = Object.freeze({
  wall: { label: 'Wall', summary: 'A solid cell: wall, pillar, roof.', glyph: '■' },
  floor: { label: 'Floor', summary: 'A slab you stand on.', glyph: '▬' },
  glass: { label: 'Glass', summary: 'A see-through cell: a pane or a shell.', glyph: '□' },
  door: { label: 'Door', summary: 'An opening that can lead somewhere (a map, a node).', glyph: '▤' }
})
export const LOOKS = Object.freeze({ tron: { label: 'Tron', depthColors: ['#33e0ff', '#ff8a2a', '#ff4dd2', '#8dff5a'], body: '#05080f', door: '#ffb340', glass: '#bff6ff' } })
export const LOOK_NAMES = Object.freeze(Object.keys(LOOKS))
export const PRESET_NAMES = Object.freeze(['room', 'hall', 'apartment', 'tower', 'dome', 'ring', 'pavilion', 'orbHouse', 'blank'])
export const PRESET_INFO = Object.freeze({
  room: { label: 'Room', glyph: '▣', summary: 'Four walls, a floor, a roof, a door and two windows.' },
  hall: { label: 'Hall', glyph: '▤', summary: 'A big room with pillars and a wide door.' },
  apartment: { label: 'Apartment', glyph: '▦', summary: 'Rooms in a row with doors between them and a glass pane each.' },
  tower: { label: 'Tower', glyph: '▲', summary: 'Floors stacked up, a glass skin, a door at the bottom.' },
  dome: { label: 'Dome', glyph: '◖', summary: 'A glass sphere you can stand in, with a floor and a door.' },
  ring: { label: 'Ring', glyph: '○', summary: 'A hollow ring like a station, tube walls of glass.' },
  pavilion: { label: 'Pavilion', glyph: '⌂', summary: 'A roof on pillars over a slab: open on every side.' },
  orbHouse: { label: 'Orb house', glyph: '◉', summary: 'A building inside a glass sphere (a container inside a container).' },
  blank: { label: 'Blank', glyph: '▢', summary: 'An empty block to build in cell by cell.' }
})
export const LIMITS = Object.freeze({ side: 64, cells: 4096, totalCells: 6000, doors: 64, children: 16, depth: 3, name: 40, rawScan: 20000, offset: [0, 63], maxUnit: 16 })

const BAD = new Set(['__proto__', 'constructor', 'prototype'])
const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v)
const own = (o, k) => (isObj(o) && !BAD.has(k) && Object.prototype.hasOwnProperty.call(o, k) ? o[k] : undefined)
const num = (v, d) => { const n = typeof v === 'number' ? v : (typeof v === 'string' && v.trim() !== '' ? Number(v) : NaN); return Number.isFinite(n) ? n : d }
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v))
const int = (v, lo, hi, d) => Math.round(clamp(num(v, d), lo, hi))
const clip = (t, n) => String(t ?? '').replace(/[\u0000-\u001f\u007f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n)
const okId = (v) => typeof v === 'string' && /^[\w-]{1,24}$/.test(v) && !BAD.has(v)
const okNodeId = (v) => typeof v === 'string' && /^[\w-]{1,64}$/.test(v) && !BAD.has(v)
const inEnum = (v, list, d) => (typeof v === 'string' && list.includes(v) ? v : d)
const key = (x, y, z) => x + ',' + y + ',' + z
const roleOf = (v) => { if (typeof v === 'string') { const i = ROLES.indexOf(v); return i; } const n = num(v, -1); return Number.isInteger(n) && n >= 0 && n < ROLES.length ? n : -1 }
export const cellSize = (unit) => ROOM_SIZE / (UNITS.includes(unit) ? unit : 4)

export function sanitizeLink (raw) { const o = isObj(raw) ? raw : {}; const type = inEnum(own(o, 'type'), ['node', 'map'], ''); const ref = own(o, 'ref'); return type && okNodeId(ref) ? { type, ref } : { type: '', ref: '' } }

// ── sanitize (recursive, with one budget for every cell in the whole tree) ──
function clean (raw, ctx) {
  const o = isObj(raw) ? raw : {}; const side = LIMITS.side; const map = new Map(); const rawCells = own(o, 'cells'); const cap = Math.min(LIMITS.cells, Math.max(0, ctx.budget.left))
  if (Array.isArray(rawCells)) {
    let scanned = 0
    for (const c of rawCells) {
      if (++scanned > LIMITS.rawScan) break; if (!Array.isArray(c) || c.length < 4) continue
      const x = num(c[0], NaN), y = num(c[1], NaN), z = num(c[2], NaN), r = roleOf(c[3]); if (![x, y, z].every(Number.isInteger) || r < 0 || x < 0 || y < 0 || z < 0 || x >= side || y >= side || z >= side) continue
      const k = key(x, y, z); if (!map.has(k) && map.size >= cap) continue; map.set(k, [x, y, z, r])
    }
  }
  ctx.budget.left -= map.size
  const declared = Array.isArray(own(o, 'size')) ? o.size : []; const size = [0, 1, 2].map(i => int(declared[i], 1, side, 4)); for (const c of map.values()) for (let i = 0; i < 3; i++) if (c[i] + 1 > size[i]) size[i] = c[i] + 1
  const cells = [...map.values()].sort((a, b) => a[1] - b[1] || a[2] - b[2] || a[0] - b[0])
  const doors = {}; const rd = own(o, 'doors'); let nd = 0
  if (isObj(rd)) for (const k of Object.keys(rd)) { if (nd >= LIMITS.doors) break; if (BAD.has(k)) continue; const m = /^(\d{1,2}),(\d{1,2}),(\d{1,2})$/.exec(k); if (!m) continue; const c = map.get(key(+m[1], +m[2], +m[3])); if (!c || c[3] !== 3) continue; const d = own(rd, k); doors[k] = { name: clip(own(d, 'name') ?? '', LIMITS.name), link: sanitizeLink(own(d, 'link')) }; nd++ }
  const children = []; const ids = new Set(); const rc = own(o, 'children')
  if (Array.isArray(rc) && ctx.depth < LIMITS.depth) for (const ch of rc) {
    if (children.length >= LIMITS.children || ctx.budget.left <= 0) break; if (!isObj(ch)) continue
    let k = int(own(ch, 'k'), 1, 8, 1); k = KS.includes(k) ? k : (k >= 8 ? 8 : k >= 4 ? 4 : k >= 2 ? 2 : 1); while (k > 1 && ctx.unit * k > LIMITS.maxUnit) k /= 2
    let id = okId(own(ch, 'id')) ? ch.id : ''; if (!id || ids.has(id)) { let n = children.length + 1; id = 'c' + n; while (ids.has(id)) id = 'c' + (++n) } ids.add(id)
    const off = Array.isArray(own(ch, 'offset')) ? ch.offset : []; const offset = [0, 1, 2].map(i => int(off[i], LIMITS.offset[0], LIMITS.offset[1], 0))
    const sub = clean(own(ch, 'container') ?? ch, { depth: ctx.depth + 1, unit: ctx.unit * k, budget: ctx.budget }); sub.name = clip(own(ch, 'name') ?? sub.name, LIMITS.name) || sub.name
    children.push({ id, name: sub.name, k, offset, container: sub })
  }
  const out = { v: CONTAINER_VERSION, name: clip(own(o, 'name') || 'Container', LIMITS.name) || 'Container', size, cells: cells, doors, children }
  return out
}
export function sanitizeContainer (raw) {
  const o = isObj(raw) ? raw : {}; const unit = UNITS.includes(num(own(o, 'unit'), 4)) ? num(own(o, 'unit'), 4) : 4; const budget = { left: LIMITS.totalCells }
  const c = clean(o, { depth: 0, unit, budget })
  return { v: c.v, name: c.name, unit, look: inEnum(own(o, 'look'), LOOK_NAMES, 'tron'), preset: inEnum(own(o, 'preset'), PRESET_NAMES, 'blank'), edited: own(o, 'edited') === true, solid: own(o, 'solid') !== false, size: c.size, cells: c.cells, doors: c.doors, children: c.children }
}
const stripRoot = (c) => ({ name: c.name, size: c.size, cells: c.cells, doors: c.doors, children: c.children })

// ── a builder for presets and edits ──
class Grid {
  constructor (c) { this.map = new Map(); for (const k of c?.cells ?? []) this.map.set(key(k[0], k[1], k[2]), k); this.size = c?.size ? c.size.slice() : [4, 4, 4] }
  set (x, y, z, r) { x = Math.round(x); y = Math.round(y); z = Math.round(z); if (x < 0 || y < 0 || z < 0 || x >= LIMITS.side || y >= LIMITS.side || z >= LIMITS.side) return; const k = key(x, y, z); if (r === null || r < 0) this.map.delete(k); else this.map.set(k, [x, y, z, r]) }
  box (x0, y0, z0, x1, y1, z1, r) { for (let y = Math.min(y0, y1); y <= Math.max(y0, y1); y++) for (let z = Math.min(z0, z1); z <= Math.max(z0, z1); z++) for (let x = Math.min(x0, x1); x <= Math.max(x0, x1); x++) this.set(x, y, z, r) }
  shell (x0, y0, z0, x1, y1, z1, r) { for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) if (x === x0 || x === x1 || y === y0 || y === y1 || z === z0 || z === z1) this.set(x, y, z, r) }
  out (extra = {}) { return { size: this.size, cells: [...this.map.values()], ...extra } }
}
const R = { wall: 0, floor: 1, glass: 2, door: 3 }

// ── presets ──
export function makePreset (name, opts = {}) {
  const o = isObj(opts) ? opts : {}; const p = inEnum(name, PRESET_NAMES, 'blank'); const unit = UNITS.includes(num(own(o, 'unit'), 4)) ? num(own(o, 'unit'), 4) : 4; const g = new Grid(null); const doors = {}
  const w = int(own(o, 'w'), 3, 40, p === 'hall' ? 16 : 8), h = int(own(o, 'h'), 3, 30, p === 'hall' ? 6 : 4), d = int(own(o, 'd'), 3, 40, p === 'hall' ? 10 : 8)
  const door = (x, y, z, n) => { g.set(x, y, z, R.door); doors[key(x, y, z)] = { name: n || 'Door', link: { type: '', ref: '' } } }
  let children = []
  const frontDoor = (x, ys, name) => { for (const y of ys) { let best = -1; for (let z = LIMITS.side - 1; z >= 0; z--) if (g.map.has(key(x, y, z))) { best = z; break } if (best >= 0) { g.set(x, y, best, R.door); doors[key(x, y, best)] = { name, link: { type: '', ref: '' } } } } }
  const room = (W, H, D, label) => { g.size = [W, H + 1, D]; g.box(0, 0, 0, W - 1, 0, D - 1, R.floor); g.shell(0, 1, 0, W - 1, H, D - 1, R.wall); g.box(1, 1, 1, W - 2, H - 1, D - 2, null); g.box(0, H, 0, W - 1, H, D - 1, R.floor); const cx = Math.floor(W / 2); door(cx, 1, D - 1, label || 'Door'); g.set(cx, 2, D - 1, R.door); doors[key(cx, 2, D - 1)] = { name: label || 'Door', link: { type: '', ref: '' } }; const wy = Math.min(H - 1, 2); g.set(0, wy, Math.floor(D / 2), R.glass); g.set(W - 1, wy, Math.floor(D / 2), R.glass) }
  if (p === 'room') room(w, h, d, 'Door')
  else if (p === 'hall') { room(w, h, d, 'Wide door'); for (let x = 3; x < w - 2; x += 4) for (let z = 3; z < d - 2; z += 4) g.box(x, 1, z, x, h - 1, z, R.wall); for (const x of [Math.floor(w / 2) - 1, Math.floor(w / 2) + 1]) for (const y of [1, 2]) door(x, y, d - 1, 'Wide door') }
  else if (p === 'apartment') {
    const n = int(own(o, 'rooms'), 1, 6, 3); const rw = 6; const W = n * rw + 1, H = 4, D = 8; g.size = [W, H + 1, D]; g.box(0, 0, 0, W - 1, 0, D - 1, R.floor); g.shell(0, 1, 0, W - 1, H, D - 1, R.wall); g.box(1, 1, 1, W - 2, H - 1, D - 2, null); g.box(0, H, 0, W - 1, H, D - 1, R.floor)
    for (let i = 1; i < n; i++) { const x = i * rw; g.box(x, 1, 1, x, H - 1, D - 2, R.wall); door(x, 1, 4, 'Room door ' + i); g.set(x, 2, 4, R.door); doors[key(x, 2, 4)] = { name: 'Room door ' + i, link: { type: '', ref: '' } } }
    for (let i = 0; i < n; i++) { const x = i * rw + 3; g.set(x, 2, 0, R.glass); g.set(x, 3, 0, R.glass) } door(3, 1, D - 1, 'Front door'); g.set(3, 2, D - 1, R.door); doors[key(3, 2, D - 1)] = { name: 'Front door', link: { type: '', ref: '' } }
  } else if (p === 'tower') {
    const f = int(own(o, 'floors'), 2, 12, 6); const W = 8, D = 8, H = f * 4; g.size = [W, H + 1, D]
    for (let i = 0; i <= f; i++) g.box(0, i * 4, 0, W - 1, i * 4, D - 1, R.floor)
    for (let y = 1; y < H; y++) { if (y % 4 === 0) continue; for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) if (x === 0 || x === W - 1 || z === 0 || z === D - 1) { const corner = (x === 0 || x === W - 1) && (z === 0 || z === D - 1); g.set(x, y, z, corner ? R.wall : R.glass) } }
    door(3, 1, D - 1, 'Lobby door'); g.set(3, 2, D - 1, R.door); doors[key(3, 2, D - 1)] = { name: 'Lobby door', link: { type: '', ref: '' } }; door(4, 1, D - 1, 'Lobby door'); g.set(4, 2, D - 1, R.door); doors[key(4, 2, D - 1)] = { name: 'Lobby door', link: { type: '', ref: '' } }
  } else if (p === 'dome' || p === 'orbHouse') {
    const r = int(own(o, 'r'), 3, 20, p === 'orbHouse' ? 10 : 8); const S = 2 * r + 1; g.size = [S, S, S]; const c = r
    for (let y = 0; y < S; y++) for (let z = 0; z < S; z++) for (let x = 0; x < S; x++) { const dd = Math.hypot(x - c, y - c, z - c); if (dd <= r + 0.5 && dd > r - 0.6) g.set(x, y, z, R.glass) }
    for (let z = 0; z < S; z++) for (let x = 0; x < S; x++) if (Math.hypot(x - c, z - c) <= r - 1) g.set(x, c, z, R.floor)
    frontDoor(c, [c + 1, c + 2], 'Dome door')
    if (p === 'orbHouse') { const ch = makePreset('room', { unit: unit * 2, w: 10, h: 5, d: 10 }); children = [{ id: 'c1', name: 'House', k: 2, offset: [c - 2, c + 1, c - 2], container: stripRoot(ch) }] }
  } else if (p === 'ring') {
    const Rr = int(own(o, 'r'), 5, 20, 10), t = 3; const S = 2 * (Rr + t) + 1; g.size = [S, 2 * t + 1, S]; const cx = Rr + t
    for (let y = 0; y <= 2 * t; y++) for (let z = 0; z < S; z++) for (let x = 0; x < S; x++) { const q = Math.hypot(Math.hypot(x - cx, z - cx) - Rr, y - t); if (q <= t + 0.5 && q > t - 0.6) g.set(x, y, z, y === 0 || y === 2 * t ? R.wall : R.glass) }
    frontDoor(cx, [t], 'Ring door')
  } else if (p === 'pavilion') {
    const W = int(own(o, 'w'), 4, 24, 8), D = int(own(o, 'd'), 4, 24, 8), H = int(own(o, 'h'), 3, 12, 5); g.size = [W, H + 1, D]; g.box(0, 0, 0, W - 1, 0, D - 1, R.floor); for (const [x, z] of [[1, 1], [W - 2, 1], [1, D - 2], [W - 2, D - 2]]) g.box(x, 1, z, x, H - 1, z, R.wall); g.box(0, H, 0, W - 1, H, D - 1, R.wall)
  } else { g.size = [int(own(o, 'w'), 1, 40, 8), int(own(o, 'h'), 1, 40, 4), int(own(o, 'd'), 1, 40, 8)] }
  return sanitizeContainer({ name: PRESET_INFO[p].label, unit, preset: p, size: g.size, cells: [...g.map.values()], doors, children, edited: false })
}

// ── reading ──
export const sizeWorld = (c) => { const s = cellSize(c.unit); return [c.size[0] * s, c.size[1] * s, c.size[2] * s] }
/** the world point (from the node, which is the middle of the footprint on the floor) of the low corner of a cell of the ROOT container */
export const cellCorner = (c, x, y, z) => { const s = cellSize(c.unit); return [(x - c.size[0] / 2) * s, y * s, (z - c.size[2] / 2) * s] }
const cellMap = (c) => { const m = new Map(); for (const k of c.cells) m.set(key(k[0], k[1], k[2]), k[3]); return m }
const cache = new WeakMap()
/** the set of empty cells that are sealed in by cells on every side (the container's interior); cells and doors all count as sealing */
export function enclosedOf (c) {
  if (!c || !Array.isArray(c.cells)) return new Set(); const hit = cache.get(c); if (hit) return hit
  const m = cellMap(c); const [W, H, D] = c.size; const outside = new Set(); const stack = [[-1, -1, -1]]; outside.add(key(-1, -1, -1)); const lim = [W, H, D]
  while (stack.length) { const [x, y, z] = stack.pop(); for (const [dx, dy, dz] of DIRS) { const nx = x + dx, ny = y + dy, nz = z + dz; if (nx < -1 || ny < -1 || nz < -1 || nx > lim[0] || ny > lim[1] || nz > lim[2]) continue; const k = key(nx, ny, nz); if (outside.has(k) || m.has(k)) continue; outside.add(k); stack.push([nx, ny, nz]) } }
  const inside = new Set(); for (let y = 0; y < H; y++) for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) { const k = key(x, y, z); if (!m.has(k) && !outside.has(k)) inside.add(k) }
  cache.set(c, inside); return inside
}
const DIRS = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]
export function statsOf (c0) {
  const c = sanitizeContainer(c0); const by = { wall: 0, floor: 0, glass: 0, door: 0 }; for (const k of c.cells) by[ROLES[k[3]]]++
  const s = cellSize(c.unit); const inside = enclosedOf(c).size; let kids = 0, total = c.cells.length; const walk = (list) => { for (const ch of list) { kids++; total += ch.container.cells.length; walk(ch.container.children) } }; walk(c.children)
  return { cells: c.cells.length, byRole: by, enclosed: inside, enclosedVolume: Math.round(inside * s ** 3), bounds: c.size.slice(), world: sizeWorld(c), unit: c.unit, cellSize: s, children: kids, totalCells: total, doors: Object.keys(c.doors).length }
}
export const describeContainer = (raw) => { const c = sanitizeContainer(raw); const s = statsOf(c); return `${c.name}: ${c.size.join(' by ')} cells (unit ${c.unit}, ${s.cellSize} per cell, ${s.world.map(v => Math.round(v * 10) / 10).join(' by ')} units), ${s.cells} cells, ${s.enclosed} enclosed, ${s.doors} door cells, ${s.children} inside` }
/** the whole tree of containers, flat: [{ path:[ids], name, depth, unit, cells, enclosed }] */
export function treeOf (c0) {
  const c = sanitizeContainer(c0); const out = []; const walk = (x, path, depth, unit, name) => { out.push({ path: path.slice(), name, depth, unit, cells: x.cells.length, enclosed: enclosedOf(x).size }); for (const ch of x.children) walk(ch.container, [...path, ch.id], depth + 1, unit * ch.k, ch.name) }; walk(c, [], 0, c.unit, c.name); return out
}
export const treeText = (c) => treeOf(c).map(n => '  '.repeat(n.depth) + n.name + (n.path.length ? ' (' + n.path.join('/') + ')' : '') + ': unit ' + n.unit + ', ' + n.cells + ' cells, ' + n.enclosed + ' enclosed').join('\n')

// ── editing (each returns { ok, container } or { ok:false, error }) ──
const fail = (error) => ({ ok: false, error })
const finish = (c, g, extra = {}) => ({ ok: true, container: sanitizeContainer({ ...c, ...extra, size: growSize(c.size, g), cells: [...g.map.values()], edited: true }) })
const growSize = (size, g) => { const s = size.slice(); for (const c of g.map.values()) for (let i = 0; i < 3; i++) if (c[i] + 1 > s[i]) s[i] = c[i] + 1; return s }
const cleanDoors = (c, g) => { const d = {}; for (const [k, v] of Object.entries(c.doors)) { const e = g.map.get(k); if (e && e[3] === 3) d[k] = v } return d }
const roleArg = (r) => { if (r === null || r === 'none' || r === 'air' || r === 'open') return null; const i = roleOf(r); return i }
/** put a role in one cell (role null clears it) */
export function setCell (c0, x, y, z, role) {
  const c = sanitizeContainer(c0); const r = roleArg(role); if (r !== null && r < 0) return fail('A cell role is one of: ' + ROLES.join(', ') + ' (or none).')
  const p = [x, y, z].map(Number); if (p.some(v => !Number.isInteger(v) || v < 0 || v >= LIMITS.side)) return fail('A cell is whole numbers from 0 to ' + (LIMITS.side - 1) + '.')
  const g = new Grid(c); if (r !== null && !g.map.has(key(...p)) && g.map.size >= LIMITS.cells) return fail('A container holds at most ' + LIMITS.cells + ' cells.'); g.set(p[0], p[1], p[2], r); const out = finish(c, g); if (out.ok) out.container.doors = cleanDoors({ doors: c.doors }, new Grid(out.container)); return out
}
/** fill a box of cells with a role, or clear it (role none) */
export function fillBox (c0, a, b, role) {
  const c = sanitizeContainer(c0); const r = roleArg(role); if (r !== null && r < 0) return fail('A cell role is one of: ' + ROLES.join(', ') + ' (or none).')
  const p = [...(a ?? []), ...(b ?? [])].map(Number); if (p.length !== 6 || p.some(v => !Number.isInteger(v) || v < 0 || v >= LIMITS.side)) return fail('A box is two corners of whole numbers from 0 to ' + (LIMITS.side - 1) + '.')
  const n = (Math.abs(p[0] - p[3]) + 1) * (Math.abs(p[1] - p[4]) + 1) * (Math.abs(p[2] - p[5]) + 1); if (n > 20000) return fail('That box is too big (' + n + ' cells).')
  const g = new Grid(c); g.box(p[0], p[1], p[2], p[3], p[4], p[5], r); if (g.map.size > LIMITS.cells) return fail('A container holds at most ' + LIMITS.cells + ' cells.')
  const out = finish(c, g); if (out.ok) out.container.doors = cleanDoors({ doors: c.doors }, new Grid(out.container)); return out
}
export function setDoor (c0, x, y, z, info = {}) {
  const c = sanitizeContainer(c0); const k = key(x, y, z); const cur = c.cells.find(e => key(e[0], e[1], e[2]) === k); if (!cur) return fail('There is no cell at ' + k + '; fill it with role door first.'); if (cur[3] !== 3) return fail('The cell at ' + k + ' is ' + ROLES[cur[3]] + ', not a door.')
  const doors = { ...c.doors, [k]: { name: clip(own(info, 'name') ?? c.doors[k]?.name ?? 'Door', LIMITS.name), link: own(info, 'link') !== undefined ? sanitizeLink(info.link) : (c.doors[k]?.link ?? { type: '', ref: '' }) } }
  return { ok: true, container: sanitizeContainer({ ...c, doors, edited: true }) }
}
export function setBasics (c0, patch = {}) { const c = sanitizeContainer(c0); const p = isObj(patch) ? patch : {}; const unit = own(p, 'unit') !== undefined ? num(p.unit, c.unit) : c.unit; if (!UNITS.includes(unit)) return fail('unit is one of: ' + UNITS.join(', ')); if (c.children.some(ch => unit * ch.k > LIMITS.maxUnit)) return fail('A child would be finer than 1/' + LIMITS.maxUnit + ' of a room; choose a coarser unit.'); return { ok: true, container: sanitizeContainer({ ...c, name: own(p, 'name') ?? c.name, unit, look: own(p, 'look') ?? c.look, solid: own(p, 'solid') !== undefined ? own(p, 'solid') !== false : c.solid, edited: true }) } }

// ── nested containers ──
const kidAt = (c, path) => { let cur = c; for (const id of path) { const ch = cur.children.find(x => x.id === id); if (!ch) return null; cur = ch.container } return cur }
const replaceAt = (root, path, fn) => { if (!path.length) return fn(root); const [id, ...rest] = path; const i = root.children.findIndex(x => x.id === id); if (i < 0) return null; const sub = replaceAt(root.children[i].container, rest, fn); if (!sub) return null; const children = root.children.slice(); children[i] = { ...children[i], container: sub }; return { ...root, children } }
const unitAt = (root, path) => { let u = root.unit; let cur = root; for (const id of path) { const ch = cur.children.find(x => x.id === id); if (!ch) return null; u *= ch.k; cur = ch.container } return u }
/** can `child` (k times finer) sit in `parent` at `offset` (parent cells)? { ok, inside, reason } */
export function checkFit (parent, child, k, offset, siblings = [], selfId = '') {
  const off = (offset ?? []).map(Number); if (off.length !== 3 || off.some(v => !Number.isInteger(v) || v < 0)) return { ok: false, reason: 'The offset is three whole numbers (cells of the parent), not below zero.' }
  if (!KS.includes(k)) return { ok: false, reason: 'k is one of: ' + KS.join(', ') }
  const span = child.size.map(s => Math.ceil(s / k)); for (let i = 0; i < 3; i++) if (off[i] + span[i] > parent.size[i]) return { ok: false, reason: 'It sticks out of the container (' + ['x', 'y', 'z'][i] + ').' }
  const pm = cellMap(parent); const inner = enclosedOf(parent); let inside = true
  for (const e of child.cells) { const px = off[0] + Math.floor(e[0] / k), py = off[1] + Math.floor(e[1] / k), pz = off[2] + Math.floor(e[2] / k); const kk = key(px, py, pz); if (pm.has(kk)) return { ok: false, reason: 'It is inside a ' + ROLES[pm.get(kk)] + ' cell of the container at ' + kk + '.' }; if (!inner.has(kk)) inside = false }
  for (const s of siblings) {
    if (s.id === selfId) continue; const ka = Math.min(k, s.k), kb = Math.max(k, s.k); const coarse = k <= s.k ? { off, k, cells: child.cells } : { off: s.offset, k: s.k, cells: s.container.cells }; const fine = k <= s.k ? { off: s.offset, k: s.k, cells: s.container.cells } : { off, k, cells: child.cells }; void ka
    const set = new Set(coarse.cells.map(e => key(coarse.off[0] * coarse.k + e[0], coarse.off[1] * coarse.k + e[1], coarse.off[2] * coarse.k + e[2]))); const ratio = kb / Math.min(k, s.k)
    for (const e of fine.cells) { if (set.has(key(Math.floor((fine.off[0] * fine.k + e[0]) / ratio), Math.floor((fine.off[1] * fine.k + e[1]) / ratio), Math.floor((fine.off[2] * fine.k + e[2]) / ratio)))) return { ok: false, reason: 'It overlaps ' + s.id + ' (' + s.name + ').' } }
  }
  return { ok: true, inside }
}
/** add a smaller container inside the container at `path` (list of child ids; [] = the top one). spec: { id, name, preset, w,h,d, k, offset, container } */
export function addChild (c0, path, spec = {}) {
  const c = sanitizeContainer(c0); const sp = isObj(spec) ? spec : {}; const target = kidAt(c, path); if (!target) return fail('There is no container at ' + (path.join('/') || 'the top') + '.')
  if (path.length + 1 > LIMITS.depth) return fail('Containers nest at most ' + LIMITS.depth + ' deep.'); if (target.children.length >= LIMITS.children) return fail('A container holds at most ' + LIMITS.children + ' containers.')
  const k = int(own(sp, 'k'), 1, 8, 1); if (!KS.includes(k)) return fail('k is one of: ' + KS.join(', ')); const pu = unitAt(c, path); if (pu * k > LIMITS.maxUnit) return fail('That would make cells finer than 1/' + LIMITS.maxUnit + ' of a room.')
  const child = own(sp, 'container') ? sanitizeContainer({ ...sp.container, unit: pu * k }) : makePreset(own(sp, 'preset') ?? 'room', { unit: pu * k, w: sp.w, h: sp.h, d: sp.d })
  const offset = Array.isArray(own(sp, 'offset')) ? sp.offset.map(Number) : [0, 0, 0]; const ids = new Set(target.children.map(x => x.id)); let id = okId(own(sp, 'id')) ? sp.id : ''; if (id && ids.has(id)) return fail('There is already a container called ' + id + ' here.'); if (!id) { let n = target.children.length + 1; id = 'c' + n; while (ids.has(id)) id = 'c' + (++n) }
  const fit = checkFit(target, child, k, offset, target.children); if (!fit.ok) return fail(fit.reason)
  const total = (x) => x.cells.length + x.children.reduce((s, ch) => s + total(ch.container), 0); if (total(c) + total(child) > LIMITS.totalCells) return fail('The whole tree holds at most ' + LIMITS.totalCells + ' cells.')
  const next = replaceAt(c, path, (t) => ({ ...t, children: [...t.children, { id, name: clip(own(sp, 'name') ?? child.name, LIMITS.name) || child.name, k, offset, container: stripRoot(child) }] }))
  return { ok: true, id, inside: fit.inside, container: sanitizeContainer({ ...next, edited: true }) }
}
export function moveChild (c0, path, id, offset) {
  const c = sanitizeContainer(c0); const t = kidAt(c, path); const ch = t?.children.find(x => x.id === id); if (!ch) return fail('There is no container ' + id + '.')
  const fit = checkFit(t, ch.container, ch.k, offset, t.children, id); if (!fit.ok) return fail(fit.reason)
  return { ok: true, inside: fit.inside, container: sanitizeContainer({ ...replaceAt(c, path, (x) => ({ ...x, children: x.children.map(y => (y.id === id ? { ...y, offset: offset.map(Number) } : y)) })), edited: true }) }
}
export function removeChild (c0, path, id) { const c = sanitizeContainer(c0); const t = kidAt(c, path); if (!t?.children.some(x => x.id === id)) return fail('There is no container ' + id + '.'); return { ok: true, container: sanitizeContainer({ ...replaceAt(c, path, (x) => ({ ...x, children: x.children.filter(y => y.id !== id) })), edited: true }) } }
export function renameChild (c0, path, id, name) { const c = sanitizeContainer(c0); const t = kidAt(c, path); if (!t?.children.some(x => x.id === id)) return fail('There is no container ' + id + '.'); return { ok: true, container: sanitizeContainer({ ...replaceAt(c, path, (x) => ({ ...x, children: x.children.map(y => (y.id === id ? { ...y, name: clip(name, LIMITS.name) || y.name, container: { ...y.container, name: clip(name, LIMITS.name) || y.name } } : y)) })), edited: true }) } }
/** edit the cells of a nested container (op: 'cell' | 'fill'), by path */
export function editInside (c0, path, op, ...args) {
  const c = sanitizeContainer(c0); if (!path.length) return fail('Use setCell/fillBox for the top container.'); const t = kidAt(c, path); if (!t) return fail('There is no container at ' + path.join('/') + '.')
  const r = op === 'fill' ? fillBox({ ...t, unit: 4 }, ...args) : setCell({ ...t, unit: 4 }, ...args); if (!r.ok) return r
  const sub = { ...r.container }; const next = replaceAt(c, path, () => stripRoot({ ...sub, children: sub.children })); return { ok: true, container: sanitizeContainer({ ...next, edited: true }) }
}

// ── points in a container ──
/** what is at a point (node-local world units)? { hit, role, path, cell } follows children down to the finest container that holds it */
export function probe (c0, p) {
  const c = sanitizeContainer(c0); const v = Array.isArray(p) ? p.map(Number) : []; if (v.length !== 3 || v.some(x => !Number.isFinite(x))) return { hit: false, inside: false, error: 'A point is three numbers.' }
  const s = cellSize(c.unit); const px = v[0] / s + c.size[0] / 2, py = v[1] / s, pz = v[2] / s + c.size[2] / 2
  const within = px >= 0 && py >= 0 && pz >= 0 && px < c.size[0] && py < c.size[1] && pz < c.size[2]; if (!within) return { hit: false, inside: false, path: [], role: null, cell: null }
  const go = (x, path, qx, qy, qz) => {
    for (const ch of x.children) { const lx = (qx - ch.offset[0]) * ch.k, ly = (qy - ch.offset[1]) * ch.k, lz = (qz - ch.offset[2]) * ch.k; const b = ch.container.size; if (lx >= 0 && ly >= 0 && lz >= 0 && lx < b[0] && ly < b[1] && lz < b[2]) { const r = go(ch.container, [...path, ch.id], lx, ly, lz); if (r.hit || r.inside) return r } }
    const cx = Math.floor(qx), cy = Math.floor(qy), cz = Math.floor(qz); const e = x.cells.find(a => a[0] === cx && a[1] === cy && a[2] === cz); const enc = enclosedOf(x).has(key(cx, cy, cz))
    return e ? { hit: true, inside: true, role: ROLES[e[3]], path, cell: [cx, cy, cz], enclosed: false } : { hit: false, inside: true, role: null, path, cell: [cx, cy, cz], enclosed: enc }
  }
  return go(c, [], px, py, pz)
}
/** snap a node position so the container's cells line up with the voxel lattice (cell sizes divide a room, so rooms line up too) */
export function snapPosition (c0, pos) {
  const c = sanitizeContainer(c0); const s = cellSize(c.unit); const p = Array.isArray(pos) ? pos.map(Number) : [0, 0, 0]; if (p.length !== 3 || p.some(x => !Number.isFinite(x))) return [0, 0, 0]
  const lowX = p[0] - (c.size[0] * s) / 2, lowZ = p[2] - (c.size[2] * s) / 2; const r = (v) => Math.round(v * 1e6) / 1e6 + 0
  return [r(Math.round(lowX / s) * s + (c.size[0] * s) / 2), r(Math.round(p[1] / s) * s), r(Math.round(lowZ / s) * s + (c.size[2] * s) / 2)]
}
/** the voxel rooms (ROOM_SIZE cubes) that the container's bounding box touches, for a node at pos: { count, keys (first 200), min, max } */
export function roomsOf (c0, pos) {
  const c = sanitizeContainer(c0); const p = Array.isArray(pos) ? pos.map(Number) : null; if (!p || p.length !== 3 || p.some(x => !Number.isFinite(x))) return { count: 0, keys: [], min: null, max: null }
  const w = sizeWorld(c); const lo = [p[0] - w[0] / 2, p[1], p[2] - w[2] / 2], hi = [lo[0] + w[0], lo[1] + w[1], lo[2] + w[2]]; const eps = 1e-6
  const a = lo.map(v => Math.floor((v + eps) / ROOM_SIZE)), b = hi.map(v => Math.floor((v - eps) / ROOM_SIZE)); const keys = []; let count = 1; for (let i = 0; i < 3; i++) count *= b[i] - a[i] + 1
  for (let y = a[1]; y <= b[1] && keys.length < 200; y++) for (let z = a[2]; z <= b[2] && keys.length < 200; z++) for (let x = a[0]; x <= b[0] && keys.length < 200; x++) keys.push(key(x, y, z))
  return { count, keys, min: a, max: b }
}

// ── the look: the edges the mesh draws (Tron lines) ──
/** feature edges of the solid cells (edges where the surface turns a corner, or where one role meets another, so panes and doors are outlined), per role, in cell units: { wall:[x0,y0,z0,x1,y1,z1,...], floor, glass, door } */
export function featureEdges (c0) {
  const c = sanitizeContainer(c0); const m = cellMap(c); const solid = (x, y, z) => m.has(key(x, y, z)); const seen = new Set(); const out = { wall: [], floor: [], glass: [], door: [] }
  for (const [x, y, z, r] of c.cells.slice().sort((p, q) => q[3] - p[3])) {
    const at = [x, y, z]
    for (let a = 0; a < 3; a++) for (const sn of [1, -1]) {
      const nb = at.slice(); nb[a] += sn; if (solid(nb[0], nb[1], nb[2])) continue
      for (let e = 0; e < 3; e++) { if (e === a) continue; const t = 3 - a - e; for (const se of [1, -1]) {
        const A = at.slice(); A[e] += se; const B = A.slice(); B[a] += sn; const feature = solid(B[0], B[1], B[2]) || !solid(A[0], A[1], A[2]) || m.get(key(A[0], A[1], A[2])) !== r; if (!feature) continue
        const p0 = [0, 0, 0]; p0[a] = at[a] + (sn > 0 ? 1 : 0); p0[e] = at[e] + (se > 0 ? 1 : 0); p0[t] = at[t]; const p1 = p0.slice(); p1[t] += 1
        const k = p0.join(',') + '|' + p1.join(','); if (seen.has(k)) continue; seen.add(k); out[ROLES[r]].push(...p0, ...p1)
      } }
    }
  }
  return out
}
export const legend = () => ROLES.map(r => ({ role: r, ...ROLE_INFO[r] }))
export const presets = () => PRESET_NAMES.map(n => ({ name: n, ...PRESET_INFO[n] }))

// ── collision: what the camera (or anything with a size) cannot pass through ──
export const COLLIDE_ROLES = Object.freeze(['wall', 'floor', 'glass'])   // doors are doorways: you walk through them
/**
 * makeCollider(container) -> { solid(point), blocked(point, r), move(from, to, r), bounds } in the container's own space (the same space probe uses: the middle of the pad is x = 0, z = 0, the pad top is y = 0).
 * Walls, floors and glass stop you; doors do not; smaller containers inside are checked in their own finer cells. A container with solid = false stops nothing.
 * move() slides: each step tries x, then z, then y, and keeps the axes that are free, so you glide along a wall instead of sticking to it. If you start already inside something solid you may move freely (so you can get out).
 */
export function makeCollider (c0) {
  const c = sanitizeContainer(c0); const s = cellSize(c.unit)
  const build = (x) => { const set = new Set(); for (const e of x.cells) if (COLLIDE_ROLES.includes(ROLES[e[3]])) set.add(key(e[0], e[1], e[2])); return { size: x.size, set, kids: x.children.map(ch => ({ off: ch.offset, k: ch.k, node: build(ch.container) })) } }
  const root = build(c)
  const at = (n, qx, qy, qz) => {
    for (const ch of n.kids) { const lx = (qx - ch.off[0]) * ch.k, ly = (qy - ch.off[1]) * ch.k, lz = (qz - ch.off[2]) * ch.k; const b = ch.node.size; if (lx >= 0 && ly >= 0 && lz >= 0 && lx < b[0] && ly < b[1] && lz < b[2]) return at(ch.node, lx, ly, lz) }
    return n.set.has(key(Math.floor(qx), Math.floor(qy), Math.floor(qz)))
  }
  const W = c.size[0] * s, H = c.size[1] * s, D = c.size[2] * s
  const solid = (p) => { if (!c.solid || !Array.isArray(p) || p.length < 3) return false; const x = p[0] / s + c.size[0] / 2, y = p[1] / s, z = p[2] / s + c.size[2] / 2; if (!(x >= 0 && y >= 0 && z >= 0 && x < c.size[0] && y < c.size[1] && z < c.size[2])) return false; return at(root, x, y, z) }
  const blocked = (p, r) => { const q = Math.max(0, Number(r) || 0); return solid(p) || (q > 0 && (solid([p[0] + q, p[1], p[2]]) || solid([p[0] - q, p[1], p[2]]) || solid([p[0], p[1] + q, p[2]]) || solid([p[0], p[1] - q, p[2]]) || solid([p[0], p[1], p[2] + q]) || solid([p[0], p[1], p[2] - q]))) }
  const bounds = { min: [-W / 2, 0, -D / 2], max: [W / 2, H, D / 2] }
  const move = (from, to, r = 0.6) => {
    const f = Array.isArray(from) ? from.map(Number) : null; const t = Array.isArray(to) ? to.map(Number) : null
    if (!f || !t || f.length !== 3 || t.length !== 3 || f.concat(t).some(v => !Number.isFinite(v))) return { pos: f && f.length === 3 && f.every(Number.isFinite) ? f : [0, 0, 0], hit: false, axes: [], inside: false, error: 'from and to are three numbers each.' }
    const rad = Math.min(Math.max(0, Number(r) || 0), s * 0.45)
    if (!c.solid) return { pos: t, hit: false, axes: [], inside: false }
    if (blocked(f, rad)) return { pos: t, hit: false, axes: [], inside: true }
    const d = [t[0] - f[0], t[1] - f[1], t[2] - f[2]]; const big = Math.max(Math.abs(d[0]), Math.abs(d[1]), Math.abs(d[2]))
    const steps = Math.min(200, Math.max(1, Math.ceil(big / Math.max(0.05, Math.min(rad || s * 0.25, s * 0.25))))); const cur = f.slice(); const hit = new Set()
    for (let i = 0; i < steps; i++) for (const a of [0, 2, 1]) { if (d[a] === 0) continue; const n = cur.slice(); n[a] += d[a] / steps; if (blocked(n, rad)) hit.add(a); else cur[a] = n[a] }
    return { pos: cur.map(v => Math.round(v * 1e6) / 1e6 + 0), hit: hit.size > 0, axes: [...hit].sort().map(a => 'xyz'[a]), inside: false }
  }
  return { solid, blocked, move, bounds, cellSize: s }
}

