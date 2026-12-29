import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import * as L from '../utils/OmniLobbyModel.js'
import * as P from '../utils/OmniProfileModel.js'
import * as D from '../utils/OmniDialogueModel.js'
import * as Post from '../utils/OmniPostModel.js'
import * as S from '../utils/OmniSiteModel.js'
import OmniReceptionist from '../systems/OmniReceptionist.js'
import { memoryStore } from '../systems/OmniProfileStore.js'

const at = (x, y, z) => ({ x, y, z })

test('layout: the receptionist has no cylinder or head part, one big circle instead', () => {
  const parts = L.buildLayout()
  assert.ok(!parts.find(p => p.id === 'receptionist' || p.id === 'receptionistHead'))
  assert.ok(L.FIGURE.radius > 1.2 && L.FIGURE.pos[1] > 1.5); assert.deepEqual(L.checkLayout(parts), [])
  assert.deepEqual(L.blockedNodes(parts), []); assert.deepEqual(L.blockedEdges(parts), [])
})
test('collision: closed gates stop everyone, open gates pass only the three lanes, you can fly over', () => {
  assert.equal(L.constrain(at(0, 2.5, -30), at(0, 2.5, -37), { gatesOpen: false }).hit, 'gate')
  const stop = L.constrain(at(0, 2.5, -30), at(0, 2.5, -37), { gatesOpen: false }); assert.ok(stop.z > L.GATE.z)   // stays on the near side
  assert.equal(L.constrain(at(0, 2.5, -30), at(0, 2.5, -37), { gatesOpen: true }).hit, null)
  for (const lane of L.GATE.lanes) assert.equal(L.constrain(at(lane, 2.5, -30), at(lane, 2.5, -37), { gatesOpen: true }).hit, null, 'lane ' + lane)
  assert.equal(L.constrain(at(10, 2.5, -30), at(10, 2.5, -37), { gatesOpen: true }).hit, 'gate')   // the glass
  assert.equal(L.constrain(at(2, 2.5, -30), at(2, 2.5, -37), { gatesOpen: true }).hit, 'gate')     // a pillar between lanes
  assert.equal(L.constrain(at(0, 6, -30), at(0, 6, -37), { gatesOpen: false }).hit, null)
  const back = L.constrain(at(0, 2.5, -40), at(0, 2.5, -30), { gatesOpen: false }); assert.equal(back.hit, 'gate'); assert.ok(back.z < L.GATE.z)   // and from the far side
})
test('collision: room bounds, columns, garbage', () => {
  assert.equal(L.constrain(at(0, 2.5, -20), at(0, 2.5, -2), {}).hit, 'bounds'); assert.equal(L.constrain(at(0, 2.5, -20), at(40, 2.5, -20), {}).hit, 'bounds')
  assert.equal(L.constrain(at(0, 2.5, -20), at(14.5, 2.5, -12.1), {}).hit, 'column')
  const g = L.constrain(at(1, 2, -20), at(NaN, 2, -20), {}); assert.equal(g.x, 1)
  assert.equal(L.constrain(at(0, 2.5, -20), at(3, 2.5, -22), {}).hit, null)
  assert.equal(L.insideRoom(at(0, 1000, 0.001)), false); assert.equal(L.insideRoom(at(0, 2.5, -20)), true)
})
test('member badge: dialogue offers the key ring, a Member is welcomed, the ring upgrades the profile', () => {
  assert.deepEqual(D.checkTree(), [])
  const g = P.issueGuest(P.emptyProfile(), 'Ada', 1), m = P.issueMember(g, 'Ada', 2)
  assert.equal(P.levelOf(m), 2); assert.equal(D.start(m).node, 'backMember'); assert.equal(D.start(g).node, 'back')
  assert.equal(P.importJson(P.exportJson(m)).profile.badge.level, 1)    // a file never makes a Member
  let r = D.step({ node: 'back', name: 'Ada' }, 1); assert.equal(r.state.node, 'member'); r = D.step(r.state, 0); assert.deepEqual(r.actions, ['ring']); assert.equal(r.view.closed, true)
  const levels = [], events = [], walks = []
  let resolve; const win = { dispatchEvent (e) { events.push(e.type); return true }, addEventListener () {}, removeEventListener () {} }
  const R = new OmniReceptionist({}, { win, store: memoryStore(), now: () => 9, tooth: () => ({ setLevel: (n) => levels.push(n) }), lobby: () => ({ go: (id) => walks.push(id) }), ring: () => ({ promise: new Promise(res => { resolve = res }) }) })
  R.init(); R.profile = g; R.open(); assert.equal(R.get().view.id, 'back')
  R.choose(1); assert.equal(R.choose(0).ok, true); assert.equal(R.openRing(), false)   // the ring is already open
  return Promise.resolve().then(() => { resolve({ username: 'Ada Lovelace' }); return new Promise(r => setTimeout(r, 5)) }).then(() => {
    assert.equal(R.level, 2); assert.equal(R.name, 'Ada Lovelace'); assert.equal(levels.at(-1), 2); assert.equal(R.get().view.id, 'upgraded')
    R.choose(0); assert.deepEqual(walks, ['elevator1'])
  })
})
test('post: modes, start rules, step down, frame meter', () => {
  assert.equal(Post.modeFor({ saved: 'low' }), 'low'); assert.equal(Post.modeFor({ saved: 'junk', automated: true }), 'off')
  assert.equal(Post.modeFor({}), 'on'); assert.equal(Post.modeFor({ saveData: true }), 'low')
  assert.equal(Post.stepDown('on'), 'low'); assert.equal(Post.stepDown('low'), 'off'); assert.equal(Post.stepDown('off'), 'off')
  for (const m of Post.MODES) assert.ok(Post.LOOKS[m])
  assert.ok(Post.LOOKS.on.pixelRatio <= 1.5); assert.equal(Post.LOOKS.off.fog, false)
  const slow = Post.makeMeter(); for (let i = 0; i < 100; i++) slow.add(0.05); assert.equal(slow.slow(), true)
  const fast = Post.makeMeter(); for (let i = 0; i < 300; i++) fast.add(1 / 60); assert.equal(fast.ready(), true); assert.equal(fast.slow(), false)
  const m = Post.makeMeter(); m.add(NaN); m.add(-1); m.add(5); assert.equal(m.average(), 0)
})
test('site: names, rewritten page, vendor paths, excluded folders, no CDN left', () => {
  assert.equal(S.checkSiteName('Acme Dental'), ''); for (const bad of ['', 'a', 'x'.repeat(41), '<b>', 5]) assert.notEqual(S.checkSiteName(bad), '', String(bad))
  assert.equal(S.slug('Acme  Dental & Co.'), 'acme-dental-co')
  const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8')
  const out = S.rewriteHtml(html, { name: 'Acme Dental', built: 'A00_V329' })
  assert.deepEqual(S.cdnLeft(out), []); assert.ok(S.cdnLeft(html).length >= 5)
  assert.match(out, /window\.__OMNI_SITE = \{"name":"Acme Dental","guestOnly":true/); assert.match(out, /vendor\/three\/build\/three\.module\.js/); assert.match(out, /vendor\/jszip\.min\.js/)
  assert.throws(() => S.rewriteHtml(html, { name: '<script>' })); assert.throws(() => S.rewriteHtml('<html></html>', { name: 'Okay Name' }))
  const evil = S.rewriteHtml(html, { name: 'Ok Name', built: '</script><script>alert(1)' }); assert.ok(!/<\/script><script>alert/.test(evil))
  for (const p of ['tests/x.js', 'tools/a.mjs', 'docs/dev/a.md', 'node_modules/x', 'claude/a.md', 'a.zip', 'tests/browser/package-lock.json']) assert.equal(S.excluded(p), true, p)
  for (const p of ['main.js', 'utils/a.js', 'assets/images/a.png', 'data/OmniDocsData.js', 'index.html']) assert.equal(S.excluded(p), false, p)
  assert.deepEqual(S.relativeImports("import a from './a.js'; import { b } from '../b/c.js'; const x = await import('./d.js'); import 'three'"), ['./a.js', '../b/c.js', './d.js'])
  assert.deepEqual(S.addonsUsed("import X from 'three/addons/controls/OrbitControls.js'; import('three/addons/postprocessing/OutputPass.js')").sort(), ['controls/OrbitControls.js', 'postprocessing/OutputPass.js'])
  assert.match(S.headersFile(), /nosniff/)
})
test('source: new files are clean; the render hook exists; the inspector ignores boot-time nodes', () => {
  const r = (f) => fs.readFileSync(new URL(f, import.meta.url), 'utf8')
  for (const f of ['../utils/OmniPostModel.js', '../utils/OmniSiteModel.js', '../systems/OmniPost.js']) assert.ok(!/[\u{1F000}-\u{1FFFF}\u2600-\u27BF\u2B00-\u2BFF]/u.test(r(f)), f)
  for (const f of ['../utils/OmniPostModel.js']) assert.ok(!/document\.|window\.|localStorage|Math\.random|Date\.now|performance|THREE/.test(r(f).replace(/\/\*[\s\S]*?\*\//g, '')), f)
  assert.match(r('../scene/BaseScene.js'), /this\.postRender && this\.postRender\(\)/)
  assert.match(r('../systems/OmniInspector.js'), /getElementById\('omni-boot'\)\) return/)
})
