import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as B from '../utils/DevBeatModel.js'

function clicks (bpm, sec, sr, off = 0) {
  const s = new Float32Array(Math.floor(sr * sec)), per = 60 / bpm * sr
  for (let t = off * sr; t < s.length; t += per) { const i = Math.floor(t); for (let k = 0; k < 400 && i + k < s.length; k++) s[i + k] = Math.exp(-k / 60) * (k % 2 ? 1 : -1) * 0.8 }
  return s
}
const near = (a, b, tol) => Math.abs(a - b) <= tol
test('finds 120 bpm from clicks', () => { const r = B.analyse(clicks(120, 20, 22050), 22050); assert.ok(r.ok); assert.ok(near(r.bpm, 120, 1), JSON.stringify(r)) })
test('finds 174 bpm (or lists it as half or double)', () => { const r = B.analyse(clicks(174, 24, 22050), 22050); assert.ok(r.ok); assert.ok(near(r.bpm, 174, 1.5), JSON.stringify(r)); assert.ok(r.alternatives.some(a => near(a.bpm, 87, 1.5) && a.note === 'half time')) })
test('finds the first beat offset', () => { const r = B.analyse(clicks(100, 20, 22050, 0.3), 22050); assert.ok(r.ok); const beat = 0.6; const d = Math.abs(((r.firstBeat - 0.3) % beat + beat) % beat); assert.ok(d < 0.05 || beat - d < 0.05, JSON.stringify(r)) })
test('too short, silent and bad input fail with a message', () => {
  assert.equal(B.analyse(new Float32Array(1000), 22050).ok, false); assert.equal(B.analyse(null, 22050).ok, false); assert.equal(B.analyse(new Float32Array(22050 * 10), 22050).ok, false); assert.equal(B.analyse(clicks(120, 20, 22050), NaN).ok, false)
})
test('the playlist entry is clean json', () => { const j = JSON.parse(B.entry('music/a b<>.mp3', { bpm: 174, firstBeat: 0.2 })); assert.equal(j.bpm, 174); assert.ok(!/[<>]/.test(j.file)); assert.equal(JSON.parse(B.entry('x', null)).bpm, null) })
