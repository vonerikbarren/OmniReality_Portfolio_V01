/**
 * utils/OmniCoreModel.js (V315) - pure rules of OmniCore: every ribbon button has a partner in space, a CUBE (the default form of every Reality: a container that holds the idea).
 * A core never replaces its button and never calls it directly: the ribbon owns the action, the core only asks for the same press (the command and event layer is the single source of truth).
 *   core     = { id, tab, group, label, symbol, form, desc }       one per ribbon button (built from the ribbon's own list)
 *   settings = { form, symbol: 'middle' | 'all', layout: 'grid' | 'line' | 'ring', spacing, scope }   scope = 'tab' (the open ribbon tab) | 'all' | 'tab:<id>' | 'group:<name>'
 * FORMS is the one table of form meanings (the owner's, 2026-12-12): what each form stands for and whether Morph can build it yet. Only the cube is used by a core today; the others come with C3.
 * Pure: no THREE, no DOM, no storage, no clock, no random. Hostile-input safe and idempotent (sanitizeSettings, sanitizeItem).
 */
export const CORE_VERSION = 1
export const DEFAULT_FORM = 'cube'
export const SYMBOL_MODES = ['middle', 'all']
export const LAYOUTS = ['grid', 'line', 'ring']
export const LIMITS = { cores: 200, label: 28, symbol: 4, desc: 160, spacing: [1.2, 8], scope: 40 }
export const DEFAULTS = Object.freeze({ form: DEFAULT_FORM, symbol: 'middle', layout: 'grid', spacing: 2.4, scope: 'tab' })
/** the forms Morph can already make (kept in step with OmniMorphModel.SHAPES by a test) */
export const MORPH_SHAPES = Object.freeze(['sphere', 'cube', 'octahedron', 'tetrahedron', 'icosahedron', 'dodecahedron', 'cylinder'])
/** the one table of form meanings; `by` says who gave the meaning, `built` says whether Morph can draw it today */
export const FORMS = Object.freeze([
  Object.freeze({ id: 'cube', meaning: 'a container: it contains the idea (definitional proximity); the default of every Reality', by: 'owner', built: true }),
  Object.freeze({ id: 'tetrahedron', meaning: 'hierarchy (the pyramid)', by: 'owner', built: true }),
  Object.freeze({ id: 'octahedron', meaning: 'positive and negative', by: 'owner', built: true }),
  Object.freeze({ id: 'sphere', meaning: 'an object; it can stand for anything', by: 'owner', built: true }),
  Object.freeze({ id: 'torus', meaning: 'the rotation of functions: functions turning at different times within a process', by: 'owner', built: false }),
  Object.freeze({ id: 'cone', meaning: 'precision against effectiveness: narrow is precise, wide is effective; the balance is a setting', by: 'owner', built: false }),
  Object.freeze({ id: 'star', meaning: 'an expression (how many points is part of it); stars joined by vectors make constellations', by: 'owner', built: false }),
  Object.freeze({ id: 'vector', meaning: 'what you do and how you do it; recursive, with sub-vectors at every level', by: 'owner', built: false }),
  Object.freeze({ id: 'icosahedron', meaning: '(no meaning given yet)', by: '', built: true }),
  Object.freeze({ id: 'dodecahedron', meaning: '(no meaning given yet)', by: '', built: true }),
  Object.freeze({ id: 'cylinder', meaning: '(no meaning given yet)', by: '', built: true })
])
export const FORM_IDS = Object.freeze(FORMS.map(f => f.id))
export const formsAvailable = () => ({ total: FORMS.length, built: FORMS.filter(f => f.built).length, planned: FORMS.filter(f => !f.built).length, names: FORMS.filter(f => f.built).map(f => f.id) })
export const meaningOf = (form) => FORMS.find(f => f.id === form)?.meaning ?? ''

