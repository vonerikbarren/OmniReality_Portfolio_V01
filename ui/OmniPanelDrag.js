/**
 * ui/OmniPanelDrag.js (V312) - makes a floating panel movable: press and drag its handle (mouse, touch or pen). The panel keeps its place for the rest of the session and, when the
 * browser allows, between visits ('omni:panel-pos-v1'); it can never be dragged fully off screen, and a window resize pulls it back. Buttons, inputs and selects inside the handle
 * still work (a press on them does not start a drag).
 */
const KEY = 'omni:panel-pos-v1'
const mem = new Map()
const store = (all) => { try { globalThis.localStorage?.setItem(KEY, JSON.stringify(all)) } catch (_) { /* no storage */ } }
const load = () => { try { const o = JSON.parse(globalThis.localStorage?.getItem(KEY) || '{}'); return o && typeof o === 'object' ? o : {} } catch (_) { return {} } }
const clampTo = (x, y, w, h) => ({ x: Math.min(Math.max(-w + 60, x), Math.max(0, innerWidth - 60)), y: Math.min(Math.max(0, y), Math.max(0, innerHeight - 40)) })
/** root = the panel (position: fixed), handle = the title bar, key = a name to remember the place under. Returns { reset, destroy }. */
export function makePanelMovable (root, handle, key = 'panel') {
  handle.style.touchAction = 'none'; handle.style.cursor = 'move'; handle.title = handle.title || 'Drag to move'
  const place = (x, y) => { const r = root.getBoundingClientRect(); const c = clampTo(x, y, r.width, r.height); root.style.left = c.x + 'px'; root.style.top = c.y + 'px'; root.style.right = 'auto'; root.style.bottom = 'auto'; root.style.transform = 'none'; return c }
  const saved = mem.get(key) ?? load()[key]; if (saved && Number.isFinite(saved.x) && Number.isFinite(saved.y)) place(saved.x, saved.y)
  let drag = null
  const down = (e) => {
    if (e.button !== undefined && e.button !== 0) return; if (e.target.closest?.('button,input,select,textarea,a,label')) return
    const r = root.getBoundingClientRect(); drag = { id: e.pointerId, dx: e.clientX - r.left, dy: e.clientY - r.top }; place(r.left, r.top)
    try { handle.setPointerCapture(e.pointerId) } catch (_) { /* no capture */ } e.preventDefault()
  }
  const move = (e) => { if (!drag || e.pointerId !== drag.id) return; place(e.clientX - drag.dx, e.clientY - drag.dy) }
  const up = (e) => { if (!drag || (e.pointerId !== undefined && e.pointerId !== drag.id)) return; drag = null; const r = root.getBoundingClientRect(); const c = { x: Math.round(r.left), y: Math.round(r.top) }; mem.set(key, c); const all = load(); all[key] = c; store(all) }
  const resize = () => { const r = root.getBoundingClientRect(); if (root.style.transform === 'none') place(r.left, r.top) }
  handle.addEventListener('pointerdown', down); handle.addEventListener('pointermove', move); handle.addEventListener('pointerup', up); handle.addEventListener('pointercancel', up); window.addEventListener('resize', resize)
  return {
    reset () { mem.delete(key); const all = load(); delete all[key]; store(all); root.style.left = ''; root.style.top = ''; root.style.transform = '' },
    destroy () { handle.removeEventListener('pointerdown', down); handle.removeEventListener('pointermove', move); handle.removeEventListener('pointerup', up); handle.removeEventListener('pointercancel', up); window.removeEventListener('resize', resize) }
  }
}
