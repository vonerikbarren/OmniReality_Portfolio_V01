/**
 * utils/OmniCueModel.js (V316) - pure rules of the CUE TRACK: things that happen at set moments of a video (the default Reality video wallpaper, the "master Expression").
 * Times are SECONDS of the video (the video is the clock). BPM, a first-beat offset and beats per bar only add a snap grid and a bar:beat display; they never move a cue.
 *   track = { v, enabled, bpm (0 = no grid, else 20..300), offset (seconds of the first beat), beatsPerBar, cues: [cue] }
 *   cue   = { id, t, action: 'show' | 'hide' | 'command', targets: [node id] (show / hide), line: 'Omni ...' (command), name }
 * STATE IS DERIVED FROM TIME, not from events: visibilityAt(track, t) says which nodes are shown at t, so looping, pausing, seeking and a hidden page are always right.
 * A node whose first cue is SHOW starts hidden (it appears at its cue); a node whose first cue is HIDE starts shown.
 * Command cues are the one thing that fires once: commandsBetween(track, prev, now, duration) lists the ones crossed; stepKind() says if a time step is a normal step,
 * a loop wrap or a seek (a seek fires nothing).  A command can only be one of SAFE_COMMANDS (no delete, no files, no import).
 * Pure: no THREE, no DOM, no storage, no clock, no random. Hostile-input safe and idempotent (sanitizeTrack, sanitizeCue).
 */
export const CUE_VERSION = 1
export const ACTIONS = Object.freeze(['show', 'hide', 'command'])
export const LIMITS = Object.freeze({ cues: 200, time: 86400, id: 40, line: 160, name: 40, targets: 20, bpm: [20, 300], offset: [0, 60], bar: [1, 8] })
export const DEFAULTS = Object.freeze({ enabled: true, bpm: 0, offset: 0, beatsPerBar: 4 })
/** the commands a cue may run: effects, morph, warp, lens, cores, stacks, node set / select, transform, semantics, orbit, rhythm, take */
export const SAFE_COMMANDS = Object.freeze(['fx run', 'morph go', 'morph set', 'morph start', 'morph stop', 'warp set', 'drift lens', 'drift view', 'core show', 'core hide', 'stack hide', 'stack show',
  'node set', 'node select', 'transform set', 'semantics change', 'semantics clear', 'orbitnode start', 'orbitnode stop', 'rhythm start', 'rhythm stop', 'take play', 'take stop'])
/** a step of the clock longer than this many seconds is a seek, not a step */
export const STEP_MAX = 3

