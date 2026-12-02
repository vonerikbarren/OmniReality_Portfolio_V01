import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')
const src = (f) => fs.readFileSync(path.join(root, f), 'utf8')
test('the Metric kind is wired in every place an extra kind needs', () => {
  const k = src('utils/OmniExtraKinds.js')
  for (const needle of ['KIND_METRIC =', 'GEO_METRIC =', 'monitor: null', 'buildMetricMesh', 'releaseMetricMesh', 'sanitizeMetric', 'KIND_LOOP, KIND_METRIC', 'd.nodeKind === KIND_METRIC']) assert.ok(k.includes(needle), needle)
  assert.ok(src('utils/OmniScanModel.js').includes('metricNode'))
  const i = src('ui/OmniExtraKindInspector.js'); assert.ok(i.includes('metricKindBlockHTML') && i.includes('wireMetricKindBlock'))
  assert.ok(src('ui/OmniRemixModules.js').includes('new OmniMonitor('))
  assert.ok(src('ui/OmniRibbon.js').includes('omni:metric-node-create'))
  const p = src('ui/OmniDrawModePicker.js'); assert.ok(p.includes('data-mode="metric"') && p.includes("'metric'") && p.includes('omni:metric-node-create'))
  const c = src('systems/OmniLangCommands.js'); for (const a of ['create', 'set', 'list']) assert.ok(c.includes(`registerOmni('Metric', '${a}'`), a); for (const a of ['read', 'hud']) assert.ok(c.includes(`registerOmni('Monitor', '${a}'`), a)
  const s = src('systems/OmniMonitor.js'); assert.ok(s.includes('SERVICES.monitor = this') && s.includes('omni:metric-changed'))
})
test('the monitor reads only the device, sends nothing out, and builds its HUD without innerHTML', () => {
  const s = src('systems/OmniMonitor.js').replace(/\/\*[\s\S]*?\*\//g, '')
  assert.ok(!/fetch\(|XMLHttpRequest|WebSocket|sendBeacon|localStorage|innerHTML|eval\(/.test(s))
})
test('the model stays pure and the Metric text is free of emoji', () => {
  const m = src('utils/OmniMetricModel.js'); assert.ok(!/from 'three/.test(m) && !/\bdocument\b|\bwindow\b|localStorage|performance\./.test(m.replace(/\/\*[\s\S]*?\*\//g, '')))
  for (const f of ['ui/OmniMetricInspector.js', 'systems/OmniMonitor.js', 'utils/OmniMetricNodeMesh.js', 'utils/OmniMetricModel.js']) assert.ok(!/[\u{1F300}-\u{1FAFF}☀-➿]/u.test(src(f)), f)
})
