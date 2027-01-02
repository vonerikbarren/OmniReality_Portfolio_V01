/**
 * utils/OmniDesktopModel.js (V347) - the desktop orb, edit mode and undo, pure.
 * The orb is the start menu of your desktop: a small translucent sphere with the diamond at its core, floating in front of you while you sit at your desk.
 * Edit mode lets you change your own desktop: move or swap dome panels, restyle the orb. Every change to the dome is kept in a history, so undo and redo
 * always work (50 steps). Some things are never editable from here (LOCKED): they belong to the place, not to your desktop.
 * Nothing here touches the page.
 */
import * as D from './OmniDomeModel.js'

export const ORB = Object.freeze({ colors: Object.freeze({ white: 0xffffff, gold: 0xe8c04a, green: 0x4ad88a, blue: 0x39a0f0, violet: 0x9a6ae8, cyan: 0x39d0e0 }), sizeMin: 0.2, sizeMax: 0.9, sizeDefault: 0.42, distance: 2.6, drop: 0.5 })
export const MENU = Object.freeze([
  Object.freeze({ id: 'programs', label: 'Programs' }), Object.freeze({ id: 'internet', label: 'Internet' }), Object.freeze({ id: 'workspaces', label: 'Workspaces' }), Object.freeze({ id: 'edit', label: 'Edit' }),
  Object.freeze({ id: 'undo', label: 'Undo' }), Object.freeze({ id: 'redo', label: 'Redo' }), Object.freeze({ id: 'style', label: 'Orb style' }), Object.freeze({ id: 'retire', label: 'Retire' })
])
export const LOCKED = Object.freeze(['badges and access rules', 'security and login', 'the lobby and the CEO flow', 'the places themselves (tower, city, labs)', 'saved data of other people'])
export const EDITABLE = Object.freeze(['dome panels (move, swap, notes, faces)', 'scenes and workspaces', 'the orb (colour, size)'])
export const HISTORY_MAX = 50

export const defaultOrb = () => ({ color: 'white', size: ORB.sizeDefault })
export function cleanOrb (x) {
  const color = x && Object.prototype.hasOwnProperty.call(ORB.colors, x.color) ? x.color : 'white', n = x && x.size != null ? Number(x.size) : NaN
  return { color, size: Number.isFinite(n) ? Math.max(ORB.sizeMin, Math.min(ORB.sizeMax, Math.round(n * 100) / 100)) : ORB.sizeDefault }
}
export function setOrb (orb, patch) {
  const p = patch || {}, o = cleanOrb(orb)
  if (p.color !== undefined && !Object.prototype.hasOwnProperty.call(ORB.colors, p.color)) return { ok: false, error: 'the orb colour is ' + Object.keys(ORB.colors).join(', ') }
  if (p.size !== undefined && !(Number(p.size) >= ORB.sizeMin && Number(p.size) <= ORB.sizeMax)) return { ok: false, error: 'the orb size is ' + ORB.sizeMin + ' to ' + ORB.sizeMax }
  return { ok: true, orb: cleanOrb({ ...o, ...p }) }
}
/** The next colour name after `c`, wrapping. */
export const nextColor = (c) => { const k = Object.keys(ORB.colors), i = k.indexOf(c); return k[(i + 1) % k.length] }
/** Where the orb floats: in front of the camera (cam, dir as [x,y,z]; the direction is flattened so it never dives). */
export function orbSpot (cam, dir) {
  const ok = (v) => Array.isArray(v) && v.length === 3 && v.every(Number.isFinite)
  if (!ok(cam)) return [0, 2, 0]; let dx = ok(dir) ? dir[0] : 0, dz = ok(dir) ? dir[2] : -1; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l
  return [cam[0] + dx * ORB.distance, cam[1] - ORB.drop, cam[2] + dz * ORB.distance]
}

// ---- history: a list of dome states with a pointer
export const emptyHistory = () => ({ past: [], future: [] })
const copy = (o) => JSON.parse(JSON.stringify(o))
/** Remember the dome as it was BEFORE a change. A new change clears what could be redone. */
export function record (h, before) {
  const n = { past: [...h.past, copy(before)], future: [] }; while (n.past.length > HISTORY_MAX) n.past.shift(); return n
}
/** Step back: { ok, history, dome } where dome is the one to put back. `now` is the dome as it is now (kept for redo). */
export function undo (h, now) { if (!h.past.length) return { ok: false, error: 'nothing to undo' }; const past = h.past.slice(0, -1), dome = h.past[h.past.length - 1]; return { ok: true, dome: copy(dome), history: { past, future: [...h.future, copy(now)] } } }
export function redo (h, now) { if (!h.future.length) return { ok: false, error: 'nothing to redo' }; const future = h.future.slice(0, -1), dome = h.future[h.future.length - 1]; return { ok: true, dome: copy(dome), history: { past: [...h.past, copy(now)], future } } }

/** Move a panel to an empty slot, or swap two panels. Returns { ok, dome, swapped }. */
export function moveOrSwap (d, from, to) {
  const a = D.parseAddr(from), b = D.parseAddr(to); if (!a) return { ok: false, error: 'that is not a panel address (like r0.c1.l0)' }; if (!b) return { ok: false, error: 'the target is not a panel address (like r0.c2.l0)' }
  if (from === to) return { ok: false, error: 'that is the same slot' }
  const pa = d.panels[from], pb = d.panels[to]; if (!pa) return { ok: false, error: 'there is no panel at ' + from }
  const fields = (p) => ({ space: p.space, view: p.view, title: p.title, kind: p.kind, face: p.face, text: p.text })
  const step = (r, fn) => (r.ok ? fn(r.dome) : r)
  let r = D.clearPanel(d, from); if (pb) r = step(r, (x) => D.clearPanel(x, to))
  if (pb) { r = step(r, (x) => D.setPanel(x, from, fields(pb))) }
  r = step(r, (x) => D.setPanel(x, to, fields(pa))); if (!r.ok) return { ok: false, error: r.error }
  return { ok: true, dome: r.dome, swapped: !!pb }
}
