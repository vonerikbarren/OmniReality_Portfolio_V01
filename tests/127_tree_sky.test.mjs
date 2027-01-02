import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import * as T from '../utils/OmniCityTreeModel.js'
import * as SKY from '../utils/OmniDataSkyModel.js'
import * as C from '../utils/OmniCityModel.js'
import * as P from '../utils/OmniPanelsModel.js'

test('tree: a canopy, branches, twelve roots and a beam to the Life Reality', () => {
  const c = T.canopy(); assert.equal(c.length, 10); assert.deepEqual(c, T.canopy()); for (const b of c) { assert.ok(b.r >= 6 && b.r <= 15); assert.ok(b.pos.every(Number.isFinite)); assert.ok(b.pos[1] - b.r >= T.TREE.trunkH - 6, 'the canopy is overhead'); assert.ok([0, 1, 2].includes(b.shade)) }
  assert.equal(T.branches().length, 5); const r = T.roots(); assert.equal(r.length, 12); for (const x of r) { assert.ok(x.pts.every(p => p.every(Number.isFinite))); assert.ok(Math.abs(Math.hypot(x.pts[0][0], x.pts[0][2]) - T.TREE.rootFrom) < 1e-6); assert.ok(Math.abs(Math.hypot(x.pts[x.pts.length - 1][0], x.pts[x.pts.length - 1][2]) - T.TREE.rootTo) < 1e-6) }
  const b = T.beam(); assert.deepEqual(b[1], SKY.structureById('lifetree').pos); assert.ok(b[0][1] > T.TREE.trunkH)
})
test('tree: it is solid, stands clear of every panel, and the city keeps you out of the trunk', () => {
  assert.ok(T.inTrunk(1, 1)); assert.ok(!T.inTrunk(8, 0)); assert.ok(!T.inTrunk(NaN, 0)); for (const p of P.allPanels()) assert.ok(!T.inTrunk(p.x, p.z))
  const r = C.constrain({ x: 10, y: 2.5, z: 0 }, { x: 1, y: 2.5, z: 0 }, []); assert.equal(r.hit, 'building'); assert.ok(Math.hypot(r.x, r.z) >= 4.5); assert.equal(C.constrain({ x: 10, y: 40, z: 0 }, { x: 0, y: 40, z: 0 }, []).hit, null, 'you can fly over it')
})
test('sky: domains, nine structures over the city, each reachable by Take Me There', () => {
  assert.equal(SKY.DOMAIN_IDS.length, 8); for (const d of SKY.DOMAIN_IDS) { assert.ok(SKY.DOMAINS[d].name && SKY.DOMAINS[d].meaning && SKY.DOMAINS[d].glyph); assert.ok(SKY.SHAPES[d]) }
  assert.equal(new Set(SKY.DOMAIN_IDS.map(d => SKY.DOMAINS[d].color)).size, 8, 'every domain has its own colour'); assert.equal(SKY.STRUCTURES.length, 9)
  for (const s of SKY.STRUCTURES) { assert.ok(SKY.DOMAINS[s.domain], s.id); assert.ok(s.pos[1] > 220 + s.size, s.id + ' is above the OmniStarCorp tower'); assert.ok(s.text && s.label); const t = C.targetById('sky-' + s.id); assert.ok(t && t.group === 'sky' && /\(sky\)/.test(t.label)); assert.ok(t.stand[1] > 220) }
  assert.equal(SKY.structureById('corphall').pos[0], C.CITY.corp.x, 'above the corp'); assert.equal(SKY.structureById('learning').pos[0], C.CITY.east.x, 'above the school'); assert.equal(SKY.structureById('forge').pos[2], C.CITY.services.z, 'above OmniServices')
  assert.equal(SKY.structureById('cloud').kind, 'cloud'); assert.equal(SKY.structureById('nope'), null); assert.ok(SKY.structuresOf('knowledge').length === 2)
})
test('sky: nodes and links are deterministic and finite, and the hub links to all the rest', () => {
  for (const s of SKY.STRUCTURES) { const n = SKY.nodesOf(s); assert.deepEqual(n, SKY.nodesOf(s)); assert.ok(n.length >= 5 && n.length <= 9); for (const x of n) { assert.ok(x.pos.every(Number.isFinite) && x.size > 0); assert.equal(x.shape, SKY.SHAPES[s.domain]) } assert.equal(SKY.linksOf(s).length, n.length * 2) }
  assert.deepEqual(SKY.nodesOf(null), []); assert.equal(SKY.skyLinks().length, 8); assert.equal(SKY.skyTargets().length, 9)
})
test('sky: house rules', () => {
  for (const f of ['../utils/OmniDataSkyModel.js', '../utils/OmniCityTreeModel.js']) { const src = fs.readFileSync(new URL(f, import.meta.url), 'utf8'); const m = src.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, ''); assert.ok(!/document\.|window\.|localStorage|Math\.random|Date\.now|new Date|performance|THREE/.test(m), f); assert.ok(!/[\u{1F000}-\u{1FFFF}\u2600-\u27BF\u2B00-\u2BFF]/u.test(src), f) }
})
