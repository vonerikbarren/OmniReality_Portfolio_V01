import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import * as C from '../utils/OmniContainerModel.js'
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')
const src = (f) => fs.readFileSync(path.join(root, f), 'utf8')
const room = () => C.makePreset('room', { unit: 4 })   // 8 x 5 x 8 cells of 5 units: the walls are the outer cells, the door is at cell 4,1,7 (world x 2.5, z 17.5)

test('a wall stops the camera and it slides along it', () => {
  const col = C.makeCollider(room())
  const stop = col.move([-30, 7.5, 0], [0, 7.5, 0], 0.6); assert.ok(stop.hit); assert.deepEqual(stop.axes, ['x']); assert.ok(stop.pos[0] < -20 && stop.pos[0] > -21.5, String(stop.pos[0]))
  const slide = col.move([-30, 7.5, 0], [-10, 7.5, 10], 0.6); assert.ok(slide.hit); assert.equal(slide.pos[2], 10); assert.ok(slide.pos[0] < -20.1)
  assert.ok(!col.move([-30, 7.5, 0], [-30, 7.5, 30], 0.6).hit)
})
test('doors let you through; glass and floors do not; open air is clear', () => {
  const col = C.makeCollider(room())
  const through = col.move([2.5, 7.5, 30], [2.5, 7.5, 0], 0.6); assert.ok(!through.hit); assert.deepEqual(through.pos, [2.5, 7.5, 0])
  const miss = col.move([-7.5, 7.5, 30], [-7.5, 7.5, 0], 0.6); assert.ok(miss.hit && miss.axes.includes('z'))
  const g2 = C.makeCollider({ ...C.makePreset('blank', { unit: 4 }), size: [4, 4, 4], cells: [[2, 1, 2, 2]] }); assert.ok(g2.move([-30, 7.5, 2.5], [30, 7.5, 2.5], 0.6).hit)
  const fl = col.move([0, 30, 0], [0, -5, 0], 0.6); assert.ok(fl.hit && fl.axes.includes('y') && fl.pos[1] >= 5)
  assert.ok(!col.move([-100, 50, -100], [100, 50, 100], 0.6).hit)
})
test('you may leave when you start inside something solid; nothing is trapped', () => {
  const col = C.makeCollider(room()); const r = col.move([-17.5, 7.5, 0], [-40, 7.5, 0], 0.6); assert.ok(r.inside); assert.ok(!r.hit); assert.equal(r.pos[0], -40)
  const floor = col.move([0, 2.5, 0], [0, 2.5, 40], 0.6); assert.ok(floor.inside && !floor.hit)
})
test('a big jump does not tunnel through a thin wall', () => {
  const col = C.makeCollider(room()); const r = col.move([-60, 7.5, 0], [60, 7.5, 0], 0.6); assert.ok(r.hit); assert.ok(r.pos[0] < -19)
  const tiny = C.makeCollider(C.makePreset('room', { unit: 16 })); const t = tiny.move([-12, 1.2, 0], [12, 1.2, 0], 0.5); assert.ok(t.hit || t.inside)
})
test('smaller containers inside are solid in their own finer cells', () => {
  const big = C.sanitizeContainer({ ...C.makePreset('blank', { unit: 2 }), size: [4, 4, 4], cells: [], children: [{ id: 'k', offset: [1, 0, 1], k: 2, container: { ...C.makePreset('blank', { unit: 4 }), size: [4, 4, 4], cells: [[1, 0, 1, 0]] } }] })
  const col = C.makeCollider(big); const s = col.cellSize; assert.equal(s, 10)
  const cs = s / 2; const wx = -20 + 1 * s + 1.5 * cs, wz = -20 + 1 * s + 1.5 * cs
  assert.ok(col.solid([wx, 0.5 * cs, wz]) === true); assert.ok(col.solid([wx + cs, 0.5 * cs, wz]) === false)
  assert.ok(col.move([-30, 2.5, wz], [30, 2.5, wz], 0.6).hit)
})
test('solid = false stops nothing; solid survives edits and bad values', () => {
  const r = { ...room(), solid: false }; const c = C.sanitizeContainer(r); assert.equal(c.solid, false); assert.equal(C.makeCollider(c).move([-30, 7.5, 0], [0, 7.5, 0], 0.6).hit, false)
  assert.equal(C.sanitizeContainer(room()).solid, true); assert.equal(C.sanitizeContainer({ ...room(), solid: 'no' }).solid, true); assert.equal(C.sanitizeContainer({ ...room(), solid: false }).solid, false)
  const set = C.setBasics(C.sanitizeContainer(room()), { solid: false }); assert.ok(set.ok); assert.equal(set.container.solid, false)
  const still = C.setCell(set.container, 3, 1, 3, 'wall'); assert.equal(still.container.solid, false)
  assert.equal(C.setBasics(set.container, { name: 'x' }).container.solid, false)
  assert.deepEqual(C.sanitizeContainer(C.sanitizeContainer({ ...room(), solid: false })), C.sanitizeContainer({ ...room(), solid: false }))
})
test('hostile and odd input is safe and deterministic', () => {
  const col = C.makeCollider(null); assert.equal(col.solid(null), false); assert.equal(col.solid([NaN, 0, 0]), false)
  for (const bad of [[NaN, 0, 0], 'x', null, [1, 2], [Infinity, 0, 0]]) { const r = col.move(bad, [0, 0, 0], 0.6); assert.ok(typeof r.error === 'string' && !r.hit) }
  const c = C.makeCollider(room()); const a = c.move([-30, 7.5, 0], [0, 7.5, 3], 0.6); const b = c.move([-30, 7.5, 0], [0, 7.5, 3], 0.6); assert.deepEqual(a, b)
  assert.ok(!c.move([-30, 7.5, 0], [-30, 7.5, 0], 0.6).hit); assert.ok(c.move([-30, 7.5, 0], [0, 7.5, 0], 'x').hit); assert.ok(c.move([-30, 7.5, 0], [0, 7.5, 0], 99).hit)
  assert.ok(Object.is(c.move([0.0, 7.5, 30], [-0, 7.5, 30], 0.6).pos[0], 0))
})
test('the camera collision is wired: events, commands, inspector, and the model stays pure', () => {
  const s = src('systems/OmniContainers.js'); for (const n of ['update (delta)', 'omni:orbit-disable', 'omni:orbit-enable', 'setCollision', 'setSolid', 'bump (', '_colliderFor']) assert.ok(s.includes(n), n)
  const c = src('systems/OmniLangCommands.js'); for (const a of ['collide', 'solid', 'bump']) assert.ok(c.includes(`registerOmni('Container', '${a}'`), a)
  assert.ok(src('ui/OmniContainerInspector.js').includes('data-oict="solid"'))
  const m = src('utils/OmniContainerModel.js').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, ''); assert.ok(!/import[^\n]*three|document\.|window\.|localStorage|Math\.random|Date\.now|performance\./.test(m)); assert.ok(!/[\u{1F300}-\u{1FAFF}☀-➿]/u.test(src('utils/OmniContainerModel.js')))
})
