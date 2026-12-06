import test from 'node:test'
import assert from 'node:assert/strict'
import * as L from '../utils/OmniLayerModel.js'
const bx = (x, y, z, w, h, d) => ({ min: [x - w / 2, y, z - d / 2], max: [x + w / 2, y + h, z + d / 2] })

test('a stack is cleaned: bad ids dropped, duplicates removed, limits applied, idempotent', () => {
  const s = L.sanitizeStack({ id: 'stk_1', name: '<b>Tower</b>', dir: 'sideways', gap: 999, align: 'x', members: ['a', 'a', '__proto__', 5, 'b c', 'b'] })
  assert.deepEqual(s.members, ['a', 'b']); assert.equal(s.dir, 'up'); assert.equal(s.gap, L.LIMITS.gapMax); assert.equal(s.align, 'center'); assert.ok(!/[<>]/.test(s.name))
  assert.deepEqual(L.sanitizeStack(s), s); assert.deepEqual(L.sanitizeStack(null).members, []); assert.equal(L.sanitizeStack({ members: Array.from({ length: 99 }, (_, i) => 'n' + i) }).members.length, L.LIMITS.members)
})
test('add, insert, move, remove, flip keep the order right', () => {
  let s = L.sanitizeStack({ id: 's', members: ['a', 'b'] })
  s = L.addMember(s, 'c').stack; assert.deepEqual(s.members, ['a', 'b', 'c'])
  s = L.addMember(s, 'd', 1).stack; assert.deepEqual(s.members, ['a', 'd', 'b', 'c'])
  s = L.addMember(s, 'a', 3).stack; assert.deepEqual(s.members, ['d', 'b', 'c', 'a'])   // an existing member is moved, not copied
  const m = L.moveMember(s, 'b', 5); assert.deepEqual(m.stack.members, ['d', 'c', 'a', 'b']); assert.equal(m.to, 3)
  assert.deepEqual(L.moveMember(s, 'd', -3).stack.members, ['d', 'b', 'c', 'a'])
  assert.equal(L.removeMember(s, 'zz').ok, false); assert.deepEqual(L.removeMember(s, 'c').stack.members, ['d', 'b', 'a'])
  assert.deepEqual(L.flipStack(s).members, ['a', 'c', 'b', 'd']); assert.equal(L.addMember(s, '').ok, false)
})
test('set validates dir, align and gap', () => {
  const s = L.sanitizeStack({ id: 's', members: ['a'] })
  assert.equal(L.setStack(s, { dir: 'sideways' }).ok, false); assert.equal(L.setStack(s, { align: 'x' }).ok, false); assert.equal(L.setStack(s, { gap: 'big' }).ok, false)
  const r = L.setStack(s, { dir: 'down', gap: 2, align: 'base', name: 'Deck' }); assert.ok(r.ok); assert.deepEqual([r.stack.dir, r.stack.gap, r.stack.align, r.stack.name], ['down', 2, 'base', 'Deck'])
})
test('layout: different sizes stack by their real boxes, in each direction', () => {
  const up = L.layoutDeltas([bx(0, 0, 0, 4, 2, 4), bx(5, 10, 5, 2, 1, 2), bx(-3, 0, 0, 6, 3, 6)], { dir: 'up', gap: 0.5 })
  assert.deepEqual(up, [[0, 0, 0], [-5, -7.5, -5], [3, 4, 0]])
  assert.deepEqual(L.layoutDeltas([bx(0, 0, 0, 4, 2, 4), bx(5, 10, 5, 2, 1, 2)], { dir: 'down', gap: 0, align: 'base' }), [[0, 0, 0], [0, -11, 0]])
  assert.deepEqual(L.layoutDeltas([bx(0, 0, 0, 4, 2, 4), bx(0, 0, 0, 2, 2, 2)], { dir: 'forward', gap: 1 }), [[0, 0, 0], [0, 0, -4]])
  assert.deepEqual(L.layoutDeltas([bx(0, 0, 0, 4, 2, 4), bx(0, 0, 0, 2, 2, 2)], { dir: 'right', gap: 0, align: 'base' }), [[0, 0, 0], [3, 0, 0]])
})
test('layout is stable: applying the deltas and laying out again moves nothing', () => {
  const boxes = [bx(1, 3, 2, 4, 2, 4), bx(9, -4, 1, 2, 5, 2), bx(0, 0, 0, 3, 1, 3)]
  const d1 = L.layoutDeltas(boxes, { dir: 'up', gap: 0.3 }); const moved = boxes.map((b, i) => ({ min: b.min.map((v, k) => v + d1[i][k]), max: b.max.map((v, k) => v + d1[i][k]) }))
  const d2 = L.layoutDeltas(moved, { dir: 'up', gap: 0.3 }); for (const d of d2) for (const v of d) assert.ok(Math.abs(v) < 1e-9)
})
test('layout survives bad boxes and an empty list', () => {
  assert.deepEqual(L.layoutDeltas([], {}), []); assert.deepEqual(L.layoutDeltas(null, {}), [])
  assert.deepEqual(L.layoutDeltas([null, bx(0, 0, 0, 1, 1, 1)], {}), [[0, 0, 0], [0, 0, 0]]); assert.deepEqual(L.layoutDeltas([bx(0, 0, 0, 1, 1, 1), { min: [NaN, 0, 0], max: [1, 1, 1] }], {}), [[0, 0, 0], [0, 0, 0]])
})
test('world-sized kinds cannot be stacked and say why; the member record round-trips', () => {
  for (const k of ['mapNode', 'timeTunnelNode', 'skyNode', 'containerNode']) { assert.equal(L.stackable(k), false); assert.ok(L.whyNot(k).length > 5) }
  for (const k of ['', 'dataNode', 'storefrontNode', 'noteNode']) assert.equal(L.stackable(k), true)
  const s = L.sanitizeStack({ id: 'st', name: 'Deck', dir: 'down', gap: 1, members: ['a', 'b'] })
  const r0 = L.memberRecord(s, 'a'); const r1 = L.memberRecord(s, 'b', true); assert.equal(r0.i, 0); assert.equal(r0.meta.dir, 'down'); assert.equal(r1.meta, undefined); assert.equal(r1.hidden, true); assert.equal(L.memberRecord(s, 'zz'), null)
  assert.equal(L.readLayer(r1).stack, 'st'); assert.equal(L.readLayer({ stack: '__proto__' }), null); assert.equal(L.readLayer(null), null); assert.equal(L.readLayer({ stack: 'st', i: -4 }).i, 0)
})
