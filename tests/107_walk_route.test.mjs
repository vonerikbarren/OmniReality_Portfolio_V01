import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import * as R from '../utils/OmniRouteModel.js'
import { ROUTE_NODES, ROUTE_EDGES, TARGETS, PAD_DESTINATIONS, blockedNodes, blockedEdges, buildLayout, checkLayout } from '../utils/OmniLobbyModel.js'
import OmniWalk from '../systems/OmniWalk.js'

const g = R.makeGraph(ROUTE_NODES, ROUTE_EDGES)
const cam = () => { const c = { position: { x: 0, y: 2.5, z: -20, set (x, y, z) { this.x = x; this.y = y; this.z = z } }, looked: null, lookAt (x, y, z) { this.looked = [x, y, z] } }; return c }
const mk = (open = false, extra = {}) => { const c = cam(), events = []; const win = { dispatchEvent (e) { events.push(e.type + ':' + JSON.stringify(e.detail)); return true }, addEventListener () {}, removeEventListener () {} }
  const w = new OmniWalk({ camera: c }, { graph: g, targets: TARGETS, gatesOpen: () => open, win, ...extra }); return { w, c, events } }

test('lobby v2 layout is clean and the map is clear of walls', () => {
  const parts = buildLayout(); assert.deepEqual(checkLayout(parts), [])
  assert.deepEqual(blockedNodes(parts), []); assert.deepEqual(blockedEdges(parts), [])
  assert.equal(g.ok, true)
})
test('every pad destination is a target and every target has a stand node', () => {
  for (const [id] of PAD_DESTINATIONS) assert.ok(TARGETS.find(t => t.id === id), id)
  for (const t of TARGETS) assert.ok(ROUTE_NODES[t.stand], t.stand)
})
test('gates closed: reception reachable, elevators locked; open: elevators reachable', () => {
  const a = R.plan(g, { x: 0, z: -20 }, 'reception', { gatesOpen: false }); assert.equal(a.ok, true); assert.ok(a.duration >= R.MIN_DURATION)
  const b = R.plan(g, { x: 0, z: -20 }, 'elev1', { gatesOpen: false }); assert.equal(b.ok, false); assert.equal(b.reason, 'locked')
  const c = R.plan(g, { x: 0, z: -20 }, 'elev1', { gatesOpen: true }); assert.equal(c.ok, true)
})
test('walk: reception arrives, keeps eye height, faces the target, emits events', () => {
  const { w, c, events } = mk(); const r = w.to('receptionist'); assert.equal(r.ok, true); assert.equal(w.get().walking, true)
  for (let i = 0; i < 400 && w.get().walking; i++) { w.update(0.05); assert.equal(c.position.y, 2.5) }
  assert.equal(w.get().walking, false); assert.ok(events[0].startsWith('omni:walk-start')); assert.ok(events.at(-1).includes('"ok":true'))
  assert.ok(c.looked && Number.isFinite(c.looked[0]))
})
test('walk: gate refused when closed, stop works, unknown target refused', () => {
  const { w, c } = mk(false); const r = w.to('elevator1'); assert.equal(r.ok, false); assert.match(r.error, /badge/)
  assert.equal(w.to('nope').ok, false)
  assert.equal(w.to('feed').ok, true); w.update(0.3); const x = c.position.x; assert.equal(w.stop('test'), true); w.update(0.3); assert.equal(c.position.x, x); assert.equal(w.stop(), false)
})
test('walk: with gates open the elevator is reachable', () => { const { w } = mk(true); assert.equal(w.to('elevator1').ok, true) })
test('walk: reduced motion arrives at once', () => {
  const { w, c } = mk(false, { win: { matchMedia: () => ({ matches: true }), dispatchEvent () {}, addEventListener () {}, removeEventListener () {} } })
  assert.equal(w.to('receptionist').ok, true); assert.equal(w.get().walking, false); assert.ok(Math.hypot(c.position.x + 8.6, c.position.z + 22.8) < 0.01)
})
test('light-background markers, lobby wiring, pad is built without markup strings', () => {
  const t = fs.readFileSync(new URL('../modules/OmniTargeting.js', import.meta.url), 'utf8')
  assert.match(t, /setLightBackground/); assert.match(t, /lockOn/); assert.match(t, /release \(\)/)
  const p = fs.readFileSync(new URL('../ui/OmniPad.js', import.meta.url), 'utf8'); assert.ok(!/innerHTML/.test(p))
  for (const f of ['../systems/OmniWalk.js', '../ui/OmniPad.js', '../utils/OmniRouteModel.js']) assert.ok(!/[\u{1F000}-\u{1FFFF}\u2600-\u27BF\u2B00-\u2BFF]/u.test(fs.readFileSync(new URL(f, import.meta.url), 'utf8')), f)
})
