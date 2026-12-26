// V325: the ecosystem tree and its URL address (pure model), the lobby layout (pure model), and the wiring into the app.
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { ROOT } from './helpers.mjs'
import * as C from '../utils/OmniContextModel.js'
import * as L from '../utils/OmniLobbyModel.js'
import * as A from '../utils/OmniAddress.js'

const src = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8')
const reg = C.defaultRegistry()

test('the default tree is valid and has the chain verse > home > omnicity > omnistarcorp > lobby and omnimus', () => {
  assert.ok(reg.ok, reg.errors.join(';'))
  assert.equal(reg.root, 'verse')
  assert.deepEqual(C.pathOf(reg, 'lobby'), ['verse', 'home', 'omnicity', 'omnistarcorp', 'lobby'])
  assert.deepEqual(C.pathOf(reg, 'omnimus'), ['verse', 'home', 'omnicity', 'omnistarcorp', 'omnimus'])
  assert.equal(C.pathOf(reg, 'nope'), null)
  assert.deepEqual(C.breadcrumb(reg, 'lobby'), ['OmniVerse', 'Home planet', 'OmniCity', 'OmniStarCorp', 'Lobby'])
})

test('makeRegistry refuses duplicates, loops, orphans, two roots, bad ids, bad kinds, upside-down kinds and too many', () => {
  const base = { name: 'X', kind: 'room', built: true }
  assert.ok(!C.makeRegistry([{ ...base, id: 'a', kind: 'verse', parent: null }, { ...base, id: 'a', parent: 'a' }]).ok)
  assert.ok(!C.makeRegistry([{ ...base, id: 'a', kind: 'verse', parent: null }, { ...base, id: 'b', parent: 'zzz' }]).ok)
  assert.ok(!C.makeRegistry([{ ...base, id: 'a', kind: 'verse', parent: null }, { ...base, id: 'b', kind: 'verse', parent: null }]).ok)
  assert.ok(!C.makeRegistry([{ ...base, id: 'A B', kind: 'verse', parent: null }]).ok)
  assert.ok(!C.makeRegistry([{ ...base, id: 'a', kind: 'moon', parent: null }]).ok)
  assert.ok(!C.makeRegistry([{ ...base, id: 'a', kind: 'room', parent: null }, { ...base, id: 'b', kind: 'verse', parent: 'a' }]).ok)   // a verse cannot sit in a room
  assert.ok(!C.makeRegistry([{ ...base, id: 'a', kind: 'verse', parent: 'b' }, { ...base, id: 'b', kind: 'room', parent: 'a' }]).ok)    // loop, no root
  assert.ok(!C.makeRegistry('nope').ok)
  assert.ok(!C.makeRegistry(Array.from({ length: 300 }, (_, i) => ({ ...base, id: 'n' + i, kind: 'verse', parent: null }))).ok)
  assert.ok(!C.makeRegistry([{ ...base, id: 'a', kind: 'verse', parent: null, name: '<>' }]).ok)                                          // a name that is only markup is empty
})

test('names are cleaned: no markup characters, capped length', () => {
  const r = C.makeRegistry([{ id: 'a', kind: 'verse', parent: null, built: true, name: '<b>Hi</b>' + 'x'.repeat(100) }])
  assert.ok(r.ok); assert.ok(!/[<>]/.test(r.byId.a.name)); assert.ok(r.byId.a.name.length <= C.MAX_NAME)
})

test('hash: format and parse round-trip; hostile input is refused whole', () => {
  const p = C.pathOf(reg, 'lobby'), h = C.formatHash(p)
  assert.equal(h, '#/verse/home/omnicity/omnistarcorp/lobby')
  assert.deepEqual(C.parseHash(h).path, p)
  for (const bad of ['', '#', '#/', '#/Verse', '#/verse/../x', '#/verse//home/%00', '#/verse/<script>', '#/' + 'a/'.repeat(20), '#/' + 'a'.repeat(500), 'verse/home', null, undefined, 42, {}, '#/verse/ho me', '#/1abc', '#/verse\\home']) {
    const r = C.parseHash(bad); assert.equal(r.ok, false, String(bad).slice(0, 30)); assert.deepEqual(r.path, [])
  }
  assert.equal(C.parseHash('#/verse//home').ok, true)   // empty segments are dropped, the rest is a plain chain
})

