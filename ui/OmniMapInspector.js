/**
 * ui/OmniMapInspector.js (V305) - the Inspector block of an OmniMapNode: name, style, limit, size and complexity with a Generate button (it refuses to replace a map you edited unless you tick Replace),
 * the parent map, the areas and routes (each removable) with small forms to add one, a link per area, and buttons to open the mini 3D map, fly to an area and light a route.
 * Text is plain (no emoji; the glyph is an escape or from the model).
 */
import { SERVICES } from '../utils/OmniExtraKinds.js'
import * as M from '../utils/OmniMapModel.js'
const esc = (t) => String(t ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))
const row = (label, inner, tip = '') => `<label style="display:flex;align-items:center;gap:6px;font-size:10px;margin:3px 0" title="${esc(tip)}"><span style="width:78px;opacity:.85">${esc(label)}</span>${inner}</label>`
const opts = (list, cur, labels = null) => list.map(k => `<option value="${esc(k)}"${k === cur ? ' selected' : ''}>${esc(labels ? labels[k] : k)}</option>`).join('')
const areaLines = (m) => m.areas.map(a => `<div style="font-size:10px;display:flex;gap:6px;align-items:center"><span style="flex:1">${M.AREA_KINDS[a.kind].glyph} ${esc(a.name)} <span style="opacity:.6">${esc(a.id)}</span> L${a.level} ${a.w}x${a.d}${a.link.type ? ' -> ' + esc(a.link.type) + ' ' + esc(a.link.ref) : ''}</span><button class="oi-btn-small" data-oimp-go="${esc(a.id)}" title="Fly there">Go</button><button class="oi-btn-small" data-oimp-rma="${esc(a.id)}" title="Remove this area and its routes">x</button></div>`).join('') || '<div style="font-size:10px;opacity:.7">No areas.</div>'
const routeLines = (m) => m.routes.map(r => `<div style="font-size:10px;display:flex;gap:6px;align-items:center"><span style="flex:1">${esc(r.a)} - ${esc(r.b)} <span style="opacity:.6">${esc(r.id)}</span></span><button class="oi-btn-small" data-oimp-rmr="${esc(r.id)}" title="Remove this route">x</button></div>`).join('') || '<div style="font-size:10px;opacity:.7">No routes.</div>'

