/**
 * OmniEpistemicsRunModel (V304): the pure side of RUNNING the OmniEpistemics model forward (design E3) and of FIELDS (design E4, spheres). Nothing here draws or touches the scene.
 *   A RUN starts from one node and, step by step, grows the chain event -> observations -> memory -> rumour -> gossip -> narrative, using the existing derive() (V271). Each node spawns at most one
 *   child per run (an event spawns `witnesses` observations). Whether a node spawns on a step is decided by a CHANCE worked out from its own attributes and the forces on it, then a seeded roll
 *   (the same seed gives the same run). At the end ONE Documentary node summarises what happened. Append-only: a run never edits a node that already exists.
 *   A FIELD is a sphere of influence: kind (herd, emotionalGravity, incentive, authority, identity), radius, strength. Nodes inside it feel the force, strongest at the centre.
 * Rule from the design: equations are MODEL OUTPUT with chosen coefficients, not truth. Everything is squashed to 0..1. Never decides what is true.
 * PURE: no THREE, no DOM, no timers, no Math.random.
 */
import { LAYERS, TRANSFORMS, FORCES, rumorStrength, certaintyOf, sanitizeEpistemics, rng } from './OmniEpistemicsModel.js'
export const RUN_VERSION = 1
export const FIELD_KINDS = Object.freeze(['herd', 'emotionalGravity', 'incentive', 'authority', 'identity'])
export const FIELD_INFO = Object.freeze({
  herd: { label: 'Herd', color: '#ffb36b', summary: 'The more people around already believe it, the more it spreads.' },
  emotionalGravity: { label: 'Emotional gravity', color: '#ff6b8a', summary: 'Charged things pull attention, so they spread and stick.' },
  incentive: { label: 'Incentive', color: '#ffd84a', summary: 'Benefit over cost: what is worth passing on.' },
  authority: { label: 'Authority', color: '#7ec8ff', summary: 'A trusted voice makes a story a record.' },
  identity: { label: 'Identity', color: '#c79bff', summary: 'Stories that tie to who we are get kept.' }
})
export const RUN_LIMITS = Object.freeze({ steps: [1, 12], stepsDefault: 6, witnesses: [1, 5], witnessesDefault: 3, maxNodes: 60, perStep: 12, every: [0.4, 10], everyDefault: 1.6, radius: [1, 200], radiusDefault: 8, strength: [0, 1], strengthDefault: 0.6, label: 40, text: 300, fields: 24 })
const BAD = new Set(['__proto__', 'constructor', 'prototype'])
const num = (v, d) => { const n = typeof v === 'number' ? v : (typeof v === 'string' && v.trim() !== '' ? Number(v) : NaN); return Number.isFinite(n) ? n : d }
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v))
const r3 = (v) => Math.round(v * 1000) / 1000
const unit = (v, d = 0) => clamp(num(v, d), 0, 1)
const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v)
const own = (o, k) => (isObj(o) && Object.prototype.hasOwnProperty.call(o, k) ? o[k] : undefined)
const okId = (v) => typeof v === 'string' && /^[\w-]{1,64}$/.test(v) && !BAD.has(v)
const clean = (v, n) => String(v ?? '').replace(/[\u0000-\u001f\u007f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n)
const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) } return h >>> 0 }
/** a per-decision seed: the same (seed, step, id) always gives the same number */
export const seedFor = (seed, step, id, salt = '') => (hash(String(num(seed, 1)) + ':' + String(num(step, 0)) + ':' + String(id) + ':' + salt) >>> 0) || 1

// ── options ──
export function sanitizeRun (raw) {
  const o = isObj(raw) ? raw : {}
  return { v: RUN_VERSION, from: okId(own(o, 'from')) ? o.from : '', steps: Math.round(clamp(num(own(o, 'steps'), RUN_LIMITS.stepsDefault), ...RUN_LIMITS.steps)), seed: Math.round(clamp(num(own(o, 'seed'), 1), 1, 2147483647)), witnesses: Math.round(clamp(num(own(o, 'witnesses'), RUN_LIMITS.witnessesDefault), ...RUN_LIMITS.witnesses)), every: r3(clamp(num(own(o, 'every'), RUN_LIMITS.everyDefault), ...RUN_LIMITS.every)), auto: own(o, 'auto') !== false }
}
export function sanitizeField (raw) {
  const o = isObj(raw) ? raw : {}; const kind = typeof own(o, 'kind') === 'string' && FIELD_KINDS.includes(o.kind) ? o.kind : 'herd'
  return { v: RUN_VERSION, kind, radius: r3(clamp(num(own(o, 'radius'), RUN_LIMITS.radiusDefault), ...RUN_LIMITS.radius)), strength: r3(clamp(num(own(o, 'strength'), RUN_LIMITS.strengthDefault), ...RUN_LIMITS.strength)), label: clean(own(o, 'label'), RUN_LIMITS.label) || FIELD_INFO[kind].label }
}

