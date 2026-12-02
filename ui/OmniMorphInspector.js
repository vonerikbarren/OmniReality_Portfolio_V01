/**
 * ui/OmniMorphInspector.js (V295) — the Inspector block of a MorphNode: the two shapes, the progress, the ease, the colours, the size, and a loop.
 * Text is plain (no emoji; the glyph is an escape).
 */
import { SERVICES } from '../utils/OmniExtraKinds.js'
import * as M from '../utils/OmniMorphModel.js'
const esc = (t) => String(t ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))
const row = (label, inner, tip = '') => `<label style="display:flex;align-items:center;gap:6px;font-size:10px;margin:3px 0" title="${esc(tip)}"><span style="width:78px;opacity:.85">${esc(label)}</span>${inner}</label>`
const hex = (n) => '#' + (Number(n) >>> 0).toString(16).padStart(6, '0').slice(-6)
const opts = (list, cur) => list.map(v => `<option value="${esc(v)}"${v === cur ? ' selected' : ''}>${esc(v)}</option>`).join('')

export function morphKindBlockHTML (data) {
  const s = SERVICES.morph; const m = s?.get(data.id)
  if (!m) return `<div class="oi-custom-section" id="oi-custom-morph" data-kind="morphNode" data-node-id="${esc(data.id)}"><div class="oi-custom-title">◈ Morph node</div><div style="font-size:10px;opacity:.8">The Morph module is not running.</div></div>`
  return `<div class="oi-custom-section" id="oi-custom-morph" data-kind="morphNode" data-node-id="${esc(data.id)}">
    <div class="oi-custom-title">◈ Morph node</div>
    <div style="font-size:10px;opacity:.85;margin:2px 0" data-testid="oimo-sum">${esc(M.describeMorph(m))}</div>
    ${row('From', `<select data-oimo="from">${opts(M.SHAPES, m.from)}</select>`)}
    ${row('To', `<select data-oimo="to">${opts(M.SHAPES, m.to)}</select>`)}
    ${row('Progress', `<input type="range" min="0" max="1" step="0.01" value="${m.progress}" data-oimo="progress" style="flex:1">`, '0 = the first shape, 1 = the second')}
    ${row('Ease', `<select data-oimo="ease">${opts(M.EASES, m.ease)}</select>`)}
    ${row('Colours', `<input type="color" value="${hex(m.colorFrom)}" data-oimo="colorFrom"><input type="color" value="${hex(m.colorTo)}" data-oimo="colorTo">`)}
    ${row('Size', `<input type="range" min="0.2" max="20" step="0.1" value="${m.size}" data-oimo="size" style="flex:1">`)}
    ${row('Loop', `<select data-oimo="loop">${opts(M.LOOPS, m.loop)}</select><input type="number" min="0.2" max="60" step="0.2" value="${m.period}" data-oimo="period" style="width:52px" title="Seconds for one full cycle">`)}
    <div style="margin:4px 0;display:flex;gap:4px;flex-wrap:wrap"><button class="oi-btn-small" data-oimo-act="go0" title="Glide to the first shape">To first</button><button class="oi-btn-small" data-oimo-act="go1" title="Glide to the second shape">To second</button><button class="oi-btn-small" data-oimo-act="start" title="Start the loop">Loop</button><button class="oi-btn-small" data-oimo-act="stop" title="Stop the loop">Stop</button></div>
    <div style="font-size:10px;opacity:.8" data-testid="oimo-msg"></div>
  </div>`
}
export function wireMorphKindBlock (root, data) {
  const sec = root.querySelector?.('#oi-custom-morph'); if (!sec || sec.dataset.wired === '1') return; sec.dataset.wired = '1'
  const s = () => SERVICES.morph; const msg = (t) => { const m = sec.querySelector('[data-testid="oimo-msg"]'); if (m) m.textContent = t || '' }
  const sum = () => { const m = s()?.get(data.id); const e = sec.querySelector('[data-testid="oimo-sum"]'); if (m && e) e.textContent = M.describeMorph(m) }
  const patchFrom = (t) => { const k = t.dataset.oimo; const v = (k === 'colorFrom' || k === 'colorTo') ? parseInt(String(t.value).replace('#', ''), 16) : (['from', 'to', 'ease', 'loop'].includes(k) ? t.value : Number(t.value)); return { [k]: v } }
  sec.addEventListener('change', (e) => { const t = e.target; if (!s() || !t.dataset.oimo) return; const r = s().set(data.id, patchFrom(t)); msg(r.ok ? '' : r.error); sum() })
  sec.addEventListener('input', (e) => { const t = e.target; if (s() && (t.dataset.oimo === 'progress' || t.dataset.oimo === 'size')) { s().set(data.id, patchFrom(t)); sum() } })
  sec.addEventListener('click', (e) => {
    const b = e.target.closest?.('button'); if (!b || !s()) return; const a = b.dataset.oimoAct
    if (a === 'go0' || a === 'go1') { const r = s().go(data.id, a === 'go1' ? 1 : 0, 1.2); msg(r.ok ? '' : r.error) }
    if (a === 'start') { const r = s().start(data.id); msg(r.ok ? '' : r.error) }
    if (a === 'stop') { const r = s().stop(data.id); msg(r.ok ? '' : r.error); sum() }
  })
}
