/**
 * systems/OmniCues.js (V316) - the runtime of the CUE TRACK of the master Expression (the default Reality video wallpaper).
 * The wallpaper video is the clock: while it plays, nodes named by show / hide cues appear and disappear at their moments, and command cues run Omni commands as the clock crosses them.
 * Rules and maths: utils/OmniCueModel.js (state is derived from time, so the loop, a pause and a seek are always right; a seek fires no command).
 *   Clock: the wallpaper video (SERVICES.wallpaper.videoState()), or the PREVIEW clock (preview(true): a playhead of our own, for testing and scrubbing with no video).
 *   SERVICES.cues: get() set(track) add(raw) remove(id) move(id, t) clear() enable(on) setBpm(bpm, offset) tap() list() now() state() preview(on) play() pause() seek(t) exportJson() importJson(text)
 *   Reversible: a node a cue names is put back exactly as it was before the cue touched it (a node a layer hides stays hidden) when the track is turned off, cleared, or the clock goes away.
 *   V317: panel (ui/OmniCuesPanel.js, event omni:cues-panel, ribbon Cues button, Omni Cue panel); the track also travels in the scene file (extras.cues, loadTrack).
 *   Events out: omni:cues-changed { reason }, omni:cue-fired { id, line, ok, error }.  The track is saved in this browser ('omni:cues:v1'); a scene-file slot comes later.
 */
import * as M from '../utils/OmniCueModel.js'
import { tapTempo } from '../utils/OmniDeckMath.js'
import { runOmniLine } from '../utils/OmniLangRegistry.js'
import { SERVICES } from '../utils/OmniExtraKinds.js'
import { openCuesPanel, closeCuesPanel, cuesPanelOpen } from '../ui/OmniCuesPanel.js'

export const STORE_KEY = 'omni:cues:v1'
const send = (n, d) => { try { window.dispatchEvent(new CustomEvent(n, { detail: d })) } catch (_) { /* no window */ } }
const nowS = () => (typeof performance !== 'undefined' ? performance.now() : Date.now()) / 1000
const PREVIEW_DEFAULT = 60, EVERY = 0.05, MAX_ERRORS = 10

export default class OmniCues {
  constructor (context, omniNode = null) {
    this.ctx = context; this.omniNode = omniNode ?? context?.omniNode ?? null; this._inited = false; this._bound = []; this._track = M.defaultTrack(); this._saveT = 0
    this._forced = new Map(); this._hiddenNow = new Set(); this._prev = -1; this._acc = 0; this._pv = { on: false, playing: false, t: 0, dur: PREVIEW_DEFAULT }; this._taps = []; this._errors = []; this._lastSource = 'none'
  }
  init () {
    if (this._inited) return; this._inited = true
    try { const raw = localStorage.getItem(STORE_KEY); if (raw) this._track = M.sanitizeTrack(JSON.parse(raw)) } catch (_) { /* first run or bad value */ }
    if (typeof window !== 'undefined') { const h = () => this.togglePanel(); window.addEventListener('omni:cues-panel', h); this._bound.push(['omni:cues-panel', h]) }
    SERVICES.cues = this
  }
  onResize () {}
  destroy () { for (const [n, f] of this._bound) window.removeEventListener?.(n, f); this._bound = []; closeCuesPanel(); clearTimeout(this._saveT); this._flush(); this._releaseAll(); if (SERVICES.cues === this) SERVICES.cues = null; this._inited = false }
  _flush () { try { localStorage.setItem(STORE_KEY, JSON.stringify(this._track)) } catch (_) { /* private mode */ } }
  _changed (reason) { clearTimeout(this._saveT); this._saveT = setTimeout(() => this._flush(), 300); this._prev = -2; send('omni:cues-changed', { reason }); return { ok: true } }

  togglePanel () { if (cuesPanelOpen()) { closeCuesPanel(); return false } openCuesPanel(this); return true }
  selectedId () { try { return this.omniNode?.getSelectedId?.() ?? null } catch (_) { return null } }

  // ── the track ──
  get () { return JSON.parse(JSON.stringify(this._track)) }
  set (track) { this._track = M.sanitizeTrack(track); this._releaseAll(); return this._changed('set') }
  /** from a scene file: replace the track, or (merge) add its cues to the track we have */
  loadTrack (track, mode = 'replace') { this._track = mode === 'merge' ? M.mergeTracks(this._track, track) : M.sanitizeTrack(track); this._releaseAll(); return this._changed('load') }
  add (raw) { const r = M.addCue(this._track, raw); if (r.error) return { ok: false, error: r.error }; this._track = r.track; this._changed('add'); return { ok: true, cue: r.cue } }
  remove (id) { const r = M.removeCue(this._track, id); if (!r.removed) return { ok: false, error: 'There is no cue ' + id + '.' }; this._track = r.track; this._releaseAll(); return this._changed('remove') }
  move (id, t) { const r = M.moveCue(this._track, id, t); if (!r.ok) return { ok: false, error: 'There is no cue ' + id + '.' }; this._track = r.track; return this._changed('move') }
  clear () { const r = M.clearCues(this._track); this._track = r.track; this._releaseAll(); this._changed('clear'); return { ok: true, removed: r.removed } }
  enable (on) { this._track = M.setEnabled(this._track, on); if (!this._track.enabled) this._releaseAll(); return this._changed('enable') }
  setBpm (bpm, offset) { this._track = M.setBpm(this._track, bpm, offset); return this._changed('bpm') }
  /** one tap of the tap tempo; after three taps the bpm is set. Returns { taps, bpm } */
  tap () { const t = nowS(); this._taps.push(t); if (this._taps.length > 17) this._taps.shift(); const bpm = tapTempo(this._taps); if (bpm) this.setBpm(bpm); return { taps: this._taps.length, bpm: bpm ?? this._track.bpm } }
  resetTaps () { this._taps = [] }
  list () { return M.describe(this._track) }
  exportJson () { return JSON.stringify(this._track) }
  importJson (text) { try { const t = M.sanitizeTrack(JSON.parse(String(text ?? ''))); this._track = t; this._releaseAll(); this._changed('import'); return { ok: true, cues: t.cues.length } } catch (_) { return { ok: false, error: 'That is not a cue track (JSON).' } } }

