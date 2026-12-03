import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')
const src = (f) => fs.readFileSync(path.join(root, f), 'utf8')
const strip = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '')
test('the Container kind is wired in every place an extra kind needs', () => {
  const k = src('utils/OmniExtraKinds.js')
  for (const needle of ['KIND_CONTAINER =', 'GEO_CONTAINER =', 'containers: null', 'buildContainerMesh', 'releaseContainerMesh', 'sanitizeContainer', 'KIND_MAP, KIND_CONTAINER', 'd.nodeKind === KIND_CONTAINER']) assert.ok(k.includes(needle), needle)
  assert.ok(src('utils/OmniScanModel.js').includes('containerNode'))
  const i = src('ui/OmniExtraKindInspector.js'); assert.ok(i.includes('containerKindBlockHTML') && i.includes('wireContainerKindBlock'))
  assert.ok(src('ui/OmniRemixModules.js').includes('new OmniContainers('))
  assert.ok(src('ui/OmniRibbon.js').includes('omni:container-palette'))
  const p = src('ui/OmniDrawModePicker.js'); assert.ok(p.includes('data-mode="container"') && p.includes("'container'") && p.includes('omni:container-create'))
  const c = src('systems/OmniLangCommands.js'); for (const a of ['create', 'set', 'preset', 'cell', 'fill', 'door', 'child', 'move', 'unchild', 'stats', 'tree', 'probe', 'snap', 'place', 'rooms', 'palette', 'list', 'presets']) assert.ok(c.includes(`registerOmni('Container', '${a}'`), a)
  assert.ok(src('systems/OmniContainers.js').includes('SERVICES.containers = this')); assert.ok(src('systems/OmniMap.js').includes('areaSurface'))
})
test('the Container files use no shaders, no unsafe markup, no storage; text has no emoji', () => {
  const mesh = strip(src('utils/OmniContainerMesh.js')); assert.ok(!/ShaderMaterial/.test(mesh) && /keepMaterial/.test(mesh) && /raycast = \(\) => \{\}/.test(mesh) && /InstancedMesh/.test(mesh))
  for (const f of ['systems/OmniContainers.js', 'ui/OmniContainerPalette.js']) assert.ok(!/innerHTML|eval\(|fetch\(|localStorage/.test(strip(src(f))), f)
  for (const f of ['ui/OmniContainerInspector.js', 'ui/OmniContainerPalette.js', 'systems/OmniContainers.js', 'utils/OmniContainerMesh.js', 'utils/OmniContainerModel.js']) assert.ok(!/[\u{1F300}-\u{1FAFF}☀-➿]/u.test(src(f)), f)
})
test('there is no physics: nothing in the container files steps a simulation', () => {
  for (const f of ['systems/OmniContainers.js', 'utils/OmniContainerModel.js', 'utils/OmniContainerMesh.js']) assert.ok(!/gravity|velocity|rapier|cannon|ammo\b|rigidbody/i.test(strip(src(f)).replace(/\/\/.*$/gm, '')), f)
  const s = strip(src('systems/OmniContainers.js')); assert.ok(/applyPreset/.test(s) && /force !== true/.test(s) && /omni:node-position-set/.test(s))
})
