/**
 * utils/OmniStorefrontModel.js (V307) - pure rules of the OmniStorefront node: a whole store standing in the scene as a small building (kiosk, shop, arcade gate, display tower).
 * It only REFERENCES a store (data.storefront.storeId); the products, prices and wallet stay in OmniStoreModel. Walking in = making that store the active one and flying to it,
 * so a mall of many fronts costs almost nothing: only one store is ever loaded, the fronts are cheap shells with three levels of detail and a draw-call budget.
 * No scene, no storage, no clock, no random: everything here is deterministic and hostile-input safe (sanitizeFront is idempotent).
 */
import * as C from './OmniContainerModel.js'

export const FRONT_VERSION = 1
export const STYLES = ['kiosk', 'shop', 'arcade', 'tower']
export const STYLE_INFO = {
  kiosk: { label: 'Kiosk', size: [4, 3, 3], summary: 'a small stall with a counter and a roof; good for one shelf of things' },
  shop: { label: 'Shop', size: [8, 4, 6], summary: 'walls, glass front, a door and an awning; the default store' },
  arcade: { label: 'Arcade gate', size: [8, 5, 4], summary: 'two pillars and a glowing portal; the store is behind it' },
  tower: { label: 'Display tower', size: [4, 9, 4], summary: 'stacked glowing tiers; reads from far away' }
}
export const TYPE_STYLE = { produce: 'kiosk', bakery: 'shop', electronics: 'tower', blank: 'arcade' }
export const TYPE_ACCENTS = { produce: '#39ff88', bakery: '#ff9a3c', electronics: '#22e4ff', blank: '#ff3cf0' }
export const DEFAULT_ACCENT = '#22e4ff'
export const LODS = ['full', 'simple', 'dot', 'hidden']
export const LOD_COST = { full: 16, simple: 4, dot: 1, hidden: 0 }   // estimated draw calls of one front at each level of detail
export const LOD_RANGE = { full: 45, simple: 120, dot: 300 }          // world units from the camera
export const DEFAULT_BUDGET = 160
export const LIMITS = { name: 40, scaleMin: 0.05, scaleMax: 8, mallMax: 64, budgetMin: 8, budgetMax: 2000, spacingMin: 4, spacingMax: 200 }
export const MALL_SHAPES = ['row', 'ring', 'grid']

