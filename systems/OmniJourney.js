/**
 * systems/OmniJourney.js (V332) - the way up: lobby, elevator, workstation floor, CEO's office, Omnimus. SERVICES.journey.
 *
 * Remembers which steps you have done ('workstation', 'ceo', 'omnimus'), kept on this device under 'omni:journey-v1' and wiped by Forget me.
 * Walking to the elevator with a Member badge rides it (a fade, then the workstation floor). Arriving at your workstation marks it and points
 * the target at the CEO's door; arriving at that door goes in; the CEO talks when you reach him; his door to Omnimus (or the choice "Take me into
 * Omnimus") leads to the lab. A returning Member who has met the CEO may skip straight to Omnimus: skip(). Every ride is a fade through
 * SERVICES.fade and then SERVICES.context.go(id).
 *
 * Standard module contract. No three.js import.   options: store { load, save, clear }, win, context () => OmniContext, fade () => OmniFade|null,
 * level () => badge level, floor () => OmniFloor|null, lobby () => OmniLobby|null, ceo () => OmniCeo|null, reception () => OmniReceptionist|null
 */
import { JOURNEY, nextTarget } from '../utils/OmniFloorsModel.js'

export default class OmniJourney {
  constructor (context, options = {}) { this.ctx = context; this.o = options; this.win = options.win || (typeof window !== 'undefined' ? window : null); this.steps = []; this._h = []; this.busy = false }
  _emit (name, detail) { try { this.win && this.win.dispatchEvent(new CustomEvent(name, { detail })) } catch (_) { /* no events in a bare test */ } }
  _save () { if (this.o.store) this.o.store.save({ v: 1, steps: this.steps }) }
  get () { return { steps: [...this.steps], busy: this.busy, canSkip: this.canSkip(), here: this._here() } }
  _here () { const c = this.o.context && this.o.context(); const g = c && c.get && c.get(); return g ? g.id : null }
  level () { return this.o.level ? this.o.level() : 0 }
  has (s) { return this.steps.includes(s) }
  /** Steps are kept in journey order, once each. */
  mark (s) { if (!JOURNEY.includes(s) || this.has(s)) return false; this.steps = JOURNEY.filter(x => x === s || this.has(x)); this._save(); this._emit('omni:journey-changed', this.get()); return true }
  /** A Member who has already met the CEO may go straight to Omnimus. */
  canSkip () { return this.level() >= 2 && this.has('ceo') }
  /** The first target to lock on a floor (the rings start on the next step of the way). */
  next (floorId) { return nextTarget(floorId, this.steps) }

  init () {
    const r = this.o.store && this.o.store.load(); if (r && r.v === 1 && Array.isArray(r.steps)) this.steps = JOURNEY.filter(s => r.steps.includes(s))
    const on = (n, f) => { if (this.win) { this.win.addEventListener(n, f); this._h.push([n, f]) } }
    on('omni:walk-done', (e) => { const d = e.detail || {}; if (d.ok && d.id) this.arrive(d.id) })
    on('omni:tooth-connected', (e) => { const d = e.detail || {}; if (d.id) this.arrive(d.id, true) })
    on('omni:ceo-action', (e) => this._ceoAction((e.detail || {}).action))
    on('omni:forgotten', () => { this.steps = []; if (this.o.store) this.o.store.clear(); this._emit('omni:journey-changed', this.get()) })
  }
  onResize () {}
  update () {}
  destroy () { for (const [n, f] of this._h) this.win && this.win.removeEventListener(n, f); this._h = [] }

  /** Something was reached (walked to, or connected to). What happens depends on where you are. */
  arrive (id, viaConnect = false) {
    const here = this._here(), floor = this.o.floor && this.o.floor()
    if (this.busy) return
    if (here === 'lobby' && id === 'citydoor') { const ctx = this.o.context && this.o.context(); if (!(ctx && ctx.guestOnly)) this.ride('omnicity').then((r) => { if (r && !r.ok) this._emit('omni:walk-refused', { error: r.error || 'you cannot go outside yet' }) }); return }   // V338: the door leads out to OmniCity (a fade)
    if (here === 'lobby' && /^elevator/.test(id)) { if (this.level() >= 2) this.ride('workstation'); return }
    if (here === 'workstation') {
      if (id === 'floor3') { this.mark('workstation'); if (floor && floor.lock) floor.lock('ceotop') }   // V333: floor 3 is yours
      else if (id === 'ceotop') { const c = this.o.ceo && this.o.ceo(); if (c) c.open(); this.mark('ceo') }   // (open first: the first time he introduces himself)   // V335: the CEO talks in his sphere
      else if (id === 'liftback') this.ride('lobby')
    } else if (here === 'omnicity') {   // V339: the panels do the work (landing on the OmniStarCorp door panel rides you back in)
    } else if (here === 'ceo') {
      if (id === 'ceo') { const c = this.o.ceo && this.o.ceo(); if (c) c.open() }
      else if (id === 'omnidoor') { this.mark('ceo'); this.ride('omnimus') }
      else if (id === 'ceoback') this.ride('workstation')
    }
  }

  _ceoAction (a) {
    const floor = this.o.floor && this.o.floor()
    if (a === 'mark') this.mark('ceo')
    else if (a === 'walk:omnimus') { this.mark('ceo'); if (this._here() === 'workstation') this.ride('omnimus'); else if (floor && floor.go) floor.go('omnidoor') }   // V335: the door is in the sphere
    else if (a === 'walk:back') { if (this._here() === 'workstation') { if (floor && floor.leaveSphere) floor.leaveSphere() } else if (floor && floor.go) floor.go('ceoback') }
  }

  /** Fade, then go to a place. Resolves with the result of the move. */
  ride (id) {
    const ctx = this.o.context && this.o.context(); if (!ctx || this.busy) return Promise.resolve({ ok: false, error: 'busy' })
    if (id === 'omnimus') this.mark('omnimus')
    this.busy = true; this._emit('omni:ride', { to: id })
    let result = null; const fade = this.o.fade && this.o.fade()
    const move = () => { result = ctx.go(id) }
    const done = () => { this.busy = false; this._emit('omni:ride-done', { to: id, ok: !!(result && result.ok) }); return result }
    return (fade ? fade.run(move) : Promise.resolve(move())).then(done, done)
  }
  /** V336: disconnect from Omnimus (the ribbon's OmniStar tab): back to the tower, at your own desk. */
  disconnect () {
    if (this._here() !== 'omnimus') return { ok: false, error: 'You are not connected to Omnimus' }
    this.ride('workstation').then((r) => { const A = this.o.atrium && this.o.atrium(); if (r && r.ok && A && A.land) A.land('mydesk') })
    return { ok: true }
  }
  /** Returning Member who has met the CEO: straight to Omnimus. */
  skip () { if (!this.canSkip()) return Promise.resolve({ ok: false, error: this.level() < 2 ? 'a Member badge is needed' : 'meet the CEO once first' }); return this.ride('omnimus') }
  forgetAll () { this.steps = []; if (this.o.store) this.o.store.clear(); this._emit('omni:journey-changed', this.get()) }
}
