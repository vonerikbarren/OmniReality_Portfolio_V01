// V321: the places tracker model (utils/OmniPlacesModel.js): arrivals, Back / Forward, caps, settle detection, purity.
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import * as P from '../utils/OmniPlacesModel.js'
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'); const src = (f) => fs.readFileSync(path.join(root, f), 'utf8')
const pose = (x, y = 0, z = 0, tx = 0, ty = 0, tz = 0) => ({ pos: [x, y, z], target: [tx, ty, tz] })

test('the first pose is a place; a pose close to the current place is not', () => {
  let s = P.emptyState(); assert.equal(P.shouldRecord(s, pose(0)), true)
  s = P.record(s, pose(0), '', 1); assert.equal(s.places.length, 1); assert.equal(s.index, 0)
  assert.equal(P.shouldRecord(s, pose(5.9)), false)       // under MIN_MOVE
  assert.equal(P.shouldRecord(s, pose(6)), true)
  assert.equal(P.record(s, pose(2)), s)                   // unchanged state object
})

test('looking somewhere else from the same spot counts when the look-at point moves far enough', () => {
  const s = P.record(P.emptyState(), pose(0, 0, 0, 0, 0, 0))
  assert.equal(P.shouldRecord(s, pose(0, 0, 0, 0, 0, 7)), true)
  assert.equal(P.shouldRecord(s, pose(0, 0, 0, 0, 0, 3)), false)
})

test('back and forward step through the history and stop at the ends', () => {
  let s = P.emptyState(); for (let i = 0; i < 3; i++) s = P.record(s, pose(i * 10), 'p' + i, i)
  assert.equal(s.index, 2); assert.equal(P.canBack(s), true); assert.equal(P.canForward(s), false)
  let r = P.back(s); assert.equal(r.place.label, 'p1'); s = r.state; assert.equal(s.index, 1)
  r = P.back(s); assert.equal(r.place.label, 'p0'); s = r.state
  r = P.back(s); assert.equal(r.place, null); assert.equal(r.state, s)     // at the start: nothing happens
  r = P.forward(s); assert.equal(r.place.label, 'p1'); s = r.state
  r = P.forward(s); s = r.state; r = P.forward(s); assert.equal(r.place, null)
})

test('arriving at the place we flew back to does not add a place', () => {
  let s = P.emptyState(); for (let i = 0; i < 3; i++) s = P.record(s, pose(i * 10), '', i)
  const r = P.back(s); s = r.state
  assert.equal(P.shouldRecord(s, r.place), false)      // the camera settles exactly on the place we flew to
  assert.equal(P.record(s, r.place), s)
  const near = { pos: [10.4, 0, 0], target: [0, 0, 0] }; assert.equal(P.shouldRecord(s, near), false)   // and a small drift does not either
})

test('a new arrival after going back drops the places that were ahead', () => {
  let s = P.emptyState(); for (let i = 0; i < 4; i++) s = P.record(s, pose(i * 10), 'p' + i, i)
  s = P.back(P.back(s).state).state; assert.equal(s.index, 1)
  s = P.record(s, pose(100), 'new', 9)
  assert.deepEqual(s.places.map(p => p.label), ['p0', 'p1', 'new']); assert.equal(s.index, 2); assert.equal(P.canForward(s), false)
})

test('the list is capped and the oldest places go first', () => {
  let s = P.emptyState(); for (let i = 0; i < P.LIMITS.places + 10; i++) s = P.record(s, pose(i * 10), 'p' + i, i)
  assert.equal(s.places.length, P.LIMITS.places); assert.equal(s.index, P.LIMITS.places - 1)
  assert.equal(s.places[0].label, 'p10'); assert.equal(s.places[s.places.length - 1].label, 'p' + (P.LIMITS.places + 9))
})

test('goto jumps to the n-th place; a bad number does nothing', () => {
  let s = P.emptyState(); for (let i = 0; i < 3; i++) s = P.record(s, pose(i * 10), 'p' + i, i)
  const r = P.goto(s, 1); assert.equal(r.place.label, 'p0'); assert.equal(r.state.index, 0)
  for (const bad of [0, 4, -1, 'x', NaN, null, 1.5 + 100]) assert.equal(P.goto(s, bad).place, null)
  assert.equal(P.goto(s, '2').place.label, 'p1')
})

test('clearHistory keeps only the place we are standing in', () => {
  let s = P.emptyState(); for (let i = 0; i < 3; i++) s = P.record(s, pose(i * 10), 'p' + i, i)
  s = P.back(s).state; s = P.clearHistory(s)
  assert.equal(s.places.length, 1); assert.equal(s.places[0].label, 'p1'); assert.equal(s.index, 0)
  assert.deepEqual(P.clearHistory(P.emptyState()), P.emptyState())
})

test('bad data is refused: not numbers, wrong length, huge, NaN, Infinity', () => {
  assert.equal(P.sanitizePlace(null), null); assert.equal(P.sanitizePlace('x'), null)
  assert.equal(P.sanitizePlace({ pos: [0, 0], target: [0, 0, 0] }), null)
  assert.equal(P.sanitizePlace({ pos: [0, 0, NaN], target: [0, 0, 0] }), null)
  assert.equal(P.sanitizePlace({ pos: [0, 0, Infinity], target: [0, 0, 0] }), null)
  assert.equal(P.sanitizePlace({ pos: ['1', 0, 0], target: [0, 0, 0] }), null)
  assert.equal(P.sanitizePlace({ pos: [1e9, 0, 0], target: [0, 0, 0] }), null)
  assert.equal(P.shouldRecord(P.emptyState(), { pos: [NaN, 0, 0], target: [0, 0, 0] }), false)
  assert.equal(P.shouldRecord(P.emptyState(), null), false)
})

