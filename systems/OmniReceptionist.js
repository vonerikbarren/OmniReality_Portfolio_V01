/**
 * systems/OmniReceptionist.js (V328) - the receptionist: the conversation, the Guest badge and the local profile. SERVICES.reception.
 *
 * open() starts the scripted conversation (a returning visitor with a badge gets "welcome back"). choose(i, name) takes a choice. Actions from the
 * dialogue are carried out here: 'issue' gives a Guest badge (saved to the store, the OmniTooth level goes to 1, the gates open), 'forget' drops
 * the badge, 'walk:gates' walks the visitor to the gates. Events: 'omni:talk' { view } on every line, 'omni:badge-changed' { level, name }.
 * The conversation also starts by itself when you arrive at her (omni:walk-done at 'receptionist') or connect to her with OmniTooth.
 *
 * Standard module contract (constructor(context, options) / init / update / destroy / onResize). No three.js import.
 *   options.store    { load, save, clear }     options.now () => ms     options.win
 *   options.ring     (opts) => { promise, close }   (the key ring form; it resolves with { username } when accepted)
 *   options.tooth    () => OmniTooth|null      options.lobby () => OmniLobby|null     options.face () => { setSpeaking(bool) }|null
 */
import * as P from '../utils/OmniProfileModel.js'
import * as D from '../utils/OmniDialogueModel.js'
import { sanitizeName } from '../utils/OmniProfileModel.js'

export default class OmniReceptionist {
  constructor (context, options = {}) {
    this.ctx = context; this.o = options
    this.win = options.win || (typeof window !== 'undefined' ? window : null)
    this.store = options.store
    this.profile = P.emptyProfile(); this.state = null; this.view = D.view(null)
    this._h = []
  }

  _now () { return this.o.now ? this.o.now() : 0 }
  _emit (name, detail) { try { this.win && this.win.dispatchEvent(new CustomEvent(name, { detail })) } catch (_) { /* no events in a bare test */ } }
  get level () { return P.levelOf(this.profile) }
  get name () { return P.nameOf(this.profile) }
  get open_ () { return !!this.state && this.state.node !== 'end' }

  init () {
    const raw = this.store && this.store.load(), r = P.normalize(raw)
    this.profile = P.touchVisit(r.ok ? r.profile : P.emptyProfile(), this._now())
    if (this.store) this.store.save(this.profile)
    this._applyLevel()
    const on = (n, f) => { if (this.win) { this.win.addEventListener(n, f); this._h.push([n, f]) } }
    on('omni:walk-done', (e) => { const d = e.detail || {}; if (d.ok && d.id === 'receptionist') this.open() })
    on('omni:tooth-connected', (e) => { const d = e.detail || {}; if (d.id === 'receptionist') this.open() })
    on('omni:context-changed', (e) => { if (!(e.detail && e.detail.id === 'lobby')) this.close() })
  }
  onResize () {}
  update () {}
  destroy () { for (const [n, f] of this._h) this.win && this.win.removeEventListener(n, f); this._h = [] }

  _applyLevel () { const t = this.o.tooth && this.o.tooth(); if (t && t.setLevel) t.setLevel(this.level) }
  _speak (on) { const f = this.o.face && this.o.face(); if (f && f.setSpeaking) f.setSpeaking(on) }
  get () { return { open: this.open_, view: this.view, level: this.level, name: this.name, visits: this.profile.visits } }

  /** Start (or show again) the conversation. */
  open () {
    if (!this.open_) { this.state = D.start(this.profile); this.view = D.view(this.state) }
    this._speak(true); this._emit('omni:talk', { view: this.view }); return this.view
  }
  close () { if (!this.state) return; this.state = null; this.view = D.view(null); this._speak(false); this._emit('omni:talk', { view: this.view }) }

  choose (i, name) {
    if (!this.open_) return { ok: false, error: 'she is not talking to you: walk up to her first' }
    const r = D.step(this.state, i, { name })
    if (r.state === this.state && !r.actions.length) return { ok: false, error: 'that is not one of the choices' }
    this.state = r.state; this.view = r.view
    for (const a of r.actions) this._do(a, name)
    if (this.view.closed) { this.state = null; this._speak(false) } else this._speak(true)
    this._emit('omni:talk', { view: this.view })
    return { ok: true, view: this.view }
  }

  _do (action, typedName) {
    if (action === 'issue') {
      this.profile = P.issueGuest(this.profile, typedName, this._now()); this._save(); this._applyLevel()
      this._emit('omni:badge-changed', { level: this.level, name: this.name })
      // the dialogue text should show the name that was actually kept (cleaned), not the raw text
      if (this.state) this.state = { ...this.state, name: this.name }, this.view = D.view(this.state)
    } else if (action === 'forget') {
      this.profile = { ...P.emptyProfile(), visits: this.profile.visits, first: this.profile.first, last: this.profile.last }; this._save(); this._applyLevel()
      this._emit('omni:badge-changed', { level: 0, name: '' })
    } else if (action === 'ring') {
      this.openRing()
    } else if (action === 'walk:elevators') {
      const L = this.o.lobby && this.o.lobby(); if (L && L.go) L.go('elevator1')
    } else if (action === 'walk:gates') {
      const L = this.o.lobby && this.o.lobby(); if (L && L.go) L.go('gate1')
    }
  }
  /** Open the key ring (a showcase form). When it accepts an entry the badge becomes a Member badge. Returns false if there is no ring here. */
  openRing () {
    if (!this.o.ring || this._ringOpen) return false
    this._ringOpen = true
    let h; try { h = this.o.ring({ title: 'Member key ring', floating: true }) } catch (_) { this._ringOpen = false; return false }
    Promise.resolve(h && h.promise).then((entry) => {
      this._ringOpen = false; if (!entry) return
      const nm = entry.username && entry.username !== 'Guest' ? entry.username : this.name
      this.profile = P.issueMember(this.profile, sanitizeName(nm), this._now()); this._save(); this._applyLevel()
      this._emit('omni:badge-changed', { level: this.level, name: this.name })
      this.state = { node: 'upgraded', name: this.name }; this.view = D.view(this.state); this._speak(true); this._emit('omni:talk', { view: this.view })
    }, () => { this._ringOpen = false })
    return true
  }
  _save () { if (this.store) this.store.save(this.profile) }

  /** The whole profile as a file's text, and back. Imports are capped at Guest. */
  exportText () { return P.exportJson(this.profile) }
  importText (text) {
    const r = P.importJson(text); if (!r.ok) return r
    this.profile = P.touchVisit(r.profile, this._now()); this._save(); this._applyLevel()
    this._emit('omni:badge-changed', { level: this.level, name: this.name }); return { ok: true, level: this.level }
  }
  /** Forget this visitor completely (badge and visit count). */
  forgetAll () { this.profile = P.emptyProfile(); if (this.store) this.store.clear(); this._applyLevel(); this.close(); this._emit('omni:badge-changed', { level: 0, name: '' }); this._emit('omni:forgotten', {}) }
}
