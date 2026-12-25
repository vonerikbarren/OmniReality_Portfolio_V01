// V319: a new doc window gets the first free name. The old count-based name ("win" + size + 1) collided after a middle window was removed:
// "a window named win2 exists" (reported on the S23 when choosing Grid in the pages dropdown).
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { ROOT, imp } from './helpers.mjs'
const WM = await imp('utils/OmniDocWindowModel.js')

test('freeWindowId: the first free winN', () => {
  assert.equal(WM.freeWindowId([]), 'win1')
  assert.equal(WM.freeWindowId(['win1']), 'win2')
  assert.equal(WM.freeWindowId(['win1', 'win2']), 'win3')
  assert.equal(WM.freeWindowId(['win2']), 'win1')
  assert.equal(WM.freeWindowId(['win1', 'win3']), 'win2')
  assert.equal(WM.freeWindowId(new Set(['win1', 'w2', 'win2'])), 'win3')
})

test('the old collision: after win1 is removed, win2 is taken and the count says 1 so the old name was win2; the new name is win1', () => {
  const taken = ['win2']
  assert.equal('win' + (taken.length + 1), 'win2')       // the old rule collided here
  assert.ok(!taken.includes(WM.freeWindowId(taken)))
})

test('freeWindowId always returns a name that matches the id rule', () => {
  const full = Array.from({ length: 1100 }, (_, i) => 'win' + (i + 1))
  assert.match(WM.freeWindowId(full), /^[\w-]{1,64}$/)
  assert.ok(!full.includes(WM.freeWindowId(full)))
})

test('the runtime uses it and prunes windows whose sheets are gone before it makes a new one', () => {
  const t = fs.readFileSync(path.join(ROOT, 'systems/OmniDocWindow.js'), 'utf8')
  assert.match(t, /WM\.freeWindowId\(this\._w\.keys\(\)\)/)
  assert.match(t, /this\._prune\(\)/)
  assert.ok(!/'win' \+ \(this\._w\.size \+ 1\)/.test(t))
})
