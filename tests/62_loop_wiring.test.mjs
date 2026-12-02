import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')
const src = (f) => fs.readFileSync(path.join(root, f), 'utf8')

test('the Loop kind is wired in every place an extra kind needs', () => {
  const k = src('utils/OmniExtraKinds.js')
  for (const needle of ['KIND_LOOP =', 'GEO_LOOP =', 'loop: null', 'buildLoopMesh', 'releaseLoopMesh', 'sanitizeLoop', 'KIND_LOOP, KIND_METRIC', 'd.nodeKind === KIND_LOOP']) assert.ok(k.includes(needle), needle)
  assert.ok(src('utils/OmniScanModel.js').includes('loopNode'))
  const i = src('ui/OmniExtraKindInspector.js'); assert.ok(i.includes('loopKindBlockHTML') && i.includes('wireLoopKindBlock'))
  assert.ok(src('ui/OmniRemixModules.js').includes('new OmniLoop('))
  assert.ok(src('ui/OmniRibbon.js').includes('omni:loop-node-create'))
  const p = src('ui/OmniDrawModePicker.js'); assert.ok(p.includes('data-mode="loop"') && p.includes("'loop'") && p.includes('omni:loop-node-create'))
  for (const a of ['create', 'set', 'step', 'preview', 'run', 'list', 'export']) assert.ok(src('systems/OmniLangCommands.js').includes(`registerOmni('Loop', '${a}'`), a)
  const s = src('systems/OmniLoop.js'); assert.ok(s.includes('SERVICES.loop = this') && s.includes('runOmniLine') && s.includes('omni:loop-ran'))
})
test('the runner never runs a preview and keeps every run on a receipt', () => {
  const s = src('systems/OmniLoop.js')
  assert.ok(/if \(l\.preview && !confirm\) return/.test(s), 'preview-first guard')
  assert.ok(s.includes('_keep(id, receipt)'))
  assert.ok(!/\beval\(|new Function|innerHTML/.test(s))
})
test('the model stays pure and the Loop text is free of emoji', () => {
  const m = src('utils/OmniLoopModel.js'); assert.ok(!/from 'three/.test(m) && !/\bdocument\b|\bwindow\b|localStorage/.test(m.replace(/\/\*[\s\S]*?\*\//g, '')))
  for (const f of ['ui/OmniLoopInspector.js', 'systems/OmniLoop.js', 'utils/OmniLoopNodeMesh.js', 'utils/OmniLoopModel.js']) assert.ok(!/[\u{1F300}-\u{1FAFF}☀-➿]/u.test(src(f)), f)
})
