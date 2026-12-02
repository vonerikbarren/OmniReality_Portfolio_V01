import test from 'node:test'
import assert from 'node:assert/strict'
import * as S from '../utils/OmniSkyModel.js'

test('sanitizeSky survives hostile input and is idempotent', () => {
  for (const x of [null, undefined, 5, 'x', [], {}, { name: '<b>', size: 1e9, stars: -5, seed: 'x', hold: 99, light: { on: 0, intensity: 99 }, clock: { spanHours: -3, keys: 'x' } }]) { const s = S.sanitizeSky(x); assert.deepEqual(S.sanitizeSky(s), s); assert.ok(s.size >= 1 && s.size <= 2000 && s.stars >= 0 && s.stars <= 400 && s.light.intensity <= 3); assert.ok(s.hold === null || (s.hold >= 0 && s.hold <= 24)); assert.ok(!/[<>]/.test(s.name)) }
  assert.equal(S.sanitizeSky({}).size, 25); assert.equal(S.sanitizeSky({ hold: '' }).hold, null); assert.equal(S.sanitizeSky({ hold: 'x' }).hold, null); assert.equal(S.sanitizeSky({ light: { on: false } }).light.on, false)
})
test('the time follows the clock, loops, and can be held', () => {
  const sky = S.sanitizeSky({ clock: { spanHours: 24, realSeconds: 240, startPhase: 0.25, loop: true } })
  assert.equal(S.timeOf(sky, 0).hour, 6); assert.equal(S.timeOf(sky, 60).hour, 12); assert.equal(S.timeOf(sky, 120).hour, 18); assert.equal(S.timeOf(sky, 240).hour, 6); assert.equal(S.timeOf(sky, 240).loops, 1)
  const held = S.timeOf({ ...sky, hold: 21 }, 99999); assert.equal(held.hour, 21); assert.ok(held.held); assert.equal(S.timeOf({ ...sky, hold: 24 }, 0).hour, 0)
  const once = S.sanitizeSky({ clock: { spanHours: 24, realSeconds: 100, loop: false } }); assert.ok(S.timeOf(once, 500).done)
  const fast = S.sanitizeSky({ clock: { spanHours: 24, realSeconds: 240, startPhase: 0, keys: [{ phase: 0.5, rate: 2 }] } }); assert.ok(S.timeOf(fast, 150).hour > 12, 'a faster stretch covers more hours')
})
test('the sky changes with the time of day', () => {
  const night = S.skyAt(0), dawn = S.skyAt(0.25), noon = S.skyAt(0.5), dusk = S.skyAt(0.75)
  assert.ok(noon.sunElev > 85 && night.sunElev < -85 && Math.abs(dawn.sunElev) < 1 && Math.abs(dusk.sunElev) < 1); assert.ok(noon.daylight > 0.99 && night.daylight === 0); assert.ok(night.starAlpha === 1 && noon.starAlpha === 0)
  assert.ok(noon.lightLevel > night.lightLevel && night.lightLevel >= 0.2); assert.notEqual(noon.zenith, night.zenith); assert.notEqual(dawn.horizon, noon.horizon)
  assert.equal(night.moonElev, -night.sunElev); assert.ok(Math.abs(noon.sunAz - 180) < 1 && Math.abs(dawn.sunAz - 90) < 1 && Math.abs(dusk.sunAz - 270) < 1)
  for (const v of [NaN, -3, 7.25, 'x', null]) { const s = S.skyAt(v); assert.ok(Number.isInteger(s.zenith) && s.zenith >= 0 && s.zenith <= 0xffffff && s.daylight >= 0 && s.daylight <= 1) }
  assert.deepEqual(S.skyAt(1.25), S.skyAt(0.25))
})
test('stars are the same for the same seed and stay in the upper half', () => {
  assert.deepEqual(S.starsFor(5, 50), S.starsFor(5, 50)); assert.notDeepEqual(S.starsFor(5, 50), S.starsFor(6, 50)); assert.equal(S.starsFor(1, 99999).length, 400); assert.equal(S.starsFor(1, -4).length, 0)
  assert.ok(S.starsFor(9, 200).every(s => s.u >= 0 && s.u <= 1 && s.v >= 0 && s.v <= 0.5 && s.size > 0))
})
test('the light fades by occupancy and is capped', () => {
  assert.ok(S.isInside(10, 25) && !S.isInside(30, 25) && !S.isInside(NaN, 25)); assert.equal(S.lightTarget(true, true), 1); assert.equal(S.lightTarget(false, true), 0); assert.equal(S.lightTarget(true, false), 0)
  assert.equal(S.stepFade(0, 1, 0.75, 1.5), 0.5); assert.equal(S.stepFade(0.9, 1, 5, 1.5), 1); assert.equal(S.stepFade(1, 0, 0.75, 1.5), 0.5); assert.equal(S.stepFade(NaN, NaN, NaN), 0)
  const skies = [{ id: 'a', distance: 5, size: 25, want: true }, { id: 'b', distance: 1, size: 25, want: true }, { id: 'c', distance: 3, size: 25, want: false }, { id: 'd', distance: 50, size: 25, want: true }, { id: 'e', distance: 9, size: 25, want: true }]
  assert.deepEqual([...S.lightBudget(skies, 2)].sort(), ['a', 'b']); assert.deepEqual([...S.lightBudget(skies)].sort(), ['a', 'b', 'e']); assert.equal(S.lightBudget(null).size, 0); assert.equal(S.lightBudget(skies, 0).size, 0)
})
test('formatting', () => {
  assert.equal(S.formatHour(6.5), '06:30'); assert.equal(S.formatHour(24), '00:00'); assert.equal(S.formatHour(-3), '00:00'); assert.ok(/Sky: 06:00, a 24 h day in 10 min, radius 25, light on/.test(S.describeSky({ clock: { realSeconds: 600, startPhase: 0.25 } }))); assert.ok(/\(held\)/.test(S.describeSky({ hold: 3 })))
})
