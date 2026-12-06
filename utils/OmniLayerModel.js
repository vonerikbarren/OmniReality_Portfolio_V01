/**
 * utils/OmniLayerModel.js (V312) - pure rules of STACKS (layers of nodes): a stack is an ordered list of nodes, bottom to top, laid out one after another along a direction with a gap.
 * The first member is the BASE: it stays where it is and the rest are placed relative to it. Each node keeps its own size; the layout works on measured boxes (min / max corners),
 * so a small kiosk, a wide Data pad and a plain sphere stack correctly. Order, gap, direction and alignment are the whole stack; it is saved in each member's data.layer.
 * No THREE, no scene, no storage, no clock, no random. Everything is hostile-input safe and idempotent (sanitizeStack).
 *   a member's data.layer = { stack: 'stk_ab12', i: 0, hidden: false, meta?: { name, dir, gap, align } }   (meta is kept on member 0)
 */
export const LAYER_VERSION = 1
export const DIRS = ['up', 'down', 'forward', 'back', 'right', 'left']
export const ALIGNS = ['center', 'base']
export const LIMITS = { members: 24, gapMin: 0, gapMax: 50, name: 24 }
export const DEFAULTS = { dir: 'up', gap: 0.2, align: 'center' }
/** kinds that cannot be stacked: world-sized or self-placing (they would swallow or scatter the stack) */
export const NOT_STACKABLE = Object.freeze(['mapNode', 'timeTunnelNode', 'skyNode', 'containerNode', 'omniPath', 'terminalShell', 'epistemicsField'])
export const stackable = (kind) => !NOT_STACKABLE.includes(kind)
export const whyNot = (kind) => (stackable(kind) ? '' : (kind === 'containerNode' ? 'a Container is a whole space; put things inside it instead' : kind === 'mapNode' ? 'a Map is a whole landscape' : kind === 'skyNode' ? 'a Sky wraps the world' : kind === 'timeTunnelNode' ? 'a Time tunnel is a long tube' : 'this kind places itself and cannot be stacked'))

