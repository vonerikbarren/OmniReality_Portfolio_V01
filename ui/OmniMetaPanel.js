/**
 * ui/OmniMetaPanel.js (V302) - the timeline panel of an OmniMetaNode: one row per layer (a bar from start to end), a row of camera keys, key markers, a playhead, play / pause / stop and
 * click-to-seek. Built from createElement (no innerHTML); one panel at a time. Reads the service only; edits go through the Inspector or Omni Meta commands.
 */
import * as M from '../utils/OmniMetaModel.js'
let live = null
const el = (tag, css, text) => { const e = document.createElement(tag); if (css) e.style.cssText = css; if (text !== undefined) e.textContent = text; return e }
const btn = (label, title, fn) => { const b = el('button', 'font-size:11px;padding:3px 8px;margin:0 2px 0 0;cursor:pointer;', label); b.type = 'button'; b.title = title; b.addEventListener('click', fn); return b }
const COLORS = { node: '#4aa3ff', text: '#e8c14a', meta: '#b07cff' }
export function closeMetaPanel () { if (live) { live.close(); live = null } }
export function openMetaPanel (svc, id) {
  closeMetaPanel(); if (typeof document === 'undefined') return null
  const root = el('div', 'position:fixed;left:50%;bottom:12px;transform:translateX(-50%);width:min(760px,96vw);max-height:60vh;overflow:auto;z-index:9000;background:rgba(12,16,26,.94);color:#e8eefc;border:1px solid #3b4b72;border-radius:8px;padding:8px;font:11px system-ui,sans-serif;touch-action:none;box-sizing:border-box')
  root.id = 'omni-meta-panel'; root.dataset.metaId = id
  const head = el('div', 'display:flex;align-items:center;gap:6px;margin-bottom:6px'); const title = el('div', 'flex:1;font-weight:600', ''); title.dataset.testid = 'ompp-title'; const timeTxt = el('div', 'font-variant-numeric:tabular-nums;opacity:.9', ''); timeTxt.dataset.testid = 'ompp-time'
  head.append(title, timeTxt, btn('Close', 'Close the timeline', () => closeMetaPanel()))
  const bar = el('div', 'display:flex;gap:2px;margin-bottom:6px'); const playB = btn('Play', 'Play or pause', () => { const n = svc.now(id); const r = n?.playing ? svc.pause(id) : svc.play(id); msg(r.ok ? '' : r.error); tick() }); playB.dataset.testid = 'ompp-play'
  bar.append(playB, btn('Stop', 'Stop and put everything back', () => { svc.stop(id); tick() }))
  const area = el('div', 'position:relative;background:#0a0e18;border:1px solid #2a3556;border-radius:4px;cursor:crosshair;touch-action:none'); area.dataset.testid = 'ompp-area'; const rows = el('div', ''); const head2 = el('div', 'position:absolute;top:0;bottom:0;width:2px;background:#fff;pointer-events:none'); head2.dataset.testid = 'ompp-head'; area.append(rows, head2)
  const note = el('div', 'margin-top:4px;color:#ffb36b;min-height:14px', ''); note.dataset.testid = 'ompp-msg'; const msg = (m) => { note.textContent = m || '' }
  root.append(head, bar, area, note)
  const seekAt = (e) => { const m = svc.get(id); if (!m) return; const r = area.getBoundingClientRect(); const t = Math.min(m.length, Math.max(0, ((e.clientX - r.left) / Math.max(1, r.width)) * m.length)); const res = svc.seek(id, Math.round(t * 10) / 10); msg(res.ok ? '' : res.error); tick() }
  area.addEventListener('pointerdown', (e) => { seekAt(e); e.preventDefault() })
  let last = ''
  function tick () {
    const m = svc.get(id); if (!m) { closeMetaPanel(); return } const n = svc.now(id); title.textContent = m.name + ' (' + m.length + ' s' + (m.loop ? ', loops' : '') + ')'; timeTxt.textContent = n.t.toFixed(1) + ' / ' + m.length + ' s' + (n.active ? (n.playing ? ' playing' : n.done ? ' done' : ' paused') : ''); playB.textContent = n.playing ? 'Pause' : 'Play'
    const sig = JSON.stringify(m); if (sig !== last) {
      last = sig; rows.replaceChildren(); const mk = (label, items, color) => { const row = el('div', 'position:relative;height:20px;border-bottom:1px solid #1b2440'); row.append(el('div', 'position:absolute;left:4px;top:3px;font-size:10px;opacity:.75;z-index:2;pointer-events:none;text-shadow:0 0 3px #000', label)); for (const it of items) row.append(it(color)); rows.append(row) }
      for (const l of m.layers) mk(l.type + ': ' + (l.name || l.ref || l.text.slice(0, 18)), [() => el('div', 'position:absolute;top:2px;bottom:2px;left:' + (l.start / m.length * 100) + '%;width:' + ((l.end - l.start) / m.length * 100) + '%;background:' + (COLORS[l.type] ?? '#888') + ';opacity:.55;border-radius:3px')], COLORS[l.type])
      const dots = (target) => m.keys.filter(k => k.target === target).map(k => () => { const d = el('div', 'position:absolute;top:5px;width:10px;height:10px;margin-left:-5px;border-radius:50%;background:' + (k.say ? '#ff9a2e' : '#fff') + ';left:' + (k.t / m.length * 100) + '%'); d.title = 't ' + k.t + ' s' + (k.say ? ': ' + k.say.text : ''); d.dataset.keyId = k.id; return d })
      mk('camera keys', dots('camera'), '#fff'); for (const l of m.layers) { const d = dots(l.id); if (d.length) mk('keys: ' + (l.name || l.ref), d, '#fff') }
      if (!m.layers.length) rows.append(el('div', 'padding:8px;opacity:.7', 'No layers yet. Omni Meta layer id(' + id + ') type(node) ref(nodeId) start(0) end(5)'))
    }
    head2.style.left = (n.t / m.length * 100) + '%'
  }
  document.body.appendChild(root); tick(); const timer = setInterval(tick, 100); live = { id, root, close () { clearInterval(timer); root.remove() } }; return root
}
