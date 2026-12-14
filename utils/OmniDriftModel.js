/**
 * utils/OmniDriftModel.js (V314) - pure rules of OmniDrifting: LENSES over the landmarks (the voxel rooms of OmniSense), PERSPECTIVES (whose timeline you are reading) and the TRAIL of what was acquired.
 * A lens never edits a landmark: it only says what colour a landmark gets (and whether the rest is dimmed) while the lens is on. Three lenses:
 *   truth        a landmark is true / false / undefined (what someone set; the same three shares the Claim model holds)
 *   swot         a landmark is S (strength), W (weakness), O (opportunity), T (threat) or none; the states are SET by a person, the lens only shows them
 *   perspective  one ACTOR's own timeline (events: who, which room, which hour). At the chosen hour the room they are in is NOW, rooms they were in before are PAST, rooms they have yet to reach are
 *                FUTURE. With an OBSERVER chosen, an actor's event the observer was not there for (no event of the observer in that room within the window) is UNSEEN: it really happened, the observer
 *                does not know it. That is "Kafei's true reality" before the player ever meets him.
 * The trail (acquired realities) is an ordered list of records; a landmark with `requires` is a gate, open once every required landmark is in the trail.
 * Time is always passed in (hours 0..LIMITS.hourMax; the caller decides where it comes from). No THREE, no scene, no storage, no clock, no random. Hostile-input safe and idempotent (sanitizeDrift).
 *   state = { v, lens, dim, hint, rooms: { 'x,y,z': { swot, truth, requires[], learn } }, actors: [{ id, name, color }], events: [{ id, actor, room, hour, text }], view: { actor, observer, hour, window }, trail: [{ room, at, lens, depth, kind }] }
 */
export const DRIFT_VERSION = 1
export const LENSES = ['off', 'truth', 'swot', 'perspective']
export const LENS_NAMES = { off: 'Off', truth: 'Truth', swot: 'SWOT', perspective: 'Perspective' }
export const SWOT = { S: 'Strength', W: 'Weakness', O: 'Opportunity', T: 'Threat' }
export const TRUTH = ['true', 'false', 'undefined']
export const KINDS = ['sequence', 'branch', 'gate', 'dive', 'synthesis']
export const PERSPECTIVE_STATES = ['now', 'past', 'future', 'unseen']
export const LIMITS = { rooms: 512, actors: 16, events: 400, trail: 500, requires: 12, name: 24, text: 120, learn: 200, hourMax: 72, windowMax: 12 }
/** colours (hex numbers) per lens state; the dim colour is used for landmarks the lens has nothing to say about */
export const STYLE = Object.freeze({
  truth: Object.freeze({ true: 0x4cd964, false: 0xff4d4d, undefined: 0x7a7f8f }),
  swot: Object.freeze({ S: 0x3fd17a, W: 0xf5a524, O: 0x3ba7ff, T: 0xff4d6a }),
  perspective: Object.freeze({ now: 0xffd36b, past: 0x5aa9ff, future: 0x4a5370, unseen: 0x9b6bff }),
  dim: 0x2d3342
})