test('resolve: a real chain lands on the deepest built place; a broken chain is invalid', () => {
  assert.deepEqual(C.resolve(reg, ['verse', 'home', 'omnicity', 'omnistarcorp', 'lobby']), { id: 'lobby', exact: true, reason: '' })
  const up = C.resolve(reg, ['verse', 'home']); assert.equal(up.id, null)   // nothing built at or above
  assert.equal(C.resolve(reg, ['home']).id, null)
  assert.equal(C.resolve(reg, ['verse', 'omnistarcorp']).id, null)           // skips levels
  assert.equal(C.resolve(reg, ['verse', 'home', 'omnicity', 'omnistarcorp', 'lobby', 'desk']).id, null)
  const r2 = C.makeRegistry([...C.DEFAULT_CONTEXTS.map(c => c.id === 'omnistarcorp' ? { ...c, built: true } : c)])
  assert.deepEqual(C.resolve(r2, ['verse', 'home', 'omnicity', 'omnistarcorp']), { id: 'omnistarcorp', exact: true, reason: '' })
  assert.equal(C.resolve(null, ['verse']).id, null); assert.equal(C.resolve(reg, 'x').id, null)
})

test('landingFor: an address wins, anything else lands in the lobby, and it never throws', () => {
  assert.equal(C.landingFor(reg, '#/verse/home/omnicity/omnistarcorp/omnimus').id, 'omnimus')
  assert.equal(C.landingFor(reg, '').id, 'lobby')
  assert.equal(C.landingFor(reg, '#/garbage').from, 'default')
  assert.equal(C.landingFor(reg, '#/verse/home/omnicity/omnistarcorp/lobby/x').id, 'lobby')   // not a route: default
  assert.equal(C.landingFor(null, '#/x').id, null)
  assert.equal(C.landingFor(reg, undefined, 'omnimus').id, 'omnimus')
})

test('addressOf gives real OmniAddress text', () => {
  for (const c of C.describe(reg)) { const t = A.parse(c.address); assert.ok(t.ok, c.address) }
  assert.equal(C.addressOf(reg, 'verse'), '0mni:C0')
  assert.equal(C.addressOf(reg, 'lobby'), '0mni:C0/B1/B1/B1/S1')
  assert.equal(C.addressOf(reg, 'omnimus'), '0mni:C0/B1/B1/B1/S2')
  assert.equal(C.addressOf(reg, 'x'), null)
})

test('describe lists every place with depth, built flag and hash', () => {
  const d = C.describe(reg); assert.equal(d.length, 6)
  assert.deepEqual(d.map(x => x.depth), [0, 1, 2, 3, 4, 4])
  assert.equal(d.filter(x => x.built).length, 2)
  assert.deepEqual(C.describe(null), [])
})

// ---- lobby layout ----
const parts = L.buildLayout()

test('lobby layout: unique ids, known shapes and materials, finite numbers, inside the room', () => {
  assert.deepEqual(L.checkLayout(parts), [])
  assert.ok(parts.length > 40 && parts.length < 120)
})

test('lobby layout is deterministic and has the pieces the design names', () => {
  assert.deepEqual(L.buildLayout(), parts)
  for (const id of ['floor', 'backWall', 'sign', 'desk', 'deskTop', 'receptionist', 'elevatorDoor0', 'elevatorDoor1', 'elevatorDoor2']) assert.ok(parts.find(p => p.id === id), id)
  assert.equal(parts.filter(p => p.id.startsWith('column') && !p.id.startsWith('columnFoot') && !p.id.startsWith('columnTop')).length, 8)
})

