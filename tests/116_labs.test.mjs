import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import * as L from '../utils/OmniLabsModel.js'
import * as AM from '../utils/OmniLabAccessModel.js'
import * as A from '../utils/OmniAtriumModel.js'
import * as D from '../utils/OmniDomeModel.js'
import OmniLabAccess from '../systems/OmniLabAccess.js'
import { memoryStore } from '../systems/OmniProfileStore.js'
import { checkEmitter } from '../utils/OmniToothModel.js'

test('the lab corridor: four cylinders, three gaps, ten spheres per gap (five a side), labelled 01 to 30, 2000 units away at desk height', () => {
  assert.equal(L.GAPS, 3); assert.equal(L.ROOMS.length, 30); assert.equal(L.LABS.z0, 2000); assert.equal(L.LABS.y, A.USER_POD.y)
  for (let g = 0; g < 3; g++) for (const side of [-1, 1]) assert.equal(L.ROOMS.filter(r => r.gap === g && r.side === side).length, 5)
  assert.equal(L.ROOMS[0].label, String.fromCodePoint(0x27D0) + '01'); assert.equal(L.ROOMS[29].label, String.fromCodePoint(0x27D0) + '30'); assert.equal(new Set(L.ROOMS.map(r => r.id)).size, 30)
  for (const r of L.ROOMS) { const gs = L.gapStart(r.gap); assert.ok(r.pos[2] - L.LABS.sphereR >= gs - 0.01 && r.pos[2] + L.LABS.sphereR <= gs + L.LABS.gapLen + 0.01, r.id + ' inside its gap'); assert.ok(Math.abs(r.pos[0]) > L.LABS.tubeR, 'outside the tube') }
  for (let g = 0; g < 3; g++) for (const side of [-1, 1]) { const z = L.ROOMS.filter(r => r.gap === g && r.side === side).map(r => r.pos[2]); for (let i = 1; i < z.length; i++) assert.ok(z[i] - z[i - 1] >= L.LABS.sphereR * 2, 'spheres do not overlap') }
})
test('lab targets: every stand is inside the tube, the pad list is real, emitters are valid', () => {
  for (const t of L.TARGETS) { const r = Math.hypot(t.stand[0], t.stand[1] - L.LABS.y); assert.ok(r < L.LABS.tubeR, t.id); assert.ok(t.stand[2] >= L.LABS.z0 && t.stand[2] <= L.Z_END, t.id) }
  assert.ok(L.PAD_IDS.every(id => L.targetById(id)))
  for (const t of L.TARGETS) assert.deepEqual(checkEmitter({ id: t.id, label: t.label, type: 'information', pos: [...t.pos], range: 60, needs: 0 }), [], t.id)
  const dist = Math.hypot(L.LABS.z0 - 0, 0); assert.ok(dist >= 2000)
})
test('constrain keeps you inside the tube and between its ends; flights take 12 seconds', () => {
  const m = [0, L.LABS.y, L.LABS.z0 + 20]
  assert.equal(L.constrain({ x: 0, y: m[1], z: m[2] }, { x: 60, y: m[1], z: m[2] }).hit, 'wall'); assert.equal(L.constrain({ x: 0, y: m[1], z: m[2] }, { x: 0, y: m[1], z: 0 }).hit, 'end'); assert.equal(L.constrain({ x: 0, y: m[1], z: m[2] }, { x: 0, y: m[1], z: 9999 }).hit, 'end'); assert.equal(L.constrain({ x: 0, y: m[1], z: m[2] }, { x: 3, y: m[1] + 2, z: m[2] + 5 }).hit, null); assert.equal(L.constrain(null, { x: NaN, y: 0, z: 0 }).hit, 'bounds')
  assert.equal(L.flightSeconds(0), 12); assert.equal(L.flightSeconds(1e6), 12); assert.equal(L.FLIGHT_SECONDS, 12)
})
test('LabAccess: four tutorial steps earn Guest access; what each dome change counts as', () => {
  let s = AM.empty(); assert.equal(AM.access(s), 'none'); for (const st of AM.STEPS.slice(0, 3)) s = AM.mark(s, st); assert.equal(AM.has(s), false); assert.equal(AM.mark(s, 'bogus'), s); assert.equal(AM.mark(s, 'sit'), s)
  s = AM.mark(s, 'carry'); assert.equal(AM.access(s), 'guest'); assert.deepEqual(AM.normalize({ v: 1, steps: ['carry', 'x', 'sit'] }).steps, ['sit', 'carry']); assert.deepEqual(AM.normalize('junk'), AM.empty())
  const d0 = D.defaultDome(); assert.equal(AM.stepOfChange(d0, D.spin(d0, 1).dome), 'spin'); assert.equal(AM.stepOfChange(d0, D.addRow(d0, 1).dome), 'row'); assert.equal(AM.stepOfChange(d0, D.setCarry(d0, true)), 'carry'); assert.equal(AM.stepOfChange(d0, D.setCols(d0, 8).dome), null); assert.equal(AM.stepOfChange(null, null), null)
})
test('the LabAccess system watches the dome, grants once, saves, resets on forget', () => {
  const st = memoryStore(), ev = [], h = {}; const win = { addEventListener (n, f) { h[n] = f }, removeEventListener () {}, dispatchEvent (e) { ev.push(e); return true } }
  const s = new OmniLabAccess({}, { store: st, win }); s.init(); const d0 = D.defaultDome()
  h['omni:dome-changed']({ detail: { dome: d0 } }); assert.equal(s.get().steps.length, 0, 'the first sight of the dome is not a step')
  h['omni:dome-sit']({ detail: { sitting: true } }); h['omni:dome-changed']({ detail: { dome: D.spin(d0, 1).dome } }); const d1 = D.addRow(D.spin(d0, 1).dome, 1).dome; h['omni:dome-changed']({ detail: { dome: d1 } })
  assert.equal(s.has(), false); h['omni:dome-changed']({ detail: { dome: D.setCarry(d1, true) } }); assert.equal(s.has(), true)
  assert.equal(ev.filter(e => e.detail.granted).length, 1); assert.equal(st.load().steps.length, 4)
  h['omni:dome-changed']({ detail: { dome: D.defaultDome(), reset: true } }); assert.equal(st.load().steps.length, 4, 'a reset is not a step')
  const s2 = new OmniLabAccess({}, { store: st, win }); s2.init(); assert.equal(s2.has(), true); h['omni:forgotten'](); h['omni:dome-changed']({ detail: { dome: D.spin(D.defaultDome(), 1).dome, reset: true } }); assert.equal(s2.get().steps.length, 0); assert.equal(st.load(), null); s.reset(); assert.equal(s.has(), false); s.grant(); assert.equal(s.has(), true)
})
test('the way to the labs door and the files obey the house rules', () => {
  assert.ok(A.targetById('labsdoor') && A.targetById('labsdoor').group === 'labs')
  for (const f of ['../utils/OmniLabsModel.js', '../utils/OmniLabAccessModel.js']) { const code = fs.readFileSync(new URL(f, import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, ''); for (const w of ['document.', 'window.', 'localStorage', 'Math.random', 'Date.now', 'performance', 'THREE']) assert.ok(!code.includes(w), f + ' ' + w) }
  for (const f of ['../utils/OmniLabsModel.js', '../utils/OmniLabAccessModel.js', '../systems/OmniLabAccess.js', '../modules/OmniAtrium.js', '../ui/OmniPad.js']) { const s = fs.readFileSync(new URL(f, import.meta.url), 'utf8'); assert.ok(!/[\u{1F000}-\u{1FFFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}]/u.test(s), f + ' emoji'); assert.ok(!s.includes('innerHTML'), f) }
})
import * as AT from '../utils/OmniAttendantModel.js'
import * as CEO from '../utils/OmniCeoModel.js'
import OmniCeo from '../systems/OmniCeo.js'
test('the ride talk: the attendant has a clean tree, out and back; the CEO has his ride nodes; both open at a chosen node', () => {
  assert.deepEqual(AT.checkTree(), []); assert.equal(AT.start({ node: 'back' }).node, 'back'); assert.equal(AT.start({ node: 'zzz' }).node, 'out'); assert.equal(AT.view(AT.start({})).speaker, 'attendant')
  let st = AT.start({ name: 'Ada' }); assert.match(AT.view(st).say, /, Ada/); st = AT.step(st, 0).state; assert.equal(st.node, 'what'); st = AT.step(st, 1).state; assert.equal(st.node, 'end'); assert.equal(AT.step(AT.start({}), 9).actions.length, 0)
  assert.equal(CEO.start({ node: 'labs' }).node, 'labs'); assert.equal(CEO.start({ node: 'bogus', met: true }).node, 'again'); assert.deepEqual(CEO.checkTree(), [])
  const evs = [], win = { addEventListener () {}, removeEventListener () {}, dispatchEvent (e) { evs.push(e); return true } }
  const a = new OmniCeo({}, { model: AT, place: 'workstation', event: 'omni:attendant-action', win }); a.open('back'); assert.equal(a.view.id, 'back'); a.open('out'); assert.equal(a.view.id, 'out', 'asking again restarts at that node'); a.close(); assert.equal(a.isOpen, false)
  const c = new OmniCeo({}, { win }); c.open('labs'); assert.equal(c.view.id, 'labs'); assert.equal(c.view.speaker, 'ceo')
})
