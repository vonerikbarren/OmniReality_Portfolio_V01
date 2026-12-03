/**
 * OmniSemanticChangeModel (V303): the pure side of the semantic CHANGE (the "verb" of OmniSemantics, docs/architecture/OMNISEMANTICS_DESIGN.md section 5). Meaning is shown by change, read on the
 * visual channel that belongs to one axiom. A change = { axis, dir (-1 down, 0 hold, 1 up), rate (speed of the change), scale (how much) }. Every direction of every axiom is coded with TWO cues (the design rule).
 * Also the reading test (section 8): a seeded set of rounds, scoring by axis, and which axes need a better channel (agreement under 70 %).
 * PURE: no THREE, no DOM, no timers, no Math.random (the quiz is seeded). The runtime (systems/OmniSemanticChange.js) draws the cue values.
 */
import { AXIOMS } from '../data/OmniAxiomData.js'
export const CHANGE_VERSION = 1
export const AXES = Object.freeze(AXIOMS.map(a => a.id))
export const DIRS = Object.freeze({ up: 1, down: -1, hold: 0 })
export const CHANGE_LIMITS = Object.freeze({ rate: [0.25, 4], rateDefault: 1, scale: [0.25, 2], scaleDefault: 1, baseSeconds: 2.2, restSeconds: 0.6, quizRounds: [3, 36], quizRoundsDefault: 12, agree: 0.7 })
export const NEUTRAL = Object.freeze({ size: 1, brightness: 0, spin: 0, marker: 0, warm: 0, pulse: 0, distance: 1, line: 0, density: 0, edge: 0, clarity: 1, grey: 0, outline: 0, halo: 0, wobble: 0, flicker: 0 })
/** the channels per axiom: main cue, redundant cue, and what a change reads as (this is the legend). */
export const CHANNELS = Object.freeze({
  power: { main: 'size', redundant: 'brightness', up: 'bigger and brighter = more power', down: 'smaller and dimmer = less power' },
  time: { main: 'spin speed', redundant: 'an orbiting marker', up: 'faster = more time pressure', down: 'slower = more time' },
  expression: { main: 'colour', redundant: 'a pulse', up: 'warmer and pulsing = stronger expression', down: 'cooler and pulsing = a quieter expression' },
  space: { main: 'distance', redundant: 'a line to where it was', up: 'nearer = closer', down: 'further = more distant' },
  information: { main: 'detail lines (up) or fading (down)', redundant: 'edge glow (up) or greying (down)', up: 'denser and sharper = more is known', down: 'fainter and greyer = less is known' },
  identity: { main: 'outline (up) or wobble (down)', redundant: 'a halo (up) or a flickering outline (down)', up: 'a firm, haloed outline = a stable self', down: 'a wobbling, flickering outline = an unstable self' }
})
const num = (v, d) => { const n = Number(v); return Number.isFinite(n) ? n : d }
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v))
const r3 = (v) => Math.round(v * 1000) / 1000
const smooth = (x) => { const t = clamp(x, 0, 1); return t * t * (3 - 2 * t) }
const dirOf = (v) => { if (typeof v === 'string') { const k = v.toLowerCase(); return Object.prototype.hasOwnProperty.call(DIRS, k) ? DIRS[k] : null } const n = Number(v); return n > 0 ? 1 : n < 0 ? -1 : n === 0 ? 0 : null }

