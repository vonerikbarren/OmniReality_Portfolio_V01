/**
 * utils/OmniOfficeModel.js (V342) - the people of the tower, pure. Three light "NPC" users on every floor (fifteen in all):
 *   dome      sits in their own pod, stationary, and now and then talks to someone who stops by
 *   walker    moves round their own floor: from pod to pod, to the meeting sphere, or just out into the open
 *   traveler  rides up and down the floors to find another person (or a meeting sphere) and talk
 * plus a meeting sphere on every floor that you can enter (Take Me There: "Meeting sphere (this floor)").
 * No THREE, no DOM, no clock: the module passes the time step and a random source (0..1) in.
 */
import { ATRIUM, floorY, planGlide, pathLength, makeRng, hitsSpine } from './OmniAtriumModel.js'
import { placePods, POD } from './OmniPodsModel.js'

export const NPC_PER_FLOOR = 3
export const KINDS = Object.freeze(['dome', 'walker', 'traveler'])
export const MEET_R = 7
export const SPEEDS = Object.freeze({ walker: 5, traveler: 11 })
export const NAMES = Object.freeze(['Mara', 'Jo', 'Idris', 'Pell', 'Noor', 'Tavi', 'Rue', 'Kit', 'Sol', 'Bram', 'Ines', 'Ozzy', 'Lark', 'Wren', 'Dax', 'Yuki', 'Cleo', 'Finn', 'Hana', 'Odie'])
export const LINES = Object.freeze(['Did you see the new board?', 'Let me check my dome.', 'Can we meet at the sphere?', 'The city looks great at sunset.', 'I left a note in my dome.', 'Have you been to the labs?', 'Quick question about the feed.', 'Sounds good to me.', 'Looking at the numbers now.', 'See you at the next meeting.'])

const clamp = (x, a, b) => Math.min(b, Math.max(a, x))
const dist3 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])
let _pods = null
const podsOf = (f) => { if (!_pods) { _pods = {}; for (let n = 1; n <= ATRIUM.floors; n++) _pods[n] = placePods(n) } return _pods[n0(f)] }
const n0 = (f) => clamp(Math.round(Number(f) || 1), 1, ATRIUM.floors)

/** Where the meeting sphere of a floor floats: well clear of every pod on that floor, inside the wall. { x, y, z, floor } */
export function meetSpot (floor) {
  const f = n0(floor), pods = podsOf(f), y = floorY(f) + 10; let best = null
  for (let a = 0; a < 48; a++) for (const r of [28, 36, 43]) {
    const ang = (a / 48) * Math.PI * 2 + f * 0.7, x = Math.cos(ang) * r, z = Math.sin(ang) * r
    let m = Infinity; for (const p of pods) m = Math.min(m, Math.hypot(p.x - x, p.y - y, p.z - z)); m = Math.min(m, Math.hypot(x - 24, y - (floorY(3) + 7.4), z - 9) + (f === 3 ? 0 : 99))
    if (!best || m > best.m) best = { x, y, z, floor: f, m }
  }
  return Object.freeze({ x: best.x, y: best.y, z: best.z, floor: f })
}
export const MEET_SPOTS = Object.freeze(Array.from({ length: ATRIUM.floors }, (_, i) => meetSpot(i + 1)))
const T = (id, label, group, pos, r, stand, look) => Object.freeze({ id, label, group, pos: Object.freeze(pos), r, stand: Object.freeze(stand), look: Object.freeze(look) })
/** Take Me There targets for the meeting spheres: meet1 to meet5 (you stand inside). 'meet' is the pad's shortcut for the one on your floor. */
export const MEET_TARGETS = Object.freeze(MEET_SPOTS.map(m => T('meet' + m.floor, 'Meeting sphere, floor ' + m.floor, 'meeting', [m.x, m.y, m.z], MEET_R, [m.x, m.y, m.z], [0, m.y, 0])))
export const meetTargetById = (id) => MEET_TARGETS.find(t => t.id === id) || null
export const meetIdFor = (y) => 'meet' + Math.min(ATRIUM.floors, Math.max(1, 1 + Math.round((Number.isFinite(y) ? y : 0) / ATRIUM.spacing)))

/** The fifteen people: 3 per floor, a seeded mix of kinds (each floor has a sitter and a mover, and the third is random). Pod 0 on your floor is never taken. */
export function makeCrowd (seed = 42) {
  const rng = makeRng(seed), out = []; let n = 0
  for (let f = 1; f <= ATRIUM.floors; f++) {
    const pods = podsOf(f).filter(p => !p.mine).filter(p => Math.hypot(p.x - meetSpot(f).x, p.y - meetSpot(f).y, p.z - meetSpot(f).z) > MEET_R + 6), kinds = ['dome', 'walker', f >= 2 && f <= 4 ? 'traveler' : ['dome', 'walker', 'traveler'][Math.floor(rng() * 3)]]   // floors 2 to 4 always have a traveler between floors
    for (let i = 0; i < NPC_PER_FLOOR; i++) {
      const pod = pods.splice(Math.floor(rng() * pods.length), 1)[0], name = NAMES[(n * 7 + Math.floor(rng() * 3)) % NAMES.length] + (n >= NAMES.length ? ' ' + (Math.floor(n / NAMES.length) + 1) : '')
      out.push(Object.freeze({ id: 'npc' + n, name, floor: f, kind: kinds[i], hue: Math.floor(rng() * 360), pod: Object.freeze({ x: pod.x, y: pod.y, z: pod.z, yaw: pod.yaw }) })); n++
    }
  }
  return out
}
/** A fresh runtime state for a person: they begin at their pod. */
export function newState (npc, rng) { return { id: npc.id, pos: [npc.pod.x, npc.pod.y, npc.pod.z], floor: npc.floor, mode: npc.kind === 'dome' ? 'sit' : 'rest', wait: 1 + rng() * 5, plan: null, line: null, lineFor: 0, partner: null } }

