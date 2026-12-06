/**
 * ui/OmniLayerPanel.js (V312) - the OmniLayerPanel: a movable panel that shows every STACK of nodes (its layers, top first) and the NODES of every Time tunnel, so you can watch and change
 * the layers in one place. Per stack: name, direction, gap, alignment, flip, dissolve; per layer: select, move up / down, hide / show, take out. Time tunnels: their nodes (speed, marker,
 * link, stop) with a type colour; click one to select it and open the timeline on it. Also the small "Layers" block the Inspector shows for every node (layerBlockHTML / wireLayerBlock).
 * Built from createElement (no innerHTML in the panel); plain text, glyphs are escapes. One panel at a time. All state lives in the services (SERVICES.layers, SERVICES.timetunnel).
 */
import { SERVICES } from '../utils/OmniExtraKinds.js'
import * as L from '../utils/OmniLayerModel.js'
import * as TTM from '../utils/OmniTimeTunnelModel.js'
import { makePanelMovable } from './OmniPanelDrag.js'

let live = null
const UP = '▲', DOWN = '▼', X = '✕'
const TYPE_COLOR = { speed: '#ff9a2e', marker: '#39ff88', link: '#ff3cf0', stop: '#ff4040' }
const el = (tag, css, text) => { const e = document.createElement(tag); if (css) e.style.cssText = css; if (text !== undefined) e.textContent = text; return e }
const btn = (label, title, fn, css = '') => { const b = el('button', 'font-size:11px;padding:2px 7px;margin:0 2px 0 0;cursor:pointer;' + css, label); b.type = 'button'; b.title = title; b.addEventListener('click', (e) => { e.stopPropagation(); fn(e) }); return b }
const field = (type, value, w, onChange, attrs = {}) => { const i = el('input', 'font-size:11px;width:' + w + 'px'); i.type = type; i.value = value; Object.assign(i, attrs); i.addEventListener('change', () => onChange(i.value)); return i }
const select = (options, value, onChange) => { const s = el('select', 'font-size:11px'); for (const o of options) { const op = el('option', '', o); op.value = o; s.append(op) } s.value = value; s.addEventListener('change', () => onChange(s.value)); return s }
const selectNode = (id) => { try { window.dispatchEvent(new CustomEvent('omni:node-select-by-id', { detail: { id } })) } catch (_) { /* no window */ } }
const labelOf = (id) => { const d = SERVICES.layers?.omniNode?.getNodeData?.(id); return (d?.label || id) + (d?.nodeKind ? '  (' + d.nodeKind.replace(/Node$/, '') + ')' : '') }
export function closeLayerPanel () { if (live) { live.close(); live = null } }
export const layerPanelOpen = () => !!live

