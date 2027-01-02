import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import * as M from '../utils/OmniBgMusicModel.js'
import OmniBgMusic from '../systems/OmniBgMusic.js'
import { memoryStore } from '../systems/OmniProfileStore.js'

test('music model: the volume starts at 42 percent and bad values are handled', () => {
  assert.equal(M.DEFAULTS.vol, 0.42); assert.equal(M.percent(undefined), 42); assert.equal(M.clampVol(5), 1); assert.equal(M.clampVol(-1), 0); assert.equal(M.clampVol('0.5'), 0.5); assert.equal(M.clampVol(NaN), 0.42); assert.equal(M.clampVol({}), 0.42)
  assert.equal(M.fromPercent(42), 0.42); assert.equal(M.fromPercent('100'), 1); assert.equal(M.fromPercent(900), 1); assert.equal(M.fromPercent('loud'), null); assert.equal(M.fromPercent(null), null)
})
test('music model: the playlist file is cleaned, songs must be audio files beside the app', () => {
  const m = M.cleanManifest({ tracks: [{ file: 'a.mp3', title: 'A <b>song</b>', places: ['Lobby', 'bad place', 'omnicity'], gain: 5 }, { file: '../x.mp3' }, { file: 'http://evil.example/x.mp3' }, { file: '/abs.mp3' }, { file: 'notaudio.exe' }, { file: 'dir/b.ogg' }, { file: 'data:audio/wav;base64,AAAA' }, null, 7, { title: 'no file' }] })
  assert.deepEqual(m.tracks.map(t => t.file), ['a.mp3', 'dir/b.ogg', 'data:audio/wav;base64,AAAA']); assert.equal(m.tracks[0].title, 'A bsong/b'); assert.ok(!/[<>]/.test(m.tracks[0].title)); assert.deepEqual(m.tracks[0].places, ['lobby', 'omnicity']); assert.equal(m.tracks[0].gain, 1); assert.equal(m.tracks[1].title, 'Song 2')
  assert.equal(M.cleanManifest({ tracks: [{ file: 'data:audio/wav;base64,' + 'A'.repeat(900) }] }).tracks.length, 1, 'a long data song is fine'); assert.equal(M.cleanManifest({ tracks: [{ file: 'a'.repeat(250) + '.mp3' }] }).tracks.length, 0, 'a long file name is not')
  assert.deepEqual(M.cleanManifest(null).tracks, []); assert.deepEqual(M.cleanManifest({ tracks: 5 }).tracks, []); assert.equal(M.cleanManifest({ tracks: Array.from({ length: 30 }, () => ({ file: 'a.mp3' })) }).tracks.length, 12)
})
test('music model: songs tied to places, next song in order and shuffle', () => {
  const T = M.cleanManifest({ tracks: [{ file: 'a.mp3' }, { file: 'b.mp3', places: ['omnicity'] }, { file: 'c.mp3', places: ['lobby', 'omnicity'] }] }).tracks
  assert.ok(M.allowedIn(T[0], 'anything')); assert.ok(!M.allowedIn(T[1], 'lobby')); assert.ok(M.allowedIn(T[2], 'lobby')); assert.ok(!M.allowedIn(null, 'lobby'))
  assert.equal(M.nextIndex(T, 'lobby', -1, 'order'), 0); assert.equal(M.nextIndex(T, 'lobby', 0, 'order'), 2); assert.equal(M.nextIndex(T, 'lobby', 2, 'order'), 0); assert.equal(M.nextIndex(T, 'omnicity', 0, 'order'), 1)
  for (let i = 0; i < 20; i++) { const n = M.nextIndex(T, 'lobby', 0, 'shuffle', () => i / 20); assert.equal(n, 2, 'never the same again while another is allowed') }
  assert.equal(M.nextIndex(T.slice(0, 1), 'lobby', 0, 'shuffle', () => 0.5), 0); assert.equal(M.nextIndex([T[1]], 'lobby', -1), -1); assert.equal(M.nextIndex([], 'x', 0), -1); assert.equal(M.nextIndex(null, 'x', 0), -1)
})
test('music model: fades and the volume an element gets', () => {
  assert.equal(M.fadeStep(0, 1, 1.5, 3), 0.5); assert.equal(M.fadeStep(0.9, 1, 9, 3), 1); assert.equal(M.fadeStep(0.2, -1, 9, 3), 0); assert.equal(M.fadeStep(0.5, 1, NaN, 3), 0.5); assert.equal(M.fadeStep(NaN, 1, 1, 3) >= 0, true)
  assert.ok(Math.abs(M.effective(0.42, false, 1, 1) - 0.42) < 1e-9); assert.equal(M.effective(0.42, true, 1, 1), 0); assert.ok(Math.abs(M.effective(0.5, false, 0.5, 0.5) - 0.125) < 1e-9); assert.equal(M.effective(9, false, 9, 9), 1); assert.equal(M.effective(NaN, false, NaN, NaN) >= 0, true)
  assert.ok(M.nearEnd(60, 58, 3)); assert.ok(!M.nearEnd(60, 30, 3)); assert.ok(!M.nearEnd(NaN, 1)); assert.ok(!M.nearEnd(4, 3, 3), 'a very short clip does not crossfade'); assert.deepEqual(M.normalizeSaved(null), { vol: 0.42, muted: false, on: true }); assert.deepEqual(M.normalizeSaved({ vol: 0.1, muted: true, on: false }), { vol: 0.1, muted: true, on: false })
})
const fakeAudio = (log) => (file) => { const h = {}; const el = { file, volume: 1, currentTime: 0, duration: 30, paused: true, addEventListener (n, f) { h[n] = f }, play () { el.paused = false; log.push('play ' + file); return Promise.resolve() }, pause () { el.paused = true; log.push('pause ' + file) }, fire (n) { h[n] && h[n]() } }; return el }
const listeners = () => { const w = { l: [], addEventListener (n, f) { w.l.push([n, f]) }, removeEventListener () {}, dispatchEvent () { return true }, document: null }; w.document = w; w.fire = (n, d) => w.l.filter(([x]) => x === n).forEach(([, f]) => f({ detail: d })); return w }
test('music system: silent with no songs, waits for a tap, then plays quietly and crossfades', () => {
  globalThis.CustomEvent = globalThis.CustomEvent || class { constructor (t, o) { this.type = t; this.detail = o && o.detail } }
  const log = [], w = listeners(), made = []; const mk = fakeAudio(log)
  const P = new OmniBgMusic({}, { win: w, store: memoryStore(), tracks: [], createAudio: (f) => { const e = mk(f); made.push(e); return e }, rng: () => 0 }); P.init(); assert.equal(P.get().state, 'no-songs'); assert.equal(P.get().volume, 42); assert.equal(P.next().ok, false)
  P.setTracks([{ file: 'a.mp3', title: 'A', places: ['lobby'] }, { file: 'b.mp3', title: 'B', places: ['omnicity'] }]); assert.equal(P.get().state, 'waiting-for-a-tap'); assert.equal(made.length, 0, 'no sound before a tap')
  w.fire('pointerdown'); assert.equal(made.length, 1); assert.equal(P.get().state, 'playing'); assert.equal(P.get().title, 'A'); assert.equal(made[0].volume, 0, 'fades in from silence')
  for (let i = 0; i < 40; i++) P.update(0.1); assert.ok(Math.abs(made[0].volume - 0.42) < 1e-6, 'settles at 42 percent: ' + made[0].volume)
  P.setVolume(10); P.update(0.1); assert.ok(Math.abs(made[0].volume - 0.1) < 1e-6); assert.equal(P.setVolume('loud').ok, false); P.setMuted(true); P.update(0.1); assert.equal(made[0].volume, 0); P.setMuted(false)
  w.fire('omni:context-changed', { id: 'omnicity' }); assert.equal(made.length, 2, 'the city has its own song'); assert.equal(P.get().title, 'B'); for (let i = 0; i < 40; i++) P.update(0.1); assert.ok(log.includes('pause a.mp3'), 'the old song is stopped once faded out'); assert.ok(Math.abs(made[1].volume - 0.1) < 1e-6)
  w.fire('omni:context-changed', { id: 'lobby' }); assert.equal(P.get().title, 'A', 'back in the lobby the lobby song'); made[made.length - 1].currentTime = 28; P.update(0.1); assert.equal(made.length, 4, 'near the end it crossfades into the next'); P.destroy()
})
test('music system: pause, play, off, a song that cannot load is dropped, choices are kept', () => {
  const log = [], w = listeners(), st = memoryStore(); const mk = fakeAudio(log), made = []
  const P = new OmniBgMusic({}, { win: w, store: st, tracks: [{ file: 'a.mp3', title: 'A' }, { file: 'b.mp3', title: 'B' }], createAudio: (f) => { const e = mk(f); made.push(e); return e }, rng: () => 0 }); P.init(); w.fire('keydown')
  assert.ok(P.pause().ok); assert.equal(P.get().state, 'paused'); assert.equal(P.pause().ok, false); assert.ok(P.play().ok); assert.equal(P.get().state, 'playing'); assert.ok(P.setOn(false).ok); assert.equal(P.get().state, 'off'); P.setOn(true); assert.equal(P.get().state, 'playing')
  P.setVolume(30); P.setMuted(true); const P2 = new OmniBgMusic({}, { win: listeners(), store: st, tracks: [] }); P2.init(); assert.equal(P2.get().volume, 30); assert.equal(P2.get().muted, true)
  const cur = made[made.length - 1]; cur.fire('error'); assert.equal(P.get().count, 1, 'the bad song left the list'); assert.equal(P.setMode('nope').ok, false); assert.ok(P.setMode('order').ok); P.destroy()
})
test('music: house rules, the playlist file and the folder exist', () => {
  const m = fs.readFileSync(new URL('../utils/OmniBgMusicModel.js', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, ''); assert.ok(!/document\.|window\.|localStorage|Math\.random|Date\.now|new Date|performance|THREE/.test(m))
  for (const f of ['../utils/OmniBgMusicModel.js', '../systems/OmniBgMusic.js', '../ui/OmniMusicControls.js']) { const t = fs.readFileSync(new URL(f, import.meta.url), 'utf8'); assert.ok(!/innerHTML/.test(t), f); assert.ok(!/[\u{1F000}-\u{1FFFF}\u2600-\u27BF\u2B00-\u2BFF]/u.test(t), f) }
  assert.deepEqual(JSON.parse(fs.readFileSync(new URL('../assets/music/playlist.json', import.meta.url), 'utf8')), { tracks: [] })
})
