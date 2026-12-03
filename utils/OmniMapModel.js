/**
 * utils/OmniMapModel.js (V305) - the pure model of an OmniMapNode: a whole landscape for a reality.
 *
 *   data.map = { v, name, style, seed, size, complexity, limit, parent, parentArea, edited, areas[], routes[] }
 *   - size is how large the reality is (room, block, district, city, region) and sets the grid (cells). limit is what happens at its edge (wall, void, wrap).
 *   - areas are places on the grid (hub, plaza, terminal, tower, garden, vault, gate). Each stands on a level (0..3), so a map can have terraces. An area may link to a node or to another map.
 *   - routes join two areas with a path that turns at right angles (via points), like the glowing network paths of a cyber home page. Climbing a level costs more.
 *   - parent / parentArea put this map inside another map (its parent reality). The tree of all maps shows hierarchy and complexity.
 *   - generateLayout makes a whole landscape from a seed, deterministic. Nothing here touches the scene; nothing random, no clock, no page, no three.
 *   Coordinates: cells. World units = cells * TILE, from the middle of the map. All input is hostile-safe and every sanitize is idempotent.
 */
export const MAP_VERSION = 1
export const TILE = 4
export const LEVEL_H = 3
export const SIZES = Object.freeze({ room: 12, block: 24, district: 40, city: 64, region: 96 })
export const SIZE_NAMES = Object.freeze(Object.keys(SIZES))
export const STYLES = Object.freeze({ netHome: { label: 'Net home', floor: '#0b1224', line: '#1b3a66', route: '#33e0ff', glow: '#7ffcff' } })
export const STYLE_NAMES = Object.freeze(Object.keys(STYLES))
export const LIMITS = Object.freeze({ wall: 'A wall stops you at the edge', void: 'The edge drops into void', wrap: 'The far edge joins the near edge' })
export const LIMIT_NAMES = Object.freeze(Object.keys(LIMITS))
export const AREA_KINDS = Object.freeze({
  hub: { label: 'Hub', color: '#ffd84a', glyph: '◉', summary: 'The centre where paths meet.' },
  plaza: { label: 'Plaza', color: '#33e0ff', glyph: '▣', summary: 'An open square to gather in.' },
  terminal: { label: 'Terminal', color: '#c79bff', glyph: '▤', summary: 'A place to do something: a screen, a console, a counter.' },
  tower: { label: 'Tower', color: '#ff6b8a', glyph: '▲', summary: 'A tall landmark you can see from far.' },
  garden: { label: 'Garden', color: '#6bf08a', glyph: '\u2740', summary: 'A quiet place with growing things.' },
  vault: { label: 'Vault', color: '#ffb36b', glyph: '▦', summary: 'A closed place for what is kept.' },
  gate: { label: 'Gate', color: '#ffffff', glyph: '◎', summary: 'A way out to another map or place.' }
})
export const KIND_NAMES = Object.freeze(Object.keys(AREA_KINDS))
export const LINK_TYPES = Object.freeze(['node', 'map'])
export const MAP_LIMITS = Object.freeze({ areas: 48, routes: 120, via: 8, name: 40, areaSize: [1, 8], levels: [0, 3], complexity: [1, 5], depth: 6, seed: 2147483647, tree: 200 })

const BAD = new Set(['__proto__', 'constructor', 'prototype'])
const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v)
const own = (o, k) => (isObj(o) && !BAD.has(k) && Object.prototype.hasOwnProperty.call(o, k) ? o[k] : undefined)
const num = (v, d) => { const n = typeof v === 'number' ? v : (typeof v === 'string' && v.trim() !== '' ? Number(v) : NaN); return Number.isFinite(n) ? n : d }
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v))
const r1 = (v) => Math.round(v * 2) / 2
const clip = (t, n) => String(t ?? '').replace(/[\u0000-\u001f\u007f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n)
const okId = (v) => typeof v === 'string' && /^[\w-]{1,24}$/.test(v) && !BAD.has(v)
const okNodeId = (v) => typeof v === 'string' && /^[\w-]{1,64}$/.test(v) && !BAD.has(v)
const inEnum = (v, list, d) => (typeof v === 'string' && list.includes(v) ? v : d)
export const dimOf = (size) => SIZES[inEnum(size, SIZE_NAMES, 'block')]
/** half the width of the map in world units */
export const extentOf = (m) => (dimOf(m?.size) * TILE) / 2

// ── seeded dice (a tiny mulberry32) ──
export function rng (seed) { let a = (Math.floor(num(seed, 1)) >>> 0) || 1; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296 } }

