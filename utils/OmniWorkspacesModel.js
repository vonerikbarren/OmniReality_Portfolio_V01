/**
 * utils/OmniWorkspacesModel.js (V346) - workspaces, pure.
 *
 * A workspace is a whole desktop: a set of scenes (utils/OmniScenesModel.js: place, dome, camera). You can have several; ONE is the primary.
 * Like git: every change that matters (a merge, a restore, a snapshot you take) first saves a SNAPSHOT of that workspace, and going back to a snapshot
 * is the way to undo. Two workspaces can be MERGED into one (always confirmed first) but never split: the merged-away workspace is kept inside the
 * snapshot, so restoring the snapshot before the merge brings it back. Everything inside has an id, so one workspace can still point at another's
 * scene by id ("workspace/scene") without merging. Demo workspaces are built in and cannot be changed or removed; merging one copies it in and the demo stays.
 * Nothing here touches the page: the system (systems/OmniWorkspaces.js) reads and applies. No clock: callers pass labels, snapshots are numbered.
 */
import * as SC from './OmniScenesModel.js'

export const LIMITS = Object.freeze({ spaces: 8, snaps: 20, name: 24 })
export const ZMODES = Object.freeze(['layers', 'states', 'workspaces'])
export const MAIN_ID = 'main'
const bad = (error) => ({ ok: false, error }), copy = (o) => JSON.parse(JSON.stringify(o))
export const idOf = SC.idOf
const titleOf = (n) => String(n ?? '').trim().slice(0, LIMITS.name)

function demoScenes (context, title) {
  const s = SC.emptyState(); s.scenes[title] = { id: title, title, context, dome: SC.defaultScene().dome, pose: null, builtin: false }; return s
}
/** The built-in demo workspaces: variations of state and context. They are always there and never change. */
export const DEMOS = Object.freeze([
  Object.freeze({ id: 'demo-desk', title: 'Demo: the desk', context: 'omnimus', scene: 'desk' }),
  Object.freeze({ id: 'demo-tower', title: 'Demo: the tower', context: 'workstation', scene: 'tower' }),
  Object.freeze({ id: 'demo-city', title: 'Demo: the city', context: 'omnicity', scene: 'city' })
])
const demoSpace = (d) => ({ id: d.id, title: d.title, demo: true, scenes: demoScenes(d.context, d.scene), snaps: [], seq: 0, merged: [] })
const newSpace = (id, title, scenes) => ({ id, title, demo: false, scenes: scenes ? SC.normalize(scenes) : SC.emptyState(), snaps: [], seq: 0, merged: [] })

export function emptyState (scenes) {
  const s = { v: 1, primary: MAIN_ID, current: MAIN_ID, zmode: 'layers', spaces: { [MAIN_ID]: newSpace(MAIN_ID, 'Main', scenes) } }
  for (const d of DEMOS) s.spaces[d.id] = demoSpace(d); return s
}
const cleanSnap = (x) => (x && Number.isInteger(x.n) && x.n > 0 ? { n: x.n, label: titleOf(x.label) || 'snapshot', scenes: SC.normalize(x.scenes), away: x.away && typeof x.away === 'object' ? cleanAway(x.away) : null } : null)
const cleanAway = (a) => { const id = idOf(a.id); return id ? { id, title: titleOf(a.title) || id, scenes: SC.normalize(a.scenes), merged: Array.isArray(a.merged) ? a.merged.map(idOf).filter(Boolean).slice(0, 8) : [] } : null }
/** Anything (a saved file, junk) into valid workspaces. Demos and main always exist. */
export function normalize (x) {
  const out = emptyState(); if (!x || x.v !== 1 || !x.spaces || typeof x.spaces !== 'object') return out
  let n = 0
  for (const [k, w] of Object.entries(x.spaces)) {
    const id = idOf(k); if (!id || !w || typeof w !== 'object' || out.spaces[id]?.demo) continue
    if (id !== MAIN_ID && n >= LIMITS.spaces - 1) continue
    const sp = newSpace(id, id === MAIN_ID ? 'Main' : (titleOf(w.title) || id), w.scenes)
    sp.snaps = (Array.isArray(w.snaps) ? w.snaps : []).map(cleanSnap).filter(Boolean).slice(-LIMITS.snaps)
    sp.seq = Math.max(Number.isInteger(w.seq) ? w.seq : 0, ...sp.snaps.map(s => s.n), 0); sp.merged = Array.isArray(w.merged) ? w.merged.map(idOf).filter(Boolean).slice(0, 8) : []
    out.spaces[id] = sp; if (id !== MAIN_ID) n++
  }
  const pid = idOf(x.primary); out.primary = pid && out.spaces[pid] && !out.spaces[pid].demo ? pid : MAIN_ID
  const cid = idOf(x.current); out.current = cid && out.spaces[cid] ? cid : out.primary
  out.zmode = ZMODES.includes(x.zmode) ? x.zmode : 'layers'; return out
}
export const listOf = (state) => { const s = normalize(state); return Object.values(s.spaces).sort((a, b) => (a.demo - b.demo) || (a.id === s.primary ? -1 : b.id === s.primary ? 1 : a.id.localeCompare(b.id))) }
export const get = (state, id) => normalize(state).spaces[idOf(id)] || null
/** One line: "* Main (primary): 1 scene, 3 snapshots". */
export function describe (state, w) { const s = normalize(state), n = Object.keys(w.scenes.scenes).length; return (w.id === s.current ? '* ' : '  ') + w.title + (w.id === s.primary ? ' (primary)' : '') + (w.demo ? ' (demo)' : '') + ': ' + n + ' scene' + (n === 1 ? '' : 's') + ', ' + w.snaps.length + ' snapshot' + (w.snaps.length === 1 ? '' : 's') }

