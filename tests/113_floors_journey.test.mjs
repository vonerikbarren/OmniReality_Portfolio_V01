import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import * as F from '../utils/OmniFloorsModel.js'
import * as L from '../utils/OmniLobbyModel.js'
import * as C from '../utils/OmniCeoModel.js'
import * as CM from '../utils/OmniContextModel.js'
import { makeGraph, plan } from '../utils/OmniRouteModel.js'
import { checkEmitter } from '../utils/OmniToothModel.js'
import { memoryStore } from '../systems/OmniProfileStore.js'
import OmniJourney from '../systems/OmniJourney.js'
import OmniCeo from '../systems/OmniCeo.js'
import OmniFade from '../systems/OmniFade.js'

test('the context tree has the two floors beside the lobby; links to a floor land in the lobby; Omnimus keeps its address', () => {
  const reg = CM.defaultRegistry(); assert.equal(reg.ok, true, reg.errors.join())
  for (const id of ['workstation', 'ceo']) { assert.equal(reg.byId[id].built, true); assert.equal(reg.byId[id].parent, 'omnistarcorp') }
  assert.equal(CM.addressOf(reg, 'omnimus'), '0mni:C0/B1/B1/B1/S2'); assert.equal(CM.resolve(reg, ['verse', 'home', 'omnicity', 'omnistarcorp', 'ceo']).id, 'ceo')
})
test('every floor: valid parts, a good walking map, nothing in the way, targets reachable, emitters valid, bounds hold the spawn', () => {
  for (const id of F.FLOOR_IDS) {
    const f = F.FLOORS[id]; if (f.city) { assert.equal(f.destinations.length, f.destinations.filter(d => f.targets.some(t => t.id === d[0])).length, "city destinations"); for (const e of F.floorEmitters(id)) assert.deepEqual(checkEmitter(e), []); continue }; if (f.atrium) { assert.ok(f.targets.length >= 7 && f.destinations.length === f.targets.length - 5 + 1, 'tower targets: the five meeting spheres share one pad button'); for (const e of F.floorEmitters(id)) assert.deepEqual(checkEmitter(e), [], e.id); continue }
    assert.ok(f.parts.length > 10 && f.parts.length < 160, id)
    assert.equal(new Set(f.parts.map(p => p.id)).size, f.parts.length, id + ' unique ids')
    for (const p of f.parts) { assert.ok(L.MATERIALS[p.mat], p.id); assert.ok(L.SHAPES.includes(p.shape), p.id); assert.ok([...p.pos, ...p.size].every(Number.isFinite), p.id) }
    assert.deepEqual(L.blockedNodes(f.parts, f.nodes), [], id); assert.deepEqual(L.blockedEdges(f.parts, f.nodes, f.edges), [], id)
    const g = makeGraph(f.nodes, f.edges); assert.equal(g.ok, true, g.errors.join())
    const [sx, , sz] = f.spawn.pos; assert.ok(sx > f.bounds.minX && sx < f.bounds.maxX && sz > f.bounds.minZ && sz < f.bounds.maxZ, id + ' spawn inside')
    for (const t of f.targets) { assert.ok(f.nodes[t.stand], id + ' ' + t.id + ' stand'); const p = plan(g, { x: sx, z: sz }, t.stand, { gatesOpen: false }); assert.equal(p.ok, true, id + ' reach ' + t.id) }
    for (const e of F.floorEmitters(id)) assert.deepEqual(checkEmitter(e), [], e.id)
    assert.deepEqual(f.destinations.map(d => d[0]), f.targets.map(t => t.id))
    for (const l of f.labels) assert.ok(l.text.length > 0 && l.text.length < 30)
  }
  assert.equal(F.isPlace('lobby'), true); assert.equal(F.isPlace('omnimus'), false); assert.equal(F.isFloor('ceo'), true)
})
test('floor walls and desks: you slide off a desk, stay inside the room and may fly over the desks', () => {
  let r = F.constrainFloor('ceo', { x: 0, y: 2.5, z: -26 }, { x: 0, y: 2.5, z: -31 }); assert.equal(r.hit, 'desk')
  assert.equal(F.constrainFloor('nope', { x: 1, y: 2, z: 3 }, { x: 5, y: 2, z: 5 }).hit, 'bounds'); assert.equal(F.constrainFloor('ceo', { x: 0, y: 2, z: -20 }, { x: NaN, y: 2, z: 0 }).hit, 'bounds')
  for (const id of F.FLOOR_IDS) for (const n of Object.values(F.FLOORS[id].nodes)) assert.equal(F.constrainFloor(id, { x: n[0], y: 2.5, z: n[1] }, { x: n[0], y: 2.5, z: n[1] }).hit, null, id + ' node ' + n)
})
test('the next target follows the steps', () => {
  assert.equal(F.nextTarget('workstation', []), 'floor3'); assert.equal(F.nextTarget('workstation', ['workstation']), 'ceotop')
  assert.equal(F.nextTarget('ceo', []), 'ceo'); assert.equal(F.nextTarget('ceo', ['workstation', 'ceo']), 'omnidoor'); assert.equal(F.nextTarget('lobby', []), null); assert.equal(F.nextTarget('ceo', 'junk'), 'ceo')
})
test('the CEO conversation: complete tree, new and returning, bad choices do nothing, every path can end', () => {
  assert.deepEqual(C.checkTree(), []); assert.equal(C.start({ name: 'Ada', met: false }).node, 'hello'); assert.equal(C.start({ name: '<b>Ada</b>', met: true }).node, 'again')
  const s = C.start({ name: 'Ada' }); assert.match(C.view(s).say, /, Ada/); assert.equal(C.view(s).speaker, 'ceo'); assert.ok(!/[<>]/.test(C.view(C.start({ name: '<i>x</i>' })).say))
  const bad = C.step(s, 9); assert.equal(bad.state, s); assert.deepEqual(bad.actions, [])
  let r = C.step(s, 2); assert.deepEqual(r.actions, ['walk:omnimus']); assert.equal(r.view.closed, true); r = C.step(s, 3); assert.deepEqual(r.actions, ['walk:back'])
  r = C.step(s, 0); assert.deepEqual(r.actions, ['mark']); assert.equal(r.state.node, 'what')
  for (const id of C.NODE_IDS) { let st = { node: id, name: '' }, n = 0; while (st.node !== 'end' && n++ < 20) st = C.step(st, st.node === 'bye' || st.node === 'omnimus' ? 0 : /^labs/.test(st.node) ? C.NODES[st.node].choices.length - 1 : C.NODE_IDS.includes(st.node) ? 2 : 0).state; assert.equal(st.node, 'end', id) }
})
test('the CEO service talks, refuses when closed, announces actions and closes when you leave', () => {
  const heard = [], acts = [], win = { addEventListener () {}, removeEventListener () {}, dispatchEvent (e) { (e.type === 'omni:talk' ? heard : acts).push(e.detail); return true } }
  const g = globalThis.CustomEvent; globalThis.CustomEvent = class { constructor (t, o) { this.type = t; this.detail = o && o.detail } }
  try {
    let speaking = false; const c = new OmniCeo({}, { win, name: () => 'Ada', met: () => false, face: () => ({ setSpeaking: (v) => { speaking = v } }) }); c.init()
    assert.equal(c.choose(0).ok, false); c.open(); assert.equal(c.get().open, true); assert.equal(speaking, true); assert.equal(heard.at(-1).view.speaker, 'ceo')
    assert.equal(c.choose(7).ok, false); const r = c.choose(2); assert.equal(r.ok, true); assert.deepEqual(acts.at(-1), { action: 'walk:omnimus' }); assert.equal(c.get().open, false); assert.equal(speaking, false)
    c.open(); c.close(); assert.equal(c.get().open, false)
  } finally { globalThis.CustomEvent = g }
})
test('the journey: steps in order and once, saved, wiped; skip needs Member and the CEO; the lift and doors ride in order', async () => {
  const st = memoryStore(), moves = []; let level = 2, here = 'lobby'
  const ctx = { get: () => ({ id: here }), go: (id) => { moves.push(id); here = id; return { ok: true, id } } }
  const fade = { run: (fn) => { fn(); return Promise.resolve() } }, locks = [], floor = { lock: (id) => locks.push(id), go: (id) => locks.push('go:' + id) }
  const j = new OmniJourney({}, { store: st, win: null, context: () => ctx, fade: () => fade, level: () => level, floor: () => floor, ceo: () => ({ open: () => locks.push('ceo-open') }) }); j.init()
  assert.equal(j.canSkip(), false); assert.equal((await j.skip()).ok, false)
  j.arrive('elevator1'); await new Promise(r => setTimeout(r, 5)); assert.deepEqual(moves, ['workstation'])
  j.arrive('floor3'); assert.equal(j.has('workstation'), true); assert.equal(locks.at(-1), 'ceotop'); assert.equal(j.next('workstation'), 'ceotop')
  j.arrive('ceotop'); await new Promise(r => setTimeout(r, 5)); assert.deepEqual(moves, ['workstation'], 'V335: the CEO is met in the sphere, no ride'); assert.equal(locks.at(-1), 'ceo-open'); assert.equal(j.has('ceo'), true)
  j._ceoAction('walk:omnimus'); await new Promise(r => setTimeout(r, 5)); assert.equal(j.has('ceo'), true); assert.equal(moves.at(-1), 'omnimus', 'the door is in the sphere')
  assert.deepEqual(j.get().steps, ['workstation', 'ceo', 'omnimus'])
  assert.equal(st.load().steps.length, 3); assert.equal(j.mark('workstation'), false); assert.equal(j.mark('bogus'), false)
  here = 'lobby'; assert.equal(j.canSkip(), true); const sk = await j.skip(); assert.equal(sk.ok, true); assert.equal(moves.at(-1), 'omnimus'); level = 1; assert.equal(j.canSkip(), false)
  const j2 = new OmniJourney({}, { store: st, win: null, context: () => ctx, fade: () => fade, level: () => 2 }); j2.init(); assert.equal(j2.canSkip(), true, 'steps survive a reload')
  j2.forgetAll(); assert.equal(st.load(), null); assert.equal(j2.canSkip(), false)
  level = 1; here = 'lobby'; const n = moves.length; j.arrive('elevator1'); await new Promise(r => setTimeout(r, 5)); assert.equal(moves.length, n, 'a Guest does not ride the lift')
})
test('the fade runs the change once, in the dark, and a second fade does not stack', async () => {
  const els = [], doc = { body: { appendChild: (e) => els.push(e) }, createElement: () => ({ style: {}, setAttribute () {}, remove () { els.length = 0 } }) }
  const win = { document: doc, matchMedia: () => ({ matches: false }), requestAnimationFrame: (f) => f(), setTimeout: (f, n) => setTimeout(f, Math.min(n, 5)) }
  const fd = new OmniFade(win, { ms: 20 }); let n = 0
  const p = fd.run(() => { n++ }); assert.equal(fd.isFading, true); fd.run(() => { n += 10 }); assert.equal(n, 10); await p; assert.equal(n, 11); assert.equal(fd.isFading, false); assert.equal(els.length, 0)
  const r = new OmniFade({ ...win, matchMedia: () => ({ matches: true }) }, { ms: 20 }); let m = 0; await r.run(() => { m++ }); assert.equal(m, 1)
})
test('files: pure models stay pure, no emoji, the pad stays textContent only, the old OmniFloor is untouched', () => {
  const code = (f) => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8').split('\n').filter(l => !/^\s*(\/\/|\*|\/\*)/.test(l)).join('\n')
  for (const f of ['utils/OmniFloorsModel.js', 'utils/OmniCeoModel.js']) assert.ok(!/\b(document\.|window\.|localStorage|Math\.random|Date\.now|performance|THREE)/.test(code(f)), f)
  for (const f of ['utils/OmniFloorsModel.js', 'utils/OmniCeoModel.js', 'systems/OmniJourney.js', 'systems/OmniCeo.js', 'systems/OmniFade.js', 'modules/OmniUpperFloor.js']) assert.ok(!/[\u{1F000}-\u{1FFFF}\u2600-\u27BF\u2B00-\u2BFF]/u.test(fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8')), f)
  assert.ok(!/innerHTML/.test(fs.readFileSync(new URL('../ui/OmniPad.js', import.meta.url), 'utf8')))
  assert.match(fs.readFileSync(new URL('../modules/OmniFloor.js', import.meta.url), 'utf8'), /ground-plane grid/)
})

test('client site import map: every address starts with ./ (a bare path is refused by browsers and the site would never boot)', async () => {
  const S = await import('../utils/OmniSiteModel.js')
  for (const [k, v] of Object.entries(S.localImports())) assert.match(v, /^\.\//, k)
  const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8'), out = S.rewriteHtml(html, { name: 'Test', guestOnly: true, built: 'x' })
  const map = JSON.parse(/<script type="importmap">([\s\S]*?)<\/script>/.exec(out)[1]); for (const v of Object.values(map.imports)) assert.match(v, /^\.\/vendor\//)
})
