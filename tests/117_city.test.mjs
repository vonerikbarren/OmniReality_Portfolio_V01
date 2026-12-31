import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import * as C from '../utils/OmniCityModel.js'
import * as F from '../utils/OmniFloorsModel.js'

test('city: seeded and the same every time', () => {
  const a = C.buildings(), b = C.buildings(); assert.deepEqual(a, b); assert.ok(a.length > 400 && a.length < 900)
})
test('city: no building stands in a river, the square or a reserved plot', () => {
  for (const b of C.buildings()) {
    assert.ok(!C.inRiver(b.x, b.z, Math.max(b.w, b.d) / 2), 'river ' + b.x + ',' + b.z)
    assert.ok(!C.inPlaza(b.x, b.z, Math.max(b.w, b.d) / 2), 'plaza')
    assert.ok(!C.onReserved(b.x, b.z, b.w / 2, b.d / 2, 0), 'reserved')
    assert.ok(b.h > 4 && b.h <= 220)
  }
})
test('city: roads, bridges and the merged mesh are valid', () => {
  assert.ok(C.roadSegments().length > 100); assert.ok(C.bridges().length >= 2)
  const m = C.buildingMesh(C.buildings()); assert.equal(m.positions.length % 3, 0); assert.equal(m.positions.length / 3 * 2, m.uvs.length)
  assert.equal(m.colors.length, m.positions.length); for (const i of m.indices) assert.ok(i < m.positions.length / 3)
  for (const v of m.positions) assert.ok(Number.isFinite(v))
})
test('city: targets have ids, stands outside every solid, a pad entry each, and the floors model carries them', () => {
  const list = C.buildings(), ids = new Set()
  for (const t of C.TARGETS) {
    assert.ok(!ids.has(t.id)); ids.add(t.id); assert.ok(t.label && t.group && t.pos.length === 3 && t.stand.length === 3 && t.look.length === 3)
    const r = C.constrain({ x: t.stand[0], y: t.stand[1], z: t.stand[2] }, { x: t.stand[0], y: t.stand[1], z: t.stand[2] }, list); assert.ok(!r.hit, t.id + ' stand is clear')
  }
  assert.deepEqual([...C.PAD_IDS].filter(i => !ids.has(i)), []); assert.ok(F.FLOORS.omnicity.city); assert.equal(F.FLOORS.omnicity.destinations.length, C.PAD_IDS.length)
  assert.ok(F.floorEmitters('omnicity').every(e => e.range >= 400 && e.range <= 500))
})
test('city: constrain stops the ground, the edge and OmniStarCorp', () => {
  const list = C.buildings(), K = C.CITY
  const g = C.constrain({ x: 0, y: 5, z: 0 }, { x: 0, y: -4, z: 0 }, list); assert.ok(g.y >= 1.5)
  const e = C.constrain({ x: 700, y: 5, z: 0 }, { x: 900, y: 5, z: 0 }, list); assert.ok(e.x <= 745)
  const c = C.constrain({ x: K.corp.x + K.corp.r + 5, y: 5, z: 0 }, { x: K.corp.x, y: 5, z: 0 }, list); assert.ok(Math.hypot(c.x - K.corp.x, c.z - K.corp.z) >= K.corp.r - 0.01)
  const s = C.constrain({ x: 0, y: 500, z: 0 }, { x: 0, y: 5000, z: 0 }, list); assert.ok(s.y <= 1200)
})
test('city: glide goes over the roofs for a long hop and is timed in range', () => {
  const p = C.planGlide([-112, 2.5, 0], [324, 16, 0]); assert.ok(p.length >= 3); assert.ok(Math.max(...p.map(q => q[1])) > 60)
  assert.ok(C.glideSeconds(10) >= 1.5 && C.glideSeconds(100000) <= 10)
})
test('city: module follows the house rules and the door is wired', () => {
  const src = fs.readFileSync(new URL('../modules/OmniCity.js', import.meta.url), 'utf8'); assert.ok(!/innerHTML/.test(src)); assert.ok(!/[\u{1F000}-\u{1FFFF}\u2600-\u27BF\u2B00-\u2BFF]/u.test(src))
  const mod = fs.readFileSync(new URL('../utils/OmniCityModel.js', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, ''); assert.ok(!/document\.|window\.|localStorage|Math\.random|Date\.now|performance|THREE/.test(mod))
  assert.ok(fs.readFileSync(new URL('../main.js', import.meta.url), 'utf8').includes('new OmniCity('))
})
