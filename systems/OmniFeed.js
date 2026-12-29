/**
 * systems/OmniFeed.js (V331) - the lobby feed. SERVICES.feed.
 *
 * Holds the list (built-in cards plus the visitor's own, saved under 'omni:feed-v1'), which card the wall starts at, and which card is selected.
 * The wall in the lobby draws only the WALL_SLOTS cards in the current window; the pad's Feed tab reads the same state. scroll(-1|1) moves the
 * wall by one card. Event 'omni:feed-changed' { total, start, window, selected, list } after any change.
 *
 * Standard module contract. No three.js import.   options: store { load, save, clear }, now () => ms, win
 */
import * as F from '../utils/OmniFeedModel.js'

export default class OmniFeed {
  constructor (context, options = {}) { this.ctx = context; this.o = options; this.win = options.win || (typeof window !== 'undefined' ? window : null); this.store = options.store; this.user = F.emptyUser(); this.start = 0; this.selected = null }
  _now () { return this.o.now ? this.o.now() : 0 }
  _emit () { try { this.win && this.win.dispatchEvent(new CustomEvent('omni:feed-changed', { detail: this.get() })) } catch (_) { /* no events in a bare test */ } }
  _save () { if (this.store) this.store.save(this.user) }
  init () {
    const r = F.normalizeUser(this.store && this.store.load()); this.user = r.ok ? r.user : F.emptyUser()
    this._h = () => this.forgetAll(); if (this.win) this.win.addEventListener('omni:forgotten', this._h)   // Forget me wipes your own cards too
  }
  onResize () {}
  update () {}
  destroy () { if (this.win && this._h) this.win.removeEventListener('omni:forgotten', this._h) }

  get () {
    const list = F.listOf(this.user); this.start = F.clampStart(this.start, list.length)
    return { total: list.length, start: this.start, window: F.windowOf(list, this.start), selected: this.selected, list }
  }
  scroll (dir) { const n = F.listOf(this.user).length; this.start = F.scrolled(this.start, dir, n); this._emit(); return this.get() }
  select (id) {
    const list = F.listOf(this.user), i = list.findIndex(c => c.id === id); if (i < 0) return { ok: false, error: 'no such card' }
    this.selected = id; if (i < this.start || i >= this.start + F.WALL_SLOTS) this.start = F.clampStart(i, list.length)
    this._emit(); return { ok: true, card: list[i] }
  }
  post (title, body) { const r = F.addItem(this.user, title, body, this._now()); if (!r.ok) return r; this.user = r.user; this.start = 0; this.selected = r.id; this._save(); this._emit(); return { ok: true, id: r.id } }
  remove (id) { const r = F.removeItem(this.user, id); if (!r.ok) return r; this.user = r.user; if (this.selected === id) this.selected = null; this._save(); this._emit(); return { ok: true } }
  forgetAll () { this.user = F.emptyUser(); this.start = 0; this.selected = null; if (this.store) this.store.clear(); this._emit() }
}
