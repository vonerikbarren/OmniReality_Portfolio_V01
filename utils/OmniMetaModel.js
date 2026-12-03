/**
 * OmniMetaModel (V302): the pure side of an OmniMetaNode. A MetaNode is a node whose content is OTHER nodes, text and other MetaNodes, laid out as layers on a timeline,
 * with keys that move nodes or the camera (an ease into each key) and can bring the Teleprompt out. It is RECURSIVE: a layer can be another MetaNode, which runs on its own clock
 * mapped to its parent (offset, rate, loop). Rules: depth cap 3 below the one you play, a MetaNode can never contain itself (cycle check), plans are capped, dangling ids are skipped.
 * PURE: no THREE, no DOM, no timers, no Math.random (ids come from a counter). The easing is the MultiVideo model's (the GSAP names).
 *   data.meta = { v, name, length, speed, loop, restore, layers:[{ id, type:'node'|'text'|'meta', name, ref, text, start, end, show:'always'|'during', offset, rate, loop }],
 *                 keys:[{ id, t, target:'camera'|<layer id>, pos, look, ease, say:{ title, text, edge, seconds }|null }] }
 */
import { easeAt, EASES, DEFAULT_EASE } from './OmniMultiVideoModel.js'
export const META_VERSION = 1
export const LAYER_TYPES = Object.freeze(['node', 'text', 'meta'])
export const SHOWS = Object.freeze(['always', 'during'])
export const EDGES = Object.freeze(['bottom', 'top', 'left'])
export const META_LIMITS = Object.freeze({ length: [1, 3600], lengthDefault: 30, speed: [0.25, 4], rate: [0.25, 4], offset: [-3600, 3600], layers: 32, keys: 64, depth: 3, plan: 64, name: 24, text: 200, coord: 100000, say: 200 })
export { EASES, DEFAULT_EASE }
const num = (v, d) => { const n = typeof v === 'number' ? v : (typeof v === 'string' && v.trim() !== '' ? Number(v) : NaN); return Number.isFinite(n) ? n : d }
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v))
const r3 = (v) => Math.round(v * 1000) / 1000
const text = (v, max) => String(v ?? '').replace(/[\u0000-\u001f\u007f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max)
const own = (o, k) => (o && typeof o === 'object' && Object.prototype.hasOwnProperty.call(o, k) ? o[k] : undefined)
const okId = (v) => typeof v === 'string' && /^[\w-]{1,64}$/.test(v) && v !== '__proto__' && v !== 'constructor' && v !== 'prototype'
let counter = 0
export const newId = (p = 'l') => p + (++counter).toString(36) + 'x'
const vec = (v) => (Array.isArray(v) && v.length >= 3 && v.slice(0, 3).every(x => Number.isFinite(Number(x))) ? [0, 1, 2].map(i => r3(clamp(Number(v[i]), -META_LIMITS.coord, META_LIMITS.coord))) : null)

export function sanitizeLayer (raw, length = META_LIMITS.lengthDefault) {
  const o = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {}; const type = LAYER_TYPES.includes(own(o, 'type')) ? o.type : 'node'
  const start = r3(clamp(num(own(o, 'start'), 0), 0, length)); let end = r3(clamp(num(own(o, 'end'), length), 0, length)); if (!(end > start)) end = r3(Math.min(length, start + 1)); if (!(end > start)) end = r3(length)
  return { id: okId(own(o, 'id')) ? o.id : newId('l'), type, name: text(own(o, 'name'), META_LIMITS.name), ref: type === 'text' ? '' : (okId(own(o, 'ref')) ? o.ref : ''), text: type === 'text' ? text(own(o, 'text'), META_LIMITS.text) : '', start, end,
    show: SHOWS.includes(own(o, 'show')) ? o.show : 'always', offset: r3(clamp(num(own(o, 'offset'), 0), ...META_LIMITS.offset)), rate: r3(clamp(num(own(o, 'rate'), 1), ...META_LIMITS.rate)), loop: own(o, 'loop') === true }
}
export function sanitizeKey (raw, length = META_LIMITS.lengthDefault) {
  const o = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {}; const target = own(o, 'target') === 'camera' ? 'camera' : (okId(own(o, 'target')) ? o.target : 'camera')
  const s = own(o, 'say'); const say = s && typeof s === 'object' && !Array.isArray(s) && text(own(s, 'text'), META_LIMITS.say) ? { title: text(own(s, 'title'), META_LIMITS.name), text: text(own(s, 'text'), META_LIMITS.say), edge: EDGES.includes(own(s, 'edge')) ? s.edge : 'bottom', seconds: r3(clamp(num(own(s, 'seconds'), 6), 1, 60)) } : null
  return { id: okId(own(o, 'id')) ? o.id : newId('k'), t: r3(clamp(num(own(o, 't'), 0), 0, length)), target, pos: vec(own(o, 'pos')) ?? [0, 0, 0], look: target === 'camera' ? vec(own(o, 'look')) : null, ease: EASES.includes(own(o, 'ease')) ? o.ease : DEFAULT_EASE, say }
}
export function sanitizeMeta (raw) {
  const o = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {}; const length = r3(clamp(num(own(o, 'length'), META_LIMITS.lengthDefault), ...META_LIMITS.length))
  const seen = new Set(); const layers = []; for (const l of Array.isArray(own(o, 'layers')) ? o.layers : []) { if (layers.length >= META_LIMITS.layers) break; const s = sanitizeLayer(l, length); if (seen.has(s.id)) continue; seen.add(s.id); layers.push(s) }
  const kseen = new Set(); const keys = []; for (const k of Array.isArray(own(o, 'keys')) ? o.keys : []) { if (keys.length >= META_LIMITS.keys) break; const s = sanitizeKey(k, length); if (kseen.has(s.id)) continue; if (s.target !== 'camera' && !seen.has(s.target)) continue; kseen.add(s.id); keys.push(s) }
  keys.sort((a, b) => a.t - b.t)
  return { v: META_VERSION, name: text(own(o, 'name'), META_LIMITS.name) || 'Meta', length, speed: r3(clamp(num(own(o, 'speed'), 1), ...META_LIMITS.speed)), loop: own(o, 'loop') === true, restore: own(o, 'restore') !== false, layers, keys }
}

// ── pure edits (return a NEW meta; check .ok on the checked ones) ──
export function addLayer (metaRaw, spec) { const m = sanitizeMeta(metaRaw); if (m.layers.length >= META_LIMITS.layers) return { ok: false, error: 'A Meta node keeps at most ' + META_LIMITS.layers + ' layers.' }; const l = sanitizeLayer(spec, m.length); if (m.layers.some(x => x.id === l.id)) l.id = newId('l'); if (l.type !== 'text' && !l.ref) return { ok: false, error: 'A ' + l.type + ' layer needs ref(node id).' }; if (l.type === 'text' && !l.text) return { ok: false, error: 'A text layer needs text(...).' }; return { ok: true, meta: { ...m, layers: [...m.layers, l] }, layer: l } }
export function setLayer (metaRaw, id, patch) { const m = sanitizeMeta(metaRaw); const i = m.layers.findIndex(l => l.id === id); if (i < 0) return { ok: false, error: 'No layer ' + id } ; const p = patch && typeof patch === 'object' ? patch : {}; const merged = sanitizeLayer({ ...m.layers[i], ...p, id }, m.length); const layers = m.layers.map((l, j) => (j === i ? merged : l)); return { ok: true, meta: sanitizeMeta({ ...m, layers }), layer: merged } }
export function removeLayer (metaRaw, id) { const m = sanitizeMeta(metaRaw); if (!m.layers.some(l => l.id === id)) return { ok: false, error: 'No layer ' + id }; return { ok: true, meta: sanitizeMeta({ ...m, layers: m.layers.filter(l => l.id !== id), keys: m.keys.filter(k => k.target !== id) }) } }
export function addKey (metaRaw, spec) { const m = sanitizeMeta(metaRaw); if (m.keys.length >= META_LIMITS.keys) return { ok: false, error: 'A Meta node keeps at most ' + META_LIMITS.keys + ' keys.' }; const k = sanitizeKey(spec, m.length); if (k.target !== 'camera') { const l = m.layers.find(x => x.id === k.target); if (!l) return { ok: false, error: 'No layer ' + k.target + ' to move. Use target(camera) or a layer id.' }; if (l.type === 'text') return { ok: false, error: 'A text layer cannot move.' } } if (m.keys.some(x => x.id === k.id)) k.id = newId('k'); return { ok: true, meta: sanitizeMeta({ ...m, keys: [...m.keys, k] }), key: k } }
export function removeKey (metaRaw, id) { const m = sanitizeMeta(metaRaw); if (!m.keys.some(k => k.id === id)) return { ok: false, error: 'No key ' + id }; return { ok: true, meta: { ...m, keys: m.keys.filter(k => k.id !== id) } } }

// ── nesting ──
/** the deepest chain of child metas under id (0 = no children). Cycles are cut, never followed forever. */
export function depthBelow (id, getMeta, seen = new Set()) {
  if (seen.has(id)) return 0; const m = getMeta(id); if (!m) return 0; const next = new Set(seen); next.add(id); let d = 0
  for (const l of m.layers ?? []) if (l.type === 'meta' && l.ref) d = Math.max(d, 1 + depthBelow(l.ref, getMeta, next)); return d
}
/** can childId be put inside parentId? null = yes, else the reason */
export function checkChild (parentId, childId, getMeta, allIds = []) {
  if (!okId(childId)) return 'That is not a node id.'; if (parentId === childId) return 'A Meta node cannot contain itself.'
  const reaches = (from, target, seen = new Set()) => { if (from === target) return true; if (seen.has(from)) return false; seen.add(from); const m = getMeta(from); return (m?.layers ?? []).some(l => l.type === 'meta' && l.ref && reaches(l.ref, target, seen)) }
  if (reaches(childId, parentId)) return 'That would make a loop: ' + childId + ' already contains ' + parentId + '.'
  const hyp = (id) => { const m = getMeta(id); if (id !== parentId || !m) return m; return { ...m, layers: [...m.layers, { type: 'meta', ref: childId }] } }
  for (const id of [...new Set([parentId, ...allIds])]) if (depthBelow(id, hyp) > META_LIMITS.depth) return 'Meta nodes nest at most ' + META_LIMITS.depth + ' deep.'
  return null
}

// ── the clock ──
export const newClock = () => ({ t: 0, playing: false, done: false, loops: 0 })
/** advance by delta seconds (the speed is applied here). At the end: loop, or stop and say done. */
export function stepClock (clock, deltaSeconds, metaRaw, speedOverride) {
  const m = sanitizeMeta(metaRaw); const c = { ...newClock(), ...(clock && typeof clock === 'object' ? clock : {}) }; if (!c.playing || c.done) return c
  const d = clamp(num(deltaSeconds, 0), 0, 1) * (Number.isFinite(Number(speedOverride)) && Number(speedOverride) > 0 ? clamp(Number(speedOverride), ...META_LIMITS.speed) : m.speed); let t = c.t + d
  if (t >= m.length) { if (m.loop) { const loops = c.loops + Math.floor(t / m.length); return { ...c, t: r3(t % m.length), loops } } return { ...c, t: m.length, playing: false, done: true } }
  return { ...c, t }
}
/** the time inside a child meta at parent time t for a meta layer */
export function childTime (layer, parentT, childLength) {
  const l = layer ?? {}; const len = Math.max(0.001, num(childLength, 1)); let local = (num(parentT, 0) - num(l.start, 0)) * clamp(num(l.rate, 1), ...META_LIMITS.rate) + num(l.offset, 0)
  if (l.loop === true) { local = ((local % len) + len) % len } else local = clamp(local, 0, len); return { local, ended: l.loop !== true && local >= len }
}
export const layerActive = (layer, t) => !!layer && num(t, 0) >= layer.start && num(t, 0) < layer.end

/**
 * the plan at a time: every active layer, with child metas descended into at their own local time.
 * items: [{ metaId, layerId, type, ref, text, name, show, depth, localT, path, missing }]. metas: [{ id, localT, depth }] (the root and every active child).
 */
export function planAt (rootId, t, getMeta, opts = {}) {
  const maxDepth = Math.min(META_LIMITS.depth, num(opts.maxDepth, META_LIMITS.depth)); const cap = Math.min(META_LIMITS.plan, num(opts.maxItems, META_LIMITS.plan)); const items = [], metas = []; let truncated = false
  const walk = (id, localT, depth, path, seen) => {
    const m = getMeta(id); if (!m) return; metas.push({ id, localT, depth })
    for (const l of m.layers) {
      if (!layerActive(l, localT)) continue; if (items.length >= cap) { truncated = true; return }
      if (l.type === 'meta') {
        const child = l.ref ? getMeta(l.ref) : null
        items.push({ metaId: id, layerId: l.id, type: 'meta', ref: l.ref, text: '', name: l.name, show: l.show, depth, localT, path: [...path, l.id], missing: !child, cycle: seen.has(l.ref), tooDeep: depth >= maxDepth })
        if (child && !seen.has(l.ref) && depth < maxDepth) { const ct = childTime(l, localT, child.length); const nx = new Set(seen); nx.add(l.ref); walk(l.ref, ct.local, depth + 1, [...path, l.id], nx) }
      } else items.push({ metaId: id, layerId: l.id, type: l.type, ref: l.ref, text: l.text, name: l.name, show: l.show, depth, localT, path: [...path, l.id], missing: false })
    }
  }
  if (getMeta(rootId)) walk(rootId, num(t, 0), 0, [], new Set([rootId])); return { items, metas, truncated }
}

// ── keys ──
const lerp = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k].map(r3)
/** the pose one target's keys ask for at local time t: { pos, look } or null (no key has started yet) */
export function trackAt (keys, target, t) {
  const ks = (keys ?? []).filter(k => k.target === target).sort((a, b) => a.t - b.t); if (!ks.length || num(t, 0) < ks[0].t) return null; let i = 0; while (i + 1 < ks.length && ks[i + 1].t <= t) i++
  const a = ks[i], b = ks[i + 1]; if (!b) return { pos: [...a.pos], look: a.look ? [...a.look] : null }
  const k = easeAt(b.ease, (t - a.t) / Math.max(1e-6, b.t - a.t)); const look = a.look && b.look ? lerp(a.look, b.look, k) : (b.look ?? a.look ?? null)
  return { pos: lerp(a.pos, b.pos, k), look: look ? [...look] : null }
}
/** all poses at a root time: { nodes: { nodeId: pos }, camera: { pos, look }|null }. Inner metas first, so an outer meta wins a clash. */
export function posesAt (rootId, t, getMeta, opts = {}) {
  const plan = planAt(rootId, t, getMeta, opts); const nodes = Object.create(null); let camera = null
  for (const pm of [...plan.metas].sort((a, b) => b.depth - a.depth)) {
    const m = getMeta(pm.id); if (!m) continue
    const cam = trackAt(m.keys, 'camera', pm.localT); if (cam) camera = cam
    for (const l of m.layers) { if (l.type === 'text' || !l.ref) continue; const p = trackAt(m.keys, l.id, pm.localT); if (p) nodes[l.ref] = p.pos }
  }
  return { nodes, camera, plan }
}
/** the `say` keys that fire when a root's time moves from t0 to t1 (a wrap counts). [{ metaId, keyId, say }] */
export function sayDue (rootId, t0, t1, getMeta) {
  const out = []; const a = planAt(rootId, t0, getMeta), b = planAt(rootId, t1, getMeta); const before = new Map(a.metas.map(x => [x.id, x.localT]))
  for (const pm of b.metas) { const m = getMeta(pm.id); if (!m) continue; const lt0 = before.has(pm.id) ? before.get(pm.id) : pm.localT; const lt1 = pm.localT; const wrapped = lt1 < lt0
    for (const k of m.keys) { if (!k.say) continue; if (wrapped ? (k.t > lt0 || k.t <= lt1) : (k.t > lt0 && k.t <= lt1)) out.push({ metaId: pm.id, keyId: k.id, say: k.say }) } }
  return out
}
export const textAt = (rootId, t, getMeta) => planAt(rootId, t, getMeta).items.filter(i => i.type === 'text' && i.text).map(i => i.text)
export function describeMeta (raw) { const m = sanitizeMeta(raw); const n = (k) => m.layers.filter(l => l.type === k).length; return m.name + ': ' + m.length + ' s' + (m.loop ? ' (loops)' : '') + ', ' + m.layers.length + ' layer' + (m.layers.length === 1 ? '' : 's') + ' (' + n('node') + ' node, ' + n('text') + ' text, ' + n('meta') + ' meta), ' + m.keys.length + ' key' + (m.keys.length === 1 ? '' : 's') }
