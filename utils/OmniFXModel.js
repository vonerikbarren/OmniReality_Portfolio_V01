/**
 * OmniFXModel: the effect library (V294). PURE: no THREE, no DOM, no storage.
 *
 * A registry of effects that anything can ask for by id: a key in OmniExpression Mode, a RhythmNode binding, an OmniLoop step,
 * a timeline key, an Omni command. An effect is DATA (id, category, parameters with limits, cost, calm policy); the runtime
 * (systems/OmniFX.js) maps an entry to the system that draws it. Existing effects are wrapped, not rewritten: the nine
 * RhythmNode animations and Warp out / in are LIVE; the rest are PLANNED entries (they are listed, and refuse to run honestly).
 *
 * Rules: deterministic (same call + same seed = same plan), capped (targets per call, cost budget), calm-aware (reduced
 * motion), hostile-input safe (sanitizeCall never throws).
 */
import { ANIMS, ANIM_INFO, EASES, LIMITS as RL } from './OmniRhythmModel.js'
import { LIMITS as WL, DEFAULTS as WD } from './OmniWarpModel.js'

export const FX_VERSION = 1
export const CATEGORIES = Object.freeze(['nodeMotion', 'nodeAppearance', 'reality', 'camera'])
export const TARGET_TYPES = Object.freeze(['node', 'nodes', 'kind', 'selected', 'inView', 'scene', 'camera'])
export const CALM = Object.freeze(['soft', 'instant', 'skip'])
export const LIMITS = Object.freeze({ targets: 64, ids: 64, budget: 120, maxActive: 24, seed: 2147483647, label: 40 })

const BAD = new Set(['__proto__', 'constructor', 'prototype'])
const num = (v, d) => { const n = Number(v); return Number.isFinite(n) ? n : d }
const clamp = (v, lo, hi, d) => Math.min(hi, Math.max(lo, num(v, d)))
const r3 = (n) => Math.round(n * 1000) / 1000
const okId = (v) => typeof v === 'string' && /^[\w-]{1,64}$/.test(v) && !BAD.has(v)
const okKind = (v) => typeof v === 'string' && /^[A-Za-z][\w-]{0,40}$/.test(v) && !BAD.has(v)

const MOTION_PARAMS = Object.freeze({ amount: [RL.amount[0], RL.amount[1], 1], attack: [RL.attack[0], RL.attack[1], 0.02], decay: [RL.decay[0], RL.decay[1], 0.25] })
const WARP_PARAMS = Object.freeze({ tiles: [WL.tiles[0], WL.tiles[1], WD.tiles], size: [WL.size[0], WL.size[1], WD.size], spread: [WL.spread[0], WL.spread[1], WD.spread], spin: [WL.spin[0], WL.spin[1], WD.spin], swirl: [WL.swirl[0], WL.swirl[1], WD.swirl], stagger: [WL.stagger[0], WL.stagger[1], WD.stagger], dur: [WL.dur[0], WL.dur[1], WD.dur], particles: [WL.particles[0], WL.particles[1], WD.particles] })
const FLASHY = new Set(['flash', 'shake'])   // no flashing or trembling for reduced motion