  // ── the clock ──
  _clock () {
    if (this._pv.on) return { source: 'preview', t: this._pv.t, duration: this._pv.dur, playing: this._pv.playing }
    const v = SERVICES.wallpaper?.videoState?.()
    if (v && v.has) return { source: 'video', t: v.t, duration: v.duration, playing: v.playing }
    return { source: 'none', t: 0, duration: 0, playing: false }
  }
  now () { const c = this._clock(); return { ...c, bar: M.secondsToBar(this._track, c.t), when: M.formatTime(c.t) } }
  state () { const c = this.now(); return { enabled: this._track.enabled, source: c.source, t: Math.round(c.t * 100) / 100, duration: Math.round(c.duration * 100) / 100, playing: c.playing, bpm: this._track.bpm, offset: this._track.offset, beatsPerBar: this._track.beatsPerBar, cues: this._track.cues.length, hidden: [...this._hiddenNow], errors: [...this._errors] } }
  preview (on = true, dur) { this._pv.on = on !== false; if (dur !== undefined) this._pv.dur = Math.max(1, Math.min(M.LIMITS.time, Number(dur) || PREVIEW_DEFAULT)); if (!this._pv.on) { this._pv.playing = false; if (!SERVICES.wallpaper?.videoState?.()?.has) this._releaseAll() } this._prev = -1; return { ok: true, on: this._pv.on, duration: this._pv.dur } }
  play () { if (!this._pv.on) return { ok: false, error: 'Preview is off: Omni Cue preview on' }; this._pv.playing = true; return { ok: true } }
  pause () { this._pv.playing = false; return { ok: true } }
  seek (t) { if (!this._pv.on) return { ok: false, error: 'Preview is off: Omni Cue preview on' }; this._pv.t = Math.max(0, Math.min(this._pv.dur, Number(t) || 0)); this._prev = this._pv.t; this._apply(this._pv.t); return { ok: true, t: this._pv.t } }

  // ── applying ──
  _mesh (id) { try { return this.omniNode?.getMeshById?.(id) ?? null } catch (_) { return null } }
  /** every node a cue names is remembered with how it was before the first cue touched it; a show cue shows it (unless a layer hides it), a hide cue hides it, and a release puts it back as it was */
  _apply (t) {
    const vis = M.visibilityAt(this._track, t); this._hiddenNow.clear()
    for (const id of Object.keys(vis)) {
      const m = this._mesh(id); if (!m) { this._forced.delete(id); continue }
      if (!this._forced.has(id)) this._forced.set(id, m.visible !== false)
      if (vis[id]) m.visible = !SERVICES.layers?.isHidden?.(id); else { m.visible = false; this._hiddenNow.add(id) }
    }
    for (const id of [...this._forced.keys()]) if (!(id in vis)) this._release(id)   // a cue was removed: put the node back
  }
  _release (id) { const m = this._mesh(id); const was = this._forced.get(id); this._forced.delete(id); this._hiddenNow.delete(id); if (m) m.visible = was !== false && !SERVICES.layers?.isHidden?.(id) }
  _releaseAll () { for (const id of [...this._forced.keys()]) this._release(id) }
  async _fire (c) {
    let r; try { r = await runOmniLine(c.line, {}) } catch (e) { r = { ok: false, error: String(e?.message ?? e) } }
    if (!r?.ok) { this._errors.push(c.id + ': ' + (r?.error ?? 'failed')); if (this._errors.length > MAX_ERRORS) this._errors.shift() }
    send('omni:cue-fired', { id: c.id, line: c.line, ok: !!r?.ok, error: r?.ok ? '' : (r?.error ?? '') })
  }
  update (delta = 0.016) {
    const d = Math.min(0.25, Math.max(0, Number(delta) || 0))
    if (this._pv.on && this._pv.playing) { this._pv.t += d; if (this._pv.t >= this._pv.dur) this._pv.t = this._pv.dur > 0 ? this._pv.t % this._pv.dur : 0 }
    const c = this._clock(); this._lastSource = c.source
    if (c.source === 'none' || !this._track.enabled) { if (this._forced.size) this._releaseAll(); this._prev = -1; return }
    this._acc += d; if (this._acc < EVERY) return
    this._acc = 0
    this._apply(c.t)
    // -1 = just started (a cue at the very start fires), -2 = the track just changed (fire nothing for the time already passed)
    let prev = this._prev; if (prev === -2 || (prev < 0 && c.t > M.STEP_MAX)) prev = c.t
    for (const cmd of M.commandsBetween(this._track, prev, c.t, c.duration)) this._fire(cmd)
    this._prev = c.t
  }
}
