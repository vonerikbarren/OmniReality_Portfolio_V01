import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import * as F from '../utils/OmniStorefrontModel.js'
import * as C from '../utils/OmniContainerModel.js'
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')

test('sanitizeFront is hostile-safe and idempotent', () => {
  const evil = JSON.parse('{"__proto__":{"style":"tower"},"storeId":"../x","name":"<b>Hi</b> \\"q\\"","style":"castle","accent":"red","facing":9,"scale":-4,"closed":"yes","mall":"a b"}')
  const f = F.sanitizeFront(evil)
  assert.equal(f.storeId, ''); assert.equal(f.name, 'bHi/b q'); assert.equal(f.style, 'shop'); assert.equal(f.accent, ''); assert.equal(f.facing, 3); assert.equal(f.scale, F.LIMITS.scaleMin); assert.equal(f.closed, false); assert.equal(f.mall, '')
  assert.deepEqual(F.sanitizeFront(f), f); assert.equal({}.style, undefined)
  assert.equal(F.sanitizeFront(null).style, 'shop'); assert.equal(F.sanitizeFront('x').sign, true)
  assert.equal(F.sanitizeFront({ name: 'x'.repeat(200) }).name.length, F.LIMITS.name)
  assert.equal(F.sanitizeFront({ accent: '#22E4FF' }).accent, '#22e4ff')
})
test('setFront changes known fields and refuses bad values with a plain message', () => {
  const f = F.sanitizeFront({ storeId: 'st-1' })
  const r = F.setFront(f, { style: 'tower', closed: true, junk: 1 }); assert.ok(r.ok); assert.equal(r.front.style, 'tower'); assert.equal(r.front.closed, true); assert.equal(r.front.junk, undefined)
  assert.ok(!F.setFront(f, { style: 'castle' }).ok); assert.ok(!F.setFront(f, { accent: 'blue' }).ok); assert.ok(!F.setFront(f, { storeId: 'a/b' }).ok)
  assert.equal(F.setFront(f, { accent: '' }).front.accent, ''); assert.equal(F.setFront(f, { storeId: '' }).front.storeId, '')
})
test('colour and style follow the store type; the sign says what is true', () => {
  assert.equal(F.accentFor({}, 'bakery'), F.TYPE_ACCENTS.bakery); assert.equal(F.accentFor({ accent: '#112233' }, 'bakery'), '#112233'); assert.equal(F.accentFor({}, 'nope'), F.DEFAULT_ACCENT); assert.equal(F.accentFor({}, '__proto__'), F.DEFAULT_ACCENT)
  assert.equal(F.styleForType('electronics'), 'tower'); assert.equal(F.styleForType('zzz'), 'shop')
  const f = F.sanitizeFront({ storeId: 'st-1' })
  assert.deepEqual(F.signText(f, { name: 'Corner Bakery', products: 20 }), ['Corner Bakery', '20 items'])
  assert.deepEqual(F.signText({ ...f, name: 'Mine', showCount: false }, { name: 'x', products: 3 }), ['Mine', ''])
  assert.deepEqual(F.signText(f, null), ['Unknown store', 'store missing']); assert.equal(F.signText({ ...f, closed: true }, { name: 'x', products: 3 })[1], 'CLOSED'); assert.deepEqual(F.signText({}, null), ['No store', 'store missing'])
  assert.ok(F.describeFront(f, { name: 'Shop A', products: 4 }).includes('Shop A'))
})
test('footprint turns with facing and grows with scale; fitScale shrinks to a cell and never grows past 1', () => {
  assert.deepEqual(F.footprint({ style: 'shop' }), [8, 4, 6]); assert.deepEqual(F.footprint({ style: 'shop', facing: 1 }), [6, 4, 8]); assert.deepEqual(F.footprint({ style: 'kiosk', scale: 2 }), [8, 6, 6])
  assert.equal(F.fitScale('shop', 5), 0.563); assert.equal(F.fitScale('shop', 100), 1); assert.equal(F.fitScale('nope', 5), 0.563); assert.ok(F.fitScale('tower', 0.0001) >= F.LIMITS.scaleMin)
})
test('cellPoint and cellCheck: inside, empty, supported', () => {
  const c = C.makePreset('room', { unit: 4 }); const s = C.cellSize(4)
  const [cw, , cd] = c.size; const p = F.cellPoint(c, [0, 1, 0]); assert.deepEqual(p, [-cw * s / 2 + s / 2, s, -cd * s / 2 + s / 2])
  assert.equal(F.cellPoint(c, [99, 0, 0]), null); assert.equal(F.cellPoint(c, [0.5, 0, 0]), null); assert.equal(F.cellPoint(c, 'x'), null); assert.equal(F.cellPoint(c, [-1, 0, 0]), null)
  const wall = c.cells.find(e => e[3] === 0); assert.ok(!F.cellCheck(c, [wall[0], wall[1], wall[2]]).ok)
  let found = null; for (let x = 0; x < c.size[0] && !found; x++) for (let z = 0; z < c.size[2] && !found; z++) if (!c.cells.some(e => e[0] === x && e[1] === 1 && e[2] === z)) found = [x, 1, z]
  const ok = F.cellCheck(c, found); assert.ok(ok.ok, JSON.stringify(ok)); assert.equal(ok.cellSize, s); assert.equal(typeof ok.supported, 'boolean')
  assert.ok(F.cellCheck(c, [0, 0, 0]).error.length > 5 || F.cellCheck(c, [0, 0, 0]).ok === true)
})
test('layoutMall is deterministic, capped and faces the middle', () => {
  assert.deepEqual(F.layoutMall(5, { shape: 'ring' }), F.layoutMall(5, { shape: 'ring' }))
  assert.equal(F.layoutMall(0).length, 0); assert.equal(F.layoutMall(1000).length, F.LIMITS.mallMax); assert.equal(F.layoutMall('x').length, 0)
  const row = F.layoutMall(3, { shape: 'row', spacing: 10 }); assert.deepEqual(row.map(r => r.position[0]), [-10, 0, 10])
  const grid = F.layoutMall(4, { shape: 'grid', spacing: 10 }); assert.equal(new Set(grid.map(g => g.position.join())).size, 4)
  const ring = F.layoutMall(6, { shape: 'ring', spacing: 12 })
  for (const r of ring) { const [x, , z] = r.position; const fx = Math.sin(r.rotY), fz = Math.cos(r.rotY); assert.ok(fx * -x + fz * -z > 0, 'door faces the middle') }
  assert.equal(new Set(ring.map(r => r.position.join())).size, 6); const d = (a, b) => Math.hypot(a.position[0] - b.position[0], a.position[2] - b.position[2]); assert.ok(d(ring[0], ring[1]) >= 11)
  assert.equal(F.layoutMall(3, { shape: 'zzz' }).length, 3); assert.deepEqual(F.layoutMall(1, { shape: 'ring' })[0].position, [0, 0, 0])
})
test('chooseLods keeps inside the budget, nearest first, in input order', () => {
  const r = F.chooseLods([10, 500, 100, 200, 50], 160); assert.deepEqual(r.lods, ['full', 'hidden', 'simple', 'dot', 'simple']); assert.equal(r.cost, 16 + 4 + 1 + 4); assert.equal(r.counts.full, 1)
  const many = Array.from({ length: 40 }, (_, i) => i); const t = F.chooseLods(many, 64); assert.ok(t.cost <= 64); assert.equal(t.lods[0], 'full'); assert.ok(t.lods.indexOf('hidden') === -1 || t.lods.indexOf('hidden') > t.lods.indexOf('simple'))
  const tight = F.chooseLods([1, 2, 3], 8); assert.ok(tight.cost <= 8); assert.equal(F.chooseLods([5], 8).lods[0], 'simple'); assert.equal(F.chooseLods([5], 16).lods[0], 'full')
  assert.deepEqual(F.chooseLods([], 100).lods, []); assert.deepEqual(F.chooseLods('x').lods, []); assert.equal(F.chooseLods([1], -5).budget, F.LIMITS.budgetMin); assert.equal(F.chooseLods([NaN]).lods[0], 'hidden')
  assert.deepEqual(F.chooseLods([30, 30, 30], 160).lods, ['full', 'full', 'full'])
})
test('the model is pure: no scene, storage, clock or random in code', () => {
  const src = fs.readFileSync(path.join(root, 'utils/OmniStorefrontModel.js'), 'utf8'); const code = src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '')
  assert.ok(!/three|document|window|localStorage|Math\.random|Date\.now|performance\./.test(code))
  assert.ok(!/[\u{1F300}-\u{1FAFF}☀-➿]/u.test(src))
})