/** a clean change, or null when the axis is not one of the six (an undefined symbol fails honestly: nothing is invented) */
export function sanitizeChange (raw) {
  const o = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : null; if (!o) return null
  const axis = typeof o.axis === 'string' && AXES.includes(o.axis.toLowerCase()) ? o.axis.toLowerCase() : null; if (!axis) return null
  const dir = dirOf(o.dir ?? 'up'); if (dir === null) return null
  return { v: CHANGE_VERSION, axis, dir, rate: r3(clamp(num(o.rate, CHANGE_LIMITS.rateDefault), ...CHANGE_LIMITS.rate)), scale: r3(clamp(num(o.scale, CHANGE_LIMITS.scaleDefault), ...CHANGE_LIMITS.scale)), hold: o.hold === true }
}
/** seconds the change takes to arrive */
export const durationOf = (c) => { const s = sanitizeChange(c); return s ? r3(CHANGE_LIMITS.baseSeconds / s.rate) : 0 }
/**
 * the cue values at progress p (0 = the node as it was, 1 = fully changed). Every value is relative to the node's own look:
 * size multiplies the scale; brightness adds light; spin is radians per second added; marker is the orbit speed of a small marker; warm -1 cool .. +1 warm; pulse is a scale wobble amount;
 * distance multiplies the gap to where it started (anchor); line is a line back to the anchor (opacity); density is wire detail (opacity); edge is edge glow (opacity); clarity is opacity (1 = as it was); grey is desaturation;
 * outline is an outline thickness (opacity-wise 0..1); halo a second, softer outline; wobble a jitter of the body; flicker a jitter of the outline.
 */
export function cuesAt (changeRaw, p) {
  const c = sanitizeChange(changeRaw); if (!c) return { ...NEUTRAL }
  const k = smooth(num(p, 0)); const a = c.dir * c.scale * k; const m = Math.abs(a); const out = { ...NEUTRAL }
  switch (c.axis) {
    case 'power': out.size = r3(clamp(1 + 0.6 * a, 0.3, 3)); out.brightness = r3(0.8 * a); break
    case 'time': out.spin = r3(a * 2.4); out.marker = r3(a * 3.6); break
    case 'expression': out.warm = r3(clamp(a, -1, 1)); out.pulse = r3(m * 0.12); break
    case 'space': out.distance = r3(clamp(1 - 0.4 * a, 0.2, 2)); out.line = r3(clamp(m * 0.9, 0, 1)); break
    case 'information': if (a >= 0) { out.density = r3(clamp(a * 0.8, 0, 1)); out.edge = r3(clamp(a * 0.9, 0, 1)) } else { out.clarity = r3(clamp(1 - 0.6 * m, 0.2, 1)); out.grey = r3(clamp(m * 0.8, 0, 1)) } break
    case 'identity': if (a >= 0) { out.outline = r3(clamp(a * 0.9, 0, 1)); out.halo = r3(clamp(a * 0.5, 0, 1)) } else { out.wobble = r3(m * 0.06); out.flicker = r3(clamp(m, 0, 1)); out.outline = r3(clamp(m * 0.6, 0, 1)) } break
    default: break
  }
  return out
}
/** which cues are active (differ from neutral): the two-cue rule is tested against this */
export const activeCues = (cues) => Object.keys(NEUTRAL).filter(k => Math.abs((cues?.[k] ?? NEUTRAL[k]) - NEUTRAL[k]) > 1e-6)
/** the progress of a run at time t (seconds since it started): arrives, holds if hold, else rests then returns. phase: arrive | hold | rest | return | done */
export function progressAt (changeRaw, t) {
  const c = sanitizeChange(changeRaw); if (!c) return { p: 0, phase: 'done' }; const d = durationOf(c); const x = Math.max(0, num(t, 0))
  if (x < d) return { p: x / d, phase: 'arrive' }; if (c.hold) return { p: 1, phase: 'hold' }
  if (x < d + CHANGE_LIMITS.restSeconds) return { p: 1, phase: 'rest' }; const back = (x - d - CHANGE_LIMITS.restSeconds) / (d * 0.6); return back < 1 ? { p: 1 - back, phase: 'return' } : { p: 0, phase: 'done' }
}
export const describeChange = (raw) => { const c = sanitizeChange(raw); if (!c) return 'not a change'; const ch = CHANNELS[c.axis]; return c.axis + ' ' + (c.dir > 0 ? 'up' : c.dir < 0 ? 'down' : 'hold') + (c.dir === 0 ? ': nothing changes' : ': ' + (c.dir > 0 ? ch.up : ch.down)) }
/** the legend: one row per axiom */
export const legend = () => AXIOMS.map(a => ({ axis: a.id, name: a.name, symbol: a.symbol, color: a.color ?? '', main: CHANNELS[a.id].main, redundant: CHANNELS[a.id].redundant, up: CHANNELS[a.id].up, down: CHANNELS[a.id].down }))

