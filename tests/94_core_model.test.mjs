import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import * as C from '../utils/OmniCoreModel.js'
import { SHAPES } from '../utils/OmniMorphModel.js'
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'); const src = (f) => fs.readFileSync(path.join(root, f), 'utf8')
const items = [{ id: 'docs', tab: 'omnistar', group: 'OmniStar', label: 'Docs', icon: '≡', desc: 'Opens the docs' }, { id: 'drift-lens', tab: 'home', group: 'Home', label: 'Lens', icon: '⌖', pressed: true }, { id: 'docs', tab: 'omnistar', label: 'dup' }, { id: 'bad id', tab: 'home' }, null, 7]
test('the default form of a core is the cube, and the form table is one table', () => {
  assert.equal(C.DEFAULT_FORM, 'cube'); assert.equal(C.sanitizeSettings({}).form, 'cube'); assert.equal(C.sanitizeSettings({ form: 'blob' }).form, 'cube'); assert.equal(C.sanitizeSettings({ form: 'torus' }).form, 'torus')
  assert.deepEqual(C.MORPH_SHAPES.slice().sort(), SHAPES.slice().sort(), 'the model knows the same forms Morph can draw')
  for (const f of C.FORMS) assert.equal(f.built, C.MORPH_SHAPES.includes(f.id), f.id)
  const a = C.formsAvailable(); assert.equal(a.total, 11); assert.equal(a.built, 7); assert.equal(a.planned, 4); assert.match(C.meaningOf('cube'), /container/); assert.match(C.meaningOf('octahedron'), /positive and negative/)
})
test('settings are cleaned and idempotent', () => {
  const s = C.sanitizeSettings({ form: 'cube', symbol: 'everywhere', layout: 'spiral', spacing: 99, scope: 'group:<b>Home</b>' }); assert.equal(s.symbol, 'middle'); assert.equal(s.layout, 'grid'); assert.equal(s.spacing, 8); assert.ok(!/[<>]/.test(s.scope))
  assert.deepEqual(C.sanitizeSettings(s), s); assert.deepEqual(C.sanitizeSettings(null), C.sanitizeSettings('x')); assert.equal(C.sanitizeSettings({ spacing: -3 }).spacing, 1.2); assert.equal(C.sanitizeScope('tab:home'), 'tab:home'); assert.equal(C.sanitizeScope('nonsense'), 'tab')
  assert.equal(({}).form, undefined, 'no prototype pollution'); assert.equal(C.sanitizeSettings(JSON.parse('{"__proto__":{"form":"torus"}}')).form, 'cube')
})
test('cores come from the ribbon list: cleaned, de-duplicated, in order', () => {
  const c = C.coresFrom(items); assert.deepEqual(c.map(x => x.id), ['docs', 'drift-lens']); assert.equal(c[0].symbol, '≡'); assert.equal(c[1].pressed, true); assert.equal(c[0].form, 'cube'); assert.equal(C.coresFrom('x').length, 0)
  const long = C.sanitizeItem({ id: 'a', tab: 'b', label: '<b>' + 'x'.repeat(80) + '</b>', icon: 'ABCDEFG' }); assert.ok(long.label.length <= C.LIMITS.label); assert.ok(!/[<>]/.test(long.label)); assert.equal(long.symbol, 'ABCD'); assert.equal(C.sanitizeItem({ id: 'a', tab: 'b' }).symbol, '□')
  const many = Array.from({ length: 300 }, (_, i) => ({ id: 'i' + i, tab: 't' })); assert.equal(C.coresFrom(many).length, C.LIMITS.cores)
})
test('scope picks the cores to show', () => {
  const c = C.coresFrom([...items, { id: 'x1', tab: 'home', group: 'Tools', label: 'X' }])
  assert.deepEqual(C.inScope(c, 'all').length, 3); assert.deepEqual(C.inScope(c, 'tab', 'home').map(x => x.id), ['drift-lens', 'x1']); assert.deepEqual(C.inScope(c, 'tab:omnistar').map(x => x.id), ['docs']); assert.deepEqual(C.inScope(c, 'group:tools').map(x => x.id), ['x1']); assert.deepEqual(C.inScope(c, 'tab', 'nothing'), [])
})
test('layouts: counts, centring, no overlap', () => {
  for (const lay of C.LAYOUTS) for (const n of [0, 1, 2, 7, 12, 40]) {
    const p = C.layoutCores(n, lay, 2.4); assert.equal(p.length, n)
    if (n > 1) { for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) assert.ok(Math.hypot(p[i].x - p[j].x, p[i].y - p[j].y) >= 2.39 || lay === 'ring', lay + ' ' + n) }
    if (n) { const cx = p.reduce((s, q) => s + q.x, 0) / n; assert.ok(Math.abs(cx) < 0.5, 'centred ' + lay + ' ' + n) }
  }
  const ring = C.layoutCores(12, 'ring', 2.4); const d = []; for (let i = 0; i < 12; i++) { const a = ring[i], b = ring[(i + 1) % 12]; d.push(Math.hypot(a.x - b.x, a.y - b.y)) } assert.ok(Math.min(...d) >= 2.39, 'ring neighbours are a cube apart')
  assert.deepEqual(C.layoutCores(1e9, 'line').length, C.LIMITS.cores); assert.deepEqual(C.layoutCores('x'), [])
})
test('describe reads in plain words', () => { assert.match(C.describe({}, 12), /^12 core\(s\) shown, cube form, symbol middle, grid layout, scope tab; 7 of 11 forms can be drawn today$/) })
test('the model is pure', () => { const s = src('utils/OmniCoreModel.js').replace(/\/\*[\s\S]*?\*\//g, ''); for (const bad of [/\bdocument\./, /\bwindow\./, /localStorage/, /Math\.random/, /Date\.now/, /performance\./, /\bimport\b/]) assert.ok(!bad.test(s), String(bad)); assert.ok(!/[\u{1F000}-\u{1FFFF}\u{2600}-\u{27BF}]/u.test(src('utils/OmniCoreModel.js'))) })
