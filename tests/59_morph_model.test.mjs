import test from 'node:test'
import assert from 'node:assert/strict'
import * as M from '../utils/OmniMorphModel.js'

test('sanitizeMorph clamps, defaults and survives hostile input', () => {
  for (const x of [null, undefined, 5, 'x', [], {}, { from: '__proto__', to: 7, progress: 9, size: -4, detail: 99, period: 0, colorFrom: 'nope', colorTo: -5, loop: 'x', ease: {} }]) { const s = M.sanitizeMorph(x); assert.ok(M.SHAPES.includes(s.from) && M.SHAPES.includes(s.to)); assert.ok(s.progress >= 0 && s.progress <= 1); assert.ok(s.size >= 0.2 && s.size <= 20); assert.ok(s.detail >= 1 && s.detail <= 5); assert.ok(s.period >= 0.2); assert.ok(Number.isInteger(s.colorFrom) && s.colorTo >= 0) }
  assert.equal(M.sanitizeMorph({ colorFrom: '#ff0000' }).colorFrom, 0xff0000); assert.equal(M.sanitizeMorph({ to: 'icosahedron' }).to, 'icosahedron'); assert.equal(M.sanitizeMorph({ running: 'yes' }).running, false)
})
test('the grid has the right number of points and every shape shares it', () => {
  for (const [L, n] of [[1, 42], [2, 162], [3, 642], [4, 2562]]) { const g = M.unitDirs(L); assert.equal(g.n, n); assert.equal(g.index.length, 3 * 20 * 4 ** L); for (let i = 0; i < g.n; i += 7) assert.ok(Math.abs(Math.hypot(g.dirs[3 * i], g.dirs[3 * i + 1], g.dirs[3 * i + 2]) - 1) < 1e-5) }
  for (const a of M.SHAPES) for (const b of M.SHAPES) { const arr = M.buildMorphArrays(a, b, 2); assert.equal(arr.rA.length, arr.n); assert.equal(arr.rB.length, arr.n); assert.equal(arr.nA.length, 3 * arr.n) }
  assert.equal(M.buildMorphArrays('cube', 'sphere', 2), M.buildMorphArrays('cube', 'sphere', 2), 'cached')
})
test('each shape is a sensible solid: positive radius, fits the unit sphere, unit normals facing outward', () => {
  const g = M.unitDirs(4)
  for (const s of M.SHAPES) {
    let mx = 0, mn = Infinity
    for (let i = 0; i < g.n; i++) { const d = [g.dirs[3 * i], g.dirs[3 * i + 1], g.dirs[3 * i + 2]]; const p = M.shapePoint(s, d); assert.ok(p.r > 0 && Number.isFinite(p.r), s); mx = Math.max(mx, p.r); mn = Math.min(mn, p.r); assert.ok(Math.abs(Math.hypot(...p.n) - 1) < 1e-6, s + ' normal'); assert.ok(p.n[0] * d[0] + p.n[1] * d[1] + p.n[2] * d[2] > 0, s + ' faces outward') }
    assert.ok(mx <= 1.0001 && mx > 0.85, s + ' max ' + mx); assert.ok(mn > 0.3, s + ' min ' + mn)
  }
  assert.equal(M.shapePoint('sphere', [0, 1, 0]).r, 1); const cx = M.shapePoint('cube', [1, 0, 0]); assert.ok(Math.abs(cx.r - 1 / Math.sqrt(3)) < 1e-6); assert.deepEqual(cx.n, [1, 0, 0])
  assert.ok(Math.abs(M.shapePoint('cube', [1, 1, 1]).r - 1) < 1e-6, 'a cube corner touches the unit sphere')
  const t = 1 / Math.sqrt(3); assert.ok(Math.abs(M.shapePoint('tetrahedron', [-t, -t, -t]).r - 1) < 1e-6, 'a tetrahedron corner touches the unit sphere'); assert.ok(Math.abs(M.shapePoint('octahedron', [1, 0, 0]).r - 1) < 1e-6); assert.ok(Math.abs(M.shapePoint('cylinder', [1, 0, 0]).r - 1 / Math.SQRT2) < 1e-6)
  assert.equal(M.shapePoint('nope', [1, 0, 0]).r, 1); assert.ok(Number.isFinite(M.shapePoint('cube', null).r))
})
test('blend: 0 is the first shape, 1 is the second, in between is between', () => {
  const arr = M.buildMorphArrays('sphere', 'cube', 3); const n = arr.n; const p0 = new Float32Array(3 * n), n0 = new Float32Array(3 * n), p1 = new Float32Array(3 * n), n1 = new Float32Array(3 * n), ph = new Float32Array(3 * n), nh = new Float32Array(3 * n)
  M.blendInto(arr, 0, 2, p0, n0); M.blendInto(arr, 1, 2, p1, n1); M.blendInto(arr, 0.5, 2, ph, nh)
  for (let i = 0; i < n; i++) { assert.ok(Math.abs(Math.hypot(p0[3 * i], p0[3 * i + 1], p0[3 * i + 2]) - 2) < 1e-4, 'sphere of size 2'); assert.ok(Math.abs(Math.hypot(nh[3 * i], nh[3 * i + 1], nh[3 * i + 2]) - 1) < 1e-4) }
  for (let i = 0; i < 3 * n; i++) assert.ok(Number.isFinite(p0[i] + p1[i] + ph[i] + n0[i] + n1[i] + nh[i]))
  let moved = 0; for (let i = 0; i < n; i++) { const r0 = Math.hypot(p0[3 * i], p0[3 * i + 1], p0[3 * i + 2]), r1 = Math.hypot(p1[3 * i], p1[3 * i + 1], p1[3 * i + 2]), rh = Math.hypot(ph[3 * i], ph[3 * i + 1], ph[3 * i + 2]); assert.ok(rh >= Math.min(r0, r1) - 1e-4 && rh <= Math.max(r0, r1) + 1e-4); if (Math.abs(r0 - r1) > 0.05) moved++ }
  assert.ok(moved > n / 2, 'the cube really differs from the sphere')
  M.blendInto(arr, 7, 1e9, ph, nh); for (let i = 0; i < 3 * n; i++) assert.ok(Number.isFinite(ph[i]))
})
test('ease, loops, tween, colour', () => {
  for (const e of M.EASES) { assert.equal(M.easeValue(e, 0), 0); assert.equal(M.easeValue(e, 1), 1); let last = -1; for (let i = 0; i <= 10; i++) { const v = M.easeValue(e, i / 10); assert.ok(v >= last - 1e-12); last = v } }
  assert.equal(M.easeValue('x', 0.3), 0.3); assert.equal(M.easeValue('in', NaN), 0)
  assert.equal(M.progressAt({ loop: 'none', progress: 0.4 }, 99), 0.4); assert.equal(M.progressAt({ loop: 'pingpong', period: 4 }, 0), 0); assert.equal(M.progressAt({ loop: 'pingpong', period: 4 }, 2), 1); assert.equal(M.progressAt({ loop: 'pingpong', period: 4 }, 4), 0); assert.equal(M.progressAt({ loop: 'repeat', period: 4 }, 1), 0.25); assert.equal(M.progressAt({ loop: 'repeat', period: 4 }, -3), 0)
  assert.deepEqual(M.stepProgress(0, 1, 0.5, 1), { value: 0.5, done: false }); assert.deepEqual(M.stepProgress(0.8, 1, 1, 1), { value: 1, done: true }); assert.deepEqual(M.stepProgress(1, 0, 0.25, 1), { value: 0.75, done: false }); assert.equal(M.stepProgress(NaN, NaN, NaN, NaN).done, true)
  assert.deepEqual(M.tweenAt(0, 1, 0.5, 1), { value: 0.5, done: false }); assert.deepEqual(M.tweenAt(0.2, 1, 2, 1), { value: 1, done: true }); assert.deepEqual(M.tweenAt(1, 0, 0.25, 1), { value: 0.75, done: false }); assert.deepEqual(M.tweenAt(NaN, NaN, NaN, NaN), { value: 0, done: false })
  assert.equal(M.mixColor(0x000000, 0xffffff, 0.5), 0x808080); assert.equal(M.mixColor(0xff0000, 0x0000ff, 0), 0xff0000); assert.equal(M.mixColor(0xff0000, 0x0000ff, 1), 0x0000ff); assert.equal(M.mixColor('bad', 'bad', 0.5), 0)
  assert.equal(M.describeMorph({ from: 'cube', to: 'sphere', progress: 0.5, loop: 'pingpong', period: 3 }), 'cube to sphere, 50%, pingpong every 3 s')
})
