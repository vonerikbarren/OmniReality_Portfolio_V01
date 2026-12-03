/**
 * ui/OmniEpistemicsFieldInspector.js (V304) - the Inspector block of an Epistemics field: kind, radius, strength, label, what it does, which nodes it reaches, and the run controls
 * (start from the selected Event, step, play, pause, stop, undo). Text is plain (no emoji; the glyph is an escape).
 */
import { SERVICES } from '../utils/OmniExtraKinds.js'
import * as R from '../utils/OmniEpistemicsRunModel.js'
const esc = (t) => String(t ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))
const row = (label, inner, tip = '') => `<label style="display:flex;align-items:center;gap:6px;font-size:10px;margin:3px 0" title="${esc(tip)}"><span style="width:78px;opacity:.85">${esc(label)}</span>${inner}</label>`
const runText = () => { const s = SERVICES.epirun?.state(); return !s || s.state === 'none' ? 'No run.' : 'Run: ' + s.state + ', step ' + s.step + ' of ' + s.steps + ', ' + s.nodes + ' nodes, seed ' + s.seed + (s.documentary ? ', documentary ' + s.documentary : '') }

export function fieldKindBlockHTML (data) {
  const svc = SERVICES.epirun; const f = svc?.getField(data.id)
  if (!f) return `<div class="oi-custom-section" id="oi-custom-epifield" data-kind="epistemicsField" data-node-id="${esc(data.id)}"><div class="oi-custom-title">◎ Epistemics field</div><div style="font-size:10px;opacity:.8">The Epistemics run module is not running.</div></div>`
  return `<div class="oi-custom-section" id="oi-custom-epifield" data-kind="epistemicsField" data-node-id="${esc(data.id)}">
    <div class="oi-custom-title">◎ Epistemics field</div>
    <div style="font-size:10px;opacity:.85;margin:2px 0" data-testid="oief-sum">${esc(R.describeField(f))}</div>
    <div style="font-size:10px;opacity:.7;margin:2px 0" data-testid="oief-what">${esc(R.FIELD_INFO[f.kind].summary)}</div>
    ${row('Kind', `<select data-oief="kind">${R.FIELD_KINDS.map(k => `<option value="${k}"${k === f.kind ? ' selected' : ''}>${esc(R.FIELD_INFO[k].label)}</option>`).join('')}</select>`)}
    ${row('Radius', `<input type="number" min="1" max="200" step="1" value="${f.radius}" data-oief="radius" style="width:70px">`, 'How far it reaches; it is strongest at the centre and fades to nothing at the edge')}
    ${row('Strength', `<input type="number" min="0" max="1" step="0.1" value="${f.strength}" data-oief="strength" style="width:60px">`, '0 to 1')}
    ${row('Label', `<input type="text" maxlength="40" value="${esc(f.label)}" data-oief="label" style="flex:1">`)}
    <div style="font-size:10px;margin:6px 0 2px;opacity:.85">Run a story</div>
    <div style="font-size:10px;opacity:.8" data-testid="oief-run">${esc(runText())}</div>
    <div style="margin:4px 0"><button class="oi-btn-small" data-oief-act="start" title="Start from the selected Event">Start</button> <button class="oi-btn-small" data-oief-act="step">Step</button> <button class="oi-btn-small" data-oief-act="play">Play</button> <button class="oi-btn-small" data-oief-act="pause">Pause</button> <button class="oi-btn-small" data-oief-act="stop">Finish</button> <button class="oi-btn-small" data-oief-act="undo">Undo</button></div>
    <div style="font-size:10px;opacity:.8" data-testid="oief-msg"></div>
  </div>`
}
export function wireFieldKindBlock (root, data) {
  const sec = root.querySelector?.('#oi-custom-epifield'); if (!sec || sec.dataset.wired === '1') return; sec.dataset.wired = '1'
  const s = () => SERVICES.epirun; const q = (id) => sec.querySelector(`[data-testid="${id}"]`); const msg = (m) => { const e = q('oief-msg'); if (e) e.textContent = m || '' }
  const refresh = () => { const f = s()?.getField(data.id); if (!f) return; q('oief-sum').textContent = R.describeField(f); q('oief-what').textContent = R.FIELD_INFO[f.kind].summary; q('oief-run').textContent = runText() }
  sec.addEventListener('change', (e) => {
    const t = e.target; const k = t.dataset?.oief; if (!s() || !k) return
    const r = s().setField(data.id, { [k]: k === 'radius' || k === 'strength' ? Number(t.value) : t.value }); msg(r.ok ? '' : r.error); refresh()
  })
  sec.addEventListener('click', (e) => {
    const b = e.target.closest?.('button'); if (!b || !s()) return; const a = b.dataset.oiefAct; let r
    if (a === 'start') r = s().startRun({ auto: false }); else if (a === 'step') r = s().step(); else if (a === 'play') r = s().play(); else if (a === 'pause') r = s().pause(); else if (a === 'stop') r = s().stop(); else if (a === 'undo') r = s().undo()
    if (r) msg(r.ok ? '' : r.error); refresh()
  })
  window.addEventListener('omni:epirun-changed', () => { if (sec.isConnected) refresh() })
}