// ── fields ──
/** how strongly one field acts at a distance: full at the centre, none at the edge (and beyond) */
export const falloff = (distance, radius) => { const d = Math.max(0, num(distance, Infinity)); const r = Math.max(1e-6, num(radius, 1)); return d >= r ? 0 : r3((1 - d / r) ** 1.5) }
const dist3 = (a, b) => Math.hypot(num(a?.[0], 0) - num(b?.[0], 0), num(a?.[1], 0) - num(b?.[1], 0), num(a?.[2], 0) - num(b?.[2], 0))
/** the pressure of every kind at a position: [{ id, kind, strength, at }] -> { herd, emotionalGravity, incentive, authority, identity } each 0..1, plus which fields act */
export function pressureAt (pos, fields) {
  const out = { herd: 0, emotionalGravity: 0, incentive: 0, authority: 0, identity: 0, acting: [] }
  for (const f of Array.isArray(fields) ? fields : []) {
    const s = sanitizeField(f); if (!Array.isArray(f?.pos) || f.pos.length < 3) continue; const k = r3(s.strength * falloff(dist3(pos, f.pos), s.radius)); if (k <= 0) continue
    out[s.kind] = r3(clamp(out[s.kind] + k * (1 - out[s.kind]), 0, 1)); out.acting.push({ id: okId(f.id) ? f.id : '', kind: s.kind, amount: k })   // combining: each field closes part of the remaining gap, so many fields never exceed 1
  }
  return out
}

// ── chances ──
const SPREAD_LAYERS = new Set(['rumor', 'gossip', 'narrative'])
/** the share of the run's nodes that are already a story (rumour, gossip, narrative): the base herd signal */
export function storyShare (nodes) { const l = (Array.isArray(nodes) ? nodes : []).filter(n => n && LAYERS.includes(n.layer)); return l.length ? r3(l.filter(n => SPREAD_LAYERS.has(n.layer)).length / l.length) : 0 }
/** the context a node feels: its own pressure from fields plus the run's herd signal */
export function contextFor (node, nodes, fields) {
  const p = pressureAt(node?.pos, fields); const base = storyShare(nodes)
  return { shareBelieving: r3(clamp(base + p.herd * (1 - base), 0, 1)), charge: r3(clamp(unit(node?.attrs?.emotionalCharge, 0.3) + p.emotionalGravity * 0.5, 0, 1)), benefit: p.incentive, cost: r3(1 - p.incentive), authority: r3(clamp(unit(node?.attrs?.authority, 0) + p.authority * 0.6, 0, 1)), identity: r3(clamp(unit(node?.attrs?.identity, 0.2) + p.identity * 0.6, 0, 1)), acting: p.acting }
}
/** the step this layer takes next in a run (the first transform the ontology offers, except a documentary which the run makes only at the end) */
export function stepFor (layer) {
  const order = { event: 'observe', observation: 'remember', memory: 'propagate', rumor: 'gossip', gossip: 'narrate' }; const t = order[layer]
  return t && TRANSFORMS[t] ? t : null   // a narrative, a documentary, an absence and a what-if end a chain: the run makes ONE documentary at the end
}
/** the chance (0..1) that this node spawns its next layer on one step. Model output with chosen coefficients. */
export function chanceFor (node, ctx) {
  const l = node?.layer; const at = node?.attrs ?? {}; const c = isObj(ctx) ? ctx : {}
  const herd = FORCES.herd(c.shareBelieving), grav = FORCES.emotionalGravity(c.charge), inc = FORCES.incentive(c.benefit, c.cost), ident = FORCES.identity(c.identity), auth = FORCES.authority(c.authority)
  switch (l) {
    case 'event': return 1
    case 'observation': return r3(clamp(0.55 + 0.4 * unit(at.attention, 0.5), 0, 1))
    case 'memory': return r3(clamp(0.1 + 0.8 * clamp(0.5 * grav + 0.3 * herd + 0.2 * inc, 0, 1) + 0.1 * unit(at.reconstruction, 0), 0, 1))
    case 'rumor': return r3(clamp(0.25 + 0.7 * Math.max(rumorStrength(at), herd * 0.6), 0, 1))
    case 'gossip': return r3(clamp(0.1 + 0.55 * herd + 0.25 * ident + 0.1 * unit(at.trust, 0.3) + 0.1 * auth, 0, 1))
    default: return 0
  }
}

/**
 * planStep: what happens on step number `step` (1-based). nodes: [{ id, layer, attrs, pos, kids }] (the run's members), opts: { seed, witnesses, fields, room }.
 * Returns [{ from, step (transform), layer (the one made), chance, roll, spawn, why }] in stable order. Only nodes that have not spawned yet (kids === 0; an event may spawn `witnesses`) act.
 * `room` caps how many nodes may still be made (the run's node limit).
 */
