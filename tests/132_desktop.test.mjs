import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as K from '../utils/OmniDesktopModel.js'
import * as D from '../utils/OmniDomeModel.js'

test('orb settings are cleaned and bad ones are refused with a reason', () => {
  assert.deepEqual(K.cleanOrb(null), { color: 'white', size: K.ORB.sizeDefault }); assert.equal(K.cleanOrb({ color: 'pink', size: 99 }).color, 'white'); assert.equal(K.cleanOrb({ size: 99 }).size, K.ORB.sizeMax)
  assert.equal(K.setOrb(K.defaultOrb(), { color: 'pink' }).ok, false); assert.equal(K.setOrb(K.defaultOrb(), { size: 5 }).ok, false); assert.equal(K.setOrb(K.defaultOrb(), { color: 'gold', size: 0.5 }).orb.color, 'gold')
})
test('orb colours cycle and wrap', () => { const k = Object.keys(K.ORB.colors); assert.equal(K.nextColor(k[k.length - 1]), k[0]); assert.equal(K.nextColor('zzz'), k[0]) })
test('the orb floats in front of the camera and ignores looking up or down', () => {
  const p = K.orbSpot([10, 5, 10], [0, 0.9, -1]); assert.ok(Math.abs(p[0] - 10) < 1e-9); assert.ok(Math.abs(p[2] - (10 - K.ORB.distance)) < 1e-9); assert.equal(p[1], 5 - K.ORB.drop)
  assert.deepEqual(K.orbSpot(null, null), [0, 2, 0]); assert.ok(K.orbSpot([0, 0, 0], [0, 1, 0]).every(Number.isFinite))
})
test('the menu has a fixed set and the lists of what is locked and editable exist', () => { assert.deepEqual(K.MENU.map(m => m.id), ['programs', 'internet', 'workspaces', 'edit', 'undo', 'redo', 'style', 'retire']); assert.ok(K.LOCKED.length >= 4 && K.EDITABLE.length >= 3) })
test('history: record, undo, redo, and a new change drops the redo list', () => {
  let h = K.emptyHistory(); const a = D.defaultDome(), b = D.setCarry(a, true), c = D.setCols(b, 8).dome
  h = K.record(h, a); h = K.record(h, b)
  let u = K.undo(h, c); assert.ok(u.ok); assert.deepEqual(u.dome, b); assert.equal(u.history.future.length, 1); let u2 = K.undo(u.history, b); assert.deepEqual(u2.dome, a); assert.equal(K.undo(u2.history, a).ok, false)
  const r = K.redo(u2.history, a); assert.ok(r.ok); assert.deepEqual(r.dome, b); const h2 = K.record(r.history, b); assert.equal(h2.future.length, 0); assert.equal(K.redo(K.emptyHistory(), a).ok, false)
})
test('history is capped', () => { let h = K.emptyHistory(); for (let i = 0; i < 80; i++) h = K.record(h, D.defaultDome()); assert.equal(h.past.length, K.HISTORY_MAX) })
test('move a panel to an empty slot, and swap two', () => {
  const d = D.defaultDome(), first = D.list(d).filter(p => p.r === 0 && p.l === 0)[0]; assert.ok(first)
  const free = D.firstFree(D.setCols(d, 8).dome, 0), d8 = D.setCols(d, 8).dome; assert.ok(free)
  const m = K.moveOrSwap(d8, first.addr, free); assert.ok(m.ok); assert.ok(!m.swapped); assert.ok(!m.dome.panels[first.addr]); assert.equal(m.dome.panels[free].space, first.space)
  const two = D.list(d).filter(p => p.r === 0 && p.l === 0).slice(0, 2), s = K.moveOrSwap(d, two[0].addr, two[1].addr); assert.ok(s.ok); assert.ok(s.swapped); assert.equal(s.dome.panels[two[0].addr].space, two[1].space); assert.equal(s.dome.panels[two[1].addr].space, two[0].space)
})
test('move refuses bad addresses and empty sources', () => { const d = D.defaultDome(); assert.equal(K.moveOrSwap(d, 'x', 'r0.c1.l0').ok, false); assert.equal(K.moveOrSwap(d, 'r0.c0.l0', 'r0.c0.l0').ok, false); assert.equal(K.moveOrSwap(d, 'r+1.c0.l0', 'r0.c0.l0').ok, false) })
