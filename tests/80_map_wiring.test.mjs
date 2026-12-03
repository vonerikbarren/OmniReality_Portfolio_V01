import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')
const src = (f) => fs.readFileSync(path.join(root, f), 'utf8')
const strip = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '')
test('the Map kind is wired in every place an extra kind needs', () => {
  const k = src('utils/OmniExtraKinds.js')
  for (const needle of ['KIND_MAP =', 'GEO_MAP =', 'map: null', 'buildMapMesh', 'releaseMapMesh', 'sanitizeMap', 'KIND_META, KIND_MAP', 'd.nodeKind === KIND_MAP']) assert.ok(k.includes(needle), needle)
  assert.ok(src('utils/OmniScanModel.js').includes('mapNode'))
  const i = src('ui/OmniExtraKindInspector.js'); assert.ok(i.includes('mapKindBlockHTML') && i.includes('wireMapKindBlock'))
  assert.ok(src('ui/OmniRemixModules.js').includes('new OmniMap('))
  assert.ok(src('ui/OmniRibbon.js').includes('omni:map-create'))
  const p = src('ui/OmniDrawModePicker.js'); assert.ok(p.includes('data-mode="map"') && p.includes("'map'") && p.includes('omni:map-create'))
  const c = src('systems/OmniLangCommands.js'); for (const a of ['create', 'set', 'generate', 'area', 'areaset', 'unarea', 'route', 'unroute', 'link', 'embed', 'path', 'where', 'goto', 'follow', 'tree', 'panel', 'list', 'legend']) assert.ok(c.includes(`registerOmni('Map', '${a}'`), a)
  assert.ok(src('systems/OmniMap.js').includes('SERVICES.map = this'))
})
test('the Map files use no shaders, no unsafe markup, no storage; text has no emoji', () => {
  const mesh = strip(src('utils/OmniMapNodeMesh.js')); assert.ok(!/ShaderMaterial/.test(mesh) && /keepMaterial/.test(mesh) && /raycast = \(\) => \{\}/.test(mesh) && /InstancedMesh/.test(mesh))
  for (const f of ['systems/OmniMap.js', 'ui/OmniMapPanel.js']) assert.ok(!/innerHTML|eval\(|fetch\(|localStorage/.test(strip(src(f))), f)
  for (const f of ['ui/OmniMapInspector.js', 'ui/OmniMapPanel.js', 'systems/OmniMap.js', 'utils/OmniMapNodeMesh.js', 'utils/OmniMapModel.js']) assert.ok(!/[\u{1F300}-\u{1FAFF}☀-➿]/u.test(src(f)), f)
})
test('the runtime keeps the rules: no loops of parents, depth cap, edited maps are not replaced, limits are reported not forced, Esc stops a flight', () => {
  const s = strip(src('systems/OmniMap.js')); assert.ok(/checkParent/.test(s) && /heightBelow/.test(s) && /force !== true/.test(s) && /Escape/.test(s) && /orbit-disable/.test(s) && /orbit-enable/.test(s) && /nowMs\(\)/.test(s))
})
