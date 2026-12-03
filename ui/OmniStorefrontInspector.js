/**
 * ui/OmniStorefrontInspector.js (V307) - the Inspector block of an OmniStorefront: which store it shows, name on the sign, style, colour, facing, size, closed / sign / item count,
 * Look at it / Walk in / Leave / Place at aim, and putting it into a cell of a container. Text is plain (no emoji; glyphs are escapes).
 */
import { SERVICES } from '../utils/OmniExtraKinds.js'
import * as F from '../utils/OmniStorefrontModel.js'
const esc = (t) => String(t ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))
const row = (label, inner, tip = '') => `<label style="display:flex;align-items:center;gap:6px;font-size:10px;margin:3px 0" title="${esc(tip)}"><span style="width:78px;opacity:.85">${esc(label)}</span>${inner}</label>`
const opts = (list, cur, labels = null) => list.map(k => `<option value="${esc(k)}"${String(k) === String(cur) ? ' selected' : ''}>${esc(labels ? labels[k] : k)}</option>`).join('')
const num = (g, v, w = 38) => `<input type="number" value="${v}" min="0" max="63" data-osfi-${g} style="width:${w}px">`
const storeOpts = (svc, cur) => { const l = svc?.stores?.() ?? []; const known = l.some(s => s.id === cur); return (known || !cur ? '' : `<option value="${esc(cur)}" selected>missing: ${esc(cur)}</option>`) + l.map(s => `<option value="${esc(s.id)}"${s.id === cur ? ' selected' : ''}>${esc(s.name)} (${esc(s.typeLabel)}, ${s.products})</option>`).join('') }

export function storefrontKindBlockHTML (data) {
  const svc = SERVICES.storefronts; const f = svc?.get(data.id)
  if (!f) return `<div class="oi-custom-section" id="oi-custom-storefront" data-kind="storefrontNode" data-node-id="${esc(data.id)}"><div class="oi-custom-title">◪ Storefront</div><div style="font-size:10px;opacity:.8">The Storefront module is not running.</div></div>`
  const i = svc.info(data.id)
  return `<div class="oi-custom-section" id="oi-custom-storefront" data-kind="storefrontNode" data-node-id="${esc(data.id)}">
    <div class="oi-custom-title">◪ Storefront</div>
    <div style="font-size:10px;opacity:.85;margin:2px 0" data-testid="osfi-sum">${esc(i.text)}</div>
    ${row('Store', `<select data-osfi="storeId" style="flex:1">${storeOpts(svc, f.storeId)}</select>`, 'The store this front opens')}
    ${row('Sign name', `<input type="text" maxlength="40" value="${esc(f.name)}" placeholder="follows the store" data-osfi="name" style="flex:1">`)}
    ${row('Style', `<select data-osfi="style">${opts(F.STYLES, f.style, Object.fromEntries(F.STYLES.map(s => [s, F.STYLE_INFO[s].label])))}</select>`, F.STYLE_INFO[f.style].summary)}
    ${row('Colour', `<input type="text" maxlength="7" value="${esc(f.accent)}" placeholder="from store type" data-osfi="accent" style="width:84px">`, 'A colour like #22e4ff; empty follows the store type')}
    ${row('Facing', `<select data-osfi="facing">${opts([0, 1, 2, 3], f.facing, { 0: 'front to +z', 1: 'quarter turn', 2: 'half turn', 3: 'three quarters' })}</select>`)}
    ${row('Size', `<input type="number" step="0.1" min="0.05" max="8" value="${f.scale}" data-osfi="scale" style="width:60px">`, 'Scale of the building')}
    <div style="font-size:10px;margin:3px 0"><label><input type="checkbox" data-osfi="closed"${f.closed ? ' checked' : ''}> Closed</label> <label><input type="checkbox" data-osfi="sign"${f.sign ? ' checked' : ''}> Sign</label> <label><input type="checkbox" data-osfi="showCount"${f.showCount ? ' checked' : ''}> Item count</label></div>
    <div style="margin:4px 0"><button class="oi-btn-small" data-osfi-act="look" title="Fly to the street in front of it">Look at it</button> <button class="oi-btn-small" data-osfi-act="open" title="Open this store">Walk in</button> <button class="oi-btn-small" data-osfi-act="leave" title="Close the store and come back here">Leave</button> <button class="oi-btn-small" data-osfi-act="aim" title="Move it to where you are aiming">Place at aim</button></div>
    ${row('In container', `<input type="text" placeholder="container id" data-osfi-in="id" style="width:84px">${num('in="x"', 0)}${num('in="y"', 1)}${num('in="z"', 0)}<button class="oi-btn-small" data-osfi-act="in" title="Stand it in that cell (it shrinks to fit)">Put in</button>`, 'A cell of a Container node: x, y, z')}
    <div style="font-size:10px;opacity:.8" data-testid="osfi-msg"></div>
  </div>`
}
export function wireStorefrontKindBlock (root, data) {
  const sec = root.querySelector?.('#oi-custom-storefront'); if (!sec || sec.dataset.wired === '1') return; sec.dataset.wired = '1'
  const s = () => SERVICES.storefronts; const q = (id) => sec.querySelector(`[data-testid="${id}"]`); const msg = (m) => { const e = q('osfi-msg'); if (e) e.textContent = m || '' }
  const v = (g, k) => sec.querySelector(`[data-osfi-${g}="${k}"]`)
  const refresh = () => { const i = s()?.info(data.id); if (i?.ok) q('osfi-sum').textContent = i.text }
  sec.addEventListener('change', (e) => {
    const t = e.target; const k = t.dataset?.osfi; if (!s() || !k) return
    const val = t.type === 'checkbox' ? t.checked : (k === 'facing' || k === 'scale') ? Number(t.value) : t.value
    const r = s().set(data.id, { [k]: val }); msg(r.ok ? '' : r.error); refresh()
  })
  sec.addEventListener('click', (e) => {
    const b = e.target.closest?.('button'); if (!b || !s()) return; const a = b.dataset.osfiAct; let r
    if (a === 'look') r = s().approach(data.id); else if (a === 'open') r = s().open(data.id); else if (a === 'leave') r = s().leave(); else if (a === 'aim') r = s().place(data.id, {})
    else if (a === 'in') r = s().place(data.id, { in: v('in', 'id').value.trim(), cell: [Number(v('in', 'x').value), Number(v('in', 'y').value), Number(v('in', 'z').value)] })
    if (r) msg(r.ok ? (r.supported === false ? 'Placed, but nothing is under that cell.' : '') : r.error); refresh()
  })
  window.addEventListener('omni:storefront-changed', () => { if (sec.isConnected) refresh() })
}
