import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import * as P from '../utils/OmniPodsModel.js'
import * as D from '../utils/OmniDomeModel.js'
import * as MG from '../utils/OmniManagerModel.js'
import * as A from '../utils/OmniAtriumModel.js'
import OmniDome from '../systems/OmniDome.js'
import OmniCeo from '../systems/OmniCeo.js'
import { memoryStore } from '../systems/OmniProfileStore.js'

test('pods: 24 per floor, spread out, off the spine, inside the wall, repeatable, your pod on floor 3', () => {
  for (let f = 1; f <= 5; f++) {
    const p = P.placePods(f); assert.equal(p.length, 24)
    for (const a of p) { const r = Math.hypot(a.x, a.z); assert.ok(r >= P.POD.rIn - 0.01 || a.mine); assert.ok(r <= P.POD.rOut + 0.01); assert.ok(a.y > A.floorY(f)) }
    for (let i = 0; i < p.length; i++) for (let j = i + 1; j < p.length; j++) assert.ok(Math.hypot(p[i].x - p[j].x, p[i].y - p[j].y, p[i].z - p[j].z) >= P.POD.minGap - 0.01)
    assert.equal(p.filter(a => a.mine).length, f === 3 ? 1 : 0); assert.deepEqual(p, P.placePods(f))
  }
  assert.deepEqual(P.placePods(0), []); const m = P.placePods(3).find(a => a.mine); assert.equal(m.y, A.USER_POD.y)
  assert.ok(P.placePods(3).every(a => a.mine || Math.hypot(a.x - A.MANAGER_POS[0], a.z - A.MANAGER_POS[2]) > 6), 'nobody sits on the manager')
})
test('curved monitors: four now, eight the same way, never overlapping, back open', () => {
  for (const n of [4, 8]) { const a = P.monitorArcs(n); assert.equal(a.length, n); for (let i = 1; i < n; i++) assert.ok(a[i].center - a[i].length / 2 > a[i - 1].center + a[i - 1].length / 2); assert.ok(a[n - 1].center + a[n - 1].length / 2 < Math.PI - 0.2) }
  assert.equal(P.monitorArcs(5).length, 4)
})
test('the targets: your desk and the manager are in the tower, and the pad order', () => {
  assert.ok(A.targetById('mydesk') && A.targetById('manager')); assert.equal(Math.hypot(A.targetById('mydesk').stand[0], A.targetById('mydesk').stand[2]) < A.ATRIUM.radius, true)
})
test('dome: default four panels, address round trip, spin wraps, rows build outward one at a time, layers in front first', () => {
  let d = D.defaultDome(); assert.equal(D.list(d).length, 4); assert.equal(D.addrOf(1, 2, 0), 'r+1.c2.l0'); assert.deepEqual(D.parseAddr('r-2.c3.l1'), { r: -2, c: 3, l: 1 }); assert.equal(D.parseAddr('x'), null)
  assert.equal(D.spin(d, -1).dome.yaw, 3); assert.equal(D.spin(d, 5).dome.yaw, 1); assert.equal(D.spin(d, 1.5).ok, false)
  assert.equal(D.addRow(d, 2).ok, false); let r = D.addRow(d, 1); assert.ok(r.ok); d = r.dome; assert.equal(D.addRow(d, 2).ok, true); assert.equal(D.addRow(d, 4).ok, false); assert.equal(D.addRow(d, 0).ok, false)
  assert.equal(D.setPanel(d, 'r+1.c0.l0', { space: 'feed' }).ok, true); assert.equal(D.setPanel(d, 'r+1.c0.l1', { space: 'feed' }).ok, false, 'front first'); assert.equal(D.setPanel(d, 'r+2.c0.l0', { space: 'feed' }).ok, false, 'row not built')
  d = D.setPanel(d, 'r+1.c0.l0', { space: 'Feed', view: 'side' }).dome; assert.equal(D.setPanel(d, 'r+1.c0.l1', { space: 'notes' }).ok, true); assert.equal(D.setPanel(d, 'r0.c0.l0', { space: 'x', view: 'bogus' }).ok, false)
  assert.equal(D.removeRow(d, 1).ok, true); assert.equal(D.removeRow(D.addRow(d, 2).dome, 1).ok, false, 'outer first'); assert.equal(D.removeRow(d, 0).ok, false)
  assert.equal(D.setRowMode(d, 1, 'one').dome.rows[1].mode, 'one'); assert.equal(D.setRowMode(d, 1, 'x').ok, false)
})
test('dome: 4 to 8 columns is a number change; shrinking refuses while panels would be lost; carry flag; geometry', () => {
  let d = D.defaultDome(); d = D.setCols(d, 8).dome; assert.equal(d.cols, 8); d = D.setPanel(d, 'r0.c6.l0', { space: 'feed' }).dome; assert.equal(D.setCols(d, 4).ok, false); assert.equal(D.setCols(d, 6).ok, false)
  assert.equal(D.setCarry(d, true).carry, true); const g = D.geometryOf(d, 'r+1.c1.l2'); assert.ok(g && g.y > 0 && g.radius > D.geometryOf(d, 'r0.c1.l0').radius); assert.equal(D.geometryOf(d, 'junk'), null)
})
test('dome: junk saved files become a good dome', () => {
  assert.deepEqual(D.normalize(null), D.defaultDome()); assert.deepEqual(D.normalize({ v: 2 }), D.defaultDome())
  const n = D.normalize({ v: 1, cols: 7, yaw: 99, carry: 'yes', rows: { 0: { mode: 'many' }, 9: { mode: 'many' }, 1: { mode: 'weird' } }, panels: { 'r0.c0.l0': { space: '<b>x</b>', view: 'nope', title: 'A'.repeat(99) }, 'r9.c0.l0': { space: 'a' }, 'r0.c9.l0': { space: 'a' } } })
  assert.equal(n.cols, 4); assert.equal(n.carry, false); assert.deepEqual(Object.keys(n.rows), ['0']); assert.deepEqual(Object.keys(n.panels), ['r0.c0.l0']); assert.ok(n.panels['r0.c0.l0'].title.length <= 24 && n.panels['r0.c0.l0'].view === 'front' && !/[<>]/.test(n.panels['r0.c0.l0'].space))
})
test('the dome system saves, reloads, sits and resets', () => {
  const st = memoryStore(), ev = []; const win = { addEventListener () {}, removeEventListener () {}, dispatchEvent (e) { ev.push(e.type + ':' + JSON.stringify(e.detail).slice(0, 30)); return true } }
  const s = new OmniDome({}, { store: st, win }); s.init(); assert.equal(s.spin(1).ok, true); assert.equal(st.load().yaw, 1); s.growRow(1); assert.equal(Object.keys(s.get().rows).length, 2); assert.equal(s.growRow(-1).ok, true); assert.equal(s.shrinkRow(1).ok, true)
  s.sit(true); s.sit(true); assert.equal(ev.filter(e => e.startsWith('omni:dome-sit')).length, 1); s.setCarryOn(true); assert.equal(st.load().carry, true)
  const s2 = new OmniDome({}, { store: st, win }); s2.init(); assert.equal(s2.get().yaw, 1); assert.equal(s2.get().carry, true); s2.reset(); assert.equal(st.load(), null); assert.equal(s2.get().yaw, 0)
})
test('the floor manager: a clean tree, choices lead somewhere, actions are known; the shared talker runs it', () => {
  assert.deepEqual(MG.checkTree(), [])
  const m = new OmniCeo({}, { model: MG, place: 'workstation', event: 'omni:manager-action', win: { addEventListener () {}, removeEventListener () {}, dispatchEvent (e) { evs.push(e) } } }), evs = []
  m.open(); assert.equal(m.view.speaker, 'manager'); assert.ok(/floor manager/.test(m.view.say)); assert.equal(m.choose(9).ok, false); assert.equal(m.choose(1).ok, true); assert.ok(/curved/.test(m.view.say))
  m.choose(2); assert.ok(m.isOpen && /floor manager/.test(m.view.say)); const r = m.choose(0); assert.equal(r.ok, true); assert.equal(m.isOpen, false); assert.ok(evs.length > 0)
})
test('files obey the house rules', () => {
  for (const f of ['../utils/OmniPodsModel.js', '../utils/OmniDomeModel.js', '../utils/OmniManagerModel.js']) { const code = fs.readFileSync(new URL(f, import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, ''); for (const w of ['document.', 'window.', 'localStorage', 'Math.random', 'Date.now', 'performance', 'THREE']) assert.ok(!code.includes(w), f + ' ' + w) }
  for (const f of ['../utils/OmniPodsModel.js', '../utils/OmniDomeModel.js', '../utils/OmniManagerModel.js', '../modules/OmniPods.js', '../modules/OmniDomeView.js', '../systems/OmniDome.js', '../ui/OmniPad.js']) { const s = fs.readFileSync(new URL(f, import.meta.url), 'utf8'); assert.ok(!/[\u{1F000}-\u{1FFFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}]/u.test(s), f + ' emoji'); assert.ok(!s.includes('innerHTML'), f) }
})