const stand = (p) => [p[0], p[1], p[2]]
function startTrip (st, to, speed) {
  let pts = planGlide(st.pos, to); const len = pathLength(pts)
  if (len < 0.5) pts = [stand(st.pos), stand(to)]
  st.plan = { pts, len: Math.max(0.01, pathLength(pts)), d: 0, speed }; st.mode = 'move'
}
/** Where is a point d along a path (uniform speed). */
export function linAt (pts, d) {
  let r = Math.max(0, d)
  for (let i = 1; i < pts.length; i++) { const seg = dist3(pts[i - 1], pts[i]); if (r <= seg || i === pts.length - 1) { const u = seg === 0 ? 1 : Math.min(1, r / seg); return [0, 1, 2].map(k => pts[i - 1][k] + (pts[i][k] - pts[i - 1][k]) * u) } r -= seg }
  return stand(pts[pts.length - 1])
}
const nextToPod = (p) => [p.x + 2.6, p.y, p.z]
/** Move one person on by dt seconds. `crowd` is the list of all people, `states` the matching runtime states (by id). rng() is 0..1. Returns the same state. */
export function stepNpc (st, npc, dt, rng, crowd, states) {
  const d = clamp(Number.isFinite(dt) ? dt : 0, 0, 0.25)
  if (st.lineFor > 0) { st.lineFor -= d; if (st.lineFor <= 0) { st.line = null; st.lineFor = 0 } }
  if (npc.kind === 'dome') {
    if (st.mode === 'sit') { st.wait -= d; if (st.wait <= 0) { st.wait = 8 + rng() * 14; st.mode = 'talk'; st.line = LINES[Math.floor(rng() * LINES.length)]; st.lineFor = 3 + rng() * 2; st.talkFor = st.lineFor } } else { st.talkFor -= d; if (st.talkFor <= 0) st.mode = 'sit' }
    return st
  }
  if (st.mode === 'move') {
    const p = st.plan; p.d += p.speed * d; st.pos = linAt(p.pts, p.d); st.floor = clamp(1 + Math.round(st.pos[1] / ATRIUM.spacing), 1, ATRIUM.floors)
    if (p.d >= p.len) { st.plan = null; st.pos = stand(p.pts[p.pts.length - 1]); st.mode = st.after || 'rest'; st.wait = npc.kind === 'traveler' ? 7 + rng() * 7 : 2 + rng() * 5; if (st.mode === 'talk') { st.line = LINES[Math.floor(rng() * LINES.length)]; st.lineFor = st.wait; st.talkFor = st.wait } st.after = null }
    return st
  }
  if (st.mode === 'talk') { st.talkFor -= d; st.wait -= d; if (st.lineFor <= 0 && st.wait > 1) { st.line = LINES[Math.floor(rng() * LINES.length)]; st.lineFor = 3 + rng() * 2 } if (st.wait <= 0) { st.mode = 'rest'; st.wait = 1 + rng() * 3; st.line = null; st.lineFor = 0 } return st }
  // resting: after a pause pick where to go next
  st.wait -= d; if (st.wait > 0) return st
  if (npc.kind === 'walker') {
    const pods = podsOf(npc.floor), roll = rng(), ms = meetSpot(npc.floor)
    let to
    if (roll < 0.55) { const p = pods[Math.floor(rng() * pods.length)]; to = nextToPod(p) } else if (roll < 0.8) { to = [ms.x, ms.y, ms.z] } else { const a = rng() * Math.PI * 2, r = 14 + rng() * 32; to = [Math.cos(a) * r, floorY(npc.floor) + 8, Math.sin(a) * r] }
    to[1] = clamp(to[1], floorY(npc.floor) + 4, floorY(npc.floor) + 18); st.after = roll < 0.55 ? 'talk' : 'rest'; startTrip(st, to, SPEEDS.walker); return st
  }
  // traveler: find another person on another floor (or a meeting sphere there) and go and talk
  const others = crowd.filter(o => o.id !== npc.id && o.floor !== st.floor), roll = rng()
  if (roll < 0.35 || !others.length) { const f = 1 + Math.floor(rng() * ATRIUM.floors), ms = meetSpot(f); st.after = 'talk'; startTrip(st, [ms.x, ms.y, ms.z], SPEEDS.traveler); return st }
  const o = others[Math.floor(rng() * others.length)]; st.after = 'talk'; startTrip(st, nextToPod(o.pod), SPEEDS.traveler)
  const os = states && states[o.id]; if (os && os.mode === 'sit') { os.mode = 'talk'; os.line = LINES[Math.floor(rng() * LINES.length)]; os.lineFor = 6; os.talkFor = 6 }
  return st
}
/** Who is inside a floor's meeting sphere right now (names). */
export function presentIn (floor, crowd, states) {
  const m = meetSpot(floor); return crowd.filter(n => { const s = states[n.id]; return s && Math.hypot(s.pos[0] - m.x, s.pos[1] - m.y, s.pos[2] - m.z) <= MEET_R }).map(n => n.name)
}
export { hitsSpine }
