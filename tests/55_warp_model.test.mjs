import test from 'node:test'
import assert from 'node:assert/strict'
import * as W from '../utils/OmniWarpModel.js'
test('sanitizeWarp never throws and stays in range', () => {
  for (const x of [null, undefined, 5, 'x', [], {}, { tiles: 1e9, dur: -4, glow: 'nope', seed: -3 }, { tiles: 'a' }]) { const w = W.sanitizeWarp(x); assert.ok(w.tiles >= 8 && w.tiles <= 2000); assert.ok(w.dur >= 0.2 && w.dur <= 8); assert.ok(Number.isInteger(w.seed) && w.seed >= 0); assert.equal(typeof w.glow, 'number') }
  assert.equal(W.sanitizeWarp({ glow: '#ff0000' }).glow, 0xff0000); assert.equal(W.sanitizeDirection('in'), 'in'); assert.equal(W.sanitizeDirection('x'), 'out')
})
test('the plans are deterministic and the right size', () => {
  const a = W.tilePlan({ tiles: 50, seed: 3 }), b = W.tilePlan({ tiles: 50, seed: 3 }), c = W.tilePlan({ tiles: 50, seed: 4 }); assert.equal(a.length, 50); assert.deepEqual(a, b); assert.notDeepEqual(a, c)
  for (const t of a) { assert.ok(Math.abs(Math.hypot(...t.dir) - 1) < 1e-9); assert.ok(t.delay >= 0 && t.delay < 1) }
  assert.equal(W.particlePlan({ particles: 0 }).length, 0); assert.equal(W.particlePlan({ particles: 30 }).length, 30)
})
test('out goes whole to gone, in goes gone to whole', () => {
  assert.equal(W.phaseAt('out', 0), 0); assert.equal(W.phaseAt('out', 1), 1); assert.equal(W.phaseAt('in', 0), 1); assert.equal(W.phaseAt('in', 1), 0); assert.equal(W.phaseAt('out', NaN), 0); assert.equal(W.phaseAt('in', 5), 0)
  assert.equal(W.objectVisible(0), true); assert.equal(W.objectVisible(0.5), false); assert.equal(W.objectVisible(NaN), true)
})
test('a tile starts whole and ends gone, and never misbehaves', () => {
  const t = W.tilePlan({ tiles: 20, seed: 9 })[3]; const s0 = W.tileState(t, 0), s1 = W.tileState(t, 1)
  assert.equal(s0.t, 0); assert.equal(s0.alpha, 1); assert.ok(s0.scale > 0); assert.equal(s1.t, 1); assert.equal(s1.alpha, 0); assert.equal(s1.scale, 0)
  let last = -1; for (let i = 0; i <= 20; i++) { const s = W.tileState(t, i / 20); assert.ok(s.t >= last - 1e-12); last = s.t; assert.ok(s.glow >= 0 && s.glow <= 1.000001) }
  for (const bad of [null, {}, { delay: NaN }]) { const s = W.tileState(bad, 0.5, 99); assert.ok(Number.isFinite(s.t) && Number.isFinite(s.scale)) }
})
test('particles live and fade; tile counts scale with size', () => {
  const p = { delay: 0.2, life: 0.4 }; assert.equal(W.particleState(p, 0).alpha, 0); assert.ok(W.particleState(p, 0.3).alpha > 0.9); assert.equal(W.particleState(p, 1).alpha, 0)
  assert.ok(W.tilesFor(1, { tiles: 300 }) < W.tilesFor(8, { tiles: 300 })); assert.equal(W.tilesFor(100, { tiles: 5000 }), 2000); assert.ok(W.tilesFor(NaN, {}) >= 8)
})
