/**
 * ui/OmniTimeTunnelPanel.js (V301) - the shared timeline panel of a TimeTunnelNode: a ruler for the clock's cycle, the speed points as draggable markers, a playhead, play / pause,
 * zoom / pan / fit, click-to-seek, a rate box for the selected point, and the list of attached skies. Built from createElement (no innerHTML); one panel at a time.
 * Data: all state lives in the service (svc.get / svc.now); the panel only reads it and calls the service.
 */
import * as M from '../utils/OmniTimeTunnelModel.js'
let live = null
const el = (tag, css, text) => { const e = document.createElement(tag); if (css) e.style.cssText = css; if (text !== undefined) e.textContent = text; return e }
const btn = (label, title, fn) => { const b = el('button', 'font-size:11px;padding:3px 8px;margin:0 2px 0 0;cursor:pointer;', label); b.type = 'button'; b.title = title; b.className = 'omni-tt-btn'; b.addEventListener('click', fn); return b }
export function closeTunnelPanel () { if (live) { live.close(); live = null } }
export function openTunnelPanel (svc, id) {
  closeTunnelPanel(); if (typeof document === 'undefined') return null
  const root = el('div', 'position:fixed;left:50%;bottom:12px;transform:translateX(-50%);width:min(720px,96vw);z-index:9000;background:rgba(12,16,26,.94);color:#e8eefc;border:1px solid #3b4b72;border-radius:8px;padding:8px;font:11px system-ui,sans-serif;touch-action:none;box-sizing:border-box')
  root.id = 'omni-timetunnel-panel'; root.dataset.tunnelId = id
  const head = el('div', 'display:flex;align-items:center;gap:6px;margin-bottom:6px'); const title = el('div', 'flex:1;font-weight:600', ''); title.dataset.testid = 'ottp-title'
  const timeTxt = el('div', 'font-variant-numeric:tabular-nums;opacity:.9', ''); timeTxt.dataset.testid = 'ottp-time'
  const closeB = btn('Close', 'Close the timeline', () => closeTunnelPanel()); head.append(title, timeTxt, closeB)
  const bar = el('div', 'display:flex;flex-wrap:wrap;gap:2px;margin-bottom:6px')
  const playB = btn('Play', 'Play or pause the tunnel clock', () => { svc.playing(id) ? svc.pause(id) : svc.play(id); tick(true) }); playB.dataset.testid = 'ottp-play'
  let view = M.fullView(svc.get(id)); let selected = ''; let drag = null; let lastSig = ''
  const zoom = (f) => { const n = svc.now(id); view = M.zoomView(view, svc.get(id), f, n?.hour); tick(true) }
  const pan = (k) => { view = M.panView(view, svc.get(id), k * (view.end - view.start)); tick(true) }
  const snapSel = el('select', 'font-size:11px'); for (const [v, l] of [['0', 'free'], ['0.25', '15 min'], ['0.5', '30 min'], ['1', '1 hour']]) { const o = el('option', '', 'snap ' + l); o.value = v; snapSel.append(o) } snapSel.value = '0.25'
  const addB = btn('+ Point', 'Add a speed point at the playhead', () => { const n = svc.now(id); const r = svc.addKey(id, { hour: M.snapHour(n.hour, Number(snapSel.value)), rate: 2 }); if (r.ok) selected = r.keyId ?? ''; msg(r.ok ? '' : r.error); tick(true) }); addB.dataset.testid = 'ottp-add'
  bar.append(playB, btn('Fit', 'Show the whole cycle', () => { view = M.fullView(svc.get(id)); tick(true) }), btn('Zoom +', 'Zoom in', () => zoom(0.5)), btn('Zoom -', 'Zoom out', () => zoom(2)), btn('<', 'Pan back', () => pan(-0.25)), btn('>', 'Pan forward', () => pan(0.25)), addB, snapSel)
  const track = el('div', 'position:relative;height:64px;background:#0a0e18;border:1px solid #2a3556;border-radius:4px;overflow:hidden;cursor:crosshair'); track.dataset.testid = 'ottp-track'
  const ticksLayer = el('div', 'position:absolute;inset:0;pointer-events:none'); const markLayer = el('div', 'position:absolute;inset:0'); const head2 = el('div', 'position:absolute;top:0;bottom:0;width:2px;background:#fff;pointer-events:none'); head2.dataset.testid = 'ottp-head'
  track.append(ticksLayer, markLayer, head2)
  const sel = el('div', 'display:flex;align-items:center;gap:6px;margin-top:6px;min-height:22px'); const selTxt = el('span', 'flex:1', ''); const rate = el('input', 'width:60px'); rate.type = 'number'; rate.min = '0.05'; rate.max = '16'; rate.step = '0.25'; rate.dataset.testid = 'ottp-rate'
  const delB = btn('Delete point', 'Remove the selected speed point', () => { if (selected) { const r = svc.removeKey(id, selected); msg(r.ok ? '' : r.error); selected = ''; tick(true) } }); delB.dataset.testid = 'ottp-del'
  rate.addEventListener('change', () => { if (selected) { const r = svc.setKeyRate(id, selected, Number(rate.value)); msg(r.ok ? '' : r.error); tick(true) } })
  sel.append(selTxt, el('span', '', 'speed'), rate, delB)
  const skiesTxt = el('div', 'margin-top:6px;opacity:.85', ''); skiesTxt.dataset.testid = 'ottp-skies'; const note = el('div', 'margin-top:4px;color:#ffb36b;min-height:14px', ''); note.dataset.testid = 'ottp-msg'
  const msg = (m) => { note.textContent = m || '' }
  root.append(head, bar, track, sel, skiesTxt, note)
  const W = () => Math.max(1, track.clientWidth || 600)
  const pointerHour = (e) => { const r = track.getBoundingClientRect(); return M.hourAtPixel(view, e.clientX - r.left, r.width || W()) }
  track.addEventListener('pointerdown', (e) => {
    const t = svc.get(id); if (!t) return; const r = track.getBoundingClientRect(); const hit = M.hitMarker(t, view, e.clientX - r.left, r.width || W(), 10)
    if (hit) { selected = hit; drag = { id: hit }; try { track.setPointerCapture(e.pointerId) } catch (_) { /* no capture */ } tick(true); e.preventDefault(); return }
    const rs = svc.seek(id, M.snapHour(pointerHour(e), Number(snapSel.value))); msg(rs.ok ? '' : rs.error); tick(true)
  })
  track.addEventListener('pointermove', (e) => { if (!drag) return; const r = svc.moveKey(id, drag.id, M.snapHour(pointerHour(e), Number(snapSel.value))); msg(r.ok ? '' : r.error); tick(true) })
  const end = () => { drag = null }; track.addEventListener('pointerup', end); track.addEventListener('pointercancel', end)
  track.addEventListener('wheel', (e) => { e.preventDefault(); zoom(e.deltaY < 0 ? 0.8 : 1.25) }, { passive: false })
  function tick (force) {
    const t = svc.get(id); if (!t) { closeTunnelPanel(); return }
    const n = svc.now(id); title.textContent = t.name + ' (' + t.clock.spanHours + ' h cycle)'; timeTxt.textContent = n.text + (n.held ? ' held' : '') + ' x' + n.rate; playB.textContent = n.playing ? 'Pause' : 'Play'
    view = M.clampView(view, t); const w = W(); const sig = JSON.stringify([t.clock.keys, view, selected, w])
    if (force || sig !== lastSig) {
      lastSig = sig; ticksLayer.replaceChildren(); markLayer.replaceChildren()
      for (const k of M.rulerTicks(view, w)) { const x = M.pixelAtHour(view, k.hour, w); const line = el('div', 'position:absolute;top:' + (k.major ? 0 : 36) + 'px;bottom:0;width:1px;background:' + (k.major ? '#3b4b72' : '#222c48') + ';left:' + x + 'px'); const lab = el('div', 'position:absolute;top:2px;font-size:9px;opacity:.7;left:' + (x + 3) + 'px', k.label); ticksLayer.append(line, lab) }
      for (const k of M.markers(t)) { const x = M.pixelAtHour(view, k.hour, w); if (x < -10 || x > w + 10) continue; const m = el('div', 'position:absolute;top:30px;width:14px;height:14px;margin-left:-7px;border-radius:50%;left:' + x + 'px;background:' + (k.kind === 'slow' ? '#3a7bff' : k.kind === 'fast' ? '#ff9a2e' : '#b8c0cc') + ';border:2px solid ' + (k.id === selected ? '#fff' : 'transparent') + ';cursor:grab'); m.dataset.keyId = k.id; m.title = M.tickLabel(k.hour) + ' on: ' + k.rate + 'x'; markLayer.append(m) }
      const key = t.clock.keys.find(k => k.id === selected); selTxt.textContent = key ? 'Selected: ' + M.tickLabel(key.phase * t.clock.spanHours) + ' on, ' + key.rate + 'x' : 'Click the ruler to seek. Click + Point to add a speed point, drag it to move it.'
      if (key && document.activeElement !== rate) rate.value = String(key.rate); rate.disabled = !key; delB.disabled = !key
      const sk = svc.skies(id); skiesTxt.textContent = sk.length ? 'Attached skies: ' + sk.join(', ') : 'No skies attached (Omni TimeTunnel attach id(tunnel) sky(id)).'
    }
    head2.style.left = M.pixelAtHour(view, n.hour, w) + 'px'; head2.style.display = n.hour >= view.start && n.hour <= view.end ? '' : 'none'
  }
  document.body.appendChild(root); tick(true); const timer = setInterval(() => tick(false), 100)
  live = { id, root, close () { clearInterval(timer); root.remove() } }; return root
}
