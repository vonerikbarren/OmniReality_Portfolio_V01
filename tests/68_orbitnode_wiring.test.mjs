import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')
const src = (f) => fs.readFileSync(path.join(root, f), 'utf8')
test('the Orbit kind is wired in every place an extra kind needs', () => {
  const k = src('utils/OmniExtraKinds.js')
  for (const needle of ['KIND_ORBIT =', 'GEO_ORBIT =', 'orbitnode: null', 'buildOrbitNodeMesh', 'releaseOrbitNodeMesh', 'sanitizeOrbit', 'KIND_TAKE, KIND_ORBIT', 'd.nodeKind === KIND_ORBIT']) assert.ok(k.includes(needle), needle)
  assert.ok(src('utils/OmniScanModel.js').includes('orbitNode'))
  const i = src('ui/OmniExtraKindInspector.js'); assert.ok(i.includes('orbitKindBlockHTML') && i.includes('wireOrbitKindBlock'))
  assert.ok(src('ui/OmniRemixModules.js').includes('new OmniOrbitNode('))
  assert.ok(src('ui/OmniRibbon.js').includes('omni:orbit-node-create'))
  const p = src('ui/OmniDrawModePicker.js'); assert.ok(p.includes('data-mode="orbit"') && p.includes("'orbit'") && p.includes('omni:orbit-node-create'))
  const c = src('systems/OmniLangCommands.js'); for (const a of ['create', 'set', 'arc', 'start', 'stop', 'pause', 'list']) assert.ok(c.includes(`registerOmni('OrbitNode', '${a}'`), a)
  const s = src('systems/OmniOrbitNode.js'); assert.ok(s.includes('SERVICES.orbitnode = this') && s.includes('omni:orbit-disable') && s.includes('omni:orbit-enable') && s.includes('prefers-reduced-motion'))
})
test('riding always has a way out and gives the controls back', () => {
  const s = src('systems/OmniOrbitNode.js').replace(/\/\*[\s\S]*?\*\//g, '')
  assert.ok(/Let go \(Esc\)/.test(s) && /key === 'Escape'/.test(s)); assert.ok(/send\('omni:orbit-enable'/.test(s) && /_end\(d\.id, true\)/.test(s))
  assert.ok(!/innerHTML|eval\(|fetch\(|localStorage/.test(s)); assert.ok(!/Date\.now|performance\.now/.test(s), 'rides run on the frame delta, not the wall clock')
})
test('the ride model stays pure and the Orbit text is free of emoji', () => {
  const m = src('utils/OmniOrbitRideModel.js').replace(/\/\*[\s\S]*?\*\//g, ''); assert.ok(!/from 'three/.test(m) && !/\bdocument\b|\bwindow\b|localStorage|Math\.random|Date\.now/.test(m))
  for (const f of ['ui/OmniOrbitInspector.js', 'systems/OmniOrbitNode.js', 'utils/OmniOrbitNodeMesh.js', 'utils/OmniOrbitRideModel.js']) assert.ok(!/[\u{1F300}-\u{1FAFF}☀-➿]/u.test(src(f)), f)
})
