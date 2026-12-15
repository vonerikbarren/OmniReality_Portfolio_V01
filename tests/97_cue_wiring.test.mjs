import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { register } from 'node:module'
// the runtime imports OmniExtraKinds (which builds 3D objects when loaded); unit tests have no 3D library, so that one module is replaced by its service list (the runtime itself never draws)
register('data:text/javascript,' + encodeURIComponent("export async function resolve (s, c, n) { if (/OmniExtraKinds\\.js$/.test(s)) return { url: 'data:text/javascript,export const SERVICES = {}', shortCircuit: true }; return n(s, c) }"))
const { default: OmniCues } = await import('../systems/OmniCues.js')
const { SERVICES } = await import('../utils/OmniExtraKinds.js')
const { registerOmni } = await import('../utils/OmniLangRegistry.js')
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'); const src = (f) => fs.readFileSync(path.join(root, f), 'utf8')
const nodes = (ids) => { const m = {}; for (const id of ids) m[id] = { visible: true }; return { getMeshById: (id) => m[id] ?? null, m } }
const make = (ids = ['a', 'b']) => { const n = nodes(ids); const c = new OmniCues({}, n); c.init(); return { c, n } }
const tick = (c, secs = 0.1) => { for (let i = 0; i < Math.round(secs / 0.05); i++) c.update(0.05) }

