import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { execFileSync } from 'node:child_process'
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')
const src = (f) => fs.readFileSync(path.join(root, f), 'utf8')
const strip = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '')
test('the Data kind is wired in every place an extra kind needs', () => {
  const k = src('utils/OmniExtraKinds.js')
  for (const needle of ['KIND_DATA =', 'GEO_DATA =', 'datasets: null', 'buildDataMesh', 'releaseDataMesh', 'sanitizeDataset', 'KIND_STOREFRONT, KIND_DATA', 'd.nodeKind === KIND_DATA']) assert.ok(k.includes(needle), needle)
  assert.ok(src('utils/OmniScanModel.js').includes('dataNode'))
  const i = src('ui/OmniExtraKindInspector.js'); assert.ok(i.includes('dataKindBlockHTML') && i.includes('wireDataKindBlock'))
  assert.ok(src('ui/OmniRemixModules.js').includes('new OmniDatasets('))
  assert.ok(src('ui/OmniRibbon.js').includes('omni:data-create'))
  const p = src('ui/OmniDrawModePicker.js'); assert.ok(p.includes('data-mode="data"') && p.includes("'data'") && p.includes('omni:data-create'))
  const c = src('systems/OmniLangCommands.js'); for (const a of ['create', 'set', 'import', 'export', 'cell', 'row', 'unrow', 'col', 'uncol', 'rename', 'stats', 'query', 'group', 'correlate', 'source', 'place', 'info', 'list', 'samples']) assert.ok(c.includes(`registerOmni('Data', '${a}'`), a)
  assert.ok(src('systems/OmniDatasets.js').includes('SERVICES.datasets = this'))
})
test('every changed file parses as a module (a redeclared name would stop the page booting)', () => {
  const tmp = fs.mkdtempSync(path.join(process.env.TMPDIR || '/tmp', 'omni-parse-'))
  try { for (const f of ['systems/OmniLangCommands.js', 'utils/OmniExtraKinds.js', 'ui/OmniExtraKindInspector.js', 'ui/OmniDrawModePicker.js', 'ui/OmniRibbon.js', 'ui/OmniRemixModules.js', 'systems/OmniStorefronts.js', 'systems/OmniDatasets.js', 'ui/OmniDataInspector.js', 'utils/OmniDataMesh.js']) { const t = path.join(tmp, path.basename(f).replace(/\.js$/, '.mjs')); fs.copyFileSync(path.join(root, f), t); execFileSync(process.execPath, ['--check', t]) } } finally { fs.rmSync(tmp, { recursive: true, force: true }) }
})
test('the Data files use no shaders, no unsafe markup, no storage; text has no emoji; the mesh only lets the pad be clicked', () => {
  const mesh = strip(src('utils/OmniDataMesh.js')); assert.ok(!/ShaderMaterial/.test(mesh) && /keepMaterial/.test(mesh) && /raycast = \(\) => \{\}/.test(mesh))
  assert.ok(!/innerHTML|eval\(|fetch\(|localStorage/.test(strip(src('systems/OmniDatasets.js'))))
  const insp = strip(src('ui/OmniDataInspector.js')); assert.ok(insp.includes('esc(') && !/eval\(|fetch\(/.test(insp))
  for (const f of ['ui/OmniDataInspector.js', 'systems/OmniDatasets.js', 'utils/OmniDataMesh.js', 'utils/OmniDataModel.js']) assert.ok(!/[\u{1F300}-\u{1FAFF}☀-➿]/u.test(src(f)), f)
})
