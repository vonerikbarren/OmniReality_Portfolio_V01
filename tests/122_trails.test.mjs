import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import * as T from '../utils/OmniTrailsModel.js'
import { ATRIUM, floorY } from '../utils/OmniAtriumModel.js'
import { placePods } from '../utils/OmniPodsModel.js'

test('trails: every floor has a path for every pod, a ring, and a stem to each pod', () => {
  for (let f = 1; f <= ATRIUM.floors; f++) {
    const t = T.trailsFor(f), pods = placePods(f); assert.equal(t.paths.length, pods.length); assert.equal(t.stems.length, pods.length); assert.equal(t.ring.length, T.TRAIL.ringSegs + 1)
    assert.ok(Math.abs(t.y - (floorY(f) + T.TRAIL.lift)) < 1e-9)
    t.paths.forEach((p, i) => { const e = p.pts[p.pts.length - 1]; assert.ok(Math.hypot(e[0] - pods[i].x, e[2] - pods[i].z) < 1e-6, 'ends under its pod'); const s = p.pts[0]; assert.ok(Math.abs(Math.hypot(s[0], s[2]) - T.TRAIL.ringR) < 1e-6, 'starts on the ring'); assert.ok(p.pts.every(q => q.every(Number.isFinite) && Math.abs(q[1] - t.y) < 1e-9)) })
    assert.equal(t.paths.filter(p => p.mine).length, f === 3 ? 1 : 0)
    t.stems.forEach((s, i) => { assert.ok(s.b[1] > s.a[1]); assert.ok(s.b[1] <= pods[i].y) })
  }
})
test('trails: a bad floor gives nothing, same every time', () => {
  for (const bad of [0, 6, NaN, 'x', null, undefined]) { const t = T.trailsFor(bad); assert.deepEqual([t.paths.length, t.stems.length, t.ring.length], [0, 0, 0]) }
  assert.deepEqual(T.trailsFor(2), T.trailsFor(2)); assert.deepEqual(T.ringPoints(9), [])
})
test('trails: the paths keep clear of the spine and inside the wall', () => {
  for (let f = 1; f <= ATRIUM.floors; f++) for (const p of T.trailsFor(f).paths) for (const q of p.pts) { const r = Math.hypot(q[0], q[2]); assert.ok(r > ATRIUM.spineR + 1 && r < ATRIUM.radius, 'r ' + r) }
})
test('trails: ribbons are valid triangles and the breathing stays in range', () => {
  const r = T.ribbon([[0, 0, 0], [1, 0, 0], [2, 0, 1]], 0.4); assert.equal(r.positions.length, 18); assert.equal(r.indices.length, 12); assert.ok(r.indices.every(i => i < 6))
  assert.deepEqual(T.ribbon([[0, 0, 0]]), { positions: [], indices: [] }); assert.deepEqual(T.ribbon(null).indices, []); assert.ok(T.ribbon([[0, 0, 0], [1, 0, 0]], NaN).positions.every(Number.isFinite))
  const fr = T.floorRibbon(1); assert.ok(fr.indices.length > 0 && fr.indices.every(i => i < fr.positions.length / 3) && fr.positions.every(Number.isFinite))
  let lo = 9, hi = -9; for (let t = 0; t < 30; t += 0.1) { const b = T.breath(t, 1.3); lo = Math.min(lo, b); hi = Math.max(hi, b) } assert.ok(lo >= T.TRAIL.min - 1e-9 && hi <= T.TRAIL.max + 1e-9 && hi - lo > 0.5); assert.ok(Number.isFinite(T.breath(NaN, NaN)))
})
test('trails: house rules', () => {
  const m = fs.readFileSync(new URL('../utils/OmniTrailsModel.js', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, ''); assert.ok(!/document\.|window\.|localStorage|Math\.random|Date\.now|performance|THREE/.test(m))
  for (const f of ['../utils/OmniTrailsModel.js', '../modules/OmniTrails.js']) { const t = fs.readFileSync(new URL(f, import.meta.url), 'utf8'); assert.ok(!/innerHTML/.test(t)); assert.ok(!/[\u{1F000}-\u{1FFFF}\u2600-\u27BF\u2B00-\u2BFF]/u.test(t)) }
})
