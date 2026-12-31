import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import * as P from '../utils/OmniPanelsModel.js'
import * as C from '../utils/OmniCityModel.js'

test('panels: seeded, every one valid, on the lattice, same every time', () => {
  const a = P.allPanels(); assert.ok(a.length > 3000 && a.length < 20000); assert.equal(P.allPanels(), a)
  const keys = new Set()
  for (const p of a) { assert.ok(!keys.has(p.key)); keys.add(p.key); assert.ok(P.TYPES.includes(p.type)); assert.equal(Math.abs(p.x % P.STEP), 0); assert.equal(Math.abs(p.z % P.STEP), 0); assert.ok(p.text && p.label && p.id) }
  for (const t of P.TYPES) assert.ok(a.some(p => p.type === t), t)
})
test('panels: none inside OmniStarCorp, OmniServices, the reserved plots or open water', () => {
  for (const p of P.allPanels()) { assert.ok(!C.onReserved(p.x, p.z, 0, 0, 1), 'reserved ' + p.key); if (C.inRiver(p.x, p.z, 0)) assert.ok(P.panelY(p) > 0.5, 'water ' + p.key) }
})
test('panels: the board is joined up from the spawn to every door, bridge and plot', () => {
  const start = P.panelAt(C.SPAWN.pos[0], C.SPAWN.pos[2]); assert.ok(start)
  const seen = new Set([start.key]), q = [start]
  while (q.length) { const p = q.pop(); for (const d of P.DIR_NAMES) { const n = P.neighbor(p, d); if (n && !seen.has(n.key)) { seen.add(n.key); q.push(n) } } }
  assert.ok(seen.size > P.allPanels().length * 0.9, 'most of the board is reachable: ' + seen.size)
  for (const t of C.TARGETS) if (t.panel) { const p = P.panelAt(t.panel[0], t.panel[1]); assert.ok(p, t.id); assert.ok(seen.has(p.key), t.id + ' reachable'); assert.equal(p.id, t.id === 'square' ? 'square' : p.id) }
})
test('panels: special panels and corners', () => {
  assert.equal(P.panelAt(-126, 0).id, 'corpdoor'); assert.equal(P.panelAt(0, -147).id, 'services'); assert.equal(P.panelAt(0, 21).type, 'info')
  assert.equal(P.panelAt(378, 0).type, 'view'); assert.equal(P.panelAt(0, -378).type, 'view'); assert.ok(P.panelAt(70, 70) || P.panelAt(70, 0))
  assert.equal(P.landing(P.panelAt(-126, 0), new Set()).door, 'corpdoor'); assert.equal(P.landing(null), null)
})
test('panels: nearest, neighbours and steps', () => {
  const p = P.nearest(-113, 2); assert.equal(p.key, '-112,0'); assert.equal(P.nearest(5000, 5000), null)
  const s = P.panelAt(-112, 0); assert.equal(P.neighbor(s, 'east').key, '-105,0'); assert.equal(P.neighbor(s, 'north'), null); assert.deepEqual(P.openDirs(s).sort(), ['east', 'west'])
  assert.equal(P.neighbor(s, 'up'), null)
})
test('panels: dice and rolled walks', () => {
  assert.equal(P.diceFrom(0), 1); assert.equal(P.diceFrom(0.999), 6); assert.equal(P.diceFrom(NaN), 1); assert.equal(P.diceFrom(7), 6)
  const s = P.panelAt(-112, 0), r = P.rollPath(s, 'east', 4, () => 0); assert.equal(r.path.length, 4); assert.equal(r.path[3].key, '-84,0')
  const d = P.rollPath(P.panelAt(-126, 0), 'west', 3, () => 0); assert.ok(d.path.length === 3 && d.heading === 'east', 'a dead end turns round: ' + d.heading)
  for (let i = 0; i < 50; i++) { let n = 0; const r2 = P.rollPath(s, 'east', 6, () => ((n = (n * 7 + 3) % 10) / 10)); let prev = s; for (const p of r2.path) { assert.equal(Math.abs(p.x - prev.x) + Math.abs(p.z - prev.z), P.STEP); prev = p } }
})
test('panels: landing gives sparks once on event panels', () => {
  const ev = P.allPanels().find(p => p.type === 'event'); assert.equal(P.landing(ev, new Set()).spark, 1); assert.equal(P.landing(ev, new Set([ev.key])).spark, 0)
})
test('panels: model is pure and the module obeys the house rules', () => {
  const src = fs.readFileSync(new URL('../utils/OmniPanelsModel.js', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, ''); assert.ok(!/document\.|window\.|localStorage|Math\.random|Date\.now|performance|THREE/.test(src))
  for (const f of ['../utils/OmniPanelsModel.js', '../modules/OmniCity.js', '../ui/OmniPad.js']) { const t = fs.readFileSync(new URL(f, import.meta.url), 'utf8'); assert.ok(!/[\u{1F000}-\u{1FFFF}\u2600-\u27BF\u2B00-\u2BFF]/u.test(t), f); assert.ok(!/innerHTML/.test(t), f) }
})
