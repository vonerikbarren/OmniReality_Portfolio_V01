import test from 'node:test'
import assert from 'node:assert/strict'
import * as M from '../utils/OmniMetaModel.js'

const world = (defs) => { const store = Object.fromEntries(Object.entries(defs).map(([id, m]) => [id, M.sanitizeMeta(m)])); return (id) => store[id] ?? null }
const L = (o) => ({ type: 'node', ref: 'n1', start: 0, end: 10, ...o })

test('sanitizeMeta survives hostile input and is idempotent', () => {
  for (const x of [null, undefined, 5, 'x', [], {}, { name: '<b>x</b>', length: 1e9, speed: -3, layers: 'x', keys: 7 }, { layers: [{ id: '__proto__', type: 'nope', start: 'x', end: -1, ref: '__proto__', rate: 99 }, null, 5], keys: [{ id: 'k', target: '__proto__', t: 'x', pos: 'x', ease: 'nope' }] }, { layers: Array.from({ length: 80 }, (_, i) => ({ id: 'l' + i, ref: 'a' })), keys: Array.from({ length: 200 }, (_, i) => ({ id: 'k' + i })) }]) {
    const s = M.sanitizeMeta(x); assert.deepEqual(M.sanitizeMeta(s), s)
    assert.ok(s.length >= 1 && s.length <= 3600 && s.speed >= 0.25 && s.speed <= 4 && s.layers.length <= 32 && s.keys.length <= 64); assert.ok(!/[<>]/.test(s.name))
    for (const l of s.layers) { assert.ok(l.end > l.start && l.start >= 0 && l.end <= s.length && l.rate >= 0.25 && l.rate <= 4); assert.notEqual(l.id, '__proto__'); assert.ok(M.LAYER_TYPES.includes(l.type)) }
  }
  const ids = M.sanitizeMeta({ layers: [{ id: 'a', ref: 'x' }, { id: 'a', ref: 'y' }] }).layers; assert.equal(ids.length, 1)
  assert.equal(M.sanitizeMeta({ layers: [{ id: 'a', ref: 'x' }], keys: [{ id: 'k', target: 'ghost' }, { id: 'k2', target: 'a' }, { id: 'k3', target: 'camera' }] }).keys.length, 2, 'a key aimed at a missing layer is dropped')
})
test('layers and keys are edited with checks', () => {
  let m = M.sanitizeMeta({ length: 20 }); assert.ok(!M.addLayer(m, { type: 'node' }).ok); assert.ok(!M.addLayer(m, { type: 'text' }).ok)
  const a = M.addLayer(m, { id: 'a', type: 'node', ref: 'n1', start: 2, end: 8 }); assert.ok(a.ok); m = a.meta; assert.equal(m.layers[0].start, 2)
  assert.ok(M.addLayer(m, { type: 'text', text: 'hello <b>', start: 1, end: 3 }).ok); assert.equal(M.addLayer(m, { type: 'text', text: 'hello <b>' }).layer.text, 'hello b')
  const s = M.setLayer(m, 'a', { start: 5, end: 1 }); assert.ok(s.ok && s.layer.end > s.layer.start); assert.ok(!M.setLayer(m, 'zzz', {}).ok)
  const k = M.addKey(m, { id: 'k1', t: 4, target: 'a', pos: [1, 2, 3] }); assert.ok(k.ok); m = k.meta; assert.ok(!M.addKey(m, { target: 'ghost' }).ok); assert.ok(!M.addKey(M.addLayer(m, { id: 't', type: 'text', text: 'x' }).meta, { target: 't' }).ok)
  assert.equal(M.removeLayer(m, 'a').meta.keys.length, 0, 'removing a layer removes its keys'); assert.ok(!M.removeKey(m, 'nope').ok); assert.equal(M.removeKey(m, 'k1').meta.keys.length, 0)
  let big = M.sanitizeMeta({}); for (let i = 0; i < 40; i++) { const r = M.addLayer(big, { type: 'node', ref: 'n' + i }); if (r.ok) big = r.meta } assert.equal(big.layers.length, 32)
})
test('the clock plays, loops, ends and respects speed', () => {
  const m = M.sanitizeMeta({ length: 10, speed: 2 }); let c = { ...M.newClock(), playing: true }; c = M.stepClock(c, 1, m); assert.equal(c.t, 2); assert.equal(M.stepClock(M.newClock(), 1, m).t, 0, 'paused does not move')
  c = M.stepClock({ ...c, t: 9.5 }, 0.5, m); assert.ok(c.done && c.t === 10 && !c.playing); assert.equal(M.stepClock(c, 1, m).t, 10)
  const lp = M.stepClock({ t: 9.5, playing: true, loops: 0 }, 0.5, { ...m, loop: true }); assert.ok(lp.t < 1 && lp.loops === 1 && lp.playing)
  assert.equal(M.stepClock({ playing: true, t: 0 }, 100, M.sanitizeMeta({ length: 99 })).t, 1 * 1, 'a long frame is clamped to 1 s')
  assert.equal(M.stepClock({ playing: true, t: 0 }, 1, m, 4).t, 4); assert.equal(M.stepClock({ playing: true, t: 0 }, NaN, m).t, 0)
})
test('a child runs on its own clock: offset, rate, loop, ended', () => {
  const l = { start: 2, rate: 2, offset: 1, loop: false }; assert.deepEqual(M.childTime(l, 3, 10), { local: 3, ended: false }); assert.equal(M.childTime(l, 1, 10).local, 0); const e = M.childTime(l, 12, 10); assert.ok(e.ended && e.local === 10)
  const lp = M.childTime({ start: 0, rate: 1, offset: 0, loop: true }, 25, 10); assert.equal(lp.local, 5); assert.equal(lp.ended, false); assert.equal(M.childTime(null, 'x', 0).local, 0)
})
test('cycles and depth are refused, and a hostile scene can never run forever', () => {
  const w = world({ a: { layers: [{ id: 'l1', type: 'meta', ref: 'b' }] }, b: { layers: [{ id: 'l2', type: 'meta', ref: 'c' }] }, c: {}, d: {}, e: {} })
  assert.match(M.checkChild('a', 'a', w), /itself/); assert.match(M.checkChild('c', 'a', w), /loop/); assert.equal(M.checkChild('c', 'd', w, ['a', 'b', 'c', 'd']), null)
  const deep = world({ a: { layers: [{ id: 'l1', type: 'meta', ref: 'b' }] }, b: { layers: [{ id: 'l2', type: 'meta', ref: 'c' }] }, c: { layers: [{ id: 'l3', type: 'meta', ref: 'd' }] }, d: {}, e: {} })
  assert.equal(M.depthBelow('a', deep), 3); assert.match(M.checkChild('d', 'e', deep, ['a', 'b', 'c', 'd', 'e']), /at most 3/); assert.equal(M.checkChild('b', 'e', deep, ['a', 'b', 'c', 'd', 'e']), null, 'a shallow add inside the cap is fine')
  assert.match(M.checkChild('x', '__proto__', w), /node id/)
  const evil = world({ a: { layers: [{ id: 'l1', type: 'meta', ref: 'b' }] }, b: { layers: [{ id: 'l2', type: 'meta', ref: 'a' }, { id: 'n', type: 'node', ref: 'n1' }] } })
  const p = M.planAt('a', 1, evil); assert.ok(p.items.length <= 64 && p.items.some(i => i.cycle), 'the cycle is marked and not followed'); assert.ok(M.depthBelow('a', evil) <= 2)
  const chain = world({ a: { layers: [{ id: 'l', type: 'meta', ref: 'b' }] }, b: { layers: [{ id: 'l', type: 'meta', ref: 'c' }] }, c: { layers: [{ id: 'l', type: 'meta', ref: 'd' }] }, d: { layers: [{ id: 'l', type: 'meta', ref: 'e' }] }, e: { layers: [{ id: 'n', type: 'node', ref: 'n9' }] } })
  const pc = M.planAt('a', 1, chain); assert.ok(pc.metas.every(m => m.depth <= 3) && !pc.items.some(i => i.ref === 'n9'), 'nothing past the depth cap plays'); assert.ok(pc.items.some(i => i.tooDeep))
})
test('planAt lists what is active, maps child time, and skips missing nodes honestly', () => {
  const w = world({ root: { length: 20, layers: [L({ id: 'n', ref: 'n1', start: 0, end: 5 }), { id: 'txt', type: 'text', text: 'Hello', start: 2, end: 6 }, { id: 'sub', type: 'meta', ref: 'kid', start: 10, end: 20, rate: 2 }, { id: 'gone', type: 'meta', ref: 'nope', start: 0, end: 20 }] }, kid: { length: 8, layers: [L({ id: 'k1', ref: 'n2', start: 0, end: 3 }), L({ id: 'k2', ref: 'n3', start: 3, end: 8 })] } })
  let p = M.planAt('root', 3, w); assert.deepEqual(p.items.filter(i => !i.missing).map(i => i.layerId), ['n', 'txt']); assert.ok(p.items.find(i => i.layerId === 'gone').missing)
  p = M.planAt('root', 11, w); assert.deepEqual(p.items.filter(i => i.depth === 1).map(i => i.ref), ['n2'], 'child time (11-10)*2 = 2 s'); p = M.planAt('root', 13, w); assert.deepEqual(p.items.filter(i => i.depth === 1).map(i => i.ref), ['n3'])
  assert.deepEqual(M.textAt('root', 3, w), ['Hello']); assert.deepEqual(M.textAt('root', 7, w), []); assert.deepEqual(M.planAt('ghost', 1, w).items, [])
})
test('keys ease between poses; outer metas win clashes', () => {
  const w = world({ root: { length: 20, layers: [L({ id: 'n', ref: 'n1', start: 0, end: 20 }), { id: 'sub', type: 'meta', ref: 'kid', start: 0, end: 20 }], keys: [{ id: 'a', t: 0, target: 'n', pos: [0, 0, 0] }, { id: 'b', t: 10, target: 'n', pos: [10, 0, 0], ease: 'none' }, { id: 'c', t: 2, target: 'camera', pos: [0, 5, 10], look: [0, 0, 0] }, { id: 'd', t: 4, target: 'camera', pos: [0, 5, 20], look: [0, 0, 0], ease: 'none' }] }, kid: { length: 20, layers: [L({ id: 'x', ref: 'n1', start: 0, end: 20 })], keys: [{ id: 'z', t: 0, target: 'x', pos: [99, 99, 99] }] } })
  assert.deepEqual(M.posesAt('root', 5, w).nodes.n1, [5, 0, 0], 'the outer meta wins'); assert.equal(M.posesAt('root', 1, w).camera, null, 'no camera key has started yet'); assert.deepEqual(M.posesAt('root', 3, w).camera.pos, [0, 5, 15]); assert.deepEqual(M.posesAt('root', 19, w).camera.pos, [0, 5, 20], 'holds the last pose')
  assert.deepEqual(M.trackAt([], 'camera', 5), null); assert.ok(M.trackAt(w('root').keys, 'n', 0.0).pos[0] === 0)
  const eased = M.trackAt([{ target: 'q', t: 0, pos: [0, 0, 0], ease: 'none' }, { target: 'q', t: 10, pos: [10, 0, 0], ease: 'power2.in' }], 'q', 5); assert.ok(eased.pos[0] < 5, 'power2.in starts slowly')
})
test('say keys fire once as time passes, and when the clock wraps', () => {
  const w = world({ root: { length: 10, layers: [], keys: [{ id: 'k', t: 4, target: 'camera', pos: [0, 0, 0], say: { text: 'Look left', edge: 'top', title: 'Tip' } }] } })
  assert.equal(M.sayDue('root', 3, 5, w).length, 1); assert.equal(M.sayDue('root', 5, 6, w).length, 0); assert.equal(M.sayDue('root', 3, 3.9, w).length, 0); assert.equal(M.sayDue('root', 9, 5, w).length, 1, 'a wrap past the key fires it'); assert.equal(M.sayDue('root', 9, 1, w).length, 0)
  assert.equal(M.sayDue('root', 3, 5, w)[0].say.edge, 'top'); assert.equal(M.sanitizeKey({ say: { text: '' } }).say, null); assert.equal(M.sanitizeKey({ say: { text: 'x', edge: 'nope', seconds: 999 } }).say.seconds, 60)
  assert.ok(/Meta: 10 s, 0 layers \(0 node, 0 text, 0 meta\), 1 key/.test(M.describeMeta(w('root'))))
})