const BAD = new Set(['__proto__', 'constructor', 'prototype'])
const own = (o, k) => (o && typeof o === 'object' && !BAD.has(k) && Object.prototype.hasOwnProperty.call(o, k) ? o[k] : undefined)
const num = (v, d) => { const n = Number(v); return Number.isFinite(n) ? n : d }
const clamp = (v, lo, hi, d) => Math.min(hi, Math.max(lo, num(v, d)))
const r3 = (n) => Math.round(n * 1000) / 1000
const clip = (t, n) => String(t ?? '').replace(/[<>&"'`\u0000-\u001f\u007f]/g, '').replace(/\s+/g, ' ').trim().slice(0, n)
const okId = (v) => typeof v === 'string' && /^[\w-]{1,64}$/.test(v) && !BAD.has(v)
const okCueId = (v) => typeof v === 'string' && /^[\w-]{1,40}$/.test(v) && !BAD.has(v)

/** a command line cleaned, or '' when it is not one of SAFE_COMMANDS (one line, starts with Omni) */
export function cleanLine (raw) {
  const trimmed = String(raw ?? '').trim(); if (/[\u0000-\u001f\u007f]/.test(trimmed)) return ''   // one line only: a pasted script is refused
  const t = trimmed.replace(/\s+/g, ' ').slice(0, LIMITS.line)
  const m = /^omni\s+([a-z]+)\s+([a-z]+)(\s|$)/i.exec(t); if (!m) return ''
  return SAFE_COMMANDS.includes((m[1] + ' ' + m[2]).toLowerCase()) ? t : ''
}

export function defaultTrack () { return { v: CUE_VERSION, enabled: DEFAULTS.enabled, bpm: DEFAULTS.bpm, offset: DEFAULTS.offset, beatsPerBar: DEFAULTS.beatsPerBar, cues: [] } }

export function sanitizeCue (raw) {
  const r = raw && typeof raw === 'object' ? raw : {}; const id = own(r, 'id'); const action = own(r, 'action')
  if (!okCueId(id) || !ACTIONS.includes(action)) return null
  const t = r3(clamp(own(r, 't'), 0, LIMITS.time, 0))
  if (action === 'command') { const line = cleanLine(own(r, 'line')); if (!line) return null; return { id, t, action, targets: [], line, name: clip(own(r, 'name'), LIMITS.name) } }
  const seen = new Set(); const targets = []
  for (const x of Array.isArray(own(r, 'targets')) ? own(r, 'targets') : []) { if (okId(x) && !seen.has(x) && targets.length < LIMITS.targets) { seen.add(x); targets.push(x) } }
  if (!targets.length) return null
  return { id, t, action, targets, line: '', name: clip(own(r, 'name'), LIMITS.name) }
}

export function sanitizeTrack (raw) {
  const r = raw && typeof raw === 'object' ? raw : {}; const d = defaultTrack()
  const bpmN = num(own(r, 'bpm'), 0); const bpm = bpmN >= LIMITS.bpm[0] && bpmN <= LIMITS.bpm[1] ? Math.round(bpmN * 100) / 100 : 0
  const seen = new Set(); const cues = []
  for (const c of Array.isArray(own(r, 'cues')) ? own(r, 'cues') : []) { const s = sanitizeCue(c); if (!s || seen.has(s.id) || cues.length >= LIMITS.cues) continue; seen.add(s.id); cues.push(s) }
  cues.sort((a, b) => a.t - b.t)
  return { v: CUE_VERSION, enabled: own(r, 'enabled') === false ? false : d.enabled, bpm, offset: r3(clamp(own(r, 'offset'), LIMITS.offset[0], LIMITS.offset[1], 0)),
    beatsPerBar: Math.round(clamp(own(r, 'beatsPerBar'), LIMITS.bar[0], LIMITS.bar[1], d.beatsPerBar)), cues }
}

const nextId = (track) => { let n = 0; for (const c of track.cues) { const m = /^c(\d+)$/.exec(c.id); if (m) n = Math.max(n, Number(m[1])) } return 'c' + (n + 1) }

/** add a cue (the id is made if not given). Returns { track, cue, error } */
export function addCue (track, raw) {
  const tr = sanitizeTrack(track); const r = raw && typeof raw === 'object' ? raw : {}
  if (tr.cues.length >= LIMITS.cues) return { track: tr, cue: null, error: 'A track holds at most ' + LIMITS.cues + ' cues.' }
  const id = okCueId(own(r, 'id')) ? own(r, 'id') : nextId(tr)
  if (tr.cues.some(c => c.id === id)) return { track: tr, cue: null, error: 'There is already a cue ' + id + '.' }
  const action = own(r, 'action')
  if (action === 'command' && !cleanLine(own(r, 'line'))) return { track: tr, cue: null, error: 'A command cue can only run: ' + SAFE_COMMANDS.join(', ') + '.' }
  const cue = sanitizeCue({ ...r, id }); if (!cue) return { track: tr, cue: null, error: 'A cue needs an action (show, hide or command) and a node id or a command.' }
  return { track: sanitizeTrack({ ...tr, cues: [...tr.cues, cue] }), cue, error: '' }
}
export function removeCue (track, id) { const tr = sanitizeTrack(track); const n = tr.cues.length; const cues = tr.cues.filter(c => c.id !== id); return { track: { ...tr, cues }, removed: n - cues.length } }
export function moveCue (track, id, t) { const tr = sanitizeTrack(track); const c = tr.cues.find(x => x.id === id); if (!c) return { track: tr, ok: false }; c.t = r3(clamp(t, 0, LIMITS.time, c.t)); return { track: sanitizeTrack(tr), ok: true } }
export function clearCues (track) { const tr = sanitizeTrack(track); return { track: { ...tr, cues: [] }, removed: tr.cues.length } }
export function setBpm (track, bpm, offset) { const tr = sanitizeTrack(track); return sanitizeTrack({ ...tr, bpm, offset: offset === undefined ? tr.offset : offset }) }
export function setEnabled (track, on) { return { ...sanitizeTrack(track), enabled: on !== false } }

/** V317: a track with its node ids renamed (merge renames) and cues dropped whose nodes are not in `live`. -> { track, dropped } */
export function remapTargets (track, remap, live) {
  const tr = sanitizeTrack(track); const has = (o, k) => Object.prototype.hasOwnProperty.call(o ?? {}, k) && !BAD.has(k); let dropped = 0; const cues = []
  for (const c of tr.cues) {
    if (c.action === 'command') { cues.push(c); continue }
    const targets = c.targets.map(x => (has(remap, x) ? remap[x] : x)).filter(x => !live || live.has(x))
    if (targets.length < c.targets.length) dropped += c.targets.length - targets.length
    if (targets.length) cues.push({ ...c, targets })
  }
  return { track: sanitizeTrack({ ...tr, cues }), dropped }
}
/** V317: add the cues of `b` to track `a` (merge). The settings of `a` stay; ids of `b` that clash are renamed. */
export function mergeTracks (a, b) {
  let out = sanitizeTrack(a); const add = sanitizeTrack(b).cues
  for (const c of add) { const r = addCue(out, { ...c, id: out.cues.some(x => x.id === c.id) ? undefined : c.id }); if (!r.error) out = r.track }
  if (!out.bpm && sanitizeTrack(b).bpm) out = setBpm(out, sanitizeTrack(b).bpm, sanitizeTrack(b).offset)
  return out
}

// ── derived state ──
/** { nodeId: shown } at time t for every node a show / hide cue names. Empty when the track is off. */
export function visibilityAt (track, t) {
  const tr = sanitizeTrack(track); if (!tr.enabled) return {}
  const now = num(t, 0); const per = new Map()
  for (const c of tr.cues) { if (c.action === 'command') continue; for (const id of c.targets) { if (!per.has(id)) per.set(id, []); per.get(id).push({ t: c.t, shown: c.action === 'show' }) } }
  const out = {}
  for (const [id, ev] of per) { let shown = !ev[0].shown; for (const e of ev) { if (e.t <= now) shown = e.shown; else break } out[id] = shown }
  return out
}
/** every node id the track names (show / hide) */
export function targetsOf (track) { const s = new Set(); for (const c of sanitizeTrack(track).cues) for (const id of c.targets) s.add(id); return [...s] }

/** 'forward' (a normal step), 'wrap' (the loop went round) or 'seek' (a jump: fire nothing) */
export function stepKind (prev, now, duration) {
  const p = num(prev, -1); const n = num(now, 0); const d = num(duration, 0)
  if (p < 0) return 'forward'
  if (n >= p) return n - p <= STEP_MAX ? 'forward' : 'seek'
  if (d > 0 && (d - p) + n <= STEP_MAX) return 'wrap'
  return 'seek'
}
/** the command cues crossed going from prev to now (prev < 0 = the start: a cue at 0 fires). A wrap passes the end and the start. */
export function commandsBetween (track, prev, now, duration) {
  const cmds = sanitizeTrack(track).cues.filter(c => c.action === 'command'); if (!cmds.length || !sanitizeTrack(track).enabled) return []
  const p = num(prev, -1); const n = num(now, 0); const d = num(duration, 0); const kind = stepKind(p, n, d)
  if (kind === 'seek') return []
  if (kind === 'forward') return cmds.filter(c => c.t > p && c.t <= n)
  return [...cmds.filter(c => c.t > p), ...cmds.filter(c => c.t <= n)]
}

// ── the beat grid (only a snap and a display; cues stay in seconds) ──
export const beatLen = (track) => { const b = sanitizeTrack(track).bpm; return b > 0 ? 60 / b : 0 }
export function snapToBeat (track, t, div = 1) {
  const tr = sanitizeTrack(track); const bl = beatLen(tr); const x = num(t, 0); if (!(bl > 0)) return r3(Math.max(0, x))
  const g = bl / Math.max(1, Math.min(8, Math.round(num(div, 1)))); const k = Math.round((x - tr.offset) / g)
  return r3(Math.max(0, tr.offset + k * g))
}
export function secondsToBar (track, t) {
  const tr = sanitizeTrack(track); const bl = beatLen(tr); if (!(bl > 0)) return null
  const beats = (num(t, 0) - tr.offset) / bl; if (beats < 0) return { bar: 0, beat: 0, frac: 0 }
  const bar = Math.floor(beats / tr.beatsPerBar) + 1; const inBar = beats - (bar - 1) * tr.beatsPerBar
  return { bar, beat: Math.floor(inBar) + 1, frac: r3(inBar - Math.floor(inBar)) }
}
export function barToSeconds (track, bar, beat = 1) {
  const tr = sanitizeTrack(track); const bl = beatLen(tr); if (!(bl > 0)) return null
  const b = Math.max(1, Math.round(num(bar, 1))); const k = Math.max(1, num(beat, 1))
  return r3(tr.offset + ((b - 1) * tr.beatsPerBar + (k - 1)) * bl)
}
/** "42", "42.5", "0:42", "1:05.5", "bar 12", "bar 12 beat 3" -> seconds (null when it cannot be read; bar needs a BPM) */
export function parseWhen (track, text) {
  const s = String(text ?? '').trim().toLowerCase(); if (!s) return null
  let m = /^bar\s*(\d{1,4})(?:\s*(?:beat|\.|:)\s*(\d{1,2}(?:\.\d+)?))?$/.exec(s); if (m) return barToSeconds(track, Number(m[1]), m[2] === undefined ? 1 : Number(m[2]))
  m = /^(\d{1,4}):([0-5]?\d(?:\.\d+)?)$/.exec(s); if (m) return r3(Number(m[1]) * 60 + Number(m[2]))
  m = /^\d+(?:\.\d+)?$/.exec(s); if (m) { const v = Number(s); return v <= LIMITS.time ? r3(v) : null }
  return null
}
export function formatTime (t) { const x = Math.max(0, num(t, 0)); const m = Math.floor(x / 60); const s = x - m * 60; return m + ':' + (s < 10 ? '0' : '') + (Math.round(s * 10) / 10).toFixed(1) }
/** one line per cue for lists and the panel */
export function describe (track) {
  const tr = sanitizeTrack(track)
  return tr.cues.map(c => ({ id: c.id, t: c.t, when: formatTime(c.t) + (tr.bpm > 0 ? ' (bar ' + (secondsToBar(tr, c.t)?.bar ?? 0) + ')' : ''), action: c.action, what: c.action === 'command' ? c.line : c.targets.join(', '), name: c.name }))
}
