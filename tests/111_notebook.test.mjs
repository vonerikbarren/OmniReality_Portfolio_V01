import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import * as N from '../utils/OmniNotebookModel.js'
import { memoryStore, localStore, NOTEBOOK_KEY } from '../systems/OmniProfileStore.js'
import OmniNotebook from '../systems/OmniNotebook.js'

test('notes: cleaned, capped, numbered, removable; empty refused', () => {
  let r = N.addNote(N.emptyNotebook(), '  <b>buy   milk</b> ', 100); assert.equal(r.ok, true); assert.ok(!/[<>]/.test(r.notebook.notes[0].text)); assert.equal(r.notebook.notes[0].id, 1)
  assert.equal(N.addNote(r.notebook, '   ', 1).ok, false)
  let nb = r.notebook; for (let i = 0; i < 60; i++) nb = N.addNote(nb, 'n' + i, i).notebook
  assert.equal(nb.notes.length, N.LIMITS.notes); assert.equal(nb.notes[nb.notes.length - 1].text, 'n59')
  assert.equal(N.addNote(nb, 'x'.repeat(900), 1).notebook.notes.at(-1).text.length, N.LIMITS.noteChars)
  const id = nb.notes[0].id; assert.equal(N.removeNote(nb, id).ok, true); assert.equal(N.removeNote(nb, 99999).ok, false)
})
test('contacts: the receptionist is fixed, duplicates and bad kinds refused, cap held', () => {
  let nb = N.emptyNotebook(); assert.equal(N.allContacts(nb)[0].id, 'receptionist')
  let r = N.addContact(nb, 'Ada L.', 'person', 'ada@example.test'); assert.equal(r.ok, true); assert.equal(r.id, 'ada-l'); nb = r.notebook
  assert.equal(N.addContact(nb, 'ada l', 'person').ok, false); assert.equal(N.addContact(nb, 'Receptionist', 'person').ok, false)
  assert.equal(N.addContact(nb, 'Zed', 'robot').ok, false); assert.equal(N.addContact(nb, '   ', 'person').ok, false)
  assert.equal(N.removeContact(nb, 'receptionist').ok, false); assert.equal(N.removeContact(nb, 'ada-l').ok, true); assert.equal(N.removeContact(nb, 'nope').ok, false)
  for (let i = 0; i < 40; i++) nb = N.addContact(nb, 'P' + i, 'place').notebook || nb
  assert.equal(nb.contacts.length, N.LIMITS.contacts)
})
test('log: newest last, capped, a repeat of the last line is not added twice', () => {
  let nb = N.emptyNotebook(); nb = N.addLog(nb, 'walk', 'Arrived at Reception', 1).notebook
  const again = N.addLog(nb, 'walk', 'Arrived at Reception', 2); assert.equal(again.same, true); assert.equal(again.notebook.log.length, 1)
  for (let i = 0; i < 100; i++) nb = N.addLog(nb, 'x', 'line ' + i, i).notebook
  assert.equal(nb.log.length, N.LIMITS.log); assert.equal(nb.log.at(-1).text, 'line 99'); assert.equal(N.addLog(nb, '', 'x', 1).ok, false)
  assert.equal(N.stamp(Date.UTC(2026, 11, 29, 14, 2)), 'Dec 29, 14:02'); assert.equal(N.stamp(0), ''); assert.equal(N.stamp(NaN), '')
})
test('normalize drops junk and never throws; export and import round-trip; bad files refused', () => {
  assert.equal(N.normalize(null).ok, false); assert.equal(N.normalize({ v: 7 }).ok, false); assert.equal(N.normalize([]).ok, false)
  const n = N.normalize({ v: 1, notes: [{ id: 1, text: 'ok', at: 5 }, { id: -3, text: 'bad' }, 'x', null], contacts: [{ id: 'receptionist', name: 'Evil', kind: 'person' }, { id: 'a', name: 'A', kind: 'person' }, { id: 'a', name: 'Dup', kind: 'person' }], log: [{ kind: '', text: 'x' }], evil: 1 })
  assert.equal(n.ok, true); assert.equal(n.notebook.notes.length, 1); assert.equal(n.notebook.contacts.length, 1); assert.equal(n.notebook.log.length, 0); assert.equal(n.notebook.evil, undefined)
  let nb = N.addNote(N.emptyNotebook(), 'hello', 1).notebook; nb = N.addContact(nb, 'Bo', 'system', 'port 1').notebook
  const back = N.importJson(N.exportJson(nb)); assert.equal(back.ok, true); assert.equal(back.notebook.notes[0].text, 'hello'); assert.equal(back.notebook.contacts[0].how, 'port 1')
  assert.equal(N.importJson('{nope').ok, false); assert.equal(N.importJson('').ok, false); assert.equal(N.importJson('x'.repeat(30000)).ok, false); assert.equal(N.importJson(JSON.stringify({ v: 1 })).ok, false)
})
test('the notebook keeps its own key and survives a reload', () => {
  const mem = new Map(), fake = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, v), removeItem: k => mem.delete(k) }
  const st = localStore(fake, NOTEBOOK_KEY); const a = new OmniNotebook({}, { store: st, now: () => 10, win: null }); a.init()
  assert.equal(a.addNote('remember the gates').ok, true); assert.ok(mem.has(NOTEBOOK_KEY)); assert.ok(!mem.has('omni:profile-v1'))
  const b = new OmniNotebook({}, { store: localStore(fake, NOTEBOOK_KEY), now: () => 20, win: null }); b.init(); assert.equal(b.get().notes[0].text, 'remember the gates'); assert.ok(b.get().log.some(l => /note/.test(l.text)))
  b.forgetAll(); assert.equal(mem.has(NOTEBOOK_KEY), false); assert.equal(b.get().notes.length, 0)
})
test('call: the receptionist answers anywhere; other contacts show their line; unknown ones fail', () => {
  let opened = 0; const R = { open: () => { opened++ }, get: () => ({ view: { say: 'Hello there' } }) }
  const nb = new OmniNotebook({}, { store: memoryStore(), now: () => 1, win: null, reception: () => R }); nb.init()
  assert.deepEqual([nb.call('receptionist').ok, opened], [true, 1]); assert.equal(nb.call('receptionist').say, 'Hello there')
  nb.addContact('Ada', 'person', 'ring twice'); assert.match(nb.call('ada').say, /ring twice/); assert.equal(nb.call('ghost').ok, false)
  const lone = new OmniNotebook({}, { store: memoryStore(), win: null, reception: () => null }); lone.init(); assert.equal(lone.call('receptionist').ok, false)
})
test('files: the model stays pure; the pad builds with textContent only', () => {
  const code = (f) => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8').split('\n').filter(l => !/^\s*(\/\/|\*|\/\*)/.test(l)).join('\n')
  assert.ok(!/\b(document\.|window\.|localStorage|Math\.random|Date\.now|performance|THREE)/.test(code('utils/OmniNotebookModel.js')))
  assert.ok(!/innerHTML/.test(fs.readFileSync(new URL('../ui/OmniPad.js', import.meta.url), 'utf8')))
  for (const f of ['utils/OmniNotebookModel.js', 'systems/OmniNotebook.js']) assert.ok(!/[\u{1F000}-\u{1FFFF}\u2600-\u27BF\u2B00-\u2BFF]/u.test(fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8')))
})
