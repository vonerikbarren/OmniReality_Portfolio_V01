import test from 'node:test'
import assert from 'node:assert/strict'
import * as P from '../utils/OmniPerformanceModel.js'

const ev = (t, key = 'KeyA', edge = 'down', vel = 1) => ({ t, key, edge, vel })
test('sanitizePerformance and sanitizeTake survive hostile input and are idempotent', () => {
  for (const x of [null, undefined, 5, 'x', [], {}, { id: '__proto__', name: '<b>', seed: 1e99, layers: [null, 5, { key: '__proto__' }, { key: 'KeyA', call: { fx: 'nope' } }, { key: 'KeyA', call: { fx: 'pulse' } }], events: [{ key: 'KeyA', t: -5 }, { key: 'bad key' }, 7, { key: 'KeyB', t: 1e12, vel: 9 }] }]) {
    const p = P.sanitizePerformance(x); assert.deepEqual(P.sanitizePerformance(p), p); const t = P.sanitizeTake(x); assert.deepEqual(P.sanitizeTake(t), t)
    assert.ok(t.events.every(e => e.t >= 0 && e.t <= P.LIMITS.duration && e.vel >= 0 && e.vel <= 1)); assert.ok(t.duration >= (t.events.at(-1)?.t ?? 0)); assert.equal(P.sanitizePerformance({ id: '__proto__' }).id, '')
  }
  assert.equal(P.sanitizePerformance({ layers: [{ key: 'KeyA', call: { fx: 'pulse' } }, { key: 'KeyA', call: { fx: 'nope' } }] }).layers.length, 1)
})
test('limits on layers per key and in total', () => {
  const many = Array.from({ length: 10 }, () => ({ key: 'KeyA', call: { fx: 'pulse' } })); assert.equal(P.sanitizePerformance({ layers: many }).layers.length, P.LIMITS.perKey)
  const keys = Array.from({ length: 100 }, (_, i) => ({ key: 'Key' + i.toString(36).toUpperCase() + 'X', call: { fx: 'pulse' } })); assert.ok(P.sanitizePerformance({ layers: keys }).layers.length <= P.LIMITS.layers)
  assert.ok(P.defaultPerformance().layers.length >= 9)
})
test('compact sorts, drops duplicates and caps events per second and in total', () => {
  assert.deepEqual(P.compact([ev(300), ev(100), ev(100), ev(200, 'KeyB')]).map(e => e.t), [100, 200, 300])
  const burst = Array.from({ length: 100 }, (_, i) => ev(i * 5, 'KeyA' ))
  assert.ok(P.compact(burst).length <= P.LIMITS.perSecond + 0 && P.compact(burst, { perSecond: 5 }).length === 5)
  const long = Array.from({ length: 9000 }, (_, i) => ev(i * 60, 'KeyB', i % 2 ? 'up' : 'down')); assert.ok(P.compact(long, { perSecond: 1000 }).length <= P.LIMITS.events)
  assert.deepEqual(P.compact('x'), [])
})
test('quantize snaps to a grid and keeps things in order', () => {
  assert.deepEqual(P.quantize([ev(137), ev(262, 'KeyB')], 100).map(e => e.t), [100, 300]); assert.deepEqual(P.quantize([ev(137)], 1).map(e => e.t), [140])
})
test('eventsBetween is exclusive at the start and inclusive at the end', () => {
  const take = P.sanitizeTake({ events: [ev(0), ev(100), ev(200), ev(300)] })
  assert.deepEqual(P.eventsBetween(take, 0, 200).map(e => e.t), [100, 200]); assert.deepEqual(P.eventsBetween(take, -1, 100).map(e => e.t), [0, 100]); assert.deepEqual(P.eventsBetween(take, 300, 900), []); assert.deepEqual(P.eventsBetween(take, 200, 100), []); assert.equal(P.eventsBetween(take, 0, 300)[0].index, 1)
  let seen = []; for (let a = -1, b = 49; a < 400; a = b, b += 50) seen.push(...P.eventsBetween(take, a, b).map(e => e.t)); assert.deepEqual(seen, [0, 100, 200, 300], 'stepping in windows sees every event once')
})
test('fireCalls: the same event always makes the same calls, velocity scales amount', () => {
  const perf = P.defaultPerformance(); const a = P.fireCalls(perf, ev(0, 'KeyA', 'down', 1), 7, 3), b = P.fireCalls(perf, ev(0, 'KeyA', 'down', 1), 7, 3); assert.deepEqual(a, b); assert.equal(a.length, 1); assert.equal(a[0].fx, 'pulse'); assert.equal(a[0].target.type, 'inView')
  assert.notEqual(P.fireCalls(perf, ev(0, 'KeyA'), 7, 4)[0].seed, a[0].seed)
  const soft = P.fireCalls(perf, ev(0, 'KeyA', 'down', 0), 7, 3)[0]; assert.ok(soft.params.amount < a[0].params.amount)
  assert.deepEqual(P.fireCalls(perf, ev(0, 'KeyZ'), 7, 0), []); assert.deepEqual(P.fireCalls(perf, ev(0, 'KeyA', 'up'), 7, 0), []); assert.deepEqual(P.fireCalls(null, null, 0, 0), [])
})
test('appendEvent never changes the old list and honours the caps', () => {
  const l0 = []; const r = P.appendEvent(l0, ev(10)); assert.equal(l0.length, 0); assert.equal(r.events.length, 1); assert.equal(P.appendEvent(r.events, { key: 'x y' }).accepted, false)
  let l = []; for (let i = 0; i < 50; i++) l = P.appendEvent(l, ev(i)).events; assert.equal(l.length, P.LIMITS.perSecond)
})
test('the playback clock follows the delta and speed, stops or wraps at the end', () => {
  assert.deepEqual(P.stepClock(0, 0.5, 1, 2000), { t: 500, ended: false }); assert.equal(P.stepClock(0, 0.5, 2, 2000).t, 1000); assert.deepEqual(P.stepClock(1900, 0.5, 1, 2000), { t: 2000, ended: true })
  const w = P.stepClock(1900, 0.5, 1, 2000, true); assert.ok(w.wrapped && w.t === 400 && !w.ended); assert.equal(P.stepClock(0, 5, 1, 2000).t, 1000, 'a huge delta is capped to one second'); assert.equal(P.stepClock(0, 1, 99, 99999).t, 4000); assert.equal(P.stepClock(NaN, NaN, NaN, NaN).t, 0)
})
test('formatting', () => {
  assert.equal(P.formatTime(65000), '1:05'); assert.equal(P.formatTime(-4), '0:00'); const t = P.sanitizeTake({ name: 'Opening', events: [ev(0), ev(2000, 'KeyB')], performance: P.defaultPerformance() })
  assert.deepEqual(P.summarizeTake(t), { events: 2, seconds: 2, keys: 2, layers: P.defaultPerformance().layers.length }); assert.ok(/Opening: 2 events, 0:02/.test(P.describeTake(t)))
})
