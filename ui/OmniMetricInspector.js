/**
 * ui/OmniMetricInspector.js (V297) - the Inspector block of a MetricNode: which reading, label, cube or bar, size, range, smoothing, and the HUD switch.
 * Text is plain (no emoji; the glyph is an escape).
 */
import { SERVICES } from '../utils/OmniExtraKinds.js'
import * as M from '../utils/OmniMetricModel.js'
const esc = (t) => String(t ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))
const row = (label, inner, tip = '') => `<label style="display:flex;align-items:center;gap:6px;font-size:10px;margin:3px 0" title="${esc(tip)}"><span style="width:78px;opacity:.85">${esc(label)}</span>${inner}</label>`
const sel = (list, cur, lab) => list.map(v => `<option value="${esc(v)}"${v === cur ? ' selected' : ''}>${esc(lab ? lab(v) : v)}</option>`).join('')
const reading = (s, id) => { const m = s?.get(id); return m ? M.describeMetric(m, s.value(id)) : '' }

export function metricKindBlockHTML (data) {
  const s = SERVICES.monitor; const m = s?.get(data.id)
  if (!m) return `<div class="oi-custom-section" id="oi-custom-metric" data-kind="metricNode" data-node-id="${esc(data.id)}"><div class="oi-custom-title">▣ Metric node</div><div style="font-size:10px;opacity:.8">The Monitor module is not running.</div></div>`
  return `<div class="oi-custom-section" id="oi-custom-metric" data-kind="metricNode" data-node-id="${esc(data.id)}">
    <div class="oi-custom-title">▣ Metric node</div>
    <div style="font-size:10px;opacity:.85;margin:2px 0" data-testid="oime-sum">${esc(reading(s, data.id))}</div>
    ${row('Reading', `<select data-oime="metric">${sel(M.METRICS.map(d => d.id), m.metric, id => M.getMetric(id).label)}</select>`, 'What this node shows. Some readings are not available on every device.')}
    ${row('Label', `<input type="text" maxlength="40" value="${esc(m.label)}" data-oime="label" style="flex:1">`)}
    ${row('Shape', `<select data-oime="shape">${sel(M.SHAPES, m.shape)}</select>`, 'cube grows evenly; bar grows up from its base')}
    ${row('Size', `<input type="range" min="0.3" max="10" step="0.1" value="${m.size}" data-oime="size" style="flex:1">`)}
    ${row('Range', `<input type="number" value="${m.min}" data-oime="min" style="width:64px"><input type="number" value="${m.max}" data-oime="max" style="width:64px">`, 'The values that make the body smallest and biggest')}
    ${row('Smooth', `<input type="range" min="0" max="0.95" step="0.05" value="${m.smooth}" data-oime="smooth" style="flex:1">`, '0 follows at once; higher is calmer')}
    <div style="margin:4px 0"><button class="oi-btn-small" data-oime-act="hud" title="Show or hide the small readings box on screen">Readings box</button></div>
    <div style="font-size:10px;opacity:.8" data-testid="oime-msg"></div>
  </div>`
}
export function wireMetricKindBlock (root, data) {
  const sec = root.querySelector?.('#oi-custom-metric'); if (!sec || sec.dataset.wired === '1') return; sec.dataset.wired = '1'
  const s = () => SERVICES.monitor; const msg = (t) => { const e = sec.querySelector('[data-testid="oime-msg"]'); if (e) e.textContent = t || '' }
  const sum = () => { const e = sec.querySelector('[data-testid="oime-sum"]'); if (e && s()) e.textContent = reading(s(), data.id) }
  const patchFrom = (t) => { const k = t.dataset.oime; return { [k]: (k === 'metric' || k === 'label' || k === 'shape') ? t.value : Number(t.value) } }
  sec.addEventListener('change', (e) => { const t = e.target; if (!s() || !t.dataset?.oime) return; const r = s().set(data.id, patchFrom(t)); msg(r.ok ? '' : r.error); sum() })
  sec.addEventListener('input', (e) => { const t = e.target; if (s() && (t.dataset?.oime === 'size' || t.dataset?.oime === 'smooth')) { s().set(data.id, patchFrom(t)); sum() } })
  sec.addEventListener('click', (e) => { const b = e.target.closest?.('button'); if (!b || !s()) return; if (b.dataset.oimeAct === 'hud') { const r = s().hud('toggle'); msg(r.on ? 'Readings box on.' : 'Readings box off.') } })
}