// ── sanitize ──
export function sanitizeLink (raw) {
  const o = isObj(raw) ? raw : {}; const type = inEnum(own(o, 'type'), LINK_TYPES, ''); const ref = own(o, 'ref')
  return type && okNodeId(ref) ? { type, ref } : { type: '', ref: '' }
}
export function sanitizeArea (raw, dim = SIZES.block, index = 0) {
  const o = isObj(raw) ? raw : {}; const kind = inEnum(own(o, 'kind'), KIND_NAMES, 'plaza'); const [wl, wh] = MAP_LIMITS.areaSize
  const w = Math.round(clamp(num(own(o, 'w'), 3), wl, wh)), d = Math.round(clamp(num(own(o, 'd'), 3), wl, wh))
  const x = Math.round(clamp(num(own(o, 'x'), 0), 0, Math.max(0, dim - w))), z = Math.round(clamp(num(own(o, 'z'), 0), 0, Math.max(0, dim - d)))
  const id = okId(own(o, 'id')) ? o.id : 'a' + (index + 1)
  return { id, kind, name: clip(own(o, 'name') || AREA_KINDS[kind].label, MAP_LIMITS.name) || AREA_KINDS[kind].label, x, z, w, d, level: Math.round(clamp(num(own(o, 'level'), 0), ...MAP_LIMITS.levels)), link: sanitizeLink(own(o, 'link')) }
}
export function sanitizeRoute (raw, dim = SIZES.block) {
  const o = isObj(raw) ? raw : {}; const via = []
  if (Array.isArray(own(o, 'via'))) for (const p of o.via) { if (via.length >= MAP_LIMITS.via) break; if (Array.isArray(p) && p.length >= 2) { const x = num(p[0], NaN), z = num(p[1], NaN); if (Number.isFinite(x) && Number.isFinite(z)) via.push([r1(clamp(x, 0, dim)), r1(clamp(z, 0, dim))]) } }
  return { id: okId(own(o, 'id')) ? o.id : '', a: okId(own(o, 'a')) ? o.a : '', b: okId(own(o, 'b')) ? o.b : '', via }
}
export function sanitizeMap (raw) {
  const o = isObj(raw) ? raw : {}; const size = inEnum(own(o, 'size'), SIZE_NAMES, 'block'); const dim = SIZES[size]
  const areas = []; const seen = new Set()
  if (Array.isArray(own(o, 'areas'))) for (const a of o.areas) { if (areas.length >= MAP_LIMITS.areas) break; const s = sanitizeArea(a, dim, areas.length); if (seen.has(s.id)) continue; seen.add(s.id); areas.push(s) }
  const routes = []; const pairs = new Set(); const rids = new Set()
  if (Array.isArray(own(o, 'routes'))) for (const r of o.routes) {
    if (routes.length >= MAP_LIMITS.routes) break; const s = sanitizeRoute(r, dim); if (!seen.has(s.a) || !seen.has(s.b) || s.a === s.b) continue
    const key = s.a < s.b ? s.a + '|' + s.b : s.b + '|' + s.a; if (pairs.has(key)) continue; pairs.add(key)
    let id = s.id; if (!id || rids.has(id)) { let n = routes.length + 1; id = 'r' + n; while (rids.has(id)) id = 'r' + (++n) } rids.add(id); routes.push({ ...s, id })
  }
  const par = own(o, 'parent'); const pa = own(o, 'parentArea')
  return {
    v: MAP_VERSION, name: clip(own(o, 'name') || 'Map', MAP_LIMITS.name) || 'Map', style: inEnum(own(o, 'style'), STYLE_NAMES, 'netHome'), seed: Math.round(clamp(num(own(o, 'seed'), 1), 1, MAP_LIMITS.seed)),
    size, complexity: Math.round(clamp(num(own(o, 'complexity'), 3), ...MAP_LIMITS.complexity)), limit: inEnum(own(o, 'limit'), LIMIT_NAMES, 'wall'),
    parent: okNodeId(par) ? par : '', parentArea: okId(pa) ? pa : '', edited: own(o, 'edited') === true, areas, routes
  }
}