export function planStep (nodes, step, opts = {}) {
  const o = isObj(opts) ? opts : {}; const seed = num(o.seed, 1); const witnesses = Math.round(clamp(num(o.witnesses, RUN_LIMITS.witnessesDefault), ...RUN_LIMITS.witnesses)); const fields = Array.isArray(o.fields) ? o.fields : []
  let room = Math.min(RUN_LIMITS.perStep, Math.max(0, Math.round(num(o.room, RUN_LIMITS.maxNodes)))); const list = (Array.isArray(nodes) ? nodes : []).filter(n => n && okId(n.id) && LAYERS.includes(n.layer)).sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)); const out = []
  for (const n of list) {
    const tid = stepFor(n.layer); if (!tid) continue; const want = n.layer === 'event' ? Math.max(0, witnesses - (n.kids ?? 0)) : ((n.kids ?? 0) === 0 ? 1 : 0); if (want === 0) continue
    const ctx = contextFor(n, list, fields); const chance = chanceFor(n, ctx)
    for (let i = 0; i < want; i++) {
      const roll = r3(rng(seedFor(seed, step, n.id, String(i)))()); const spawn = roll < chance && room > 0; if (spawn) room--
      out.push({ from: n.id, step: tid, layer: TRANSFORMS[tid].to, chance, roll, spawn, seed: seedFor(seed, step, n.id, 'derive' + i), why: roll < chance ? (room >= 0 ? 'spawned' : 'no room') : 'not this step', acting: ctx.acting.map(a => a.kind) })
    }
  }
  return out
}
/** is there anything left that could still happen? (so a run can stop early) */
export function canContinue (nodes, witnesses = RUN_LIMITS.witnessesDefault) { return (Array.isArray(nodes) ? nodes : []).some(n => n && LAYERS.includes(n.layer) && stepFor(n.layer) && (n.layer === 'event' ? (n.kids ?? 0) < witnesses : (n.kids ?? 0) === 0)) }

// ── the documentary ──
const words = (t) => String(t ?? '').split(/\s+/).filter(w => w && w !== '…')
/** the strongest story in a set of nodes: the narrative, else gossip, else rumour, with the most certainty (ties by id) */
export function strongest (nodes) {
  const rank = { narrative: 3, gossip: 2, rumor: 1 }; let best = null
  for (const n of Array.isArray(nodes) ? nodes : []) { if (!n || !rank[n.layer]) continue; const c = certaintyOf(sanitizeEpistemics(n)); const key = [rank[n.layer], c, n.id]; if (!best || key[0] > best.key[0] || (key[0] === best.key[0] && (key[1] > best.key[1] || (key[1] === best.key[1] && key[2] < best.key[2])))) best = { node: n, key } }
  return best ? best.node : null
}
/** what the run did, as numbers and one plain sentence block for the Documentary node */
export function summaryOf (nodes, fields = []) {
  const list = (Array.isArray(nodes) ? nodes : []).filter(n => n && LAYERS.includes(n.layer)); const count = {}; for (const l of LAYERS) count[l] = 0; for (const n of list) count[n.layer]++
  const event = list.find(n => n.layer === 'event') ?? list[0] ?? null; const top = strongest(list); const kept = event && top ? (words(event.text).length ? r3(clamp(words(top.text).length / Math.max(1, words(event.text).length), 0, 2)) : null) : null
  const certTop = top ? r3(certaintyOf(sanitizeEpistemics(top))) : null; const pieces = []
  if (event) pieces.push('Started as: ' + clean(event.text, 70) + '.')
  pieces.push('Made ' + list.length + ' node' + (list.length === 1 ? '' : 's') + ': ' + LAYERS.filter(l => count[l]).map(l => count[l] + ' ' + l).join(', ') + '.')
  if (top) pieces.push('Strongest story (' + top.layer + '): ' + clean(top.text, 80) + ' (certainty ' + certTop + (kept !== null ? ', ' + Math.round(kept * 100) + '% of the first words' : '') + ').'); else pieces.push('No story formed.')
  const f = Array.isArray(fields) ? fields.length : 0; if (f) pieces.push(f + ' field' + (f === 1 ? '' : 's') + ' pushed on it.')
  pieces.push('Model output with chosen coefficients, not what is true.')
  let text = ''; for (const p of pieces) { if ((text + ' ' + p).trim().length > RUN_LIMITS.text) break; text = (text + ' ' + p).trim() }
  return { text: text || 'A run happened.', count, total: list.length, topId: top?.id ?? null, topLayer: top?.layer ?? null, certainty: certTop, kept }
}
export const describeRun = (raw) => { const r = sanitizeRun(raw); return 'run from ' + (r.from || 'nothing') + ': ' + r.steps + ' steps, ' + r.witnesses + ' witness' + (r.witnesses === 1 ? '' : 'es') + ', seed ' + r.seed }
export const describeField = (raw) => { const f = sanitizeField(raw); return f.label + ' (' + f.kind + '): radius ' + f.radius + ', strength ' + f.strength }
