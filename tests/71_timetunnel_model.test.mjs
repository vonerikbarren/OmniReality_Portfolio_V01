import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from '../utils/OmniTimeTunnelModel.js'

test('sanitizeTunnel survives hostile input and is idempotent', () => {
  for (const x of [null, undefined, 5, 'x', [], {}, { name: '<b>', length: 1e9, radius: -3, hold: 99, clock: { spanHours: -3, keys: 'x' } }]) { const s = T.sanitizeTunnel(x); assert.deepEqual(T.sanitizeTunnel(s), s); assert.ok(s.length >= 5 && s.length <= 2000 && s.radius >= 0.5 && s.radius <= 200 && (s.hold === null || s.hold <= 24)); assert.ok(!/[<>]/.test(s.name)) }
})
test('the play state follows the clock passed in, pauses, resumes and seeks', () => {
  let p = T.newPlay(true, 100); assert.equal(T.elapsedOf(p, 105), 5); p = T.pausePlay(p, 105); assert.equal(T.elapsedOf(p, 999), 5); p = T.resumePlay(p, 200); assert.equal(T.elapsedOf(p, 203), 8); assert.equal(T.resumePlay(p, 500), p, 'resuming a running clock changes nothing')
  p = T.seekPlay(p, 50, 300); assert.equal(T.elapsedOf(p, 302), 52); const paused = T.seekPlay(T.pausePlay(p, 310), 7, 400); assert.equal(T.elapsedOf(paused, 9999), 7); assert.equal(T.elapsedOf(null, 5), 0); assert.equal(T.elapsedOf({ acc: -4, since: 10 }, 5), 0)
})
test('the time follows the clock and the speed points, or is held', () => {
  const t = T.sanitizeTunnel({ clock: { spanHours: 24, realSeconds: 240, startPhase: 0.25 } }); assert.equal(T.timeOf(t, 0).hour, 6); assert.equal(T.timeOf(t, 60).hour, 12); assert.equal(T.timeOf({ ...t, hold: 21 }, 99).hour, 21); assert.ok(T.timeOf({ ...t, hold: 21 }, 99).held)
  const fast = T.sanitizeTunnel({ clock: { spanHours: 24, realSeconds: 240, startPhase: 0, keys: [{ phase: 0.5, rate: 2 }] } }); assert.ok(T.timeOf(fast, 150).hour > 12)
})
test('elapsedForHour finds the second at which the tunnel shows an hour', () => {
  const t = T.sanitizeTunnel({ clock: { spanHours: 24, realSeconds: 240, startPhase: 0.25 } }); assert.ok(Math.abs(T.timeOf(t, T.elapsedForHour(t, 12)).hour - 12) < 0.01); assert.ok(Math.abs(T.timeOf(t, T.elapsedForHour(t, 3)).hour - 3) < 0.01)
  const fast = T.sanitizeTunnel({ clock: { spanHours: 24, realSeconds: 240, startPhase: 0, keys: [{ phase: 0.25, rate: 4 }, { phase: 0.75, rate: 0.5 }] } }); for (const h of [2, 8, 15, 20, 23]) assert.ok(Math.abs(T.timeOf(fast, T.elapsedForHour(fast, h)).hour - h) < 0.02, 'hour ' + h)
})
test('speed points are placed along the tunnel and classed', () => {
  const t = T.sanitizeTunnel({ length: 100, clock: { spanHours: 24, keys: [{ phase: 0.25, rate: 0.5 }, { phase: 0.5, rate: 1 }, { phase: 0.75, rate: 3 }] } }); const m = T.markers(t)
  assert.deepEqual(m.map(k => k.kind), ['slow', 'normal', 'fast']); assert.deepEqual(m.map(k => k.x), [-25, 0, 25]); assert.deepEqual(m.map(k => k.hour), [6, 12, 18]); assert.equal(T.xAt(t, 0), -50); assert.equal(T.xAt(t, 9), 50)
})
test('the view zooms, pans and stays inside the cycle', () => {
  const t = T.sanitizeTunnel({}); let v = T.fullView(t); assert.deepEqual(v, { start: 0, end: 24 }); v = T.zoomView(v, t, 0.5, 12); assert.deepEqual(v, { start: 6, end: 18 }); v = T.zoomView(v, t, 0.5, 6); assert.ok(v.start >= 6 && v.end <= 18 && Math.abs((v.end - v.start) - 6) < 0.01)
  assert.deepEqual(T.panView({ start: 0, end: 6 }, t, -5), { start: 0, end: 6 }); assert.deepEqual(T.panView({ start: 0, end: 6 }, t, 30), { start: 18, end: 24 }); assert.deepEqual(T.zoomView({ start: 0, end: 24 }, t, 99, 5), { start: 0, end: 24 }); assert.deepEqual(T.clampView(null, t), { start: 0, end: 24 })
  const tiny = T.zoomView({ start: 0, end: 24 }, t, 0.0001, 12); assert.ok(tiny.end - tiny.start >= 0.25 - 1e-9)
})
test('pixels and hours convert both ways, snapping and ticks work', () => {
  const v = { start: 6, end: 18 }; assert.equal(T.hourAtPixel(v, 0, 600), 6); assert.equal(T.hourAtPixel(v, 300, 600), 12); assert.equal(T.hourAtPixel(v, 9999, 600), 18); assert.equal(T.pixelAtHour(v, 12, 600), 300); assert.equal(T.hourAtPixel(null, NaN, NaN), 0.0)
  assert.equal(T.snapHour(12.37, 0.5), 12.5); assert.equal(T.snapHour(12.37, 0), 12.37); const ticks = T.rulerTicks({ start: 0, end: 24 }, 600); assert.ok(ticks.length >= 4 && ticks.length <= 24); assert.equal(ticks[0].label, '00:00'); assert.ok(ticks.every((k, i) => i === 0 || k.hour > ticks[i - 1].hour))
  const zoomed = T.rulerTicks({ start: 9, end: 10 }, 600); assert.ok(zoomed.length >= 3 && zoomed.every(k => k.hour >= 9 && k.hour <= 10)); assert.deepEqual(T.rulerTicks({ start: 5, end: 5 }, 600), []); assert.equal(T.tickLabel(30.5), '06:30')
})
test('hit testing finds the nearest speed point inside the tolerance', () => {
  const t = T.sanitizeTunnel({ clock: { spanHours: 24, keys: [{ id: 'a', phase: 0.25, rate: 2 }, { id: 'b', phase: 0.26, rate: 2 }] } }); const v = T.fullView(t)
  assert.equal(T.hitMarker(t, v, 150, 600), 'a'); assert.equal(T.hitMarker(t, v, 156, 600), 'b'); assert.equal(T.hitMarker(t, v, 400, 600), null); assert.equal(T.hitMarker(null, v, 0, 600), null); assert.ok(/Time tunnel: 06:00, 24 h cycle, 0 speed points, length 60/.test(T.describeTunnel({ clock: { startPhase: 0.25 } })))
})
