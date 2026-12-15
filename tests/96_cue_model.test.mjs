import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import * as Q from '../utils/OmniCueModel.js'
import { tapTempo } from '../utils/OmniDeckMath.js'
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'); const src = (f) => fs.readFileSync(path.join(root, f), 'utf8')
const add = (tr, raw) => { const r = Q.addCue(tr, raw); assert.equal(r.error, '', r.error); return r.track }

test('a track starts empty, on, with no grid; ids are made in order', () => {
  const t = Q.defaultTrack(); assert.equal(t.enabled, true); assert.equal(t.bpm, 0); assert.equal(t.cues.length, 0)
  let tr = add(t, { action: 'show', t: 5, targets: ['a'] }); tr = add(tr, { action: 'hide', t: 9, targets: ['a'] })
  assert.deepEqual(tr.cues.map(c => c.id), ['c1', 'c2']); assert.deepEqual(Q.sanitizeTrack(tr), tr, 'idempotent')
})
test('state is derived from time: a node whose first cue is show starts hidden, one whose first cue is hide starts shown', () => {
  let tr = add(Q.defaultTrack(), { action: 'show', t: 10, targets: ['a', 'b'] }); tr = add(tr, { action: 'hide', t: 20, targets: ['a'] }); tr = add(tr, { action: 'hide', t: 15, targets: ['c'] })
  assert.deepEqual(Q.visibilityAt(tr, 0), { a: false, b: false, c: true })
  assert.deepEqual(Q.visibilityAt(tr, 10), { a: true, b: true, c: true }); assert.deepEqual(Q.visibilityAt(tr, 15), { a: true, b: true, c: false })
  assert.deepEqual(Q.visibilityAt(tr, 25), { a: false, b: true, c: false }); assert.deepEqual(Q.visibilityAt(tr, 0.0), Q.visibilityAt(tr, -5), 'before the start is the start')
  assert.deepEqual(Q.visibilityAt(Q.setEnabled(tr, false), 12), {}, 'a track that is off says nothing'); assert.deepEqual(Q.targetsOf(tr).sort(), ['a', 'b', 'c'])
})
test('looping, seeking and pausing cannot break it: the same time always gives the same state', () => {
  let tr = add(Q.defaultTrack(), { action: 'show', t: 4, targets: ['x'] }); tr = add(tr, { action: 'hide', t: 8, targets: ['x'] })
  for (const t of [0, 3.99, 4, 7.99, 8, 30]) assert.deepEqual(Q.visibilityAt(tr, t), Q.visibilityAt(tr, t))
  assert.equal(Q.visibilityAt(tr, 0.2).x, false, 'after the loop wraps the item is hidden again'); assert.equal(Q.visibilityAt(tr, 5).x, true); assert.equal(Q.visibilityAt(tr, 8.5).x, false)
})
test('show and hide at the same moment: the later cue in the list wins', () => {
  let tr = add(Q.defaultTrack(), { action: 'show', t: 5, targets: ['x'] }); tr = add(tr, { action: 'hide', t: 5, targets: ['x'] }); assert.equal(Q.visibilityAt(tr, 5).x, false)
})
test('steps: normal, loop wrap and seek; a seek fires nothing', () => {
  assert.equal(Q.stepKind(-1, 0, 60), 'forward'); assert.equal(Q.stepKind(10, 10.05, 60), 'forward'); assert.equal(Q.stepKind(59.9, 0.1, 60), 'wrap')
  assert.equal(Q.stepKind(10, 40, 60), 'seek'); assert.equal(Q.stepKind(40, 10, 60), 'seek'); assert.equal(Q.stepKind(5, 5, 60), 'forward'); assert.equal(Q.stepKind(30, 1, 0), 'seek', 'no known length: a step back is a seek')
})
test('command cues fire once as the clock crosses them, across a wrap, and never on a seek', () => {
  let tr = add(Q.defaultTrack(), { action: 'command', t: 0, line: 'Omni Morph go id(a)' }); tr = add(tr, { action: 'command', t: 30, line: 'Omni FX run id(b)' })
  assert.deepEqual(Q.commandsBetween(tr, -1, 0.05, 60).map(c => c.id), ['c1'], 'a cue at 0 fires at the start')
  assert.deepEqual(Q.commandsBetween(tr, 29.9, 30.1, 60).map(c => c.id), ['c2']); assert.deepEqual(Q.commandsBetween(tr, 30.1, 30.2, 60), [])
  assert.deepEqual(Q.commandsBetween(tr, 59.9, 0.1, 60).map(c => c.id), ['c1'], 'the wrap fires the cue at 0 again'); assert.deepEqual(Q.commandsBetween(tr, 5, 45, 60), [], 'a jump fires nothing')
  assert.deepEqual(Q.commandsBetween(Q.setEnabled(tr, false), -1, 100, 0), [])
})
test('a cue can only run a safe command', () => {
  for (const bad of ['Omni Node delete id(a)', 'Omni File rm x', 'Omni Scene import', 'Omni Setting set', 'rm -rf /', 'Omni', '', 'Omni Morph', 'Omni Morph go\nOmni Node delete id(a)']) { const r = Q.addCue(Q.defaultTrack(), { action: 'command', t: 1, line: bad }); assert.ok(r.error || r.track.cues.every(c => !/delete|rm|import/i.test(c.line)), bad) }
  assert.equal(Q.cleanLine('omni  morph   go id(a)'), 'omni morph go id(a)'); assert.equal(Q.cleanLine('Omni Node set id(a) scale(2)'), 'Omni Node set id(a) scale(2)'); assert.equal(Q.cleanLine('Omni Node delete id(a)'), '')
  assert.ok(Q.cleanLine('Omni Morph go ' + 'x'.repeat(400)).length <= Q.LIMITS.line); for (const c of Q.SAFE_COMMANDS) assert.match(c, /^[a-z]+ [a-z]+$/)
})
test('the beat grid only snaps and displays; seconds stay the truth', () => {
  let tr = Q.setBpm(Q.defaultTrack(), 120, 0.5); assert.equal(Q.beatLen(tr), 0.5); assert.equal(Q.snapToBeat(tr, 3.3), 3.5); assert.equal(Q.snapToBeat(tr, 3.3, 2), 3.25); assert.equal(Q.snapToBeat(Q.defaultTrack(), 3.3), 3.3, 'no bpm: no snap')
  assert.deepEqual(Q.secondsToBar(tr, 0.5), { bar: 1, beat: 1, frac: 0 }); assert.deepEqual(Q.secondsToBar(tr, 2.5), { bar: 2, beat: 1, frac: 0 }); assert.equal(Q.secondsToBar(tr, 0.1).bar, 0); assert.equal(Q.secondsToBar(Q.defaultTrack(), 3), null)
  assert.equal(Q.barToSeconds(tr, 2), 2.5); assert.equal(Q.barToSeconds(tr, 2, 3), 3.5); assert.equal(Q.parseWhen(tr, 'bar 2 beat 3'), 3.5); assert.equal(Q.parseWhen(tr, 'bar 2'), 2.5); assert.equal(Q.parseWhen(Q.defaultTrack(), 'bar 2'), null)
  assert.equal(Q.parseWhen(tr, '1:05.5'), 65.5); assert.equal(Q.parseWhen(tr, '0:42'), 42); assert.equal(Q.parseWhen(tr, '42.25'), 42.25); assert.equal(Q.parseWhen(tr, 'soon'), null); assert.equal(Q.parseWhen(tr, '99999999'), null)
  tr = add(tr, { action: 'show', t: 7.123, targets: ['a'] }); assert.equal(Q.sanitizeTrack(tr).cues[0].t, 7.123, 'a cue is never moved by the grid')
  assert.equal(Q.setBpm(Q.defaultTrack(), 5).bpm, 0); assert.equal(Q.setBpm(Q.defaultTrack(), 999).bpm, 0); assert.equal(Q.setBpm(Q.defaultTrack(), 128.456).bpm, 128.46)
})
test('tap tempo from the deck maths gives a bpm the track accepts', () => {
  const taps = [0, 0.5, 1.0, 1.5, 2.0]; const bpm = tapTempo(taps); assert.equal(bpm, 120); assert.equal(Q.setBpm(Q.defaultTrack(), bpm).bpm, 120)
})
test('add / move / remove / clear keep the track clean and sorted', () => {
  let tr = add(Q.defaultTrack(), { action: 'show', t: 30, targets: ['a'] }); tr = add(tr, { action: 'show', t: 10, targets: ['b'] }); assert.deepEqual(tr.cues.map(c => c.t), [10, 30])
  const m = Q.moveCue(tr, 'c1', 5); assert.equal(m.ok, true); assert.deepEqual(m.track.cues.map(c => c.id), ['c1', 'c2'], 'c1 is now first at 5'); assert.equal(Q.moveCue(tr, 'nope', 1).ok, false)
  assert.equal(Q.removeCue(tr, 'c2').removed, 1); assert.equal(Q.removeCue(tr, 'zz').removed, 0); assert.equal(Q.clearCues(tr).removed, 2)
  assert.ok(Q.addCue(tr, { id: 'c1', action: 'show', t: 1, targets: ['z'] }).error, 'no duplicate ids'); assert.ok(Q.addCue(tr, { action: 'show', t: 1, targets: [] }).error); assert.ok(Q.addCue(tr, { action: 'jump', t: 1, targets: ['a'] }).error)
  let full = Q.defaultTrack(); for (let i = 0; i < Q.LIMITS.cues; i++) full = add(full, { action: 'show', t: i, targets: ['n' + (i % 7)] }); assert.ok(Q.addCue(full, { action: 'show', t: 1, targets: ['a'] }).error)
})
test('hostile input is refused or cleaned, and nothing is polluted', () => {
  const s = Q.sanitizeTrack({ cues: [{ id: '__proto__', action: 'show', targets: ['a'] }, { id: 'ok', action: 'show', t: 'x', targets: ['<b>a</b>', 'good', 'good', '__proto__'], name: '<img src=x>' }, null, 7, { id: 'c', action: 'hide', t: -5, targets: ['q'] }], bpm: 'fast', offset: 9999, beatsPerBar: 99 })
  assert.deepEqual(s.cues.map(c => c.id).sort(), ['c', 'ok']); assert.deepEqual(s.cues.find(c => c.id === 'ok').targets, ['good']); assert.ok(!/[<>]/.test(s.cues.find(c => c.id === 'ok').name)); assert.equal(s.cues.find(c => c.id === 'c').t, 0)
  assert.equal(s.bpm, 0); assert.equal(s.offset, 60); assert.equal(s.beatsPerBar, 8); assert.equal(({}).enabled, undefined); assert.equal(Q.sanitizeTrack(JSON.parse('{"__proto__":{"enabled":false}}')).enabled, true)
  assert.deepEqual(Q.sanitizeTrack(null), Q.sanitizeTrack('x')); assert.deepEqual(Q.visibilityAt(null, 5), {}); assert.deepEqual(Q.commandsBetween(undefined, 0, 1, 1), []); assert.equal(Q.formatTime(65.5), '1:05.5'); assert.equal(Q.formatTime(-4), '0:00.0')
})
test('describe lists a line per cue with the bar when there is a grid', () => {
  let tr = Q.setBpm(Q.defaultTrack(), 120, 0); tr = add(tr, { action: 'show', t: 2, targets: ['a', 'b'], name: 'Intro' }); const d = Q.describe(tr); assert.equal(d.length, 1); assert.match(d[0].when, /0:02\.0 \(bar 2\)/); assert.equal(d[0].what, 'a, b'); assert.equal(d[0].name, 'Intro')
})
test('the model is pure and the file keeps the repo rules', () => {
  const s = src('utils/OmniCueModel.js'); const noBlock = s.replace(/\/\*[\s\S]*?\*\//g, '')
  for (const w of ['document.', 'window.', 'localStorage', 'Math.random', 'Date.now', 'performance', 'import ', 'THREE']) assert.ok(!noBlock.includes(w), w)
  assert.ok(!/[\u{1F000}-\u{1FFFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}]/u.test(s), 'no emoji-range characters')
})
