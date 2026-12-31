import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import * as A from '../utils/OmniAtriumModel.js'

test('the tower: five numbered floors, spine in the middle, targets inside the wall', () => {
  assert.equal(A.ATRIUM.floors, 5); assert.equal(A.floorY(1), 0); assert.equal(A.floorY(5), A.TOP_Y)
  for (let n = 1; n <= 5; n++) assert.equal(A.floorOf(A.floorY(n) + 5), n)
  for (let n = 1; n <= 5; n++) { const t = A.targetById('floor' + n); assert.ok(t); assert.deepEqual([t.pos[0], t.pos[2]], [0, 0], 'spine at the center') }
  for (const t of A.TARGETS) assert.ok(Math.hypot(t.stand[0], t.stand[2]) < A.ATRIUM.radius - 1, t.id)
  assert.ok(!A.targetById('nope'))
})
test('constrain: wall, spine, floor and roof', () => {
  const r = A.constrain({ x: 50, y: 10, z: 0 }, { x: 70, y: 10, z: 0 }); assert.equal(r.hit, 'wall'); assert.ok(Math.hypot(r.x, r.z) <= A.ATRIUM.radius)
  assert.equal(A.constrain({ x: 5, y: 10, z: 0 }, { x: 0.2, y: 10, z: 0 }).hit, 'spine')
  assert.equal(A.constrain({ x: 5, y: 10, z: 0 }, { x: 5, y: -4, z: 0 }).hit, 'floor')
  assert.equal(A.constrain({ x: 5, y: 10, z: 0 }, { x: 5, y: 9999, z: 0 }).hit, 'roof')
  assert.equal(A.constrain({ x: 5, y: 10, z: 0 }, { x: 6, y: 10, z: 0 }).hit, null)
})
test('glides stay clear of the spine and inside the wall, and take a sensible time', () => {
  for (const a of A.TARGETS) for (const b of A.TARGETS) {
    const pts = A.planGlide(a.stand, b.stand), len = A.pathLength(pts), s = A.glideSeconds(len)
    assert.ok(s >= 1.2 && s <= 7, a.id + '>' + b.id)
    for (let f = 0; f <= 1; f += 0.05) { const p = A.pointAt(pts, f); assert.ok(Math.hypot(p[0], p[2]) < A.ATRIUM.radius, 'in wall'); assert.ok(Math.hypot(p[0], p[2]) > A.ATRIUM.spineR, 'clear of spine') }
  }
})
test('thought particles: a cloud inside the tower and off the spine; sparks are short, calm and repeatable', () => {
  const c = A.makeCloud(A.PARTICLES.count, 7); assert.equal(c.length, A.PARTICLES.count * 3)
  for (let i = 0; i < c.length; i += 3) { assert.ok(Math.hypot(c[i], c[i + 2]) <= A.PARTICLES.radius + 0.01); assert.ok(Math.hypot(c[i], c[i + 2]) >= A.PARTICLES.spineClear - 0.01) }
  assert.deepEqual([...A.makeCloud(50, 3)], [...A.makeCloud(50, 3)]); assert.notDeepEqual([...A.makeCloud(50, 3)], [...A.makeCloud(50, 4)])
  const rng = A.makeRng(1); let got = 0
  for (let i = 0; i < 40; i++) { const p = A.planSpark(c, rng); if (p.length) { got++; assert.ok(p.length - 1 <= A.PARTICLES.hops[1]) } const w = A.nextSparkIn(rng); assert.ok(w >= A.PARTICLES.sparkEvery[0] && w <= A.PARTICLES.sparkEvery[1]) }
  assert.ok(got > 20)
  assert.ok(A.PARTICLES.size <= 0.2 && A.PARTICLES.maxSparks <= 3)
})
test('files obey the house rules', () => {
  const m = fs.readFileSync(new URL('../utils/OmniAtriumModel.js', import.meta.url), 'utf8'), code = m.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '')
  for (const w of ['document.', 'window.', 'localStorage', 'Math.random', 'Date.now', 'performance', 'THREE']) assert.ok(!code.includes(w), w)
  for (const f of ['../utils/OmniAtriumModel.js', '../modules/OmniAtrium.js']) { const s = fs.readFileSync(new URL(f, import.meta.url), 'utf8'); assert.ok(!/[\u{1F000}-\u{1FFFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}]/u.test(s), f + ' emoji'); assert.ok(!s.includes('innerHTML'), f) }
})
test('the CEO sphere: home at the top, outside the wall, docks high on any floor, rides take a sensible time', () => {
  assert.ok(A.SPHERE.x - A.SPHERE.r > A.ATRIUM.radius - 1, 'outside the wall'); assert.equal(A.SPHERE.homeY, A.sphereDockY(5))
  for (let f = 1; f <= 5; f++) assert.ok(A.sphereDockY(f) > A.floorY(f))
  assert.equal(A.sphereSeconds(0), A.SPHERE.seconds[0]); assert.equal(A.sphereSeconds(1e6), A.SPHERE.seconds[1]); assert.ok(A.SPHERE.standX < A.ATRIUM.radius)
})
