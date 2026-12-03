import test from 'node:test'
import assert from 'node:assert/strict'
import * as M from '../utils/OmniMapModel.js'

test('sanitizeMap survives hostile input and is idempotent', () => {
  const hostile = [null, undefined, 5, 'x', [], {}, { size: '__proto__', limit: 9, style: 'x', complexity: 1e9, seed: -5, name: '<img onerror=x>', parent: '../x', areas: 'no', routes: 7 },
    { areas: [null, 5, { id: '__proto__', kind: 'nope', x: 1e9, z: -1e9, w: 1e9, d: 0, level: 99, name: '<b>', link: { type: 'node', ref: '__proto__' } }, { id: 'a1' }, { id: 'a1' }], routes: [{ a: 'a1', b: 'a1' }, { a: 'zz', b: 'a1' }, { a: '__proto__', b: 'a1' }] },
    JSON.parse('{"__proto__":{"polluted":1},"areas":[{"__proto__":{"x":1},"id":"q"}]}')]
  for (const h of hostile) {
    const m = M.sanitizeMap(h); assert.deepEqual(M.sanitizeMap(m), m); assert.ok(M.SIZE_NAMES.includes(m.size) && M.LIMIT_NAMES.includes(m.limit) && M.STYLE_NAMES.includes(m.style)); assert.ok(m.complexity >= 1 && m.complexity <= 5 && m.seed >= 1)
    assert.ok(m.areas.length <= 48 && !/[<>]/.test(m.name) && !m.parent.includes('/'))
    for (const a of m.areas) { assert.ok(M.KIND_NAMES.includes(a.kind) && a.level >= 0 && a.level <= 3 && a.w >= 1 && a.w <= 8 && a.x >= 0 && a.x + a.w <= M.dimOf(m.size) && !/[<>]/.test(a.name) && a.id !== '__proto__'); assert.notEqual(a.link.ref, '__proto__') }
    assert.equal(new Set(m.areas.map(a => a.id)).size, m.areas.length); for (const r of m.routes) assert.ok(m.areas.some(a => a.id === r.a) && m.areas.some(a => a.id === r.b) && r.a !== r.b)
  }
  assert.equal({}.polluted, undefined); assert.equal({}.x, undefined)
})
test('generateLayout is deterministic, bounded, joined, and grows with size and complexity', () => {
  const a = M.generateLayout({ seed: 7, size: 'district', complexity: 3 }), b = M.generateLayout({ seed: 7, size: 'district', complexity: 3 }); assert.deepEqual(a, b)
  assert.notDeepEqual(M.generateLayout({ seed: 8, size: 'district', complexity: 3 }).areas, a.areas)
  for (const size of M.SIZE_NAMES) for (const complexity of [1, 3, 5]) for (const seed of [1, 2, 99]) {
    const m = M.makeMap({ seed, size, complexity }); assert.ok(m.areas.length >= 2 && m.areas.length <= 48, size + complexity); assert.equal(m.areas[0].kind, 'hub'); assert.ok(m.areas.some(x => x.kind === 'gate'))
    for (const x of m.areas) assert.ok(x.x >= 0 && x.z >= 0 && x.x + x.w <= M.dimOf(size) && x.z + x.d <= M.dimOf(size))
    for (const x of m.areas) assert.ok(M.findRoute(m, 'a1', x.id).ok, 'every area can be reached from the hub ' + size + complexity + seed)
    assert.ok(m.routes.length >= m.areas.length - 1); assert.ok(Math.max(...m.areas.map(x => x.level)) <= Math.max(0, complexity - 1))
    for (let i = 0; i < m.areas.length; i++) for (let j = i + 1; j < m.areas.length; j++) { const p = m.areas[i], q = m.areas[j]; const overlap = p.x < q.x + q.w && q.x < p.x + p.w && p.z < q.z + q.d && q.z < p.z + p.d; assert.ok(!overlap, 'areas do not overlap') }
  }
  assert.ok(M.makeMap({ size: 'city', complexity: 5 }).areas.length > M.makeMap({ size: 'room', complexity: 1 }).areas.length); assert.ok(M.makeMap({ size: 'city', complexity: 5, seed: 3 }).routes.length > M.makeMap({ size: 'city', complexity: 1, seed: 3 }).routes.length)
  assert.equal(M.makeMap({ complexity: 1, size: 'block' }).areas.every(x => x.level === 0), true); assert.equal(M.makeMap({ seed: 4 }).edited, false)
})
test('routes: lengths, the quickest way, levels cost extra, and nothing reaches an island', () => {
  const m = M.sanitizeMap({ size: 'block', areas: [{ id: 'a', x: 0, z: 0, w: 2, d: 2 }, { id: 'b', x: 10, z: 0, w: 2, d: 2 }, { id: 'c', x: 10, z: 10, w: 2, d: 2, level: 2 }, { id: 'd', x: 0, z: 6, w: 2, d: 2 }, { id: 'lone', x: 20, z: 20, w: 2, d: 2 }], routes: [{ id: 'r1', a: 'a', b: 'b' }, { id: 'r2', a: 'b', b: 'c', via: [] }, { id: 'r3', a: 'a', b: 'd' }, { id: 'r4', a: 'd', b: 'c', via: [] }] })
  assert.equal(M.routeLength(m, m.routes[0]), 10); assert.equal(M.routeLength(m, m.routes[1]), 10 + 6); assert.ok(M.routeLength(m, { a: 'x', b: 'y' }) === Infinity)
  const r = M.findRoute(m, 'a', 'c'); assert.ok(r.ok && r.path.join() === 'a,d,c' && r.points.length >= 3, JSON.stringify(r)); assert.equal(r.points[0][2], 0); assert.equal(r.points.at(-1)[2], 2)
  assert.deepEqual(M.findRoute(m, 'c', 'a').path, ['c', 'd', 'a']); assert.equal(M.findRoute(m, 'a', 'a').length, 0)
  assert.ok(!M.findRoute(m, 'a', 'lone').ok && !M.findRoute(m, 'a', 'ghost').ok && !M.findRoute(null, 'a', 'b').ok && !M.findRoute(m, '__proto__', 'a').ok)
  const poly = M.polylineOf(m, m.routes[1]); assert.equal(poly[0][2], 0); assert.equal(poly.at(-1)[2], 2)
})
test('where am I, and the limit: wall holds, wrap brings round, void lets you fall', () => {
  const m = M.sanitizeMap({ size: 'block', limit: 'wall', areas: [{ id: 'h', kind: 'hub', x: 10, z: 10, w: 4, d: 4 }, { id: 'p', x: 0, z: 0, w: 2, d: 2 }] })
  const hub = M.areaWorld(m, m.areas[0]); assert.deepEqual(hub, [0, 0, 0]); const at = M.whereAt(m, 0, 0); assert.equal(at.area, 'h'); assert.ok(at.inside)
  const far = M.whereAt(m, -20, 20); assert.equal(far.area, null); assert.equal(far.nearest, 'h'); assert.ok(far.inside); assert.ok(!M.whereAt(m, 9999, 0).inside); assert.equal(M.whereAt(null, 0, 0).nearest, null); assert.ok(Number.isFinite(M.whereAt(m, NaN, 'x').distance))
  const e = M.extentOf(m); assert.equal(e, 48); assert.deepEqual(M.applyLimit(m, 10, 10), { x: 10, z: 10, out: false, fell: false }); const w = M.applyLimit(m, 100, -100); assert.deepEqual([w.x, w.z, w.out, w.fell], [48, -48, true, false])
  const wr = M.applyLimit({ ...m, limit: 'wrap' }, 50, 0); assert.ok(wr.out && Math.abs(wr.x - (-46)) < 1e-9); const vd = M.applyLimit({ ...m, limit: 'void' }, 50, 0); assert.ok(vd.out && vd.fell && vd.x === 50)
  assert.deepEqual(M.worldToCell(m, ...M.cellToWorld(m, 5, 7).filter((_, i) => i !== 1)).map(v => Math.round(v * 1e6) / 1e6), [5, 7])
})
test('editing keeps the rules: caps, unique ids, no loops of routes, marked as edited', () => {
  let m = M.makeMap({ seed: 2, size: 'block' }); assert.equal(m.edited, false)
  let r = M.addArea(m, { kind: 'tower', name: 'Big tower', x: 1, z: 1 }); assert.ok(r.ok && r.map.edited && r.map.areas.length === m.areas.length + 1 && r.map.areas.at(-1).name === 'Big tower'); m = r.map
  assert.ok(!M.addArea(m, { id: 'a1' }).ok); const tooMany = M.sanitizeMap({ areas: Array.from({ length: 60 }, (_, i) => ({ id: 'q' + i })) }); assert.equal(tooMany.areas.length, 48); assert.ok(!M.addArea(tooMany, {}).ok)
  const id = m.areas.at(-1).id; r = M.setArea(m, id, { kind: 'garden', level: 99, w: 999 }); assert.ok(r.ok); assert.equal(r.map.areas.at(-1).kind, 'garden'); assert.equal(r.map.areas.at(-1).level, 3); assert.equal(r.map.areas.at(-1).w, 8); assert.equal(r.map.areas.at(-1).name, 'Big tower')
  assert.ok(!M.setArea(m, 'nope', {}).ok && !M.setArea(m, '__proto__', {}).ok); assert.ok(M.setArea(m, id, { __proto__: { kind: 'vault' } }).ok)
  const j = M.addRoute(m, 'a1', id); assert.ok(j.ok && j.map.routes.length === m.routes.length + 1); assert.ok(!M.addRoute(j.map, 'a1', id).ok && !M.addRoute(j.map, id, 'a1').ok && !M.addRoute(m, 'a1', 'a1').ok && !M.addRoute(m, 'a1', 'ghost').ok)
  const k = M.removeArea(j.map, id); assert.ok(k.ok && !k.map.areas.some(a => a.id === id) && k.map.routes.every(x => x.a !== id && x.b !== id)); assert.ok(!M.removeArea(m, 'ghost').ok)
  const l = M.setLink(m, 'a1', { type: 'map', ref: 'child_map' }); assert.deepEqual(l.map.areas[0].link, { type: 'map', ref: 'child_map' }); assert.deepEqual(M.setLink(m, 'a1', { type: 'x', ref: 'y' }).map.areas[0].link, { type: '', ref: '' }); assert.deepEqual(M.setLink(m, 'a1', { type: 'node', ref: '../x' }).map.areas[0].link, { type: '', ref: '' })
  assert.ok(M.removeRoute(m, m.routes[0].id).ok && !M.removeRoute(m, 'ghost').ok)
})
test('parents: no self, no loop, depth cap; the tree handles missing parents and loops', () => {
  const par = { a: '', b: 'a', c: 'b', d: 'c', e: 'd', f: 'e', g: 'f' }; const p = (id) => par[id] ?? ''
  assert.equal(M.checkParent('x', '', p), null); assert.match(M.checkParent('a', 'a', p), /inside itself/); assert.match(M.checkParent('a', 'c', p), /loop/); assert.equal(M.checkParent('x', 'a', p), null); assert.equal(M.checkParent('x', 'b', p), null)
  assert.match(M.checkParent('x', 'g', p), /nest at most/); assert.equal(M.checkParent('a', 'zz', () => ''), null)
  const list = [{ id: 'root', name: 'Root', parent: '', areas: 9, routes: 10 }, { id: 'k1', name: 'K1', parent: 'root', parentArea: 'a1', areas: 3, routes: 2 }, { id: 'k2', name: 'K2', parent: 'k1', areas: 1, routes: 0 }, { id: 'lost', parent: 'nowhere' }, { id: 'l1', parent: 'l2' }, { id: 'l2', parent: 'l1' }, { id: '__proto__' }]
  const t = M.buildTree(list); const flat = M.flattenTree(t); assert.equal(flat.length, 6); const root = t.find(n => n.id === 'root'); assert.equal(root.children[0].id, 'k1'); assert.equal(root.children[0].children[0].depth, 2); assert.ok(t.find(n => n.id === 'lost').broken && t.find(n => n.id === 'l1').broken)
  assert.match(M.treeText(t), /Root \(root\): 9 areas, 10 routes\n {2}K1/); assert.equal(M.heightBelow('root', list), 2); assert.equal(M.heightBelow('k2', list), 0); assert.ok(M.heightBelow('l1', list) <= 2); assert.deepEqual(M.buildTree(null), [])
})
test('complexity and descriptions', () => {
  const small = M.makeMap({ size: 'room', complexity: 1 }), big = M.makeMap({ size: 'region', complexity: 5, seed: 9 }); assert.ok(M.complexityOf(big).score > M.complexityOf(small).score); assert.equal(M.complexityOf(small).label, 'small'); assert.ok(['large', 'vast'].includes(M.complexityOf(big).label)); assert.equal(M.complexityOf(null).areas, 0)
  assert.match(M.describeMap(small), /room \(12 by 12 cells\)/); assert.match(M.describeMap({ size: 'city', parent: 'root' }), /inside root/); assert.equal(M.legend().length, 7)
})
test('the mini 3D map projection: turning, tilting, picking, fitting', () => {
  const v = { yaw: 0, pitch: 1.45, scale: 2, cx: 100, cy: 100 }; const [x, y] = M.projectPoint([10, 0, 5], v); assert.ok(Math.abs(x - 120) < 1e-6 && Math.abs(y - (100 + 10 * Math.sin(1.45))) < 1e-9)
  const up = M.projectPoint([0, 3, 0], { ...v, pitch: 0.2 }); assert.ok(up[1] < 100, 'higher is higher on the screen'); const turned = M.projectPoint([10, 0, 0], { ...v, yaw: Math.PI / 2 }); assert.ok(Math.abs(turned[0] - 100) < 1e-6)
  const p = M.projectPoint([1, 2, 3], { yaw: NaN, pitch: 'x', scale: -4, cx: 'y' }); assert.ok(p.every(Number.isFinite)); assert.ok(M.sanitizeView({ pitch: 99 }).pitch <= 1.45 && M.sanitizeView({ pitch: -9 }).pitch >= 0.2)
  const m = M.makeMap({ seed: 3, size: 'block' }); const view = { yaw: 0.6, pitch: 0.95, scale: M.fitScale(m, 300, 240), cx: 150, cy: 120 }; const w = M.areaWorld(m, m.areas[0]); const [sx, sy] = M.projectPoint([w[0], w[1] + 1, w[2]], view)
  assert.equal(M.pickArea(m, view, sx, sy), 'a1'); assert.equal(M.pickArea(m, view, -999, -999), null); assert.equal(M.pickArea(null, view, 0, 0), null); assert.ok(M.fitScale(m, 300, 240) > 0 && M.fitScale({ size: 'region' }, 300, 240) < M.fitScale({ size: 'room' }, 300, 240))
  const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => M.projectPoint([a * M.extentOf(m), 0, b * M.extentOf(m)], view)); assert.ok(corners.every(c => c[0] > 0 && c[0] < 300 && c[1] > 0 && c[1] < 240), 'the whole map fits in the panel')
})
test('the model is pure', async () => {
  const fs = await import('node:fs'); const src = fs.readFileSync(new URL('../utils/OmniMapModel.js', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
  assert.ok(!/from 'three/.test(src) && !/\bdocument\b|\bwindow\b|localStorage|Math\.random|Date\.now|performance\./.test(src)); assert.ok(!/[\u{1F300}-\u{1FAFF}☀-➿]/u.test(src))
})
