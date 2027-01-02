import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import * as P from '../utils/OmniPanelsModel.js'
import * as SKY from '../utils/OmniDataSkyModel.js'
import * as C from '../utils/OmniCityModel.js'

test('panels: seeded, every one valid, on the lattice, same every time', () => {
  const a = P.allPanels(); assert.ok(a.length > 3000 && a.length < 20000); assert.equal(P.allPanels(), a)
  const keys = new Set()
  for (const p of a) { assert.ok(!keys.has(p.key)); keys.add(p.key); assert.ok(P.TYPES.includes(p.type)); assert.equal(Math.abs(p.x % P.STEP), 0); assert.equal(Math.abs(p.z % P.STEP), 0); assert.ok(p.text && p.label && p.id) }
  for (const t of ['empty', 'info', 'door', 'view', 'gate']) assert.ok(a.some(p => p.type === t), t)
  for (const t of ['shop', 'event', 'story']) assert.ok(!a.some(p => p.type === t), t + ' is retired')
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
test('panels: gateways lead up to a sky structure, take their domain colour, and landing says so', () => {
  const g = P.allPanels().filter(p => p.type === 'gate'); assert.ok(g.length >= 15, 'gateways: ' + g.length)
  for (const p of g) { const st = SKY.structureById(p.to); assert.ok(st, p.to); assert.equal(p.domain, st.domain); assert.equal(P.colorOf(p), SKY.DOMAINS[p.domain].color); assert.ok(C.targetById('sky-' + p.to), 'a Take Me There target for ' + p.to) }
  const fixed = ['-119,0', '0,-140', '126,0', '0,-14', '0,126', '77,35', '-77,-35', '-35,77', '35,-77']; for (const k of fixed) assert.equal(P.panelAt(...k.split(',').map(Number)).type, 'gate', k)
  assert.ok(new Set(g.map(p => p.domain)).size >= 5, 'several domains'); const l = P.landing(g[0], new Set()); assert.equal(l.gate.to, g[0].to); assert.equal(l.spark, 0); assert.equal(P.landing(P.panelAt(0, 21), new Set()).gate, null)
  assert.equal(P.panelAt(0, 0), null, 'the big tree stands on the middle of the square'); for (const p of P.allPanels()) assert.ok(Math.hypot(p.x, p.z) >= 9)
  assert.equal(P.colorOf({ type: 'info' }), P.LOOK.info.color); assert.equal(P.colorOf(null), P.LOOK.empty.color)
})
test('panels: model is pure and the module obeys the house rules', () => {
  const src = fs.readFileSync(new URL('../utils/OmniPanelsModel.js', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, ''); assert.ok(!/document\.|window\.|localStorage|Math\.random|Date\.now|performance|THREE/.test(src))
  for (const f of ['../utils/OmniPanelsModel.js', '../modules/OmniCity.js', '../ui/OmniPad.js']) { const t = fs.readFileSync(new URL(f, import.meta.url), 'utf8'); assert.ok(!/[\u{1F000}-\u{1FFFF}\u2600-\u27BF\u2B00-\u2BFF]/u.test(t), f); assert.ok(!/innerHTML/.test(t), f) }
})