const BAD = new Set(['__proto__', 'constructor', 'prototype'])
const own = (o, k) => (o && typeof o === 'object' && !BAD.has(k) && Object.prototype.hasOwnProperty.call(o, k) ? o[k] : undefined)
const okId = (v) => typeof v === 'string' && /^[\w-]{1,32}$/.test(v) && !BAD.has(v)
const KEY_OK = /^-?\d{1,4},-?\d{1,4},-?\d{1,4}$/
export const okRoom = (v) => typeof v === 'string' && KEY_OK.test(v)
const num = (v, d) => { const n = Number(v); return Number.isFinite(n) ? n : d }
const clip = (t, n) => String(t ?? '').replace(/[<>&"'`\u0000-\u001f\u007f]/g, '').replace(/\s+/g, ' ').trim().slice(0, n)
const hour = (v, d = 0) => Math.min(LIMITS.hourMax, Math.max(0, Math.round(num(v, d) * 100) / 100)) + 0
const color = (v) => { const s = String(v ?? ''); return /^#[0-9a-fA-F]{6}$/.test(s) ? s.toLowerCase() : '' }

export function sanitizeRoom (raw) {
  const r = raw && typeof raw === 'object' ? raw : {}
  const swot = String(own(r, 'swot') ?? '').toUpperCase(); const truth = String(own(r, 'truth') ?? '').toLowerCase()
  const req = []; for (const k of Array.isArray(own(r, 'requires')) ? own(r, 'requires') : []) { if (okRoom(k) && !req.includes(k) && req.length < LIMITS.requires) req.push(k) }
  return { swot: SWOT[swot] ? swot : '', truth: TRUTH.includes(truth) ? truth : '', requires: req, learn: clip(own(r, 'learn'), LIMITS.learn) }
}
const roomEmpty = (r) => !r.swot && !r.truth && !r.requires.length && !r.learn

export function sanitizeDrift (raw) {
  const r = raw && typeof raw === 'object' ? raw : {}
  const lens = String(own(r, 'lens') ?? 'off'); const rooms = {}
  const rr = own(r, 'rooms'); if (rr && typeof rr === 'object') for (const k of Object.keys(rr)) { if (Object.keys(rooms).length >= LIMITS.rooms) break; if (!okRoom(k)) continue; const c = sanitizeRoom(own(rr, k)); if (!roomEmpty(c)) rooms[k] = c }
  const actors = []; const ids = new Set()
  for (const a of Array.isArray(own(r, 'actors')) ? own(r, 'actors') : []) { const id = own(a, 'id'); if (!okId(id) || ids.has(id) || actors.length >= LIMITS.actors) continue; ids.add(id); actors.push({ id, name: clip(own(a, 'name'), LIMITS.name) || id, color: color(own(a, 'color')) }) }
  const events = []; const eids = new Set()
  for (const e of Array.isArray(own(r, 'events')) ? own(r, 'events') : []) { const id = own(e, 'id'); const actor = own(e, 'actor'); const room = own(e, 'room'); if (!okId(id) || eids.has(id) || !ids.has(actor) || !okRoom(room) || events.length >= LIMITS.events) continue; eids.add(id); events.push({ id, actor, room, hour: hour(own(e, 'hour')), text: clip(own(e, 'text'), LIMITS.text) }) }
  events.sort((a, b) => a.hour - b.hour || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
  const v = own(r, 'view') ?? {}; const actor = own(v, 'actor'); const observer = own(v, 'observer')
  const view = { actor: ids.has(actor) ? actor : '', observer: ids.has(observer) && observer !== actor ? observer : '', hour: hour(own(v, 'hour')), window: Math.min(LIMITS.windowMax, Math.max(0, Math.round(num(own(v, 'window'), 1) * 100) / 100)) }
  const trail = []; for (const t of Array.isArray(own(r, 'trail')) ? own(r, 'trail') : []) { const room = own(t, 'room'); if (!okRoom(room) || trail.length >= LIMITS.trail) continue; const kind = String(own(t, 'kind') ?? ''); const l = String(own(t, 'lens') ?? 'off'); trail.push({ room, at: hour(own(t, 'at')), lens: LENSES.includes(l) ? l : 'off', depth: Math.min(9, Math.max(0, Math.round(num(own(t, 'depth'), 0)))), kind: KINDS.includes(kind) ? kind : 'sequence' }) }
  return { v: DRIFT_VERSION, lens: LENSES.includes(lens) ? lens : 'off', dim: own(r, 'dim') !== false, hint: own(r, 'hint') !== false, rooms, actors, events, view, trail }
}
export const emptyDrift = () => sanitizeDrift({})

const withDrift = (s, patch) => sanitizeDrift({ ...sanitizeDrift(s), ...patch })
const fail = (error) => ({ ok: false, error })

export const setLens = (s, lens) => (LENSES.includes(lens) ? { ok: true, drift: withDrift(s, { lens }) } : fail('lens must be one of ' + LENSES.join(', ')))
export const setDim = (s, dim) => ({ ok: true, drift: withDrift(s, { dim: dim !== false }) })
export const setRoom = (s, key, patch) => {
  if (!okRoom(key)) return fail('a room is written x,y,z, for example 2,0,3')
  const d = sanitizeDrift(s); const cur = d.rooms[key] ?? sanitizeRoom({}); const p = patch && typeof patch === 'object' ? patch : {}
  if (own(p, 'swot') !== undefined && own(p, 'swot') !== '' && !SWOT[String(own(p, 'swot')).toUpperCase()]) return fail('SWOT is S, W, O or T')
  if (own(p, 'truth') !== undefined && own(p, 'truth') !== '' && !TRUTH.includes(String(own(p, 'truth')).toLowerCase())) return fail('truth is true, false or undefined')
  const next = sanitizeRoom({ ...cur, ...p }); const rooms = { ...d.rooms }; if (roomEmpty(next)) delete rooms[key]; else rooms[key] = next
  return { ok: true, drift: sanitizeDrift({ ...d, rooms }) }
}
export const nextId = (list, prefix) => { let n = 1; const ids = new Set(list.map(x => x.id)); while (ids.has(prefix + n)) n++; return prefix + n }
export function addActor (s, name, col) {
  const d = sanitizeDrift(s); if (d.actors.length >= LIMITS.actors) return fail('at most ' + LIMITS.actors + ' actors'); const nm = clip(name, LIMITS.name); if (!nm) return fail('give the actor a name')
  const id = nextId(d.actors, 'a'); return { ok: true, actorId: id, drift: sanitizeDrift({ ...d, actors: [...d.actors, { id, name: nm, color: col }] }) }
}
export function removeActor (s, id) {
  const d = sanitizeDrift(s); if (!d.actors.some(a => a.id === id)) return fail('no such actor'); return { ok: true, drift: sanitizeDrift({ ...d, actors: d.actors.filter(a => a.id !== id), events: d.events.filter(e => e.actor !== id) }) }
}
export function addEvent (s, ev) {
  const d = sanitizeDrift(s); const e = ev && typeof ev === 'object' ? ev : {}
  if (d.events.length >= LIMITS.events) return fail('at most ' + LIMITS.events + ' events'); if (!d.actors.some(a => a.id === own(e, 'actor'))) return fail('unknown actor'); if (!okRoom(own(e, 'room'))) return fail('a room is written x,y,z')
  const id = nextId(d.events, 'e'); return { ok: true, eventId: id, drift: sanitizeDrift({ ...d, events: [...d.events, { id, actor: e.actor, room: e.room, hour: e.hour, text: e.text }] }) }
}
export function removeEvent (s, id) {
  const d = sanitizeDrift(s); if (!d.events.some(e => e.id === id)) return fail('no such event'); return { ok: true, drift: sanitizeDrift({ ...d, events: d.events.filter(e => e.id !== id) }) }
}
export function setView (s, patch) {
  const d = sanitizeDrift(s); const p = patch && typeof patch === 'object' ? patch : {}
  if (own(p, 'actor') !== undefined && own(p, 'actor') !== '' && !d.actors.some(a => a.id === p.actor)) return fail('unknown actor')
  if (own(p, 'observer') !== undefined && own(p, 'observer') !== '' && !d.actors.some(a => a.id === p.observer)) return fail('unknown observer')
  const view = { ...d.view, ...p }; if (view.observer && view.observer === view.actor) return fail('the observer must be someone else than the actor')
  return { ok: true, drift: sanitizeDrift({ ...d, view }) }
}

/** the events of one actor, by hour */
export const track = (s, actorId) => sanitizeDrift(s).events.filter(e => e.actor === actorId)
/** was this event witnessed by the observer: the observer has an event in the same room within `window` hours */
export function witnessed (s, ev, observerId) {
  const d = sanitizeDrift(s); if (!observerId) return true
  return d.events.some(o => o.actor === observerId && o.room === ev.room && Math.abs(o.hour - ev.hour) <= d.view.window)
}
/** perspective state of every room the actor ever visits, at the view hour: { 'x,y,z': 'now' | 'past' | 'future' | 'unseen' } */
export function perspectiveStates (s) {
  const d = sanitizeDrift(s); const out = {}; const a = d.view.actor; if (!a) return out
  const t = d.view.hour; const ev = track(d, a); const past = ev.filter(e => e.hour <= t); const last = past.length ? past[past.length - 1] : null
  for (const e of ev) {
    if (e.hour > t) { if (!out[e.room]) out[e.room] = 'future'; continue }
    const seen = witnessed(d, e, d.view.observer)
    const st = !seen ? 'unseen' : (last && e.id === last.id ? 'now' : 'past')
    const prev = out[e.room]; const rank = { now: 4, unseen: 3, past: 2, future: 1 }
    if (!prev || rank[st] >= rank[prev]) out[e.room] = st
  }
  if (last && witnessed(d, last, d.view.observer)) out[last.room] = 'now'
  return out
}
/** what a lens says about one room: { state, color } or null when it has nothing to say (the caller then dims or leaves it) */
export function classify (s, key) {
  const d = sanitizeDrift(s); if (d.lens === 'off') return null
  if (d.lens === 'truth') { const r = d.rooms[key]; const st = r && r.truth ? r.truth : (r ? 'undefined' : ''); return st ? { state: st, color: STYLE.truth[st] } : null }
  if (d.lens === 'swot') { const r = d.rooms[key]; return r && r.swot ? { state: r.swot, color: STYLE.swot[r.swot] } : null }
  const st = perspectiveStates(d)[key]; return st ? { state: st, color: STYLE.perspective[st] } : null
}
/** colour for every key given: a number, or null to leave the room as it is (lens off) ; dimmed rooms get STYLE.dim when dim is on */
export function colorsFor (s, keys) {
  const d = sanitizeDrift(s); const out = {}; for (const k of Array.isArray(keys) ? keys : []) { if (d.lens === 'off') { out[k] = null; continue } const c = classify(d, k); out[k] = c ? c.color : (d.dim ? STYLE.dim : null) }
  return out
}
/** gate: open once every required landmark is in the trail */
export function gateOpen (s, key) { const d = sanitizeDrift(s); const r = d.rooms[key]; if (!r || !r.requires.length) return true; const got = new Set(d.trail.map(t => t.room)); return r.requires.every(k => got.has(k)) }
export function missing (s, key) { const d = sanitizeDrift(s); const r = d.rooms[key]; if (!r) return []; const got = new Set(d.trail.map(t => t.room)); return r.requires.filter(k => !got.has(k)) }
/** acquire a landmark: refused when the gate is shut; the record keeps which lens was on; `at` is passed in */
export function acquire (s, key, o = {}) {
  const d = sanitizeDrift(s); if (!okRoom(key)) return fail('a room is written x,y,z'); if (d.trail.length >= LIMITS.trail) return fail('the trail is full')
  if (!gateOpen(d, key)) return fail('locked: first acquire ' + missing(d, key).join(' and '))
  if (d.trail.some(t => t.room === key)) return fail('already acquired')
  const kind = KINDS.includes(own(o, 'kind')) ? o.kind : ((d.rooms[key]?.requires.length ? 'gate' : 'sequence'))
  return { ok: true, drift: sanitizeDrift({ ...d, trail: [...d.trail, { room: key, at: hour(own(o, 'at'), d.view.hour), lens: d.lens, depth: own(o, 'depth') ?? 0, kind }] }) }
}
export const undoTrail = (s) => { const d = sanitizeDrift(s); return d.trail.length ? { ok: true, drift: sanitizeDrift({ ...d, trail: d.trail.slice(0, -1) }) } : fail('the trail is empty') }
export const clearTrail = (s) => ({ ok: true, drift: withDrift(s, { trail: [] }) })
export function describe (s) {
  const d = sanitizeDrift(s); const parts = ['Lens ' + LENS_NAMES[d.lens]]
  if (d.lens === 'perspective') { const a = d.actors.find(x => x.id === d.view.actor); const o = d.actors.find(x => x.id === d.view.observer); parts.push(a ? 'reading ' + a.name + (o ? ' as seen by ' + o.name : '') + ' at hour ' + d.view.hour : 'no actor chosen') }
  parts.push(Object.keys(d.rooms).length + ' marked room(s)', d.actors.length + ' actor(s)', d.events.length + ' event(s)', d.trail.length + ' acquired'); return parts.join(', ')
}
export const trailText = (s) => sanitizeDrift(s).trail.map((t, i) => (i + 1) + '. ' + t.room + ' [' + t.kind + ', ' + LENS_NAMES[t.lens] + ' lens, hour ' + t.at + ']').join('\n')
