/**
 * ui/OmniContainerInspector.js (V306) - the Inspector block of an OmniContainer: name, voxel unit, preset (replacing an edited one needs Replace), numbers (cells, enclosed inside, rooms touched),
 * Snap / Probe here / Sandbox palette, a cell fill tool, door names and links, and the smaller containers inside (with a form to add one). Text is plain (no emoji; glyphs are escapes).
 */
import { SERVICES } from '../utils/OmniExtraKinds.js'
import * as C from '../utils/OmniContainerModel.js'
const esc = (t) => String(t ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))
const row = (label, inner, tip = '') => `<label style="display:flex;align-items:center;gap:6px;font-size:10px;margin:3px 0" title="${esc(tip)}"><span style="width:78px;opacity:.85">${esc(label)}</span>${inner}</label>`
const opts = (list, cur, labels = null) => list.map(k => `<option value="${esc(k)}"${String(k) === String(cur) ? ' selected' : ''}>${esc(labels ? labels[k] : k)}</option>`).join('')
const num = (g, v, w = 38, t = '') => `<input type="number" value="${v}" min="0" max="63" data-oict-${g} style="width:${w}px" title="${esc(t)}">`
const kidLines = (c) => { const out = []; const walk = (x, path, depth) => { for (const ch of x.children) { const p = [...path, ch.id]; out.push(`<div style="font-size:10px;display:flex;gap:6px;align-items:center;padding-left:${depth * 10}px"><span style="flex:1">${esc(ch.name)} <span style="opacity:.6">${esc(p.join('/'))}</span> k${ch.k} at ${ch.offset.join(',')} (${ch.container.size.join('x')}, ${ch.container.cells.length} cells)</span><button class="oi-btn-small" data-oict-rmk="${esc(p.join('/'))}" title="Remove this container">x</button></div>`); walk(ch.container, p, depth + 1) } }; walk(c, [], 0); return out.join('') || '<div style="font-size:10px;opacity:.7">Nothing inside yet.</div>' }
const doorLines = (c) => Object.entries(c.doors).map(([k, d]) => `<div style="font-size:10px">${esc(k)}: ${esc(d.name)}${d.link.type ? ' -> ' + esc(d.link.type) + ' ' + esc(d.link.ref) : ''}</div>`).join('') || '<div style="font-size:10px;opacity:.7">No doors.</div>'
const statLine = (svc, id, c) => { const s = C.statsOf(c); const r = svc?.rooms(id); return `${s.cells} cells (${s.byRole.wall} wall, ${s.byRole.floor} floor, ${s.byRole.glass} glass, ${s.byRole.door} door), ${s.enclosed} enclosed = ${s.enclosedVolume} cubic units, ${s.children} inside${r?.ok ? ', touches ' + r.count + ' voxel room' + (r.count === 1 ? '' : 's') : ''}` }

