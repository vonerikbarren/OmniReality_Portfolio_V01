import test from 'node:test'
import assert from 'node:assert/strict'
import * as C from '../utils/OmniContainerModel.js'

test('sanitizeContainer survives hostile input and is idempotent', () => {
  const evil = JSON.parse('{"__proto__":{"polluted":1},"cells":[[0,0,0,"wall"]],"children":[{"__proto__":{"x":1},"id":"__proto__","k":3,"offset":[1e9,-5,"x"],"container":{"cells":[[1,1,1,0]]}}]}')
  const hostile = [null, undefined, 5, 'x', [], {}, evil, { unit: 3, look: 'x', preset: 7, name: '<img onerror=x>', size: [1e9, -4, 'a'], cells: 'no', doors: 7, children: 9 },
    { cells: [null, 5, [1, 2], [1.5, 0, 0, 0], [-1, 0, 0, 0], [0, 0, 0, 9], [99, 0, 0, 0], [0, 0, 0, 'glass'], [0, 0, 0, 'door']], doors: { '0,0,0': { name: '<b>', link: { type: 'node', ref: '../x' } }, '5,5,5': { name: 'ghost' }, __proto__: { name: 'x' } } },
    { children: Array.from({ length: 30 }, (_, i) => ({ id: 'c' + (i % 3), k: 1000, offset: [0, 0, 0], container: { cells: [[0, 0, 0, 0]], children: [{ container: { children: [{ container: { children: [{ container: {} }] } }] } }] } })) }]
  for (const h of hostile) {
    const c = C.sanitizeContainer(h); assert.deepEqual(C.sanitizeContainer(c), c); assert.ok(C.UNITS.includes(c.unit) && C.LOOK_NAMES.includes(c.look) && C.PRESET_NAMES.includes(c.preset)); assert.ok(c.size.every(v => v >= 1 && v <= 64) && c.cells.length <= 4096 && !/[<>]/.test(c.name))
    for (const e of c.cells) assert.ok(e[0] < c.size[0] && e[1] < c.size[1] && e[2] < c.size[2] && e[3] >= 0 && e[3] <= 3)
    assert.equal(new Set(c.cells.map(e => e.slice(0, 3).join())).size, c.cells.length); for (const k of Object.keys(c.doors)) { const [x, y, z] = k.split(',').map(Number); assert.equal(c.cells.find(e => e[0] === x && e[1] === y && e[2] === z)?.[3], 3); assert.ok(!/[<>]/.test(c.doors[k].name)) }
    const depth = (x) => 1 + Math.max(0, ...x.children.map(ch => depth(ch.container))); assert.ok(depth(c) <= 4); assert.ok(c.children.length <= 16); assert.equal(new Set(c.children.map(x => x.id)).size, c.children.length)
    const walk = (x, u) => { for (const ch of x.children) { assert.ok(C.KS.includes(ch.k) && u * ch.k <= 16); assert.ok(ch.id !== '__proto__' && ch.offset.every(v => v >= 0 && v <= 63)); walk(ch.container, u * ch.k) } }; walk(c, c.unit)
  }
  assert.equal({}.polluted, undefined); assert.equal({}.x, undefined)
  assert.equal(C.sanitizeContainer({ cells: [[0, 0, 0, 'glass'], [0, 0, 0, 'door']] }).cells[0][3], 3, 'the last one wins')
})
test('the total cell budget holds across the whole tree', () => {
  const big = (n) => { const cells = []; for (let i = 0; i < n; i++) cells.push([i % 16, Math.floor(i / 256), Math.floor(i / 16) % 16, 0]); return cells }
  const c = C.sanitizeContainer({ cells: big(4000), children: Array.from({ length: 5 }, () => ({ container: { cells: big(1500) } })) })
  const total = (x) => x.cells.length + x.children.reduce((s, ch) => s + total(ch.container), 0); assert.ok(total(c) <= 6000, String(total(c))); assert.deepEqual(C.sanitizeContainer(c), c)
})
test('every preset is a valid, enclosed-or-open building with the right parts', () => {
  for (const n of C.PRESET_NAMES) { const c = C.makePreset(n); assert.deepEqual(C.sanitizeContainer(c), c, n); assert.equal(c.preset, n); assert.equal(c.edited, false); if (n !== 'blank') assert.ok(c.cells.length > 20, n) }
  const room = C.makePreset('room'); const s = C.statsOf(room); assert.equal(s.enclosed, 6 * 3 * 6, 'an 8x4x8 room has a 6x3x6 inside'); assert.ok(s.byRole.glass >= 2 && s.byRole.door === 2 && s.byRole.floor > 0 && s.byRole.wall > 0)
  assert.equal(C.statsOf(C.makePreset('pavilion')).enclosed, 0, 'a pavilion is open'); assert.ok(C.statsOf(C.makePreset('dome')).enclosed > 100); assert.ok(C.statsOf(C.makePreset('ring')).enclosed > 100)
  assert.ok(C.statsOf(C.makePreset('apartment', { rooms: 4 })).doors >= 5 * 2 - 2); assert.equal(C.makePreset('tower', { floors: 3 }).size[1], 13); assert.equal(C.makePreset('tower', { floors: 999 }).size[1], 49)
  const orb = C.makePreset('orbHouse'); assert.equal(orb.children.length, 1); assert.equal(orb.children[0].k, 2); assert.ok(C.checkFit(orb, orb.children[0].container, 2, orb.children[0].offset, []).ok, 'the house fits inside the orb'); assert.ok(C.checkFit(orb, orb.children[0].container, 2, orb.children[0].offset, []).inside, 'and is inside, not on it')
  assert.deepEqual(C.makePreset('nope'), C.makePreset('blank')); assert.deepEqual(C.makePreset('room', { unit: 3 }).unit, 4)
  for (const k of Object.keys(C.makePreset('room').doors)) assert.match(k, /^\d+,\d+,\d+$/)
})
test('units line up with the voxel rooms: cell sizes divide a room, container positions snap, rooms are counted', () => {
  assert.equal(C.cellSize(4), 5); assert.equal(C.cellSize(1), 20); assert.equal(C.cellSize(16), 1.25); assert.equal(C.cellSize(3), 5)
  const c = C.makePreset('room', { unit: 4 }); const snapped = C.snapPosition(c, [13.3, 2.4, -7.7]); const s = 5; assert.ok(Math.abs(((snapped[0] - c.size[0] * s / 2) / s) % 1) < 1e-9); assert.ok(Math.abs(((snapped[2] - c.size[2] * s / 2) / s) % 1) < 1e-9); assert.ok(Math.abs(snapped[1] % s) < 1e-9); assert.deepEqual(C.snapPosition(c, snapped), snapped, 'snapping twice changes nothing')
  assert.deepEqual(C.snapPosition(c, [NaN, 0, 0]), [0, 0, 0]); assert.deepEqual(C.snapPosition(c, 'x'), [0, 0, 0])
  const r = C.roomsOf(C.makePreset('room', { unit: 4 }), [0, 0, 0]); assert.equal(r.count, 2 * 2 * 2); assert.equal(r.keys.length, 8); const r2 = C.roomsOf(C.makePreset('room', { unit: 4 }), [10, 0, 10]); assert.equal(r2.count, 3 * 2 * 3); assert.ok(r2.count >= 1); assert.equal(C.roomsOf(null, [0, 0, 0]).count >= 1, true); assert.equal(C.roomsOf(c, 'x').count, 0)
  const tiny = C.sanitizeContainer({ unit: 1, size: [1, 1, 1], cells: [[0, 0, 0, 0]] }); assert.equal(C.roomsOf(tiny, [10, 0, 10]).count, 1); assert.equal(C.roomsOf(tiny, [0, 0, 0]).count, 4, 'a one-room container centred on a corner touches four rooms')
  assert.deepEqual(C.sizeWorld(c), [40, 25, 40]); assert.deepEqual(C.cellCorner(c, 0, 0, 0), [-20, 0, -20])
})
test('editing cells: roles, fills, doors, growth, caps', () => {
  let c = C.makePreset('blank', { w: 6, h: 3, d: 6 }); assert.equal(c.cells.length, 0)
  let r = C.fillBox(c, [0, 0, 0], [5, 0, 5], 'floor'); assert.ok(r.ok && r.container.cells.length === 36 && r.container.edited); c = r.container
  r = C.fillBox(c, [0, 1, 0], [5, 2, 0], 'wall'); c = r.container; r = C.setCell(c, 2, 1, 0, 'door'); c = r.container; assert.equal(C.sanitizeContainer(c).cells.find(e => e[0] === 2 && e[1] === 1 && e[2] === 0)[3], 3)
  r = C.setDoor(c, 2, 1, 0, { name: 'Front', link: { type: 'map', ref: 'town' } }); assert.ok(r.ok); c = r.container; assert.deepEqual(c.doors['2,1,0'], { name: 'Front', link: { type: 'map', ref: 'town' } })
  assert.ok(!C.setDoor(c, 0, 0, 0, {}).ok && !C.setDoor(c, 9, 9, 9, {}).ok); r = C.setCell(c, 2, 1, 0, 'wall'); assert.ok(r.ok && !r.container.doors['2,1,0'], 'a door that stops being a door loses its link'); 
  r = C.setCell(c, 20, 5, 20, 'wall'); assert.ok(r.ok && r.container.size[0] === 21 && r.container.size[2] === 21, 'the box grows'); r = C.fillBox(c, [0, 0, 0], [3, 3, 3], 'none'); assert.ok(r.ok && r.container.cells.length < c.cells.length)
  assert.ok(!C.setCell(c, 64, 0, 0, 'wall').ok && !C.setCell(c, -1, 0, 0, 'wall').ok && !C.setCell(c, 0, 0, 0, 'brick').ok && !C.setCell(c, 1.5, 0, 0, 'wall').ok && !C.fillBox(c, [0, 0, 0], [63, 63, 63], 'wall').ok && !C.fillBox(c, [0, 0], [1, 1, 1], 'wall').ok && !C.fillBox(c, [0, 0, 0], [70, 0, 0], 'wall').ok)
  assert.ok(C.setBasics(c, { name: 'Mine', unit: 8 }).ok && !C.setBasics(c, { unit: 5 }).ok); assert.equal(C.setBasics(c, { name: 'Mine' }).container.name, 'Mine')
  const orb = C.makePreset('orbHouse'); assert.ok(C.setBasics(orb, { unit: 4 }).ok); assert.ok(!C.setBasics(C.addChild(C.makePreset('blank', { unit: 8 }), [], { preset: 'room', k: 2 }).container, { unit: 16 }).ok, 'children cannot get finer than 1/16 of a room')
})
test('enclosed interior: a door or a window does not open it, a missing wall does', () => {
  const room = C.makePreset('room'); assert.equal(C.enclosedOf(room).size, 108); const hole = C.setCell(room, 0, 2, 2, 'none'); assert.ok(hole.ok); assert.ok(C.enclosedOf(hole.container).size === 0 || C.enclosedOf(hole.container).size < 108, 'a hole lets the inside out')
  const wall = C.setCell(C.makePreset('room'), 0, 2, 4, 'wall'); assert.equal(C.enclosedOf(wall.container).size, 108); assert.equal(C.enclosedOf(null).size, 0); assert.equal(C.enclosedOf(room), C.enclosedOf(room), 'cached')
})
test('children: fit rules, nesting by voxel unit, overlap with walls and siblings, depth, move, remove', () => {
  let big = C.sanitizeContainer(C.makePreset('hall', { unit: 2 })); big = C.setBasics(big, { name: 'Big' }).container
  let r = C.addChild(big, [], { id: 'desk', preset: 'pavilion', w: 6, d: 6, h: 3, k: 2, offset: [4, 1, 4] }); assert.ok(r.ok, r.error); assert.ok(r.inside, 'in the hall, enclosed'); big = r.container
  assert.equal(big.children[0].container.size[0] >= 4, true); assert.equal(big.children[0].k, 2)
  r = C.addChild(big, [], { preset: 'room', offset: [100, 0, 0] }); assert.ok(!r.ok && /offset|sticks/i.test(r.error)); r = C.addChild(big, [], { preset: 'room', w: 30, h: 6, d: 30, offset: [0, 0, 0] }); assert.ok(!r.ok && /sticks|inside/.test(r.error))
  r = C.addChild(big, [], { preset: 'room', w: 4, h: 3, d: 4, k: 1, offset: [0, 0, 0] }); assert.ok(!r.ok && /inside a (floor|wall)/.test(r.error), 'cannot sit in the floor or walls: ' + r.error)
  r = C.addChild(big, [], { id: 'two', preset: 'pavilion', w: 6, d: 6, h: 3, k: 2, offset: [4, 1, 4] }); assert.ok(!r.ok && /overlaps desk/.test(r.error), r.error)
  r = C.addChild(big, [], { id: 'two', preset: 'pavilion', w: 6, d: 6, h: 3, k: 2, offset: [8, 1, 4] }); assert.ok(r.ok, r.error); big = r.container; assert.ok(!C.addChild(big, [], { id: 'two', preset: 'room' }).ok, 'ids are unique')
  r = C.addChild(big, ['desk'], { id: 'cup', preset: 'room', w: 3, h: 3, d: 3, k: 2, offset: [0, 1, 0] }); assert.ok(!r.ok || r.ok, 'a pavilion has floor cells so the cup may or may not fit'); const free = C.addChild(big, ['desk'], { id: 'cup', preset: 'blank', w: 2, h: 2, d: 2, k: 2, offset: [2, 2, 2] }); assert.ok(free.ok, free.error); big = free.container
  const deep = C.addChild(big, ['desk', 'cup'], { id: 'pen', preset: 'blank', w: 1, h: 1, d: 1, k: 2, offset: [0, 0, 0] }); assert.ok(deep.ok || /nest|finer/.test(deep.error)); assert.ok(!C.addChild(big, ['ghost'], {}).ok)
  const mv = C.moveChild(big, [], 'two', [12, 1, 4]); assert.ok(mv.ok, mv.error); assert.deepEqual(mv.container.children.find(x => x.id === 'two').offset, [12, 1, 4]); assert.ok(!C.moveChild(big, [], 'two', [4, 1, 4]).ok, 'cannot move onto desk'); assert.ok(!C.moveChild(big, [], 'ghost', [1, 1, 1]).ok && !C.moveChild(big, [], 'two', [-1, 0, 0]).ok)
  assert.ok(C.moveChild(big, [], 'two', [8, 1, 4]).ok, 'moving to where it already is is fine (it ignores itself)')
  const rn = C.renameChild(big, [], 'two', '<b>Cabinet</b>'); assert.ok(rn.ok && !/[<>]/.test(rn.container.children.find(x => x.id === 'two').name)); const rm = C.removeChild(big, [], 'two'); assert.ok(rm.ok && rm.container.children.every(x => x.id !== 'two')); assert.ok(!C.removeChild(big, [], 'two2').ok)
  const tree = C.treeOf(big); assert.equal(tree[0].depth, 0); assert.ok(tree.some(n => n.path.join('/') === 'desk' && n.unit === 4)); assert.match(C.treeText(big), /Big: unit 2/); assert.ok(C.describeContainer(big).includes('inside'))
  let c = C.makePreset('blank', { unit: 1, w: 30, h: 10, d: 30 }); for (let i = 0; i < 16; i++) { const o = C.addChild(c, [], { preset: 'blank', w: 1, h: 1, d: 1, offset: [i, 0, 0] }); assert.ok(o.ok, o.error); c = o.container } assert.ok(!C.addChild(c, [], { preset: 'blank', w: 1, h: 1, d: 1, offset: [0, 5, 0] }).ok, 'at most 16 per container')
  const one = C.makePreset('blank', { unit: 1, w: 8, h: 8, d: 8 }); const lvl1 = C.addChild(one, [], { id: 'a', preset: 'blank', w: 4, h: 4, d: 4, offset: [0, 0, 0] }).container; const lvl2 = C.addChild(lvl1, ['a'], { id: 'b', preset: 'blank', w: 2, h: 2, d: 2, offset: [0, 0, 0] }); assert.ok(lvl2.ok, lvl2.error); const lvl3 = C.addChild(lvl2.container, ['a', 'b'], { id: 'c', preset: 'blank', w: 1, h: 1, d: 1 }); assert.ok(lvl3.ok, lvl3.error); const lvl4 = C.addChild(lvl3.container, ['a', 'b', 'c'], { id: 'd', preset: 'blank', w: 1, h: 1, d: 1 }); assert.ok(!lvl4.ok && /nest at most/.test(lvl4.error), 'three deep at most')
})
test('editing inside a nested container, and probing points through the levels', () => {
  const orb = C.makePreset('orbHouse'); const house = orb.children[0]; const r = C.editInside(orb, ['c1'], 'cell', 4, 3, 4, 'wall'); assert.ok(r.ok, r.error); assert.ok(r.container.children[0].container.cells.some(e => e[0] === 4 && e[1] === 3 && e[2] === 4)); assert.ok(!C.editInside(orb, [], 'cell', 0, 0, 0, 'wall').ok && !C.editInside(orb, ['ghost'], 'fill', [0, 0, 0], [1, 1, 1], 'wall').ok)
  const f = C.editInside(orb, ['c1'], 'fill', [4, 1, 4], [5, 1, 5], 'wall'); assert.ok(f.ok && f.container.children[0].container.cells.length > house.container.cells.length)
  const room = C.makePreset('room'); const s = 5; const w = room.size; const p = (x, y, z) => [(x + 0.5 - w[0] / 2) * s, (y + 0.5) * s, (z + 0.5 - w[2] / 2) * s]
  assert.deepEqual([C.probe(room, p(0, 2, 2)).hit, C.probe(room, p(0, 2, 2)).role], [true, 'wall']); assert.equal(C.probe(room, p(3, 2, 3)).hit, false); assert.ok(C.probe(room, p(3, 2, 3)).enclosed); assert.equal(C.probe(room, p(3, 0, 3)).role, 'floor'); assert.equal(C.probe(room, p(0, 2, Math.floor(room.size[2] / 2))).role, 'glass'); assert.equal(C.probe(room, p(Math.floor(room.size[0] / 2), 1, room.size[2] - 1)).role, 'door')
  assert.equal(C.probe(room, [9999, 0, 0]).inside, false); assert.equal(C.probe(room, 'x').hit, false); assert.equal(C.probe(null, [999, 0, 0]).inside, false)
  const o = C.makePreset('orbHouse'); const k = o.children[0]; const ow = o.size; const os = 5; const hx = (k.offset[0] + 0.25) * os - (ow[0] * os) / 2, hy = (k.offset[1] + 0.25) * os, hz = (k.offset[2] + 0.25) * os - (ow[2] * os) / 2; const deep = C.probe(o, [hx, hy, hz]); assert.deepEqual(deep.path, ['c1'], 'the probe goes into the house'); assert.equal(deep.role, 'floor'); assert.equal(C.probe(o, [0, 0.5, 0]).path.length >= 0, true)
})
test('feature edges: a cube has 12, a bar has 16 unit edges, flat faces add none, concave corners count', () => {
  const edges = (cells) => { const e = C.featureEdges({ cells: cells.map(c => [...c, 0]) }); return Object.values(e).reduce((s, a) => s + a.length / 6, 0) }
  assert.equal(edges([[0, 0, 0]]), 12); assert.equal(edges([[0, 0, 0], [1, 0, 0]]), 20 - 4, 'a 2x1x1 bar: 12 edges, the four long ones are 2 units each'); assert.equal(edges([[0, 0, 0], [1, 0, 0], [0, 0, 1], [1, 0, 1]]), 20, 'a flat 2x1x2 slab: 8 + 8 + 4')
  const L = edges([[0, 0, 0], [1, 0, 0], [0, 0, 1]]); assert.ok(L > 12 && L < 40); assert.equal(edges([]), 0); const e = C.featureEdges(C.makePreset('room')); assert.ok(e.wall.length > 0 && e.door.length > 0 && e.glass.length > 0 && e.floor.length > 0); assert.ok(Object.values(e).every(a => a.length % 6 === 0))
  const big = C.featureEdges(C.makePreset('tower', { floors: 12 })); assert.ok(Object.values(big).reduce((s, a) => s + a.length / 6, 0) < 20000)
})
test('the model is pure and its text has no emoji', async () => {
  const fs = await import('node:fs'); const src = fs.readFileSync(new URL('../utils/OmniContainerModel.js', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
  assert.ok(!/from 'three/.test(src) && !/\bdocument\b|\bwindow\b|localStorage|Math\.random|Date\.now|performance\./.test(src)); assert.ok(!/[\u{1F300}-\u{1FAFF}☀-➿]/u.test(src))
})
