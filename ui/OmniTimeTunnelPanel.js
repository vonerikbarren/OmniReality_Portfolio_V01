/**
 * ui/OmniTimeTunnelPanel.js (V301) - the shared timeline panel of a TimeTunnelNode: a ruler for the clock's cycle, the NODES (V312: speed, marker, link, stop) as draggable markers, a playhead, play / pause,
 * zoom / pan / fit, click-to-seek, a rate box for the selected point, and the list of attached skies. Built from createElement (no innerHTML); one panel at a time.
 * Data: all state lives in the service (svc.get / svc.now); the panel only reads it and calls the service.
 */
import * as M from '../utils/OmniTimeTunnelModel.js'
import { makePanelMovable } from './OmniPanelDrag.js'   // V312: drag the title bar to move the panel
import { SERVICES } from '../utils/OmniExtraKinds.js'
let live = null
const TYPE_COLOR = { slow: '#3a7bff', fast: '#ff9a2e', normal: '#b8c0cc', marker: '#39ff88', link: '#ff3cf0', stop: '#ff4040' }
const el = (tag, css, text) => { const e = document.createElement(tag); if (css) e.style.cssText = css; if (text !== undefined) e.textContent = text; return e }
const btn = (label, title, fn) => { const b = el('button', 'font-size:11px;padding:3px 8px;margin:0 2px 0 0;cursor:pointer;', label); b.type = 'button'; b.title = title; b.className = 'omni-tt-btn'; b.addEventListener('click', fn); return b }
export function closeTunnelPanel () { if (live) { live.close(); live = null } }
/** the open panel's tunnel id, or '' */
export const openTunnelPanelId = () => live?.id ?? ''
export function openTunnelPanel (svc, id, o = {}) {
  closeTunnelPanel(); if (typeof document === 'undefined') return null
  const root = el('div', 'position:fixed;left:50%;bottom:12px;transform:translateX(-50%);width:min(720px,96vw);z-index:9000;background:rgba(12,16,26,.94);color:#e8eefc;border:1px solid #3b4b72;border-radius:8px;padding:8px;font:11px system-ui,sans-serif;touch-action:none;box-sizing:border-box')
  root.id = 'omni-timetunnel-panel'; root.dataset.tunnelId = id
  const head = el('div', 'display:flex;align-items:center;gap:6px;margin-bottom:6px'); const title = el('div', 'flex:1;font-weight:600', ''); title.dataset.testid = 'ottp-title'
  const timeTxt = el('div', 'font-variant-numeric:tabular-nums;opacity:.9', ''); timeTxt.dataset.testid = 'ottp-time'
  const closeB = btn('Close', 'Close the timeline', () => closeTunnelPanel()); head.append(title, timeTxt, closeB); head.dataset.testid = 'ottp-handle'
  const bar = el('div', 'display:flex;flex-wrap:wrap;gap:2px;margin-bottom:6px')
  const playB = btn('Play', 'Play or pause the tunnel clock', () => { svc.playing(id) ? svc.pause(id) : svc.play(id); tick(true) }); playB.dataset.testid = 'ottp-play'
  let view = M.fullView(svc.get(id)); let selected = svc.selectedNode?.(id) ?? ''; const pick = (nid) => { selected = nid || ''; svc.selectNode?.(id, selected) }; let drag = null; let lastSig = ''
  const zoom = (f) => { const n = svc.now(id); view = M.zoomView(view, svc.get(id), f, n?.hour); tick(true) }
  const pan = (k) => { view = M.panView(view, svc.get(id), k * (view.end - view.start)); tick(true) }
  const snapSel = el('select', 'font-size:11px'); for (const [v, l] of [['0', 'free'], ['0.25', '15 min'], ['0.5', '30 min'], ['1', '1 hour']]) { const o = el('option', '', 'snap ' + l); o.value = v; snapSel.append(o) } snapSel.value = '0.25'
  const addType = el('select', 'font-size:11px'); for (const t of M.NODE_TYPES) { const o2 = el('option', '', t.label); o2.value = t.id; o2.title = t.summary; addType.append(o2) } addType.dataset.testid = 'ottp-addtype'; addType.title = 'What kind of node to add'
  const addB = btn('+ Node', 'Add a node of the chosen type at the playhead', () => { const n = svc.now(id); const r = svc.addNode(id, { type: addType.value, hour: M.snapHour(n.hour, Number(snapSel.value)), rate: 2 }); if (r.ok) pick(r.nodeId ?? ''); msg(r.ok ? '' : r.error); tick(true) }); addB.dataset.testid = 'ottp-add'
  bar.append(playB, btn('Fit', 'Show the whole cycle', () => { view = M.fullView(svc.get(id)); tick(true) }), btn('Zoom +', 'Zoom in', () => zoom(0.5)), btn('Zoom -', 'Zoom out', () => zoom(2)), btn('<', 'Pan back', () => pan(-0.25)), btn('>', 'Pan forward', () => pan(0.25)), addType, addB, snapSel)
  const track = el('div', 'position:relative;height:64px;background:#0a0e18;border:1px solid #2a3556;border-radius:4px;overflow:hidden;cursor:crosshair'); track.dataset.testid = 'ottp-track'
  const ticksLayer = el('div', 'position:absolute;inset:0;pointer-events:none'); const markLayer = el('div', 'position:absolute;inset:0'); const head2 = el('div', 'position:absolute;top:0;bottom:0;width:2px;background:#fff;pointer-events:none'); head2.dataset.testid = 'ottp-head'
  track.append(ticksLayer, markLayer, head2)
  const sel = el('div', 'display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin-top:6px;min-height:22px'); const selTxt = el('span', 'flex:1 1 100%', '')
  const typeSel = el('select', 'font-size:11px'); for (const t of M.NODE_TYPES) { const o2 = el('option', '', t.label); o2.value = t.id; o2.title = t.summary; typeSel.append(o2) } typeSel.dataset.testid = 'ottp-type'
  const hourIn = el('input', 'width:62px'); hourIn.type = 'number'; hourIn.min = '0'; hourIn.step = '0.25'; hourIn.title = 'Hour into the cycle'; hourIn.dataset.testid = 'ottp-hour'
  const rate = el('input', 'width:60px'); rate.type = 'number'; rate.min = '0.05'; rate.max = '16'; rate.step = '0.25'; rate.dataset.testid = 'ottp-rate'; rate.title = 'Speed (1 = normal)'
  const labelIn = el('input', 'width:110px'); labelIn.type = 'text'; labelIn.maxLength = 24; labelIn.placeholder = 'label'; labelIn.dataset.testid = 'ottp-label'
  const linkIn = el('input', 'width:110px'); linkIn.type = 'text'; linkIn.placeholder = 'node id to tie here'; linkIn.dataset.testid = 'ottp-link'
  const useB = btn('Use selected', 'Use the node you have selected in the scene', () => { const cur = svc.omniNode?.getSelectedId?.(); if (cur) { linkIn.value = cur; applyEdit({ link: cur }) } else msg('Select a node in the scene first.') }); useB.dataset.testid = 'ottp-use'
  const delB = btn('Delete node', 'Remove the selected node', () => { if (selected) { const r = svc.removeNode(id, selected); msg(r.ok ? '' : r.error); pick(''); tick(true) } }); delB.dataset.testid = 'ottp-del'
  const applyEdit = (patch) => { if (!selected) return; const r = svc.setNode(id, selected, patch); if (r.ok && r.nodeId) pick(r.nodeId); msg(r.ok ? '' : r.error); tick(true) }
  typeSel.addEventListener('change', () => applyEdit({ type: typeSel.value, rate: Number(rate.value) || 1, link: linkIn.value.trim(), label: labelIn.value }))
  hourIn.addEventListener('change', () => applyEdit({ hour: Number(hourIn.value) })); rate.addEventListener('change', () => applyEdit({ rate: Number(rate.value) }))
  labelIn.addEventListener('change', () => applyEdit({ label: labelIn.value })); linkIn.addEventListener('change', () => applyEdit({ link: linkIn.value.trim() }))
  const spd = el('span', '', 'speed'); const lbl = el('span', '', 'label'); const lnk = el('span', '', 'tie to'); const hrs = el('span', '', 'hour')
  sel.append(selTxt, typeSel, hrs, hourIn, spd, rate, lbl, labelIn, lnk, linkIn, useB, delB)
  const skiesTxt = el('div', 'margin-top:6px;opacity:.85', ''); skiesTxt.dataset.testid = 'ottp-skies'; const note = el('div', 'margin-top:4px;color:#ffb36b;min-height:14px', ''); note.dataset.testid = 'ottp-msg'
  const msg = (m) => { note.textContent = m || '' }
  const nodeFor = (nid) => (nid ? M.nodeById(svc.get(id), nid) : null)
  root.append(head, bar, track, sel, skiesTxt, note)
  const W = () => Math.max(1, track.clientWidth || 600)
  const pointerHour = (e) => { const r = track.getBoundingClientRect(); return M.hourAtPixel(view, e.clientX - r.left, r.width || W()) }
  track.addEventListener('pointerdown', (e) => {
    const t = svc.get(id); if (!t) return; const r = track.getBoundingClientRect(); const hit = M.hitNode(t, view, e.clientX - r.left, r.width || W(), 10)
    if (hit) { pick(hit); drag = { id: hit }; try { track.setPointerCapture(e.pointerId) } catch (_) { /* no capture */ } tick(true); e.preventDefault(); return }
    const rs = svc.seek(id, M.snapHour(pointerHour(e), Number(snapSel.value))); msg(rs.ok ? '' : rs.error); tick(true)
  })
  track.addEventListener('pointermove', (e) => { if (!drag) return; const r = svc.moveNode(id, drag.id, M.snapHour(pointerHour(e), Number(snapSel.value))); msg(r.ok ? '' : r.error); tick(true) })
  const end = () => { drag = null }; track.addEventListener('pointerup', end); track.addEventListener('pointercancel', end)
  track.addEventListener('wheel', (e) => { e.preventDefault(); zoom(e.deltaY < 0 ? 0.8 : 1.25) }, { passive: false })
  function tick (force) {
    const t = svc.get(id); if (!t) { closeTunnelPanel(); return }
    const n = svc.now(id); title.textContent = t.name + ' (' + t.clock.spanHours + ' h cycle)'; timeTxt.textContent = n.text + (n.held ? ' held' : '') + ' x' + n.rate; playB.textContent = n.playing ? 'Pause' : 'Play'
    view = M.clampView(view, t); const w = W(); selected = svc.selectedNode?.(id) ?? selected; const sig = JSON.stringify([t.clock.keys, t.nodes, view, selected, w])
    if (force || sig !== lastSig) {
      lastSig = sig; ticksLayer.replaceChildren(); markLayer.replaceChildren()
      for (const k of M.rulerTicks(view, w)) { const x = M.pixelAtHour(view, k.hour, w); const line = el('div', 'position:absolute;top:' + (k.major ? 0 : 36) + 'px;bottom:0;width:1px;background:' + (k.major ? '#3b4b72' : '#222c48') + ';left:' + x + 'px'); const lab = el('div', 'position:absolute;top:2px;font-size:9px;opacity:.7;left:' + (x + 3) + 'px', k.label); ticksLayer.append(line, lab) }
      for (const k of M.nodeMarkers(t)) { const x = M.pixelAtHour(view, k.hour, w); if (x < -10 || x > w + 10) continue; const sq = k.type === 'stop' || k.type === 'link'; const m = el('div', 'position:absolute;top:30px;width:14px;height:14px;margin-left:-7px;border-radius:' + (k.type === 'stop' ? '2px' : k.type === 'link' ? '4px;transform:rotate(45deg)' : '50%') + ';left:' + x + 'px;background:' + (TYPE_COLOR[k.kind] ?? '#b8c0cc') + ';border:2px solid ' + (k.id === selected ? '#fff' : 'transparent') + ';cursor:grab'); void sq; m.dataset.keyId = k.id; m.dataset.nodeType = k.type; m.title = M.describeNode(nodeFor(k.id)); markLayer.append(m) }
      const cur = nodeFor(selected); selTxt.textContent = cur ? 'Selected: ' + M.describeNode(cur) : 'Click the ruler to seek. Pick a type and click + Node to add a node at the playhead; drag a node to move it.'
      if (cur) { if (document.activeElement !== typeSel) typeSel.value = cur.type; if (document.activeElement !== hourIn) hourIn.value = String(cur.hour); if (document.activeElement !== rate) rate.value = String(cur.rate); if (document.activeElement !== labelIn) labelIn.value = cur.label; if (document.activeElement !== linkIn) linkIn.value = cur.link }
      const isSpeed = cur?.type === 'speed'; rate.style.display = spd.style.display = isSpeed ? '' : 'none'; labelIn.style.display = lbl.style.display = cur && !isSpeed ? '' : 'none'; linkIn.style.display = lnk.style.display = useB.style.display = cur?.type === 'link' ? '' : 'none'
      for (const c of [typeSel, hourIn, delB]) c.disabled = !cur; for (const c of [typeSel, hourIn, rate, labelIn, linkIn]) c.style.display = cur ? (c === rate ? (isSpeed ? '' : 'none') : c === labelIn ? (!isSpeed ? '' : 'none') : c === linkIn ? (cur.type === 'link' ? '' : 'none') : '') : 'none'; hrs.style.display = cur ? '' : 'none'; delB.style.display = cur ? '' : 'none'
      const sk = svc.skies(id); skiesTxt.textContent = sk.length ? 'Attached skies: ' + sk.join(', ') : 'No skies attached (Omni TimeTunnel attach id(tunnel) sky(id)).'
    }
    head2.style.left = M.pixelAtHour(view, n.hour, w) + 'px'; head2.style.display = n.hour >= view.start && n.hour <= view.end ? '' : 'none'
  }
  document.body.appendChild(root); const mover = makePanelMovable(root, head, 'timetunnel'); if (o.select) { pick(o.select) } tick(true); const timer = setInterval(() => tick(false), 100)
  live = { id, root, close () { clearInterval(timer); mover.destroy(); root.remove() } }; return root
}
