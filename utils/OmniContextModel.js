/**
 * utils/OmniContextModel.js - the ecosystem tree and its URL address (V325). Pure: no DOM, no Three, no clock.
 *
 * Places form a containment chain: OmniVerse > planet > OmniCity > OmniStarCorp > rooms (see claude/OMNIECOSYSTEM_DESIGN.md).
 * Each place is a CONTEXT: { id, name, kind, parent, built }. `built` says whether there is anything to stand in yet; a path that
 * reaches an unbuilt place lands in the deepest built place above it, so a link to a future level never dead-ends.
 *
 * The address in the URL is the chain of ids: #/verse/home/omnicity/omnistarcorp/lobby. The same chain also has a canonical OmniAddress
 * (utils/OmniAddress.js grammar): 0mni:C0/B1/B1/B1/B1/S1 (core, then a branch per level, the last room as a space).
 * Anything that is not a plain lowercase id is refused: the hash is user input.
 */

export const KINDS = Object.freeze(['verse', 'planet', 'city', 'corp', 'lobby', 'lab', 'room'])
export const MAX_DEPTH = 8
export const MAX_CONTEXTS = 200
export const MAX_NAME = 48
export const SLUG = /^[a-z][a-z0-9-]{0,31}$/
export const HASH_PREFIX = '#/'

/** The first tree. Only the lobby and the lab (today's workspace) can be stood in; the levels above are named but not yet built. */
export const DEFAULT_CONTEXTS = Object.freeze([
  { id: 'verse',        name: 'OmniVerse',     kind: 'verse',  parent: null,           built: false },
  { id: 'home',         name: 'Home planet',   kind: 'planet', parent: 'verse',        built: false },
  { id: 'omnicity',     name: 'OmniCity',      kind: 'city',   parent: 'home',         built: false },
  { id: 'omnistarcorp', name: 'OmniStarCorp',  kind: 'corp',   parent: 'omnicity',     built: false },
  { id: 'lobby',        name: 'Lobby',         kind: 'lobby',  parent: 'omnistarcorp', built: true },
  { id: 'omnimus',      name: 'Omnimus',       kind: 'lab',    parent: 'omnistarcorp', built: true },
  { id: 'workstation',  name: 'Workstation floor', kind: 'room', parent: 'omnistarcorp', built: true },   // V332: the elevator goes here
  { id: 'ceo',          name: "CEO's office",  kind: 'room',   parent: 'omnistarcorp', built: true }   // V332
])

export const DEFAULT_LANDING = 'lobby'

const RANK = { verse: 0, planet: 1, city: 2, corp: 3, lobby: 4, lab: 4, room: 4 }

/**
 * Build and check a registry from a list of contexts. Returns { ok, errors, byId, children, root } (byId and children are plain objects).
 * Rules: unique valid ids, one root, every parent exists, no loops, depth at most MAX_DEPTH, a child is never a higher level than its parent.
 */
export function makeRegistry (list) {
  const errors = [], byId = Object.create(null), children = Object.create(null)
  const src = Array.isArray(list) ? list.slice(0, MAX_CONTEXTS + 1) : []
  if (!Array.isArray(list)) errors.push('the list of contexts is not a list')
  if (src.length > MAX_CONTEXTS) errors.push('too many contexts')
  let root = null
  for (const raw of src.slice(0, MAX_CONTEXTS)) {
    const c = raw && typeof raw === 'object' ? raw : {}
    const id = typeof c.id === 'string' ? c.id : ''
    if (!SLUG.test(id)) { errors.push('bad id: ' + String(id).slice(0, 20)); continue }
    if (byId[id]) { errors.push('duplicate id: ' + id); continue }
    if (!KINDS.includes(c.kind)) { errors.push(id + ': bad kind'); continue }
    const name = typeof c.name === 'string' ? c.name.replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, MAX_NAME) : ''
    if (!name) { errors.push(id + ': no name'); continue }
    const parent = c.parent == null ? null : String(c.parent)
    byId[id] = { id, name, kind: c.kind, parent, built: !!c.built }
    children[id] = []
  }
  for (const id of Object.keys(byId)) {
    const c = byId[id]
    if (c.parent === null) { if (root) errors.push('more than one root'); else root = id; continue }
    if (!byId[c.parent]) { errors.push(id + ': parent "' + c.parent + '" does not exist'); continue }
    if (RANK[c.kind] < RANK[byId[c.parent].kind]) errors.push(id + ': a ' + c.kind + ' cannot sit inside a ' + byId[c.parent].kind)
    children[c.parent].push(id)
  }
  if (!root && Object.keys(byId).length) errors.push('no root')
  for (const id of Object.keys(byId)) {   // loops and depth
    let n = 0, cur = id
    while (cur != null && byId[cur] && n <= MAX_DEPTH + 1) { cur = byId[cur].parent; n++ }
    if (n > MAX_DEPTH) errors.push(id + ': too deep or a loop')
  }
  return { ok: errors.length === 0, errors, byId, children, root }
}