function entry (id, name, category, summary, o) {
  return Object.freeze({ id, name, category, summary, targets: Object.freeze(o.targets), params: Object.freeze(o.params ?? {}), cost: o.cost ?? 1, calm: o.calm ?? 'soft', status: o.status ?? 'live', run: Object.freeze(o.run ?? { system: '', op: '' }), source: o.source ?? '' })
}
const NODE_T = ['node', 'nodes', 'kind', 'selected', 'inView', 'scene']
const REGISTRY = Object.freeze([
  ...ANIMS.map(a => entry(a, ANIM_INFO[a].label, 'nodeMotion', ANIM_INFO[a].summary, { targets: NODE_T, params: MOTION_PARAMS, cost: 1, calm: FLASHY.has(a) ? 'skip' : 'soft', run: { system: 'rhythm', op: a }, source: 'OmniRhythm' })),
  entry('warpOut', 'Warp out', 'nodeAppearance', 'An object breaks into tiles and glowing particles and leaves.', { targets: NODE_T, params: WARP_PARAMS, cost: 8, calm: 'instant', run: { system: 'warp', op: 'out' }, source: 'OmniWarp' }),
  entry('warpIn', 'Warp in', 'nodeAppearance', 'An object arrives the same way, backwards.', { targets: NODE_T, params: WARP_PARAMS, cost: 8, calm: 'instant', run: { system: 'warp', op: 'in' }, source: 'OmniWarp' }),
  entry('dissolve', 'Dissolve', 'nodeAppearance', 'Fade an object out or in.', { targets: NODE_T, params: { dur: [0.1, 8, 1] }, cost: 2, calm: 'instant', status: 'planned' }),
  entry('colourShift', 'Colour shift', 'nodeAppearance', 'Blend an object toward another colour and back.', { targets: NODE_T, params: { amount: [0, 1, 1], dur: [0.1, 8, 1] }, cost: 1, status: 'planned' }),
  entry('morph', 'Morph', 'nodeAppearance', 'A Morph node glides between its two shapes (progress 0 to 1).', { targets: NODE_T, params: { progress: [0, 1, 1], dur: [0.05, 30, 1.2] }, cost: 4, calm: 'instant', run: { system: 'morph', op: 'go' }, source: 'OmniMorph' }),
  entry('sky', 'Sky', 'reality', 'Change the sky colour or time of day.', { targets: ['scene'], params: { dur: [0.1, 30, 2] }, cost: 3, calm: 'soft', status: 'planned' }),
  entry('fog', 'Fog', 'reality', 'Change the fog density and colour.', { targets: ['scene'], params: { amount: [0, 1, 0.5], dur: [0.1, 30, 2] }, cost: 2, calm: 'soft', status: 'planned' }),
  entry('lightPulse', 'Light pulse', 'reality', 'Swell the scene light and let it settle.', { targets: ['scene'], params: { amount: [0, 2, 1], dur: [0.05, 5, 0.4] }, cost: 2, calm: 'skip', status: 'planned' }),
  entry('particleBurst', 'Particle burst', 'reality', 'A burst of particles from a point.', { targets: ['scene', 'node'], params: { count: [1, 400, 80], dur: [0.1, 8, 1.2] }, cost: 6, calm: 'skip', status: 'planned' }),
  entry('cameraNudge', 'Camera nudge', 'camera', 'A small push of the camera that settles.', { targets: ['camera'], params: { amount: [0, 2, 1], dur: [0.05, 3, 0.3] }, cost: 1, calm: 'skip', status: 'planned', source: 'OmniLogicalExpression' }),
  entry('fovPulse', 'Field-of-view pulse', 'camera', 'The view widens and settles.', { targets: ['camera'], params: { amount: [0, 2, 1], dur: [0.05, 3, 0.4] }, cost: 1, calm: 'skip', status: 'planned', source: 'OmniLogicalExpression' }),
  entry('teleportStep', 'Teleport step', 'camera', 'A fast hop of the camera (a LogicalExpression step).', { targets: ['camera'], params: { amount: [0, 2, 1], dur: [0.05, 3, 0.2] }, cost: 2, calm: 'skip', status: 'planned', source: 'OmniLogicalExpression' })
])
const BY_ID = new Map(REGISTRY.map(e => [e.id, e]))

export const listFx = (filter = {}) => REGISTRY.filter(e => (!filter?.category || e.category === filter.category) && (!filter?.status || e.status === filter.status) && (!filter?.target || e.targets.includes(filter.target)))
export const getFx = (id) => BY_ID.get(String(id ?? '')) ?? null
export const isLive = (id) => getFx(id)?.status === 'live'

function sanitizeTarget (raw, e) {
  const o = raw && typeof raw === 'object' ? raw : {}
  let type = TARGET_TYPES.includes(o.type) ? o.type : (e.targets[0] ?? 'node')
  if (!e.targets.includes(type)) type = e.targets[0]
  const t = { type, limit: Math.round(clamp(o.limit, 1, LIMITS.targets, LIMITS.targets)) }
  if (type === 'node') t.id = okId(o.id) ? o.id : ''
  if (type === 'nodes') t.ids = (Array.isArray(o.ids) ? o.ids : []).filter(okId).slice(0, LIMITS.ids)
  if (type === 'kind') t.kind = okKind(o.kind) ? o.kind : ''
  return t
}

