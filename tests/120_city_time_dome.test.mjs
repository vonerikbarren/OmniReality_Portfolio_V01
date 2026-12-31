import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import * as S from '../utils/OmniCityTimeModel.js'
import * as D from '../utils/OmniDomeModel.js'
import * as P from '../utils/OmniPanelsModel.js'

test('time: day, night and the twilights', () => {
  assert.equal(S.dayAmount(12), 1); assert.equal(S.dayAmount(0), 0); assert.ok(Math.abs(S.dayAmount(S.SUNRISE) - 0.5) < 0.01); assert.ok(Math.abs(S.dayAmount(S.SUNSET) - 0.5) < 0.01)
  assert.equal(S.phaseWord(12), 'day'); assert.equal(S.phaseWord(2), 'night'); assert.equal(S.phaseWord(6.5), 'sunrise'); assert.equal(S.phaseWord(18.5), 'sunset')
  assert.ok(S.lampsOn(22) && !S.lampsOn(12)); assert.ok(S.shade(0) < S.shade(12) && S.shade(12) === 1)
  for (let h = 0; h < 24; h += 0.25) { const d = S.dayAmount(h); assert.ok(d >= 0 && d <= 1) }
})
test('time: modes and the real clock', () => {
  assert.equal(S.hourFor('auto', 15.5), 15.5); assert.equal(S.hourFor('auto', NaN), S.FIXED_HOUR.day); assert.equal(S.hourFor('night', 12), S.FIXED_HOUR.night); assert.equal(S.hourFor('nonsense', 3), 3); assert.equal(S.hourFor('auto', 25), 1)
  assert.deepEqual([...S.MODES], ['auto', 'day', 'dusk', 'dawn', 'night']); assert.ok(S.dayAmount(S.hourFor('day')) === 1 && S.dayAmount(S.hourFor('night')) === 0)
})
test('time: the sky is bright by day, dark at night and warm between', () => {
  const lum = (c) => ((c >> 16) & 255) + ((c >> 8) & 255) + (c & 255), day = S.skyColors(12), night = S.skyColors(0), dusk = S.skyColors(18.5)
  assert.ok(lum(day.top) > lum(night.top) * 3 && lum(day.mid) > lum(night.mid)); assert.ok((dusk.low >> 16) > (day.low >> 16) - 60 && ((dusk.low >> 16) & 255) > (dusk.low & 255), 'dusk is warm')
  for (const h of [0, 6.5, 12, 18.5]) for (const k of ['top', 'mid', 'low']) assert.ok(S.skyColors(h)[k] >= 0 && S.skyColors(h)[k] <= 0xffffff)
})
test('time: the sun is up by day and the moon by night', () => {
  const noon = S.bodies(12.5), mid = S.bodies(0.5); assert.ok(noon.sunUp && !noon.moonUp && noon.sun[1] > 0.9); assert.ok(!mid.sunUp && mid.moonUp && mid.moon[1] > 0.9)
  for (const h of [0, 6, 12, 18, 23]) { const b = S.bodies(h); assert.ok(Math.abs(Math.hypot(...b.sun) - 1) < 1e-9) }
  assert.equal(S.clockWords(0), '12:00 am'); assert.equal(S.clockWords(13.5), '1:30 pm'); assert.equal(S.clockWords(12), '12:00 pm')
})
test('panels: only about a sixth of the board does anything', () => {
  const all = P.allPanels(), special = all.filter(p => p.type !== 'empty').length; assert.ok(special / all.length < 0.25 && special / all.length > 0.08, String(special / all.length))
})
test('dome: panels have a type and a side, notes hold text, and bad input is cleaned', () => {
  let d = D.defaultDome(); assert.deepEqual([...D.FACES], ['in', 'out', 'both']); assert.deepEqual([...D.KINDS], ['space', 'note'])
  assert.equal(D.firstFree(d), null); d = D.setCols(d, 8).dome; const a = D.firstFree(d); assert.equal(a, 'r0.c4.l0')
  let r = D.setPanel(d, a, { space: 'note', view: 'notes', title: 'Shopping', kind: 'note', face: 'both', text: 'milk <b>eggs</b>' }); assert.ok(r.ok); assert.equal(r.dome.panels[a].kind, 'note'); assert.equal(r.dome.panels[a].face, 'both'); assert.ok(!/[<>]/.test(r.dome.panels[a].text))
  assert.equal(D.setPanel(d, a, { space: 'x', face: 'sideways' }).ok, false); assert.equal(D.setPanel(d, a, { space: 'x', kind: 'movie' }).ok, false)
  const f = D.setFace(r.dome, a, 'out'); assert.equal(f.dome.panels[a].face, 'out'); assert.equal(D.setFace(r.dome, a, 'up').ok, false); assert.equal(D.setFace(r.dome, 'r0.c7.l0', 'in').ok, false)
  const n = D.setNote(r.dome, a, 'x'.repeat(2000)); assert.equal(n.dome.panels[a].text.length, D.NOTE_MAX)
  const back = D.normalize(JSON.parse(JSON.stringify(n.dome))); assert.equal(back.panels[a].kind, 'note'); assert.equal(back.panels[a].text.length, D.NOTE_MAX)
  const old = D.normalize({ v: 1, cols: 4, yaw: 0, rows: { 0: { mode: 'many' } }, panels: { 'r0.c0.l0': { space: 'feed', view: 'front', title: 'Feed' } } }); assert.equal(old.panels['r0.c0.l0'].face, 'in'); assert.equal(old.panels['r0.c0.l0'].kind, 'space')
})
test('time and dome files follow the house rules', () => {
  const m = fs.readFileSync(new URL('../utils/OmniCityTimeModel.js', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, ''); assert.ok(!/document\.|window\.|localStorage|Math\.random|Date\.now|new Date|performance|THREE/.test(m))
  for (const f of ['../utils/OmniCityTimeModel.js', '../modules/OmniCity.js', '../modules/OmniDomeView.js', '../ui/OmniPad.js', '../ui/OmniPhone.js']) { const t = fs.readFileSync(new URL(f, import.meta.url), 'utf8'); assert.ok(!/innerHTML/.test(t), f); assert.ok(!/[\u{1F000}-\u{1FFFF}\u2600-\u27BF\u2B00-\u2BFF]/u.test(t), f) }
})
