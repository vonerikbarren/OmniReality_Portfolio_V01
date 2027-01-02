/**
 * systems/OmniScenes.js (V343) - the workstation's scene manager. SERVICES.scenes. Rules in utils/OmniScenesModel.js.
 * save(name) keeps the place you are in, your dome and where the camera is; open(name) goes there, puts the dome back and (if saved) the camera.
 * omniDesktop, the default Omnimus scene, is always there. Kept on this device (options.store). Events: 'omni:scenes-changed', 'omni:scene-opened'.
 * Standard module contract: constructor(context, options) / init / update / destroy / onResize.
 */
import * as M from '../utils/OmniScenesModel.js'

export default class OmniScenes {
  constructor (context, options = {}) { this.ctx = context; this.o = options; this.S = options.services || {}; this.win = options.win || (typeof window !== 'undefined' ? window : null); this.state = M.emptyState() }
  init () {
    const r = this.o.store && this.o.store.load(); if (r) this.state = M.normalize(r)
    if (this.win) { this._f = () => { this.state = M.emptyState(); if (this.o.store) this.o.store.clear(); this._emit('omni:scenes-changed', { current: this.state.current, reset: true }) }; this.win.addEventListener('omni:forgotten', this._f) }
  }
  onResize () {}
  update () {}
  destroy () { if (this.win && this._f) this.win.removeEventListener('omni:forgotten', this._f) }
  _emit (n, d) { try { this.win && this.win.dispatchEvent(new CustomEvent(n, { detail: d })) } catch (_) { /* bare test */ } }
  _keep (state) { this.state = state; if (this.o.store) this.o.store.save(state); this._emit('omni:scenes-changed', { current: state.current }) }
  get () { return { current: this.state.current, scenes: M.listOf(this.state).map(s => ({ id: s.id, title: s.title, context: s.context, panels: Object.keys(s.dome.panels).length, pose: !!s.pose, builtin: s.builtin, line: M.describe(s) })) } }
  /** Where the camera is now, or null. */
  _pose () {
    const cam = this.ctx && this.ctx.camera; if (!cam) return null
    const oc = this.S.orbit && this.S.orbit.controls, t = oc && oc.target ? oc.target : null; if (!t) return null
    return { pos: [cam.position.x, cam.position.y, cam.position.z], target: [t.x, t.y, t.z] }
  }
  save (name) {
    const ctx = this.S.context && this.S.context.get(), dome = this.S.dome ? this.S.dome.get() : null
    const r = M.save(this.state, name, { context: ctx && ctx.id, dome, pose: ctx && ctx.id === 'omnimus' ? this._pose() : null })
    if (!r.ok) return r; this._keep(r.state); return { ok: true, id: r.scene.id, title: r.scene.title, isNew: r.isNew }
  }
  open (name) {
    const c = M.choose(this.state, name); if (!c.ok) return c
    const s = c.scene, C = this.S.context
    if (C && C.get().id !== s.context) { const g = C.go(s.context); if (!g.ok) return { ok: false, error: 'cannot go there: ' + g.error } }
    if (this.S.dome && this.S.dome.load) this.S.dome.load(s.dome)
    if (s.pose && this.ctx && this.ctx.camera) { const cam = this.ctx.camera, oc = this.S.orbit && this.S.orbit.controls; cam.position.set(...s.pose.pos); if (oc && oc.target) { oc.target.set(...s.pose.target); if (oc.update) oc.update() } else cam.lookAt(...s.pose.target) }
    this._keep(c.state); this._emit('omni:scene-opened', { id: s.id, title: s.title, context: s.context }); return { ok: true, id: s.id, title: s.title, context: s.context }
  }
  /** V346: the whole scene state (a copy) and a way to swap it, for workspaces. */
  exportState () { return JSON.parse(JSON.stringify(this.state)) }
  loadState (state) { this._keep(M.normalize(state)); return { ok: true } }
  remove (name) { const r = M.remove(this.state, name); if (!r.ok) return r; this._keep(r.state); return { ok: true } }
  reset () { const r = M.resetDefault(this.state); this._keep(r.state); return { ok: true } }
}