export function containerKindBlockHTML (data) {
  const svc = SERVICES.containers; const c = svc?.get(data.id)
  if (!c) return `<div class="oi-custom-section" id="oi-custom-container" data-kind="containerNode" data-node-id="${esc(data.id)}"><div class="oi-custom-title">▣ Container</div><div style="font-size:10px;opacity:.8">The Container module is not running.</div></div>`
  return `<div class="oi-custom-section" id="oi-custom-container" data-kind="containerNode" data-node-id="${esc(data.id)}">
    <div class="oi-custom-title">▣ Container</div>
    <div style="font-size:10px;opacity:.85;margin:2px 0" data-testid="oict-sum">${esc(C.describeContainer(c))}</div>
    <div style="font-size:10px;opacity:.75;margin:2px 0" data-testid="oict-stat">${esc(statLine(svc, data.id, c))}</div>
    ${row('Name', `<input type="text" maxlength="40" value="${esc(c.name)}" data-oict="name" style="flex:1">`)}
    ${row('Voxel unit', `<select data-oict="unit">${opts(C.UNITS, c.unit, Object.fromEntries(C.UNITS.map(u => [u, u + ' per room (' + C.cellSize(u) + ' units)'])))}</select>`, 'How many cells fit across one voxel room')}
    ${row('Solid', `<input type="checkbox" data-oict="solid"${c.solid ? ' checked' : ''}>`, 'Walls, glass and floors stop the camera (doors let it through)')}
    ${row('Preset', `<select data-oict-pre="preset">${opts(C.PRESET_NAMES, c.preset, Object.fromEntries(C.PRESET_NAMES.map(n => [n, C.PRESET_INFO[n].label])))}</select><label title="A preset replaces everything; tick to allow it after you edited"><input type="checkbox" data-oict-pre="force"${c.edited ? '' : ' disabled'}> Replace</label><button class="oi-btn-small" data-oict-act="preset">Apply</button>`)}
    <div style="margin:4px 0"><button class="oi-btn-small" data-oict-act="snap" title="Line it up with the voxel lattice">Snap</button> <button class="oi-btn-small" data-oict-act="aim" title="Move it to where you are aiming">Place at aim</button> <button class="oi-btn-small" data-oict-act="probe" title="What is at the camera, inside this container?">Probe here</button> <button class="oi-btn-small" data-oict-act="palette">Sandbox palette</button></div>
    ${row('Fill cells', `<select data-oict-fill="role">${opts([...C.ROLES, 'none'], 'wall')}</select>${num('fill="x0"', 0)}${num('fill="y0"', 0)}${num('fill="z0"', 0)}${num('fill="x1"', 0)}${num('fill="y1"', 0)}${num('fill="z1"', 0)}<button class="oi-btn-small" data-oict-act="fill">Fill</button>`, 'Two corners, in cells; role none clears')}
    ${row('Door', `${num('door="x"', 0)}${num('door="y"', 1)}${num('door="z"', 0)}<input type="text" placeholder="name" data-oict-door="name" style="width:60px"><select data-oict-door="type"><option>none</option><option>node</option><option>map</option></select><input type="text" placeholder="id" data-oict-door="ref" style="flex:1;min-width:40px"><button class="oi-btn-small" data-oict-act="door">Set</button>`, 'Name a door cell and make it lead to a node or map')}
    <div data-testid="oict-doors">${doorLines(c)}</div>
    <div style="font-size:10px;margin:4px 0 2px;opacity:.85">Containers inside</div><div data-testid="oict-kids">${kidLines(c)}</div>
    ${row('Add inside', `<select data-oict-kid="preset">${opts(C.PRESET_NAMES, 'room', Object.fromEntries(C.PRESET_NAMES.map(n => [n, C.PRESET_INFO[n].label])))}</select><select data-oict-kid="k">${opts(C.KS, 2, Object.fromEntries(C.KS.map(k => [k, 'k' + k])))}</select>${num('kid="x"', 1)}${num('kid="y"', 1)}${num('kid="z"', 1)}<input type="text" placeholder="in (path)" data-oict-kid="path" style="width:50px"><button class="oi-btn-small" data-oict-act="kid">Add</button>`, 'A smaller container, k times finer, at a cell of the parent; path = ids of containers to go into')}
    <div style="font-size:10px;opacity:.8" data-testid="oict-msg"></div>
  </div>`
}
export function wireContainerKindBlock (root, data) {
  const sec = root.querySelector?.('#oi-custom-container'); if (!sec || sec.dataset.wired === '1') return; sec.dataset.wired = '1'
  const s = () => SERVICES.containers; const q = (id) => sec.querySelector(`[data-testid="${id}"]`); const msg = (m) => { const e = q('oict-msg'); if (e) e.textContent = m || '' }
  const v = (g, k) => sec.querySelector(`[data-oict-${g}="${k}"]`); const n = (g, k) => Number(v(g, k).value)
  const refresh = () => { const c = s()?.get(data.id); if (!c) return; q('oict-sum').textContent = C.describeContainer(c); q('oict-stat').textContent = statLine(s(), data.id, c); q('oict-doors').innerHTML = doorLines(c); q('oict-kids').innerHTML = kidLines(c); const f = v('pre', 'force'); if (f) f.disabled = !c.edited }
  sec.addEventListener('change', (e) => { const t = e.target; const k = t.dataset?.oict; if (!s() || !k) return; const r = s().set(data.id, { [k]: k === 'unit' ? Number(t.value) : k === 'solid' ? t.checked : t.value }); msg(r.ok ? '' : r.error); refresh() })
  sec.addEventListener('click', (e) => {
    const b = e.target.closest?.('button'); if (!b || !s()) return; const a = b.dataset.oictAct; let r
    if (b.dataset.oictRmk) { const p = b.dataset.oictRmk.split('/'); r = s().removeChild(data.id, p.slice(0, -1), p.at(-1)) }
    else if (a === 'snap') r = s().snap(data.id); else if (a === 'aim') r = s().place(data.id, {}); else if (a === 'palette') r = s().openPalette()
    else if (a === 'probe') { r = s().probe(data.id); if (r.ok) { msg(r.hit ? 'You are in a ' + r.role + ' cell at ' + r.cell.join(',') + (r.path.length ? ' of ' + r.path.join('/') : '') : r.inside ? 'You are in an open cell at ' + r.cell.join(',') + (r.enclosed ? ' (enclosed)' : '') + (r.path.length ? ' of ' + r.path.join('/') : '') : 'You are outside this container.'); return } }
    else if (a === 'preset') r = s().applyPreset(data.id, v('pre', 'preset').value, { force: !!v('pre', 'force').checked })
    else if (a === 'fill') r = s().fill(data.id, [n('fill', 'x0'), n('fill', 'y0'), n('fill', 'z0')], [n('fill', 'x1'), n('fill', 'y1'), n('fill', 'z1')], v('fill', 'role').value)
    else if (a === 'door') { const t = v('door', 'type').value; r = s().door(data.id, n('door', 'x'), n('door', 'y'), n('door', 'z'), { name: v('door', 'name').value, link: t === 'none' ? { type: '', ref: '' } : { type: t, ref: v('door', 'ref').value.trim() } }) }
    else if (a === 'kid') r = s().addChild(data.id, v('kid', 'path').value.split('/').filter(Boolean), { preset: v('kid', 'preset').value, k: Number(v('kid', 'k').value), offset: [n('kid', 'x'), n('kid', 'y'), n('kid', 'z')] })
    if (r) msg(r.ok ? (r.inside === false ? 'Placed, but it is not enclosed by the container around it.' : '') : r.error); refresh()
  })
  window.addEventListener('omni:container-changed', () => { if (sec.isConnected) refresh() })
}
