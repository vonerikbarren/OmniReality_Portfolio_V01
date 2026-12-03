import test from 'node:test'
import assert from 'node:assert/strict'
import * as C from '../utils/OmniSemanticChangeModel.js'

test('sanitizeChange refuses anything that is not one of the six axes, and cleans the rest', () => {
  for (const x of [null, undefined, 5, 'x', [], {}, { axis: '__proto__' }, { axis: 'nope' }, { axis: 'power', dir: 'sideways' }, { axis: 'power', dir: NaN }]) assert.equal(C.sanitizeChange(x), null, JSON.stringify(x))
  const s = C.sanitizeChange({ axis: 'POWER', dir: 'down', rate: 99, scale: -4, hold: 'yes' }); assert.deepEqual(s, { v: 1, axis: 'power', dir: -1, rate: 4, scale: 0.25, hold: false }); assert.deepEqual(C.sanitizeChange(s), s)
  assert.equal(C.sanitizeChange({ axis: 'time' }).dir, 1); assert.equal(C.sanitizeChange({ axis: 'time', dir: 0 }).dir, 0); assert.equal(C.sanitizeChange({ axis: 'time', dir: -3 }).dir, -1); assert.equal(C.sanitizeChange({ axis: 'time', hold: true }).hold, true)
})
test('every direction of every axiom is coded with at least two cues, and hold changes nothing', () => {
  assert.deepEqual(C.AXES.slice().sort(), ['expression', 'identity', 'information', 'power', 'space', 'time'])
  for (const axis of C.AXES) for (const dir of [1, -1]) { const cues = C.activeCues(C.cuesAt({ axis, dir }, 1)); assert.ok(cues.length >= 2, axis + ' ' + dir + ' has ' + cues.join(',')) }
  for (const axis of C.AXES) assert.deepEqual(C.activeCues(C.cuesAt({ axis, dir: 0 }, 1)), [], axis); for (const axis of C.AXES) assert.deepEqual(C.activeCues(C.cuesAt({ axis, dir: 1 }, 0)), [], axis + ' at p=0 is the node as it was')
  assert.deepEqual(C.cuesAt(null, 1), { ...C.NEUTRAL }); assert.ok(C.activeCues(C.cuesAt({ axis: 'power', dir: 1 }, NaN)).length === 0)
})
test('the cues move the way the legend says', () => {
  const g = (axis, dir, p = 1, scale = 1) => C.cuesAt({ axis, dir, scale }, p)
  assert.ok(g('power', 1).size > 1 && g('power', 1).brightness > 0 && g('power', -1).size < 1 && g('power', -1).brightness < 0)
  assert.ok(g('time', 1).spin > 0 && g('time', -1).spin < 0 && g('time', 1).marker > 0); assert.ok(g('expression', 1).warm > 0 && g('expression', -1).warm < 0 && g('expression', 1).pulse > 0)
  assert.ok(g('space', 1).distance < 1 && g('space', -1).distance > 1 && g('space', 1).line > 0); assert.ok(g('information', 1).density > 0 && g('information', -1).clarity < 1 && g('information', -1).grey > 0)
  assert.ok(g('identity', 1).outline > 0 && g('identity', 1).halo > 0 && g('identity', -1).wobble > 0 && g('identity', -1).flicker > 0)
  assert.ok(g('power', 1, 1, 2).size > g('power', 1, 1, 1).size, 'a larger scale is a larger change'); assert.ok(g('power', 1, 0.5).size < g('power', 1, 1).size && g('power', 1, 0.5).size > 1)
  for (const axis of C.AXES) for (const dir of [1, -1]) for (const v of Object.values(C.cuesAt({ axis, dir, scale: 2 }, 1))) assert.ok(Number.isFinite(v))
})
test('a run arrives, holds or rests, returns, and is done', () => {
  const c = { axis: 'power', dir: 1, rate: 1 }; const d = C.durationOf(c); assert.equal(d, 2.2); assert.equal(C.durationOf({ axis: 'power', rate: 2 }), 1.1); assert.equal(C.durationOf(null), 0)
  assert.equal(C.progressAt(c, 0).phase, 'arrive'); assert.equal(C.progressAt(c, d + 0.1).phase, 'rest'); assert.equal(C.progressAt(c, d + 0.1).p, 1); assert.equal(C.progressAt(c, d + 0.6 + 0.5).phase, 'return'); assert.ok(C.progressAt(c, d + 0.6 + 0.5).p < 1); assert.equal(C.progressAt(c, 999).phase, 'done'); assert.equal(C.progressAt(c, 999).p, 0)
  assert.deepEqual(C.progressAt({ ...c, hold: true }, 999), { p: 1, phase: 'hold' }); assert.equal(C.progressAt(null, 3).phase, 'done'); assert.equal(C.progressAt(c, -5).p, 0)
})
test('the legend has one row per axiom with both cues, and describes each change', () => {
  const l = C.legend(); assert.equal(l.length, 6); for (const r of l) assert.ok(r.main && r.redundant && r.up && r.down && r.symbol, r.axis)
  assert.match(C.describeChange({ axis: 'time', dir: 'up' }), /faster/); assert.match(C.describeChange({ axis: 'space', dir: 'down' }), /further/); assert.equal(C.describeChange({ axis: 'time', dir: 0 }), 'time hold: nothing changes'); assert.equal(C.describeChange(null), 'not a change')
})
test('the reading test is seeded, balanced and scored by axis', () => {
  const a = C.makeRounds(7, 12), b = C.makeRounds(7, 12), c = C.makeRounds(8, 12); assert.deepEqual(a, b); assert.notDeepEqual(a, c); assert.equal(a.length, 12)
  const counts = {}; for (const r of C.makeRounds(3, 36)) counts[r.axis] = (counts[r.axis] ?? 0) + 1; assert.ok(Object.values(counts).every(n => n === 6), JSON.stringify(counts)); assert.equal(C.makeRounds(1, 1).length, 3); assert.equal(C.makeRounds(1, 9999).length, 36); assert.equal(C.makeRounds(NaN, NaN).length, 12)
  const rounds = [{ index: 0, axis: 'power', dir: 1 }, { index: 1, axis: 'power', dir: -1 }, { index: 2, axis: 'time', dir: 1 }, { index: 3, axis: 'space', dir: 1 }]
  const s = C.scoreAnswers(rounds, [{ index: 0, axis: 'power', dir: 'up' }, { index: 1, axis: 'time', dir: 'up' }, { index: 2, axis: 'time' }, { index: 9, axis: 'power' }, null, { index: 3, axis: 'nope' }])
  assert.equal(s.total, 4); assert.equal(s.answered, 3); assert.equal(s.correct, 2); assert.equal(s.byAxis.power.pct, 0.5); assert.ok(s.byAxis.power.needsBetterChannel); assert.equal(s.byAxis.time.pct, 1); assert.ok(!s.byAxis.time.needsBetterChannel); assert.equal(s.byAxis.space.pct, null); assert.equal(s.dirPct, 0.5); assert.deepEqual(s.confusions, [{ shown: 'power', read: 'time', count: 1 }])
  assert.equal(C.scoreAnswers(null, null).pct, null); assert.match(C.summarize(s), /power: 50%.*needs a better channel/); assert.match(C.summarize(null), /no answers/)
})
test('several people add together', () => {
  const r = C.makeRounds(2, 6); const person = (right) => ({ rounds: r, answers: r.map(x => ({ index: x.index, axis: right ? x.axis : 'identity' })) }); const m = C.mergeScores([person(true), person(true), person(false)]); assert.equal(m.total, 18); assert.equal(m.answered, 18)
  assert.ok(m.pct > 0.6 && m.pct < 0.8); assert.equal(C.mergeScores(null).total, 0)
})
