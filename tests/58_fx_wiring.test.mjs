import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
const src = (p) => fs.readFileSync(new URL('../' + p, import.meta.url), 'utf8')
test('the effect library is wired: module, service, commands, Rhythm one-shot, reduced motion', () => {
  assert.ok(src('ui/OmniRemixModules.js').includes('new OmniFX(')); assert.ok(src('utils/OmniExtraKinds.js').includes('fx: null'))
  const c = src('systems/OmniLangCommands.js'); assert.ok(c.includes("registerOmni('FX', 'list'") && c.includes("registerOmni('FX', 'run'"))
  const s = src('systems/OmniFX.js'); assert.ok(s.includes('prefers-reduced-motion') && s.includes('SERVICES.fx = this') && s.includes('omni:fx-done') && s.includes('oneShot') && s.includes('SERVICES.warp'))
  assert.ok(src('systems/OmniRhythm.js').includes('oneShot ('))
})
test('the model stays pure (no THREE, no DOM, no storage)', () => {
  const m = src('utils/OmniFXModel.js'); assert.ok(!/from 'three/.test(m) && !/\bdocument\b|\bwindow\b|localStorage/.test(m.replace(/\/\*[\s\S]*?\*\//g, '')))
})
