import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import * as D from '../utils/OmniDriftModel.js'
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'); const src = (f) => fs.readFileSync(path.join(root, f), 'utf8')
const A = '0,0,0', B = '1,0,0', C = '2,0,0', Dd = '3,0,0'
// Majora's Mask style: Link and Kafei cross paths; Link meets Kafei only at the Curiosity shop (room C) around hour 30
function world () {
  let d = D.emptyDrift(); const link = D.addActor(d, 'Link', '#33cc66'); d = link.drift; const kafei = D.addActor(d, 'Kafei'); d = kafei.drift
  const ev = (actor, room, hour, text) => { const r = D.addEvent(d, { actor, room, hour, text }); assert.ok(r.ok, r.error); d = r.drift }
  ev('a1', A, 0, 'wakes'); ev('a1', B, 10, 'walks to the ranch'); ev('a1', C, 30, 'meets Kafei')
  ev('a2', Dd, 5, 'hides in the laundry'); ev('a2', B, 12, 'waits near the ranch'); ev('a2', C, 30, 'meets Link')
  return d
}
test('a drift state is cleaned: unknown lens, bad rooms, duplicates and prototype keys', () => {
  const s = D.sanitizeDrift({ lens: 'nope', rooms: { '1,2,3': { swot: 'x', truth: 'maybe', requires: ['1,2,3', 'bad', '1,2,3'], learn: '<b>hi</b>' }, bad: { swot: 'S' }, '__proto__': { swot: 'S' } }, actors: [{ id: 'a1', name: '<i>L</i>' }, { id: 'a1', name: 'dup' }, { id: '__proto__' }], events: [{ id: 'e1', actor: 'a1', room: '1,2,3', hour: 999 }, { id: 'e2', actor: 'zz', room: '1,2,3', hour: 1 }] })
  assert.equal(s.lens, 'off'); assert.deepEqual(Object.keys(s.rooms), ['1,2,3']); assert.equal(s.rooms['1,2,3'].swot, ''); assert.deepEqual(s.rooms['1,2,3'].requires, ['1,2,3']); assert.ok(!/[<>]/.test(s.rooms['1,2,3'].learn))
  assert.deepEqual(s.actors.map(a => a.id), ['a1']); assert.equal(s.events.length, 1); assert.equal(s.events[0].hour, D.LIMITS.hourMax)
  assert.deepEqual(D.sanitizeDrift(s), s); assert.deepEqual(D.sanitizeDrift(null), D.emptyDrift()); assert.deepEqual(D.sanitizeDrift('x'), D.emptyDrift())
  assert.equal(({}).swot, undefined)
})
test('lenses: off says nothing; truth and swot use what a person set; unmarked rooms are dimmed only when dim is on', () => {
  let d = D.emptyDrift(); d = D.setRoom(d, A, { truth: 'true', swot: 'S' }).drift; d = D.setRoom(d, B, { swot: 'T' }).drift
  assert.equal(D.classify(d, A), null); assert.deepEqual(D.colorsFor(d, [A]), { [A]: null })
  d = D.setLens(d, 'truth').drift; assert.equal(D.classify(d, A).state, 'true'); assert.equal(D.classify(d, B).state, 'undefined'); assert.equal(D.classify(d, C), null)
  assert.equal(D.colorsFor(d, [A, B, C])[C], D.STYLE.dim); d = D.setDim(d, false).drift; assert.equal(D.colorsFor(d, [C])[C], null)
  d = D.setLens(d, 'swot').drift; assert.equal(D.classify(d, A).state, 'S'); assert.equal(D.classify(d, B).color, D.STYLE.swot.T)
  assert.equal(D.setLens(d, 'rainbow').ok, false); assert.equal(D.setRoom(d, 'bad', { swot: 'S' }).ok, false); assert.equal(D.setRoom(d, A, { swot: 'Q' }).ok, false); assert.equal(D.setRoom(d, A, { truth: 'maybe' }).ok, false)
  const cleared = D.setRoom(d, B, { swot: '' }).drift; assert.ok(!cleared.rooms[B]); assert.deepEqual(cleared.rooms[A].truth, 'true')
})
test('perspective: an actor\'s own timeline, now / past / future by hour', () => {
  let d = D.setView(world(), { actor: 'a2', hour: 6 }).drift; d = D.setLens(d, 'perspective').drift
  let st = D.perspectiveStates(d); assert.deepEqual(st, { [Dd]: 'now', [B]: 'future', [C]: 'future' })
  d = D.setView(d, { hour: 13 }).drift; st = D.perspectiveStates(d); assert.deepEqual(st, { [Dd]: 'past', [B]: 'now', [C]: 'future' })
  d = D.setView(d, { hour: 40 }).drift; st = D.perspectiveStates(d); assert.deepEqual(st, { [Dd]: 'past', [B]: 'past', [C]: 'now' })
  assert.equal(D.classify(d, C).state, 'now'); assert.equal(D.classify(d, A), null); assert.equal(D.colorsFor(d, [A])[A], D.STYLE.dim)
})
test('Kafei\'s true reality: what the observer was not there for is UNSEEN, what they shared is seen', () => {
  let d = D.setView(world(), { actor: 'a2', observer: 'a1', hour: 40 }).drift; d = D.setLens(d, 'perspective').drift
  const st = D.perspectiveStates(d)
  assert.equal(st[Dd], 'unseen', 'Link was never in the laundry'); assert.equal(st[C], 'now', 'they meet in room C at hour 30'); assert.equal(st[B], 'unseen', 'Link was at B at hour 10, Kafei at hour 12: outside the 1 hour window')
  d = D.setView(d, { window: 2 }).drift; assert.equal(D.perspectiveStates(d)[B], 'past', 'a wider window sees it')
  assert.equal(D.setView(d, { observer: 'a2' }).ok, false, 'an actor cannot observe themselves'); assert.equal(D.setView(d, { actor: 'nobody' }).ok, false)
  assert.equal(D.witnessed(d, d.events[0], ''), true, 'no observer: everything counts as seen')
})
test('removing an actor removes their events and clears the view', () => {
  let d = D.setView(world(), { actor: 'a2', observer: 'a1' }).drift; d = D.removeActor(d, 'a2').drift
  assert.equal(d.events.every(e => e.actor === 'a1'), true); assert.equal(d.view.actor, ''); assert.equal(D.removeActor(d, 'a2').ok, false)
  assert.equal(D.removeEvent(d, 'e1').ok, true); assert.equal(D.removeEvent(d, 'zz').ok, false)
})
test('limits: actors and events are capped, names cleaned', () => {
  let d = D.emptyDrift(); for (let i = 0; i < 20; i++) { const r = D.addActor(d, 'n' + i); if (r.ok) d = r.drift }
  assert.equal(d.actors.length, D.LIMITS.actors); assert.equal(D.addActor(d, '').ok, false); assert.ok(!/[<>]/.test(D.addActor(D.emptyDrift(), '<script>x</script>').drift.actors[0].name))
  let e = D.addActor(D.emptyDrift(), 'x').drift; for (let i = 0; i < 450; i++) { const r = D.addEvent(e, { actor: 'a1', room: A, hour: i % 70 }); if (r.ok) e = r.drift }
  assert.equal(e.events.length, D.LIMITS.events); assert.equal(D.addEvent(e, { actor: 'a1', room: A }).ok, false)
})
test('the trail: gates need what they require, no repeats, undo, records keep the lens', () => {
  let d = D.setRoom(D.emptyDrift(), C, { requires: [A, B] }).drift; d = D.setLens(d, 'swot').drift
  assert.equal(D.gateOpen(d, C), false); assert.deepEqual(D.missing(d, C), [A, B]); let r = D.acquire(d, C); assert.equal(r.ok, false); assert.match(r.error, /locked/)
  d = D.acquire(d, A, { at: 3 }).drift; d = D.acquire(d, B, { at: 4 }).drift; r = D.acquire(d, C, { at: 5 }); assert.ok(r.ok); d = r.drift
  assert.deepEqual(d.trail.map(t => t.room), [A, B, C]); assert.equal(d.trail[2].kind, 'gate'); assert.equal(d.trail[0].lens, 'swot'); assert.equal(D.acquire(d, A).ok, false)
  d = D.undoTrail(d).drift; assert.equal(d.trail.length, 2); assert.equal(D.gateOpen(d, C), true, 'requirements are still met'); assert.equal(D.undoTrail(D.clearTrail(d).drift).ok, false)
  assert.match(D.trailText(D.acquire(d, C).drift), /3\. 2,0,0 \[gate, SWOT lens/)
})
test('describe reads in plain words', () => {
  const d = D.setLens(D.setView(world(), { actor: 'a2', observer: 'a1', hour: 30 }).drift, 'perspective').drift
  assert.match(D.describe(d), /Lens Perspective, reading Kafei as seen by Link at hour 30, 0 marked room\(s\), 2 actor\(s\), 6 event\(s\)/)
})
test('the model is pure: no scene, storage, clock or random', () => {
  const s = src('utils/OmniDriftModel.js').replace(/\/\*[\s\S]*?\*\//g, ''); for (const bad of [/\bdocument\./, /\bwindow\./, /localStorage/, /Math\.random/, /Date\.now/, /performance\./, /\bimport\b/]) assert.ok(!bad.test(s), String(bad))
})
