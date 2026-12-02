/**
 * OmniLoopModel (V296): an OmniLoop is plain data that says "do this to many things, in this way, and this is what happens when something goes wrong".
 * PURE: no THREE, no DOM, no storage, nothing runs from here. See docs/core-systems/OMNILOOP_DESIGN.md.
 *
 * Safety is in the data, not in good behaviour: a loop can only name a short list of safe commands (SAFE_STEPS: effects, warp, morph; nothing that deletes,
 * spends or reaches the network), every run is capped, a dry run (preview) comes first, and every run leaves a receipt. Imported loops arrive with preview on.
 *   data.loop = { v, id, name, shape, when, select, do, preview, onError, caps, review, estimate, receipts }
 */
export const LOOP_VERSION = 1
export const SHAPES = Object.freeze(['', 'Tree', 'River', 'Seed', 'Cell', 'Network', 'Bridge', 'Gateway', 'Spiral', 'Cycle', 'Orbit', 'Web', 'Mountain', 'Flame', 'Heart', 'Eye', 'Mirror', 'Thread', 'Wheel', 'Ladder', 'Nest', 'Hive', 'Market', 'Language', 'Clock', 'Crystal', 'Shield', 'Key', 'Map', 'Vessel', 'Axis'])
export const WHEN_MODES = Object.freeze(['manual', 'every', 'event'])
export const ON_ERROR = Object.freeze(['skip', 'stop', 'ask'])
/** the only commands a loop may run (keyword + action, lower case). Read-only, move-like and visual only. */
export const SAFE_STEPS = Object.freeze(['warp out', 'warp in', 'fx run', 'morph go', 'morph set', 'morph start', 'morph stop'])
export const LIMITS = Object.freeze({ items: 200, steps: 8, step: 200, name: 40, id: 40, where: 60, appeal: 120, minutes: 600, receipts: 10, receiptLines: 20, loops: 40, every: [60, 365 * 86400] })
export const DEFAULTS = Object.freeze({ maxItems: 50, minutes: 0 })

