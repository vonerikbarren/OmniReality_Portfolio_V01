import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import * as M from '../utils/OmniPhoneModel.js'
import * as C from '../utils/OmniCityModel.js'

test('phone: six apps, each findable', () => { assert.deepEqual(M.APPS.map(a => a.id), ['moves', 'places', 'map', 'sparks', 'glasses', 'options']); for (const a of M.APPS) assert.equal(M.appById(a.id).id, a.id); assert.equal(M.appById('x'), null) })
test('phone: the map puts the city on the square and clamps', () => {
  const [a, b] = M.mapXY(0, 0, 300); assert.equal(a, 150); assert.equal(b, 150)
  assert.deepEqual(M.mapXY(-5000, 5000, 300), [0, 300]); const [cx, cy] = M.mapXY(C.CITY.corp.x, C.CITY.corp.z, 300); assert.ok(cx < 150 && Math.abs(cy - 150) < 0.01, 'the corp is on the left')
})
test('phone: tapping the map picks the nearest named place, or nothing', () => {
  for (const t of C.TARGETS.filter(x => x.group !== 'sky')) { const sp = M.mapSpot(t), [x, y] = M.mapXY(sp[0], sp[1], 300); assert.equal(M.mapPick(x + 2, y - 2, 300), t.id) }
  assert.equal(M.mapPick(2, 290, 300), null)
})
test('phone: words for distance and sparks', () => { assert.equal(M.fmtDist(12.4), '12 m'); assert.equal(M.fmtDist(1500), '1.5 km'); assert.equal(M.fmtDist(NaN), '?'); assert.equal(M.sparksLine(1, 5, 100), '1 spark, 5 of 100 panels (5%)'); assert.equal(M.sparksLine(0, 0, 0), '0 sparks, 0 of 0 panels (0%)') })
test('glasses: panels that do something near you, nearest first, none plain, none too far', () => {
  const r = M.glassPanels(0, 0); assert.ok(r.length > 0 && r.length <= M.GLASS.maxLabels)
  for (let i = 0; i < r.length; i++) { assert.notEqual(r[i].p.type, 'empty'); assert.ok(r[i].dist <= M.GLASS.radius); if (i) assert.ok(r[i].dist >= r[i - 1].dist) }
  assert.deepEqual(M.glassPanels(100000, 100000), [])
})
test('glasses: named places within sight', () => {
  const t = M.glassTargets(-112, 2.5, 0); assert.ok(t.length >= 3); assert.ok(t.every(x => x.dist <= M.GLASS.targetRange)); assert.equal(t[0].id, 'corpdoor')
  assert.equal(M.glassTargets(0, 0, 0, 1).length, 0)
})
test('phone files: pure model, no markup injection, no emoji', () => {
  const m = fs.readFileSync(new URL('../utils/OmniPhoneModel.js', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, ''); assert.ok(!/document\.|window\.|localStorage|Math\.random|Date\.now|performance|THREE/.test(m))
  for (const f of ['../utils/OmniPhoneModel.js', '../ui/OmniPhone.js', '../systems/OmniGlasses.js']) { const t = fs.readFileSync(new URL(f, import.meta.url), 'utf8'); assert.ok(!/innerHTML/.test(t), f); assert.ok(!/[\u{1F000}-\u{1FFFF}\u2600-\u27BF\u2B00-\u2BFF]/u.test(t), f) }
  assert.ok(fs.readFileSync(new URL('../main.js', import.meta.url), 'utf8').includes('new OmniPhone('))
})
