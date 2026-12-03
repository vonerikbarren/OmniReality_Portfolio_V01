/**
 * ui/OmniMetaInspector.js (V302) - the Inspector block of an OmniMetaNode: name, length, speed, loop, restore, play / pause / stop / seek, the timeline button, the layers and the keys
 * (each removable) and small forms to add a layer or a key. Text is plain (no emoji; the glyph is an escape).
 */
import { SERVICES } from '../utils/OmniExtraKinds.js'
import * as M from '../utils/OmniMetaModel.js'
const esc = (t) => String(t ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))
const row = (label, inner, tip = '') => `<label style="display:flex;align-items:center;gap:6px;font-size:10px;margin:3px 0" title="${esc(tip)}"><span style="width:78px;opacity:.85">${esc(label)}</span>${inner}</label>`
const nowText = (svc, id) => { const n = svc?.now(id); return n ? (n.active ? 'At ' + n.t + ' s of ' + n.length + (n.playing ? ', playing' : n.done ? ', done' : ', paused') : 'Not playing') : '' }
const layerLines = (m) => m.layers.map(l => `<div style="font-size:10px;display:flex;gap:6px;align-items:center"><span style="flex:1">${esc(l.type)}: ${esc(l.name || l.ref || l.text.slice(0, 24))} ${l.start}-${l.end} s${l.show === 'during' ? ' (only then)' : ''} <span style="opacity:.6">${esc(l.id)}</span></span><button class="oi-btn-small" data-oimt-rml="${esc(l.id)}" title="Remove this layer">x</button></div>`).join('') || '<div style="font-size:10px;opacity:.7">No layers yet.</div>'
const keyLines = (m) => m.keys.map(k => `<div style="font-size:10px;display:flex;gap:6px;align-items:center"><span style="flex:1">${k.t} s: ${esc(k.target)} to ${k.pos.join(', ')}${k.say ? ' + says "' + esc(k.say.text.slice(0, 20)) + '"' : ''} <span style="opacity:.6">${esc(k.id)}</span></span><button class="oi-btn-small" data-oimt-rmk="${esc(k.id)}" title="Remove this key">x</button></div>`).join('') || '<div style="font-size:10px;opacity:.7">No keys yet.</div>'

