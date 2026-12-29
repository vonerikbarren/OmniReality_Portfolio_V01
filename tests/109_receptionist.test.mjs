import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import * as P from '../utils/OmniProfileModel.js'
import * as D from '../utils/OmniDialogueModel.js'
import * as F from '../utils/OmniFaceModel.js'
import { memoryStore, localStore, KEY } from '../systems/OmniProfileStore.js'
import OmniReceptionist from '../systems/OmniReceptionist.js'

test('names are cleaned: no markup characters, single spaces, capped', () => {
  assert.equal(P.sanitizeName("  Von'Erik   B-T "), "Von'Erik B-T")
  assert.ok(!/[<>&"/\\]/.test(P.sanitizeName('<img src=x onerror=alert(1)>')))
  assert.equal(P.sanitizeName('x'.repeat(80)).length, P.NAME_MAX); assert.equal(P.sanitizeName(42), ''); assert.equal(P.sanitizeName(null), '')
})
test('profile rules: issue, visit, normalize drops junk, import is capped at Guest', () => {
  let p = P.touchVisit(P.emptyProfile(), 1000); assert.equal(p.visits, 1); assert.equal(p.first, 1000); assert.equal(P.levelOf(p), 0)
  p = P.issueGuest(p, 'Ada', 2000); assert.equal(P.levelOf(p), 1); assert.equal(P.nameOf(p), 'Ada'); assert.equal(p.visits, 1)
  assert.equal(P.normalize(null).ok, false); assert.equal(P.normalize({ v: 99 }).ok, false)
  const n = P.normalize({ v: 1, badge: { level: 9, name: 'x' }, visits: -4, evil: 'x' }); assert.equal(n.profile.badge, null); assert.equal(n.profile.visits, 0); assert.equal(n.profile.evil, undefined)
  const up = P.importJson(JSON.stringify({ omni: 'profile', v: 1, badge: { level: 2, name: 'Boss', issued: 5 }, visits: 3, first: 1, last: 2 })); assert.equal(up.ok, true); assert.equal(up.profile.badge.level, 1)
  assert.equal(P.importJson('{bad').ok, false); assert.equal(P.importJson('x'.repeat(9000)).ok, false); assert.equal(P.importJson(JSON.stringify({ v: 1 })).ok, false)
  assert.equal(P.importJson(P.exportJson(p)).profile.badge.name, 'Ada')
})
test('dialogue tree is complete; a new visitor can get a badge; garbage choices do nothing', () => {
  assert.deepEqual(D.checkTree(), [])
  let s = D.start(P.emptyProfile()); assert.equal(s.node, 'hello'); assert.match(D.view(s).say, /receptionist/)
  assert.equal(D.start(P.touchVisit(P.touchVisit(P.emptyProfile(), 1), 2)).node, 'again')
  let r = D.step(s, 0); assert.equal(r.state.node, 'terms'); assert.equal(r.view.askName, true)
  const bad = D.step(r.state, 9); assert.equal(bad.state, r.state); assert.deepEqual(bad.actions, [])
  r = D.step(r.state, 0, { name: '<b>Ada</b>' }); assert.deepEqual(r.actions, ['issue']); assert.equal(r.state.node, 'issued'); assert.ok(!/[<>]/.test(r.view.say)); assert.match(r.view.say, /Ada/)
  r = D.step(r.state, 0); assert.deepEqual(r.actions, ['walk:gates']); assert.equal(r.view.closed, true)
  assert.equal(D.start(P.issueGuest(P.emptyProfile(), 'Ada', 1)).node, 'back')
  assert.equal(D.view(null).closed, true)
})
test('face: blink and mouth only change the key when the picture changes', () => {
  assert.equal(F.frame('idle', 1).key, F.frame('idle', 1.5).key); assert.notEqual(F.frame('idle', 0.05).key, F.frame('idle', 1).key)
  const keys = new Set(); for (let t = 0.3; t < 2; t += 0.05) keys.add(F.frame('speaking', t).key); assert.ok(keys.size >= 4)
  assert.equal(F.frame('???', NaN).mode, 'idle')
  for (const u of ['assets/face.mp4', 'https://x.example/a.mp4', 'blob:abc']) assert.equal(F.okVideoUrl(u), true, u)
  for (const u of ['javascript:alert(1)', 'data:video/mp4;base64,AA', 'http://x/a.mp4', '', 'assets/a b.mp4', 5]) assert.equal(F.okVideoUrl(u), false, String(u))
})
test('store: memory and local; a blocked or corrupt browser store falls back and never throws', () => {
  const m = memoryStore(); m.save({ a: 1 }); assert.deepEqual(m.load(), { a: 1 }); m.clear(); assert.equal(m.load(), null)
  const bag = {}; const st = { getItem: (k) => bag[k] ?? null, setItem: (k, v) => { bag[k] = v }, removeItem: (k) => { delete bag[k] } }
  const l = localStore(st); l.save({ v: 1 }); assert.equal(JSON.parse(bag[KEY]).v, 1); assert.deepEqual(l.load(), { v: 1 }); l.clear(); assert.equal(l.load(), null)
  bag[KEY] = '{corrupt'; assert.equal(l.load(), null)
  const blocked = localStore({ getItem () { throw new Error('no') }, setItem () { throw new Error('no') }, removeItem () { throw new Error('no') } }); assert.equal(blocked.save({ v: 1 }), false); assert.deepEqual(blocked.load(), { v: 1 })
})

const rig = (stored = null) => {
  const events = [], levels = [], walks = [], speaking = []
  const win = { dispatchEvent (e) { events.push(e.type); return true }, addEventListener (n, f) { (this.h ||= {})[n] = f }, removeEventListener () {} }
  const store = memoryStore(stored)
  const R = new OmniReceptionist({}, { win, store, now: () => 5000, tooth: () => ({ setLevel: (n) => levels.push(n) }), lobby: () => ({ go: (id) => walks.push(id) }), face: () => ({ setSpeaking: (b) => speaking.push(b) }) })
  R.init(); return { R, win, events, levels, walks, speaking, store }
}
test('receptionist: the whole first visit', () => {
  const { R, win, events, levels, walks, store } = rig()
  assert.equal(R.level, 0); assert.equal(levels.at(-1), 0); assert.equal(R.get().visits, 1)
  assert.equal(R.choose(0).ok, false)                       // not talking yet
  win.h['omni:walk-done']({ detail: { ok: true, id: 'receptionist' } }); assert.equal(R.get().open, true); assert.equal(R.get().view.id, 'hello')
  assert.equal(R.choose(0).ok, true); assert.equal(R.get().view.askName, true)
  assert.equal(R.choose(0, 'Ada').ok, true); assert.equal(R.level, 1); assert.equal(R.name, 'Ada'); assert.equal(levels.at(-1), 1); assert.ok(events.includes('omni:badge-changed'))
  assert.equal(P.levelOf(P.normalize(store.load()).profile), 1)   // saved
  assert.equal(R.choose(0).ok, true); assert.deepEqual(walks, ['gate1']); assert.equal(R.get().open, false)
})
test('receptionist: a returning visitor is welcomed back; replace, forget, export and import work', () => {
  const first = rig(); first.win.h['omni:tooth-connected']({ detail: { id: 'receptionist' } }); first.R.choose(0); first.R.choose(0, 'Ada')
  const saved = first.store.load()
  const { R, levels } = rig(saved); assert.equal(R.level, 1); assert.equal(levels.at(-1), 1); assert.equal(R.get().visits, 2)
  assert.equal(R.open().id, 'back'); assert.match(R.get().view.say, /Welcome back, Ada/)
  R.choose(2); assert.equal(R.level, 0); assert.equal(R.get().view.id, 'terms')     // replace my badge
  const txt = first.R.exportText(); const other = rig(); assert.equal(other.R.importText(txt).level, 1); assert.equal(other.R.level, 1)
  assert.equal(other.R.importText('nonsense').ok, false)
  other.R.forgetAll(); assert.equal(other.R.level, 0); assert.equal(other.store.load(), null)
  assert.equal(R.close(), undefined)
})
test('source: new files have no emoji characters, the pad has no markup strings', () => {
  const r = (f) => fs.readFileSync(new URL(f, import.meta.url), 'utf8')
  for (const f of ['../utils/OmniProfileModel.js', '../utils/OmniDialogueModel.js', '../utils/OmniFaceModel.js', '../systems/OmniReceptionist.js', '../systems/OmniProfileStore.js', '../ui/OmniPad.js']) { assert.ok(!/[\u{1F000}-\u{1FFFF}\u2600-\u27BF\u2B00-\u2BFF]/u.test(r(f)), f); assert.ok(!/innerHTML/.test(r(f)), f) }
  for (const f of ['../utils/OmniProfileModel.js', '../utils/OmniDialogueModel.js', '../utils/OmniFaceModel.js']) assert.ok(!/document\.|window\.|localStorage|Math\.random|Date\.now|performance|THREE/.test(r(f).replace(/\/\*[\s\S]*?\*\//g, '')), f)
})
