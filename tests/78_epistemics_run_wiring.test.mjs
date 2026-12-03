import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')
const src = (f) => fs.readFileSync(path.join(root, f), 'utf8')
const strip = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '')
test('the Epistemics field kind and run service are wired in every place', () => {
  const k = src('utils/OmniExtraKinds.js')
  for (const needle of ['KIND_EPI_FIELD =', 'GEO_EPI_FIELD =', 'epirun: null', 'buildFieldMesh', 'releaseFieldMesh', 'sanitizeField', 'd.nodeKind === KIND_EPI_FIELD', 'KIND_EPISTEMICS, KIND_EPI_FIELD']) assert.ok(k.includes(needle), needle)
  assert.ok(src('utils/OmniScanModel.js').includes('epistemicsField'))
  const i = src('ui/OmniExtraKindInspector.js'); assert.ok(i.includes('fieldKindBlockHTML') && i.includes('wireFieldKindBlock'))
  assert.ok(src('ui/OmniRemixModules.js').includes('new OmniEpistemicsRun('))
  assert.ok(src('ui/OmniRibbon.js').includes('omni:epifield-create'))
  const p = src('ui/OmniDrawModePicker.js'); assert.ok(p.includes('data-mode="epifield"') && p.includes("'epifield'") && p.includes('omni:epifield-create'))
  const c = src('systems/OmniLangCommands.js'); for (const a of ['run', 'field', 'pressure']) assert.ok(c.includes(`registerOmni('Epistemics', '${a}'`), a)
  assert.ok(src('systems/OmniEpistemicsRun.js').includes('SERVICES.epirun = this'))
})
test('the files use no shaders, no unsafe markup, no storage; the model is pure; text has no emoji', () => {
  assert.ok(!/ShaderMaterial/.test(strip(src('utils/OmniEpistemicsFieldMesh.js'))) && /keepMaterial/.test(src('utils/OmniEpistemicsFieldMesh.js')) && /raycast = \(\) => \{\}/.test(src('utils/OmniEpistemicsFieldMesh.js')))
  assert.ok(!/innerHTML|eval\(|fetch\(|localStorage/.test(strip(src('systems/OmniEpistemicsRun.js'))))
  const model = strip(src('utils/OmniEpistemicsRunModel.js')); assert.ok(!/from 'three/.test(model) && !/\bdocument\b|\bwindow\b|localStorage|Math\.random|Date\.now|performance\./.test(model))
  for (const f of ['ui/OmniEpistemicsFieldInspector.js', 'systems/OmniEpistemicsRun.js', 'utils/OmniEpistemicsFieldMesh.js', 'utils/OmniEpistemicsRunModel.js']) assert.ok(!/[\u{1F300}-\u{1FAFF}☀-➿]/u.test(src(f)), f)
})
test('the run makes one Documentary at the end, keeps a node limit, deletes only what it made on undo', () => {
  const s = strip(src('systems/OmniEpistemicsRun.js')); assert.ok(/'represent'/.test(s) && /maxNodes/.test(s) && /node-delete-request/.test(s) && /id !== r\.from/.test(s) && /SERVICES\.lines\?\.pulse/.test(s) && /epistemics\.derive|E\.derive/.test(s))
})
