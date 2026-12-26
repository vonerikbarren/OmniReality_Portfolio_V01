/**
 * utils/OmniToothModel.js (V327) - OmniTooth, pure rules. (Working name; see claude/OMNIECOSYSTEM_DESIGN.md section 13.)
 *
 * Anything that can connect to the OmniPad sends out a signal: a type, a position and a range. The pad is the receiver. This file decides what the
 * pad should show; it draws and plays nothing. Pure data in, plain objects out.
 *
 * Emitter: { id, label, type, pos:[x,y,z], range, needs }   type is one of the six axioms; needs is the lowest badge level that may connect.
 * Badge levels: 0 none, 1 guest, 2 member.
 * States of one emitter as the pad sees it:
 *   far     out of range: not shown
 *   green   in range and your badge is enough: you can connect
 *   amber   in range but it needs a better badge
 *   blue    connected
 *   red     refused (you tried and it said no; clears when you walk out of range)
 * Never colour alone: every state has a shape, a pulse speed, a short sound pattern and a vibration pattern (LOOKS).
 */
export const TYPES = Object.freeze(['identity', 'information', 'space', 'time', 'power', 'expression'])
export const LEVELS = Object.freeze({ none: 0, guest: 1, member: 2 })
export const STATES = Object.freeze(['far', 'green', 'amber', 'blue', 'red'])
export const LIMITS = Object.freeze({ maxEmitters: 64, maxRange: 500, scanEvery: 1.0 })

/** What each state looks, sounds and feels like. shape is a name the pad draws; pulse is seconds per beat (0 = steady); tones are [Hz, seconds]; buzz is vibrate() milliseconds. */
export const LOOKS = Object.freeze({
  far:   Object.freeze({ color: '#9aa1b0', shape: 'dot', pulse: 0, tones: Object.freeze([]), buzz: Object.freeze([]), word: 'No signal' }),
  green: Object.freeze({ color: '#1f9d55', shape: 'ring', pulse: 1.2, tones: Object.freeze([[660, 0.07], [880, 0.09]]), buzz: Object.freeze([30]), word: 'Can connect' }),
  amber: Object.freeze({ color: '#d98a00', shape: 'diamond', pulse: 0.7, tones: Object.freeze([[440, 0.12]]), buzz: Object.freeze([20, 60, 20]), word: 'Needs another badge' }),
  blue:  Object.freeze({ color: '#2a6fdb', shape: 'solid', pulse: 0, tones: Object.freeze([[523, 0.06], [784, 0.06], [1047, 0.1]]), buzz: Object.freeze([40]), word: 'Connected' }),
  red:   Object.freeze({ color: '#d0312d', shape: 'cross', pulse: 0.35, tones: Object.freeze([[220, 0.18]]), buzz: Object.freeze([80, 50, 80]), word: 'Refused' })
})
export const SHAPES = Object.freeze(['dot', 'ring', 'diamond', 'solid', 'cross'])

export function checkEmitter (e) {
  const bad = []
  if (!e || typeof e !== 'object') return ['not an object']
  if (typeof e.id !== 'string' || !e.id || e.id.length > 40) bad.push('id')
  if (!TYPES.includes(e.type)) bad.push('type')
  if (!Array.isArray(e.pos) || e.pos.length !== 3 || !e.pos.every(Number.isFinite)) bad.push('pos')
  if (!Number.isFinite(e.range) || e.range <= 0 || e.range > LIMITS.maxRange) bad.push('range')
  if (!Number.isInteger(e.needs) || e.needs < 0 || e.needs > 2) bad.push('needs')
  return bad
}

export const dist3 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])
/** Flat distance (floor plan): height should not hide a receptionist who is across the room. */
export const dist2 = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2])

/** The state of one emitter for a pad at `pos` with a badge `level`. `connected` is a Set of ids, `refused` a Set of ids. */
export function stateOf (e, pos, level, connected, refused) {
  if (dist2(e.pos, pos) > e.range) return 'far'
  if (connected && connected.has(e.id)) return 'blue'
  if (refused && refused.has(e.id)) return 'red'
  return level >= e.needs ? 'green' : 'amber'
}

/** Everything in range, nearest first: [{ id, label, type, state, dist }]. Garbage emitters are skipped, never thrown on. */
export function scan (emitters, pos, level, connected, refused) {
  const out = []
  if (!Array.isArray(emitters) || !Array.isArray(pos) || pos.length !== 3 || !pos.every(Number.isFinite)) return out
  const lv = Number.isFinite(level) ? level : 0
  for (const e of emitters.slice(0, LIMITS.maxEmitters)) {
    if (checkEmitter(e).length) continue
    const st = stateOf(e, pos, lv, connected, refused)
    if (st !== 'far') out.push({ id: e.id, label: e.label || e.id, type: e.type, state: st, dist: dist2(e.pos, pos) })
  }
  return out.sort((a, b) => a.dist - b.dist || (a.id < b.id ? -1 : 1))
}

const RANK = { red: 4, blue: 3, green: 2, amber: 1, far: 0 }
/** What the pad shows when several things are in range: the best news first (connected, then can-connect, then needs-badge, then refused), nearest breaking ties. When something is locked on, that one wins if it is in range. */
export function headline (list, lockedId) {
  if (!Array.isArray(list) || !list.length) return { state: 'far', id: null, label: '', type: null, count: 0 }
  const lock = lockedId && list.find(x => x.id === lockedId)
  const order = { blue: 0, green: 1, amber: 2, red: 3 }
  const pick = lock || [...list].sort((a, b) => order[a.state] - order[b.state] || a.dist - b.dist)[0]
  return { state: pick.state, id: pick.id, label: pick.label, type: pick.type, count: list.length }
}

/** True when the pad needs to tell the person (state or the thing it is about changed). Sound and vibration only fire on a change, never on every scan. */
export const changed = (a, b) => !a || !b || a.state !== b.state || a.id !== b.id
export const lookOf = (state) => LOOKS[state] || LOOKS.far

/** The refusal sentence the pad shows for an amber or red emitter. */
export function whyNot (e, level) {
  if (!e) return 'Nothing there'
  const names = ['no badge', 'a Guest badge', 'a Member badge']
  return level >= e.needs ? 'You can connect' : (e.label || e.id) + ' needs ' + names[e.needs] + (level === 0 ? ': ask Reception' : ': upgrade at Reception or the ID tab')
}

/** The lobby's emitters. Ranges are floor-plan units; the receptionist reaches the spawn (12 away) so the first thing the pad shows is green. */
export function lobbyEmitters (targets) {
  const need = { receptionist: 0, gate: 1, elevator: 2, feed: 0 }
  const type = { receptionist: 'identity', gate: 'identity', elevator: 'space', feed: 'information' }
  const range = { receptionist: 15, gate: 9, elevator: 10, feed: 12 }
  return (targets || []).map(t => {
    const k = t.id.startsWith('gate') ? 'gate' : t.id.startsWith('elevator') ? 'elevator' : t.id
    return { id: t.id, label: t.label, type: type[k] || 'information', pos: [t.pos[0], t.pos[1], t.pos[2]], range: range[k] || 8, needs: need[k] ?? 0 }
  })
}