export function openLayerPanel (svc) {
  closeLayerPanel(); if (typeof document === 'undefined') return null
  const root = el('div', 'position:fixed;right:12px;top:84px;width:min(400px,96vw);max-height:72vh;z-index:9000;background:rgba(12,16,26,.95);color:#e8eefc;border:1px solid #3b4b72;border-radius:8px;padding:8px;font:11px system-ui,sans-serif;box-sizing:border-box;display:flex;flex-direction:column')
  root.id = 'omni-layer-panel'
  const head = el('div', 'display:flex;align-items:center;gap:6px;margin-bottom:6px'); head.dataset.testid = 'olp-handle'
  const title = el('div', 'flex:1;font-weight:600', 'Layers'); const modeB = btn('Stack mode: off', 'While on, every node you create lands on top of the selected node', () => svc.mode(), ''); modeB.dataset.testid = 'olp-mode'
  head.append(title, modeB, btn('Close', 'Close the layer panel', () => closeLayerPanel()))
  const body = el('div', 'overflow:auto;flex:1;min-height:40px'); body.dataset.testid = 'olp-body'
  const msgBox = el('div', 'color:#ffb36b;min-height:14px;margin-top:4px'); msgBox.dataset.testid = 'olp-msg'
  root.append(head, body, msgBox)
  const msg = (m) => { msgBox.textContent = m || '' }
  const run = (r) => { msg(r && r.ok === false ? r.error : ''); draw(true); return r }
  let lastSig = ''

  function stackBlock (s) {
    const box = el('div', 'border:1px solid #2a3556;border-radius:6px;padding:6px;margin-bottom:8px'); box.dataset.stackId = s.id
    const top = el('div', 'display:flex;flex-wrap:wrap;align-items:center;gap:4px;margin-bottom:4px')
    top.append(field('text', s.name, 90, v => run(svc.set(s.id, { name: v })), { maxLength: 24, placeholder: s.id, title: 'Name of the stack' }), select(L.DIRS, s.dir, v => run(svc.set(s.id, { dir: v }))), el('span', '', 'gap'), field('number', String(s.gap), 46, v => run(svc.set(s.id, { gap: Number(v) })), { min: 0, max: L.LIMITS.gapMax, step: 0.1 }), select(L.ALIGNS, s.align, v => run(svc.set(s.id, { align: v }))), btn('Flip', 'Reverse the order of the layers', () => run(svc.flip(s.id))), btn('Dissolve', 'Release the nodes; they stay where they are', () => run(svc.dissolve(s.id))))
    box.append(top)
    const selId = svc.omniNode?.getSelectedId?.() ?? ''
    for (const id of s.members.slice().reverse()) {   // top layer first
      const i = s.members.indexOf(id); const hidden = svc.isHidden(id)
      const row = el('div', 'display:flex;align-items:center;gap:3px;padding:2px 3px;border-radius:4px;cursor:pointer;' + (id === selId ? 'background:#1d3a66;' : '') + (hidden ? 'opacity:.55;' : '')); row.dataset.nodeId = id; row.title = 'Select this node'
      row.addEventListener('click', () => selectNode(id))
      row.append(el('span', 'width:18px;opacity:.7', String(i + 1)), el('span', 'flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap', labelOf(id) + (i === 0 ? '  [base]' : '')),
        btn(UP, 'Move up the stack', () => run(svc.move(id, 1))), btn(DOWN, 'Move down the stack', () => run(svc.move(id, -1))), btn(hidden ? 'Show' : 'Hide', 'Show or hide this layer', () => run(svc.hide(id, !hidden))), btn(X, 'Take it out of the stack (it stays where it is)', () => run(svc.remove(id))))
      box.append(row)
    }
    const add = el('div', 'margin-top:4px'); add.append(btn('Add selected on top', 'Put the node you have selected on top of this stack', () => { const cur = svc.omniNode?.getSelectedId?.(); run(cur ? svc.add(s.id, cur) : { ok: false, error: 'Select a node in the scene first.' }) })); box.append(add)
    return box
  }
  function tunnelBlock (tt, tid) {
    const t = tt.get(tid); const box = el('div', 'border:1px solid #2a3556;border-radius:6px;padding:6px;margin-bottom:8px'); box.dataset.tunnelId = tid
    const top = el('div', 'display:flex;flex-wrap:wrap;align-items:center;gap:4px;margin-bottom:4px'); top.append(el('span', 'flex:1;font-weight:600', t.name + '  (' + t.clock.spanHours + ' h)'), btn('Timeline', 'Open the timeline panel', () => run(tt.openPanel(tid))))
    for (const ty of ['marker', 'stop', 'link']) top.append(btn('+ ' + ty, 'Add a ' + ty + ' node at the playhead', () => { const h = tt.now(tid)?.hour ?? 0; const r = tt.addNode(tid, { type: ty, hour: Math.round(h * 4) / 4 }); if (r.ok) { tt.selectNode(tid, r.nodeId); tt.openPanel(tid, { select: r.nodeId }) } run(r) }))
    box.append(top)
    const sel = tt.selectedNode(tid)
    for (const n of tt.nodes(tid)) {
      const row = el('div', 'display:flex;align-items:center;gap:6px;padding:2px 3px;border-radius:4px;cursor:pointer;' + (n.id === sel ? 'background:#1d3a66;' : '')); row.dataset.nodeId = n.id; row.dataset.nodeType = n.type; row.title = 'Select this node and open the timeline on it'
      row.addEventListener('click', () => { tt.selectNode(tid, n.id); run(tt.openPanel(tid, { select: n.id })) })
      const dot = el('span', 'width:10px;height:10px;border-radius:' + (n.type === 'speed' || n.type === 'marker' ? '50%' : '2px') + ';background:' + (TYPE_COLOR[n.type] ?? '#b8c0cc')); row.append(dot, el('span', 'flex:1', TTM.describeNode(n)), btn(X, 'Delete this node', () => run(tt.removeNode(tid, n.id))))
      box.append(row)
    }
    if (!tt.nodes(tid).length) box.append(el('div', 'opacity:.7', 'No nodes yet.'))
    return box
  }
  function draw (force) {
    const tt = SERVICES.timetunnel; const stacks = svc.stacks(); const tunnels = tt?.list?.() ?? []; const selId = svc.omniNode?.getSelectedId?.() ?? ''
    const sig = JSON.stringify([stacks, stacks.flatMap(s => s.members.map(m => svc.isHidden(m))), selId, tunnels.map(t => [t, tt.get(t)?.name, tt.nodes(t), tt.selectedNode(t)]), svc.stackMode])
    modeB.textContent = 'Stack mode: ' + (svc.stackMode ? 'ON' : 'off'); modeB.style.background = svc.stackMode ? '#2d6a3a' : ''
    if (!force && sig === lastSig) return; lastSig = sig; body.replaceChildren()
    const intro = el('div', 'display:flex;flex-wrap:wrap;gap:4px;align-items:center;margin-bottom:6px'); intro.append(btn('Start a stack with selected', 'Make a stack whose base is the node you have selected', () => { const cur = selId; run(cur ? svc.create([cur]) : { ok: false, error: 'Select a node in the scene first.' }) }), el('span', 'opacity:.75', svc.stackMode ? 'New nodes land on top of the selected node.' : 'Turn Stack mode on to build by creating nodes.'))
    body.append(intro)
    body.append(el('div', 'font-weight:600;margin:4px 0', 'Stacks (' + stacks.length + ')'))
    if (!stacks.length) body.append(el('div', 'opacity:.7;margin-bottom:8px', 'No stacks yet. Select a node, turn on Stack mode and create another, or use Start a stack.'))
    for (const s of stacks) body.append(stackBlock(s))
    body.append(el('div', 'font-weight:600;margin:4px 0', 'Time tunnel nodes (' + tunnels.length + ' tunnel' + (tunnels.length === 1 ? '' : 's') + ')'))
    if (!tunnels.length) body.append(el('div', 'opacity:.7', 'No Time tunnels in the scene.'))
    for (const tid of tunnels) body.append(tunnelBlock(tt, tid))
  }
  const on = () => draw(false); const evs = ['omni:layers-changed', 'omni:node-selected', 'omni:timetunnel-changed', 'omni:stack-mode-changed']; for (const e of evs) window.addEventListener(e, on)
  document.body.appendChild(root); const mover = makePanelMovable(root, head, 'layers'); draw(true); const timer = setInterval(on, 500)
  live = { root, close () { clearInterval(timer); for (const e of evs) window.removeEventListener(e, on); mover.destroy(); root.remove() } }; return root
}

