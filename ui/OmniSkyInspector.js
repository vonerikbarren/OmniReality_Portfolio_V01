/**
 * ui/OmniSkyInspector.js (V300) - the Inspector block of a SkyboxNode: the time now, day length, start hour, hold, size, light, stars, and the speed points.
 * Text is plain (no emoji; the glyph is an escape).
 */
import { SERVICES } from '../utils/OmniExtraKinds.js'
import * as S from '../utils/OmniSkyModel.js'
import { CLOCK_PRESETS, DRIVES } from '../utils/OmniSimClockModel.js'
const esc = (t) => String(t ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))
const row = (label, inner, tip = '') => `<label style="display:flex;align-items:center;gap:6px;font-size:10px;margin:3px 0" title="${esc(tip)}"><span style="width:78px;opacity:.85">${esc(label)}</span>${inner}</label>`
const keyLines = (s) => s.clock.keys.map(k => `<div style="font-size:10px;display:flex;gap:6px;align-items:center"><span style="flex:1">${esc(S.formatHour(k.phase * s.clock.spanHours))} on: ${k.rate}x speed</span><button class="oi-btn-small" data-oisk-rm="${esc(k.id)}" title="Remove this point">x</button></div>`).join('')
const nowText = (svc, id) => { const n = svc?.now(id); return n ? 'Now ' + n.text + (n.held ? ' (held)' : '') + (n.inside ? ', you are inside' : ', you are outside') + ', light ' + Math.round(n.light * 100) + '%' : '' }

export function skyKindBlockHTML (data) {
  const svc = SERVICES.skybox; const s = svc?.get(data.id)
  if (!s) return `<div class="oi-custom-section" id="oi-custom-sky" data-kind="skyNode" data-node-id="${esc(data.id)}"><div class="oi-custom-title">\u263c Sky node</div><div style="font-size:10px;opacity:.8">The Sky module is not running.</div></div>`
  const real = s.clock.realSeconds
  return `<div class="oi-custom-section" id="oi-custom-sky" data-kind="skyNode" data-node-id="${esc(data.id)}">
    <div class="oi-custom-title">\u263c Sky node</div>
    <div style="font-size:10px;opacity:.85;margin:2px 0" data-testid="oisk-sum">${esc(S.describeSky(s, 0))}</div>
    <div style="font-size:10px;opacity:.85;margin:2px 0" data-testid="oisk-now">${esc(nowText(svc, data.id))}</div>
    ${row('Name', `<input type="text" maxlength="24" value="${esc(s.name)}" data-oisk="name" style="flex:1">`)}
    ${row('A day lasts', `<select data-oisk="preset"><option value="">custom (${real} s)</option>${CLOCK_PRESETS.map(p => `<option value="${esc(p.id)}"${p.realSeconds === real ? ' selected' : ''}>${esc(p.label)}</option>`).join('')}</select>`, 'How long a 24 hour day takes to play')}
    ${row('Start at hour', `<input type="number" min="0" max="24" step="0.5" value="${Math.round(s.clock.startPhase * s.clock.spanHours * 10) / 10}" data-oisk="start" style="width:60px">`)}
    ${row('Hold at hour', `<input type="number" min="0" max="24" step="0.5" value="${s.hold ?? ''}" placeholder="running" data-oisk="hold" style="width:70px">`, 'Freeze the sky at this hour. Empty = the clock runs.')}
    ${row('Loop', `<input type="checkbox" data-oisk="loop"${s.clock.loop ? ' checked' : ''}>`, 'Off = the day runs once and stops at midnight')}
    ${row('Clock', `<select data-oisk="drive">${DRIVES.map(d => `<option value="${esc(d)}"${d === s.clock.drive ? ' selected' : ''}>${esc(d === 'own' ? 'its own' : 'Primary Time')}</option>`).join('')}</select>`)}
    ${row('Size', `<input type="number" min="1" max="2000" step="1" value="${s.size}" data-oisk="size" style="width:70px">`, 'Radius of the sky sphere')}
    ${row('Light', `<input type="checkbox" data-oisk="lightOn"${s.light.on ? ' checked' : ''}><input type="range" min="0" max="3" step="0.1" value="${s.light.intensity}" data-oisk="intensity" style="flex:1">`, 'Its own light. It fades out when nobody is inside.')}
    ${row('Stars', `<input type="number" min="0" max="400" value="${s.stars}" data-oisk="stars" style="width:60px">`)}
    <div style="font-size:10px;margin:4px 0 2px;opacity:.85">Speed points (slow down or speed up from an hour on)</div>
    <div data-testid="oisk-keys">${keyLines(s)}</div>
    ${row('Add point', `<input type="number" min="0" max="24" step="0.5" value="12" data-oisk-new="hour" style="width:54px" title="Hour"><input type="number" min="0.05" max="16" step="0.25" value="2" data-oisk-new="rate" style="width:54px" title="Speed (1 = normal)"><button class="oi-btn-small" data-oisk-act="key">Add</button>`)}
    <div style="margin:4px 0"><button class="oi-btn-small" data-oisk-act="now">Refresh time</button></div>
    <div style="font-size:10px;opacity:.8" data-testid="oisk-msg"></div>
  </div>`
}
export function wireSkyKindBlock (root, data) {
  const sec = root.querySelector?.('#oi-custom-sky'); if (!sec || sec.dataset.wired === '1') return; sec.dataset.wired = '1'
  const s = () => SERVICES.skybox; const q = (id) => sec.querySelector(`[data-testid="${id}"]`); const msg = (m) => { const e = q('oisk-msg'); if (e) e.textContent = m || '' }
  const refresh = () => { const sk = s()?.get(data.id); if (!sk) return; q('oisk-sum').textContent = S.describeSky(sk, 0); q('oisk-now').textContent = nowText(s(), data.id); q('oisk-keys').innerHTML = keyLines(sk) }
  sec.addEventListener('change', (e) => {
    const t = e.target; const k = t.dataset?.oisk; if (!s() || !k) return; let r
    if (k === 'name') r = s().set(data.id, { name: t.value })
    else if (k === 'preset') { if (t.value) r = s().setClock(data.id, { preset: t.value }) }
    else if (k === 'start') r = s().setClock(data.id, { start: Number(t.value) })
    else if (k === 'hold') r = s().hold(data.id, t.value === '' ? null : Number(t.value))
    else if (k === 'loop') r = s().setClock(data.id, { loop: !!t.checked })
    else if (k === 'drive') r = s().setClock(data.id, { drive: t.value })
    else if (k === 'size') r = s().set(data.id, { size: Number(t.value) })
    else if (k === 'lightOn') r = s().set(data.id, { light: { on: !!t.checked } })
    else if (k === 'intensity') r = s().set(data.id, { light: { intensity: Number(t.value) } })
    else if (k === 'stars') r = s().set(data.id, { stars: Number(t.value) })
    if (r) msg(r.ok ? '' : r.error); refresh()
  })
  sec.addEventListener('click', (e) => {
    const b = e.target.closest?.('button'); if (!b || !s()) return; let r; const nv = (k) => Number(sec.querySelector(`[data-oisk-new="${k}"]`).value)
    if (b.dataset.oiskRm) r = s().removeKey(data.id, b.dataset.oiskRm); else if (b.dataset.oiskAct === 'key') r = s().addKey(data.id, { hour: nv('hour'), rate: nv('rate') })
    if (r) msg(r.ok ? '' : r.error); refresh()
  })
}
