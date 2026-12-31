/**
 * systems/OmniLabAccess.js (V336) - the LabAccess credential. SERVICES.labAccess. Rules: utils/OmniLabAccessModel.js.
 * Watches the dome tutorial (sit, spin, build a row, carry) and, when all four are done, grants LabAccess (Guest): 'omni:labaccess-changed'
 * { access, steps, granted } (granted is true only on the change that earns it). Saved on this device; Forget me wipes it.
 * Standard module contract. No three.js import.   options: store, win
 */
import * as M from '../utils/OmniLabAccessModel.js'

export default class OmniLabAccess {
  constructor (context, options = {}) { this.ctx = context; this.o = options; this.win = options.win || (typeof window !== 'undefined' ? window : null); this.state = M.empty(); this.last = null; this._h = [] }
  _emit (granted) { try { this.win && this.win.dispatchEvent(new CustomEvent('omni:labaccess-changed', { detail: { ...this.get(), granted: !!granted } })) } catch (_) { /* bare test */ } }
  init () {
    const r = this.o.store && this.o.store.load(); if (r) this.state = M.normalize(r)
    if (!this.win) return
    const on = (n, f) => { this.win.addEventListener(n, f); this._h.push([n, f]) }
    on('omni:dome-sit', (e) => { if (e.detail && e.detail.sitting) this.done('sit') })
    on('omni:dome-changed', (e) => { const after = e.detail && e.detail.dome, step = e.detail && e.detail.reset ? null : M.stepOfChange(this.last, after); this.last = after || this.last; if (step) this.done(step) })
    on('omni:forgotten', () => this.reset())
  }
  onResize () {}
  update () {}
  destroy () { for (const [n, f] of this._h) this.win && this.win.removeEventListener(n, f); this._h = [] }
  get () { return { access: M.access(this.state), steps: [...this.state.steps], text: M.TEXT } }
  has () { return M.has(this.state) }
  done (step) {
    const before = M.has(this.state), n = M.mark(this.state, step); if (n === this.state) return false
    this.state = n; if (this.o.store) this.o.store.save(n); this._emit(!before && M.has(n)); return true
  }
  /** Testing and the owner: grant it outright. */
  grant () { M.STEPS.forEach(s => { this.state = M.mark(this.state, s) }); if (this.o.store) this.o.store.save(this.state); this._emit(true) }
  reset () { this.state = M.empty(); if (this.o.store) this.o.store.clear(); this._emit(false) }
}