export function mapKindBlockHTML (data) {
  const svc = SERVICES.map; const m = svc?.get(data.id)
  if (!m) return `<div class="oi-custom-section" id="oi-custom-map" data-kind="mapNode" data-node-id="${esc(data.id)}"><div class="oi-custom-title">▦ Map node</div><div style="font-size:10px;opacity:.8">The Map module is not running.</div></div>`
  const c = M.complexityOf(m)
  return `<div class="oi-custom-section" id="oi-custom-map" data-kind="mapNode" data-node-id="${esc(data.id)}">
    <div class="oi-custom-title">▦ Map node</div>
    <div style="font-size:10px;opacity:.85;margin:2px 0" data-testid="oimp-sum">${esc(M.describeMap(m))}</div>
    ${row('Name', `<input type="text" maxlength="40" value="${esc(m.name)}" data-oimp="name" style="flex:1">`)}
    ${row('Limit', `<select data-oimp="limit">${opts(M.LIMIT_NAMES, m.limit, M.LIMITS)}</select>`, 'What happens at the edge of this reality')}
    ${row('Style', `<select data-oimp="style">${opts(M.STYLE_NAMES, m.style, Object.fromEntries(M.STYLE_NAMES.map(k => [k, M.STYLES[k].label])))}</select>`)}
    ${row('Size', `<select data-oimp-gen="size">${opts(M.SIZE_NAMES, m.size)}</select>`, 'How large the reality is')}
    ${row('Complexity', `<input type="number" min="1" max="5" step="1" value="${m.complexity}" data-oimp-gen="complexity" style="width:50px">`, 'More areas, more loops, more levels')}
    ${row('Seed', `<input type="number" min="1" step="1" value="${m.seed}" data-oimp-gen="seed" style="width:90px">`)}
    ${row('Replace', `<input type="checkbox" data-oimp-gen="force"${m.edited ? '' : ' disabled'}>`, m.edited ? 'You edited this map; tick to let Generate replace your areas and routes' : 'Not edited yet')}
    <div style="margin:4px 0"><button class="oi-btn-small" data-oimp-act="generate">Generate</button> <button class="oi-btn-small" data-oimp-act="panel">Open mini map</button> <button class="oi-btn-small" data-oimp-act="clear">Clear route</button></div>
    ${row('Parent map', `<input type="text" placeholder="map id or none" value="${esc(m.parent)}" data-oimp-par="parent" style="flex:1;min-width:60px"><input type="text" placeholder="area" value="${esc(m.parentArea)}" data-oimp-par="area" style="width:50px"><button class="oi-btn-small" data-oimp-act="parent">Set</button>`, 'Put this map inside another map')}
    <div style="font-size:10px;margin:4px 0 2px;opacity:.85" data-testid="oimp-cx">Complexity: ${esc(c.label)} (score ${c.score}, ${c.loops} loops, ${c.levels} levels, ${c.links} links)</div>
    <div style="font-size:10px;margin:4px 0 2px;opacity:.85">Areas</div><div data-testid="oimp-areas">${areaLines(m)}</div>
    ${row('Add area', `<select data-oimp-new="kind">${opts(M.KIND_NAMES, 'plaza')}</select><input type="text" placeholder="name" data-oimp-new="name" style="flex:1;min-width:50px"><input type="number" value="0" min="0" data-oimp-new="x" style="width:40px" title="x cell"><input type="number" value="0" min="0" data-oimp-new="z" style="width:40px" title="z cell"><button class="oi-btn-small" data-oimp-act="area">Add</button>`)}
    ${row('Link area', `<input type="text" placeholder="area" data-oimp-lk="area" style="width:50px"><select data-oimp-lk="type"><option>node</option><option>map</option><option>none</option></select><input type="text" placeholder="id" data-oimp-lk="ref" style="flex:1;min-width:50px"><button class="oi-btn-small" data-oimp-act="link">Link</button>`)}
    <div style="font-size:10px;margin:4px 0 2px;opacity:.85">Routes</div><div data-testid="oimp-routes">${routeLines(m)}</div>
    ${row('Add route', `<input type="text" placeholder="from area" data-oimp-rt="a" style="width:60px"><input type="text" placeholder="to area" data-oimp-rt="b" style="width:60px"><button class="oi-btn-small" data-oimp-act="route">Add</button><button class="oi-btn-small" data-oimp-act="path" title="Light the quickest way between the two">Light way</button>`)}
    <div style="font-size:10px;opacity:.8" data-testid="oimp-msg"></div>
  </div>`
}
export function wireMapKindBlock (root, data) {
  const sec = root.querySelector?.('#oi-custom-map'); if (!sec || sec.dataset.wired === '1') return; sec.dataset.wired = '1'
  const s = () => SERVICES.map; const q = (id) => sec.querySelector(`[data-testid="${id}"]`); const msg = (m) => { const e = q('oimp-msg'); if (e) e.textContent = m || '' }
  const val = (g, k) => sec.querySelector(`[data-oimp-${g}="${k}"]`)
  const refresh = () => { const m = s()?.get(data.id); if (!m) return; q('oimp-sum').textContent = M.describeMap(m); const c = M.complexityOf(m); q('oimp-cx').textContent = `Complexity: ${c.label} (score ${c.score}, ${c.loops} loops, ${c.levels} levels, ${c.links} links)`; q('oimp-areas').innerHTML = areaLines(m); q('oimp-routes').innerHTML = routeLines(m); const f = val('gen', 'force'); if (f) f.disabled = !m.edited }
  sec.addEventListener('change', (e) => {
    const t = e.target; const k = t.dataset?.oimp; if (!s() || !k) return; const r = s().set(data.id, { [k]: t.value }); msg(r.ok ? '' : r.error); refresh()
  })
  sec.addEventListener('click', (e) => {
    const b = e.target.closest?.('button'); if (!b || !s()) return; const a = b.dataset.oimpAct; let r
    if (b.dataset.oimpGo) r = s().goTo(data.id, b.dataset.oimpGo); else if (b.dataset.oimpRma) r = s().removeArea(data.id, b.dataset.oimpRma); else if (b.dataset.oimpRmr) r = s().removeRoute(data.id, b.dataset.oimpRmr)
    else if (a === 'panel') r = s().openPanel(data.id); else if (a === 'clear') r = s().clearRoute(data.id)
    else if (a === 'generate') r = s().generate(data.id, { size: val('gen', 'size').value, complexity: Number(val('gen', 'complexity').value), seed: Number(val('gen', 'seed').value), force: !!val('gen', 'force').checked })
    else if (a === 'parent') r = s().setParent(data.id, val('par', 'parent').value.trim(), val('par', 'area').value.trim())
    else if (a === 'area') r = s().addArea(data.id, { kind: val('new', 'kind').value, name: val('new', 'name').value, x: Number(val('new', 'x').value), z: Number(val('new', 'z').value) })
    else if (a === 'link') { const t = val('lk', 'type').value; r = s().linkArea(data.id, val('lk', 'area').value.trim(), t === 'none' ? null : { type: t, ref: val('lk', 'ref').value.trim() }) }
    else if (a === 'route') r = s().addRoute(data.id, val('rt', 'a').value.trim(), val('rt', 'b').value.trim())
    else if (a === 'path') r = s().route(data.id, val('rt', 'a').value.trim(), val('rt', 'b').value.trim())
    if (r) msg(r.ok ? (r.length !== undefined ? 'Route: ' + r.path.join(' > ') + ' (' + r.length + ' cells)' : '') : r.error); refresh()
  })
  window.addEventListener('omni:map-changed', () => { if (sec.isConnected) refresh() })
}
