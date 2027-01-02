/**
 * systems/OmniDome.js (V334) - the state of your OmniDome. SERVICES.dome. The rules are in utils/OmniDomeModel.js; this keeps the one current
 * dome, saves it on this device (store { load, save, clear }), and says when it changes ('omni:dome-changed' { dome }) or when you sit down
 * or get up ('omni:dome-sit' { sitting }). "Sitting" means you are at your desk: only then does the dome exist around you (OmniDomeView).
 * Standard module contract. No three.js import.   options: store, win
 */
import * as D from '../utils/OmniDomeModel.js'

export default class OmniDome {
  constructor (context, options = {}) { this.ctx = context; this.o = options; this.win = options.win || (typeof window !== 'undefined' ? window : null); this.dome = D.defaultDome(); this.sitting = false; this._h = [] }
  _emit (n, d) { try { this.win && this.win.dispatchEvent(new CustomEvent(n, { detail: d })) } catch (_) { /* bare test */ } }
  init () {
    const r = this.o.store && this.o.store.load(); if (r) this.dome = D.normalize(r)
    if (!this.win) return
    const on = (n, f) => { this.win.addEventListener(n, f); this._h.push([n, f]) }
    on('omni:context-changed', (e) => { if (!(e.detail && e.detail.id === 'workstation')) this.sit(false) })
    on('omni:forgotten', () => { this.dome = D.defaultDome(); if (this.o.store) this.o.store.clear(); this._emit('omni:dome-changed', { dome: this.dome, reset: true }) })
  }
  onResize () {}
  update () {}
  destroy () { for (const [n, f] of this._h) this.win && this.win.removeEventListener(n, f); this._h = [] }
  get () { return this.dome }
  panels () { return D.list(this.dome) }
  _apply (r) { if (!r.ok) return r; this.dome = r.dome; if (this.o.store) this.o.store.save(this.dome); this._emit('omni:dome-changed', { dome: this.dome }); return r }
  sit (on) { on = !!on; if (on === this.sitting) return; this.sitting = on; this._emit('omni:dome-sit', { sitting: on }) }
  spin (steps) { return this._apply(D.spin(this.dome, steps)) }
  setCarryOn (on) { return this._apply({ ok: true, dome: D.setCarry(this.dome, on) }) }
  setCols (n) { return this._apply(D.setCols(this.dome, n)) }
  setPanel (addr, p) { return this._apply(D.setPanel(this.dome, addr, p)) }
  clearPanel (addr) { return this._apply(D.clearPanel(this.dome, addr)) }
  setRowMode (r, m) { return this._apply(D.setRowMode(this.dome, r, m)) }
  /** Build the next row outward (dir 1 above, -1 below), or when asked to shrink remove the outermost. */
  growRow (dir) {
    const rows = Object.keys(this.dome.rows).map(Number), r = dir > 0 ? Math.max(...rows) + 1 : Math.min(...rows) - 1
    return this._apply(D.addRow(this.dome, dir > 0 ? Math.max(r, 1) : Math.min(r, -1)))
  }
  shrinkRow (dir) { const rows = Object.keys(this.dome.rows).map(Number), r = dir > 0 ? Math.max(...rows) : Math.min(...rows); return this._apply(D.removeRow(this.dome, r)) }
  setFace (addr, face) { return this._apply(D.setFace(this.dome, addr, face)) }
  setNote (addr, text, title) { return this._apply(D.setNote(this.dome, addr, text, title)) }
  /** Make a new note panel in the first free front slot (the ring grows to eight columns if the four are taken). { ok, addr } */
  addNote (text = '', title = 'My note', face = 'in') {
    let a = D.firstFree(this.dome, 0); if (!a && this.dome.cols < 8) { const c = this.setCols(8); if (!c.ok) return c; a = D.firstFree(this.dome, 0) }
    if (!a) return { ok: false, error: 'no free slot in the front row: clear a panel first' }
    const r = this.setPanel(a, { space: 'note', view: 'notes', title, kind: 'note', face, text }); return r.ok ? { ok: true, addr: a, dome: this.dome } : r
  }
  /** V343: put a whole saved dome back (a scene is opened). */
  load (dome) { return this._apply({ ok: true, dome: D.normalize(dome) }) }
  /** V343: bring the next (dir 1) or previous (dir -1) panel of the stack in front of you to the front. */
  cycle (dir = 1) { return this._apply(D.cycleFront(this.dome, dir)) }
  /** V343: a new note panel one layer behind the front panel of the column that faces you. { ok, addr } */
  addBehind (text = '', title = 'Behind note', face = 'in') {
    const a = D.firstFreeBehind(this.dome, 0); if (!a) return { ok: false, error: 'no free layer behind the panel in front of you (it needs a panel in front, and at most ' + D.LIMITS.layers + ' layers)' }
    const r = this.setPanel(a, { space: 'note', view: 'notes', title, kind: 'note', face, text }); return r.ok ? { ok: true, addr: a, dome: this.dome } : r
  }
  reset () { this.dome = D.defaultDome(); if (this.o.store) this.o.store.clear(); this._emit('omni:dome-changed', { dome: this.dome, reset: true }); return { ok: true, dome: this.dome } }
}
