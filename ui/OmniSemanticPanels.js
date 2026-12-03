/**
 * ui/OmniSemanticPanels.js (V303) - the two small panels of the semantic change: the LEGEND (one row per axiom: what it is read from, with both cues) and the READING TEST (replay the change,
 * answer which axiom it was, see agreement per axis). Built from createElement (no innerHTML). One of each at a time.
 */
let legend = null, quiz = null
const el = (tag, css, text) => { const e = document.createElement(tag); if (css) e.style.cssText = css; if (text !== undefined) e.textContent = text; return e }
const box = (id, css) => { const r = el('div', 'position:fixed;z-index:9000;background:rgba(12,16,26,.95);color:#e8eefc;border:1px solid #3b4b72;border-radius:8px;padding:8px;font:11px system-ui,sans-serif;box-sizing:border-box;max-height:70vh;overflow:auto;' + css); r.id = id; return r }
const btn = (label, title, fn, css = '') => { const b = el('button', 'font-size:11px;padding:4px 8px;margin:0 3px 3px 0;cursor:pointer;' + css, label); b.type = 'button'; b.title = title; b.addEventListener('click', fn); return b }
export function closeLegendPanel () { legend?.remove(); legend = null }
export function openLegendPanel (rows) {
  closeLegendPanel(); if (typeof document === 'undefined') return null
  const r = box('omni-semantic-legend', 'left:8px;bottom:8px;width:min(420px,94vw)'); const head = el('div', 'display:flex;align-items:center;margin-bottom:4px'); head.append(el('div', 'flex:1;font-weight:600', 'How to read a change'), btn('Close', 'Close the legend', closeLegendPanel))
  r.append(head); for (const x of rows) { const row = el('div', 'margin:5px 0;border-top:1px solid #243051;padding-top:4px'); row.dataset.axis = x.axis; row.append(el('div', 'font-weight:600;color:' + (x.color || '#fff'), x.symbol + ' ' + x.name), el('div', 'opacity:.9', 'Up: ' + x.up), el('div', 'opacity:.9', 'Down: ' + x.down), el('div', 'opacity:.6', 'Cues: ' + x.main + '; ' + x.redundant)); r.append(row) }
  document.body.appendChild(r); legend = r; return r
}
export function closeQuizPanel () { quiz?.remove(); quiz = null }
export function openQuizPanel (svc) {
  closeQuizPanel(); if (typeof document === 'undefined') return null
  const r = box('omni-semantic-quiz', 'left:50%;transform:translateX(-50%);bottom:8px;width:min(520px,96vw)'); const head = el('div', 'display:flex;align-items:center;margin-bottom:4px'); const title = el('div', 'flex:1;font-weight:600', ''); title.dataset.testid = 'osq-title'; head.append(title, btn('Legend', 'Show how each axis reads', () => svc.openLegend()), btn('Stop', 'End the test', () => svc.quizStop()))
  const ask = el('div', 'margin:4px 0;opacity:.9', 'Watch the cube change. Which axis was it?'); const row = el('div', 'display:flex;flex-wrap:wrap;margin:4px 0'); const dirRow = el('div', 'margin:4px 0;opacity:.9'); let dir = ''
  const AX = [['identity', '◉'], ['information', 'ⓘ'], ['space', '▦'], ['time', '⧖'], ['power', '\u26a1'], ['expression', '\u2756']]
  for (const [ax, sym] of AX) { const b = btn(sym + ' ' + ax, 'The change was ' + ax, () => { const res = svc.quizAnswer(ax, dir || undefined); dir = ''; sync(); if (res?.done) show(res.results) }); b.dataset.axis = ax; row.append(b) }
  dirRow.append('Direction (optional): ', btn('up', 'It went up', () => { dir = 'up' }), btn('down', 'It went down', () => { dir = 'down' }))
  const out = el('pre', 'margin:6px 0;white-space:pre-wrap;font:11px ui-monospace,monospace'); out.dataset.testid = 'osq-out'
  const again = btn('Replay', 'Show this change again', () => svc.quizReplay()); again.dataset.testid = 'osq-replay'
  r.append(head, ask, row, dirRow, again, out)
  function show (res) { if (!res) return; out.textContent = res.text + (res.groupText ? '\n\n' + res.groupText : '') + '\n\nAxes under 70% need a better channel or a legend.'; ask.textContent = 'Done. Another person can take it: Omni Semantics quiz start'; row.style.display = 'none'; dirRow.style.display = 'none'; again.style.display = 'none' }
  function sync () { const s = svc.quizState(); if (!s.active) return; title.textContent = s.done ? 'Reading test: done' : 'Reading test: round ' + (s.round + 1) + ' of ' + s.total }
  document.body.appendChild(r); quiz = r; sync(); return r
}
