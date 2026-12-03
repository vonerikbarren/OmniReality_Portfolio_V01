import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')
const src = (f) => fs.readFileSync(path.join(root, f), 'utf8')
const strip = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '')
test('the Meta kind is wired in every place an extra kind needs', () => {
  const k = src('utils/OmniExtraKinds.js')
  for (const needle of ['KIND_META =', 'GEO_META =', 'meta: null', 'buildMetaMesh', 'releaseMetaMesh', 'sanitizeMeta', 'KIND_TUNNEL, KIND_META', 'd.nodeKind === KIND_META']) assert.ok(k.includes(needle), needle)
  assert.ok(src('utils/OmniScanModel.js').includes('metaNode'))
  const i = src('ui/OmniExtraKindInspector.js'); assert.ok(i.includes('metaKindBlockHTML') && i.includes('wireMetaKindBlock'))
  assert.ok(src('ui/OmniRemixModules.js').includes('new OmniMeta('))
  assert.ok(src('ui/OmniRibbon.js').includes('omni:meta-node-create'))
  const p = src('ui/OmniDrawModePicker.js'); assert.ok(p.includes('data-mode="meta"') && p.includes("'meta'") && p.includes('omni:meta-node-create'))
  const c = src('systems/OmniLangCommands.js'); for (const a of ['create', 'set', 'layer', 'layerset', 'unlayer', 'key', 'unkey', 'play', 'pause', 'stop', 'seek', 'now', 'panel', 'list']) assert.ok(c.includes(`registerOmni('Meta', '${a}'`), a)
  assert.ok(src('systems/OmniMeta.js').includes('SERVICES.meta = this'))
})
test('the Meta files use no shaders, no unsafe markup, no storage; the model is pure; text has no emoji', () => {
  assert.ok(!/ShaderMaterial/.test(strip(src('utils/OmniMetaNodeMesh.js'))) && /keepMaterial/.test(src('utils/OmniMetaNodeMesh.js')))
  for (const f of ['systems/OmniMeta.js', 'ui/OmniMetaPanel.js']) assert.ok(!/innerHTML|eval\(|fetch\(|localStorage/.test(strip(src(f))), f)
  const model = strip(src('utils/OmniMetaModel.js')); assert.ok(!/from 'three/.test(model) && !/\bdocument\b|\bwindow\b|localStorage|Math\.random|Date\.now|performance\./.test(model))
  for (const f of ['ui/OmniMetaInspector.js', 'ui/OmniMetaPanel.js', 'systems/OmniMeta.js', 'utils/OmniMetaNodeMesh.js', 'utils/OmniMetaModel.js']) assert.ok(!/[\u{1F300}-\u{1FAFF}☀-➿]/u.test(src(f)), f)
})
test('the runtime refuses cycles and depth through the model, and puts things back on stop', () => {
  const s = strip(src('systems/OmniMeta.js')); assert.ok(/checkChild/.test(s) && /restore/.test(s) && /orbit-disable/.test(s) && /orbit-enable/.test(s) && /Escape/.test(s) && /MAX_RUNS/.test(s))
})
