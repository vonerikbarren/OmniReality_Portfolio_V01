import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')
const src = (f) => fs.readFileSync(path.join(root, f), 'utf8')
test('the Take kind is wired in every place an extra kind needs', () => {
  const k = src('utils/OmniExtraKinds.js')
  for (const needle of ['KIND_TAKE =', 'GEO_TAKE =', 'expressionmode: null', 'buildTakeMesh', 'releaseTakeMesh', 'sanitizeTake', 'KIND_METRIC, KIND_TAKE', 'd.nodeKind === KIND_TAKE']) assert.ok(k.includes(needle), needle)
  assert.ok(src('utils/OmniScanModel.js').includes('takeNode'))
  const i = src('ui/OmniExtraKindInspector.js'); assert.ok(i.includes('takeKindBlockHTML') && i.includes('wireTakeKindBlock'))
  assert.ok(src('ui/OmniRemixModules.js').includes('new OmniExpressionMode('))
  assert.ok(src('ui/OmniRibbon.js').includes('omni:take-node-create'))
  const p = src('ui/OmniDrawModePicker.js'); assert.ok(p.includes('data-mode="take"') && p.includes("'take'") && p.includes('omni:take-node-create'))
  const c = src('systems/OmniLangCommands.js'); for (const a of ['create', 'key', 'unkey', 'play', 'pause', 'seek', 'speed', 'stop', 'list']) assert.ok(c.includes(`registerOmni('Take', '${a}'`), a); for (const a of ['perform', 'record', 'exit']) assert.ok(c.includes(`registerOmni('Expression', '${a}'`), a)
  const s = src('systems/OmniExpressionMode.js'); assert.ok(s.includes('SERVICES.expressionmode = this') && s.includes('omni:take-ended') && s.includes('prefers-reduced-motion'))
})
test('Expression Mode keeps Esc as the way out, never swallows typing in a field, and builds its panel without innerHTML', () => {
  const s = src('systems/OmniExpressionMode.js').replace(/\/\*[\s\S]*?\*\//g, '')
  assert.ok(/e\.code === 'Escape'/.test(s) && /typing\(e\.target\)/.test(s) && /ctrlKey \|\| e\.metaKey \|\| e\.altKey/.test(s)); assert.ok(!/innerHTML|eval\(|fetch\(|localStorage/.test(s))
})
test('replays never use the wall clock or random numbers', () => {
  const m = src('utils/OmniPerformanceModel.js').replace(/\/\*[\s\S]*?\*\//g, ''); assert.ok(!/Math\.random|Date\.now|performance\.now|new Date/.test(m)); assert.ok(!/from 'three/.test(m) && !/\bdocument\b|\bwindow\b|localStorage/.test(m))
  const r = src('systems/OmniExpressionMode.js').replace(/\/\*[\s\S]*?\*\//g, ''); const play = r.slice(r.indexOf('update (delta')); assert.ok(!/Date\.now|performance\.now/.test(play.slice(0, 1500)))
})
test('the Take text is free of emoji', () => {
  for (const f of ['ui/OmniTakeInspector.js', 'systems/OmniExpressionMode.js', 'utils/OmniTakeNodeMesh.js', 'utils/OmniPerformanceModel.js']) assert.ok(!/[\u{1F300}-\u{1FAFF}☀-➿]/u.test(src(f)), f)
})