// ── geometry in cells and in world units ──
export const centerOf = (a) => [a.x + a.w / 2, a.z + a.d / 2]
export const areaWorld = (m, a) => { const dim = dimOf(m.size); const [cx, cz] = centerOf(a); return [(cx - dim / 2) * TILE, a.level * LEVEL_H, (cz - dim / 2) * TILE] }
export const cellToWorld = (m, cx, cz, level = 0) => { const dim = dimOf(m.size); return [(cx - dim / 2) * TILE, level * LEVEL_H, (cz - dim / 2) * TILE] }
export const worldToCell = (m, x, z) => { const dim = dimOf(m.size); return [x / TILE + dim / 2, z / TILE + dim / 2] }
const byId = (m) => { const out = new Map(); for (const a of m?.areas ?? []) out.set(a.id, a); return out }
/** the polyline of a route in cells with a level on every point: [[cx, cz, level], ...] (the level climbs evenly along the length) */
export function polylineOf (m, route) {
  const A = byId(m); const a = A.get(route?.a), b = A.get(route?.b); if (!a || !b) return []
  const pts = [centerOf(a), ...(route.via ?? []), centerOf(b)]; const lens = []; let total = 0
  for (let i = 1; i < pts.length; i++) { const l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); lens.push(l); total += l }
  const out = []; let run = 0
  for (let i = 0; i < pts.length; i++) { if (i > 0) run += lens[i - 1]; const t = total > 0 ? run / total : 0; out.push([pts[i][0], pts[i][1], a.level + (b.level - a.level) * t]) }
  return out
}
export function routeLength (m, route) {
  const A = byId(m); const a = A.get(route?.a), b = A.get(route?.b); if (!a || !b) return Infinity
  const p = polylineOf(m, route); let len = 0; for (let i = 1; i < p.length; i++) len += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1])
  return Math.round((len + 3 * Math.abs(a.level - b.level)) * 100) / 100
}

