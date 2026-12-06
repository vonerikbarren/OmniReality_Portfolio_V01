import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import * as T from '../utils/OmniTimeTunnelModel.js'
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'); const src = (f) => fs.readFileSync(path.join(root, f), 'utf8')
const base = () => T.sanitizeTunnel({ clock: { spanHours: 24, keys: [{ id: 'k1', phase: 0.25, rate: 2 }] } })

test('the node types are listed with a summary each', () => {
  assert.deepEqual(T.NODE_TYPES.map(t => t.id), ['speed', 'marker', 'link', 'stop']); for (const t of T.NODE_TYPES) assert.ok(t.label && t.summary)
})
test('nodes are cleaned: unknown types, bad ids, duplicates and hours out of range', () => {
  const t = T.sanitizeTunnel({ nodes: [{ id: 'a', type: 'marker', hour: 99, label: '<i>x</i>' }, { id: 'a', type: 'stop', hour: 3 }, { id: '__proto__', type: 'stop' }, { id: 'b', type: 'speed' }, { id: 'c', type: 'link', hour: 5, link: 'n1' }, { id: 'd', type: 'marker', link: 'n1' }] })
  assert.deepEqual(t.nodes.map(n => n.id), ['d', 'c', 'a']); assert.equal(t.nodes.find(n => n.id === 'a').hour, 24); assert.ok(!/[<>]/.test(t.nodes.find(n => n.id === 'a').label)); assert.equal(t.nodes.find(n => n.id === 'd').link, '')
  assert.deepEqual(T.sanitizeTunnel(t), t); assert.equal(T.sanitizeTunnel({ nodes: Array.from({ length: 99 }, (_, i) => ({ id: 'n' + i, type: 'marker', hour: i % 24 })) }).nodes.length, T.NODE_LIMITS.nodes)
})
test('nodesOf lists the speed keys and the other nodes together, by hour', () => {
  let t = base(); t = T.addNode(t, { type: 'marker', hour: 3, label: 'Dawn' }).tunnel; t = T.addNode(t, { type: 'stop', hour: 18 }).tunnel
  assert.deepEqual(T.nodesOf(t).map(n => n.type + '@' + n.hour), ['marker@3', 'speed@6', 'stop@18']); assert.equal(T.nodeById(t, 'k1').type, 'speed'); assert.equal(T.nodeById(t, 'nope'), null)
  assert.ok(/Marker "Dawn" at 03:00/.test(T.describeNode(T.nodeById(t, 'tn1')))); assert.ok(/Speed 2x at 06:00/.test(T.describeNode(T.nodeById(t, 'k1')))); assert.ok(/3 nodes/.test(T.describeTunnel(t)))
})
test('addNode refuses speed (that is a clock key) and unknown types; ids do not repeat', () => {
  assert.equal(T.addNode(base(), { type: 'speed', hour: 1 }).ok, false); assert.equal(T.addNode(base(), { type: 'nope', hour: 1 }).ok, false)
  let t = base(); const a = T.addNode(t, { type: 'marker', hour: 1 }); t = a.tunnel; const b = T.addNode(t, { type: 'marker', hour: 2 }); assert.notEqual(a.nodeId, b.nodeId)
  t = T.removeNode(b.tunnel, a.nodeId).tunnel; assert.equal(T.addNode(t, { type: 'stop', hour: 4 }).nodeId, 'tn3'); assert.equal(T.removeNode(t, 'zz').ok, false)
})
test('setNode changes hour, label and link (link only on link nodes) and validates the link', () => {
  let t = T.addNode(base(), { type: 'link', hour: 4 }).tunnel; t = T.setNode(t, 'tn1', { hour: 9, label: 'Door', link: 'node_7' }).tunnel
  assert.deepEqual([t.nodes[0].hour, t.nodes[0].label, t.nodes[0].link], [9, 'Door', 'node_7']); assert.equal(T.setNode(t, 'tn1', { link: 'a b' }).ok, false); assert.equal(T.setNode(t, 'zz', {}).ok, false)
  let m = T.addNode(base(), { type: 'marker', hour: 2 }).tunnel; m = T.setNode(m, 'tn1', { link: 'x' }).tunnel; assert.equal(m.nodes[0].link, '')
})
test('changing a node type moves it between the clock keys and the list', () => {
  let t = base()
  let r = T.retypeNode(t, 'k1', 'marker'); assert.ok(r.ok); t = r.tunnel; assert.equal(t.clock.keys.length, 0); assert.deepEqual(t.nodes.map(n => [n.type, n.hour]), [['marker', 6]])
  r = T.retypeNode(t, r.nodeId, 'link', { link: 'n9' }); t = r.tunnel; assert.deepEqual([t.nodes[0].type, t.nodes[0].link], ['link', 'n9'])
  r = T.retypeNode(t, r.nodeId, 'speed', { rate: 3 }); assert.ok(r.ok); t = r.tunnel; assert.equal(t.nodes.length, 0); assert.deepEqual([t.clock.keys.length, t.clock.keys[0].rate, T.nodesOf(t)[0].hour], [1, 3, 6])
  assert.equal(T.retypeNode(t, 'zz', 'marker').ok, false); assert.equal(T.retypeNode(t, r.nodeId, 'bogus').ok, false); assert.equal(T.retypeNode(t, r.nodeId, 'speed').tunnel.clock.keys.length, 1)
})
test('turning a marker into a speed node at an hour that already has one is refused, not lost', () => {
  let t = base(); t = T.addNode(t, { type: 'marker', hour: 6 }).tunnel
  const r = T.retypeNode(t, 'tn1', 'speed'); assert.equal(r.ok, false); assert.equal(t.nodes.length, 1)
})
test('drawn markers cover every type; hit testing finds any node; stops are detected across the wrap', () => {
  let t = base(); t = T.addNode(t, { type: 'stop', hour: 12 }).tunnel; t = T.addNode(t, { type: 'link', hour: 18 }).tunnel
  assert.deepEqual(T.nodeMarkers(t).map(m => m.kind), ['fast', 'stop', 'link']); assert.equal(T.markers(t).length, 1)   // markers() still means the speed keys only
  const v = T.fullView(t); assert.equal(T.hitNode(t, v, 300, 600), 'tn1'); assert.equal(T.hitNode(t, v, 450, 600), 'tn2'); assert.equal(T.hitNode(t, v, 200, 600), null)
  assert.equal(T.crossed(0.4, 0.6, 12, 24), true); assert.equal(T.crossed(0.4, 0.49, 12, 24), false); assert.equal(T.crossed(0.4, 0.5, 12, 24), true); assert.equal(T.crossed(0.95, 0.05, 1, 24), true); assert.equal(T.crossed(0.95, 0.05, 12, 24), false); assert.equal(T.crossed(0.5, 0.5, 12, 24), false)
})
test('the model stays pure and the panel is movable', () => {
  const m = src('utils/OmniTimeTunnelModel.js').replace(/\/\*[\s\S]*?\*\//g, ''); assert.doesNotMatch(m, /\b(document|window|localStorage|Math\.random|Date\.now|performance)\b/)
  const p = src('ui/OmniTimeTunnelPanel.js'); assert.match(p, /makePanelMovable\(root, head, 'timetunnel'\)'?/); assert.match(p, /\+ Node/); assert.match(p, /Delete node/); assert.doesNotMatch(p, /\+ Point|Delete point/)
  const d = src('ui/OmniPanelDrag.js'); assert.match(d, /setPointerCapture/); assert.match(d, /touchAction = 'none'/); assert.match(d, /closest\?\.\('button,input,select,textarea,a,label'\)/)
})
test('the Layers service and panel are wired in', () => {
  assert.match(src('ui/OmniRemixModules.js'), /layers: base\.addModule\(new OmniLayers/); assert.match(src('systems/OmniInspector.js'), /layerBlockHTML\(data\)/); assert.match(src('systems/OmniInspector.js'), /wireLayerBlock\(body, data\)/)
  assert.match(src('ui/OmniRibbon.js'), /omni:stack-mode/); assert.match(src('ui/OmniRibbon.js'), /omni:layers-panel/); assert.match(src('ui/OmniLayerPanel.js'), /makePanelMovable\(root, head, 'layers'\)/)
})