const BAD = new Set(['__proto__', 'constructor', 'prototype'])
const own = (o, k) => (o && typeof o === 'object' && !BAD.has(k) && Object.prototype.hasOwnProperty.call(o, k) ? o[k] : undefined)
const clip = (t, n) => String(t ?? '').replace(/[<>&"'`\u0000-\u001f\u007f]/g, '').replace(/\s+/g, ' ').trim().slice(0, n)
const okId = (v) => typeof v === 'string' && /^[\w-]{1,48}$/.test(v) && !BAD.has(v)
const num = (v, d) => { const n = Number(v); return Number.isFinite(n) ? n : d }

export function sanitizeScope (v) {
  const s = clip(v, LIMITS.scope); if (s === 'tab' || s === 'all') return s
  const m = /^(tab|group):(.{1,38})$/.exec(s); return m ? m[1] + ':' + m[2].trim() : DEFAULTS.scope
}
export function sanitizeSettings (raw) {
  const r = raw && typeof raw === 'object' ? raw : {}; const form = own(r, 'form'); const sym = own(r, 'symbol'); const lay = own(r, 'layout')
  return { form: FORM_IDS.includes(form) ? form : DEFAULT_FORM, symbol: SYMBOL_MODES.includes(sym) ? sym : DEFAULTS.symbol, layout: LAYOUTS.includes(lay) ? lay : DEFAULTS.layout,
    spacing: Math.min(LIMITS.spacing[1], Math.max(LIMITS.spacing[0], Math.round(num(own(r, 'spacing'), DEFAULTS.spacing) * 100) / 100)), scope: sanitizeScope(own(r, 'scope') ?? DEFAULTS.scope) }
}
/** one ribbon item (as the ribbon lists it) cleaned into a core record, or null when it has no usable id */
export function sanitizeItem (raw) {
  const r = raw && typeof raw === 'object' ? raw : {}; const id = own(r, 'id'); const tab = own(r, 'tab'); if (!okId(id) || !okId(tab)) return null
  return { id, tab, group: clip(own(r, 'group'), LIMITS.label), label: clip(own(r, 'label'), LIMITS.label) || id, symbol: Array.from(String(own(r, 'icon') ?? own(r, 'symbol') ?? '')).slice(0, LIMITS.symbol).join('').replace(/[<>&"'`\u0000-\u001f\u007f]/g, '') || '□', form: DEFAULT_FORM, desc: clip(own(r, 'desc'), LIMITS.desc), pressed: own(r, 'pressed') === true }
}
/** the cores for a list of ribbon items: every usable item once, in the ribbon's order */
export function coresFrom (items) {
  const out = []; const seen = new Set(); for (const it of Array.isArray(items) ? items : []) { const c = sanitizeItem(it); if (!c) continue; const k = c.tab + '/' + c.id; if (seen.has(k)) continue; seen.add(k); out.push(c); if (out.length >= LIMITS.cores) break }
  return out
}
/** which cores a scope shows; `activeTab` is the ribbon tab that is open */
export function inScope (cores, scope, activeTab = '') {
  const s = sanitizeScope(scope); const list = Array.isArray(cores) ? cores : []
  if (s === 'all') return list
  if (s === 'tab') return list.filter(c => c.tab === activeTab)
  const [kind, key] = [s.slice(0, s.indexOf(':')), s.slice(s.indexOf(':') + 1).toLowerCase()]
  return list.filter(c => (kind === 'tab' ? c.tab.toLowerCase() === key : c.group.toLowerCase() === key))
}
/** positions in a flat plane (x right, y up, z 0), centred on the origin; the service turns the plane to face the viewer */
export function layoutCores (n, layout = 'grid', spacing = DEFAULTS.spacing) {
  const count = Math.max(0, Math.min(LIMITS.cores, Math.floor(num(n, 0)))); const sp = Math.min(LIMITS.spacing[1], Math.max(LIMITS.spacing[0], num(spacing, DEFAULTS.spacing))); const out = []
  if (!count) return out
  if (layout === 'line') { for (let i = 0; i < count; i++) out.push({ x: (i - (count - 1) / 2) * sp, y: 0, z: 0 }); return out }
  if (layout === 'ring') { const r = count === 1 ? 0 : sp / (2 * Math.sin(Math.PI / count));   for (let i = 0; i < count; i++) { const a = (i / count) * Math.PI * 2 - Math.PI / 2; out.push({ x: Math.cos(a) * r, y: -Math.sin(a) * r, z: 0 }) } return out }
  const cols = Math.max(1, Math.ceil(Math.sqrt(count * 1.6))); const rows = Math.ceil(count / cols)
  for (let i = 0; i < count; i++) { const c = i % cols, r = Math.floor(i / cols); const inRow = Math.min(cols, count - r * cols); out.push({ x: (c - (inRow - 1) / 2) * sp, y: ((rows - 1) / 2 - r) * sp, z: 0 }) }
  return out
}
export function describe (settings, shown = 0) {
  const s = sanitizeSettings(settings); const f = formsAvailable()
  return shown + ' core(s) shown, ' + s.form + ' form, symbol ' + s.symbol + ', ' + s.layout + ' layout, scope ' + s.scope + '; ' + f.built + ' of ' + f.total + ' forms can be drawn today'
}
