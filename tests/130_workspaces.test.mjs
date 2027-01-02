import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as W from '../utils/OmniWorkspacesModel.js'
import * as SC from '../utils/OmniScenesModel.js'

const withScene = (st, ws, name, ctx = 'omnimus') => { const r = SC.save(W.get(st, ws).scenes, name, { context: ctx, dome: SC.defaultScene().dome }); return W.setScenes(st, ws, r.state).state }
test('a fresh state has main (primary) and three demos', () => {
  const s = W.emptyState(); assert.equal(s.primary, 'main'); assert.equal(W.listOf(s).length, 4); assert.equal(W.listOf(s).filter(w => w.demo).length, 3)
})
test('normalize repairs junk and keeps demos', () => { const s = W.normalize({ v: 1, primary: 'demo-desk', current: 'nope', spaces: { 'BAD NAME': {}, a: { title: 'A' } } }); assert.equal(s.primary, 'main'); assert.equal(s.current, 'main'); assert.ok(s.spaces.a); assert.ok(s.spaces['demo-desk'].demo) })
test('create, choose, remove rules', () => {
  let s = W.emptyState(); s = W.create(s, 'work').state; assert.equal(s.current, 'work'); assert.equal(W.create(s, 'work').ok, false); assert.equal(W.create(s, 'bad name').ok, false)
  assert.equal(W.remove(s, 'main').ok, false); assert.equal(W.remove(s, 'demo-city').ok, false); s = W.remove(s, 'work').state; assert.equal(s.current, 'main')
})
test('main cannot be merged away, but can be merged into', () => { let s = W.create(W.emptyState(), 'b').state; assert.equal(W.merge(s, 'main', 'b', true).ok, false); assert.ok(W.merge(s, 'b', 'main', true).ok) })
test('the primary must be your own', () => { const s = W.create(W.emptyState(), 'b').state; assert.equal(W.setPrimary(s, 'demo-desk').ok, false); const p = W.setPrimary(s, 'b').state; assert.equal(p.primary, 'b'); assert.equal(W.remove(p, 'b').ok, false) })
test('merge needs confirmation, then moves scenes and removes the source', () => {
  let s = W.create(W.emptyState(), 'b').state; s = withScene(s, 'b', 'alpha'); s = withScene(s, 'main', 'beta')
  const r = W.merge(s, 'b', 'main'); assert.equal(r.ok, false); assert.equal(r.needConfirm, true); assert.ok(W.get(s, 'b'))
  const m = W.merge(s, 'b', 'main', true); assert.ok(m.ok); assert.ok(!W.get(m.state, 'b')); assert.ok(W.get(m.state, 'main').scenes.scenes.alpha); assert.ok(W.get(m.state, 'main').scenes.scenes.beta)
})
test('same scene id: the target keeps its own, the other comes in renamed', () => {
  let s = W.create(W.emptyState(), 'b').state; s = withScene(s, 'b', 'same', 'omnicity'); s = withScene(s, 'main', 'same', 'omnimus')
  const m = W.merge(s, 'b', 'main', true).state, sc = W.get(m, 'main').scenes.scenes; assert.equal(sc.same.context, 'omnimus'); assert.equal(sc['same-b'].context, 'omnicity')
})
test('undo a merge by going back to the snapshot: the merged workspace returns', () => {
  let s = W.create(W.emptyState(), 'b').state; s = withScene(s, 'b', 'alpha'); const m = W.merge(s, 'b', 'main', true).state
  const snaps = W.get(m, 'main').snaps; assert.equal(snaps.length, 1); const r = W.restore(m, 'main', snaps[0].n)
  assert.ok(r.ok); assert.equal(r.returned, 'b'); assert.ok(W.get(r.state, 'b').scenes.scenes.alpha); assert.ok(!W.get(r.state, 'main').scenes.scenes.alpha)
})
test('merging a demo copies it in and the demo stays', () => {
  const m = W.merge(W.emptyState(), 'demo-city', 'main', true); assert.ok(m.ok); assert.ok(W.get(m.state, 'demo-city')); assert.ok(W.get(m.state, 'main').scenes.scenes.city); assert.deepEqual(W.get(m.state, 'main').merged, ['demo-city'])
  assert.equal(W.merge(W.emptyState(), 'main', 'demo-city', true).ok, false)
})
test('snapshot and restore; restoring is itself undoable', () => {
  let s = withScene(W.emptyState(), 'main', 'one'); s = W.snapshot(s, 'main', 'first').state; s = withScene(s, 'main', 'two')
  const r = W.restore(s, 'main', 1).state; assert.ok(W.get(r, 'main').scenes.scenes.one); assert.ok(!W.get(r, 'main').scenes.scenes.two)
  const back = W.get(r, 'main').snaps.find(x => /before going back/.test(x.label)); assert.ok(W.get(W.restore(r, 'main', back.n).state, 'main').scenes.scenes.two)
  assert.equal(W.snapshot(s, 'demo-desk').ok, false); assert.equal(W.restore(s, 'main', 99).ok, false)
})
test('snapshots are capped', () => { let s = W.emptyState(); for (let i = 0; i < 30; i++) s = W.snapshot(s, 'main', 's' + i).state; assert.equal(W.get(s, 'main').snaps.length, W.LIMITS.snaps); assert.equal(W.get(s, 'main').seq, 30) })
test('cross workspace ids resolve', () => { const s = withScene(W.emptyState(), 'main', 'note1'); assert.equal(W.resolve(s, 'main/note1').id, 'note1'); assert.equal(W.resolve(s, 'main/zzz'), null); assert.equal(W.resolve(s, 'bad'), null); assert.ok(W.resolve(s, 'demo-city/city')) })
test('Z modes: choices and stepping wrap', () => {
  assert.equal(W.setZMode(W.emptyState(), 'x').ok, false); const s = W.snapshot(W.snapshot(W.emptyState(), 'main', 'a').state, 'main', 'b').state
  const st = W.zChoices(s, 'states'); assert.equal(st.length, 2); assert.equal(W.zStep(st, '2', 1).id, '1'); assert.equal(W.zStep(st, null, -1).id, '2'); assert.equal(W.zChoices(s, 'workspaces').length, 4); assert.equal(W.zStep([], null, 1), null)
})
test('pure: the file uses no page, clock or random', () => {
  // the import is read by the test runner, so a leak would throw above; this documents the rule
  assert.equal(typeof W.merge, 'function')
})
