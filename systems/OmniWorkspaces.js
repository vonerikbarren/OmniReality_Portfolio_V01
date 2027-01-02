/**
 * systems/OmniWorkspaces.js (V346) - workspaces: whole desktops with a primary, snapshots and merge. SERVICES.workspaces. Rules: utils/OmniWorkspacesModel.js.
 * The current workspace's scenes ARE the scene manager's scenes (SERVICES.scenes): opening a workspace loads its scenes there, and saving a scene writes back.
 * Demo workspaces never change: a scene saved while one is open is put back, with a message. Kept on this device (options.store).
 * Z panel modes: layers (the dome's own stacked panels), states (step through this workspace's snapshots) and workspaces (step through workspaces).
 * Events: 'omni:workspaces-changed'. Standard module contract: constructor(context, options) / init / update / destroy / onResize.
 */
import * as M from '../utils/OmniWorkspacesModel.js'

export default class OmniWorkspaces {
  constructor (context, options = {}) { this.ctx = context; this.o = options; this.S = options.services || {}; this.win = options.win || (typeof window !== 'undefined' ? window : null); this.state = M.emptyState(); this._busy = false; this._h = [] }
  init () {
    const saved = this.o.store && this.o.store.load()
    if (saved) this.state = M.normalize(saved)
    else { const sc = this.S.scenes && this.S.scenes.exportState ? this.S.scenes.exportState() : null; this.state = M.emptyState(sc) }
    this._apply()
    if (this.win) {
      const on = (n, f) => { this.win.addEventListener(n, f); this._h.push([n, f]) }
      on('omni:scenes-changed', (e) => { if (this._busy || (e.detail && e.detail.reset)) return; this._fromScenes() })
      on('omni:forgotten', () => { this.state = M.emptyState(); if (this.o.store) this.o.store.clear(); this._busy = true; try { if (this.S.scenes && this.S.scenes.loadState) this.S.scenes.loadState(this.state.spaces.main.scenes) } finally { this._busy = false } this._emit({ reset: true }) })
    }
  }
  onResize () {}
  update () {}
  destroy () { for (const [n, f] of this._h) this.win && this.win.removeEventListener(n, f); this._h = [] }
  _emit (d) { try { this.win && this.win.dispatchEvent(new CustomEvent('omni:workspaces-changed', { detail: d || {} })) } catch (_) { /* bare test */ } }
  _keep (state, extra) { this.state = state; if (this.o.store) this.o.store.save(state); this._emit({ current: state.current, ...extra }) }
  _apply () { const w = this.state.spaces[this.state.current]; if (!w || !this.S.scenes || !this.S.scenes.loadState) return; this._busy = true; try { this.S.scenes.loadState(w.scenes) } finally { this._busy = false } }
  _fromScenes () {
    const w = this.state.spaces[this.state.current], sc = this.S.scenes && this.S.scenes.exportState ? this.S.scenes.exportState() : null; if (!w || !sc) return
    if (w.demo) { this._apply(); this._say('A demo workspace does not change. Merge a copy into your own workspace first.'); return }
    const r = M.setScenes(this.state, w.id, sc); if (r.ok) this._keep(r.state)
  }
  _say (t) { try { this.win && this.win.dispatchEvent(new CustomEvent('omni:notify-push', { detail: { text: t } })) } catch (_) { /* none */ } }
  get () {
    const s = this.state; return { current: s.current, primary: s.primary, zmode: s.zmode, spaces: M.listOf(s).map(w => ({ id: w.id, title: w.title, demo: w.demo, primary: w.id === s.primary, scenes: Object.keys(w.scenes.scenes).length, snaps: w.snaps.map(x => ({ n: x.n, label: x.label })), merged: [...w.merged], line: M.describe(s, w) })) }
  }
  _do (r, extra) { if (!r.ok) return r; this._keep(r.state, extra); return r }
  create (name) { const r = M.create(this.state, name); if (!r.ok) return r; this._keep(r.state); this._apply(); return { ok: true, id: r.space.id, title: r.space.title } }
  open (id) { const r = M.choose(this.state, id); if (!r.ok) return r; this._keep(r.state); this._apply(); return { ok: true, id: r.space.id, title: r.space.title } }
  setPrimary (id) { return this._do(M.setPrimary(this.state, id)) }
  remove (id) { return this._do(M.remove(this.state, id)) }
  snapshot (label) { const r = M.snapshot(this.state, this.state.current, label); if (!r.ok) return r; this._keep(r.state); return { ok: true, n: r.n } }
  restore (n) { const r = M.restore(this.state, this.state.current, n); if (!r.ok) return r; this._keep(r.state); this._apply(); return { ok: true, restored: r.restored, returned: r.returned } }
  plan (from, into) { return M.plan(this.state, from, into || this.state.current) }
  merge (from, into, confirm) { const r = M.merge(this.state, from, into || this.state.current, confirm); if (!r.ok) return r; this._keep(r.state); this._apply(); return { ok: true, plan: r.plan } }
  resolve (ref) { return M.resolve(this.state, ref) }
  setZMode (mode) { return this._do(M.setZMode(this.state, mode)) }
  /** What a Z button does in the current mode. dir 1 or -1. */
  zStep (dir) {
    const s = this.state
    if (s.zmode === 'layers') { const D = this.S.dome; if (!D || !D.cycle) return { ok: false, error: 'the dome is not running' }; return D.cycle(dir) }
    const ch = M.zChoices(s, s.zmode); if (!ch.length) return { ok: false, error: s.zmode === 'states' ? 'this workspace has no snapshots yet (take one first)' : 'no workspaces' }
    const at = s.zmode === 'workspaces' ? s.current : null, pick = M.zStep(ch, at, dir)
    return s.zmode === 'workspaces' ? this.open(pick.id) : this.restore(Number(pick.id))
  }
}
