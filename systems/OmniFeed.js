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
  constructor (context, options = {}) { this.ctx = context; this.o = options; this.win = options.win || (typeof window !== 'undefined' ? window : null); this.store = options.store; this.user = F.emptyUser(); this.pos = { guide: 0, news: 0, voices: 0, local: 0 }; this.channel = 'guide'; this.remote = {}; this.selected = null }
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

  _list () { return F.listOf(this.user, this.remote) }
  get () {
    const list = this._list(), ch = this.channel, cl = F.channelList(list, ch); this.pos[ch] = F.clampStart(this.pos[ch], cl.length, 1)
    return { total: list.length, start: this.pos[ch], channel: ch, channelCount: cl.length, channels: F.CHANNELS.map(c => ({ id: c.id, title: c.title, short: c.short, count: F.channelList(list, c.id).length, pos: this.pos[c.id] })), window: F.framesOf(list, this.pos), selected: this.selected, list }
  }
  setChannel (ch) { if (!F.channelById(ch)) return { ok: false, error: 'channel must be one of ' + F.CHANNEL_IDS.join(', ') }; this.channel = ch; this._emit(); return { ok: true, channel: ch } }
  /** Move one board's card by one (the selected board unless you name one). */
  scroll (dir, ch = this.channel) { if (!F.channelById(ch)) return this.get(); const n = F.channelList(this._list(), ch).length; this.pos[ch] = F.scrolled(this.pos[ch], dir, n, 1); this._emit(); return this.get() }
  select (id) {
    const list = this._list(), c = list.find(x => x.id === id); if (!c) return { ok: false, error: 'no such card' }
    const ch = c.channel || 'guide', cl = F.channelList(list, ch); this.channel = ch; this.pos[ch] = F.clampStart(cl.findIndex(x => x.id === id), cl.length, 1); this.selected = id
    this._emit(); return { ok: true, card: c }
  }
  /** Cards from a server (later): setRemote('voices', [{ title, body }]). They are cleaned and shown after your own cards. */
  setRemote (channel, cards) { if (!F.channelById(channel)) return { ok: false, error: 'no such channel' }; this.remote = { ...this.remote, [channel]: Array.isArray(cards) ? cards : [] }; this._emit(); return { ok: true } }
  post (title, body, channel = 'voices') {
    if (!F.POSTABLE.includes(channel)) return { ok: false, error: 'you can post on voices or news' }
    const r = F.addItem(this.user, title, body, this._now(), channel); if (!r.ok) return r; this.user = r.user; this.channel = channel; this.pos[channel] = 0; this.selected = r.id; this._save(); this._emit(); return { ok: true, id: r.id, channel }
  }
  remove (id) { const r = F.removeItem(this.user, id); if (!r.ok) return r; this.user = r.user; if (this.selected === id) this.selected = null; this._save(); this._emit(); return { ok: true } }
  forgetAll () { this.user = F.emptyUser(); this.pos = { guide: 0, news: 0, voices: 0, local: 0 }; this.channel = 'guide'; this.selected = null; if (this.store) this.store.clear(); this._emit() }
}
