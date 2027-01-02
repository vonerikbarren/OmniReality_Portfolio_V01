import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as A from '../utils/OmniAccessModel.js'
test('no badge holds nothing; guest opens the street; member the floors', () => {
  const n = A.badges({ level: 0 }), g = A.badges({ level: 1 }), m = A.badges({ level: 2 })
  assert.equal(n.filter(b => b.held).length, 0); assert.ok(g.find(b => b.id === 'city').held); assert.ok(!g.find(b => b.id === 'floors').held); assert.ok(m.find(b => b.id === 'floors').held)
})
test('the lab needs member AND LabAccess', () => {
  assert.ok(!A.badges({ level: 2, lab: false }).find(b => b.id === 'labs').held); assert.ok(!A.badges({ level: 1, lab: true }).find(b => b.id === 'labs').held); assert.ok(A.badges({ level: 2, lab: true }).find(b => b.id === 'labs').held)
})
test('bad input is safe and the summary counts', () => { const l = A.badges({ level: 'x', lab: 1 }); assert.equal(l.length, 6); assert.equal(A.summary(A.badges({ level: 2, lab: true, workspace: 'main', primary: true })), '6 of 6 badges') })
test('the workspace badge names the workspace', () => { assert.match(A.badges({ level: 1, workspace: 'main', primary: true }).find(b => b.id === 'space').label, /main.*primary/) })