// ── generating a landscape ──
const BASE_AREAS = Object.freeze({ room: 3, block: 5, district: 8, city: 14, region: 22 })
const KIND_BAG = Object.freeze(['plaza', 'plaza', 'plaza', 'plaza', 'terminal', 'terminal', 'terminal', 'tower', 'tower', 'garden', 'garden', 'vault'])
const gap = (a, b) => { const dx = Math.max(0, Math.max(a.x - (b.x + b.w), b.x - (a.x + a.w))), dz = Math.max(0, Math.max(a.z - (b.z + b.d), b.z - (a.z + a.d))); return Math.max(dx, dz) }
/** make a whole landscape from a seed. Same seed, size and complexity always give the same map. */
export function generateLayout (opts = {}) {
  const o = isObj(opts) ? opts : {}; const size = inEnum(own(o, 'size'), SIZE_NAMES, 'block'); const dim = SIZES[size]; const complexity = Math.round(clamp(num(own(o, 'complexity'), 3), ...MAP_LIMITS.complexity)); const seed = Math.round(clamp(num(own(o, 'seed'), 1), 1, MAP_LIMITS.seed)); const r = rng(seed)
  const want = clamp(Math.round(BASE_AREAS[size] * (0.6 + 0.2 * complexity)), 2, MAP_LIMITS.areas); const sep = Math.max(2, Math.round(dim / Math.sqrt(want) * 0.35)); const areas = []
  const place = (kind, w, d, near) => {
    for (let t = 0; t < 80; t++) {
      let x = Math.floor(r() * (dim - w + 1)), z = Math.floor(r() * (dim - d + 1))
      if (near === 'edge') { const side = Math.floor(r() * 4); if (side === 0) x = 0; else if (side === 1) x = dim - w; else if (side === 2) z = 0; else z = dim - d }
      const c = { x, z, w, d }; if (areas.every(a => gap(a, c) >= sep)) { areas.push({ kind, ...c }); return true }
    }
    return false
  }
  const hw = clamp(Math.round(dim / 6), 3, 6); const hx = Math.floor((dim - hw) / 2); areas.push({ kind: 'hub', x: hx, z: hx, w: hw, d: hw })
  const gates = complexity >= 4 ? 2 : 1; for (let i = 0; i < gates && areas.length < want; i++) place('gate', 2, 2, 'edge')
  let guard = 0; while (areas.length < want && guard++ < want * 4) { const kind = KIND_BAG[Math.floor(r() * KIND_BAG.length)]; const w = kind === 'tower' ? 2 : 2 + Math.floor(r() * 3), d = kind === 'tower' ? 2 : 2 + Math.floor(r() * 3); place(kind, Math.min(w, dim - 1), Math.min(d, dim - 1)) }
  const n = areas.length; const C = areas.map(centerOf); const dist = (i, j) => Math.hypot(C[i][0] - C[j][0], C[i][1] - C[j][1])
  const edges = []; const has = new Set(); const link = (i, j) => { const k = i < j ? i + '|' + j : j + '|' + i; if (has.has(k)) return false; has.add(k); edges.push([i, j]); return true }
  const inTree = new Set([0]); const parentOf = new Map(); while (inTree.size < n) { let best = null; for (const i of inTree) for (let j = 0; j < n; j++) { if (inTree.has(j)) continue; const dd = dist(i, j); if (!best || dd < best.d) best = { i, j, d: dd } } link(best.i, best.j); parentOf.set(best.j, best.i); inTree.add(best.j) }
  const extra = Math.floor((complexity - 1) * n * 0.3); const cand = []; for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) if (!has.has(i + '|' + j)) cand.push({ i, j, d: dist(i, j) * (0.8 + 0.4 * r()) }); cand.sort((p, q) => p.d - q.d || p.i - q.i || p.j - q.j)
  for (let k = 0; k < Math.min(extra, cand.length); k++) link(cand[k].i, cand[k].j)
  const depth = new Array(n).fill(0); for (let j = 1; j < n; j++) { let d = 0, c = j; while (parentOf.has(c) && d < n) { c = parentOf.get(c); d++ } depth[j] = d }
  const maxLevel = clamp(complexity - 1, 0, 3); areas.forEach((a, i) => { a.level = a.kind === 'hub' ? 0 : Math.min(maxLevel, Math.floor(depth[i] / 2)); a.id = 'a' + (i + 1) })
  const kindCount = {}; areas.forEach(a => { kindCount[a.kind] = (kindCount[a.kind] ?? 0) + 1; a.name = a.kind === 'hub' ? 'Hub' : AREA_KINDS[a.kind].label + ' ' + kindCount[a.kind] })
  const routes = edges.map(([i, j], k) => { const a = areas[i], b = areas[j]; const [ax, az] = C[i], [bx, bz] = C[j]; const flip = r() < 0.5; const via = ax === bx || az === bz ? [] : [flip ? [bx, az] : [ax, bz]]; return { id: 'r' + (k + 1), a: a.id, b: b.id, via } })
  return { areas, routes, size, complexity, seed }
}
export function makeMap (opts = {}) {
  const o = isObj(opts) ? opts : {}; const g = generateLayout(o)
  return sanitizeMap({ name: o.name ?? 'Map', style: o.style, limit: o.limit, parent: o.parent, parentArea: o.parentArea, size: g.size, complexity: g.complexity, seed: g.seed, areas: g.areas, routes: g.routes, edited: false })
}

