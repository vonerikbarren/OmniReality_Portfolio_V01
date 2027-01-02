import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import * as M from '../utils/OmniScenesModel.js'
import * as D from '../utils/OmniDomeModel.js'
import OmniScenes from '../systems/OmniScenes.js'
import { memoryStore } from '../systems/OmniProfileStore.js'

test('scenes: omniDesktop is always there, first, and is the Omnimus default', () => {
  const s = M.emptyState(), l = M.listOf(s); assert.equal(l.length, 1); assert.equal(l[0].title, 'omniDesktop'); assert.equal(l[0].context, 'omnimus'); assert.ok(l[0].builtin); assert.equal(Object.keys(l[0].dome.panels).length, 4)
  for (const bad of [null, 7, 'x', {}, { v: 2 }, { v: 1 }, { v: 1, scenes: 5 }]) assert.equal(M.listOf(M.normalize(bad))[0].id, 'omnidesktop')
})
test('scenes: names are cleaned and not case sensitive', () => {
  assert.equal(M.idOf('omniDesktop'), 'omnidesktop'); assert.equal(M.idOf(' My_Scene-2 '), 'my_scene-2'); for (const b of ['', ' ', '-x', 'a b', '<b>', 'x'.repeat(25), null, undefined, 5.5, '']) assert.equal(M.idOf(b), null, String(b))
})
test('scenes: save keeps place, dome and camera; a new name adds, an old one saves over', () => {
  let d = D.setNote(D.defaultDome(), 'r0.c1.l0', 'hello', 'Hi').dome; const pose = { pos: [1, 2, 3], target: [0, 0, 0] }
  let r = M.save(M.emptyState(), 'Mine', { context: 'omnimus', dome: d, pose }); assert.ok(r.ok && r.isNew); assert.equal(r.scene.title, 'Mine'); assert.deepEqual(r.scene.pose, pose); assert.equal(r.state.current, 'mine'); assert.equal(M.listOf(r.state).length, 2)
  const r2 = M.save(r.state, 'MINE', { context: 'workstation', dome: D.defaultDome() }); assert.ok(r2.ok && !r2.isNew && M.listOf(r2.state).length === 2); assert.equal(r2.scene.context, 'workstation'); assert.equal(r2.scene.pose, null)
  assert.equal(M.save(M.emptyState(), '!!', { context: 'omnimus' }).ok, false); assert.equal(M.save(M.emptyState(), 'ok', { context: '' }).ok, false)
  assert.equal(M.save(M.emptyState(), 'ok', { context: 'omnimus', dome: 'junk', pose: { pos: [NaN, 0, 0], target: [0, 0, 0] } }).scene.pose, null)
})
test('scenes: the twelve-scene limit, remove, reset and choose', () => {
  let s = M.emptyState(); for (let i = 0; i < 12; i++) s = M.save(s, 's' + i, { context: 'omnimus', dome: D.defaultDome() }).state; assert.equal(M.listOf(s).length, 13); assert.equal(M.save(s, 'one-more', { context: 'omnimus' }).ok, false); assert.ok(M.save(s, 's3', { context: 'omnimus' }).ok)
  const r = M.remove(s, 's3'); assert.ok(r.ok && M.listOf(r.state).length === 12); assert.equal(M.remove(s, 'omniDesktop').ok, false); assert.equal(M.remove(s, 'nope').ok, false)
  const o = M.save(M.emptyState(), 'omniDesktop', { context: 'lobby', dome: D.defaultDome() }).state; assert.equal(M.listOf(o)[0].context, 'lobby'); assert.equal(M.resetDefault(o).state.scenes.omnidesktop.context, 'omnimus')
  assert.equal(M.choose(s, 's1').state.current, 's1'); assert.equal(M.choose(s, 'zzz').ok, false); assert.ok(M.describe(M.listOf(s)[0]).startsWith('omniDesktop: omnimus, 4 panels'))
})
test('scenes: a saved file comes back as it was, and junk in it is cleaned', () => {
  const s = M.save(M.emptyState(), 'keep', { context: 'omnimus', dome: D.defaultDome(), pose: { pos: [1, 2, 3], target: [4, 5, 6] } }).state
  assert.deepEqual(M.normalize(JSON.parse(JSON.stringify(s))), s)
  const j = M.normalize({ v: 1, current: 'ghost', scenes: { 'bad name': { context: 'omnimus' }, ok: { title: '<i>T</i>'.repeat(10), context: 'X Y', dome: 5, pose: 'no' }, 'omnidesktop': { title: 'hacked', context: 'lobby' } } })
  assert.equal(j.current, 'omnidesktop'); assert.ok(!j.scenes['bad name']); assert.equal(j.scenes.ok.context, 'omnimus'); assert.ok(j.scenes.ok.title.length <= 24); assert.equal(j.scenes.omnidesktop.title, 'omniDesktop'); assert.equal(j.scenes.omnidesktop.context, 'lobby')
})
test('scenes: the system saves, opens through the context and the dome, forgets with the profile', () => {
  const log = [], wins = []; const win = { addEventListener (n, f) { wins.push([n, f]) }, removeEventListener () {}, dispatchEvent (e) { log.push(e.type); return true } }
  class CE { constructor (t, o) { this.type = t; this.detail = o && o.detail } } globalThis.CustomEvent = globalThis.CustomEvent || CE
  let ctxId = 'workstation'; const loaded = [], SERVICES = {}; SERVICES.context = { get: () => ({ id: ctxId }), go: (id) => { if (id === 'nowhere') return { ok: false, error: 'not built' }; ctxId = id; return { ok: true } } }; SERVICES.dome = { get: () => D.defaultDome(), load: (d) => loaded.push(d) }
  const st = memoryStore(), S = new OmniScenes({}, { store: st, win, services: SERVICES }); S.init(); assert.equal(S.get().scenes.length, 1)
  assert.ok(S.save('Desk1').ok); assert.ok(st.load()); assert.equal(S.get().current, 'desk1'); ctxId = 'lobby'; const o = S.open('omniDesktop'); assert.ok(o.ok); assert.equal(ctxId, 'omnimus'); assert.equal(loaded.length, 1); assert.ok(log.includes('omni:scene-opened'))
  assert.equal(S.open('zzz').ok, false); S.save('far'); S.state.scenes.far.context = 'nowhere'; assert.equal(S.open('far').ok, false)
  const S2 = new OmniScenes({}, { store: st, win, services: SERVICES }); S2.init(); assert.ok(S2.get().scenes.some(x => x.id === 'desk1'), 'kept on the device')
  wins.find(([n]) => n === 'omni:forgotten')[1](); assert.equal(S.get().scenes.length, 1); assert.equal(st.load(), null); assert.ok(S.remove('zzz').ok === false); S.destroy()
})
test('scenes: house rules', () => {
  const m = fs.readFileSync(new URL('../utils/OmniScenesModel.js', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, ''); assert.ok(!/document\.|window\.|localStorage|Math\.random|Date\.now|new Date|performance|THREE/.test(m))
  for (const f of ['../utils/OmniScenesModel.js', '../systems/OmniScenes.js', '../ui/OmniPad.js']) { const t = fs.readFileSync(new URL(f, import.meta.url), 'utf8'); assert.ok(!/innerHTML/.test(t), f); assert.ok(!/[\u{1F000}-\u{1FFFF}\u2600-\u27BF\u2B00-\u2BFF]/u.test(t), f) }
})
