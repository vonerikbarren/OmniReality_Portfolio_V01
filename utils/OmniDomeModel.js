/**
 * utils/OmniDomeModel.js (V334) - the OmniDome, pure: the ring of OmniWindowWidgets around your seat.
 *
 * The dome is a grid of slots: columns round you (4 now, 8 later), rows above and below the root row (0), and layers in depth (0 is the front
 * pane, higher ones sit behind it). A panel is a space (a saved scene, named here) plus a view of it. A row is either "many" (each column is a
 * separate space) or "one" (the row shows one space from a different view in each column). The address of a slot is like r+1.c2.l0.
 * Rows other than the root start empty until you build them. This model is saved on the device with the profile for now (the back end will
 * change that). Everything here returns a new dome and never touches the page.
 */
export const LIMITS = Object.freeze({ rows: 3, cols: [4, 8], layers: 4, text: 24 })
export const MODES = Object.freeze(['many', 'one'])
export const VIEWS = Object.freeze(['front', 'side', 'top', 'data', 'map', 'live', 'notes', 'list'])
/** V341: what a panel is (a named space, or a note you write in it) and which side shows its contents: inside (to you), outside, or both. */
export const KINDS = Object.freeze(['space', 'note'])
export const FACES = Object.freeze(['in', 'out', 'both'])
export const NOTE_MAX = 400
const cleanNote = (t) => String(t ?? '').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F<>]/g, '').slice(0, NOTE_MAX)
const extras = (v) => ({ kind: KINDS.includes(v && v.kind) ? v.kind : 'space', face: FACES.includes(v && v.face) ? v.face : 'in', ...(v && v.kind === 'note' ? { text: cleanNote(v.text) } : {}) })
export const DEFAULT_SPACES = Object.freeze([['omnimus', 'Omnimus'], ['notebook', "Bomber's Notebook"], ['feed', 'Feed'], ['people', 'People']])

