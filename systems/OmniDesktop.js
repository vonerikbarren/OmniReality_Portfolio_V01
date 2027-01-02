/**
 * systems/OmniDesktop.js (V347) - your desktop's edit mode, undo history and orb style. SERVICES.desktop. Rules: utils/OmniDesktopModel.js.
 * Every change to the dome (SERVICES.dome, including opening a scene) is remembered, so undo and redo always work (50 steps). Edit mode is needed to
 * move or swap panels and restyle the orb. The orb style is kept on this device (options.store).
 * Events in: 'omni:dome-changed'. Events out: 'omni:desktop-changed' { edit, orb, canUndo, canRedo }.
 * Standard module contract: constructor(context, options) / init / update / destroy / onResize.
 */
import * as M from '../utils/OmniDesktopModel.js'

export default class OmniDesktop {
  constructor (context, options = {}) { this.ctx = context; this.o = options; this.S = options.services || {}; this.win = options.win || (typeof window !== 'undefined' ? window : null); this.edit = false; this.orb = M.defaultOrb(); this.h = M.emptyHistory(); this._last = null; this._busy = false; this._hh = [] }
  init () {
    const r = this.o.store && this.o.store.load(); if (r) this.orb = M.cleanOrb(r)
    this._last = this.S.dome ? this.S.dome.get() : null
    if (!this.win) return
    const on = (n, f) => { this.win.addEventListener(n, f); this._hh.push([n, f]) }
    on('omni:dome-changed', (e) => {
      const d = e.detail && e.detail.dome; if (!d) return
      if (this._busy) { this._last = d; return }
      if (e.detail.reset) { this.h = M.emptyHistory(); this._last = d; this._emit(); return }
      if (this._last) this.h = M.record(this.h, this._last); this._last = d; this._emit()
    })
    on('omni:forgotten', () => { this.orb = M.defaultOrb(); this.edit = false; this.h = M.emptyHistory(); if (this.o.store) this.o.store.clear(); this._emit() })
  }
  onResize () {}
  update () {}
  destroy () { for (const [n, f] of this._hh) this.win && this.win.removeEventListener(n, f); this._hh = [] }
  get () { return { edit: this.edit, orb: { ...this.orb }, canUndo: this.h.past.length > 0, canRedo: this.h.future.length > 0, undoSteps: this.h.past.length, redoSteps: this.h.future.length, locked: [...M.LOCKED], editable: [...M.EDITABLE] } }
  _emit () { try { this.win && this.win.dispatchEvent(new CustomEvent('omni:desktop-changed', { detail: this.get() })) } catch (_) { /* bare test */ } }
  _save () { if (this.o.store) this.o.store.save(this.orb) }
  setEdit (on) { this.edit = !!on; this._emit(); return { ok: true, edit: this.edit } }
  _needEdit () { return this.edit ? null : { ok: false, error: 'turn Edit on first (Omni Desktop edit mode(on))' } }
  _put (dome) { const D = this.S.dome; if (!D || !D.load) return { ok: false, error: 'the dome is not running' }; this._busy = true; try { D.load(dome) } finally { this._busy = false } this._last = D.get(); return { ok: true } }
  undo () { const D = this.S.dome; if (!D) return { ok: false, error: 'the dome is not running' }; const r = M.undo(this.h, D.get()); if (!r.ok) return r; this.h = r.history; const p = this._put(r.dome); this._emit(); return p }
  redo () { const D = this.S.dome; if (!D) return { ok: false, error: 'the dome is not running' }; const r = M.redo(this.h, D.get()); if (!r.ok) return r; this.h = r.history; const p = this._put(r.dome); this._emit(); return p }
  /** Move a panel to an empty slot, or swap two panels. Needs edit mode; can be undone. */
  move (from, to) {
    const n = this._needEdit(); if (n) return n; const D = this.S.dome; if (!D) return { ok: false, error: 'the dome is not running' }
    const r = M.moveOrSwap(D.get(), from, to); if (!r.ok) return r; D.load(r.dome); return { ok: true, swapped: r.swapped }
  }
  setOrb (patch) { const n = this._needEdit(); if (n) return n; const r = M.setOrb(this.orb, patch); if (!r.ok) return r; this.orb = r.orb; this._save(); this._emit(); return { ok: true, orb: { ...this.orb } } }
  cycleStyle () { return this.setOrb({ color: M.nextColor(this.orb.color) }) }
}
