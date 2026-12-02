/**
 * utils/OmniVoxelTopModel.js (V291) — the top face of a voxel room: its primary definition, whatever the user chooses.
 * Pure (no DOM, no three.js). Read from above in OmniSense. Drawn by systems/OmniSense.js.
 *   { kind: 'auto'|'symbol'|'svg'|'image'|'gif'|'video'|'none', src: string, fit: 'cover'|'contain', symbol: string }
 *   auto = the room's OmniVon symbol (the first derived term), none = a plain top.
 * Sources: symbol keeps a short text (1 to 4 characters); the others keep a URL, a data: image URL or a path, never script URLs.
 */
export const TOP_KINDS = ['auto', 'symbol', 'svg', 'image', 'gif', 'video', 'none']
export const TOP_FITS = ['cover', 'contain']
export const TOP_LIMITS = { src: 2048, data: 400000, symbol: 4 }
export const TOP_DEFAULT = Object.freeze({ kind: 'auto', src: '', fit: 'contain', symbol: '' })
const MEDIA = new Set(['svg', 'image', 'gif', 'video'])
const BAD = /^\s*(javascript|vbscript|file):/i
const own = (o, k) => o && typeof o === 'object' && Object.prototype.hasOwnProperty.call(o, k) ? o[k] : undefined

/** a safe source: http(s), a relative path, blob:, or a data: URL of image/video; anything else is dropped */
export function cleanSrc (raw) {
  if (typeof raw !== 'string') return ''
  const s = raw.replace(/[\u0000-\u001f]/g, '').trim()
  if (!s || BAD.test(s)) return ''
  if (/^data:/i.test(s)) return /^data:(image|video)\//i.test(s) && s.length <= TOP_LIMITS.data ? s : ''
  if (s.length > TOP_LIMITS.src) return ''
  if (/^[a-z][a-z0-9+.-]*:/i.test(s)) return /^(https?|blob):/i.test(s) ? s : ''
  return s
}
/** the kind a file would be, from its name or type: 'svg' | 'gif' | 'video' | 'image' | '' */
export function kindOfSource (src) {
  const s = String(src ?? '').toLowerCase().split(/[?#]/)[0]
  if (/^data:image\/svg/.test(s) || /\.svg$/.test(s)) return 'svg'
  if (/^data:image\/gif/.test(s) || /\.gif$/.test(s)) return 'gif'
  if (/^data:video\//.test(s) || /\.(mp4|webm|ogv|mov|m4v)$/.test(s)) return 'video'
  if (/^data:image\//.test(s) || /\.(png|jpe?g|webp|avif|bmp)$/.test(s)) return 'image'
  return ''
}
/** never throws; a media kind with no usable source falls back to auto */
export function sanitizeTop (raw) {
  const k = own(raw, 'kind'); const kind = TOP_KINDS.includes(k) ? k : 'auto'
  const src = cleanSrc(own(raw, 'src')); const sy = own(raw, 'symbol')
  const symbol = typeof sy === 'string' ? Array.from(sy.replace(/[\u0000-\u001f]/g, '').trim()).slice(0, TOP_LIMITS.symbol).join('') : ''
  const f = own(raw, 'fit'); const fit = TOP_FITS.includes(f) ? f : 'contain'
  if (MEDIA.has(kind)) return src ? { kind, src, fit, symbol: '' } : { ...TOP_DEFAULT }
  if (kind === 'symbol') return symbol ? { kind, src: '', fit, symbol } : { ...TOP_DEFAULT }
  return { kind, src: '', fit, symbol: '' }
}
/** make a top from a source alone: the kind comes from the file (unknown = image) */
export function topFromSource (src) { const s = cleanSrc(src); return s ? sanitizeTop({ kind: kindOfSource(s) || 'image', src: s }) : { ...TOP_DEFAULT } }
/** what to draw: { type:'none'|'text'|'media', text?, kind?, src?, fit } for a room whose OmniVon's first term symbol is `autoSymbol` */
export function drawPlan (top, autoSymbol = '') {
  const t = sanitizeTop(top)
  if (t.kind === 'none') return { type: 'none', fit: t.fit }
  if (t.kind === 'symbol') return { type: 'text', text: t.symbol, fit: t.fit }
  if (t.kind === 'auto') return autoSymbol ? { type: 'text', text: String(autoSymbol), fit: t.fit } : { type: 'none', fit: t.fit }
  return { type: 'media', kind: t.kind, src: t.src, fit: t.fit }
}
/** a video or gif top animates; only these need a live texture */
export const isMoving = (top) => { const k = sanitizeTop(top).kind; return k === 'video' || k === 'gif' }
/** which of the rooms (with world [x,y,z]) are near enough to play: nearest `max` within `radius` of `from`, plus any `always` keys */
export function playing (rooms, from, max = 4, radius = 400, always = []) {
  const f = Array.isArray(from) ? from : [0, 0, 0]; const keep = new Set(always)
  const near = rooms.map(r => ({ key: r.key, d: Math.hypot(...r.world.map((v, i) => v - (f[i] ?? 0))) })).filter(r => r.d <= radius).sort((a, b) => a.d - b.d || (a.key < b.key ? -1 : 1)).slice(0, Math.max(0, max))
  near.forEach(r => keep.add(r.key)); return keep
}