/** One request to run an effect: { fx, params, target, seed, ease, calm, label }. Unknown effect = null. Never throws. */
export function sanitizeCall (raw) {
  const o = raw && typeof raw === 'object' ? raw : {}
  const e = getFx(o.fx ?? o.id); if (!e) return null
  const src = o.params && typeof o.params === 'object' ? o.params : {}
  const params = {}
  for (const [k, [lo, hi, d]] of Object.entries(e.params)) params[k] = r3(clamp(Object.prototype.hasOwnProperty.call(src, k) ? src[k] : d, lo, hi, d))
  return { fx: e.id, params, target: sanitizeTarget(o.target, e), seed: Math.round(clamp(o.seed, 0, LIMITS.seed, 0)), ease: EASES.includes(o.ease) ? o.ease : 'out', calm: o.calm === true, label: String(o.label ?? '').replace(/[\u0000-\u001f\u007f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, LIMITS.label) }
}

/** Seconds one run lasts. */
export function durationOf (callRaw) {
  const c = sanitizeCall(callRaw); if (!c) return 0
  const p = c.params; const e = getFx(c.fx)
  if (e.category === 'nodeMotion') return r3(Math.max(0.05, p.attack + p.decay))
  return r3(num(p.dur, 1))
}
/** Cost points of one run on ONE target (warp grows with its tile count). */
export function costOf (callRaw) {
  const c = sanitizeCall(callRaw); if (!c) return 0
  const e = getFx(c.fx)
  if (c.fx === 'warpOut' || c.fx === 'warpIn') return r3(2 + c.params.tiles / 40)
  return e.cost
}
/** Deterministic per-target seed. */
export const seedFor = (seed, index) => (((Math.round(num(seed, 0)) * 2654435761) + (Math.round(num(index, 0)) * 40503) + 12345) >>> 0) % 1000003

/** The calm (reduced motion) version of a call: null = skip it, else the same call marked calm and softened. */
export function calmCall (callRaw) {
  const c = sanitizeCall(callRaw); if (!c) return null
  const e = getFx(c.fx)
  if (e.calm === 'skip') return null
  const out = { ...c, calm: true, params: { ...c.params } }
  if (e.calm === 'soft' && 'amount' in out.params) out.params.amount = r3(out.params.amount * 0.4)
  return out
}

/** Which node ids a call reaches. world = { nodes: [{ id, kind, inView }], selected: [ids] }. Sorted by id, capped: the same world gives the same list. */
export function targetsFor (callRaw, world) {
  const c = sanitizeCall(callRaw); if (!c) return []
  const nodes = Array.isArray(world?.nodes) ? world.nodes.filter(n => n && okId(n.id)) : []
  const t = c.target; let ids = []
  if (t.type === 'node') ids = t.id ? nodes.filter(n => n.id === t.id).map(n => n.id) : []
  else if (t.type === 'nodes') { const set = new Set(t.ids); ids = nodes.filter(n => set.has(n.id)).map(n => n.id) }
  else if (t.type === 'kind') ids = nodes.filter(n => n.kind === t.kind).map(n => n.id)
  else if (t.type === 'selected') { const set = new Set((Array.isArray(world?.selected) ? world.selected : []).filter(okId)); ids = nodes.filter(n => set.has(n.id)).map(n => n.id) }
  else if (t.type === 'inView') ids = nodes.filter(n => n.inView === true).map(n => n.id)
  else if (t.type === 'scene') ids = nodes.map(n => n.id)
  return [...new Set(ids)].sort().slice(0, t.limit)
}

/**
 * Turn calls into jobs under a cost budget. opts = { world, budget, maxActive, activeCount, calm }.
 * A job = { fx, target (node id or ''), params, seed, ease, duration, cost, calm }. Anything over budget is dropped with a reason, never run half.
 */
export function planBatch (calls, opts = {}) {
  const budget = clamp(opts.budget, 1, 100000, LIMITS.budget), maxActive = Math.round(clamp(opts.maxActive, 1, 1000, LIMITS.maxActive))
  let active = Math.round(clamp(opts.activeCount, 0, 100000, 0)); let spent = 0
  const jobs = []; const dropped = []
  const list = Array.isArray(calls) ? calls.slice(0, 64) : []
  list.forEach((raw, ci) => {
    let c = sanitizeCall(raw); if (!c) { dropped.push({ call: ci, reason: 'unknown effect' }); return }
    const e = getFx(c.fx)
    if (e.status !== 'live') { dropped.push({ call: ci, fx: c.fx, reason: 'not built yet' }); return }
    if (opts.calm === true && !c.calm) { c = calmCall(c); if (!c) { dropped.push({ call: ci, fx: e.id, reason: 'skipped for reduced motion' }); return } }
    const global = e.category === 'camera' || (e.category === 'reality' && c.target.type === 'scene')   // act on the whole view, not on nodes
    const ids = global ? [''] : targetsFor(c, opts.world)
    if (!ids.length) { dropped.push({ call: ci, fx: c.fx, reason: 'no target' }); return }
    const cost = costOf(c)
    ids.forEach((id, i) => {
      if (active >= maxActive) { dropped.push({ call: ci, fx: c.fx, target: id, reason: 'too many running' }); return }
      if (spent + cost > budget) { dropped.push({ call: ci, fx: c.fx, target: id, reason: 'over the cost budget' }); return }
      spent += cost; active++
      jobs.push({ fx: c.fx, target: id, params: { ...c.params }, seed: seedFor(c.seed, i), ease: c.ease, duration: durationOf(c), cost, calm: c.calm })
    })
  })
  return { jobs, dropped, cost: r3(spent) }
}

export const describeCall = (callRaw) => { const c = sanitizeCall(callRaw); if (!c) return 'unknown effect'; const e = getFx(c.fx); const t = c.target; const where = t.type === 'node' ? (t.id || 'a node') : t.type === 'nodes' ? t.ids.length + ' nodes' : t.type === 'kind' ? 'every ' + (t.kind || 'kind') : t.type === 'inView' ? 'nodes in view' : t.type === 'selected' ? 'the selection' : t.type; return e.name + ' on ' + where }