test('the cue track is wired: module, services, wallpaper clock, commands', () => {
  assert.match(src('ui/OmniRemixModules.js'), /cues: base\.addModule\(new OmniCues\(/); assert.match(src('utils/OmniExtraKinds.js'), /cues: null/); assert.match(src('utils/OmniExtraKinds.js'), /wallpaper: null/)
  const w = src('modules/WallpaperSphere.js'); assert.match(w, /videoState \(\)/); assert.match(w, /SERVICES\.wallpaper = this/); assert.match(w, /SERVICES\.wallpaper === this/)
  const c = src('systems/OmniLangCommands.js'); for (const a of ['add', 'remove', 'move', 'clear', 'list', 'info', 'enable', 'bpm', 'tap', 'preview', 'play', 'pause', 'seek', 'export', 'import']) assert.ok(c.includes("registerOmni('Cue', '" + a + "'"), a)
  assert.ok(c.indexOf('OmniCue (V316)') < c.indexOf('OmniCore (V315)'), 'newest block first')
})
test('show cues hide the node until its moment; the preview clock drives them and the loop resets them', () => {
  const { c, n } = make(); c.preview(true, 20); c.add({ action: 'show', t: 5, targets: ['a'] }); c.add({ action: 'hide', t: 12, targets: ['a'] })
  c.seek(0); assert.equal(n.m.a.visible, false, 'hidden before its cue'); c.seek(6); assert.equal(n.m.a.visible, true); c.seek(13); assert.equal(n.m.a.visible, false)
  c.seek(19.9); c.play(); tick(c, 0.3); assert.ok(c.state().t < 1, 'the preview looped'); assert.equal(n.m.a.visible, false, 'after the wrap it is hidden again'); assert.equal(n.m.b.visible, true, 'a node no cue names is never touched')
})
test('turning the track off, removing a cue, clearing or leaving preview puts the nodes back exactly as they were', () => {
  const { c, n } = make(['a', 'b']); n.m.b.visible = false; c.preview(true, 20); c.add({ action: 'show', t: 5, targets: ['a', 'b'] }); c.seek(0); assert.equal(n.m.a.visible, false); assert.equal(n.m.b.visible, false)
  c.seek(6); assert.equal(n.m.a.visible, true); assert.equal(n.m.b.visible, true, 'a show cue shows what it names')
  c.seek(0); c.enable(false); c.update(0.1); c.update(0.1); assert.equal(n.m.a.visible, true, 'off: a goes back as it was (shown)'); assert.equal(n.m.b.visible, false, 'off: b goes back as it was (hidden)'); c.enable(true)
  c.seek(0); assert.equal(n.m.a.visible, false); c.remove('c1'); assert.equal(n.m.a.visible, true, 'removing the cue releases the node'); c.add({ action: 'show', t: 5, targets: ['a'] }); c.seek(0); assert.equal(n.m.a.visible, false)
  assert.equal(c.clear().removed, 1); assert.equal(n.m.a.visible, true); c.add({ action: 'show', t: 5, targets: ['a'] }); c.seek(0); assert.equal(n.m.a.visible, false); c.preview(false); assert.equal(n.m.a.visible, true, 'no clock: nothing is held hidden')
})
test('a node a layer hides stays hidden when a cue shows it', () => {
  const { c, n } = make(); SERVICES.layers = { isHidden: (id) => id === 'a' }; try { c.preview(true, 20); c.add({ action: 'show', t: 5, targets: ['a'] }); c.seek(0); c.seek(6); assert.equal(n.m.a.visible, false) } finally { SERVICES.layers = null }
})
test('a deleted node is skipped, not an error', () => { const { c } = make(['a']); c.preview(true, 10); c.add({ action: 'show', t: 2, targets: ['gone'] }); assert.doesNotThrow(() => { c.seek(0); c.seek(3); tick(c, 0.2) }) })
test('command cues fire once as the clock crosses them, on the wrap again, never on a seek, and a failing one is recorded', async () => {
  let hits = 0; registerOmni('FX', 'run', { summary: 'test', props: {}, run () { hits++; return 'ok' } }); registerOmni('Morph', 'go', { summary: 'test', props: {}, run () { throw new Error('boom') } })
  const { c } = make(); c.preview(true, 10); c.add({ action: 'command', t: 2, line: 'Omni FX run' }); c.add({ action: 'command', t: 4, line: 'Omni Morph go' })
  c.seek(0); c.play(); tick(c, 2.3); await new Promise(r => setTimeout(r, 20)); assert.equal(hits, 1); tick(c, 0.5); await new Promise(r => setTimeout(r, 20)); assert.equal(hits, 1, 'once')
  c.seek(0); c.seek(8); tick(c, 0.2); await new Promise(r => setTimeout(r, 20)); assert.equal(hits, 1, 'a jump fires nothing')
  c.pause(); c.seek(1.9); c.play(); tick(c, 0.4); await new Promise(r => setTimeout(r, 20)); assert.equal(hits, 2); c.seek(3.9); tick(c, 0.4); await new Promise(r => setTimeout(r, 20)); assert.match(c.state().errors.join(' '), /c2: .*boom/)
})
test('the wallpaper video is the clock when there is no preview, and the track holds still with no clock', () => {
  const { c, n } = make(); c.add({ action: 'show', t: 5, targets: ['a'] }); tick(c, 0.2); assert.equal(c.state().source, 'none'); assert.equal(n.m.a.visible, true, 'no clock: nothing hidden')
  let v = { has: true, t: 1, duration: 30, playing: true }; SERVICES.wallpaper = { videoState: () => v }; try { tick(c, 0.2); assert.equal(c.state().source, 'video'); assert.equal(n.m.a.visible, false); v = { ...v, t: 6 }; tick(c, 0.2); assert.equal(n.m.a.visible, true)
    v = { has: false, t: 0, duration: 0, playing: false }; tick(c, 0.2); assert.equal(n.m.a.visible, true, 'the video went away: put back') } finally { SERVICES.wallpaper = null }
})
test('the bpm, tap tempo, export and import', () => {
  const { c } = make(); c.setBpm(120, 0.5); assert.equal(c.state().bpm, 120); c.add({ action: 'show', t: 2.5, targets: ['a'] }); const j = c.exportJson(); const d = make(); assert.equal(d.c.importJson(j).ok, true); assert.equal(d.c.list().length, 1); assert.equal(d.c.importJson('{bad').ok, false); assert.equal(d.c.list().length, 1, 'a bad import changes nothing')
  assert.equal(c.tap().taps, 1)
})
test('a bad track on disk cannot get in, and nothing here uses emoji characters', () => {
  for (const f of ['utils/OmniCueModel.js', 'systems/OmniCues.js', 'tests/96_cue_model.test.mjs', 'tests/97_cue_wiring.test.mjs']) assert.ok(!/[\u{1F000}-\u{1FFFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}]/u.test(src(f)), f)
  const c = new OmniCues({}, nodes([])); globalThis.localStorage = { getItem: () => '{"cues":[{"id":"x","action":"command","t":1,"line":"Omni Node delete id(a)"}],"bpm":9999}', setItem () {} }
  try { c.init(); assert.equal(c.get().cues.length, 0); assert.equal(c.get().bpm, 0) } finally { delete globalThis.localStorage }
})
