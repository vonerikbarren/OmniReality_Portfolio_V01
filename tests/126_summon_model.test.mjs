import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import * as S from '../utils/OmniSummonModel.js'

test('summon: three parts in order, and a clean finish', () => {
  assert.deepEqual(S.STAGES, ['wire', 'stream', 'materialize', 'done']); assert.equal(S.stageOf(0), 'wire'); assert.equal(S.stageOf(0.3), 'stream'); assert.equal(S.stageOf(0.6), 'materialize'); assert.equal(S.stageOf(1), 'done'); assert.equal(S.stageOf(-4), 'wire'); assert.equal(S.stageOf(NaN), 'wire'); assert.equal(S.stageOf(9), 'done')
  const a = S.phaseOf(0), z = S.phaseOf(1); assert.deepEqual([a.wire, a.stream, a.material, a.wireAlpha], [0, 0, 0, 1]); assert.deepEqual([z.wire, z.stream, z.material, z.wireAlpha, z.flash, z.scan], [1, 1, 1, 0, 0, 0])
  let last = { wire: -1, stream: -1, material: -1 }; for (let p = 0; p <= 1.0001; p += 0.01) { const x = S.phaseOf(p); for (const k of ['wire', 'stream', 'material']) { assert.ok(x[k] >= last[k] - 1e-9, k + ' never goes back'); assert.ok(x[k] >= 0 && x[k] <= 1) } last = x; assert.ok(x.scan >= 0 && x.scan <= 1 && x.flash >= 0 && x.flash <= 0.6 + 1e-9) }
  assert.ok(S.phaseOf(0.3).wire > 0.5 && S.phaseOf(0.1).material === 0, 'the wireframe draws first, the solid comes last'); assert.ok(S.phaseOf(0.4).stream > 0 && S.phaseOf(0.1).stream === 0)
})
test('summon: wire count is an even number, and never more than there is', () => {
  for (const [t, w] of [[100, 0.5], [101, 0.5], [7, 1], [7, 0], [0, 1], [10, 9], [10, -1], [NaN, 1], [10, NaN]]) { const n = S.wireCount(t, w); assert.ok(n % 2 === 0 && n >= 0 && n <= Math.max(0, Math.floor(Number.isFinite(t) ? t : 0)), t + ' ' + w + ' -> ' + n) }
  assert.equal(S.wireCount(100, 1), 100); assert.equal(S.wireCount(100, 0), 0); assert.equal(S.wireCount(100, 0.5), 50); assert.equal(S.scanY(0, 10, 0.5), 5); assert.equal(S.scanY(0, 10, 7), 10); assert.equal(S.scanY(NaN, NaN, 1), 0)
})
test('summon: streams fly from outside to the wireframe points, the same every time', () => {
  const T = [[1, 0, 0], [0, 1, 0], [0, 0, 1], [-1, 0, 0]], a = S.streamPositions(10, 5, T, 0), b = S.streamPositions(10, 5, T, 1), c = S.streamPositions(10, 6, T, 0)
  assert.equal(a.length, 30); assert.ok(a.every(Number.isFinite)); assert.deepEqual(a, S.streamPositions(10, 5, T, 0)); assert.notDeepEqual(a, c)
  for (let i = 0; i < 10; i++) { assert.ok(Math.abs(Math.hypot(a[i * 3], a[i * 3 + 1], a[i * 3 + 2]) - 2.2) < 1e-9, 'starts on the shell'); const t = T[i % 4]; assert.ok(Math.hypot(b[i * 3] - t[0], b[i * 3 + 1] - t[1], b[i * 3 + 2] - t[2]) < 1e-9, 'ends on its target') }
  assert.equal(S.streamPositions(500, 1, T, 0.5).length, S.LIMITS.streams * 3); assert.deepEqual(S.streamPositions(5, 1, [], 0.5), []); assert.deepEqual(S.streamPositions(5, 1, null, 0.5), []); assert.deepEqual(S.streamPositions(5, 1, [[NaN, 0, 0]], 0.5), []); assert.deepEqual(S.streamPositions(0, 1, T, 0.5), []); assert.ok(S.streamPositions(5, NaN, T, NaN).every(Number.isFinite))
})
test('summon: time, saved settings and the limit on how many run at once', () => {
  assert.equal(S.clampSeconds(2), 2); assert.equal(S.clampSeconds(0.1), 0.8); assert.equal(S.clampSeconds(99), 6); assert.equal(S.clampSeconds('3'), 3); assert.equal(S.clampSeconds('x'), 2.4); assert.equal(S.clampSeconds(null), 2.4)
  assert.deepEqual(S.normalizeSaved(null), { mode: 'full', seconds: 2.4 }); assert.deepEqual(S.normalizeSaved({ mode: 'simple', seconds: 4 }), { mode: 'simple', seconds: 4 }); assert.equal(S.normalizeSaved({ mode: 'weird' }).mode, 'full')
  assert.equal(S.slot(0, 0), 'start'); assert.equal(S.slot(7, 0), 'start'); assert.equal(S.slot(8, 0), 'wait'); assert.equal(S.slot(8, 39), 'wait'); assert.equal(S.slot(8, 40), 'skip')
})
test('summon: house rules', () => {
  const m = fs.readFileSync(new URL('../utils/OmniSummonModel.js', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, ''); assert.ok(!/document\.|window\.|localStorage|Math\.random|Date\.now|new Date|performance|THREE/.test(m)); assert.ok(!/[\u{1F000}-\u{1FFFF}\u2600-\u27BF\u2B00-\u2BFF]/u.test(m))
})