// ── routes through the map ──
/** the quickest way between two areas: { ok, path: [areaIds], length, points: [[cx, cz, level]] } or { ok:false, error } */
export function findRoute (m, from, to) {
  if (!m || !Array.isArray(m.areas)) return { ok: false, error: 'There is no map.' }
  const A = byId(m); if (!A.has(from)) return { ok: false, error: 'There is no area ' + from + '.' }; if (!A.has(to)) return { ok: false, error: 'There is no area ' + to + '.' }
  if (from === to) return { ok: true, path: [from], length: 0, points: [centerOf(A.get(from)).concat(A.get(from).level)] }
  const adj = new Map(); for (const a of m.areas) adj.set(a.id, [])
  for (const r of m.routes) { const len = routeLength(m, r); if (Number.isFinite(len)) { adj.get(r.a)?.push({ to: r.b, len, r }); adj.get(r.b)?.push({ to: r.a, len, r }) } }
  const dist = new Map([[from, 0]]); const prev = new Map(); const done = new Set()
  for (;;) { let u = null; for (const [k, v] of dist) if (!done.has(k) && (u === null || v < dist.get(u) || (v === dist.get(u) && k < u))) u = k; if (u === null || u === to) break; done.add(u); for (const e of adj.get(u) ?? []) { const nd = dist.get(u) + e.len; if (!dist.has(e.to) || nd < dist.get(e.to)) { dist.set(e.to, nd); prev.set(e.to, { from: u, r: e.r }) } } }
  if (!dist.has(to)) return { ok: false, error: 'There is no way from ' + from + ' to ' + to + '.' }
  const path = [to]; const legs = []; let c = to; while (c !== from) { const p = prev.get(c); legs.unshift({ r: p.r, from: p.from, to: c }); c = p.from; path.unshift(c) }
  const points = []; for (const leg of legs) { let pl = polylineOf(m, leg.r); if (leg.r.a !== leg.from) pl = pl.slice().reverse(); points.push(...(points.length ? pl.slice(1) : pl)) }
  return { ok: true, path, length: Math.round(dist.get(to) * 100) / 100, points }
}
/** which area a spot (world units, from the middle of the map) is on or nearest to, and whether it is inside the limit */
export function whereAt (m, x, z) {
  if (!m || !Array.isArray(m.areas)) return { inside: false, area: null, nearest: null, distance: Infinity }
  const [cx, cz] = worldToCell(m, num(x, 0), num(z, 0)); const dim = dimOf(m.size); const inside = cx >= 0 && cx <= dim && cz >= 0 && cz <= dim
  let area = null, nearest = null, best = Infinity
  for (const a of m.areas) { if (cx >= a.x && cx <= a.x + a.w && cz >= a.z && cz <= a.z + a.d) area = area ?? a.id; const [ax, az] = centerOf(a); const dd = Math.hypot(ax - cx, az - cz); if (dd < best || (dd === best && nearest !== null && a.id < nearest)) { best = dd; nearest = a.id } }
  return { inside, area, nearest, distance: Math.round(best * TILE * 100) / 100 }
}
/** where a limit sends a spot that has gone past the edge: a wall holds it at the edge, a wrap brings it round, a void leaves it (it has fallen) */
export function applyLimit (m, x, z) {
  const e = extentOf(m); const limit = m?.limit ?? 'wall'; x = num(x, 0); z = num(z, 0); const out = x < -e || x > e || z < -e || z > e
  if (!out) return { x, z, out: false, fell: false }
  if (limit === 'wrap') { const w = (v) => { const s = e * 2; return ((((v + e) % s) + s) % s) - e }; return { x: w(x), z: w(z), out: true, fell: false } }
  if (limit === 'void') return { x, z, out: true, fell: true }
  return { x: clamp(x, -e, e), z: clamp(z, -e, e), out: true, fell: false }
}

