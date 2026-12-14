import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'); const src = (f) => fs.readFileSync(path.join(root, f), 'utf8')
test('OmniCore is wired: service, ribbon events and button, commands', () => {
  assert.match(src('ui/OmniRemixModules.js'), /cores: base\.addModule\(new OmniCores\(/); assert.match(src('utils/OmniExtraKinds.js'), /cores: null/)
  const r = src('ui/OmniRibbon.js'); assert.match(r, /omni:ribbon-list/); assert.match(r, /omni:ribbon-press/); assert.match(r, /itemList \(\)/); assert.match(r, /'cores-toggle'.*omni:cores-toggle/s)
  const c = src('systems/OmniLangCommands.js'); for (const a of ['show', 'hide', 'set', 'press', 'list', 'forms', 'info']) assert.ok(c.includes("registerOmni('Core', '" + a + "'"), a)
})
test('a cube never calls the button directly: it asks the ribbon through events, and the ribbon owns the action', () => {
  const s = src('systems/OmniCores.js').replace(/\/\*[\s\S]*?\*\//g, ''); assert.match(s, /omni:ribbon-press/); assert.match(s, /omni:ribbon-list/); assert.ok(!/querySelector\(['"`]\.orb/.test(s), 'no DOM lookup of ribbon buttons'); assert.ok(!/OmniRibbon/.test(s))
})
test('the cube is the default form and the only one drawn here; tap handling is capture-phase and does not leak to the scene', () => {
  const s = src('systems/OmniCores.js'); assert.match(s, /BoxGeometry/); assert.match(s, /stopImmediatePropagation/); assert.match(s, /'omni:cores-toggle'/); assert.match(s, /'omni:cores:v1'/)
  for (const f of ['utils/OmniCoreModel.js', 'systems/OmniCores.js']) assert.ok(!/[\u{1F000}-\u{1FFFF}\u{2600}-\u{27BF}]/u.test(src(f)), f)
})
