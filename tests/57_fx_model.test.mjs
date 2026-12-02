import test from 'node:test'
import assert from 'node:assert/strict'
import * as F from '../utils/OmniFXModel.js'
import { ANIMS } from '../utils/OmniRhythmModel.js'

test('the registry holds every Rhythm animation and Warp, each with a category and limits', () => {
  for (const a of ANIMS) { const e = F.getFx(a); assert.ok(e, a); assert.equal(e.category, 'nodeMotion'); assert.equal(e.status, 'live'); assert.equal(e.run.system, 'rhythm') }
  assert.equal(F.getFx('warpOut').run.system, 'warp'); assert.equal(F.getFx('warpIn').run.op, 'in')
  for (const e of F.listFx()) { assert.ok(F.CATEGORIES.includes(e.category)); assert.ok(e.cost > 0); assert.ok(F.CALM.includes(e.calm)); assert.ok(e.targets.length > 0); for (const [lo, hi, d] of Object.values(e.params)) assert.ok(lo <= d && d <= hi) }
  assert.equal(new Set(F.listFx().map(e => e.id)).size, F.listFx().length, 'ids are unique')
  assert.ok(F.listFx({ category: 'camera' }).length >= 1); assert.ok(F.listFx({ status: 'planned' }).length >= 1)
})

test('sanitizeCall clamps, rejects unknown effects, and survives hostile input', () => {
  assert.equal(F.sanitizeCall(null), null); assert.equal(F.sanitizeCall({ fx: 'nope' }), null); assert.equal(F.sanitizeCall({ fx: '__proto__' }), null)
  const c = F.sanitizeCall({ fx: 'pulse', params: { amount: 99, attack: -4, junk: 1 }, target: { type: 'node', id: 'n1' }, seed: -5, ease: 'x', label: '<b>hi</b>' })
  assert.equal(c.params.amount, 2); assert.equal(c.params.attack, 0); assert.ok(!('junk' in c.params)); assert.equal(c.seed, 0); assert.equal(c.ease, 'out'); assert.ok(!c.label.includes('<'))
  const w = F.sanitizeCall({ fx: 'warpOut', params: { tiles: 1e9 }, target: { type: 'inView', limit: 9999 } }); assert.equal(w.params.tiles, 2000); assert.equal(w.target.limit, F.LIMITS.targets)
  const k = F.sanitizeCall({ fx: 'pulse', target: { type: 'camera' } }); assert.ok(F.getFx('pulse').targets.includes(k.target.type), 'a target the effect does not allow falls back')
  for (const bad of [undefined, 5, 'x', [], { fx: {} }, { fx: 'pulse', params: 5, target: 'x' }]) { const r = F.sanitizeCall(bad); assert.ok(r === null || typeof r === 'object') }
})

test('targets: sorted, capped, deduplicated, and the same world gives the same list', () => {
  const nodes = []; for (let i = 0; i < 200; i++) nodes.push({ id: 'n' + String(i).padStart(3, '0'), kind: i % 2 ? 'sound' : 'box', inView: i < 120 })
  const world = { nodes, selected: ['n005', 'n001', 'zzz'] }
  const view = F.targetsFor({ fx: 'pulse', target: { type: 'inView' } }, world); assert.equal(view.length, 64); assert.deepEqual(view, [...view].sort()); assert.deepEqual(view, F.targetsFor({ fx: 'pulse', target: { type: 'inView' } }, world))
  assert.deepEqual(F.targetsFor({ fx: 'pulse', target: { type: 'selected' } }, world), ['n001', 'n005'])
  assert.equal(F.targetsFor({ fx: 'pulse', target: { type: 'kind', kind: 'sound', limit: 10 } }, world).length, 10)
  assert.deepEqual(F.targetsFor({ fx: 'pulse', target: { type: 'nodes', ids: ['n003', 'n003', 'nope'] } }, world), ['n003'])
  assert.deepEqual(F.targetsFor({ fx: 'pulse', target: { type: 'node', id: 'missing' } }, world), []); assert.deepEqual(F.targetsFor({ fx: 'pulse' }, null), [])
})

