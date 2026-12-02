import test from 'node:test'
import assert from 'node:assert/strict'
import * as L from '../utils/OmniLoopModel.js'

const NOW = Date.parse('2026-12-02T00:00:00Z')
const day = 86400000
const base = { id: 'tidy', name: 'Tidy old', do: ['Omni Warp out id({item})'], select: { kind: 'note', where: 'older than 30d', limit: 10 } }
const items = [
  { id: 'a', kind: 'note', label: 'Old one', createdAt: new Date(NOW - 40 * day).toISOString() },
  { id: 'b', kind: 'note', label: 'Fresh', createdAt: new Date(NOW - 2 * day).toISOString() },
  { id: 'c', kind: 'note', label: 'Older one', createdAt: new Date(NOW - 90 * day).toISOString() },
  { id: 'd', kind: 'other', label: 'x', createdAt: new Date(NOW - 90 * day).toISOString() },
  { id: 'e', kind: 'note', label: 'No time' }
]

test('sanitizeLoop survives hostile input and is idempotent', () => {
  for (const x of [null, undefined, 5, 'x', [], {}, { id: '__proto__', name: '<b>x</b>', shape: 'Nope', when: { mode: 'every', every: 'soon' }, select: { kind: '__proto__', limit: 1e9 }, do: ['rm -rf', 'Omni Warp out; Omni Delete x', 7, null], caps: { maxItems: -4 }, onError: {}, receipts: 'x' }]) {
    const s = L.sanitizeLoop(x); assert.deepEqual(L.sanitizeLoop(s), s)
    assert.ok(s.select.limit >= 1 && s.select.limit <= L.LIMITS.items); assert.ok(s.caps.maxItems >= 1 && s.caps.maxItems <= L.LIMITS.items); assert.ok(L.ON_ERROR.includes(s.onError)); assert.equal(s.preview, true)
  }
  assert.equal(L.sanitizeLoop({ id: '__proto__' }).id, '')
  assert.equal(L.sanitizeLoop({ when: { mode: 'every', every: 'soon' } }).when.mode, 'manual')
  assert.equal(L.sanitizeLoop({ when: { mode: 'every', every: '2H' } }).when.every, '2h')
})
test('only safe steps survive, and nothing can be chained', () => {
  for (const s of ['Omni Warp out id(a)', 'omni fx run fx(pulse) target(a)', 'Omni Morph go id(a) to(1)']) assert.ok(L.cleanStep(s), s)
  for (const s of ['Omni Node delete id(a) confirm', 'Omni Warp out id(a); Omni Node delete id(b)', 'Omni Warp out id(a)\nOmni Node delete id(b)', 'Omni Warp out `x`', 'Omni Warp out $(x)', 'x', '', 'Omni Warp', 'Omni Warp sideways id(a)']) assert.equal(L.cleanStep(s), '', s)
  assert.equal(L.sanitizeLoop({ do: Array(20).fill('Omni Warp out id({item})') }).do.length, L.LIMITS.steps)
})
test('renderStep only accepts plain ids', () => {
  assert.equal(L.renderStep('Omni Warp out id({item})', 'n_1'), 'Omni Warp out id(n_1)')
  for (const bad of ['a b', 'a;b', '__proto__', '', null, 'x'.repeat(65), 'a)\nOmni']) assert.equal(L.renderStep('Omni Warp out id({item})', bad), null, String(bad))
})
test('parseEvery and parseWhere', () => {
  assert.equal(L.parseEvery('30d'), 30 * 86400); assert.equal(L.parseEvery('90s'), 90); assert.equal(L.parseEvery('59s'), 0); assert.equal(L.parseEvery('400d'), 0); assert.equal(L.parseEvery('x'), 0)
  assert.deepEqual(L.parseWhere('Older than 30d'), { field: 'age', op: 'older', secs: 30 * 86400 })
  assert.equal(L.parseWhere('label contains tidy').op, 'contains'); assert.equal(L.parseWhere('label starts with a').op, 'starts'); assert.equal(L.parseWhere('delete everything'), null); assert.equal(L.parseWhere(''), null)
})
test('selectItems is deterministic, filtered and capped', () => {
  const r = L.selectItems(base, items, NOW); assert.deepEqual(r.ids, ['c', 'a']); assert.equal(r.matched, 2); assert.ok(r.skipped.some(s => s.id === 'e'))
  assert.deepEqual(L.selectItems(base, [...items].reverse(), NOW).ids, r.ids)
  const many = Array.from({ length: 500 }, (_, i) => ({ id: 'n' + i, kind: 'note', label: 'l', createdAt: NOW - 100 * day - i }))
  const c = L.selectItems({ ...base, caps: { maxItems: 7 }, select: { kind: 'note', where: 'older than 30d', limit: 100 } }, many, NOW); assert.equal(c.ids.length, 7); assert.equal(c.capped, true); assert.equal(c.matched, 500)
  assert.ok(L.selectItems({ ...base, select: { limit: 9999 } }, many, NOW).ids.length <= L.LIMITS.items)
  assert.deepEqual(L.selectItems({ ...base, select: { kind: 'note', where: 'label is fresh' } }, items, NOW).ids, ['b'])
  assert.deepEqual(L.selectItems(base, [null, 5, { id: 'bad id' }], NOW).ids, [])
})
test('planRun builds the exact commands and lintLoop explains problems', () => {
  const p = L.planRun(base, items, NOW); assert.deepEqual(p.steps.map(s => s.command), ['Omni Warp out id(c)', 'Omni Warp out id(a)']); assert.deepEqual(p.issues, [])
  assert.ok(L.lintLoop({ id: 'x y', do: ['Omni Node delete id(a)'], select: { where: 'eat it' } }).length >= 3)
  assert.ok(L.lintLoop({ id: 'x', do: [] }).some(s => /no steps/.test(s)))
  assert.ok(L.lintLoop({ id: 'x', do: ['Omni Warp out'], when: { mode: 'every', every: '5s' } }).some(s => /every/.test(s)))
})
test('receipts: a preview runs nothing, a run counts minutes once and stays capped', () => {
  const plan = L.planRun(base, items, NOW)
  const pv = L.makeReceipt({ ...base, estimate: { minutesSavedPerRun: 5 } }, plan, [], NOW, { preview: true }); assert.equal(pv.ran, 0); assert.equal(pv.minutesSaved, 0); assert.ok(pv.lines[0].startsWith('(would run)'))
  const res = plan.steps.map((s, i) => ({ item: s.item, command: s.command, ok: i === 0 }).valueOf()); res[1].error = 'nope'
  const r = L.makeReceipt({ ...base, estimate: { minutesSavedPerRun: 5 } }, plan, res, NOW); assert.equal(r.ran, 1); assert.equal(r.failed, 1); assert.equal(r.minutesSaved, 5)
  const loop = L.sanitizeLoop({ ...base, receipts: Array.from({ length: 30 }, () => r) }); assert.equal(loop.receipts.length, L.LIMITS.receipts)
})
test('imports are safe by default, and schedules are computed', () => {
  const i = L.importLoop({ ...base, preview: false, when: { mode: 'every', every: '1h' }, receipts: [{ ran: 5 }] }); assert.equal(i.preview, true); assert.equal(i.when.mode, 'manual'); assert.deepEqual(i.receipts, [])
  const s = { ...base, when: { mode: 'every', every: '1h' } }; assert.equal(L.nextDue(s, 0, 1000), 1000 + 3600000); assert.equal(L.nextDue(s, 500, 1000), 500 + 3600000); assert.equal(L.nextDue(base, 0, 1), null)
  assert.equal(L.sanitizeLoops([base, base, { id: 'z' }, 5]).length, 2)
  assert.ok(/Tidy old: 1 step on note/.test(L.describeLoop(base)))
})