const BAD = new Set(['__proto__', 'constructor', 'prototype'])
const own = (o, k) => (o && typeof o === 'object' && !BAD.has(k) && Object.prototype.hasOwnProperty.call(o, k) ? o[k] : undefined)
const okId = (v) => typeof v === 'string' && /^[\w-]{1,64}$/.test(v) && !BAD.has(v)
const num = (v, d) => { const n = Number(v); return Number.isFinite(n) ? n : d }
const clip = (t, n) => String(t ?? '').replace(/[<>&"'`\u0000-\u001f\u007f]/g, '').replace(/\s+/g, ' ').trim().slice(0, n)
const r3 = (v) => Math.round(v * 1000) / 1000 + 0

/** a clean stack: { v, id, name, dir, gap, align, members: [ids bottom..top] } */
export function sanitizeStack (raw) {
  const r = raw && typeof raw === 'object' ? raw : {}
  const id = own(r, 'id'); const dir = own(r, 'dir'); const align = own(r, 'align'); const members = own(r, 'members')
  const seen = new Set(); const list = []
  for (const m of Array.isArray(members) ? members : []) { if (okId(m) && !seen.has(m) && list.length < LIMITS.members) { seen.add(m); list.push(m) } }
  return { v: LAYER_VERSION, id: okId(id) ? id : '', name: clip(own(r, 'name'), LIMITS.name), dir: DIRS.includes(dir) ? dir : DEFAULTS.dir, gap: r3(Math.min(LIMITS.gapMax, Math.max(LIMITS.gapMin, num(own(r, 'gap'), DEFAULTS.gap)))), align: ALIGNS.includes(align) ? align : DEFAULTS.align, members: list }
}
const withMembers = (s, members) => sanitizeStack({ ...s, members })
/** put a node on top (or at index `at`); a node already in the stack is moved */
export function addMember (stack, id, at) {
  const s = sanitizeStack(stack); if (!okId(id)) return { ok: false, error: 'That is not a node id.' }
  const list = s.members.filter(m => m !== id)
  if (!s.members.includes(id) && list.length >= LIMITS.members) return { ok: false, error: 'A stack holds at most ' + LIMITS.members + ' nodes.' }
  const i = at === undefined || at === null ? list.length : Math.min(list.length, Math.max(0, Math.floor(num(at, list.length))))
  list.splice(i, 0, id); return { ok: true, stack: withMembers(s, list) }
}
export function removeMember (stack, id) { const s = sanitizeStack(stack); if (!s.members.includes(id)) return { ok: false, error: 'That node is not in this stack.' }; return { ok: true, stack: withMembers(s, s.members.filter(m => m !== id)) } }
/** move a member up or down the stack by `by` places (positive = toward the top) */
export function moveMember (stack, id, by) {
  const s = sanitizeStack(stack); const i = s.members.indexOf(id); if (i < 0) return { ok: false, error: 'That node is not in this stack.' }
  const j = Math.min(s.members.length - 1, Math.max(0, i + Math.round(num(by, 0)))); const list = s.members.slice(); list.splice(i, 1); list.splice(j, 0, id); return { ok: true, stack: withMembers(s, list), from: i, to: j }
}
export const flipStack = (stack) => { const s = sanitizeStack(stack); return withMembers(s, s.members.slice().reverse()) }
/** patch name / dir / gap / align */
export function setStack (stack, patch) {
  const s = sanitizeStack(stack); const p = patch && typeof patch === 'object' ? patch : {}
  if (own(p, 'dir') !== undefined && !DIRS.includes(p.dir)) return { ok: false, error: 'dir is one of: ' + DIRS.join(', ') }
  if (own(p, 'align') !== undefined && !ALIGNS.includes(p.align)) return { ok: false, error: 'align is one of: ' + ALIGNS.join(', ') }
  if (own(p, 'gap') !== undefined && !Number.isFinite(Number(p.gap))) return { ok: false, error: 'gap is a number of world units (0 to ' + LIMITS.gapMax + ')' }
  const next = { ...s }; for (const k of ['name', 'dir', 'gap', 'align']) { const v = own(p, k); if (v !== undefined) next[k] = v }
  return { ok: true, stack: sanitizeStack(next) }
}

const AXIS = { up: [1, 1], down: [1, -1], forward: [2, -1], back: [2, 1], right: [0, 1], left: [0, -1] }   // [axis index, sign]; forward = toward -Z like the camera
/**
 * how far each member must move to form the stack. boxes[i] = { min:[x,y,z], max:[x,y,z] } (measured in the world) in member order.
 * The base (index 0) never moves. Returns [[dx,dy,dz], ...] - the same length as boxes; a bad box gives a zero move.
 */
export function layoutDeltas (boxes, opts = {}) {
  const s = sanitizeStack({ dir: opts.dir, gap: opts.gap, align: opts.align, members: [] }); const [ax, sign] = AXIS[s.dir]
  const ok = (b) => b && Array.isArray(b.min) && Array.isArray(b.max) && b.min.length === 3 && b.max.length === 3 && b.min.every(Number.isFinite) && b.max.every(Number.isFinite)
  const list = Array.isArray(boxes) ? boxes.slice(0, LIMITS.members) : []; const out = []
  if (!list.length) return out
  const base = ok(list[0]) ? list[0] : null; out.push([0, 0, 0]); if (!base) { for (let i = 1; i < list.length; i++) out.push([0, 0, 0]); return out }
  const centre = (b, k) => (b.min[k] + b.max[k]) / 2
  // the edge the next member must touch: the far face of the previous member along the direction, plus the gap
  let edge = sign > 0 ? base.max[ax] : base.min[ax]
  for (let i = 1; i < list.length; i++) {
    const b = list[i]; if (!ok(b)) { out.push([0, 0, 0]); continue }
    const d = [0, 0, 0]; const size = b.max[ax] - b.min[ax]
    const want = sign > 0 ? edge + s.gap : edge - s.gap - size   // where the member's min face must be
    d[ax] = r3(want - b.min[ax])
    if (s.align === 'center') for (let k = 0; k < 3; k++) if (k !== ax) d[k] = r3(centre(base, k) - centre(b, k))
    out.push(d)
    edge = sign > 0 ? want + size : want
  }
  return out
}
export const describeStack = (stack) => { const s = sanitizeStack(stack); return (s.name || s.id || 'Stack') + ': ' + s.members.length + ' node' + (s.members.length === 1 ? '' : 's') + ', ' + s.dir + ', gap ' + s.gap }
/** the data.layer record of one member */
export const memberRecord = (stack, id, hidden = false) => { const s = sanitizeStack(stack); const i = s.members.indexOf(id); return i < 0 ? null : { stack: s.id, i, hidden: hidden === true, ...(i === 0 ? { meta: { name: s.name, dir: s.dir, gap: s.gap, align: s.align } } : {}) } }
/** read a member's data.layer safely */
export function readLayer (raw) { const r = raw && typeof raw === 'object' ? raw : {}; const st = own(r, 'stack'); return okId(st) ? { stack: st, i: Math.max(0, Math.floor(num(own(r, 'i'), 0))), hidden: own(r, 'hidden') === true, meta: own(r, 'meta') && typeof own(r, 'meta') === 'object' ? sanitizeStack(own(r, 'meta')) : null } : null }
