// V321: the places tracker is wired in: module registered, two ribbon buttons, commands, no emoji, and the system keeps its contract.
// (The system imports three and gsap, which node cannot load; its behaviour is checked in the browser smoke test.)
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'); const src = (f) => fs.readFileSync(path.join(root, f), 'utf8')

test('the module is registered with the other remix modules', () => {
  assert.match(src('ui/OmniRemixModules.js'), /import OmniPlaces from '\.\.\/systems\/OmniPlaces\.js'/)
  assert.match(src('ui/OmniRemixModules.js'), /places: base\.addModule\(new OmniPlaces\(/)
})

test('the ribbon has Back and Forward in the Navigation group, firing the two events', () => {
  const s = src('ui/OmniRibbon.js')
  assert.match(s, /b\('places-back'[^\n]*'Back'[^\n]*omni:places-back/)
  assert.match(s, /b\('places-forward'[^\n]*'Forward'[^\n]*omni:places-forward/)
  const nav = s.indexOf("caption: 'Navigation'"), create = s.indexOf("caption: 'Create'")
  assert.ok(nav > 0 && create > nav)
  const a = s.indexOf("b('places-back'"), c = s.indexOf("b('places-forward'")
  assert.ok(a > nav && a < create && c > nav && c < create, 'both buttons sit in the Navigation group')
})

test('the commands exist: back, forward, goto, list, clear', () => {
  const s = src('systems/OmniLangCommands.js')
  for (const a of ['back', 'forward', 'goto', 'list', 'clear']) assert.match(s, new RegExp(`registerOmni\\('Places', '${a}'`), a)
  assert.match(s, /registerOmni\('Places', 'back', \{ keywordSummary:/)
})

test('the system listens to the buttons, registers itself, flies with the orbit controls off and cleans up', () => {
  const s = src('systems/OmniPlaces.js')
  assert.match(s, /omni:places-back/); assert.match(s, /omni:places-forward/)
  assert.match(s, /SERVICES\.places = this/); assert.match(s, /delete SERVICES\.places/)
  assert.match(s, /oc\.enabled = false/); assert.match(s, /this\._oc\.enabled = this\._ocWas/)
  assert.match(s, /removeEventListener/); assert.match(s, /Escape/)
  assert.ok(!/localStorage/.test(s), 'the history is session only')
  assert.ok(!/innerHTML/.test(s))
})

test('no emoji-range characters in the new files', () => {
  for (const f of ['utils/OmniPlacesModel.js', 'systems/OmniPlaces.js', 'tests/102_places_model.test.mjs', 'tests/103_places_wiring.test.mjs']) assert.ok(!/[\u{1F000}-\u{1FFFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}]/u.test(src(f)), f)
})
