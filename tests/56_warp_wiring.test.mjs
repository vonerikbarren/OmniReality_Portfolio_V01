import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
const src = (p) => fs.readFileSync(new URL('../' + p, import.meta.url), 'utf8')
test('the Warp is wired: module, services, commands, reduced motion', () => {
  assert.ok(src('ui/OmniRemixModules.js').includes('new OmniWarp(')); assert.ok(src('utils/OmniExtraKinds.js').includes('warp: null'))
  for (const a of ['out', 'in', 'set']) assert.ok(src('systems/OmniLangCommands.js').includes(a === 'set' ? "registerOmni('Warp', 'set'" : "registerOmni('Warp', dir"), a)
  const s = src('systems/OmniWarp.js'); assert.ok(s.includes('prefers-reduced-motion') && s.includes("'omni:warp:v1'") && s.includes('MeshSurfaceSampler') && s.includes('omni:warp-done'))
})