export function metaKindBlockHTML (data) {
  const svc = SERVICES.meta; const m = svc?.get(data.id)
  if (!m) return `<div class="oi-custom-section" id="oi-custom-meta" data-kind="metaNode" data-node-id="${esc(data.id)}"><div class="oi-custom-title">⧉ Meta node</div><div style="font-size:10px;opacity:.8">The Meta module is not running.</div></div>`
  return `<div class="oi-custom-section" id="oi-custom-meta" data-kind="metaNode" data-node-id="${esc(data.id)}">
    <div class="oi-custom-title">⧉ Meta node</div>
    <div style="font-size:10px;opacity:.85;margin:2px 0" data-testid="oimt-sum">${esc(M.describeMeta(m))}</div>
    <div style="font-size:10px;opacity:.85;margin:2px 0" data-testid="oimt-now">${esc(nowText(svc, data.id))}</div>
    ${row('Name', `<input type="text" maxlength="24" value="${esc(m.name)}" data-oimt="name" style="flex:1">`)}
    ${row('Length (s)', `<input type="number" min="1" max="3600" step="1" value="${m.length}" data-oimt="length" style="width:70px">`)}
    ${row('Speed', `<input type="number" min="0.25" max="4" step="0.25" value="${m.speed}" data-oimt="speed" style="width:60px">`)}
    ${row('Loop', `<input type="checkbox" data-oimt="loop"${m.loop ? ' checked' : ''}>`, 'Off = it plays once and stops')}
    ${row('Put back', `<input type="checkbox" data-oimt="restore"${m.restore ? ' checked' : ''}>`, 'On = when it stops, moved or hidden nodes and the camera go back')}
    <div style="margin:4px 0"><button class="oi-btn-small" data-oimt-act="play">Play</button> <button class="oi-btn-small" data-oimt-act="pause">Pause</button> <button class="oi-btn-small" data-oimt-act="stop">Stop</button> <button class="oi-btn-small" data-oimt-act="panel">Open timeline</button></div>
    <div style="font-size:10px;margin:4px 0 2px;opacity:.85">Layers</div><div data-testid="oimt-layers">${layerLines(m)}</div>
    ${row('Add layer', `<select data-oimt-new="type"><option>node</option><option>text</option><option>meta</option></select><input type="text" placeholder="node id or text" data-oimt-new="ref" style="flex:1;min-width:60px"><input type="number" min="0" step="0.5" value="0" data-oimt-new="start" style="width:46px" title="Start (s)"><input type="number" min="0" step="0.5" value="5" data-oimt-new="end" style="width:46px" title="End (s)"><button class="oi-btn-small" data-oimt-act="layer">Add</button>`)}
    <div style="font-size:10px;margin:4px 0 2px;opacity:.85">Keys (move a layer or the camera)</div><div data-testid="oimt-keys">${keyLines(m)}</div>
    ${row('Add key', `<input type="number" min="0" step="0.5" value="0" data-oimt-newk="t" style="width:46px" title="Time (s)"><input type="text" value="camera" data-oimt-newk="target" style="width:70px" title="camera or a layer id"><input type="text" value="0,0,0" data-oimt-newk="pos" style="width:70px" title="x,y,z"><input type="text" placeholder="says..." data-oimt-newk="say" style="flex:1;min-width:50px"><button class="oi-btn-small" data-oimt-act="key">Add</button>`)}
    <div style="font-size:10px;opacity:.8" data-testid="oimt-msg"></div>
  </div>`
}
export function wireMetaKindBlock (root, data) {
  const sec = root.querySelector?.('#oi-custom-meta'); if (!sec || sec.dataset.wired === '1') return; sec.dataset.wired = '1'
  const s = () => SERVICES.meta; const q = (id) => sec.querySelector(`[data-testid="${id}"]`); const msg = (m) => { const e = q('oimt-msg'); if (e) e.textContent = m || '' }
  const refresh = () => { const m = s()?.get(data.id); if (!m) return; q('oimt-sum').textContent = M.describeMeta(m); q('oimt-now').textContent = nowText(s(), data.id); q('oimt-layers').innerHTML = layerLines(m); q('oimt-keys').innerHTML = keyLines(m) }
  sec.addEventListener('change', (e) => {
    const t = e.target; const k = t.dataset?.oimt; if (!s() || !k) return; let r
    if (k === 'name') r = s().set(data.id, { name: t.value }); else if (k === 'length') r = s().set(data.id, { length: Number(t.value) }); else if (k === 'speed') r = s().set(data.id, { speed: Number(t.value) })
    else if (k === 'loop') r = s().set(data.id, { loop: !!t.checked }); else if (k === 'restore') r = s().set(data.id, { restore: !!t.checked })
    if (r) msg(r.ok ? '' : r.error); refresh()
  })
  sec.addEventListener('click', (e) => {
    const b = e.target.closest?.('button'); if (!b || !s()) return; const a = b.dataset.oimtAct; let r; const nv = (g, k) => sec.querySelector(`[data-oimt-${g}="${k}"]`).value
    if (b.dataset.oimtRml) r = s().removeLayer(data.id, b.dataset.oimtRml); else if (b.dataset.oimtRmk) r = s().removeKey(data.id, b.dataset.oimtRmk)
    else if (a === 'play') r = s().play(data.id); else if (a === 'pause') r = s().pause(data.id); else if (a === 'stop') r = s().stop(data.id); else if (a === 'panel') r = s().openPanel(data.id)
    else if (a === 'layer') { const type = nv('new', 'type'); const v = nv('new', 'ref'); r = s().addLayer(data.id, { type, ...(type === 'text' ? { text: v } : { ref: v }), start: Number(nv('new', 'start')), end: Number(nv('new', 'end')) }) }
    else if (a === 'key') { const pos = nv('newk', 'pos').split(',').map(Number); const say = nv('newk', 'say').trim(); r = s().addKey(data.id, { t: Number(nv('newk', 't')), target: nv('newk', 'target').trim() || 'camera', pos, ...(say ? { say: { text: say } } : {}) }) }
    if (r) msg(r.ok ? '' : r.error); refresh()
  })
}
