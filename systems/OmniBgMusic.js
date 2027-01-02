/**
 * systems/OmniBgMusic.js (V343) - the background music. SERVICES.bgmusic. Rules in utils/OmniBgMusicModel.js.
 * Plays the songs listed in assets/music/playlist.json quietly (42% to start), one after another, crossfading, and changing song when you move to a
 * place the current one is not tied to. Browsers only allow sound after a tap, so it starts at your first tap or key press. With no songs it stays silent.
 * Volume, mute and on/off are kept on this device. Events: 'omni:music-changed'. Standard module contract.
 */
import * as M from '../utils/OmniBgMusicModel.js'

export default class OmniBgMusic {
  constructor (context, options = {}) {
    this.ctx = context; this.o = options; this.S = options.services || {}; this.win = options.win || (typeof window !== 'undefined' ? window : null)
    this.rng = options.rng || Math.random; this.mode = 'shuffle'; this.tracks = []; this.idx = -1; this.cur = null; this.out = []; this.place = 'lobby'
    const saved = M.normalizeSaved(null); this.vol = saved.vol; this.muted = saved.muted; this.on = saved.on; this.unlocked = false; this.blocked = false; this.paused = false; this._h = []; this.loaded = false
  }
  init () {
    const r = this.o.store && this.o.store.load(); if (r) { const s = M.normalizeSaved(r); this.vol = s.vol; this.muted = s.muted; this.on = s.on }
    if (!this.win) return
    const on = (t, n, f, opt) => { t.addEventListener(n, f, opt); this._h.push([t, n, f]) }
    const unlock = () => { if (this.unlocked) return; this.unlocked = true; if (this.on && this.tracks.length) this._begin() }
    const tgt = this.win.document || this.win
    for (const n of ['pointerdown', 'keydown', 'touchend']) on(tgt, n, unlock, { passive: true })
    on(this.win, 'omni:context-changed', (e) => this._placeChanged(e.detail && e.detail.id))
    if (this.o.tracks) this.setTracks(this.o.tracks); else this._fetch()
  }
  onResize () {}
  _save () { if (this.o.store) this.o.store.save({ vol: this.vol, muted: this.muted, on: this.on }) }
  _emit () { try { this.win && this.win.dispatchEvent(new CustomEvent('omni:music-changed', { detail: this.get() })) } catch (_) { /* bare test */ } }
  async _fetch () {
    try { const f = this.o.fetchManifest || ((u) => fetch(u).then(r => (r.ok ? r.json() : null))); this.setTracks((await f(this.o.url || 'assets/music/playlist.json') || {}).tracks || []) } catch (_) { this.setTracks([]) }
  }
  /** Give the player its songs (the cleaned playlist). Starts them when sound is already allowed. */
  setTracks (list) {
    this.tracks = M.cleanManifest({ tracks: list }).tracks; this.loaded = true; this.idx = -1
    if (this.unlocked && this.on && this.tracks.length && !this.cur) this._begin(); this._emit(); return { ok: true, count: this.tracks.length }
  }
  _audio (file) { if (this.o.createAudio) return this.o.createAudio(file); const a = new Audio(file); a.preload = 'auto'; return a }
  _begin () { if (this.paused || !this.on) return; this._goTo(M.nextIndex(this.tracks, this.place, this.idx, this.mode, this.rng)) }
  _goTo (i) {
    if (this.cur) { this.cur.dir = -1; this.out.push(this.cur); this.cur = null }
    if (i < 0 || !this.tracks[i]) { this.idx = -1; this._emit(); return { ok: false, error: 'no song for this place' } }
    const t = this.tracks[i]; let el; try { el = this._audio(t.file) } catch (e) { this._emit(); return { ok: false, error: 'cannot load ' + t.title } }
    el.volume = 0; this.idx = i; const v = { el, level: 0, dir: 1, gain: t.gain, track: t, advanced: false }; this.cur = v; this.blocked = false
    el.addEventListener('ended', () => { if (this.cur === v && !v.advanced) { v.advanced = true; this._begin() } })
    el.addEventListener('error', () => { if (this.cur === v && !v.advanced) { v.advanced = true; this.tracks.splice(this.tracks.indexOf(t), 1); this.idx = -1; this.cur = null; this._begin(); this._emit() } })
    try { const p = el.play(); if (p && p.catch) p.catch(() => { this.blocked = true; this.unlocked = false; this._emit() }) } catch (_) { this.blocked = true }
    this._emit(); return { ok: true, title: t.title }
  }
  _placeChanged (id) {
    if (!id) return; this.place = id; if (!this.on || this.paused || !this.unlocked) return
    if (this.cur && M.allowedIn(this.cur.track, id)) return
    this._begin()
  }
  update (delta) {
    const dt = Math.min(0.25, Math.max(0, Number.isFinite(delta) ? delta : 0)), fade = M.DEFAULTS.fade
    const all = this.cur ? [this.cur, ...this.out] : this.out
    for (const v of all) { v.level = M.fadeStep(v.level, v.dir, dt, fade); try { v.el.volume = M.effective(this.vol, this.muted, v.gain, v.level) } catch (_) { /* element gone */ } }
    this.out = this.out.filter(v => { if (v.dir < 0 && v.level <= 0) { try { v.el.pause() } catch (_) { /* gone */ } return false } return true })
    const c = this.cur; if (c && !c.advanced && this.tracks.length > 1 && M.nearEnd(c.el.duration, c.el.currentTime, fade)) { c.advanced = true; this._begin() }
  }
  get () {
    const t = this.cur ? this.cur.track : null, n = this.tracks.length
    const state = !n ? (this.loaded ? 'no-songs' : 'loading') : !this.on ? 'off' : this.paused ? 'paused' : this.blocked || !this.unlocked ? 'waiting-for-a-tap' : this.cur ? 'playing' : 'silent-here'
    return { on: this.on, muted: this.muted, volume: M.percent(this.vol), count: n, index: this.idx, title: t ? t.title : null, state, mode: this.mode, place: this.place }
  }
  setVolume (percent) { const v = M.fromPercent(percent); if (v === null) return { ok: false, error: 'volume is a number from 0 to 100' }; this.vol = v; this._save(); this._emit(); return { ok: true, volume: M.percent(v) } }
  setMuted (m) { this.muted = !!m; this._save(); this._emit(); return { ok: true, muted: this.muted } }
  setOn (on) { this.on = !!on; this.paused = false; this._save(); if (this.on) { if (this.unlocked && !this.cur) this._begin() } else if (this.cur) { this.cur.dir = -1; this.out.push(this.cur); this.cur = null }; this._emit(); return { ok: true, on: this.on } }
  pause () { if (!this.cur) return { ok: false, error: 'nothing is playing' }; this.paused = true; const c = this.cur; c.dir = -1; this.out.push(c); this.cur = null; this._emit(); return { ok: true } }
  play () { this.paused = false; if (!this.on) { this.on = true; this._save() }; if (!this.tracks.length) return { ok: false, error: 'there are no songs yet' }; this.unlocked = true; if (!this.cur) this._begin(); this._emit(); return { ok: true } }
  next () { if (!this.tracks.length) return { ok: false, error: 'there are no songs yet' }; this.paused = false; this.unlocked = true; const r = this._goTo(M.nextIndex(this.tracks, this.place, this.idx, this.mode, this.rng)); return r }
  setMode (m) { if (!M.MODES.includes(m)) return { ok: false, error: 'mode must be shuffle or order' }; this.mode = m; this._emit(); return { ok: true, mode: m } }
  destroy () { for (const [t, n, f] of this._h) t.removeEventListener(n, f); this._h = []; for (const v of [...(this.cur ? [this.cur] : []), ...this.out]) { try { v.el.pause() } catch (_) { /* gone */ } } this.cur = null; this.out = [] }
}
