/**
 * ui/OmniTakeInspector.js (V298) - the Inspector block of a TakeNode: the keymap, the recorded take, and Perform / Record / Play / Stop.
 * Text is plain (no emoji; the glyph is an escape).
 */
import { SERVICES } from '../utils/OmniExtraKinds.js'
import * as P from '../utils/OmniPerformanceModel.js'
import { listFx } from '../utils/OmniFXModel.js'
const esc = (t) => String(t ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))
const row = (label, inner, tip = '') => `<label style="display:flex;align-items:center;gap:6px;font-size:10px;margin:3px 0" title="${esc(tip)}"><span style="width:70px;opacity:.85">${esc(label)}</span>${inner}</label>`
const where = (t) => (t.type === 'node' ? t.id : t.type)
const layerLines = (t) => t.performance.layers.map(l => `<div style="font-size:10px;display:flex;gap:6px;align-items:center"><code>${esc(l.key)}${l.when === 'up' ? ' (up)' : ''}</code><span style="flex:1">${esc(l.call.fx)} on ${esc(where(l.call.target))}</span><button class="oi-btn-small" data-oitk-rm="${esc(l.key)}" title="Remove this key">x</button></div>`).join('')

export function takeKindBlockHTML (data) {
  const s = SERVICES.expressionmode; const t = s?.get(data.id)
  if (!t) return `<div class="oi-custom-section" id="oi-custom-take" data-kind="takeNode" data-node-id="${esc(data.id)}"><div class="oi-custom-title">● Take node</div><div style="font-size:10px;opacity:.8">Expression Mode is not running.</div></div>`
  const fx = listFx({ status: 'live' }).map(e => `<option value="${esc(e.id)}">${esc(e.id)}</option>`).join('')
  return `<div class="oi-custom-section" id="oi-custom-take" data-kind="takeNode" data-node-id="${esc(data.id)}">
    <div class="oi-custom-title">● Take node</div>
    <div style="font-size:10px;opacity:.85;margin:2px 0" data-testid="oitk-sum">${esc(P.describeTake(t))}</div>
    ${row('Name', `<input type="text" maxlength="40" value="${esc(t.name)}" data-oitk="name" style="flex:1">`)}
    <div style="font-size:10px;margin:4px 0 2px;opacity:.85">Keys</div>
    <div data-testid="oitk-layers">${layerLines(t)}</div>
    ${row('Add key', `<input type="text" placeholder="KeyA" maxlength="16" data-oitk-new="key" style="width:64px"><select data-oitk-new="fx">${fx}</select><select data-oitk-new="target"><option>inView</option><option>selected</option><option>scene</option></select><button class="oi-btn-small" data-oitk-act="add">Add</button>`, 'A key code such as KeyA, Digit1, Space, ArrowUp')}
    <div style="margin:4px 0;display:flex;gap:4px;flex-wrap:wrap"><button class="oi-btn-small" data-oitk-act="perform" title="Play the keys live. Esc exits.">Perform</button><button class="oi-btn-small" data-oitk-act="record" title="Perform and keep the key presses as a take. Esc finishes.">Record</button><button class="oi-btn-small" data-oitk-act="play" title="Replay the take">Play</button><button class="oi-btn-small" data-oitk-act="stop">Stop</button></div>
    <div style="font-size:10px;opacity:.8" data-testid="oitk-msg"></div>
  </div>`
}
export function wireTakeKindBlock (root, data) {
  const sec = root.querySelector?.('#oi-custom-take'); if (!sec || sec.dataset.wired === '1') return; sec.dataset.wired = '1'
  const s = () => SERVICES.expressionmode; const q = (id) => sec.querySelector(`[data-testid="${id}"]`); const msg = (m) => { const e = q('oitk-msg'); if (e) e.textContent = m || '' }
  const refresh = () => { const t = s()?.get(data.id); if (!t) return; q('oitk-sum').textContent = P.describeTake(t); q('oitk-layers').innerHTML = layerLines(t) }
  sec.addEventListener('change', (e) => { const t = e.target; if (s() && t.dataset?.oitk === 'name') { const r = s().set(data.id, { name: t.value }); msg(r.ok ? '' : r.error); refresh() } })
  sec.addEventListener('click', (e) => {
    const b = e.target.closest?.('button'); if (!b || !s()) return; const rm = b.dataset.oitkRm; const a = b.dataset.oitkAct; let r
    if (rm) r = s().removeKey(data.id, rm)
    else if (a === 'add') { const v = (k) => sec.querySelector(`[data-oitk-new="${k}"]`).value; r = s().addKey(data.id, { key: v('key').trim(), fx: v('fx'), target: v('target') }) }
    else if (a === 'perform') r = s().perform(data.id); else if (a === 'record') r = s().record(data.id); else if (a === 'play') r = s().play(data.id); else if (a === 'stop') r = s().exit()
    if (r) msg(r.ok ? '' : r.error); refresh()
  })
}
