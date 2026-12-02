import test from 'node:test'
import assert from 'node:assert/strict'
import * as R from '../utils/OmniOrbitRideModel.js'
import { fromPreset, sanitizeOrbit } from '../utils/OmniOrbitModel.js'

test('sanitizeRide survives hostile input and is idempotent', () => {
  for (const x of [null, undefined, 5, 'x', [], {}, { phase: '__proto__', blend: 9, t: -4, done: 'yes' }]) { const s = R.sanitizeRide(x); assert.deepEqual(R.sanitizeRide(s), s); assert.ok(R.RIDE_PHASES.includes(s.phase) && s.blend >= 0 && s.blend <= 1 && s.t >= 0) }
})
test('a ride goes in, rides by the clock, and goes out', () => {
  const orbit = sanitizeOrbit({ iterations: 1, arcs: [{ seconds: 2 }] }); let s = R.startRide(); const seen = [s.phase]
  for (let i = 0; i < 400; i++) { s = R.stepRide(s, 0.05, { orbit, glide: 1 }); if (seen.at(-1) !== s.phase) seen.push(s.phase); if (s.ended) break }
  assert.deepEqual(seen, ['in', 'ride', 'out', 'off']); assert.ok(s.done && s.ended)
})
test('the path time does not depend on the frame rate', () => {
  const orbit = sanitizeOrbit({ iterations: 0, arcs: [{ seconds: 10 }] }); const run = (dt) => { let s = { phase: 'ride', blend: 1, t: 0 }; for (let i = 0; i < 2 / dt; i++) s = R.stepRide(s, dt, { orbit }); return s.t }
  assert.ok(Math.abs(run(0.01) - run(0.1)) < 0.01); assert.ok(Math.abs(run(0.02) - 2) < 0.01)
})
test('pause holds the path, speed scales it, a huge delta is capped, calm skips the glides', () => {
  const orbit = sanitizeOrbit({ iterations: 0 }); assert.equal(R.stepRide({ phase: 'ride', blend: 1, t: 3 }, 0.5, { orbit, paused: true }).t, 3); assert.equal(R.stepRide({ phase: 'ride', blend: 1, t: 0 }, 0.5, { orbit, speed: 2 }).t, 1)
  assert.equal(R.stepRide({ phase: 'ride', blend: 1, t: 0 }, 99, { orbit }).t, 1); assert.equal(R.stepRide({ phase: 'ride', blend: 1, t: 0 }, 1, { orbit, speed: 99 }).t, 8)
  assert.equal(R.stepRide(R.startRide(), 0.01, { orbit, calm: true }).phase, 'ride'); assert.ok(R.stepRide({ phase: 'out', blend: 1, t: 0 }, 0.01, { calm: true }).ended)
  assert.equal(R.stepRide(R.startRide(), NaN, {}).blend, 0)
})
test('a forever orbit never finishes; letting go glides out from wherever it is', () => {
  const orbit = sanitizeOrbit({ iterations: 0, arcs: [{ seconds: 1 }] }); let s = { phase: 'ride', blend: 1, t: 0 }; for (let i = 0; i < 500; i++) s = R.stepRide(s, 0.1, { orbit }); assert.equal(s.phase, 'ride'); assert.equal(s.done, false)
  const half = R.requestExit({ phase: 'in', blend: 0.4, t: 0 }); assert.equal(half.phase, 'out'); assert.equal(half.blend, 0.4); assert.equal(R.requestExit({ phase: 'off' }).phase, 'off'); assert.equal(R.requestExit(null).phase, 'off')
})
test('riderPoint puts the path around a base point and eases the glide', () => {
  const orbit = fromPreset('circle'); const p = R.riderPoint(orbit, { phase: 'ride', blend: 1, t: 0 }, [10, 0, 0]); assert.equal(p.center[0], 10); assert.equal(p.blend, 1)
  const dist = Math.hypot(p.pos[0] - p.center[0], p.pos[1] - p.center[1], p.pos[2] - p.center[2]); assert.ok(Math.abs(dist - orbit.radius) < 0.01, 'on the circle')
  assert.equal(R.riderPoint(orbit, { phase: 'in', blend: 0.5, t: 0 }).blend, 0.5); assert.equal(R.smooth(0), 0); assert.equal(R.smooth(2), 1); assert.deepEqual(R.riderPoint(null, null, 'x').center, [0, 0, 0])
})
test('look offsets stay inside the cone and the description reads well', () => {
  assert.deepEqual(R.clampLook(500, -500), { yaw: 80, pitch: -80 }); assert.deepEqual(R.clampLook(NaN, 'x'), { yaw: 0, pitch: 0 }); assert.ok(/Circle: 1 arc, 20 s per turn, forever, the camera rides/.test(R.describeOrbit(fromPreset('circle'))))
})