export const defaultRegistry = () => makeRegistry(DEFAULT_CONTEXTS)

/** The ids from the root down to `id`, or null if the id is not in the registry. */
export function pathOf (reg, id) {
  if (!reg || !reg.byId || !reg.byId[id]) return null
  const out = []; let cur = id, n = 0
  while (cur != null && reg.byId[cur] && n++ <= MAX_DEPTH) { out.unshift(cur); cur = reg.byId[cur].parent }
  return out
}

/** The display names from the root down, for a breadcrumb. */
export function breadcrumb (reg, id) { const p = pathOf(reg, id); return p ? p.map(x => reg.byId[x].name) : [] }

export const formatHash = (path) => HASH_PREFIX + (Array.isArray(path) ? path.join('/') : '')

/** Read a URL hash. Returns { ok, path, reason }. Only lowercase ids joined by "/" pass; everything else is refused, never partly kept. */
export function parseHash (hash) {
  if (typeof hash !== 'string') return { ok: false, path: [], reason: 'not text' }
  if (hash.length > 400) return { ok: false, path: [], reason: 'too long' }
  if (!hash.startsWith(HASH_PREFIX)) return { ok: false, path: [], reason: 'not an Omni address' }
  const parts = hash.slice(HASH_PREFIX.length).split('/').filter(s => s.length)
  if (!parts.length) return { ok: false, path: [], reason: 'empty' }
  if (parts.length > MAX_DEPTH) return { ok: false, path: [], reason: 'too deep' }
  for (const p of parts) if (!SLUG.test(p)) return { ok: false, path: [], reason: 'bad segment' }
  return { ok: true, path: parts, reason: '' }
}

/**
 * Where a path leads: { id, exact, reason }. The chain must start at the root and follow real parent links. The result is the deepest context
 * of the chain that is built (so a link to an unbuilt level lands in the nearest place you can stand); `exact` is true when that is the
 * last id of the path. A path that does not start at the root or breaks the chain is invalid and gives { id: null }.
 */
export function resolve (reg, path) {
  if (!reg || !reg.ok || !Array.isArray(path) || !path.length) return { id: null, exact: false, reason: 'no path' }
  if (path[0] !== reg.root) return { id: null, exact: false, reason: 'does not start at ' + reg.root }
  for (let i = 1; i < path.length; i++) if (!reg.byId[path[i]] || reg.byId[path[i]].parent !== path[i - 1]) return { id: null, exact: false, reason: 'not a real route at "' + String(path[i]).slice(0, 20) + '"' }
  if (!reg.byId[path[0]]) return { id: null, exact: false, reason: 'unknown' }
  for (let i = path.length - 1; i >= 0; i--) if (reg.byId[path[i]].built) return { id: path[i], exact: i === path.length - 1, reason: '' }
  return { id: null, exact: false, reason: 'nothing built at or above that place' }
}

/** Where to land for a URL hash: a valid built address wins, otherwise the default landing place. Never throws. */
export function landingFor (reg, hash, fallback = DEFAULT_LANDING) {
  const h = parseHash(hash)
  if (h.ok) { const r = resolve(reg, h.path); if (r.id) return { id: r.id, from: 'address', exact: r.exact } }
  return { id: reg && reg.byId && reg.byId[fallback] ? fallback : null, from: 'default', exact: false }
}

/** The canonical OmniAddress text (utils/OmniAddress.js grammar). Branch ordinals are the 1-based place among siblings. Null if unknown. */
export function addressOf (reg, id) {
  const p = pathOf(reg, id); if (!p) return null
  const segs = ['C0']
  for (let i = 1; i < p.length; i++) {
    const idx = reg.children[p[i - 1]].indexOf(p[i]) + 1
    const last = i === p.length - 1 && reg.children[p[i]].length === 0
    segs.push((last ? 'S' : 'B') + idx)
  }
  return '0mni:' + segs.join('/')
}

/** A flat list for the `Omni Context list` command and the future map: id, name, kind, built, depth, address, hash. */
export function describe (reg) {
  if (!reg || !reg.ok) return []
  const out = []
  const walk = (id) => { out.push({ id, name: reg.byId[id].name, kind: reg.byId[id].kind, built: reg.byId[id].built, depth: pathOf(reg, id).length - 1, address: addressOf(reg, id), hash: formatHash(pathOf(reg, id)) }); for (const c of reg.children[id]) walk(c) }
  walk(reg.root)
  return out
}