// ── the reading test ──
function rng (seed) { let s = (Math.round(num(seed, 1)) >>> 0) || 1; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296 } }
/** n seeded rounds, every axis and direction shown about equally: [{ index, axis, dir, rate }] */
export function makeRounds (seed = 1, n = CHANGE_LIMITS.quizRoundsDefault) {
  const count = Math.round(clamp(num(n, CHANGE_LIMITS.quizRoundsDefault), ...CHANGE_LIMITS.quizRounds)); const r = rng(seed); const pool = []
  while (pool.length < count) for (const axis of AXES) for (const dir of [1, -1]) pool.push({ axis, dir })
  for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); const t = pool[i]; pool[i] = pool[j]; pool[j] = t }
  return pool.slice(0, count).map((x, i) => ({ index: i, axis: x.axis, dir: x.dir, rate: 1 }))
}
/** score: answers = [{ index, axis, dir? }] (one per round, by index). Axis agreement is the number; direction is reported on its own. */
export function scoreAnswers (rounds, answers) {
  const rs = Array.isArray(rounds) ? rounds : []; const by = new Map((Array.isArray(answers) ? answers : []).filter(a => a && typeof a === 'object').map(a => [a.index, a])); const out = { total: 0, answered: 0, correct: 0, dirAnswered: 0, dirCorrect: 0, byAxis: {}, confusions: [] }
  for (const ax of AXES) out.byAxis[ax] = { shown: 0, answered: 0, right: 0, pct: null, needsBetterChannel: false }
  const conf = new Map()
  for (const r of rs) { if (!out.byAxis[r.axis]) continue; out.total++; out.byAxis[r.axis].shown++; const a = by.get(r.index); if (!a || typeof a.axis !== 'string' || !AXES.includes(a.axis)) continue
    out.answered++; out.byAxis[r.axis].answered++; if (a.axis === r.axis) { out.correct++; out.byAxis[r.axis].right++ } else { const k = r.axis + '>' + a.axis; conf.set(k, (conf.get(k) ?? 0) + 1) }
    if (a.dir !== undefined && a.dir !== null) { const d = dirOf(a.dir); if (d !== null) { out.dirAnswered++; if (d === r.dir) out.dirCorrect++ } } }
  for (const ax of AXES) { const b = out.byAxis[ax]; b.pct = b.answered ? r3(b.right / b.answered) : null; b.needsBetterChannel = b.pct !== null && b.pct < CHANGE_LIMITS.agree }
  out.confusions = [...conf.entries()].sort((x, y) => y[1] - x[1]).map(([k, n]) => ({ shown: k.split('>')[0], read: k.split('>')[1], count: n })); out.pct = out.answered ? r3(out.correct / out.answered) : null; out.dirPct = out.dirAnswered ? r3(out.dirCorrect / out.dirAnswered) : null
  return out
}
/** several people's results added together (the design asks for five) */
export function mergeScores (list) { const rounds = [], answers = []; let off = 0; for (const s of Array.isArray(list) ? list : []) { const rs = Array.isArray(s?.rounds) ? s.rounds : [], an = Array.isArray(s?.answers) ? s.answers : []; for (const r of rs) rounds.push({ ...r, index: r.index + off }); for (const a of an) if (a && typeof a === 'object') answers.push({ ...a, index: (a.index ?? 0) + off }); off += rs.length } return scoreAnswers(rounds, answers) }
export function summarize (score) {
  const s = score && typeof score === 'object' ? score : scoreAnswers([], []); const pc = (v) => (v === null || v === undefined ? 'no answers' : Math.round(v * 100) + '%')
  const lines = ['Read ' + s.correct + ' of ' + s.answered + ' right (' + pc(s.pct) + ')' + (s.dirPct !== null && s.dirPct !== undefined ? ', direction ' + pc(s.dirPct) : '')]
  for (const ax of AXES) { const b = s.byAxis?.[ax]; if (b) lines.push(ax + ': ' + pc(b.pct) + ' (' + b.right + '/' + b.answered + ')' + (b.needsBetterChannel ? '  needs a better channel or a legend' : '')) }
  return lines.join('\n')
}
