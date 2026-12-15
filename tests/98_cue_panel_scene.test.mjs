import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import * as Q from '../utils/OmniCueModel.js'
import * as X from '../utils/OmniSceneExtras.js'
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'); const src = (f) => fs.readFileSync(path.join(root, f), 'utf8')
const add = (tr, raw) => { const r = Q.addCue(tr, raw); assert.equal(r.error, '', r.error); return r.track }
const track = () => { let t = Q.setBpm(Q.defaultTrack(), 120, 0.5); t = add(t, { action: 'show', t: 5, targets: ['a', 'b'] }); t = add(t, { action: 'hide', t: 9, targets: ['a'] }); t = add(t, { action: 'command', t: 3, line: 'Omni Core show' }); return t }

test('cues travel in the scene file extras and come back the same', () => {
  const ex = X.buildExtras({ cues: track() }); assert.equal(ex.cues.cues.length, 3); assert.equal(ex.cues.bpm, 120)
  const r = X.readExtras(JSON.parse(JSON.stringify(ex)), { ids: ['a', 'b'] }); assert.deepEqual(r.extras.cues, ex.cues); assert.deepEqual(r.warnings, []); assert.match(X.describeExtras(r.extras), /3 cues/)
  assert.deepEqual(X.buildExtras({ cues: Q.defaultTrack() }), {}, 'an empty track writes nothing'); assert.deepEqual(X.buildExtras({}), {})
})
test('reading the extras follows merge renames and drops cues for nodes that are not in the file', () => {
  const r = X.readExtras({ cues: track() }, { ids: ['a_2', 'b'], remap: { a: 'a_2' } }); const c = r.extras.cues.cues
  assert.deepEqual(c.find(x => x.action === 'hide').targets, ['a_2']); assert.deepEqual(c.find(x => x.action === 'show').targets, ['a_2', 'b'])
  const r2 = X.readExtras({ cues: track() }, { ids: ['b'] }); assert.deepEqual(r2.extras.cues.cues.find(x => x.action === 'show').targets, ['b']); assert.ok(!r2.extras.cues.cues.some(x => x.action === 'hide'), 'the hide cue for a missing node is dropped')
  assert.ok(r2.warnings.some(w => /cue target/.test(w))); assert.deepEqual(X.readExtras({ cues: track() }, { ids: [] }).extras.cues.cues.map(c => c.action), ['command'], 'only the command cue remains with no nodes')
})
test('hostile cue data in a file is cleaned', () => {
  const r = X.readExtras({ cues: { cues: [{ id: 'x', action: 'command', t: 1, line: 'Omni Node delete id(a)' }, { id: 'y', action: 'show', targets: ['a', '__proto__'], t: 1e12 }, 'junk'], bpm: 'x', __proto__: { polluted: 1 } } }, { ids: ['a'] })
  assert.deepEqual(r.extras.cues?.cues?.map(c => c.id) ?? [], ['y']); assert.equal(r.extras.cues.cues[0].t, Q.LIMITS.time); assert.deepEqual(r.extras.cues.cues[0].targets, ['a']); assert.equal(({}).polluted, undefined)
  assert.deepEqual(X.readExtras({ cues: 'nope' }, { ids: ['a'] }).extras, {}); assert.deepEqual(X.readExtras({ cues: 5 }, { ids: ['a'] }).extras, {})
})
test('merging a track adds cues, renames clashing ids, keeps our grid', () => {
  const a = track(); const b = add(Q.defaultTrack(), { id: 'c1', action: 'show', t: 20, targets: ['z'] }); const m = Q.mergeTracks(a, b)
  assert.equal(m.cues.length, 4); assert.equal(new Set(m.cues.map(c => c.id)).size, 4, 'no clashing ids'); assert.equal(m.bpm, 120)
  const m2 = Q.mergeTracks(Q.defaultTrack(), track()); assert.equal(m2.bpm, 120, 'an empty track takes the grid of the one merged in'); assert.equal(m2.cues.length, 3)
  const full = Q.mergeTracks(a, { cues: Array.from({ length: 400 }, (_, i) => ({ id: 'q' + i, action: 'show', t: i, targets: ['n'] })) }); assert.ok(full.cues.length <= Q.LIMITS.cues)
})
test('remapTargets without a live set only renames', () => { const r = Q.remapTargets(track(), { a: 'k' }); assert.equal(r.dropped, 0); assert.deepEqual(r.track.cues.find(c => c.action === 'hide').targets, ['k']) })
test('the scene file reads and writes the cue track, and the runtime can load one', () => {
  const f = src('systems/OmniSceneFile.js'); assert.match(f, /cues: SERVICES\.cues\?\.get\?\.\(\)/); assert.match(f, /SERVICES\.cues\?\.loadTrack\?\.\(ex\.cues, mode\)/)
  const c = src('systems/OmniCues.js'); assert.match(c, /loadTrack \(track, mode = 'replace'\)/); assert.match(c, /Q?M\.mergeTracks/)
})
test('the Cues panel is wired: ribbon button, event, command, movable, plain text only', () => {
  const p = src('ui/OmniCuesPanel.js'); assert.ok(!/innerHTML|outerHTML|insertAdjacentHTML|document\.write/.test(p), 'no markup injection'); assert.match(p, /makePanelMovable\(root, head, 'cues'\)/); assert.match(p, /omni:cues-changed/)
  assert.match(src('ui/OmniRibbon.js'), /b\('cues-panel', '\\u25D4', 'Cues'/); assert.match(src('ui/OmniRibbon.js'), /ev\('omni:cues-panel'/); assert.match(src('systems/OmniCues.js'), /'omni:cues-panel'/)
  assert.ok(src('systems/OmniLangCommands.js').includes("registerOmni('Cue', 'panel'"))
  for (const f of ['ui/OmniCuesPanel.js', 'systems/OmniCues.js', 'utils/OmniCueModel.js']) assert.ok(!/[\u{1F000}-\u{1FFFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}]/u.test(src(f)), f)
})
test('the OrbitTunnel on/off button and commands are wired', () => {
  const o = src('systems/OmniOrbitTunnels.js'); assert.match(o, /setAllVisible \(on\)/); assert.match(o, /anyVisible \(\)/); assert.match(o, /'omni:orbit-tunnels-visible'/)
  assert.match(src('ui/OmniRibbon.js'), /b\('orbit-tunnels-visible'/); const c = src('systems/OmniLangCommands.js'); assert.ok(c.includes("registerOmni('OrbitTunnel', 'show'") && c.includes("registerOmni('OrbitTunnel', 'hide'"))
})
