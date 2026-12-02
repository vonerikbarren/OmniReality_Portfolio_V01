/**
 * ui/OmniOrbitInspector.js (V299) - the Inspector block of an OrbitNode: mode, the node it is attached to, radius, tilt, turns, the arcs, presets, and Start / Let go.
 * Text is plain (no emoji; the glyph is an escape).
 */
import { SERVICES } from '../utils/OmniExtraKinds.js'
import * as O from '../utils/OmniOrbitModel.js'
import * as R from '../utils/OmniOrbitRideModel.js'
const esc = (t) => String(t ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))
const row = (label, inner, tip = '') => `<label style="display:flex;align-items:center;gap:6px;font-size:10px;margin:3px 0" title="${esc(tip)}"><span style="width:70px;opacity:.85">${esc(label)}</span>${inner}</label>`
const opts = (list, cur, lab) => list.map(v => `<option value="${esc(v)}"${v === cur ? ' selected' : ''}>${esc(lab ? lab(v) : v)}</option>`).join('')
const arcLines = (o) => o.arcs.map(a => `<div style="font-size:10px;display:flex;gap:6px;align-items:center"><code>${esc(a.plane)}</code><span style="flex:1">${esc(O.degToClock(a.from))} to ${esc(O.degToClock(a.to))} ${esc(a.dir)}, ${a.seconds} s${a.repeat > 1 ? ' x' + a.repeat : ''}${a.bounce ? ' bounce' : ''}</span><button class="oi-btn-small" data-oior-rm="${esc(a.id)}" title="Remove this arc">x</button></div>`).join('')

export function orbitKindBlockHTML (data) {
  const s = SERVICES.orbitnode; const o = s?.get(data.id)
  if (!o) return `<div class="oi-custom-section" id="oi-custom-orbit" data-kind="orbitNode" data-node-id="${esc(data.id)}"><div class="oi-custom-title">○ Orbit node</div><div style="font-size:10px;opacity:.8">The Orbit module is not running.</div></div>`
  return `<div class="oi-custom-section" id="oi-custom-orbit" data-kind="orbitNode" data-node-id="${esc(data.id)}">
    <div class="oi-custom-title">○ Orbit node</div>
    <div style="font-size:10px;opacity:.85;margin:2px 0" data-testid="oior-sum">${esc(R.describeOrbit(o))}</div>
    ${row('Who rides', `<select data-oior="mode">${opts(O.MODES, o.mode, m => (m === 'camera' ? 'camera (outside view)' : 'a node'))}</select>`, 'camera: you ride the path around a node. node: a node rides the path around this one.')}
    ${row('Node', `<input type="text" maxlength="64" value="${esc(o.target ?? '')}" placeholder="node id" data-oior="target" style="flex:1"><button class="oi-btn-small" data-oior-act="sel" title="Use the selected node">Use selected</button>`, 'camera mode: the node you circle (empty = this node). node mode: the node that rides.')}
    ${row('Radius', `<input type="number" min="0.1" max="10000" step="0.5" value="${o.radius}" data-oior="radius" style="width:70px">`)}
    ${row('Tilt', ['x', 'y', 'z'].map(k => `<input type="number" step="5" value="${o.tilt[k]}" data-oior-tilt="${k}" style="width:50px" title="Tilt ${k} in degrees">`).join(''))}
    ${row('Turns', `<input type="number" min="0" max="64" value="${o.iterations}" data-oior="iterations" style="width:50px" title="0 = forever">`, 'How many times the whole path repeats. 0 = forever.')}
    ${row('Look around', `<input type="checkbox" data-oior="freeLook"${o.freeLook ? ' checked' : ''}>`, 'While riding, dragging turns your view (inside a cone). You never move.')}
    ${row('Preset', `<select data-oior-new="preset">${opts(O.ORBIT_PRESETS.map(p => p.id), '', id => O.ORBIT_PRESETS.find(p => p.id === id).label)}</select><button class="oi-btn-small" data-oior-act="preset">Apply</button>`)}
    <div style="font-size:10px;margin:4px 0 2px;opacity:.85">Arcs (clock notation: 12 = up, 3 = right, 6 = down, 9 = left)</div>
    <div data-testid="oior-arcs">${arcLines(o)}</div>
    ${row('Add arc', `<select data-oior-new="plane">${opts(O.PLANES, 'xy')}</select><input type="text" value="12" data-oior-new="from" style="width:34px" title="Start (clock hour or degrees)"><input type="text" value="6" data-oior-new="to" style="width:34px" title="End"><input type="number" value="8" min="0.05" data-oior-new="seconds" style="width:44px" title="Seconds"><button class="oi-btn-small" data-oior-act="arc">Add</button>`)}
    <div style="margin:4px 0;display:flex;gap:4px;flex-wrap:wrap"><button class="oi-btn-small" data-oior-act="start" title="Start the ride">Start</button><button class="oi-btn-small" data-oior-act="stop" title="Let go">Let go</button></div>
    <div style="font-size:10px;opacity:.8" data-testid="oior-msg"></div>
  </div>`
}
export function wireOrbitKindBlock (root, data) {
  const sec = root.querySelector?.('#oi-custom-orbit'); if (!sec || sec.dataset.wired === '1') return; sec.dataset.wired = '1'
  const s = () => SERVICES.orbitnode; const q = (id) => sec.querySelector(`[data-testid="${id}"]`); const msg = (m) => { const e = q('oior-msg'); if (e) e.textContent = m || '' }
  const nv = (k) => sec.querySelector(`[data-oior-new="${k}"]`).value
  const refresh = () => { const o = s()?.get(data.id); if (!o) return; q('oior-sum').textContent = R.describeOrbit(o); q('oior-arcs').innerHTML = arcLines(o) }
  sec.addEventListener('change', (e) => {
    const t = e.target; if (!s()) return; let r
    if (t.dataset?.oiorTilt) r = s().set(data.id, { tilt: { [t.dataset.oiorTilt]: Number(t.value) } })
    else if (t.dataset?.oior) { const k = t.dataset.oior; r = s().set(data.id, { [k]: k === 'freeLook' ? !!t.checked : (k === 'radius' || k === 'iterations') ? Number(t.value) : t.value }) }
    if (r) msg(r.ok ? '' : r.error); refresh()
  })
  sec.addEventListener('click', (e) => {
    const b = e.target.closest?.('button'); if (!b || !s()) return; const a = b.dataset.oiorAct; let r
    if (b.dataset.oiorRm) r = s().removeArc(data.id, b.dataset.oiorRm)
    else if (a === 'sel') { const sid = s().omniNode?.getSelectedId?.(); r = sid ? s().set(data.id, { target: sid }) : { ok: false, error: 'Select a node first.' }; if (r.ok) sec.querySelector('[data-oior="target"]').value = sid }
    else if (a === 'preset') r = s().preset(data.id, nv('preset'))
    else if (a === 'arc') r = s().addArc(data.id, { plane: nv('plane'), from: nv('from'), to: nv('to'), seconds: Number(nv('seconds')) })
    else if (a === 'start') r = s().start(data.id); else if (a === 'stop') r = s().stop(data.id)
    if (r) msg(r.ok ? '' : r.error); refresh()
  })
}