const BAD = new Set(['__proto__', 'constructor', 'prototype'])
const own = (o, k) => (o && typeof o === 'object' && !BAD.has(k) && Object.prototype.hasOwnProperty.call(o, k) ? o[k] : undefined)
const okId = (v) => typeof v === 'string' && /^[\w-]{1,64}$/.test(v) && !BAD.has(v)
const clampN = (v, lo, hi, d) => { const n = Number(v); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d }
const clip = (t, n) => String(t ?? '').replace(/[<>&"'`]/g, '').replace(/\s+/g, ' ').trim().slice(0, n)

/** a clean front: { v, storeId, name, style, accent, facing(0..3 quarter turns), scale, sign, showCount, closed, mall } */
export function sanitizeFront (raw) {
  const r = raw && typeof raw === 'object' ? raw : {}
  const style = own(r, 'style'); const accent = own(r, 'accent'); const storeId = own(r, 'storeId'); const mall = own(r, 'mall')
  return {
    v: FRONT_VERSION,
    storeId: okId(storeId) ? storeId : '',
    name: clip(own(r, 'name'), LIMITS.name),
    style: STYLES.includes(style) ? style : 'shop',
    accent: typeof accent === 'string' && /^#[0-9a-fA-F]{6}$/.test(accent) ? accent.toLowerCase() : '',
    facing: Math.round(clampN(own(r, 'facing'), 0, 3, 0)),
    scale: clampN(own(r, 'scale'), LIMITS.scaleMin, LIMITS.scaleMax, 1),
    sign: own(r, 'sign') !== false,
    showCount: own(r, 'showCount') !== false,
    closed: own(r, 'closed') === true,
    mall: okId(mall) ? mall : ''
  }
}

/** apply a patch (only known fields) and clean the result */
export function setFront (front, patch) {
  const f = sanitizeFront(front); const p = patch && typeof patch === 'object' ? patch : {}
  const next = { ...f }
  for (const k of ['storeId', 'name', 'style', 'accent', 'facing', 'scale', 'sign', 'showCount', 'closed', 'mall']) { const v = own(p, k); if (v !== undefined) next[k] = v }
  if (own(p, 'style') !== undefined && !STYLES.includes(p.style)) return { ok: false, error: 'style is one of: ' + STYLES.join(', ') }
  if (own(p, 'accent') !== undefined && p.accent !== '' && !/^#[0-9a-fA-F]{6}$/.test(String(p.accent))) return { ok: false, error: 'accent is a colour like #22e4ff (or empty to follow the store type)' }
  if (own(p, 'storeId') !== undefined && p.storeId !== '' && !okId(p.storeId)) return { ok: false, error: 'storeId is the id of one of your stores' }
  return { ok: true, front: sanitizeFront(next) }
}

/** the colour of a front: its own accent, else the store type's, else cyan */
export const accentFor = (front, typeId) => { const f = sanitizeFront(front); return f.accent || (own(TYPE_ACCENTS, typeId) ?? DEFAULT_ACCENT) }
/** the style a store type likes best */
export const styleForType = (typeId) => own(TYPE_STYLE, typeId) ?? 'shop'

/** the two lines of the sign: [name, second line]; store = { name, products } or null when the store is gone */
export function signText (front, store) {
  const f = sanitizeFront(front)
  const name = f.name || (store && clip(store.name, LIMITS.name)) || (f.storeId ? 'Unknown store' : 'No store')
  const second = f.closed ? 'CLOSED' : !store ? 'store missing' : (f.showCount ? (Number(store.products) || 0) + ' items' : '')
  return [name, second]
}
export const describeFront = (front, store) => { const f = sanitizeFront(front); const t = signText(f, store); return `${STYLE_INFO[f.style].label} "${t[0]}"${t[1] ? ' (' + t[1] + ')' : ''}${f.scale !== 1 ? ' x' + Number(f.scale.toFixed(2)) : ''}` }
/** the size on the ground after scale and facing: [width, height, depth] */
export function footprint (front) { const f = sanitizeFront(front); const s = STYLE_INFO[f.style].size; const sw = f.facing % 2 ? s[2] : s[0]; const sd = f.facing % 2 ? s[0] : s[2]; return [sw * f.scale, s[1] * f.scale, sd * f.scale] }
/** the scale that makes a style fit inside a cell of a container (a little smaller than the cell) */
export function fitScale (style, cellSize) { const s = STYLE_INFO[STYLES.includes(style) ? style : 'shop'].size; return clampN(Math.round((Number(cellSize) * 0.9 / Math.max(s[0], s[2])) * 1000) / 1000, LIMITS.scaleMin, 1, 1) }

// ── placing in a container ──
/** where the floor of a cell is, measured from the middle of the container's pad (the same space as the pad mesh): [x, y, z]; null for a bad cell */
export function cellPoint (container, cell) {
  const c = C.sanitizeContainer(container); const v = Array.isArray(cell) ? cell.map(Number) : []
  if (v.length !== 3 || v.some(x => !Number.isInteger(x))) return null
  if (v[0] < 0 || v[1] < 0 || v[2] < 0 || v[0] >= c.size[0] || v[1] >= c.size[1] || v[2] >= c.size[2]) return null
  const s = C.cellSize(c.unit)
  return [-c.size[0] * s / 2 + (v[0] + 0.5) * s, v[1] * s, -c.size[2] * s / 2 + (v[2] + 0.5) * s]
}
/** can a front stand in that cell? it must exist and be empty (no wall, floor, glass or door there); standing on something is only reported */
export function cellCheck (container, cell) {
  const c = C.sanitizeContainer(container); const p = cellPoint(c, cell)
  if (!p) return { ok: false, error: 'That cell is outside the container (it is ' + c.size.join(' x ') + ' cells).' }
  const [x, y, z] = cell
  if (c.cells.some(e => e[0] === x && e[1] === y && e[2] === z)) return { ok: false, error: 'That cell is already ' + C.ROLES[c.cells.find(e => e[0] === x && e[1] === y && e[2] === z)[3]] + '.' }
  const supported = y === 0 || c.cells.some(e => e[0] === x && e[1] === y - 1 && e[2] === z)
  return { ok: true, point: p, supported, cellSize: C.cellSize(c.unit) }
}

// ── a mall: many fronts, one store loaded ──
/** positions for n fronts: { position:[x,0,z], rotY } with the door facing the middle (ring), the row line or the grid centre; deterministic */
export function layoutMall (n, opts = {}) {
  const count = Math.max(0, Math.min(LIMITS.mallMax, Math.floor(Number(n) || 0)))
  const shape = MALL_SHAPES.includes(opts.shape) ? opts.shape : 'ring'
  const sp = clampN(opts.spacing, LIMITS.spacingMin, LIMITS.spacingMax, 14)
  const out = []
  if (shape === 'row') { for (let i = 0; i < count; i++) out.push({ position: [(i - (count - 1) / 2) * sp, 0, 0], rotY: 0 }) }
  else if (shape === 'grid') {
    const cols = Math.max(1, Math.ceil(Math.sqrt(count))); const rows = Math.ceil(count / cols)
    for (let i = 0; i < count; i++) { const cx = i % cols; const cz = Math.floor(i / cols); out.push({ position: [(cx - (cols - 1) / 2) * sp, 0, (cz - (rows - 1) / 2) * sp], rotY: 0 }) }
  } else {
    const radius = count <= 1 ? 0 : Math.max(sp, (sp * count) / (2 * Math.PI))
    for (let i = 0; i < count; i++) { const a = (i / Math.max(1, count)) * Math.PI * 2; const x = Math.sin(a) * radius; const z = -Math.cos(a) * radius; out.push({ position: [Math.round(x * 1000) / 1000 + 0, 0, Math.round(z * 1000) / 1000 + 0], rotY: radius === 0 ? 0 : Math.round(Math.atan2(-x, -z) * 1000) / 1000 + 0 }) }
  }
  return out
}

/** the level of detail wanted at a distance */
export const lodAt = (d) => (!Number.isFinite(d) ? 'hidden' : d <= LOD_RANGE.full ? 'full' : d <= LOD_RANGE.simple ? 'simple' : d <= LOD_RANGE.dot ? 'dot' : 'hidden')
/**
 * give every front a level of detail inside a draw-call budget. Nearest first: each takes the level its distance asks for, or the best one still affordable.
 * distances: number[] (one per front, input order kept). Returns { lods:[...], cost, budget, counts:{full,simple,dot,hidden} }.
 */
export function chooseLods (distances, budget = DEFAULT_BUDGET) {
  const list = Array.isArray(distances) ? distances.slice(0, LIMITS.mallMax * 4).map(Number) : []
  const cap = clampN(budget, LIMITS.budgetMin, LIMITS.budgetMax, DEFAULT_BUDGET)
  const order = list.map((d, i) => i).sort((a, b) => (list[a] - list[b]) || (a - b))
  const lods = new Array(list.length).fill('hidden'); let left = cap; const counts = { full: 0, simple: 0, dot: 0, hidden: 0 }
  for (const i of order) {
    let k = LODS.indexOf(lodAt(list[i]))
    while (k < LODS.length - 1 && LOD_COST[LODS[k]] > left) k++
    lods[i] = LODS[k]; left -= LOD_COST[LODS[k]]; counts[LODS[k]]++
  }
  return { lods, cost: cap - left, budget: cap, counts }
}

export const legend = () => STYLES.map(s => ({ name: s, label: STYLE_INFO[s].label, size: STYLE_INFO[s].size.join(' x '), summary: STYLE_INFO[s].summary }))
