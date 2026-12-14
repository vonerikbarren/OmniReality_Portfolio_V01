import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'); const src = (f) => fs.readFileSync(path.join(root, f), 'utf8')
test('the drift service, panel, ribbon button and commands are wired in', () => {
  assert.match(src('ui/OmniRemixModules.js'), /drift: base\.addModule\(new OmniDrift\(/); assert.match(src('utils/OmniExtraKinds.js'), /drift: null/)
  assert.match(src('ui/OmniRibbon.js'), /'drift-lens'.*omni:drift-panel/s); const c = src('systems/OmniLangCommands.js')
  for (const a of ['lens', 'room', 'actor', 'unactor', 'event', 'unevent', 'view', 'acquire', 'undo', 'trail', 'clear', 'reset', 'info', 'panel']) assert.ok(c.includes("registerOmni('Drift', '" + a + "'"), a)
})
test('the Lens panel is movable and built without innerHTML', () => {
  const p = src('ui/OmniDriftPanel.js'); assert.match(p, /makePanelMovable\(root, head, 'drift'\)/); assert.match(p, /odp-handle/); assert.ok(!/innerHTML/.test(p.replace(/\/\*[\s\S]*?\*\//g, '')))
})
test('OmniSense recolours its tiles from the lens and listens for changes', () => {
  const o = src('systems/OmniSense.js'); assert.match(o, /SERVICES\.drift\?\.colorFor/); assert.match(o, /omni:drift-changed/); assert.match(o, /recolor \(\)/)
})
test('the service keeps its state in one saved key and no source has emoji-range characters', () => {
  assert.match(src('systems/OmniDrift.js'), /'omni:drift:v1'/)
  for (const f of ['utils/OmniDriftModel.js', 'systems/OmniDrift.js', 'ui/OmniDriftPanel.js']) assert.ok(!/[\u{1F000}-\u{1FFFF}\u{2600}-\u{27BF}]/u.test(src(f)), f)
})
