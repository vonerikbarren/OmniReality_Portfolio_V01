import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')
const src = (f) => fs.readFileSync(path.join(root, f), 'utf8')
test('the Sky kind is wired in every place an extra kind needs', () => {
  const k = src('utils/OmniExtraKinds.js')
  for (const needle of ['KIND_SKY =', 'GEO_SKY =', 'skybox: null', 'buildSkyMesh', 'releaseSkyMesh', 'sanitizeSky', 'KIND_ORBIT, KIND_SKY', 'd.nodeKind === KIND_SKY']) assert.ok(k.includes(needle), needle)
  assert.ok(src('utils/OmniScanModel.js').includes('skyNode'))
  const i = src('ui/OmniExtraKindInspector.js'); assert.ok(i.includes('skyKindBlockHTML') && i.includes('wireSkyKindBlock'))
  assert.ok(src('ui/OmniRemixModules.js').includes('new OmniSkybox('))
  assert.ok(src('ui/OmniRibbon.js').includes('omni:sky-node-create'))
  const p = src('ui/OmniDrawModePicker.js'); assert.ok(p.includes('data-mode="sky"') && p.includes("'sky'") && p.includes('omni:sky-node-create'))
  const c = src('systems/OmniLangCommands.js'); for (const a of ['create', 'set', 'key', 'unkey', 'now', 'list']) assert.ok(c.includes(`registerOmni('Sky', '${a}'`), a)
  assert.ok(src('systems/OmniSkybox.js').includes('SERVICES.skybox = this'))
})
test('the sky uses no shaders, keeps its light in the scene, and never blocks clicks from inside', () => {
  const m = src('utils/OmniSkyNodeMesh.js').replace(/\/\*[\s\S]*?\*\//g, ''); assert.ok(!/ShaderMaterial/.test(m)); assert.ok(/keepMaterial/.test(m) && /keepMaterial/.test(src('systems/OmniInspector.js')), 'the Inspector leaves the sky material alone'); assert.ok(/DoubleSide/.test(m) && /if \(inside\) return/.test(m)); assert.ok(!/light\.visible/.test(m) && !/light\.visible/.test(src('systems/OmniSkybox.js')), 'intensity, not visibility, so no shader recompiles')
  const s = src('systems/OmniSkybox.js').replace(/\/\*[\s\S]*?\*\//g, ''); assert.ok(/lightBudget/.test(s) && /stepFade/.test(s)); assert.ok(!/innerHTML|eval\(|fetch\(|localStorage/.test(s))
})
test('the model stays pure and the Sky text is free of emoji', () => {
  const m = src('utils/OmniSkyModel.js').replace(/\/\*[\s\S]*?\*\//g, ''); assert.ok(!/from 'three/.test(m) && !/\bdocument\b|\bwindow\b|localStorage|Math\.random|Date\.now|performance\./.test(m))
  for (const f of ['ui/OmniSkyInspector.js', 'systems/OmniSkybox.js', 'utils/OmniSkyNodeMesh.js', 'utils/OmniSkyModel.js']) assert.ok(!/[\u{1F300}-\u{1FAFF}☀-➿]/u.test(src(f)), f)
})
