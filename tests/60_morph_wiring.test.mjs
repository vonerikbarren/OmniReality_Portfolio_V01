import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
const src = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8')
test('the Morph kind is wired in every place an extra kind needs', () => {
  const k = src('utils/OmniExtraKinds.js')
  for (const needle of ['KIND_MORPH =', 'GEO_MORPH =', 'morph: null', 'buildMorphMesh', 'releaseMorphMesh', 'sanitizeMorph']) assert.ok(k.includes(needle), needle)
  assert.ok(/EXTRA_KINDS = \[[^\]]*KIND_MORPH/.test(k)); assert.ok(/isExtraKind[^\n]*KIND_MORPH/.test(k))
  assert.ok(src('utils/OmniScanModel.js').includes('morphNode'))
  const i = src('ui/OmniExtraKindInspector.js'); assert.equal(i.split('KIND_MORPH').length - 1, 2)
  assert.ok(src('ui/OmniRemixModules.js').includes('new OmniMorph('))
  assert.ok(src('ui/OmniRibbon.js').includes('omni:morph-node-create'))
  const p = src('ui/OmniDrawModePicker.js'); assert.ok(p.includes('data-mode="morph"') && p.includes("'morph'") && p.includes('omni:morph-node-create'))
  for (const a of ['create', 'set', 'go', 'start', 'stop', 'list']) assert.ok(src('systems/OmniLangCommands.js').includes(`registerOmni('Morph', '${a}'`), a)
  const s = src('systems/OmniMorph.js'); assert.ok(s.includes('prefers-reduced-motion') && s.includes('SERVICES.morph = this') && s.includes('omni:morph-done'))
  assert.ok(src('systems/OmniFX.js').includes("'morph'"))
})
test('the model stays pure and the Morph text is free of emoji', () => {
  const m = src('utils/OmniMorphModel.js'); assert.ok(!/from 'three/.test(m) && !/\bdocument\b|\bwindow\b|localStorage/.test(m.replace(/\/\*[\s\S]*?\*\//g, '')))
  for (const f of ['ui/OmniMorphInspector.js', 'systems/OmniMorph.js', 'utils/OmniMorphNodeMesh.js']) assert.ok(!/[\u{1F300}-\u{1FAFF}☀-➿]/u.test(src(f)), f)
})
