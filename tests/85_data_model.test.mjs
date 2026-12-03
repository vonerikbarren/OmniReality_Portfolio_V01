import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import * as D from '../utils/OmniDataModel.js'
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')
const shop = () => D.parseCsv(D.SAMPLES.shop).dataset
const demo = () => D.parseCsv(D.SAMPLES.demo).dataset

test('sanitizeDataset is hostile-safe, capped and idempotent', () => {
  const evil = JSON.parse('{"__proto__":{"name":"x"},"name":"<b>T</b>","columns":["a",{"name":"a","type":"number"},{"name":"__proto__"},{"type":"zzz"}],"rows":[[1,"2","<x>"],"bad",[null,"x",3,4,5,6]],"sourceId":"../x","view":{"mode":"pie","x":99,"y":0}}')
  const d = D.sanitizeDataset(evil)
  assert.equal(d.name, 'bT/b'); assert.deepEqual(d.columns.map(c => c.name), ['a', 'a_2', '__proto__', 'col4']); assert.equal(d.columns[1].type, 'number'); assert.equal(d.columns[3].type, 'text')
  assert.deepEqual(d.rows[0], ['1', 2, '<x>'.replace(/[<>]/g, ''), '']); assert.deepEqual(d.rows[1], ['', null, '', '']); assert.equal(d.sourceId, ''); assert.equal(d.view.mode, 'bars'); assert.equal(d.view.y, 1); assert.equal(d.view.x, -1)
  assert.deepEqual(D.sanitizeDataset(d), d); assert.equal({}.name, undefined)
  assert.equal(D.sanitizeDataset(null).columns.length, 0); assert.equal(D.sanitizeDataset('x').rows.length, 0)
  const big = D.sanitizeDataset({ columns: Array.from({ length: 40 }, (_, i) => ({ name: 'c' + i, type: 'number' })), rows: Array.from({ length: 3000 }, () => [1]) }); assert.equal(big.columns.length, D.LIMITS.cols); assert.equal(big.rows.length, D.LIMITS.rows)
  assert.equal(D.sanitizeDataset({ columns: ['t'], rows: [['x'.repeat(999)]] }).rows[0][0].length, D.LIMITS.cell)
  assert.equal(D.sanitizeDataset({ columns: [{ name: 'n', type: 'number' }], rows: [[Infinity], [NaN], ['1e999']] }).rows.flat().filter(v => v !== null).length, 0)
})
test('CSV: types, quotes, separators, header, limits, empty cells', () => {
  const p = D.parseCsv('name,qty,note\n"Smith, J",3,"said ""hi"""\nLee,,plain\r\nKim,5.5,\n'); assert.ok(p.ok)
  assert.deepEqual(p.dataset.columns, [{ name: 'name', type: 'text' }, { name: 'qty', type: 'number' }, { name: 'note', type: 'text' }])
  assert.deepEqual(p.dataset.rows, [['Smith, J', 3, 'said "hi"'], ['Lee', null, 'plain'], ['Kim', 5.5, '']]); assert.ok(p.warnings.some(w => /empty/.test(w)))
  assert.equal(D.parseCsv('a;b\n1;2').dataset.columns.length, 2); assert.equal(D.parseCsv('a\tb\n1\t2').dataset.rows[0][1], 2); assert.equal(D.parseCsv('1,2\n3,4', { header: false }).dataset.rows.length, 2)
  assert.deepEqual(D.parseCsv('a,b\n1,2').dataset.columns.map(c => c.type), ['number', 'number']); assert.equal(D.parseCsv('v\n1,200\n').dataset.columns[0].type, 'number')
  assert.ok(!D.parseCsv('').ok && !D.parseCsv('   ').ok && !D.parseCsv(null).ok && !D.parseCsv(42).ok)
  const many = 'a\n' + Array.from({ length: 2500 }, (_, i) => i).join('\n'); const m = D.parseCsv(many); assert.equal(m.dataset.rows.length, D.LIMITS.rows); assert.ok(m.warnings.some(w => /Rows past/.test(w)))
  assert.ok(D.parseCsv('﻿a,b\n1,2').dataset.columns[0].name === 'a')
})
test('toCsv round-trips and defuses spreadsheet formulas', () => {
  const d = D.sanitizeDataset({ columns: [{ name: 'n', type: 'text' }, { name: 'v', type: 'number' }], rows: [['=1+1', 1], ['a,"b"', 2.5], ['-x', null]] })
  const csv = D.toCsv(d); assert.ok(csv.includes("'=1+1") && csv.includes('"a,""b"""') && csv.includes("'-x"))
  const back = D.parseCsv(csv).dataset; assert.equal(back.rows[1][0], 'a,"b"'); assert.equal(back.rows[1][1], 2.5)
  const s = shop(); assert.deepEqual(D.parseCsv(D.toCsv(s)).dataset.rows, s.rows)
})
test('editing: cells, rows, columns, append; bad input says why', () => {
  let d = shop(); assert.equal(d.rows.length, 6)
  let r = D.setCell(d, 0, 'price', '9.9'); assert.ok(r.ok); assert.equal(r.dataset.rows[0][1], 9.9); assert.equal(d.rows[0][1], 3.5)
  assert.ok(!D.setCell(d, 0, 'price', 'abc').ok); assert.ok(!D.setCell(d, 99, 'price', 1).ok); assert.ok(!D.setCell(d, 0, 'zzz', 1).ok); assert.equal(D.setCell(d, 0, 'price', '').dataset.rows[0][1], null)
  r = D.addRow(d, ['plums', '5', 10, 'produce']); assert.equal(r.dataset.rows.length, 7); assert.equal(r.dataset.rows[6][1], 5); assert.ok(!D.removeRow(d, 40).ok); assert.equal(D.removeRow(d, 0).dataset.rows.length, 5)
  r = D.addColumn(d, 'total'); assert.equal(r.dataset.columns.length, 5); assert.equal(r.dataset.rows[0].length, 5); assert.ok(!D.addColumn(d, 'x', 'date').ok)
  assert.equal(D.removeColumn(d, 'stock').dataset.columns.length, 3); assert.ok(!D.removeColumn(d, 'nope').ok); assert.equal(D.renameColumn(d, 'item', 'name').dataset.columns[0].name, 'name')
  const a = D.appendCsv(d, 'stock,item\n7,figs\n9,limes'); assert.equal(a.added, 2); assert.equal(a.dataset.rows[6][0], 'figs'); assert.equal(a.dataset.rows[6][1], null); assert.ok(!D.appendCsv(d, 'x,y\n1,2').ok)
  let full = D.sanitizeDataset({ columns: ['a'], rows: Array.from({ length: D.LIMITS.rows }, () => ['x']) }); assert.ok(!D.addRow(full, ['y']).ok)
  const col = D.sanitizeDataset({ columns: Array.from({ length: D.LIMITS.cols }, (_, i) => 'c' + i), rows: [] }); assert.ok(!D.addColumn(col, 'z').ok)
})
test('statistics: numbers and text', () => {
  const s = D.columnStats(shop(), 'price'); assert.equal(s.count, 6); assert.equal(s.min, 2.2); assert.equal(s.max, 12); assert.equal(s.sum, 33.2); assert.equal(s.mean, 5.533333); assert.equal(s.median, 4.35)
  const t = D.columnStats(shop(), 'category'); assert.equal(t.distinct, 3); assert.equal(t.top[0].n, 2); assert.deepEqual(t.top.map(x => x.value), ['bakery', 'dairy', 'produce'])
  assert.ok(!D.columnStats(shop(), 'zzz').ok); assert.equal(D.columnStats(D.sanitizeDataset({ columns: [{ name: 'n', type: 'number' }], rows: [[null]] }), 0).count, 0)
  assert.equal(D.columnStats(D.sanitizeDataset({ columns: [{ name: 'n', type: 'number' }], rows: [[1], [3]] }), 0).median, 2)
})
test('correlation says what it is and is not', () => {
  const c = D.correlation(demo(), 'sales', 'visits'); assert.ok(c.r > 0.9 && c.strength.startsWith('strong positive') && /not that one causes/.test(c.strength))
  const flip = D.sanitizeDataset({ columns: [{ name: 'a', type: 'number' }, { name: 'b', type: 'number' }], rows: [[1, 9], [2, 7], [3, 5], [4, 1]] }); assert.ok(D.correlation(flip, 'a', 'b').r < -0.9)
  assert.equal(D.correlation(flip, 'a', 'a').r, 1); assert.equal(D.correlation(D.sanitizeDataset({ columns: [{ name: 'a', type: 'number' }, { name: 'b', type: 'number' }], rows: [[1, 1], [2, 1], [3, 1]] }), 'a', 'b').r, null)
  assert.ok(!D.correlation(shop(), 'item', 'price').ok); assert.ok(!D.correlation(shop(), 'zz', 'price').ok); assert.equal(D.correlation(D.sanitizeDataset({ columns: [{ name: 'a', type: 'number' }, { name: 'b', type: 'number' }], rows: [[1, 2]] }), 'a', 'b').r, null)
})
test('query: filters, sort, limit; where text', () => {
  const d = shop(); const w = D.parseWhere(d, 'price>4'); assert.deepEqual(w, { col: 1, op: '>', value: '4' }); assert.deepEqual(D.parseWhere(d, 'item contains ea'), { col: 0, op: 'contains', value: 'ea' }); assert.equal(D.parseWhere(d, 'zzz>1'), null); assert.equal(D.parseWhere(d, 'price'), null)
  const r = D.query(d, { where: [w], sort: { col: 1, dir: 'desc' } }); assert.deepEqual(r.rows.map(i => d.rows[i][0]), ['cake', 'cheese', 'pears', 'apples']); assert.equal(r.total, 4)
  assert.equal(D.query(d, { where: [D.parseWhere(d, 'category = dairy')] }).total, 2); assert.equal(D.query(d, { sort: { col: 0, dir: 'asc' }, limit: 2 }).rows.length, 2); assert.equal(D.query(d, { limit: 2 }).total, 6)
  assert.ok(!D.query(d, { where: [{ col: 9, op: '=', value: 1 }] }).ok); assert.ok(!D.query(d, { where: [{ col: 0, op: 'LIKE', value: 1 }] }).ok)
  const holes = D.sanitizeDataset({ columns: [{ name: 'n', type: 'number' }], rows: [[2], [null], [1]] }); assert.deepEqual(D.query(holes, { sort: { col: 0, dir: 'asc' } }).rows, [2, 0, 1]); assert.deepEqual(D.query(holes, { sort: { col: 0, dir: 'desc' } }).rows, [0, 2, 1])
})
test('groupBy totals by value, caps groups, explains refusals', () => {
  const g = D.groupBy(shop(), 'category', 'sum', 'stock'); assert.deepEqual(g.groups.map(x => [x.key, x.value]), [['bakery', 48], ['dairy', 85], ['produce', 135]]); assert.deepEqual(D.groupBy(shop(), 'category').groups.map(x => x.value), [2, 2, 2])
  assert.equal(D.groupBy(shop(), 'category', 'mean', 'price').groups[1].value, 4.5); assert.equal(D.groupBy(shop(), 'category', 'max', 'price').groups[0].value, 12)
  assert.ok(!D.groupBy(shop(), 'zz').ok); assert.ok(!D.groupBy(shop(), 'category', 'median', 'price').ok); assert.ok(!D.groupBy(shop(), 'category', 'sum', 'item').ok); assert.ok(!D.groupBy(shop(), 'category', 'sum').ok)
  const many = D.sanitizeDataset({ columns: ['k'], rows: Array.from({ length: 500 }, (_, i) => ['k' + i]) }); assert.equal(D.groupBy(many, 'k').groups.length, D.LIMITS.groups)
})
test('chartData: bars, points, table, and nothing to draw', () => {
  const d = demo(); const c = D.chartData(d); assert.equal(c.mode, 'bars'); assert.equal(c.points.length, 8); assert.equal(c.yMin, 0); assert.equal(c.yMax, 210); assert.equal(c.points[0].label, '1')
  const lab = D.chartData({ ...d, view: { ...d.view, x: 0, y: 1 } }); assert.equal(lab.points[0].label, 'Jan'); assert.equal(D.chartData({ ...d, view: { ...d.view, shown: 3 } }).points.length, 3)
  const pt = D.chartData({ ...d, view: { mode: 'points', x: 2, y: 1, shown: 64 } }); assert.equal(pt.mode, 'points'); assert.equal(pt.xMin, 900); assert.equal(pt.xMax, 1600); assert.equal(pt.yMin, 120)
  assert.equal(D.chartData({ ...d, view: { ...d.view, mode: 'table' } }).points.length, 0)
  const none = D.chartData(D.sanitizeDataset({ columns: ['t'], rows: [['a']] })); assert.equal(none.points.length, 0); assert.ok(none.note.length > 5)
  const flat = D.chartData(D.sanitizeDataset({ columns: [{ name: 'n', type: 'number' }], rows: [[5], [5]] })); assert.ok(flat.yMax > flat.yMin)
  const neg = D.chartData(D.sanitizeDataset({ columns: [{ name: 'n', type: 'number' }], rows: [[-4], [2]] })); assert.equal(neg.yMin, -4); assert.equal(neg.yMax, 2)
})
test('the model is pure: no scene, storage, clock or random in code; no emoji', () => {
  const src = fs.readFileSync(path.join(root, 'utils/OmniDataModel.js'), 'utf8'); const code = src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '')
  assert.ok(!/three|document|window|localStorage|Math\.random|Date\.now|performance\./.test(code)); assert.ok(!/[\u{1F300}-\u{1FAFF}☀-➿]/u.test(src))
})
