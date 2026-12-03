import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { sanitizeSky } from '../utils/OmniSkyModel.js'
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')
const src = (f) => fs.readFileSync(path.join(root, f), 'utf8')
test('the Time tunnel kind is wired in every place an extra kind needs', () => {
  const k = src('utils/OmniExtraKinds.js')
  for (const needle of ['KIND_TUNNEL =', 'GEO_TUNNEL =', 'timetunnel: null', 'buildTunnelMesh', 'releaseTunnelMesh', 'sanitizeTunnel', 'KIND_SKY, KIND_TUNNEL', 'd.nodeKind === KIND_TUNNEL']) assert.ok(k.includes(needle), needle)
  assert.ok(src('utils/OmniScanModel.js').includes('timeTunnelNode'))
  const i = src('ui/OmniExtraKindInspector.js'); assert.ok(i.includes('tunnelKindBlockHTML') && i.includes('wireTunnelKindBlock'))
  assert.ok(src('ui/OmniRemixModules.js').includes('new OmniTimeTunnel('))
  assert.ok(src('ui/OmniRibbon.js').includes('omni:timetunnel-create'))
  const p = src('ui/OmniDrawModePicker.js'); assert.ok(p.includes('data-mode="timetunnel"') && p.includes("'timetunnel'") && p.includes('omni:timetunnel-create'))
  const c = src('systems/OmniLangCommands.js'); for (const a of ['create', 'set', 'key', 'unkey', 'play', 'pause', 'seek', 'attach', 'detach', 'now', 'panel', 'list']) assert.ok(c.includes(`registerOmni('TimeTunnel', '${a}'`), a)
  assert.ok(src('systems/OmniTimeTunnel.js').includes('SERVICES.timetunnel = this'))
})
test('the tunnel uses no shaders and keeps its own material; the panel builds from DOM nodes', () => {
  const m = src('utils/OmniTimeTunnelMesh.js').replace(/\/\*[\s\S]*?\*\//g, ''); assert.ok(!/ShaderMaterial/.test(m) && /keepMaterial/.test(m))
  for (const f of ['systems/OmniTimeTunnel.js', 'ui/OmniTimeTunnelPanel.js']) { const s = src(f).replace(/\/\*[\s\S]*?\*\//g, ''); assert.ok(!/innerHTML|eval\(|fetch\(|localStorage/.test(s), f) }
  const model = src('utils/OmniTimeTunnelModel.js').replace(/\/\*[\s\S]*?\*\//g, ''); assert.ok(!/from 'three/.test(model) && !/\bdocument\b|\bwindow\b|localStorage|Math\.random|Date\.now|performance\./.test(model))
  for (const f of ['ui/OmniTimeTunnelInspector.js', 'ui/OmniTimeTunnelPanel.js', 'systems/OmniTimeTunnel.js', 'utils/OmniTimeTunnelMesh.js', 'utils/OmniTimeTunnelModel.js']) assert.ok(!/[\u{1F300}-\u{1FAFF}☀-➿]/u.test(src(f)), f)
})
test('a sky may name a tunnel, and a hostile name is dropped', () => {
  assert.equal(sanitizeSky({ tunnel: 'tun-1' }).tunnel, 'tun-1'); for (const bad of ['__proto__', 'a b', '', 5, null, 'x'.repeat(70), 'a)\nb']) assert.equal(sanitizeSky({ tunnel: bad }).tunnel, '', String(bad)); const s = sanitizeSky({ tunnel: 'z' }); assert.deepEqual(sanitizeSky(s), s)
  assert.equal(sanitizeSky({}).tunnel, '')
})