test('labels are cut, stripped of markup characters and control characters', () => {
  const p = P.sanitizePlace({ pos: [0, 0, 0], target: [0, 0, 0], label: '  <b>Hall</b>\u0007\n  one ' + 'x'.repeat(100), t: -4 })
  assert.ok(p.label.length <= P.LIMITS.label); assert.ok(!/[<>\u0000-\u001f]/.test(p.label)); assert.match(p.label, /^b Hall \/b one/); assert.equal(p.t, 0)
})

test('sanitizeState drops bad places and puts the index back inside the list', () => {
  const good = { pos: [0, 0, 0], target: [1, 0, 0], label: 'a', t: 1 }
  assert.deepEqual(P.sanitizeState(null), P.emptyState()); assert.deepEqual(P.sanitizeState({ places: 'no' }), P.emptyState())
  let s = P.sanitizeState({ places: [good, { junk: 1 }, good], index: 99 }); assert.equal(s.places.length, 2); assert.equal(s.index, 1)
  s = P.sanitizeState({ places: [good], index: -5 }); assert.equal(s.index, 0)
  s = P.sanitizeState({ places: [good, good], index: 1.5 }); assert.equal(s.index, 1)         // not an integer: the newest
  s = P.sanitizeState({ places: Array.from({ length: 200 }, () => good), index: 150 }); assert.equal(s.places.length, P.LIMITS.places); assert.equal(s.index, P.LIMITS.places - 1)
})

test('state is plain data that survives JSON, and no function changes the state it is given', () => {
  let s = P.emptyState(); for (let i = 0; i < 3; i++) s = P.record(s, pose(i * 10), 'p' + i, i)
  const before = JSON.stringify(s)
  P.back(s); P.forward(s); P.goto(s, 1); P.record(s, pose(500)); P.clearHistory(s)
  assert.equal(JSON.stringify(s), before)
  assert.deepEqual(P.sanitizeState(JSON.parse(before)), s)
})

test('settle: fires once per rest, after SETTLE_S, and moving again re-arms it', () => {
  let t = P.settleStart(), fired = 0
  const step = (pos, dt) => { const r = P.settleStep(t, pos, dt); t = r.s; if (r.settled) fired++ }
  step([0, 0, 0], 0.1)                                   // first sample only remembers the position
  for (let i = 0; i < 20; i++) step([0, 0, 0], 0.1)      // 2 seconds still
  assert.equal(fired, 1)
  for (let i = 0; i < 20; i++) step([0, 0, 0], 0.1); assert.equal(fired, 1)    // still the same rest
  step([5, 0, 0], 0.1); for (let i = 0; i < 20; i++) step([5, 0, 0], 0.1); assert.equal(fired, 2)
})

test('settle: a slow drift or a short stop never fires', () => {
  let t = P.settleStart(), fired = 0
  for (let i = 0; i < 100; i++) { const r = P.settleStep(t, [i * 0.2, 0, 0], 0.1); t = r.s; if (r.settled) fired++ }    // 2 units a second
  assert.equal(fired, 0)
  t = P.settleStart(); for (let i = 0; i < 6; i++) { const r = P.settleStep(t, [0, 0, 0], 0.1); t = r.s; if (r.settled) fired++ }   // 0.5 s still
  assert.equal(fired, 0)
})

test('settle: a huge time step counts as at most half a second, and bad input is ignored', () => {
  let t = P.settleStart(); t = P.settleStep(t, [0, 0, 0], 0.1).s
  const r = P.settleStep(t, [0, 0, 0], 60); assert.equal(r.settled, false)       // 0.5 < 0.8: a stalled tab cannot fake a rest
  assert.equal(P.settleStep(t, [NaN, 0, 0], 0.1).settled, false); assert.equal(P.settleStep(t, null, 0.1).settled, false)
  assert.equal(P.settleStep(t, [0, 0, 0], NaN).settled, false)
})

test('describe lists the places and marks where we are', () => {
  assert.match(P.describe(P.emptyState()), /No places yet/)
  let s = P.emptyState(); for (let i = 0; i < 2; i++) s = P.record(s, pose(i * 10), i ? 'Hall' : '', i)
  s = P.back(s).state; const lines = P.describe(s).split('\n')
  assert.equal(lines.length, 2); assert.match(lines[0], /^> 1\. Place 1/); assert.match(lines[1], /^ {2}2\. Hall/)
})

test('the model is pure and the file keeps the repo rules', () => {
  const s = src('utils/OmniPlacesModel.js'); const noBlock = s.replace(/\/\*[\s\S]*?\*\//g, '')
  for (const w of ['document.', 'window.', 'localStorage', 'Math.random', 'Date.now', 'performance', 'import ', 'THREE']) assert.ok(!noBlock.includes(w), w)
  assert.ok(!/[\u{1F000}-\u{1FFFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}]/u.test(s), 'no emoji-range characters')
})