// ── editing (each returns { ok, map } or { ok:false, error }; a map that a person changed is marked edited) ──
const fail = (error) => ({ ok: false, error })
const done = (m) => ({ ok: true, map: sanitizeMap({ ...m, edited: true }) })
export function addArea (m, spec = {}) {
  if (m.areas.length >= MAP_LIMITS.areas) return fail('A map holds at most ' + MAP_LIMITS.areas + ' areas.')
  const dim = dimOf(m.size); let n = m.areas.length + 1; const ids = new Set(m.areas.map(a => a.id)); let id = okId(spec?.id) ? spec.id : 'a' + n; if (ids.has(id)) { if (okId(spec?.id)) return fail('There is already an area called ' + id + '.'); while (ids.has(id)) id = 'a' + (++n) }
  const a = sanitizeArea({ ...spec, id }, dim, m.areas.length); return done({ ...m, areas: [...m.areas, a] })
}
export function setArea (m, id, patch = {}) {
  const i = m.areas.findIndex(a => a.id === id); if (i < 0) return fail('There is no area ' + id + '.'); const p = isObj(patch) ? patch : {}
  const cur = m.areas[i]; const next = sanitizeArea({ ...cur, ...(own(p, 'kind') !== undefined ? { kind: p.kind } : {}), ...(own(p, 'name') !== undefined ? { name: p.name } : {}), ...(own(p, 'x') !== undefined ? { x: p.x } : {}), ...(own(p, 'z') !== undefined ? { z: p.z } : {}), ...(own(p, 'w') !== undefined ? { w: p.w } : {}), ...(own(p, 'd') !== undefined ? { d: p.d } : {}), ...(own(p, 'level') !== undefined ? { level: p.level } : {}), ...(own(p, 'link') !== undefined ? { link: p.link } : {}), id }, dimOf(m.size), i)
  if (own(p, 'kind') !== undefined && own(p, 'name') === undefined && cur.name === AREA_KINDS[cur.kind].label) next.name = AREA_KINDS[next.kind].label
  const areas = m.areas.slice(); areas[i] = next; return done({ ...m, areas })
}
export function removeArea (m, id) { if (!m.areas.some(a => a.id === id)) return fail('There is no area ' + id + '.'); return done({ ...m, areas: m.areas.filter(a => a.id !== id), routes: m.routes.filter(r => r.a !== id && r.b !== id), parentArea: m.parentArea === id ? '' : m.parentArea }) }
export function addRoute (m, a, b, via = []) {
  if (a === b) return fail('A route needs two different areas.'); const A = byId(m); if (!A.has(a)) return fail('There is no area ' + a + '.'); if (!A.has(b)) return fail('There is no area ' + b + '.')
  if (m.routes.some(r => (r.a === a && r.b === b) || (r.a === b && r.b === a))) return fail('Those two areas are already joined.'); if (m.routes.length >= MAP_LIMITS.routes) return fail('A map holds at most ' + MAP_LIMITS.routes + ' routes.')
  let v = Array.isArray(via) ? via : []; if (!v.length) { const [ax, az] = centerOf(A.get(a)), [bx, bz] = centerOf(A.get(b)); v = ax === bx || az === bz ? [] : [[bx, az]] }
  const ids = new Set(m.routes.map(r => r.id)); let n = m.routes.length + 1; while (ids.has('r' + n)) n++; return done({ ...m, routes: [...m.routes, { id: 'r' + n, a, b, via: v }] })
}
export function removeRoute (m, id) { if (!m.routes.some(r => r.id === id)) return fail('There is no route ' + id + '.'); return done({ ...m, routes: m.routes.filter(r => r.id !== id) }) }
export function setLink (m, areaId, link) { return setArea(m, areaId, { link: sanitizeLink(link) }) }

// ── parents and the tree of maps ──
/** may `child` sit inside `parent`? parentOf(id) gives a map's parent id. No self, no loop, and a depth limit. */
export function checkParent (childId, parentId, parentOf) {
  if (!parentId) return null; if (childId === parentId) return 'A map cannot be inside itself.'
  const seen = new Set([childId]); let c = parentId; let up = 0
  while (c) { if (seen.has(c)) return 'That would put the map inside itself (a loop).'; seen.add(c); c = parentOf(c) || ''; up++; if (up > MAP_LIMITS.depth) return 'Maps can nest at most ' + MAP_LIMITS.depth + ' deep.' }
  return null
}
/** how deep a map's own family goes below it (0 = nothing inside) */
export function heightBelow (id, list) { const kids = new Map(); for (const m of list) { if (!m.parent) continue; if (!kids.has(m.parent)) kids.set(m.parent, []); kids.get(m.parent).push(m.id) } const walk = (x, seen) => { if (seen.has(x)) return 0; seen.add(x); let h = 0; for (const k of kids.get(x) ?? []) h = Math.max(h, 1 + walk(k, seen)); return h }; return walk(id, new Set()) }
/** the tree of all maps: [{ id, name, depth, areas, routes, complexity, parentArea, broken, children: [...] }] (roots first). A map whose parent is missing or loops is a root marked broken. */
export function buildTree (list) {
  const items = (Array.isArray(list) ? list : []).filter(x => isObj(x) && okNodeId(x.id)).slice(0, MAP_LIMITS.tree); const byIdm = new Map(items.map(x => [x.id, x]))
  const rootOf = (x) => { const seen = new Set([x.id]); let c = x; while (c.parent) { const p = byIdm.get(c.parent); if (!p) return { root: false, why: 'missing' }; if (seen.has(p.id)) return { root: false, why: 'loop' }; seen.add(p.id); c = p } return { root: true } }
  const node = (x, depth, broken) => ({ id: x.id, name: clip(x.name, MAP_LIMITS.name) || x.id, depth, areas: num(x.areas, 0), routes: num(x.routes, 0), complexity: num(x.complexity, 0), parentArea: okId(x.parentArea) ? x.parentArea : '', broken: !!broken, children: [] })
  const nodes = new Map(); const roots = []
  for (const x of items) { const ro = rootOf(x); nodes.set(x.id, node(x, 0, !ro.root && !!x.parent)); if (!x.parent || !ro.root) roots.push(x.id) }
  const attach = (id, depth, seen) => { const n = nodes.get(id); n.depth = depth; for (const x of items) { if (x.parent === id && !seen.has(x.id) && !roots.includes(x.id)) { seen.add(x.id); n.children.push(nodes.get(x.id)); attach(x.id, depth + 1, seen) } } }
  const seen = new Set(roots); for (const id of roots) attach(id, 0, seen)
  return roots.map(id => nodes.get(id))
}
export const flattenTree = (tree) => { const out = []; const walk = (n) => { out.push(n); n.children.forEach(walk) }; (tree ?? []).forEach(walk); return out }
export const treeText = (tree) => flattenTree(tree).map(n => '  '.repeat(n.depth) + n.name + ' (' + n.id + '): ' + n.areas + ' areas, ' + n.routes + ' routes' + (n.broken ? ', parent missing or looped' : '')).join('\n')