const BAD = new Set(['__proto__', 'constructor', 'prototype'])
const num = (v, d) => { const n = Number(v); return Number.isFinite(n) ? n : d }
const clamp = (v, lo, hi, d) => Math.min(hi, Math.max(lo, num(v, d)))
const text = (v, max) => String(v ?? '').replace(/[\u0000-\u001f\u007f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max)
const okId = (v) => typeof v === 'string' && /^[\w-]{1,64}$/.test(v) && !BAD.has(v)

/** "30d", "2h", "15m", "90s" -> seconds (60 s to 365 days), else 0 */
export function parseEvery (v) {
  const m = /^(\d{1,5})\s*([smhd])$/i.exec(String(v ?? '').trim()); if (!m) return 0
  const s = Number(m[1]) * ({ s: 1, m: 60, h: 3600, d: 86400 }[m[2].toLowerCase()]); return s >= LIMITS.every[0] && s <= LIMITS.every[1] ? s : 0
}
/** a filter in plain words -> { field, op, value|secs } or null. Forms: "older than 30d", "newer than 2h", "label contains x", "label starts with x", "label is x" */
export function parseWhere (raw) {
  const t = text(raw, LIMITS.where).toLowerCase(); if (!t) return null
  let m = /^(older|newer) than (\d{1,5}\s*[smhd])$/.exec(t); if (m) { const secs = parseEvery(m[2].replace(/\s+/g, '')); return secs ? { field: 'age', op: m[1], secs } : null }
  m = /^label (contains|starts with|is) (.{1,40})$/.exec(t); if (m) return { field: 'label', op: m[1] === 'starts with' ? 'starts' : m[1], value: m[2].trim() }
  return null
}
const SHELL = /[;\n\r`$|&<>\\]/
/** is this one step allowed? returns the cleaned step or '' */
export function cleanStep (raw) {
  const t = text(raw, LIMITS.step); if (!t || SHELL.test(String(raw ?? ''))) return ''
  const m = /^Omni\s+([A-Za-z]+)\s+([A-Za-z]+)\b/i.exec(t); if (!m) return ''
  return SAFE_STEPS.includes((m[1] + ' ' + m[2]).toLowerCase()) ? t : ''
}
/** put one node id into a step. Only plain ids go in, so a node cannot inject anything. */
export const renderStep = (template, itemId) => okId(itemId) ? String(template ?? '').split('{item}').join(itemId) : null

function sanitizeReceipt (raw) {
  const o = raw && typeof raw === 'object' ? raw : null; if (!o) return null
  return { loopId: text(o.loopId, LIMITS.id), at: Math.round(clamp(o.at, 0, 8.64e15, 0)), preview: o.preview === true, matched: Math.round(clamp(o.matched, 0, 1e6, 0)), ran: Math.round(clamp(o.ran, 0, 1e6, 0)), failed: Math.round(clamp(o.failed, 0, 1e6, 0)), skipped: Math.round(clamp(o.skipped, 0, 1e6, 0)), capped: o.capped === true, stopped: o.stopped === true, minutesSaved: Math.round(clamp(o.minutesSaved, 0, 1e6, 0) * 10) / 10, lines: (Array.isArray(o.lines) ? o.lines : []).slice(0, LIMITS.receiptLines).map(l => text(l, 160)) }
}

export function sanitizeLoop (raw) {
  const o = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {}
  const when = o.when && typeof o.when === 'object' ? o.when : {}; const mode = WHEN_MODES.includes(when.mode) ? when.mode : (when.every ? 'every' : 'manual')
  const every = mode === 'every' ? (parseEvery(when.every) ? text(when.every, 8).replace(/\s+/g, '').toLowerCase() : '') : ''
  const sel = o.select && typeof o.select === 'object' ? o.select : {}; const w = parseWhere(sel.where)
  const caps = o.caps && typeof o.caps === 'object' ? o.caps : {}; const rev = o.review && typeof o.review === 'object' ? o.review : {}; const est = o.estimate && typeof o.estimate === 'object' ? o.estimate : {}
  const maxItems = Math.round(clamp(caps.maxItems, 1, LIMITS.items, DEFAULTS.maxItems))
  return {
    v: LOOP_VERSION, id: okId(o.id) ? String(o.id).slice(0, LIMITS.id) : '', name: text(o.name, LIMITS.name), shape: SHAPES.includes(o.shape) ? o.shape : '',
    when: { mode: every || mode !== 'every' ? mode : 'manual', every, event: mode === 'event' ? text(when.event, 40) : '' },
    select: { kind: /^[A-Za-z][\w-]{0,40}$/.test(String(sel.kind ?? '')) && !BAD.has(sel.kind) ? sel.kind : '', where: w ? text(sel.where, LIMITS.where).toLowerCase() : '', limit: Math.round(clamp(sel.limit, 1, LIMITS.items, maxItems)) },
    do: (Array.isArray(o.do) ? o.do : []).map(cleanStep).filter(Boolean).slice(0, LIMITS.steps),
    preview: o.preview !== false, onError: ON_ERROR.includes(o.onError) ? o.onError : 'ask',
    caps: { maxItems }, review: { notify: rev.notify !== false, appeal: text(rev.appeal, LIMITS.appeal) }, estimate: { minutesSavedPerRun: Math.round(clamp(est.minutesSavedPerRun, 0, LIMITS.minutes, DEFAULTS.minutes) * 10) / 10 },
    receipts: (Array.isArray(o.receipts) ? o.receipts : []).map(sanitizeReceipt).filter(Boolean).slice(-LIMITS.receipts)
  }
}
/** the loops of one scene: capped, ids kept unique */
export function sanitizeLoops (list) {
  const out = []; const seen = new Set()
  for (const raw of (Array.isArray(list) ? list : []).slice(0, LIMITS.loops)) { const l = sanitizeLoop(raw); if (!l.id || seen.has(l.id)) continue; seen.add(l.id); out.push(l) }
  return out
}
/** what is wrong or ignored in a loop, in plain words ([] = fine). Works on the raw input, before sanitize drops anything. */
export function lintLoop (raw) {
  const o = raw && typeof raw === 'object' ? raw : {}; const issues = []
  if (!okId(o.id)) issues.push('the loop needs an id (letters, numbers, - and _)')
  const steps = Array.isArray(o.do) ? o.do : []
  if (!steps.length) issues.push('the loop has no steps')
  steps.forEach((s, i) => { if (!cleanStep(s)) issues.push('step ' + (i + 1) + ' is not allowed: a loop can only run ' + SAFE_STEPS.join(', ')) })
  if (steps.length > LIMITS.steps) issues.push('only the first ' + LIMITS.steps + ' steps are kept')
  const sel = o.select && typeof o.select === 'object' ? o.select : {}; if (text(sel.where, LIMITS.where) && !parseWhere(sel.where)) issues.push('the filter is not understood (try "older than 30d" or "label contains tidy")')
  if (o.when && o.when.mode === 'every' && !parseEvery(o.when.every)) issues.push('"every" needs a time like 30m, 2h or 7d (at least 1 minute)')
  if (num(o.caps?.maxItems, 0) > LIMITS.items) issues.push('maxItems is capped at ' + LIMITS.items)
  return issues
}
/** a loop that came from outside: safe defaults, preview forced on, receipts and schedule dropped */
export function importLoop (raw) { const l = sanitizeLoop(raw); return { ...l, preview: true, when: { mode: 'manual', every: '', event: '' }, receipts: [] } }

/**
 * Which items does the loop reach? items = [{ id, kind, label, createdAt (ms or ISO) }]. Deterministic: oldest first, then by id.
 * Returns { ids, matched, skipped:[{id, reason}], capped }. The hard cap is the smaller of select.limit, caps.maxItems and LIMITS.items.
 */
export function selectItems (loopRaw, items, nowMs) {
  const L = sanitizeLoop(loopRaw); const now = num(nowMs, 0); const cap = Math.min(L.select.limit, L.caps.maxItems, LIMITS.items); const w = parseWhere(L.select.where)
  const list = (Array.isArray(items) ? items : []).filter(i => i && okId(i.id))
  const ms = (i) => { const t = typeof i.createdAt === 'number' ? i.createdAt : Date.parse(i.createdAt); return Number.isFinite(t) ? t : null }
  const skipped = []; let pool = list.filter(i => !L.select.kind || i.kind === L.select.kind)
  if (w) {
    pool = pool.filter(i => {
      if (w.field === 'age') { const t = ms(i); if (t === null) { skipped.push({ id: i.id, reason: 'no creation time' }); return false } const age = (now - t) / 1000; return w.op === 'older' ? age > w.secs : age < w.secs }
      const lab = String(i.label ?? '').toLowerCase(); return w.op === 'contains' ? lab.includes(w.value) : w.op === 'starts' ? lab.startsWith(w.value) : lab === w.value
    })
  }
  pool.sort((a, b) => { const ta = ms(a), tb = ms(b); if (ta !== tb) return (ta ?? Infinity) - (tb ?? Infinity); return a.id < b.id ? -1 : a.id > b.id ? 1 : 0 })
  return { ids: pool.slice(0, cap).map(i => i.id), matched: pool.length, skipped, capped: pool.length > cap }
}
/** the exact commands a run would send: { steps:[{ item, command }], matched, capped, skipped, issues } */
export function planRun (loopRaw, items, nowMs) {
  const L = sanitizeLoop(loopRaw); const issues = lintLoop(loopRaw); const sel = selectItems(L, items, nowMs); const steps = []
  for (const id of sel.ids) for (const t of L.do) { const c = renderStep(t, id); if (c) steps.push({ item: id, command: c }) }
  return { steps, matched: sel.matched, capped: sel.capped, skipped: sel.skipped, issues: L.do.length ? issues.filter(s => !s.startsWith('the loop has no steps')) : issues, items: sel.ids.length }
}
/** the receipt of a run. results = [{ item, command, ok, error? }] (empty for a preview). */
export function makeReceipt (loopRaw, plan, results, nowMs, opts = {}) {
  const L = sanitizeLoop(loopRaw); const preview = opts.preview === true; const res = Array.isArray(results) ? results : []
  const ran = preview ? 0 : res.filter(r => r.ok).length, failed = preview ? 0 : res.filter(r => !r.ok).length
  const itemsDone = preview ? 0 : new Set(res.filter(r => r.ok).map(r => r.item)).size
  const perItem = L.estimate.minutesSavedPerRun
  const lines = preview ? plan.steps.slice(0, LIMITS.receiptLines).map(s => '(would run) ' + s.command) : res.slice(0, LIMITS.receiptLines).map(r => (r.ok ? 'ran ' : 'failed ') + r.command + (r.ok ? '' : ': ' + text(r.error, 100)))
  return sanitizeReceipt({ loopId: L.id, at: nowMs, preview, matched: plan.matched, ran, failed, skipped: (plan.skipped?.length ?? 0) + (opts.notRun ?? 0), capped: plan.capped, stopped: opts.stopped === true, minutesSaved: preview || !itemsDone ? 0 : perItem, lines })
}
/** when is the next scheduled run due (ms), or null if it is not scheduled. lastRunMs = when it last ran (0 = never). */
export function nextDue (loopRaw, lastRunMs, nowMs) {
  const L = sanitizeLoop(loopRaw); if (L.when.mode !== 'every') return null; const s = parseEvery(L.when.every); if (!s) return null
  const last = num(lastRunMs, 0); return last ? last + s * 1000 : num(nowMs, 0) + s * 1000
}
export const describeLoop = (raw) => { const L = sanitizeLoop(raw); return (L.name || L.id || 'Loop') + ': ' + L.do.length + ' step' + (L.do.length === 1 ? '' : 's') + ' on ' + (L.select.kind || 'any node') + (L.select.where ? ' (' + L.select.where + ')' : '') + ', up to ' + Math.min(L.select.limit, L.caps.maxItems) + (L.preview ? ', preview on' : ', live') }

/** the easy way to add a step without typing brackets: { warp:'out'|'in' } | { fx:'pulse' } | { morph:'go'|'stop'|'start', to:1 } -> a step template or '' */
export function aliasStep (p) {
  const o = p && typeof p === 'object' ? p : {}; const w = String(o.warp ?? '').toLowerCase(), f = String(o.fx ?? ''), m = String(o.morph ?? '').toLowerCase()
  if (w === 'out' || w === 'in') return cleanStep('Omni Warp ' + w + ' id({item})')
  if (/^[\w-]{1,40}$/.test(f) && !BAD.has(f)) return cleanStep('Omni FX run fx(' + f + ') target({item})')
  if (m === 'go') return cleanStep('Omni Morph go id({item}) to(' + clamp(o.to, 0, 1, 1) + ')')
  if (m === 'stop' || m === 'start') return cleanStep('Omni Morph ' + m + ' id({item})')
  return ''
}
/** the colour state of the node body */
export const loopState = (raw) => { const L = sanitizeLoop(raw); const last = L.receipts[L.receipts.length - 1]; return last && last.failed > 0 && !last.preview ? 'error' : L.preview ? 'preview' : 'live' }
