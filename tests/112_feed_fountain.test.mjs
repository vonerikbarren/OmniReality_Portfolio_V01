import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import * as F from '../utils/OmniFeedModel.js'
import * as L from '../utils/OmniLobbyModel.js'
import { memoryStore } from '../systems/OmniProfileStore.js'
import OmniFeed from '../systems/OmniFeed.js'

test('the built-in cards are complete and unique; every kind has a look', () => {
  assert.ok(F.STARTER.length >= 8); assert.equal(new Set(F.STARTER.map(c => c.id)).size, F.STARTER.length)
  for (const c of F.STARTER) { assert.ok(c.id.startsWith('s-')); assert.ok(F.KINDS.includes(c.kind)); assert.ok(c.title.length <= F.LIMITS.title); assert.ok(c.body.length <= F.LIMITS.body); assert.ok(F.KIND_LOOK[c.kind]) }
})
test('your cards: cleaned, newest first, capped, removable; built-in cards cannot be removed', () => {
  let r = F.addItem(F.emptyUser(), '  <b>Meet</b>   at the gates ', 'noon <i>sharp</i>', 5); assert.equal(r.ok, true); assert.ok(!/[<>]/.test(r.user.items[0].title + r.user.items[0].body))
  assert.equal(F.addItem(r.user, '   ', 'x', 1).ok, false)
  let u = r.user; for (let i = 0; i < 50; i++) u = F.addItem(u, 'card ' + i, '', i).user
  assert.equal(u.items.length, F.LIMITS.user); const list = F.listOf(u); assert.equal(list[0].title, 'card 49'); assert.equal(list.length, F.LIMITS.user + F.STARTER.length)
  assert.equal(F.removeItem(u, 's-walk').ok, false); assert.match(F.removeItem(u, 's-walk').error, /built-in/); assert.equal(F.removeItem(u, 'zzz').ok, false); assert.equal(F.removeItem(u, u.items[0].id).ok, true)
})
test('the wall shows five at a time, scrolls by one, never past the ends; short lists are padded', () => {
  const list = F.listOf(F.emptyUser()), n = list.length
  assert.equal(F.windowOf(list, 0).length, F.WALL_SLOTS); assert.equal(F.windowOf(list, 0)[0].id, list[0].id)
  assert.equal(F.scrolled(0, -1, n), 0); assert.equal(F.scrolled(0, 1, n), 1); assert.equal(F.scrolled(F.maxStart(n), 1, n), F.maxStart(n))
  assert.equal(F.clampStart(999, n), F.maxStart(n)); assert.equal(F.clampStart(NaN, n), 0); assert.equal(F.clampStart(-4, n), 0)
  const w = F.windowOf(list.slice(0, 2), 0); assert.equal(w.length, F.WALL_SLOTS); assert.equal(w[2], null)
})
test('wrapText wraps on spaces, caps the lines and ends with dots; long words are cut', () => {
  assert.deepEqual(F.wrapText('one two three', 7, 3), ['one two', 'three']); const t = F.wrapText('aaa bbb ccc ddd eee fff ggg hhh', 7, 2); assert.equal(t.length, 2); assert.ok(t[1].endsWith('...')); assert.ok(t.every(l => l.length <= 7))
  assert.ok(F.wrapText('x'.repeat(100), 10, 2).every(l => l.length <= 10)); assert.deepEqual(F.wrapText('', 5, 2), []); assert.deepEqual(F.wrapText(null, 5, 2), [])
})
test('normalize, export and import: junk dropped, built-in ids never imported, bad files refused', () => {
  assert.equal(F.normalizeUser(null).ok, false); assert.equal(F.normalizeUser({ v: 3 }).ok, false)
  const n = F.normalizeUser({ v: 1, items: [{ id: 's-walk', title: 'fake' }, { id: 'u4', title: 'ok', body: 'b' }, { id: '', title: 'x' }, null, 'x'] }); assert.equal(n.user.items.length, 1); assert.equal(n.user.seq, 5)
  const back = F.importJson(F.exportJson(F.addItem(F.emptyUser(), 'Hi', 'there', 1).user)); assert.equal(back.ok, true); assert.equal(back.user.items[0].title, 'Hi')
  assert.equal(F.importJson('{x').ok, false); assert.equal(F.importJson('y'.repeat(30000)).ok, false); assert.equal(F.importJson(JSON.stringify({ v: 1 })).ok, false)
})
test('the feed service: scroll, select moves the wall, post, remove, forget, and it is saved', () => {
  const st = memoryStore(), f = new OmniFeed({}, { store: st, now: () => 9, win: null }); f.init()
  assert.equal(f.get().window.filter(Boolean).length, F.WALL_SLOTS); assert.equal(f.scroll(1).start, 1); assert.equal(f.scroll(-1).start, 0)
  const last = f.get().list.at(-1).id; assert.equal(f.select(last).ok, true); assert.ok(f.get().window.some(c => c && c.id === last)); assert.equal(f.select('nope').ok, false)
  const p = f.post('Mine', 'text'); assert.equal(p.ok, true); assert.equal(f.get().list[0].id, p.id); assert.equal(f.get().start, 0); assert.ok(st.load().items.length === 1)
  const g = new OmniFeed({}, { store: st, win: null }); g.init(); assert.equal(g.get().list[0].title, 'Mine')
  assert.equal(f.remove(p.id).ok, true); assert.equal(f.remove('s-walk').ok, false); f.post('Again', ''); f.forgetAll(); assert.equal(f.get().list.length, F.STARTER.length); assert.equal(st.load(), null)
})
test('the fountain: its parts exist, sit clear of the routes, and block you below the top but not above', () => {
  const parts = L.buildLayout(); for (const id of ['fountainBasin', 'fountainPillar', 'fountainBowl']) assert.ok(parts.some(p => p.id === id), id)
  assert.deepEqual(L.blockedNodes(parts), []); assert.deepEqual(L.blockedEdges(parts), [])
  const [fx, fz] = L.FOUNTAIN.pos
  const low = L.constrain({ x: fx + 6, y: 1.5, z: fz }, { x: fx + 0.5, y: 1.5, z: fz }); assert.equal(low.hit, 'fountain'); assert.ok(Math.hypot(low.x - fx, low.z - fz) >= L.FOUNTAIN.radius)
  const high = L.constrain({ x: fx + 6, y: 6, z: fz }, { x: fx + 0.5, y: 6, z: fz }); assert.equal(high.hit, null); assert.equal(high.x, fx + 0.5)
  assert.ok(Math.hypot(fx - 14.5, fz + 12) > 5)
})
test('files: the pure model stays pure; no emoji characters; the pad uses textContent only', () => {
  const code = (f) => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8').split('\n').filter(l => !/^\s*(\/\/|\*|\/\*)/.test(l)).join('\n')
  assert.ok(!/\b(document\.|window\.|localStorage|Math\.random|Date\.now|performance|THREE)/.test(code('utils/OmniFeedModel.js')))
  for (const f of ['utils/OmniFeedModel.js', 'systems/OmniFeed.js']) assert.ok(!/[\u{1F000}-\u{1FFFF}\u2600-\u27BF\u2B00-\u2BFF]/u.test(fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8')))
  assert.ok(!/innerHTML/.test(fs.readFileSync(new URL('../ui/OmniPad.js', import.meta.url), 'utf8')))
})
