/**
 * ui/OmniTimeTunnelInspector.js (V301) - the Inspector block of a TimeTunnelNode: the time now, name, length, radius, day length, start, hold, loop, clock, a button that opens the
 * timeline panel, and the skies attached to it. Text is plain (no emoji; the glyph is an escape).
 */
import { SERVICES } from '../utils/OmniExtraKinds.js'
import * as M from '../utils/OmniTimeTunnelModel.js'
import { CLOCK_PRESETS, DRIVES } from '../utils/OmniSimClockModel.js'
const esc = (t) => String(t ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))
const row = (label, inner, tip = '') => `<label style="display:flex;align-items:center;gap:6px;font-size:10px;margin:3px 0" title="${esc(tip)}"><span style="width:78px;opacity:.85">${esc(label)}</span>${inner}</label>`
const nowText = (svc, id) => { const n = svc?.now(id); return n ? 'Now ' + n.text + (n.held ? ' (held)' : '') + (n.playing ? ', playing' : ', paused') : '' }
const skiesText = (svc, id) => { const l = svc?.skies(id) ?? []; return l.length ? 'Attached skies: ' + l.join(', ') : 'No skies attached. Omni TimeTunnel attach id(this) sky(skyId)' }

export function tunnelKindBlockHTML (data) {
  const svc = SERVICES.timetunnel; const t = svc?.get(data.id)
  if (!t) return `<div class="oi-custom-section" id="oi-custom-tunnel" data-kind="timeTunnelNode" data-node-id="${esc(data.id)}"><div class="oi-custom-title">⧖ Time tunnel</div><div style="font-size:10px;opacity:.8">The Time tunnel module is not running.</div></div>`
  const real = t.clock.realSeconds
  return `<div class="oi-custom-section" id="oi-custom-tunnel" data-kind="timeTunnelNode" data-node-id="${esc(data.id)}">
    <div class="oi-custom-title">⧖ Time tunnel</div>
    <div style="font-size:10px;opacity:.85;margin:2px 0" data-testid="oitt-sum">${esc(M.describeTunnel(t, 0))}</div>
    <div style="font-size:10px;opacity:.85;margin:2px 0" data-testid="oitt-now">${esc(nowText(svc, data.id))}</div>
    ${row('Name', `<input type="text" maxlength="24" value="${esc(t.name)}" data-oitt="name" style="flex:1">`)}
    ${row('A day lasts', `<select data-oitt="preset"><option value="">custom (${real} s)</option>${CLOCK_PRESETS.map(p => `<option value="${esc(p.id)}"${p.realSeconds === real ? ' selected' : ''}>${esc(p.label)}</option>`).join('')}</select>`, 'How long the 24 hour cycle takes to play')}
    ${row('Start at hour', `<input type="number" min="0" max="24" step="0.5" value="${Math.round(t.clock.startPhase * t.clock.spanHours * 10) / 10}" data-oitt="start" style="width:60px">`)}
    ${row('Hold at hour', `<input type="number" min="0" max="24" step="0.5" value="${t.hold ?? ''}" placeholder="running" data-oitt="hold" style="width:70px">`, 'Freeze the tunnel at this hour. Empty = the clock runs.')}
    ${row('Loop', `<input type="checkbox" data-oitt="loop"${t.clock.loop ? ' checked' : ''}>`, 'Off = the cycle runs once and stops')}
    ${row('Clock', `<select data-oitt="drive">${DRIVES.map(d => `<option value="${esc(d)}"${d === t.clock.drive ? ' selected' : ''}>${esc(d === 'own' ? 'its own' : 'Primary Time')}</option>`).join('')}</select>`)}
    ${row('Length', `<input type="number" min="5" max="2000" step="5" value="${t.length}" data-oitt="length" style="width:70px">`, 'How long the tunnel is')}
    ${row('Radius', `<input type="number" min="0.5" max="200" step="0.5" value="${t.radius}" data-oitt="radius" style="width:70px">`)}
    <div style="margin:4px 0"><button class="oi-btn-small" data-oitt-act="panel">Open timeline</button> <button class="oi-btn-small" data-oitt-act="play">Play / pause</button></div>
    <div style="font-size:10px;opacity:.85" data-testid="oitt-skies">${esc(skiesText(svc, data.id))}</div>
    <div style="font-size:10px;opacity:.8" data-testid="oitt-msg"></div>
  </div>`
}
export function wireTunnelKindBlock (root, data) {
  const sec = root.querySelector?.('#oi-custom-tunnel'); if (!sec || sec.dataset.wired === '1') return; sec.dataset.wired = '1'
  const s = () => SERVICES.timetunnel; const q = (id) => sec.querySelector(`[data-testid="${id}"]`); const msg = (m) => { const e = q('oitt-msg'); if (e) e.textContent = m || '' }
  const refresh = () => { const t = s()?.get(data.id); if (!t) return; q('oitt-sum').textContent = M.describeTunnel(t, 0); q('oitt-now').textContent = nowText(s(), data.id); q('oitt-skies').textContent = skiesText(s(), data.id) }
  sec.addEventListener('change', (e) => {
    const t = e.target; const k = t.dataset?.oitt; if (!s() || !k) return; let r
    if (k === 'name') r = s().set(data.id, { name: t.value })
    else if (k === 'preset') { if (t.value) r = s().setClock(data.id, { preset: t.value }) }
    else if (k === 'start') r = s().setClock(data.id, { start: Number(t.value) })
    else if (k === 'hold') r = s().hold(data.id, t.value === '' ? null : Number(t.value))
    else if (k === 'loop') r = s().setClock(data.id, { loop: !!t.checked })
    else if (k === 'drive') r = s().setClock(data.id, { drive: t.value })
    else if (k === 'length') r = s().set(data.id, { length: Number(t.value) })
    else if (k === 'radius') r = s().set(data.id, { radius: Number(t.value) })
    if (r) msg(r.ok ? '' : r.error); refresh()
  })
  sec.addEventListener('click', (e) => {
    const b = e.target.closest?.('button'); if (!b || !s()) return; const a = b.dataset.oittAct; let r
    if (a === 'panel') r = s().openPanel(data.id); else if (a === 'play') r = s().playing(data.id) ? s().pause(data.id) : s().play(data.id)
    if (r) msg(r.ok ? '' : r.error); refresh()
  })
}