export function create (state, name) {
  const id = idOf(name); if (!id) return bad('a workspace name is 1 to ' + LIMITS.name + ' letters, digits, _ or -')
  const s = normalize(state); if (s.spaces[id]) return bad('there is already a workspace called ' + id)
  if (Object.values(s.spaces).filter(w => !w.demo).length >= LIMITS.spaces) return bad('you have ' + LIMITS.spaces + ' workspaces; remove one first')
  const n = copy(s); n.spaces[id] = newSpace(id, titleOf(name) || id); n.current = id; return { ok: true, state: n, space: n.spaces[id] }
}
export function choose (state, id) { const s = normalize(state), k = idOf(id); if (!k || !s.spaces[k]) return bad('there is no workspace called ' + String(id ?? '')); const n = copy(s); n.current = k; return { ok: true, state: n, space: n.spaces[k] } }
export function setPrimary (state, id) {
  const s = normalize(state), k = idOf(id); if (!k || !s.spaces[k]) return bad('there is no workspace called ' + String(id ?? ''))
  if (s.spaces[k].demo) return bad('a demo workspace cannot be the primary; merge a copy into your own first')
  const n = copy(s); n.primary = k; return { ok: true, state: n }
}
export function remove (state, id) {
  const s = normalize(state), k = idOf(id); if (!k || !s.spaces[k]) return bad('there is no workspace called ' + String(id ?? ''))
  if (s.spaces[k].demo) return bad('a demo workspace stays'); if (k === s.primary) return bad('the primary workspace stays (make another one primary first)'); if (k === MAIN_ID) return bad('main stays')
  const n = copy(s); delete n.spaces[k]; if (n.current === k) n.current = n.primary; return { ok: true, state: n }
}
/** Put new scenes into a workspace (what you just saved). Demos refuse. */
export function setScenes (state, id, scenes) {
  const s = normalize(state), k = idOf(id); if (!k || !s.spaces[k]) return bad('there is no workspace called ' + String(id ?? '')); if (s.spaces[k].demo) return bad('a demo workspace cannot change')
  const n = copy(s); n.spaces[k].scenes = SC.normalize(scenes); return { ok: true, state: n }
}
function push (w, label, away) { w.seq += 1; w.snaps.push({ n: w.seq, label: titleOf(label) || 'snapshot', scenes: copy(w.scenes), away: away || null }); while (w.snaps.length > LIMITS.snaps) w.snaps.shift(); return w.seq }
/** Take a snapshot of a workspace (its scenes as they are). */
export function snapshot (state, id, label) {
  const s = normalize(state), k = idOf(id); if (!k || !s.spaces[k]) return bad('there is no workspace called ' + String(id ?? '')); if (s.spaces[k].demo) return bad('a demo workspace never changes, so it has no snapshots')
  const n = copy(s), num = push(n.spaces[k], label); return { ok: true, state: n, n: num }
}
/** Go back to snapshot number `num` (a snapshot of now is taken first, so going back can be undone too). A merged-away workspace comes back with it. */
export function restore (state, id, num) {
  const s = normalize(state), k = idOf(id); if (!k || !s.spaces[k]) return bad('there is no workspace called ' + String(id ?? '')); const w0 = s.spaces[k]; if (w0.demo) return bad('a demo workspace never changes')
  const snap = w0.snaps.find(x => x.n === Number(num)); if (!snap) return bad('there is no snapshot ' + String(num ?? '') + ' (use list)')
  const n = copy(s), w = n.spaces[k]; push(w, 'before going back to ' + snap.n); w.scenes = copy(snap.scenes)
  if (snap.away && !n.spaces[snap.away.id]) { n.spaces[snap.away.id] = { id: snap.away.id, title: snap.away.title, demo: false, scenes: copy(snap.away.scenes), snaps: [], seq: 0, merged: [...snap.away.merged] } }
  w.merged = w.merged.filter(m => !(snap.away && m === snap.away.id)); n.current = k; return { ok: true, state: n, restored: snap.n, returned: snap.away ? snap.away.id : null }
}
const uniqueId = (taken, base, tag) => { let id = (base + '-' + tag).slice(0, LIMITS.name), i = 2; while (taken.has(id)) { const suf = '-' + i++; id = (base + '-' + tag).slice(0, LIMITS.name - suf.length) + suf } return id }
/** What a merge of `from` into `into` would do. Scenes with the same id: the one already in `into` stays, the other comes in renamed "<id>-<from>". */
export function plan (state, from, into) {
  const s = normalize(state), a = s.spaces[idOf(from)], b = s.spaces[idOf(into)]
  if (!a) return bad('there is no workspace called ' + String(from ?? '')); if (!b) return bad('there is no workspace called ' + String(into ?? ''))
  if (a.id === b.id) return bad('that is the same workspace'); if (a.id === MAIN_ID) return bad('main always stays: merge your other workspaces into it instead'); if (b.demo) return bad('nothing can be merged into a demo workspace')
  const taken = new Set(Object.keys(b.scenes.scenes)), adds = [], renames = []
  for (const id of Object.keys(a.scenes.scenes)) { if (id === SC.DEFAULT_ID) continue; if (taken.has(id)) { const to = uniqueId(taken, id, a.id); taken.add(to); renames.push({ from: id, to }) } else { taken.add(id); adds.push(id) } }
  const room = SC.LIMITS.scenes - (Object.keys(b.scenes.scenes).length - 1)
  if (adds.length + renames.length > room) return bad('the scenes would not fit: ' + (adds.length + renames.length) + ' to add and room for ' + Math.max(0, room))
  return { ok: true, from: a.id, into: b.id, copy: a.demo, adds, renames, text: (a.demo ? 'Copy ' : 'Merge ') + a.title + ' into ' + b.title + ': ' + (adds.length + renames.length) + ' scene(s) come in' + (renames.length ? ', ' + renames.length + ' renamed' : '') + (a.demo ? '. The demo stays.' : '. ' + a.title + ' will be gone, but you can go back to the snapshot taken first.') }
}
/** Merge. Without confirm === true nothing happens and the plan comes back with needConfirm. */
export function merge (state, from, into, confirm) {
  const p = plan(state, from, into); if (!p.ok) return p; if (confirm !== true) return { ok: false, needConfirm: true, plan: p, error: 'merging needs your OK: ' + p.text }
  const n = copy(normalize(state)), a = n.spaces[p.from], b = n.spaces[p.into]
  push(b, 'before merging ' + a.id, a.demo ? null : { id: a.id, title: a.title, scenes: copy(a.scenes), merged: [...a.merged] })
  for (const id of p.adds) b.scenes.scenes[id] = copy(a.scenes.scenes[id])
  for (const r of p.renames) b.scenes.scenes[r.to] = { ...copy(a.scenes.scenes[r.from]), id: r.to, title: r.to, builtin: false }
  b.scenes = SC.normalize(b.scenes); b.merged = [...new Set([...b.merged, a.id, ...a.merged])].slice(0, 8)
  if (!a.demo) { delete n.spaces[a.id]; if (n.primary === a.id) n.primary = b.id }
  n.current = b.id; return { ok: true, state: n, plan: p }
}
/** Look something up in another workspace by id: "workspace/scene". Returns the scene or null. */
export function resolve (state, ref) {
  const m = /^([a-z0-9][a-z0-9_-]{0,23})\/([a-z0-9][a-z0-9_-]{0,23})$/.exec(String(ref ?? '').trim().toLowerCase()); if (!m) return null
  const w = normalize(state).spaces[m[1]]; return w && w.scenes.scenes[m[2]] ? w.scenes.scenes[m[2]] : null
}
export function setZMode (state, mode) { const m = String(mode ?? '').toLowerCase(); if (!ZMODES.includes(m)) return bad('the Z panel mode is ' + ZMODES.join(', ') + ' (layers, states or workspaces)'); const n = copy(normalize(state)); n.zmode = m; return { ok: true, state: n } }
/** What the Z buttons step through in a mode (layers are the dome's own and are handled by the dome): [{ id, label }]. */
export function zChoices (state, mode) {
  const s = normalize(state), w = s.spaces[s.current]
  if (mode === 'workspaces') return listOf(s).map(x => ({ id: x.id, label: x.title }))
  if (mode === 'states') return w.demo ? [] : w.snaps.map(x => ({ id: String(x.n), label: '#' + x.n + ' ' + x.label }))
  return []
}
/** The next (dir 1) or previous (dir -1) choice after the current one, wrapping. `at` is the current id or null. */
export function zStep (choices, at, dir) {
  if (!choices.length) return null; const i = choices.findIndex(c => c.id === at), n = choices.length
  return choices[i < 0 ? (dir > 0 ? 0 : n - 1) : (i + (dir > 0 ? 1 : -1) + n) % n]
}
