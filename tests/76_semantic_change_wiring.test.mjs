import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')
const src = (f) => fs.readFileSync(path.join(root, f), 'utf8')
const strip = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '')
test('the semantic change is wired: module, service key, commands', () => {
  assert.ok(src('ui/OmniRemixModules.js').includes('new OmniSemanticChange(')); assert.ok(src('utils/OmniExtraKinds.js').includes('semchange: null'))
  const c = src('systems/OmniLangCommands.js'); for (const a of ['change', 'clear', 'legend', 'quiz']) assert.ok(c.includes(`registerOmni('Semantics', '${a}'`), a)
  assert.ok(src('systems/OmniSemanticChange.js').includes('SERVICES.semchange = this'))
})
test('no shaders, no unsafe markup, no storage; the model is pure; no emoji in source', () => {
  for (const f of ['systems/OmniSemanticChange.js', 'ui/OmniSemanticPanels.js']) { const s = strip(src(f)); assert.ok(!/ShaderMaterial|innerHTML|eval\(|fetch\(|localStorage/.test(s), f) }
  const model = strip(src('utils/OmniSemanticChangeModel.js')); assert.ok(!/from 'three/.test(model) && !/\bdocument\b|\bwindow\b|localStorage|Math\.random|Date\.now|performance\./.test(model))
  for (const f of ['systems/OmniSemanticChange.js', 'ui/OmniSemanticPanels.js', 'utils/OmniSemanticChangeModel.js']) assert.ok(!/[\u{1F300}-\u{1FAFF}☀-➿]/u.test(src(f)), f)
})
test('the runtime puts everything back, caps the work, and refuses undefined faces', () => {
  const s = strip(src('systems/OmniSemanticChange.js')); assert.ok(/MAX_RIGS/.test(s) && /_faceDefined/.test(s) && /not defined yet/.test(s) && /clear \(id\)/.test(s) && /rig\.base\.scale/.test(s) && /rig\.base\.pos/.test(s))
})
