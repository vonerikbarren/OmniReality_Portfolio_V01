/**
 * ui/OmniMapPanel.js (V305) - the mini 3D map and the tree of maps.
 *   A small window with a tilted, turnable model of one map (drag to turn and tilt, wheel to zoom, click an area to pick it), a pulsing "you are here" marker with the way you face,
 *   the route that is lit, and under it the tree of all maps (who is inside whom, with how big each is). Buttons: Go there, Route from here, Follow link.
 *   Drawn on a 2D canvas from the pure model (utils/OmniMapModel.js: projectPoint, pickArea), so it is cheap and needs no second renderer. Text goes in with textContent only.
 */
import * as M from '../utils/OmniMapModel.js'

let panel = null
const css = 'position:fixed;right:12px;top:70px;width:min(92vw,340px);z-index:9000;background:rgba(8,12,24,.94);color:#dfe8ff;border:1px solid #2a3a66;border-radius:10px;font:12px system-ui,sans-serif;padding:8px;box-shadow:0 6px 24px rgba(0,0,0,.5)'
const el = (tag, props = {}, kids = []) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(props)) { if (k === 'text') e.textContent = v; else if (k === 'style') e.style.cssText = v; else if (k.startsWith('data-')) e.setAttribute(k, v); else e[k] = v } for (const c of kids) e.append(c); return e }
const btn = (text, title, fn) => { const b = el('button', { text, title, className: 'oi-btn-small' }); b.addEventListener('click', fn); return b }

