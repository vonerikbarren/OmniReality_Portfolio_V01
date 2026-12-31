/**
 * systems/OmniCeo.js (V332) - the CEO's conversation in his office. SERVICES.ceo. Rules and words: utils/OmniCeoModel.js.
 *
 * open() starts it (he talks when you walk up to him, or when you press Talk). choose(i) takes a choice. The pad shows it on the Talk tab: the
 * views carry speaker 'ceo' so the pad sends the choice here and not to the receptionist. Events: 'omni:talk' { view }, 'omni:ceo-action'
 * { action } (walk:omnimus, walk:back, mark), handled by the journey system. Closing when you leave the office.
 *
 * Standard module contract. No three.js import.   options: win, name () => badge name, met () => bool, face () => { setSpeaking(bool) }|null
 */
import * as C from '../utils/OmniCeoModel.js'

export default class OmniCeo {
  constructor (context, options = {}) { this.ctx = context; this.o = options; this.win = options.win || (typeof window !== 'undefined' ? window : null); this.M = options.model || C; this.place = options.place || 'ceo'; this.evt = options.event || 'omni:ceo-action'; this.state = null; this.view = this.M.view(null); this._h = [] }
  _emit (name, detail) { try { this.win && this.win.dispatchEvent(new CustomEvent(name, { detail })) } catch (_) { /* no events in a bare test */ } }
  _speak (on) { const f = this.o.face && this.o.face(); if (f && f.setSpeaking) f.setSpeaking(on) }
  get isOpen () { return !!this.state && this.state.node !== 'end' }
  get () { return { open: this.isOpen, view: this.view } }
  init () {
    if (!this.win) return
    const f = (e) => { if (!(e.detail && e.detail.id === this.place)) this.close() }; this.win.addEventListener('omni:context-changed', f); this._h.push(['omni:context-changed', f])
  }
  onResize () {}
  update () {}
  destroy () { for (const [n, f] of this._h) this.win && this.win.removeEventListener(n, f); this._h = [] }

  open (node) {
    if (node || !this.isOpen) { this.state = this.M.start({ name: this.o.name ? this.o.name() : '', met: this.o.met ? this.o.met() : false, node }); this.view = this.M.view(this.state) }
    this._speak(true); this._emit('omni:talk', { view: this.view }); return this.view
  }
  close () { if (!this.state) return; this.state = null; this.view = this.M.view(null); this._speak(false); this._emit('omni:talk', { view: this.view }) }
  choose (i) {
    if (!this.isOpen) return { ok: false, error: 'he is not talking to you: walk up to him first' }
    const r = this.M.step(this.state, i); if (r.state === this.state && !r.actions.length) return { ok: false, error: 'that is not one of the choices' }
    this.state = r.state; this.view = r.view
    if (this.view.closed) { this.state = null; this._speak(false) } else this._speak(true)
    this._emit('omni:talk', { view: this.view })
    for (const a of r.actions) this._emit(this.evt, { action: a })
    return { ok: true, view: this.view }
  }
}
