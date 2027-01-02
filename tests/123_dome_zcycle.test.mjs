import test from 'node:test'
import assert from 'node:assert/strict'
import * as D from '../utils/OmniDomeModel.js'

const stacked = () => { let d = D.defaultDome(); d = D.setPanel(d, 'r0.c0.l1', { space: 'note', view: 'notes', title: 'B', kind: 'note', text: 'b' }).dome; d = D.setPanel(d, 'r0.c0.l2', { space: 'note', view: 'notes', title: 'C', kind: 'note', text: 'c' }).dome; return d }
test('dome z: a stack lists its layers front first', () => { const d = stacked(); assert.deepEqual(D.stackOf(d, 0, 0), [0, 1, 2]); assert.deepEqual(D.stackOf(d, 0, 1), [0]); assert.deepEqual(D.stackOf(d, 0, 3), [0]) })
test('dome z: cycling brings the next panel to the front and keeps the slots', () => {
  const d = stacked(), t0 = d.panels['r0.c0.l0'].title, x = D.cycleStack(d, 0, 0, 1); assert.ok(x.ok); assert.equal(x.dome.panels['r0.c0.l0'].title, 'B'); assert.equal(x.dome.panels['r0.c0.l1'].title, 'C'); assert.equal(x.dome.panels['r0.c0.l2'].title, t0)
  assert.deepEqual(D.stackOf(x.dome, 0, 0), [0, 1, 2]); assert.equal(d.panels['r0.c0.l0'].title, t0, 'the old dome is untouched')
  const y = D.cycleStack(x.dome, 0, 0, -1); assert.deepEqual(y.dome.panels, d.panels, 'back undoes next')
  let z = d; for (let i = 0; i < 3; i++) z = D.cycleStack(z, 0, 0, 1).dome; assert.deepEqual(z.panels, d.panels, 'three nexts come round')
})
test('dome z: a lone panel cannot cycle, and the front column follows the spin', () => {
  const d = stacked(); assert.equal(D.cycleStack(d, 0, 1, 1).ok, false); assert.equal(D.cycleFront(D.defaultDome(), 1).ok, false)
  assert.equal(D.frontCol(d), 0); const s = D.spin(d, 1).dome; assert.equal(D.frontCol(s), 1); assert.equal(D.cycleFront(s, 1).ok, false, 'column 1 has nothing behind it')
  const f = D.cycleFront(d, 1); assert.ok(f.ok && f.changed === 1 && f.col === 0)
})
test('dome z: a new panel behind goes in the first free layer and stops at the limit', () => {
  let d = D.defaultDome(); assert.equal(D.firstFreeBehind(d), 'r0.c0.l1'); d = stacked(); assert.equal(D.firstFreeBehind(d), 'r0.c0.l3')
  d = D.setPanel(d, 'r0.c0.l3', { space: 'note', view: 'notes', title: 'D', kind: 'note' }).dome; assert.equal(D.firstFreeBehind(d), null); assert.equal(D.firstFreeBehind(D.clearPanel(D.defaultDome(), 'r0.c0.l0').dome), null)
})