export function openMapPanel (svc, id) {
  if (typeof document === 'undefined') return null
  closeMapPanel()
  const W = 316, H = 240; const canvas = el('canvas', { width: W, height: H, style: 'width:100%;border-radius:6px;background:#050912;touch-action:none;cursor:grab', 'data-testid': 'omni-map-canvas' })
  const title = el('div', { style: 'font-weight:600;flex:1', 'data-testid': 'omni-map-title' }); const info = el('div', { style: 'font-size:11px;opacity:.9;margin:4px 0;min-height:30px', 'data-testid': 'omni-map-info' })
  const tree = el('div', { style: 'max-height:150px;overflow:auto;font-size:11px;margin-top:4px', 'data-testid': 'omni-map-tree' })
  const st = { id, view: { yaw: 0.6, pitch: 0.95, scale: 1, cx: W / 2, cy: H / 2 + 14 }, zoom: 1, selected: null, route: null, raf: 0, drag: null, last: 0, svc }
  const head = el('div', { style: 'display:flex;align-items:center;gap:6px;margin-bottom:4px' }, [title, btn('Top', 'Look straight down', () => { st.view.pitch = 1.45; draw() }), btn('Fit', 'Fit the whole map', () => { st.zoom = 1; draw() }), btn('x', 'Close', () => closeMapPanel())])
  const acts = el('div', { style: 'display:flex;gap:6px;flex-wrap:wrap' }, [
    btn('Go there', 'Fly to the picked area', () => { if (st.selected) say(svc.goTo(st.id, st.selected)) }), btn('Route from here', 'Light the quickest way from where you are to the picked area', () => { if (st.selected) routeFromHere() }),
    btn('Follow link', 'Go to what the picked area links to', () => { if (st.selected) say(svc.follow(st.id, st.selected)) }), btn('Clear route', 'Turn the lit route off', () => { st.route = null; svc.clearRoute(st.id); draw() })])
  const box = el('div', { style: css, 'data-testid': 'omni-map-panel' }, [head, canvas, info, acts, tree]); document.body.append(box)
  const say = (r) => { if (r && r.ok === false) info.textContent = r.error; refreshInfo() }
  const map = () => svc.get(st.id)
  const routeFromHere = () => { const w = svc.where(st.id); if (!w?.ok) { info.textContent = w?.error || 'You are not on this map.'; return } const from = w.area ?? w.nearest; const r = svc.route(st.id, from, st.selected); st.route = r.ok ? r.points : null; info.textContent = r.ok ? 'Route: ' + r.path.join(' > ') + ' (' + r.length + ' cells)' : r.error; draw() }
  const refreshInfo = () => {
    const m = map(); if (!m) return; const a = m.areas.find(x => x.id === st.selected); if (!a) { info.textContent = M.describeMap(m); return }
    info.textContent = M.AREA_KINDS[a.kind].glyph + ' ' + a.name + ' (' + a.id + '): ' + a.kind + ', level ' + a.level + ', ' + a.w + ' by ' + a.d + (a.link?.type ? ', links to ' + a.link.type + ' ' + a.link.ref : '')
  }
  const refreshTree = () => {
    tree.textContent = ''; const flat = M.flattenTree(svc.tree()); if (!flat.length) { tree.textContent = 'No maps.'; return }
    for (const n of flat) { const row = el('div', { style: 'padding:1px 0;cursor:pointer;padding-left:' + (n.depth * 12) + 'px;' + (n.id === st.id ? 'color:#ffd84a;font-weight:600' : ''), title: 'Open this map' }); row.textContent = (n.depth ? '└ ' : '') + n.name + ' - ' + n.areas + ' areas, ' + n.routes + ' routes' + (n.broken ? ' (parent missing)' : ''); row.dataset.mapId = n.id; row.addEventListener('click', () => { st.id = n.id; st.selected = null; st.route = null; refreshAll() }); tree.append(row) }
  }
  const refreshAll = () => { title.textContent = map()?.name ?? 'Map'; refreshInfo(); refreshTree(); draw() }
  const ctx = canvas.getContext('2d')
  function draw () {
    const m = map(); if (!m || !ctx) return; st.view.scale = M.fitScale(m, W, H) * st.zoom; const v = st.view; const P = (x, y, z) => M.projectPoint([x, y, z], v)
    ctx.clearRect(0, 0, W, H); const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#0a1226'); g.addColorStop(1, '#04070f'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H)
    const E = M.extentOf(m); const poly = (pts, fill, stroke, lw = 1) => { ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.closePath(); if (fill) { ctx.fillStyle = fill; ctx.fill() } if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke() } }
    poly([P(-E, 0, -E), P(E, 0, -E), P(E, 0, E), P(-E, 0, E)], M.STYLES[m.style].floor, m.limit === 'void' ? '#ff4d5e' : m.limit === 'wrap' ? '#7ffcff' : '#ffd84a', 2)
    ctx.strokeStyle = 'rgba(51,224,255,.14)'; ctx.lineWidth = 1; const step = Math.max(4, Math.round(M.dimOf(m.size) / 12)); for (let i = 0; i <= M.dimOf(m.size); i += step) { const q = (i - M.dimOf(m.size) / 2) * M.TILE; const a = P(-E, 0, q), b = P(E, 0, q), c = P(q, 0, -E), d = P(q, 0, E); ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.moveTo(c[0], c[1]); ctx.lineTo(d[0], d[1]); ctx.stroke() }
    ctx.lineJoin = 'round'
    for (const r of m.routes) { const pl = M.polylineOf(m, r).map(p => { const w = M.cellToWorld(m, p[0], p[1], p[2]); return P(w[0], w[1] + 0.4, w[2]) }); if (pl.length < 2) continue; ctx.beginPath(); pl.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.strokeStyle = M.STYLES[m.style].route; ctx.globalAlpha = 0.75; ctx.lineWidth = 1.6; ctx.stroke(); ctx.globalAlpha = 1 }
    const order = m.areas.map(a => ({ a, w: M.areaWorld(m, a) })).sort((p, q) => P(p.w[0], 0, p.w[2])[2] - P(q.w[0], 0, q.w[2])[2])
    for (const { a, w } of order) {
      const x0 = (a.x - M.dimOf(m.size) / 2) * M.TILE, z0 = (a.z - M.dimOf(m.size) / 2) * M.TILE, x1 = x0 + a.w * M.TILE, z1 = z0 + a.d * M.TILE; const h = 0.5 + a.level * M.LEVEL_H; const c = M.AREA_KINDS[a.kind].color
      const side = (p, q) => poly([P(p[0], 0, p[1]), P(q[0], 0, q[1]), P(q[0], h, q[1]), P(p[0], h, p[1])], 'rgba(10,16,34,.9)', c + '66')
      side([x0, z0], [x1, z0]); side([x1, z0], [x1, z1]); side([x1, z1], [x0, z1]); side([x0, z1], [x0, z0])
      poly([P(x0, h, z0), P(x1, h, z0), P(x1, h, z1), P(x0, h, z1)], c + '55', st.selected === a.id ? '#ffffff' : c, st.selected === a.id ? 2.5 : 1.2)
      if (a.kind === 'tower' || a.kind === 'gate') { const t = P(w[0], h + 6, w[2]), b = P(w[0], h, w[2]); ctx.beginPath(); ctx.moveTo(b[0], b[1]); ctx.lineTo(t[0], t[1]); ctx.strokeStyle = c; ctx.lineWidth = 2; ctx.stroke() }
      const lp = P(w[0], h + 1, w[2]); ctx.fillStyle = a.link?.type ? '#ffffff' : c; ctx.font = '12px system-ui,sans-serif'; ctx.textAlign = 'center'; ctx.fillText(M.AREA_KINDS[a.kind].glyph, lp[0], lp[1]); if (v.scale > 0.9 || st.selected === a.id) { ctx.font = '10px system-ui,sans-serif'; ctx.fillText(a.name, lp[0], lp[1] + 12) }
    }
    if (st.route && st.route.length > 1) { ctx.beginPath(); st.route.forEach((p, i) => { const w = M.cellToWorld(m, p[0], p[1], p[2]); const q = P(w[0], w[1] + 1.2, w[2]); i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]) }); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3.2; ctx.stroke() }
    const here = svc.where(st.id); if (here?.ok && here.local) { const lx = Math.max(-E, Math.min(E, here.local[0])), lz = Math.max(-E, Math.min(E, here.local[2])); const q = P(lx, here.local[1] > 0 ? 1 : 0.5, lz); const pulse = 5 + 2 * Math.sin((typeof performance !== 'undefined' ? performance.now() : 0) / 250); ctx.beginPath(); ctx.arc(q[0], q[1], pulse, 0, Math.PI * 2); ctx.fillStyle = here.inside ? '#ffffff' : '#ff4d5e'; ctx.fill(); ctx.strokeStyle = '#33e0ff'; ctx.lineWidth = 1.5; ctx.stroke(); if (Number.isFinite(here.facing)) { const f = P(lx + Math.sin(here.facing) * 6, 0.5, lz + Math.cos(here.facing) * 6); ctx.beginPath(); ctx.moveTo(q[0], q[1]); ctx.lineTo(f[0], f[1]); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.stroke() } }
    ctx.fillStyle = 'rgba(223,232,255,.55)'; ctx.font = '10px system-ui,sans-serif'; ctx.textAlign = 'left'; ctx.fillText('drag to turn and tilt, wheel to zoom, click an area', 6, H - 6)
  }
  canvas.addEventListener('pointerdown', (e) => { st.drag = { x: e.clientX, y: e.clientY, moved: false }; try { canvas.setPointerCapture(e.pointerId) } catch (_) { /* no capture */ } canvas.style.cursor = 'grabbing' })
  canvas.addEventListener('pointermove', (e) => { const d = st.drag; if (!d) return; const dx = e.clientX - d.x, dy = e.clientY - d.y; if (Math.abs(dx) + Math.abs(dy) > 3) d.moved = true; if (d.moved) { st.view.yaw += dx * 0.01; st.view.pitch = Math.max(0.2, Math.min(1.45, st.view.pitch + dy * 0.008)); d.x = e.clientX; d.y = e.clientY; draw() } })
  canvas.addEventListener('pointerup', (e) => { const d = st.drag; st.drag = null; canvas.style.cursor = 'grab'; if (!d || d.moved) return; const r = canvas.getBoundingClientRect(); const sx = (e.clientX - r.left) * (W / r.width), sy = (e.clientY - r.top) * (H / r.height); const m = map(); st.selected = m ? M.pickArea(m, { ...st.view, scale: M.fitScale(m, W, H) * st.zoom }, sx, sy) : null; refreshInfo(); draw() })
  canvas.addEventListener('wheel', (e) => { e.preventDefault(); st.zoom = Math.max(0.4, Math.min(6, st.zoom * (e.deltaY < 0 ? 1.15 : 0.87))); draw() }, { passive: false })
  const changed = () => { if (st.id && map()) refreshAll(); else closeMapPanel() }; window.addEventListener('omni:map-changed', changed)
  const loop = (t) => { if (!panel) return; if (t - st.last > 66) { st.last = t; draw() } st.raf = requestAnimationFrame(loop) }
  panel = { box, st, canvas, draw, refreshAll, dispose () { cancelAnimationFrame(st.raf); window.removeEventListener('omni:map-changed', changed); box.remove() } }
  refreshAll(); if (typeof requestAnimationFrame === 'function') st.raf = requestAnimationFrame(loop)
  return panel
}
export function closeMapPanel () { if (panel) { panel.dispose(); panel = null } }
export const mapPanelState = () => (panel ? { id: panel.st.id, selected: panel.st.selected, hasRoute: !!panel.st.route, yaw: panel.st.view.yaw, pitch: panel.st.view.pitch } : null)
/** where an area is on the screen right now (client pixels), so a click can be sent there */
export function mapPanelAreaScreen (areaId) {
  if (!panel) return null; const m = panel.st.svc.get(panel.st.id); const a = m?.areas.find(x => x.id === areaId); if (!a) return null
  const w = M.areaWorld(m, a); const view = { ...panel.st.view, scale: M.fitScale(m, 316, 240) * panel.st.zoom }; const [sx, sy] = M.projectPoint([w[0], w[1] + 1, w[2]], view); const r = panel.canvas.getBoundingClientRect()
  return { x: r.left + sx * (r.width / 316), y: r.top + sy * (r.height / 240) }
}
