/**
 * ui/OmniContainerPalette.js (V306) - the sandbox palette: a small window of tiles (room, hall, apartment, tower, dome, ring, pavilion, orb house, blank). Click one and it is placed where you
 * are aiming (the floor under the middle of the screen), snapped to the voxel lattice, and selected. Text goes in with textContent only.
 */
import * as C from '../utils/OmniContainerModel.js'
let panel = null
const css = 'position:fixed;left:12px;top:70px;width:min(92vw,300px);z-index:9000;background:rgba(6,10,20,.95);color:#dfe8ff;border:1px solid #1d4f66;border-radius:10px;font:12px system-ui,sans-serif;padding:8px;box-shadow:0 6px 24px rgba(0,0,0,.5)'
const el = (tag, props = {}, kids = []) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(props)) { if (k === 'text') e.textContent = v; else if (k === 'style') e.style.cssText = v; else if (k.startsWith('data-')) e.setAttribute(k, v); else e[k] = v } for (const c of kids) e.append(c); return e }
export function openContainerPalette (svc) {
  if (typeof document === 'undefined') return null; closeContainerPalette()
  const note = el('div', { style: 'font-size:11px;opacity:.85;min-height:28px;margin-top:6px', 'data-testid': 'omni-container-note' }); note.textContent = 'Click a tile to put one where you are aiming. It snaps to the voxel lattice.'
  const unit = el('select', { style: 'margin-left:6px', 'data-testid': 'omni-container-unit' }); for (const u of C.UNITS) { const o = el('option', { value: String(u), text: u + ' per room (' + C.cellSize(u) + ' units)' }); if (u === 4) o.selected = true; unit.append(o) }
  const grid = el('div', { style: 'display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin-top:6px' })
  for (const p of C.presets()) {
    const b = el('button', { className: 'oi-btn-small', title: p.summary, style: 'padding:8px 2px;text-align:center', 'data-preset': p.name }); b.textContent = p.glyph + ' ' + p.label
    b.addEventListener('click', () => { const r = svc.create({ preset: p.name, unit: Number(unit.value), select: true }); note.textContent = r.ok ? p.label + ' placed at ' + r.position.map(v => Math.round(v * 10) / 10).join(', ') + ' (' + r.nodeId + ')' : r.error }); grid.append(b)
  }
  const head = el('div', { style: 'display:flex;align-items:center;gap:6px' }, [el('div', { style: 'font-weight:600;flex:1', text: '▣ Sandbox objects' })]); const x = el('button', { className: 'oi-btn-small', text: 'x', title: 'Close' }); x.addEventListener('click', () => closeContainerPalette()); head.append(x)
  const row = el('div', { style: 'display:flex;align-items:center;margin-top:6px;font-size:11px' }, [el('span', { text: 'Cell size' }), unit])
  const box = el('div', { style: css, 'data-testid': 'omni-container-palette' }, [head, row, grid, note]); document.body.append(box); panel = { box }; return panel
}
export function closeContainerPalette () { if (panel) { panel.box.remove(); panel = null } }
