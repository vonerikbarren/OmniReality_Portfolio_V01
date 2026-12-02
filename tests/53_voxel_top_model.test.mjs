import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from '../utils/OmniVoxelTopModel.js'
test('sanitizeTop never throws and falls back to auto', () => {
  for (const x of [null, undefined, 5, 'x', [], {}, { kind: 'video' }, { kind: 'symbol' }, { kind: 'zzz' }]) assert.equal(T.sanitizeTop(x).kind, 'auto')
  assert.deepEqual(T.sanitizeTop({ kind: 'none' }), { kind: 'none', src: '', fit: 'contain', symbol: '' })
})
test('sources: unsafe ones are dropped', () => {
  assert.equal(T.cleanSrc('javascript:alert(1)'), ''); assert.equal(T.cleanSrc('file:///etc/passwd'), ''); assert.equal(T.cleanSrc('data:text/html,<b>'), '')
  assert.equal(T.cleanSrc('ftp://x/y.png'), ''); assert.equal(T.cleanSrc(' https://a.b/c.png '), 'https://a.b/c.png'); assert.equal(T.cleanSrc('assets/a.svg'), 'assets/a.svg'); assert.ok(T.cleanSrc('data:image/png;base64,AAAA'))
  assert.equal(T.cleanSrc(5), '')
})
test('kinds come from the file', () => {
  const c = { 'a.svg': 'svg', 'a.GIF?x=1': 'gif', 'a.mp4': 'video', 'a.webm': 'video', 'a.png': 'image', 'a.jpeg': 'image', 'a.txt': '', 'data:image/svg+xml,<svg/>': 'svg' }
  for (const [s, k] of Object.entries(c)) assert.equal(T.kindOfSource(s), k, s)
  assert.equal(T.topFromSource('x/a.gif').kind, 'gif'); assert.equal(T.topFromSource('x/a.dat').kind, 'image'); assert.equal(T.topFromSource('javascript:1').kind, 'auto')
})
test('symbol tops keep up to four characters', () => { assert.equal(T.sanitizeTop({ kind: 'symbol', symbol: '  ⧖abcdef ' }).symbol, '⧖abc'); assert.equal(T.sanitizeTop({ kind: 'symbol', symbol: '   ' }).kind, 'auto') })
test('drawPlan', () => {
  assert.deepEqual(T.drawPlan({ kind: 'auto' }, '▦'), { type: 'text', text: '▦', fit: 'contain' }); assert.equal(T.drawPlan({ kind: 'auto' }).type, 'none'); assert.equal(T.drawPlan({ kind: 'none' }, 'x').type, 'none')
  assert.equal(T.drawPlan({ kind: 'video', src: 'a.mp4', fit: 'cover' }).fit, 'cover'); assert.equal(T.drawPlan({ kind: 'video', src: 'a.mp4' }).type, 'media')
})
test('playing picks the nearest few within range, plus the always keys', () => {
  const rooms = [0, 1, 2, 3, 4, 5].map(i => ({ key: 'r' + i, world: [i * 20, 0, 0] }))
  assert.deepEqual([...T.playing(rooms, [0, 0, 0], 2, 400)].sort(), ['r0', 'r1']); assert.deepEqual([...T.playing(rooms, [0, 0, 0], 2, 30)].sort(), ['r0', 'r1'])
  assert.deepEqual([...T.playing(rooms, [0, 0, 0], 1, 400, ['r5'])].sort(), ['r0', 'r5']); assert.equal(T.playing(rooms, [0, 0, 0], 0, 400).size, 0); assert.equal(T.isMoving({ kind: 'gif', src: 'a.gif' }), true)
})
