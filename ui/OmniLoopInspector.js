/**
 * ui/OmniLoopInspector.js (V296) - the Inspector block of a LoopNode: name, shape, which nodes, the steps, preview and the receipts.
 * Text is plain (no emoji; the glyph is an escape).
 */
import { SERVICES } from '../utils/OmniExtraKinds.js'
import * as M from '../utils/OmniLoopModel.js'
const esc = (t) => String(t ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))
const row = (label, inner, tip = '') => `<label style="display:flex;align-items:center;gap:6px;font-size:10px;margin:3px 0" title="${esc(tip)}"><span style="width:78px;opacity:.85">${esc(label)}</span>${inner}</label>`
const opts = (list, cur) => list.map(v => `<option value="${esc(v)}"${v === cur ? ' selected' : ''}>${esc(v || '(none)')}</option>`).join('')
const lastLine = (l) => { const r = l.receipts[l.receipts.length - 1]; return r ? (r.preview ? 'Preview: ' + r.matched + ' matched, nothing ran.' : 'Ran ' + r.ran + ' step(s), ' + r.failed + ' failed' + (r.stopped ? ', stopped' : '') + '.') : 'No runs yet.' }

export function loopKindBlockHTML (data) {
  const s = SERVICES.loop; const l = s?.get(data.id)
  if (!l) return `<div class="oi-custom-section" id="oi-custom-loop" data-kind="loopNode" data-node-id="${esc(data.id)}"><div class="oi-custom-title">⟳ Loop node</div><div style="font-size:10px;opacity:.8">The Loop module is not running.</div></div>`
  return `<div class="oi-custom-section" id="oi-custom-loop" data-kind="loopNode" data-node-id="${esc(data.id)}">
    <div class="oi-custom-title">⟳ Loop node</div>
    <div style="font-size:10px;opacity:.85;margin:2px 0" data-testid="oilo-sum">${esc(M.describeLoop(l))}</div>
    ${row('Name', `<input type="text" maxlength="40" value="${esc(l.name)}" data-oilo="name" style="flex:1">`)}
    ${row('Shape', `<select data-oilo="shape">${opts(M.SHAPES, l.shape)}</select>`, 'The pattern this loop is (optional)')}
    ${row('Nodes of kind', `<input type="text" maxlength="40" value="${esc(l.select.kind)}" data-oilo="kind" placeholder="any" style="flex:1" title="A node kind such as noteNode. Empty = any.">`)}
    ${row('Only where', `<input type="text" maxlength="60" value="${esc(l.select.where)}" data-oilo="where" placeholder="older than 30d" style="flex:1" title="older than 30d, newer than 2h, label contains x, label starts with x, label is x">`)}
    ${row('At most', `<input type="number" min="1" max="${M.LIMITS.items}" value="${l.caps.maxItems}" data-oilo="maxItems" style="width:60px">`, 'Hard cap on how many nodes one run touches')}
    <div style="font-size:10px;margin:4px 0 2px;opacity:.85">Steps (one per line; only ${esc(M.SAFE_STEPS.join(', '))})</div>
    <textarea data-oilo="steps" rows="3" style="width:100%;font-size:10px;box-sizing:border-box">${esc(l.do.join('\n'))}</textarea>
    ${row('Preview first', `<input type="checkbox" data-oilo="preview"${l.preview ? ' checked' : ''}>`, 'While on, Run only shows what would happen')}
    ${row('On error', `<select data-oilo="onError">${opts(M.ON_ERROR, l.onError)}</select>`, 'skip = keep going; stop or ask = stop at the first error')}
    ${row('Minutes saved', `<input type="number" min="0" max="${M.LIMITS.minutes}" step="0.5" value="${l.estimate.minutesSavedPerRun}" data-oilo="minutes" style="width:60px">`, 'Your estimate, added to the receipt of each real run')}
    <div style="margin:4px 0;display:flex;gap:4px;flex-wrap:wrap"><button class="oi-btn-small" data-oilo-act="preview" title="Show what a run would do. Nothing runs.">Preview</button><button class="oi-btn-small" data-oilo-act="run" title="Run it for real (preview must be off)">Run</button></div>
    <div style="font-size:10px;opacity:.85" data-testid="oilo-last">${esc(lastLine(l))}</div>
    <pre style="font-size:9px;white-space:pre-wrap;max-height:120px;overflow:auto;margin:2px 0" data-testid="oilo-lines">${esc((l.receipts[l.receipts.length - 1]?.lines ?? []).join('\n'))}</pre>
    <div style="font-size:10px;opacity:.8" data-testid="oilo-msg"></div>
  </div>`
}
export function wireLoopKindBlock (root, data) {
  const sec = root.querySelector?.('#oi-custom-loop'); if (!sec || sec.dataset.wired === '1') return; sec.dataset.wired = '1'
  const s = () => SERVICES.loop; const q = (t) => sec.querySelector(`[data-testid="${t}"]`); const msg = (t) => { const m = q('oilo-msg'); if (m) m.textContent = t || '' }
  const refresh = () => { const l = s()?.get(data.id); if (!l) return; q('oilo-sum').textContent = M.describeLoop(l); q('oilo-last').textContent = lastLine(l); q('oilo-lines').textContent = (l.receipts[l.receipts.length - 1]?.lines ?? []).join('\n') }
  sec.addEventListener('change', (e) => {
    const t = e.target; const k = t.dataset?.oilo; if (!s() || !k) return; let p
    if (k === 'name' || k === 'shape' || k === 'onError') p = { [k]: t.value }
    else if (k === 'kind' || k === 'where') p = { select: { [k]: t.value } }
    else if (k === 'maxItems') p = { caps: { maxItems: Number(t.value) } }
    else if (k === 'minutes') p = { estimate: { minutesSavedPerRun: Number(t.value) } }
    else if (k === 'preview') p = { preview: !!t.checked }
    else if (k === 'steps') p = { do: String(t.value).split('\n') }
    if (!p) return; const r = s().set(data.id, p); msg(r.ok ? (r.issues?.length ? r.issues[0] : '') : r.error); refresh()
  })
  sec.addEventListener('click', async (e) => {
    const b = e.target.closest?.('button'); if (!b || !s()) return; const a = b.dataset.oiloAct
    if (a === 'preview') { const r = s().preview(data.id); msg(r.ok ? 'Preview: ' + r.plan.steps.length + ' step(s) on ' + r.plan.items + ' node(s).' : r.error) }
    if (a === 'run') { const r = await s().run(data.id); msg(r.ok ? (r.note || 'Done.') : r.error) }
    refresh()
  })
}