const clean = (t) => String(t ?? '').replace(/[^\w .'\-]/g, '').trim().slice(0, LIMITS.text)
export const rowKey = (r) => (r === 0 ? 'r0' : r > 0 ? 'r+' + r : 'r' + r)
export const addrOf = (r, c, l = 0) => rowKey(r) + '.c' + c + '.l' + l
export function parseAddr (a) {
  const m = /^r([+-]?\d+)\.c(\d+)\.l(\d+)$/.exec(String(a || '')); if (!m) return null
  const r = Number(m[1]), c = Number(m[2]), l = Number(m[3]); return { r, c, l }
}
const ok = (d, a) => { const p = parseAddr(a); return p && Math.abs(p.r) <= LIMITS.rows && p.c < d.cols && p.l < LIMITS.layers ? p : null }

export function defaultDome () {
  const panels = {}; DEFAULT_SPACES.forEach(([space, title], c) => { panels[addrOf(0, c, 0)] = { space, view: 'front', title, kind: 'space', face: 'in' } })
  return { v: 1, cols: 4, yaw: 0, carry: false, rows: { 0: { mode: 'many' } }, panels }
}
/** Make anything (a saved file, junk) into a valid dome. */
export function normalize (x) {
  if (!x || x.v !== 1) return defaultDome()
  const cols = LIMITS.cols.includes(x.cols) ? x.cols : 4, d = { v: 1, cols, yaw: Number.isInteger(x.yaw) ? ((x.yaw % cols) + cols) % cols : 0, carry: x.carry === true, rows: { 0: { mode: 'many' } }, panels: {} }
  for (const [k, v] of Object.entries(x.rows || {})) { const r = Number(k); if (Number.isInteger(r) && Math.abs(r) <= LIMITS.rows && v && MODES.includes(v.mode)) d.rows[r] = { mode: v.mode } }
  for (const [a, v] of Object.entries(x.panels || {})) { const p = ok(d, a); if (p && d.rows[p.r] && v && typeof v.space === 'string' && clean(v.space)) d.panels[addrOf(p.r, p.c, p.l)] = { space: clean(v.space).toLowerCase(), view: VIEWS.includes(v.view) ? v.view : 'front', title: clean(v.title) || clean(v.space) , ...extras(v) } }
  return d
}
export const rowsOf = (d) => Object.keys(d.rows).map(Number).sort((a, b) => b - a)
export const list = (d) => Object.entries(d.panels).map(([addr, v]) => ({ addr, ...parseAddr(addr), ...v }))
const done = (dome) => ({ ok: true, dome }), bad = (error) => ({ ok: false, error })
const copy = (d) => JSON.parse(JSON.stringify(d))

export function addRow (d, r, mode = 'many') {
  if (!Number.isInteger(r) || Math.abs(r) > LIMITS.rows || r === 0) return bad('rows go from -' + LIMITS.rows + ' to +' + LIMITS.rows)
  if (d.rows[r]) return bad('that row already exists')
  if (!d.rows[r > 0 ? r - 1 : r + 1]) return bad('build the row next to it first (rows grow one at a time from the middle)')
  if (!MODES.includes(mode)) return bad('mode must be many or one')
  const n = copy(d); n.rows[r] = { mode }; return done(n)
}
export function removeRow (d, r) {
  if (r === 0) return bad('the root row stays')
  if (!d.rows[r]) return bad('there is no such row')
  if (d.rows[r > 0 ? r + 1 : r - 1]) return bad('remove the outer row first')
  const n = copy(d); delete n.rows[r]; for (const a of Object.keys(n.panels)) if (parseAddr(a).r === r) delete n.panels[a]; return done(n)
}
export function setRowMode (d, r, mode) {
  if (!d.rows[r]) return bad('there is no such row'); if (!MODES.includes(mode)) return bad('mode must be many or one')
  const n = copy(d); n.rows[r].mode = mode; return done(n)
}
export function setPanel (d, addr, { space, view = 'front', title, kind, face, text } = {}) {
  const p = ok(d, addr); if (!p) return bad('that slot does not exist (try ' + addrOf(0, 0, 0) + ')')
  if (!d.rows[p.r]) return bad('build that row first')
  const sp = clean(space).toLowerCase(); if (!sp) return bad('give a space name')
  if (!VIEWS.includes(view)) return bad('view must be one of ' + VIEWS.join(', '))
  if (p.l > 0 && !d.panels[addrOf(p.r, p.c, p.l - 1)]) return bad('fill the layer in front first')
  if (kind != null && !KINDS.includes(kind)) return bad('kind must be space or note')
  if (face != null && !FACES.includes(face)) return bad('face must be in, out or both')
  const old = d.panels[addr] || {}, k = kind || old.kind || 'space', n = copy(d); n.panels[addr] = { space: sp, view, title: clean(title) || clean(space), ...extras({ kind: k, face: face || old.face, text: text != null ? text : old.text }) }; return done(n)
}
export function clearPanel (d, addr) {
  const p = ok(d, addr); if (!p || !d.panels[addr]) return bad('nothing there')
  if (d.panels[addrOf(p.r, p.c, p.l + 1)]) return bad('clear the layer behind it first')
  const n = copy(d); delete n.panels[addr]; return done(n)
}
export function setCols (d, cols) {
  if (!LIMITS.cols.includes(cols)) return bad('columns can be 4 or 8')
  if (cols < d.cols && Object.keys(d.panels).some(a => parseAddr(a).c >= cols)) return bad('clear the panels in columns ' + cols + ' to ' + (d.cols - 1) + ' first')
  const n = copy(d); n.cols = cols; n.yaw = n.yaw % cols; return done(n)
}
/** Spin the dome by whole columns (positive = to the right). */
export function spin (d, steps) { if (!Number.isInteger(steps)) return bad('steps must be a whole number'); const n = copy(d); n.yaw = (((d.yaw + steps) % d.cols) + d.cols) % d.cols; return done(n) }
/** The column in front of you. */
export const front = (d) => d.yaw
export const setCarry = (d, on) => { const n = copy(d); n.carry = !!on; return n }
/** Angle (radians) of the middle of column c round the seat, with column `yaw` straight ahead (0 = forward, grows to the right). */
export const columnAngle = (c, cols, yaw) => ((c - yaw) * Math.PI * 2) / cols
/** Where a panel is drawn: { angle, length, y, radius }. */
export function geometryOf (d, addr, ring = { radius: 5.8, height: 3.0, rowGap: 3.3, layerGap: 1.3, fill: 0.88 }) {
  const p = parseAddr(addr); if (!p) return null
  const slot = (Math.PI * 2) / d.cols; return { angle: columnAngle(p.c, d.cols, d.yaw), length: slot * ring.fill, y: p.r * ring.rowGap, radius: ring.radius + p.l * ring.layerGap, height: ring.height }
}

/** Change which side shows a panel's contents. */
export function setFace (d, addr, face) {
  if (!FACES.includes(face)) return bad('face must be in, out or both'); if (!d.panels[addr]) return bad('nothing there')
  const n = copy(d); n.panels[addr] = { ...n.panels[addr], face }; return done(n)
}
/** Write the text of a note panel (a space panel becomes a note). */
export function setNote (d, addr, text, title) {
  if (!d.panels[addr]) return bad('nothing there')
  const n = copy(d), old = n.panels[addr]; n.panels[addr] = { ...old, kind: 'note', text: cleanNote(text), title: title != null && clean(title) ? clean(title) : old.title }; return done(n)
}
/** The first empty slot in the front layer of a row that exists (row 0 by default), or null. */
export function firstFree (d, r = 0) { if (!d.rows[r]) return null; for (let c = 0; c < d.cols; c++) { const a = addrOf(r, c, 0); if (!d.panels[a]) return a } return null }

/** V343: the stack of panels one behind another in a slot column: the layers that have a panel, front first ([0, 1, 2]). */
export function stackOf (d, r, c) { const out = []; for (let l = 0; l < LIMITS.layers; l++) if (d.panels[addrOf(r, c, l)]) out.push(l); return out }
/** The column that faces you now (the dome turns; this is the one in front). */
export const frontCol = (d) => ((d.yaw % d.cols) + d.cols) % d.cols
/** Bring the next panel of one stack to the front (dir 1) or the last one back to it (dir -1): the panels swap places, the slots stay the same. */
export function cycleStack (d, r, c, dir = 1) {
  const ls = stackOf(d, r, c); if (ls.length < 2) return bad('there is only one panel in that stack')
  const step = dir < 0 ? -1 : 1, n = copy(d), items = ls.map(l => d.panels[addrOf(r, c, l)])
  const rot = step > 0 ? [...items.slice(1), items[0]] : [items[items.length - 1], ...items.slice(0, -1)]
  ls.forEach((l, i) => { n.panels[addrOf(r, c, l)] = rot[i] }); return done(n)
}
/** Cycle the stack that faces you, in every row that has more than one panel there. `changed` says how many rows moved. */
export function cycleFront (d, dir = 1) {
  const c = frontCol(d); let cur = d, changed = 0
  for (const r of Object.keys(d.rows).map(Number)) { const x = cycleStack(cur, r, c, dir); if (x.ok) { cur = x.dome; changed++ } }
  return changed ? { ok: true, dome: cur, changed, col: c } : bad('nothing is stacked in front of you: add a panel behind one first')
}
/** Where a new panel goes behind the front one in the column that faces you (row 0): the first free layer, or null. */
export function firstFreeBehind (d, r = 0, c = frontCol(d)) { if (!d.rows[r] || !d.panels[addrOf(r, c, 0)]) return null; for (let l = 1; l < LIMITS.layers; l++) { const a = addrOf(r, c, l); if (!d.panels[a]) return a } return null }
