import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import * as M from '../utils/OmniToothModel.js'
import { TARGETS } from '../utils/OmniLobbyModel.js'
import OmniTooth from '../systems/OmniTooth.js'

const em = M.lobbyEmitters(TARGETS)
const ids = (l) => l.map(x => x.id + ':' + x.state).join(',')

test('lobby emitters are valid, cover the six axiom names, and the first thing at spawn is green', () => {
  assert.equal(em.length, TARGETS.length); for (const e of em) assert.deepEqual(M.checkEmitter(e), [])
  assert.equal(M.TYPES.length, 6)
  assert.equal(ids(M.scan(em, [0, 2.5, -20], 0)), 'receptionist:green')
})
test('badge level decides green or amber; connected and refused override', () => {
  const at = [0, 2.5, -33]
  assert.match(ids(M.scan(em, at, 0)), /gate1:amber/); assert.match(ids(M.scan(em, at, 1)), /gate1:green/)
  assert.match(ids(M.scan(em, [0, 2.5, -45], 1)), /elevator1:amber/); assert.match(ids(M.scan(em, [0, 2.5, -45], 2)), /elevator1:green/)
  assert.match(ids(M.scan(em, at, 1, new Set(['gate1']))), /gate1:blue/); assert.match(ids(M.scan(em, at, 0, null, new Set(['gate1']))), /gate1:red/)
  assert.equal(M.scan(em, [19, 2.5, -20], 0).find(x => x.id === 'feed').state, 'green')
})
test('every state has a colour, a distinct shape, and a sound or buzz (never colour alone)', () => {
  const shapes = new Set()
  for (const st of M.STATES) { const l = M.lookOf(st); assert.match(l.color, /^#[0-9a-f]{6}$/); shapes.add(l.shape); assert.ok(M.SHAPES.includes(l.shape)) }
  assert.equal(shapes.size, M.STATES.length)
  for (const st of ['green', 'amber', 'blue', 'red']) { const l = M.lookOf(st); assert.ok(l.tones.length && l.buzz.length, st) }
  assert.equal(M.lookOf('nonsense').shape, 'dot')
})
test('scan survives garbage and headline prefers connected, then green, then amber, honouring a lock', () => {
  assert.deepEqual(M.scan(null, [0, 0, 0], 0), []); assert.deepEqual(M.scan([{ id: 1 }, null], [0, 0, 0], 0), []); assert.deepEqual(M.scan(em, [NaN, 0, 0], 0), [])
  const l = [{ id: 'a', label: 'A', type: 'space', state: 'amber', dist: 1 }, { id: 'b', label: 'B', type: 'space', state: 'green', dist: 5 }, { id: 'c', label: 'C', type: 'space', state: 'blue', dist: 9 }]
  assert.equal(M.headline(l).id, 'c'); assert.equal(M.headline(l.slice(0, 2)).id, 'b'); assert.equal(M.headline(l, 'a').id, 'a'); assert.equal(M.headline([]).state, 'far')
  assert.match(M.whyNot(em.find(e => e.id === 'gate1'), 0), /ask Reception/); assert.match(M.whyNot(em.find(e => e.id === 'elevator1'), 1), /Member/)
})

const rig = (pos = [0, 2.5, -20], active = true) => {
  const cam = { position: { x: pos[0], y: pos[1], z: pos[2] } }, events = [], buzz = [], tones = []
  const ac = { state: 'running', currentTime: 0, destination: {}, createOscillator: () => ({ frequency: {}, connect () {}, start () { tones.push(1) }, stop () {} }), createGain: () => ({ gain: { setValueAtTime () {}, exponentialRampToValueAtTime () {} }, connect () {} }) }
  const win = { dispatchEvent (e) { events.push(e.type); return true } }
  const T = new OmniTooth({ camera: cam }, { emitters: em, win, active: () => active, audio: () => ac, vibrate: (p) => buzz.push(p) })
  return { T, cam, events, buzz, tones }
}
test('system: scan once a second, announce and cue only on a change', () => {
  const { T, events, buzz, tones } = rig()
  T.update(0.1); assert.equal(T.get().head.state, 'green'); assert.equal(events.filter(e => e === 'omni:tooth-changed').length, 1); assert.equal(buzz.length, 1); assert.ok(tones.length >= 2)
  T.update(1.1); T.update(1.1); assert.equal(events.filter(e => e === 'omni:tooth-changed').length, 1); assert.equal(buzz.length, 1)
})
test('system: connect goes blue, amber is refused, walking away drops it, level change re-evaluates', () => {
  const { T, cam, events } = rig()
  T.update(1.1); assert.equal(T.connect('receptionist').state, 'blue'); assert.equal(T.get().head.state, 'blue'); assert.equal(T.connect('receptionist').already, true)
  cam.position.z = -33; T.scan(); const g = T.connect('gate1'); assert.equal(g.ok, false); assert.equal(g.reason, 'badge'); assert.equal(T.get().list.find(x => x.id === 'gate1').state, 'red'); assert.ok(events.includes('omni:tooth-refused'))
  T.setLevel(1); assert.equal(T.get().list.find(x => x.id === 'gate1').state, 'green'); assert.equal(T.connect('gate1').ok, true)
  cam.position.z = -2; cam.position.x = 18; T.scan(); assert.equal(T.get().connected.includes('gate1'), false)
  assert.equal(T.connect('moon').ok, false); assert.equal(T.connect('elevator1').reason, 'range')
})
test('system: inactive outside the lobby, sound can be muted', () => {
  const a = rig([0, 2.5, -20], false); a.T.update(1.1); assert.equal(a.T.get().head.state, 'far'); assert.equal(a.T.get().list.length, 0)
  const b = rig(); b.T.muted = true; b.T.update(1.1); assert.equal(b.tones.length, 0); assert.equal(b.buzz.length, 1)
})
test('source: new files have no emoji characters or markup strings; pure model has no browser words', () => {
  const r = (f) => fs.readFileSync(new URL(f, import.meta.url), 'utf8')
  for (const f of ['../utils/OmniToothModel.js', '../systems/OmniTooth.js', '../ui/OmniPad.js']) { assert.ok(!/[\u{1F000}-\u{1FFFF}\u2600-\u27BF\u2B00-\u2BFF]/u.test(r(f)), f); assert.ok(!/innerHTML/.test(r(f)), f) }
  assert.ok(!/document\.|window\.|localStorage|Math\.random|Date\.now|performance|THREE/.test(r('../utils/OmniToothModel.js').replace(/\/\*[\s\S]*?\*\//g, '')))
})