test('the fall corridor is clear above eye height and the spawn is not inside anything', () => {
  assert.deepEqual(L.blockingFall(parts), [])
  assert.deepEqual(L.insideAtSpawn(parts), [])
  assert.deepEqual(L.SPAWN.pos, [0, 2.5, -20])
  assert.equal(L.SPAWN.look[2] < L.SPAWN.pos[2], true)   // looks toward -Z, where the desk is
})

test('the reception desk is ahead of the spawn and the elevators are beyond the desk', () => {
  const desk = parts.find(p => p.id === 'desk'), door = parts.find(p => p.id === 'elevatorDoor1')
  assert.ok(desk.pos[2] < L.SPAWN.pos[2] && door.pos[2] < desk.pos[2])
})

test('materials are pale or glowing: no dark wall, and the merge groups cover every part', () => {
  const g = L.groupByMaterial(parts); assert.equal(Object.values(g).reduce((n, a) => n + a.length, 0), parts.length)
  assert.ok(Object.keys(g).length <= 12)   // at most a dozen draw calls
  for (const k of ['floor', 'wall', 'column', 'desk', 'bench']) { const c = L.MATERIALS[k].color, lum = (((c >> 16) & 255) * 0.2126 + ((c >> 8) & 255) * 0.7152 + (c & 255) * 0.0722) / 255; assert.ok(lum > 0.7, k) }
})

test('blockingFall and insideAtSpawn actually catch a bad part', () => {
  const bad = [...parts, { id: 'oops', shape: 'box', pos: [0, 10, -20], size: [2, 1, 2], mat: 'wall' }, { id: 'inside', shape: 'box', pos: [0, 2.5, -20], size: [1, 1, 1], mat: 'wall' }]
  assert.deepEqual(L.blockingFall(bad), ['oops'])
  assert.deepEqual(L.insideAtSpawn(bad), ['inside'])
  assert.ok(L.checkLayout([{ ...parts[0], mat: 'nope' }]).length)
})

// ---- source checks ----
test('model purity and no emoji-range characters in the new files', () => {
  for (const f of ['utils/OmniContextModel.js', 'utils/OmniLobbyModel.js']) {
    const s = src(f), code = s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '')
    assert.doesNotMatch(code, /document\.|window\.|localStorage|Math\.random|Date\.now|performance|THREE/, f)
  }
  for (const f of ['utils/OmniContextModel.js', 'utils/OmniLobbyModel.js', 'modules/OmniLobby.js', 'systems/OmniContext.js']) assert.doesNotMatch(src(f), /[\u{1F000}-\u{1FFFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}]/u, f)
})

test('wiring: context service made before the modules, lobby module, fall lands in the lobby, no tour in the lobby, commands, flags', () => {
  const m = src('main.js')
  assert.match(m, /const omniContext = new OmniContext\(\); SERVICES\.context = omniContext/)
  assert.ok(m.indexOf('const omniContext = new OmniContext()') < m.indexOf('const orbitMod = base.addModule'))
  assert.match(m, /new OmniLobby\(base\.context, \{ visible: lobbyLanding \}\)/)
  assert.match(m, /omniContext\.get\(\)\.id === 'lobby'\) return false/)
  assert.match(m, /omniContext\.start\(\)/)
  const c = src('systems/OmniContext.js')
  assert.match(c, /lobby=off/); assert.match(c, /omni:lobby/); assert.match(c, /omni:context-changed/)
  assert.match(c, /self !== win\.top/)                                      // embedded copies keep the old landing
  const cmd = src('systems/OmniLangCommands.js')
  for (const a of ['where', 'go', 'list']) assert.match(cmd, new RegExp("registerOmni\\('Context', '" + a + "'"))
  const lob = src('modules/OmniLobby.js'); assert.match(lob, /mergeGeometries/); assert.match(lob, /raycast = \(\) => \{\}/)
})