// ── the small block the Inspector shows for every node ──
const esc = (t) => String(t ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))
function layerText (data) {
  const svc = SERVICES.layers; if (!svc) return { text: 'The Layers module is not running.', can: false }
  if (!L.stackable(data?.nodeKind ?? '')) return { text: 'Cannot be stacked: ' + L.whyNot(data.nodeKind) + '.', can: false }
  const s = svc.stackOf(data.id); if (!s) return { text: 'Not in a stack.' + (svc.stackMode ? ' Stack mode is on.' : ''), can: true, stacked: false }
  const i = s.members.indexOf(data.id); return { text: 'Layer ' + (i + 1) + ' of ' + s.members.length + ' in "' + (s.name || s.id) + '" (' + s.dir + ', gap ' + s.gap + ')' + (i === 0 ? ', the base' : ''), can: true, stacked: true }
}
export function layerBlockHTML (data) {
  if (!data?.id || data.isGroupNode) return ''
  const t = layerText(data)
  return `<div class="oi-custom-section" id="oi-custom-layers" data-node-id="${esc(data.id)}"><div class="oi-custom-title">☰ Layers</div><div style="font-size:10px;opacity:.85;margin:2px 0" data-testid="oil-text">${esc(t.text)}</div><div style="margin:4px 0"><button class="oi-btn-small" data-oil-act="panel">Open OmniLayerPanel</button>${t.can && !t.stacked ? ' <button class="oi-btn-small" data-oil-act="start">Start a stack here</button>' : ''}${t.stacked ? ' <button class="oi-btn-small" data-oil-act="out">Take out of stack</button>' : ''} <button class="oi-btn-small" data-oil-act="mode">Stack mode</button></div><div style="font-size:10px;opacity:.8" data-testid="oil-msg"></div></div>`
}
export function wireLayerBlock (root, data) {
  const sec = root.querySelector?.('#oi-custom-layers'); if (!sec || sec.dataset.wired === '1') return; sec.dataset.wired = '1'
  const svc = () => SERVICES.layers; const msg = (m) => { const e = sec.querySelector('[data-testid="oil-msg"]'); if (e) e.textContent = m || '' }
  sec.addEventListener('click', (e) => {
    const b = e.target.closest?.('button'); if (!b || !svc()) return; const a = b.dataset.oilAct; let r
    if (a === 'panel') r = svc().openPanel(); else if (a === 'mode') r = svc().mode(); else if (a === 'start') r = svc().create([data.id]); else if (a === 'out') r = svc().remove(data.id)
    msg(r && r.ok === false ? r.error : ''); const t = layerText(data); const el2 = sec.querySelector('[data-testid="oil-text"]'); if (el2) el2.textContent = t.text
  })
  window.addEventListener('omni:layers-changed', () => { if (!sec.isConnected) return; const el2 = sec.querySelector('[data-testid="oil-text"]'); if (el2) el2.textContent = layerText(data).text })
}