test('planBatch keeps to the budget, never runs half a job, and explains what it dropped', () => {
  const nodes = []; for (let i = 0; i < 30; i++) nodes.push({ id: 'n' + i, kind: 'box', inView: true })
  const world = { nodes, selected: [] }
  const warp = { fx: 'warpOut', params: { tiles: 240 }, target: { type: 'inView' } }   // 8 points each
  const p = F.planBatch([warp], { world, budget: 40 }); assert.equal(p.jobs.length, 5); assert.ok(p.cost <= 40); assert.ok(p.dropped.some(d => d.reason === 'over the cost budget'))
  const q = F.planBatch([{ fx: 'pulse', target: { type: 'inView' } }], { world, maxActive: 10 }); assert.equal(q.jobs.length, 10); assert.ok(q.dropped.some(d => d.reason === 'too many running'))
  const r = F.planBatch([{ fx: 'pulse', target: { type: 'inView' } }], { world, maxActive: 10, activeCount: 7 }); assert.equal(r.jobs.length, 3)
  const planned = F.planBatch([{ fx: 'sky', target: { type: 'scene' } }, { fx: 'nope' }], { world }); assert.equal(planned.jobs.length, 0); assert.deepEqual(planned.dropped.map(d => d.reason), ['not built yet', 'unknown effect'])
  assert.equal(F.planBatch(null, {}).jobs.length, 0); assert.equal(F.planBatch([{ fx: 'pulse', target: { type: 'node', id: 'zz' } }], { world }).dropped[0].reason, 'no target')
})

test('the plan is deterministic and each target gets its own seed', () => {
  const nodes = ['a', 'b', 'c'].map(id => ({ id, kind: 'box', inView: true })); const call = { fx: 'shake', seed: 9, target: { type: 'inView' } }
  const a = F.planBatch([call], { world: { nodes } }), b = F.planBatch([call], { world: { nodes } }); assert.deepEqual(a, b)
  assert.equal(new Set(a.jobs.map(j => j.seed)).size, 3); assert.notDeepEqual(a.jobs.map(j => j.seed), F.planBatch([{ ...call, seed: 10 }], { world: { nodes } }).jobs.map(j => j.seed))
  assert.equal(F.seedFor(1, 2), F.seedFor(1, 2)); assert.ok(F.seedFor(1, 2) >= 0)
})

test('calm: flashing and trembling are skipped, motion is softened, warp is instant', () => {
  assert.equal(F.calmCall({ fx: 'flash', target: { type: 'selected' } }), null); assert.equal(F.calmCall({ fx: 'shake', target: { type: 'selected' } }), null)
  const p = F.calmCall({ fx: 'pulse', params: { amount: 1 }, target: { type: 'selected' } }); assert.equal(p.calm, true); assert.equal(p.params.amount, 0.4)
  assert.equal(F.calmCall({ fx: 'warpOut', target: { type: 'selected' } }).calm, true); assert.equal(F.calmCall({ fx: 'nope' }), null)
  const world = { nodes: [{ id: 'a', kind: 'box', inView: true }], selected: ['a'] }
  const plan = F.planBatch([{ fx: 'flash', target: { type: 'selected' } }, { fx: 'pulse', target: { type: 'selected' } }], { world, calm: true })
  assert.equal(plan.jobs.length, 1); assert.equal(plan.jobs[0].fx, 'pulse'); assert.equal(plan.jobs[0].calm, true); assert.equal(plan.dropped[0].reason, 'skipped for reduced motion')
})

test('duration, cost and description', () => {
  assert.equal(F.durationOf({ fx: 'pulse', params: { attack: 0.1, decay: 0.4 } }), 0.5); assert.equal(F.durationOf({ fx: 'warpOut', params: { dur: 2 } }), 2); assert.equal(F.durationOf({ fx: 'nope' }), 0)
  assert.ok(F.costOf({ fx: 'warpOut', params: { tiles: 2000 } }) > F.costOf({ fx: 'warpOut', params: { tiles: 100 } })); assert.equal(F.costOf({ fx: 'nope' }), 0)
  assert.equal(F.describeCall({ fx: 'pulse', target: { type: 'inView' } }), 'Pulse on nodes in view'); assert.equal(F.describeCall(5), 'unknown effect')
})
