/**
 * utils/OmniRouteModel.js - walking routes through a place (V326). Pure: no DOM, no Three, no clock, no randomness.
 *
 * A place describes a small GRAPH: named waypoints on the floor (x, z) and the edges between them. An edge can be a GATE edge: it only counts
 * when the gates are open (the badge opens them). `shortestPath` finds the route, `smooth` rounds its corners, `polyline` measures it and `at`
 * says where you are after walking a distance. The camera is moved by systems/OmniWalk.js; this file only does the arithmetic.
 *
 * Travel style belongs to the place: the lobby walks, the lab flies (see claude/OMNIECOSYSTEM_DESIGN.md, section 8).
 */

export const WALK_SPEED = 4.5          // units per second
export const MIN_DURATION = 1.2        // a very short walk still takes this long, so it reads as walking
export const STEP = 0.25               // sample spacing of the smoothed path, in units
export const MAX_NODES = 64

/** Build and check a graph: nodes { id: [x, z] }, edges [[a, b] or [a, b, { gate: true }]]. Returns { ok, errors, nodes, adj }. */
export function makeGraph (nodes, edges) {
  const errors = [], adj = Object.create(null), out = Object.create(null)
  const ids = nodes && typeof nodes === 'object' ? Object.keys(nodes) : []
  if (!ids.length) errors.push('no nodes')
  if (ids.length > MAX_NODES) errors.push('too many nodes')
  for (const id of ids.slice(0, MAX_NODES)) {
    const p = nodes[id]
    if (!/^[a-zA-Z][a-zA-Z0-9_]{0,31}$/.test(id)) { errors.push('bad id ' + id); continue }
    if (!Array.isArray(p) || p.length !== 2 || !p.every(Number.isFinite)) { errors.push(id + ': not a point'); continue }
    out[id] = [p[0], p[1]]; adj[id] = []
  }
  for (const e of Array.isArray(edges) ? edges : []) {
    const [a, b, o] = Array.isArray(e) ? e : []
    if (!out[a] || !out[b] || a === b) { errors.push('bad edge ' + String(a) + '-' + String(b)); continue }
    const gate = !!(o && o.gate), w = Math.hypot(out[a][0] - out[b][0], out[a][1] - out[b][1])
    adj[a].push({ to: b, w, gate }); adj[b].push({ to: a, w, gate })
  }
  return { ok: errors.length === 0, errors, nodes: out, adj }
}

/** The id of the node nearest to (x, z), or null. */
export function nearestNode (g, x, z) {
  let best = null, bd = Infinity
  for (const id of Object.keys(g.nodes)) { const d = Math.hypot(g.nodes[id][0] - x, g.nodes[id][1] - z); if (d < bd) { bd = d; best = id } }
  return best
}

function dijkstra (g, from, to, gatesOpen) {
  const dist = Object.create(null), prev = Object.create(null), done = new Set()
  for (const id of Object.keys(g.nodes)) dist[id] = Infinity
  dist[from] = 0
  for (;;) {
    let u = null, ud = Infinity
    for (const id of Object.keys(dist)) if (!done.has(id) && dist[id] < ud) { ud = dist[id]; u = id }
    if (u === null || u === to) break
    done.add(u)
    for (const e of g.adj[u]) { if (e.gate && !gatesOpen) continue; const nd = ud + e.w; if (nd < dist[e.to]) { dist[e.to] = nd; prev[e.to] = u } }
  }
  if (!Number.isFinite(dist[to])) return null
  const ids = [to]; while (ids[0] !== from) ids.unshift(prev[ids[0]])
  return { ids, length: dist[to] }
}

/** The shortest route between two nodes: { ok, ids, length } or { ok:false, reason: 'unknown' | 'locked' | 'no route' }. 'locked' means a route exists but only through gates. */
export function shortestPath (g, from, to, opts = {}) {
  if (!g || !g.nodes || !g.nodes[from] || !g.nodes[to]) return { ok: false, reason: 'unknown' }
  if (from === to) return { ok: true, ids: [from], length: 0 }
  const open = dijkstra(g, from, to, !!opts.gatesOpen)
  if (open) return { ok: true, ids: open.ids, length: open.length }
  return dijkstra(g, from, to, true) ? { ok: false, reason: 'locked' } : { ok: false, reason: 'no route' }
}

/** Round the corners: a Catmull-Rom curve through the points ([x, z] pairs), `per` samples per segment. Ends stay exact. */
export function smooth (points, per = 8) {
  const P = points.filter(p => p && Number.isFinite(p[0]) && Number.isFinite(p[1]))
  if (P.length < 3) return P.map(p => [p[0], p[1]])
  const out = [[P[0][0], P[0][1]]]
  for (let i = 0; i < P.length - 1; i++) {
    const p0 = P[Math.max(0, i - 1)], p1 = P[i], p2 = P[i + 1], p3 = P[Math.min(P.length - 1, i + 2)]
    for (let s = 1; s <= per; s++) {
      const t = s / per, t2 = t * t, t3 = t2 * t
      out.push([0, 1].map(k => 0.5 * ((2 * p1[k]) + (-p0[k] + p2[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t2 + (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * t3)))
    }
  }
  return out
}

/** A measured polyline: { pts, cum, length }, cum[i] is the distance from the start to pts[i]. */
export function polyline (points) {
  const pts = points.map(p => [p[0], p[1]]), cum = [0]
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]))
  return { pts, cum, length: cum.length ? cum[cum.length - 1] : 0 }
}

/** Where you are after walking distance d along the polyline: { x, z, dx, dz } (dx, dz is the unit direction of travel; 0, 0 if the path has no length). */
export function at (poly, d) {
  const n = poly.pts.length
  if (!n) return { x: 0, z: 0, dx: 0, dz: 0 }
  if (n === 1 || poly.length <= 0) return { x: poly.pts[0][0], z: poly.pts[0][1], dx: 0, dz: 0 }
  const dd = Math.max(0, Math.min(poly.length, Number.isFinite(d) ? d : 0))
  let i = 1; while (i < n - 1 && poly.cum[i] < dd) i++
  const a = poly.pts[i - 1], b = poly.pts[i], seg = poly.cum[i] - poly.cum[i - 1] || 1, t = (dd - poly.cum[i - 1]) / seg
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
  return { x: a[0] + (b[0] - a[0]) * t, z: a[1] + (b[1] - a[1]) * t, dx: (b[0] - a[0]) / L, dz: (b[1] - a[1]) / L }
}

/** How long a walk of this length takes, in seconds. */
export const durationFor = (length, speed = WALK_SPEED) => Math.max(MIN_DURATION, (Number.isFinite(length) ? length : 0) / Math.max(0.5, speed) * 1.15)

/** Eased progress 0..1 for time t of a walk lasting `dur` seconds (slow start, steady middle, soft stop). */
export function progress (t, dur) {
  if (!(dur > 0)) return 1
  const u = Math.max(0, Math.min(1, t / dur))
  return 0.5 - 0.5 * Math.cos(Math.PI * u)
}

/** A whole plan from the camera's spot to a node: { ok, ids, poly, duration } or { ok:false, reason }. `from` is { x, z }. */
export function plan (g, from, toId, opts = {}) {
  if (!g || !g.ok) return { ok: false, reason: 'unknown' }
  const start = nearestNode(g, from.x, from.z)
  const r = shortestPath(g, start, toId, opts)
  if (!r.ok) return r
  const pts = [[from.x, from.z], ...r.ids.map(id => g.nodes[id])]
  const poly = polyline(smooth(pts, 8))
  return { ok: true, ids: r.ids, poly, duration: durationFor(poly.length, opts.speed) }
}