// ── how complex is it, in words ──
export function complexityOf (m) {
  const a = m?.areas?.length ?? 0, r = m?.routes?.length ?? 0; const levels = new Set((m?.areas ?? []).map(x => x.level)).size; const links = (m?.areas ?? []).filter(x => x.link?.type).length
  const loops = Math.max(0, r - Math.max(0, a - 1)); const score = a + r + 2 * loops + 3 * (levels - 1 > 0 ? levels - 1 : 0) + 2 * links
  return { areas: a, routes: r, loops, levels, links, score, label: score < 12 ? 'small' : score < 40 ? 'medium' : score < 100 ? 'large' : 'vast' }
}
export const describeMap = (raw) => { const m = sanitizeMap(raw); const c = complexityOf(m); return `${m.name}: ${m.size} (${dimOf(m.size)} by ${dimOf(m.size)} cells), ${c.label}, ${c.areas} areas, ${c.routes} routes, ${c.levels} level${c.levels === 1 ? '' : 's'}, limit ${m.limit}, seed ${m.seed}${m.parent ? ', inside ' + m.parent : ''}` }

// ── the mini 3D map: a tilted, turnable view that the panel draws on a canvas ──
/** view = { yaw (radians), pitch (radians, 0.2..1.45), scale (px per world unit), cx, cy } */
export function sanitizeView (raw) { const o = isObj(raw) ? raw : {}; return { yaw: num(own(o, 'yaw'), 0.6) % (Math.PI * 2), pitch: clamp(num(own(o, 'pitch'), 0.95), 0.2, 1.45), scale: clamp(num(own(o, 'scale'), 1), 0.01, 100), cx: num(own(o, 'cx'), 0), cy: num(own(o, 'cy'), 0) } }
export function projectPoint (p, view) {
  const v = sanitizeView(view); const x = num(p?.[0], 0), y = num(p?.[1], 0), z = num(p?.[2], 0); const c = Math.cos(v.yaw), s = Math.sin(v.yaw)
  const xr = x * c + z * s, zr = -x * s + z * c; return [v.cx + xr * v.scale, v.cy + (zr * Math.sin(v.pitch) - y * Math.cos(v.pitch)) * v.scale, zr]
}
export const fitScale = (m, width, height) => { const e = extentOf(m); return clamp((Math.min(num(width, 200), num(height, 200)) * 0.46) / (e * 1.42), 0.01, 100) }
/** the area whose middle is nearest a click (screen pixels), within `reach` pixels */
export function pickArea (m, view, sx, sy, reach = 22) {
  let best = null, bd = reach; for (const a of m?.areas ?? []) { const w = areaWorld(m, a); const [px, py] = projectPoint([w[0], w[1] + 1, w[2]], view); const d = Math.hypot(px - sx, py - sy); if (d < bd) { bd = d; best = a.id } } return best
}
export const legend = () => KIND_NAMES.map(k => ({ kind: k, ...AREA_KINDS[k] }))
