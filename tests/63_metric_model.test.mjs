import test from 'node:test'
import assert from 'node:assert/strict'
import * as M from '../utils/OmniMetricModel.js'

test('sanitizeMetric clamps, defaults and survives hostile input', () => {
  for (const x of [null, undefined, 5, 'x', [], {}, { metric: '__proto__', shape: {}, size: 1e9, min: 'a', max: -5, smooth: 7, label: '<i>x</i>' }]) { const s = M.sanitizeMetric(x); assert.ok(M.getMetric(s.metric)); assert.ok(M.SHAPES.includes(s.shape)); assert.ok(s.size >= 0.3 && s.size <= 10); assert.ok(s.max > s.min); assert.ok(s.smooth >= 0 && s.smooth <= 0.95); assert.deepEqual(M.sanitizeMetric(s), s); assert.ok(!/[<>]/.test(s.label)) }
  assert.equal(M.sanitizeMetric({ metric: 'heapMB' }).metric, 'heapMB'); assert.equal(M.sanitizeMetric({ metric: 'constructor' }).metric, 'fps'); assert.equal(M.getMetric('toString'), null)
})
test('every metric has sane thresholds and a unique id and env key', () => {
  assert.equal(new Set(M.METRICS.map(d => d.id)).size, M.METRICS.length); assert.equal(new Set(M.METRICS.map(d => d.env)).size, M.METRICS.length)
  for (const d of M.METRICS) { assert.ok(d.max > d.min, d.id); if (d.good === 'high') assert.ok(d.bad <= d.warn, d.id); if (d.good === 'low') assert.ok(d.bad >= d.warn, d.id) }
})
test('levels follow the direction of good, and no reading is honest', () => {
  assert.equal(M.levelOf(60, 'fps'), 'ok'); assert.equal(M.levelOf(20, 'fps'), 'warn'); assert.equal(M.levelOf(5, 'fps'), 'bad')
  assert.equal(M.levelOf(10, 'frameMs'), 'ok'); assert.equal(M.levelOf(30, 'frameMs'), 'warn'); assert.equal(M.levelOf(60, 'frameMs'), 'bad')
  assert.equal(M.levelOf(8, 'cores'), 'info'); for (const v of [null, undefined, '', NaN, 'x']) assert.equal(M.levelOf(v, 'fps'), 'none'); assert.equal(M.levelOf(5, 'nope'), 'none')
})
test('normalize, smoothing, history and summary', () => {
  assert.equal(M.normalize(60, { metric: 'fps' }), 0.5); assert.equal(M.normalize(999, { metric: 'fps' }), 1); assert.equal(M.normalize(-4, { metric: 'fps' }), 0); assert.equal(M.normalize(null, { metric: 'fps' }), null); assert.equal(M.normalize(5, { metric: 'fps', min: 0, max: 10 }), 0.5)
  assert.equal(M.smoothStep(null, 10, 0.5), 10); assert.equal(M.smoothStep(10, 20, 0.5), 15); assert.equal(M.smoothStep(10, 20, 0), 20); assert.equal(M.smoothStep(10, null, 0.5), null)
  const h0 = [1, 2]; const h1 = M.pushSample(h0, 3); assert.deepEqual(h0, [1, 2]); assert.deepEqual(h1, [1, 2, 3]); assert.deepEqual(M.pushSample(h1, null), [1, 2, 3]); assert.equal(M.pushSample(Array(500).fill(1), 2).length, M.LIMITS.history); assert.deepEqual(M.pushSample('x', 1), [1])
  assert.deepEqual(M.summarize([2, 4, 6]), { n: 3, min: 2, max: 6, avg: 4, last: 6 }); assert.equal(M.summarize([]).n, 0); assert.equal(M.summarize(null).avg, null)
})
test('formatting and the body', () => {
  assert.equal(M.formatValue(59.6, 'fps'), '60 fps'); assert.equal(M.formatValue(12.34, 'frameMs'), '12.3 ms'); assert.equal(M.formatValue(null, 'fps'), 'not available'); assert.equal(M.formatValue(1500000, 'triangles'), '1.50M tris'); assert.equal(M.formatValue(42000, 'triangles'), '42k tris'); assert.equal(M.formatValue(5, 'nope'), 'not available')
  const cube = M.bodyFor(60, { metric: 'fps', size: 2 }); assert.equal(cube.level, 'ok'); assert.equal(cube.color, M.LEVEL_COLORS.ok); assert.ok(cube.scale[0] === cube.scale[1] && cube.scale[1] === cube.scale[2])
  const bar = M.bodyFor(120, { metric: 'fps', shape: 'bar', size: 4 }); assert.equal(bar.scale[1], 4); assert.equal(bar.scale[0], 2)
  const none = M.bodyFor(null, { metric: 'fps' }); assert.equal(none.level, 'none'); assert.equal(none.n, null); assert.ok(none.scale[0] > 0)
  assert.deepEqual(M.envKeysFor([{ metric: 'fps' }, { metric: 'fps' }, 'battery', 'nope']), ['fps', 'batteryPct'])
  assert.ok(/Frames per second: 60 fps \(ok\)/.test(M.describeMetric({ metric: 'fps' }, 60)))
})
