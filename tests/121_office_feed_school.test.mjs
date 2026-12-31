import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import * as O from '../utils/OmniOfficeModel.js'
import * as A from '../utils/OmniAtriumModel.js'
import * as F from '../utils/OmniFeedModel.js'
import * as C from '../utils/OmniCityModel.js'
import * as P from '../utils/OmniPanelsModel.js'
import { memoryStore } from '../systems/OmniProfileStore.js'
import OmniFeed from '../systems/OmniFeed.js'

const lcg = (seed) => { let s = seed; return () => { s = (s * 16807) % 2147483647; return s / 2147483647 } }
test('office: fifteen people, three on every floor, a mix of kinds, none in your pod, same every time', () => {
  const c = O.makeCrowd(42); assert.equal(c.length, 15); assert.deepEqual(c, O.makeCrowd(42))
  for (let f = 1; f <= 5; f++) { const here = c.filter(n => n.floor === f); assert.equal(here.length, O.NPC_PER_FLOOR); assert.ok(here.some(n => n.kind === 'dome')); assert.ok(here.some(n => n.kind === 'walker')) }
  assert.ok(c.filter(n => n.kind === 'traveler').length >= 3, 'travelers on floors 2 to 4'); assert.equal(new Set(c.map(n => n.id)).size, 15)
  for (const n of c) { assert.ok(O.KINDS.includes(n.kind)); assert.ok(n.name); assert.notDeepEqual([n.pod.x, n.pod.z], [A.USER_POD.x, A.USER_POD.z]) }
})
test('office: meeting spheres: one per floor, inside the wall, clear of every pod, targets reachable', () => {
  assert.equal(O.MEET_SPOTS.length, 5); assert.equal(O.MEET_TARGETS.length, 5)
  O.MEET_SPOTS.forEach((m, i) => { assert.equal(m.floor, i + 1); assert.ok(Math.hypot(m.x, m.z) < A.ATRIUM.radius - O.MEET_R - 2, 'inside'); assert.ok(Math.hypot(m.x, m.z) > A.ATRIUM.spineR + O.MEET_R + 2, 'off the spine') })
  for (const t of O.MEET_TARGETS) for (const o of [...A.TARGETS, ...O.MEET_TARGETS]) { const pts = A.planGlide(t.stand, o.stand), s = A.glideSeconds(A.pathLength(pts)); assert.ok(s >= 1.2 && s <= 7) }
  assert.equal(O.meetIdFor(0), 'meet1'); assert.equal(O.meetIdFor(A.floorY(3) + 5), 'meet3'); assert.equal(O.meetIdFor(99999), 'meet5'); assert.equal(O.meetTargetById('meet2').group, 'meeting'); assert.equal(O.meetTargetById('nope'), null)
})
test('office: a long run keeps everyone inside the tower and off the spine, and travelers use several floors', () => {
  const c = O.makeCrowd(42), rng = lcg(7), st = {}; c.forEach(n => { st[n.id] = O.newState(n, rng) })
  const floors = new Set(); let talked = 0, moved = 0
  for (let t = 0; t < 9000; t++) for (const n of c) {
    const s = O.stepNpc(st[n.id], n, 0.1, rng, c, st), p = s.pos; assert.ok(p.every(Number.isFinite)); const r = Math.hypot(p[0], p[2]); assert.ok(r < A.ATRIUM.radius && r > A.ATRIUM.spineR, n.id + ' r=' + r)
    if (n.kind === 'traveler') floors.add(s.floor); if (s.mode === 'talk') talked++; if (s.mode === 'move') moved++
    if (n.kind === 'dome') assert.deepEqual(s.pos, [n.pod.x, n.pod.y, n.pod.z], 'sitters stay put')
  }
  assert.ok(floors.size >= 3, 'travelers used ' + floors.size + ' floors'); assert.ok(talked > 0 && moved > 0)
  const w = c.find(n => n.kind === 'walker'); assert.ok(true, w.id)
})
test('office: walkers stay on their own floor band, and a bad time step is harmless', () => {
  const c = O.makeCrowd(42), rng = lcg(3), st = {}; c.forEach(n => { st[n.id] = O.newState(n, rng) })
  for (let t = 0; t < 3000; t++) for (const n of c.filter(x => x.kind === 'walker')) { const s = O.stepNpc(st[n.id], n, 0.1, rng, c, st); assert.ok(s.pos[1] >= A.floorY(n.floor) + 3 && s.pos[1] <= A.floorY(n.floor) + 19, n.id + ' y=' + s.pos[1]) }
  const n = c[1], s = O.stepNpc(st[n.id], n, NaN, rng, c, st); assert.ok(s.pos.every(Number.isFinite)); assert.ok(O.stepNpc(st[n.id], n, -5, rng, c, st).pos.every(Number.isFinite))
  assert.deepEqual(O.presentIn(1, c, st).filter(x => typeof x !== 'string'), []); assert.deepEqual(O.linAt([[0, 0, 0], [10, 0, 0]], 5), [5, 0, 0]); assert.deepEqual(O.linAt([[0, 0, 0], [10, 0, 0]], 99), [10, 0, 0])
})
test('feed: four boards, a first card on each, the fifth place is a prompt', () => {
  assert.deepEqual([...F.CHANNEL_IDS], ['guide', 'news', 'voices', 'local']); const list = F.listOf(F.emptyUser())
  for (const ch of F.CHANNEL_IDS) assert.ok(F.channelList(list, ch).length >= 3, ch)
  const fr = F.framesOf(list, {}); assert.equal(fr.length, 5); assert.deepEqual(fr.slice(0, 4).map(c => c.channel), F.CHANNEL_IDS); assert.equal(fr[4].id, 'cta'); assert.equal(fr[0].id, 's-wall')
  assert.ok(fr.slice(0, 4).every(c => c.channelTitle && c.n >= 3 && c.i === 0)); const fr2 = F.framesOf(list, { guide: 2, voices: 999, news: -4, local: NaN }); assert.equal(fr2[0].i, 2); assert.equal(fr2[2].i, fr2[2].n - 1); assert.equal(fr2[1].i, 0); assert.equal(fr2[3].i, 0)
})
test('feed: visitor posts go to voices (or news while testing); remote cards from a server are cleaned and shown; scrolling is per board', () => {
  const st = memoryStore(), f = new OmniFeed({}, { store: st, now: () => 9, win: null }); f.init()
  const p = f.post('Hello', 'world'); assert.ok(p.ok && p.channel === 'voices'); assert.equal(f.get().channel, 'voices'); assert.equal(f.get().window[2].id, p.id); assert.equal(f.post('Remark', 'x', 'news').channel, 'news'); assert.equal(f.post('x', 'y', 'guide').ok, false); assert.equal(f.post('x', 'y', 'local').ok, false)
  assert.equal(f.get().window[1].kind, 'mine'); assert.equal(f.get().window[0].id, 's-wall')
  f.setChannel('guide'); const a = f.scroll(1); assert.equal(a.window[0].id, F.channelList(F.listOf(f.user), 'guide')[1].id); assert.equal(a.window[3].i, 0, 'other boards stay put'); f.scroll(-1); f.scroll(-1); assert.equal(f.get().start, 0)
  assert.equal(f.setChannel('nope').ok, false); assert.equal(f.scroll(1, 'nope').start >= 0, true)
  assert.ok(f.setRemote('voices', [{ title: ' <b>Live</b> post ', body: 'from the <i>server</i>' }, { title: '' }, null]).ok); const rem = f.get().list.filter(c => c.id.startsWith('r-')); assert.equal(rem.length, 1); assert.ok(!/[<>]/.test(rem[0].title + rem[0].body)); assert.equal(rem[0].channel, 'voices'); assert.equal(f.setRemote('zzz', []).ok, false)
  assert.equal(f.select('s-l-2').ok, true); assert.equal(f.get().channel, 'local'); assert.equal(f.get().window[3].id, 's-l-2')
  const g = new OmniFeed({}, { store: st, win: null }); g.init(); assert.equal(g.get().list.filter(c => c.kind === 'mine').length, 2); assert.ok(g.get().list.filter(c => c.kind === 'mine').some(c => c.channel === 'news'))
})
test('city: the OmniSchool stands on the east plot, its door panel and target are in place', () => {
  assert.ok(C.CITY.east.h > 20); const t = C.targetById('school'); assert.ok(t && /OmniSchool/.test(t.label)); assert.equal(C.targetById('eastplot'), null); assert.ok(C.PAD_IDS.includes('school'))
  const p = P.panelAt(133, 0); assert.equal(p.id, 'school'); assert.equal(p.type, 'door'); assert.ok(/OmniSchool/.test(p.label))
  const r = C.constrain({ x: 130, y: 5, z: 0 }, { x: 150, y: 5, z: 0 }, []); assert.ok(r.hit === 'building' && r.x < 150, 'the school is solid')
  const over = C.constrain({ x: 145, y: 100, z: 0 }, { x: 190, y: 100, z: 0 }, []); assert.equal(over.hit, null)
})
test('office, feed and school files follow the house rules', () => {
  const m = fs.readFileSync(new URL('../utils/OmniOfficeModel.js', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, ''); assert.ok(!/document\.|window\.|localStorage|Math\.random|Date\.now|performance|THREE/.test(m))
  for (const f of ['../utils/OmniOfficeModel.js', '../modules/OmniOffice.js', '../utils/OmniFeedModel.js', '../systems/OmniFeed.js', '../modules/OmniCity.js', '../modules/OmniLobby.js']) { const t = fs.readFileSync(new URL(f, import.meta.url), 'utf8'); assert.ok(!/innerHTML/.test(t), f); assert.ok(!/[\u{1F000}-\u{1FFFF}\u2600-\u27BF\u2B00-\u2BFF]/u.test(t), f) }
  assert.ok(fs.readFileSync(new URL('../main.js', import.meta.url), 'utf8').includes('new OmniOffice('))
})
