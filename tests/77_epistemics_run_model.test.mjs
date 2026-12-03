import test from 'node:test'
import assert from 'node:assert/strict'
import * as R from '../utils/OmniEpistemicsRunModel.js'
import * as E from '../utils/OmniEpistemicsModel.js'

const node = (id, layer, extra = {}) => ({ id, layer, text: extra.text ?? 'The bridge closed for maintenance on Monday', attrs: extra.attrs ?? E.defaultAttrs(layer), pos: extra.pos ?? [0, 0, 0], kids: extra.kids ?? 0 })

test('sanitizeRun and sanitizeField survive hostile input and are idempotent', () => {
  for (const x of [null, undefined, 5, 'x', [], {}, { from: '__proto__', steps: 1e9, seed: -4, witnesses: 99, every: 'x', auto: 0 }, { kind: '__proto__', radius: -5, strength: 9, label: '<b>x</b>' }]) {
    const r = R.sanitizeRun(x); assert.deepEqual(R.sanitizeRun(r), r); assert.ok(r.steps >= 1 && r.steps <= 12 && r.witnesses >= 1 && r.witnesses <= 5 && r.seed >= 1 && r.every >= 0.4 && r.every <= 10 && r.from !== '__proto__')
    const f = R.sanitizeField(x); assert.deepEqual(R.sanitizeField(f), f); assert.ok(R.FIELD_KINDS.includes(f.kind) && f.radius >= 1 && f.radius <= 200 && f.strength >= 0 && f.strength <= 1 && !/[<>]/.test(f.label))
  }
  assert.equal(R.sanitizeField({ kind: 'herd' }).label, 'Herd'); assert.equal(R.sanitizeRun({ from: 'a', auto: false }).auto, false); assert.equal(R.sanitizeRun({}).auto, true)
})
test('a field acts most at its centre and not at all outside its radius; many fields never pass 1', () => {
  assert.equal(R.falloff(0, 10), 1); assert.equal(R.falloff(10, 10), 0); assert.equal(R.falloff(99, 10), 0); assert.ok(R.falloff(5, 10) > 0 && R.falloff(5, 10) < 1); assert.equal(R.falloff(NaN, 10), 0); assert.equal(R.falloff(-3, 10), 1)
  const f = (id, kind, pos, radius = 10, strength = 1) => ({ id, kind, pos, radius, strength })
  const here = R.pressureAt([0, 0, 0], [f('a', 'herd', [0, 0, 0])]); assert.equal(here.herd, 1); assert.deepEqual(here.acting.map(a => a.id), ['a'])
  assert.equal(R.pressureAt([50, 0, 0], [f('a', 'herd', [0, 0, 0])]).herd, 0); assert.deepEqual(R.pressureAt([0, 0, 0], null).acting, [])
  const many = R.pressureAt([0, 0, 0], Array.from({ length: 10 }, (_, i) => f('f' + i, 'identity', [0, 0, 0], 10, 0.5))); assert.ok(many.identity > 0.9 && many.identity <= 1)
  assert.equal(R.pressureAt([0, 0, 0], [{ kind: 'herd', radius: 5, strength: 1 }]).herd, 0, 'a field with no position is ignored'); assert.equal(R.pressureAt([0, 0, 0], [f('z', 'herd', [0, 0, 0], 10, 0)]).herd, 0)
})
test('the share of stories, and the context a node feels', () => {
  assert.equal(R.storyShare([]), 0); assert.equal(R.storyShare([node('a', 'event'), node('b', 'rumor'), node('c', 'gossip'), node('d', 'observation')]), 0.5)
  const n = node('m', 'memory', { pos: [0, 0, 0] }); const base = R.contextFor(n, [n], []); const fields = [{ id: 'h', kind: 'herd', pos: [0, 0, 0], radius: 10, strength: 1 }, { id: 'g', kind: 'emotionalGravity', pos: [0, 0, 0], radius: 10, strength: 1 }]; const pushed = R.contextFor(n, [n], fields)
  assert.ok(pushed.shareBelieving > base.shareBelieving && pushed.charge > base.charge); assert.deepEqual(pushed.acting.map(a => a.kind).sort(), ['emotionalGravity', 'herd'])
})
test('chances are 0..1, rise with the forces, and an end layer never spawns', () => {
  const ctxLow = { shareBelieving: 0, charge: 0, benefit: 0, cost: 1, authority: 0, identity: 0 }, ctxHigh = { shareBelieving: 1, charge: 1, benefit: 1, cost: 0, authority: 1, identity: 1 }
  for (const l of E.LAYERS) for (const c of [ctxLow, ctxHigh, {}, null]) { const v = R.chanceFor(node('x', l), c); assert.ok(v >= 0 && v <= 1, l + ' ' + v) }
  for (const l of ['memory', 'rumor', 'gossip']) { const weak = node('x', l, { attrs: { propagation: 0, emotionalCharge: 0, evidence: 1, trust: 0, attention: 0, reconstruction: 0 } }); assert.ok(R.chanceFor(weak, ctxHigh) > R.chanceFor(weak, ctxLow), l) }
  for (const l of ['narrative', 'documentary', 'absence', 'counterfactual', 'meta']) assert.equal(R.chanceFor(node('x', l), ctxHigh), 0, l); assert.equal(R.chanceFor(node('e', 'event'), ctxLow), 1)
  assert.equal(R.stepFor('event'), 'observe'); assert.equal(R.stepFor('gossip'), 'narrate'); assert.equal(R.stepFor('narrative'), null); assert.equal(R.stepFor('documentary'), null); assert.equal(R.stepFor('nope'), null)
})
test('planStep is deterministic, seeded, capped and only moves nodes that have not spawned', () => {
  const nodes = [node('e', 'event')]; const a = R.planStep(nodes, 1, { seed: 7, witnesses: 3 }), b = R.planStep(nodes, 1, { seed: 7, witnesses: 3 }); assert.deepEqual(a, b)
  assert.equal(a.length, 3); assert.ok(a.every(x => x.from === 'e' && x.step === 'observe' && x.layer === 'observation' && x.spawn)); assert.equal(new Set(a.map(x => x.seed)).size, 3, 'each witness has its own seed')
  assert.equal(R.planStep([node('e', 'event', { kids: 3 })], 1, { witnesses: 3 }).length, 0); assert.equal(R.planStep([node('e', 'event', { kids: 1 })], 1, { witnesses: 3 }).length, 2)
  assert.equal(R.planStep([node('o', 'observation', { kids: 1 })], 1, {}).length, 0, 'a node that has spawned does not spawn again'); assert.equal(R.planStep([node('n', 'narrative'), node('d', 'documentary')], 1, {}).length, 0)
  const many = Array.from({ length: 30 }, (_, i) => node('o' + String(i).padStart(2, '0'), 'observation', { attrs: { attention: 1 } })); const p = R.planStep(many, 2, { seed: 1, room: 100 }); assert.ok(p.filter(x => x.spawn).length <= 12, 'at most 12 per step')
  assert.equal(R.planStep(many, 2, { seed: 1, room: 0 }).filter(x => x.spawn).length, 0, 'no room, no nodes'); assert.equal(R.planStep(null, 1).length, 0); assert.equal(R.planStep([{ id: '__proto__', layer: 'event' }, { id: 'x', layer: 'nope' }], 1).length, 0)
  const diff = R.planStep(many, 2, { seed: 2, room: 100 }).map(x => x.roll).join(); assert.notEqual(diff, p.map(x => x.roll).join(), 'another seed rolls differently')
})
test('fields make a story more likely to spread than no field', () => {
  const m = [node('m', 'memory', { pos: [0, 0, 0] })]; const none = R.planStep(m, 1, { seed: 3 })[0]; const field = [{ id: 'h', kind: 'herd', pos: [0, 0, 0], radius: 10, strength: 1 }, { id: 'g', kind: 'emotionalGravity', pos: [0, 0, 0], radius: 10, strength: 1 }]; const pushed = R.planStep(m, 1, { seed: 3, fields: field })[0]
  assert.ok(pushed.chance > none.chance && pushed.acting.length === 2 && none.acting.length === 0); assert.equal(pushed.roll, none.roll, 'the roll is the same, only the chance changed')
})
test('a whole run built from the plan ends, stays inside its limits and is reproducible', () => {
  const simulate = (seed, fields = [], steps = 8) => {
    const nodes = [node('e', 'event')]; let n = 0
    for (let s = 1; s <= steps; s++) { const plan = R.planStep(nodes, s, { seed, witnesses: 3, fields, room: 60 - n }); for (const a of plan.filter(x => x.spawn)) { const id = 'n' + (++n); nodes.push(node(id, a.layer, { pos: [n, 0, 0] })); nodes.find(q => q.id === a.from).kids++ } if (!R.canContinue(nodes, 3)) break }
    return nodes.map(x => x.id + ':' + x.layer).join(',')
  }
  assert.equal(simulate(5), simulate(5)); const r = simulate(5); assert.ok(r.split(',').length <= 61 && /observation/.test(r)); assert.ok(R.canContinue([node('e', 'event')], 3)); assert.ok(!R.canContinue([node('d', 'documentary')], 3)); assert.ok(!R.canContinue([node('e', 'event', { kids: 3 })], 3)); assert.ok(!R.canContinue(null))
  const calm = new Set(); const hot = new Set(); for (let s = 1; s <= 12; s++) { calm.add(simulate(s).split(',').length); hot.add(simulate(s, [{ id: 'h', kind: 'herd', pos: [0, 0, 0], radius: 500, strength: 1 }, { id: 'g', kind: 'emotionalGravity', pos: [0, 0, 0], radius: 500, strength: 1 }]).split(',').length) }
  assert.ok(Math.max(...hot) >= Math.max(...calm), 'with strong fields the run does not get smaller')
})
test('the documentary summary is honest, short and says it is model output', () => {
  const nodes = [node('e', 'event', { text: 'The bridge closed briefly for maintenance' }), node('o1', 'observation'), node('r1', 'rumor', { text: 'The bridge collapsed', attrs: { propagation: 0.9, emotionalCharge: 0.9, evidence: 0.1 } }), node('g1', 'gossip', { text: 'They say the bridge fell down' })]
  const s = R.summaryOf(nodes, [{}, {}]); assert.ok(s.text.length <= 300); assert.match(s.text, /Started as: The bridge closed/); assert.match(s.text, /4 nodes/); assert.match(s.text, /Strongest story \(gossip\)/); assert.match(s.text, /2 fields/); assert.match(s.text, /Model output with chosen coefficients/); assert.equal(s.topId, 'g1'); assert.equal(s.count.event, 1)
  assert.match(R.summaryOf([node('e', 'event')]).text, /No story formed/); assert.equal(R.summaryOf(null).total, 0); assert.ok(R.summaryOf(null).text.length > 0); assert.equal(R.strongest([node('a', 'observation')]), null)
  const nar = R.strongest([node('a', 'rumor'), node('b', 'narrative'), node('c', 'gossip')]); assert.equal(nar.id, 'b'); assert.match(R.describeRun({ from: 'e', steps: 4 }), /run from e: 4 steps/); assert.match(R.describeField({ kind: 'authority', radius: 3 }), /Authority \(authority\): radius 3/)
})
