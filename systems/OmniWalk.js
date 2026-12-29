/**
 * systems/OmniWalk.js (V326) - Take Me There, walking. SERVICES.walk.
 *
 * In places whose travel style is "walk" (the lobby) Take Me There follows a path along the floor instead of gliding in a straight line:
 * the route comes from utils/OmniRouteModel.js, the camera keeps eye height, turns along the path, and at the end turns to face the target.
 * Touching the screen, scrolling or pressing a move key stops it where you are. Reduce motion: you arrive at once. Never moves the camera
 * unless asked: nothing here starts by itself.
 *
 * Standard module contract (constructor(context, options) / init / update(delta SECONDS) / destroy / onResize). No three.js import: only
 * camera.position.set and camera.lookAt are used, so it runs in Node tests with a stand-in camera.
 *   options.graph      a graph from makeGraph (default: the lobby)
 *   options.targets    [{ id, label, pos:[x,y,z], stand }]
 *   options.gatesOpen  () => boolean   (the badge opens them; false until V329)
 *   options.orbit      () => orbit module or null   (paused while walking, aimed ahead at the end)
 *   options.win        the window (events, input); default window
 */
import * as R from '../utils/OmniRouteModel.js'

export const EYE = 2.5

export default class OmniWalk {
  constructor (context, options = {}) {
    this.ctx = context
    this.o = options
    this.win = options.win || (typeof window !== 'undefined' ? window : null)
    this.state = { walking: false, target: null, t: 0, dur: 0, plan: null, yaw: 0, reduced: false }
    this._stopKeys = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyQ', 'KeyE', 'KeyR', 'KeyF', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Escape', 'KeyC'])
    this._stop = () => this.stop('you touched the screen')
    this._onKey = (e) => { if (this._stopKeys.has(e.code)) this.stop('you pressed a key') }
  }

  init () { /* nothing to build: listeners are added only while walking */ }
  onResize () {}
  destroy () { this._unlisten(); this.state.walking = false }

  get () { const s = this.state; return { walking: s.walking, target: s.target ? s.target.id : null, progress: s.dur ? Math.min(1, s.t / s.dur) : 0 } }

  /** V332: another place (a floor above the lobby) brings its own map and targets; resetPlace() goes back to the lobby's. */
  setPlace (place) { if (!this._home) this._home = { graph: this.o.graph, targets: this.o.targets }; if (this.state.walking) this.stop('you moved to another place', true); this.o = { ...this.o, graph: place.graph, targets: place.targets } }
  resetPlace () { if (this._home) { this.o = { ...this.o, graph: this._home.graph, targets: this._home.targets }; this._home = null } }
  _targets () { return this.o.targets || [] }
  _graph () { return this.o.graph }
  _emit (name, detail) { try { this.win && this.win.dispatchEvent(new CustomEvent(name, { detail })) } catch (_) { /* no events in a bare test */ } }
  _reduced () { try { return !!(this.win && this.win.matchMedia && this.win.matchMedia('(prefers-reduced-motion: reduce)').matches) } catch (_) { return false } }

  _listen () {
    const w = this.win; if (!w || this._listening) return
    this._listening = true
    w.addEventListener('keydown', this._onKey); w.addEventListener('wheel', this._stop, { passive: true })
    const el = this.o.element; if (el) { el.addEventListener('pointerdown', this._stop); el.addEventListener('touchstart', this._stop, { passive: true }) }
  }
  _unlisten () {
    const w = this.win; if (!w || !this._listening) return
    this._listening = false
    w.removeEventListener('keydown', this._onKey); w.removeEventListener('wheel', this._stop)
    const el = this.o.element; if (el) { el.removeEventListener('pointerdown', this._stop); el.removeEventListener('touchstart', this._stop) }
  }

  /** Walk to a target id. Returns { ok, duration } or { ok:false, reason, error }. */
  to (id) {
    const tg = this._targets().find(t => t.id === id)
    if (!tg) return { ok: false, reason: 'unknown', error: 'there is no "' + String(id).slice(0, 20) + '" to walk to' }
    const g = this._graph(); if (!g || !g.ok) return { ok: false, reason: 'no map', error: 'this place has no walking map' }
    const cam = this.ctx.camera
    const pl = R.plan(g, { x: cam.position.x, z: cam.position.z }, tg.stand, { gatesOpen: !!(this.o.gatesOpen && this.o.gatesOpen()) })
    if (!pl.ok) return { ok: false, reason: pl.reason, error: pl.reason === 'locked' ? 'the gates are closed: a badge from Reception opens them' : 'there is no way there' }
    if (this.state.walking) this.stop('a new walk started', true)
    const orbit = this.o.orbit && this.o.orbit()
    if (orbit && orbit.disable) orbit.disable()
    this.state = { walking: true, target: tg, t: 0, dur: pl.duration, plan: pl, yaw: Math.atan2(pl.poly.pts[1] ? pl.poly.pts[1][0] - pl.poly.pts[0][0] : 0, pl.poly.pts[1] ? -(pl.poly.pts[1][1] - pl.poly.pts[0][1]) : 1), reduced: this._reduced() }
    this._listen()
    this._emit('omni:walk-start', { id: tg.id, label: tg.label, duration: pl.duration })
    if (this.state.reduced) this._finish(true)
    return { ok: true, duration: pl.duration, via: pl.ids }
  }

  /** Stop where you are. `quiet` is used internally when a new walk replaces the old one. */
  stop (why = 'stopped', quiet = false) {
    if (!this.state.walking) return false
    const tg = this.state.target
    this.state.walking = false; this._unlisten()
    this._giveBackOrbit(null)
    if (!quiet) this._emit('omni:walk-done', { id: tg && tg.id, ok: false, reason: why })
    return true
  }

  /** Hand the camera back: the orbit pivot sits 10 units ahead of where you are looking, so dragging turns your head instead of swinging you around a far point. */
  _giveBackOrbit (fwd) {
    const cam = this.ctx.camera, orbit = this.o.orbit && this.o.orbit(), y = this.state.yaw
    const d = fwd || [Math.sin(y), 0, -Math.cos(y)]
    if (orbit && orbit.controls) orbit.controls.target.set(cam.position.x + d[0] * 10, cam.position.y + d[1] * 10, cam.position.z + d[2] * 10)
    if (orbit && orbit.enable) orbit.enable()
  }

  _finish (instant) {
    const s = this.state, tg = s.target, cam = this.ctx.camera, pts = s.plan.poly.pts, last = pts[pts.length - 1]
    cam.position.set(last[0], EYE, last[1])
    let fwd = null
    if (tg) {
      const ty = Math.min(EYE + 0.6, Math.max(EYE - 0.6, tg.pos[1]))    // face it, with the head only a little up or down
      cam.lookAt(tg.pos[0], ty, tg.pos[2])
      const dx = tg.pos[0] - last[0], dy = ty - EYE, dz = tg.pos[2] - last[1], L = Math.hypot(dx, dy, dz) || 1
      fwd = [dx / L, dy / L, dz / L]
      s.yaw = Math.atan2(dx, -dz)
    }
    s.walking = false; this._unlisten()
    this._giveBackOrbit(fwd)
    this._emit('omni:walk-done', { id: tg && tg.id, ok: true, instant: !!instant })
  }

  update (delta) {
    const s = this.state; if (!s.walking) return
    const dt = Math.min(0.1, Math.max(0, Number.isFinite(delta) ? delta : 0))
    s.t += dt
    const poly = s.plan.poly, d = R.progress(s.t, s.dur) * poly.length, here = R.at(poly, d), cam = this.ctx.camera
    cam.position.set(here.x, EYE, here.z)
    // look where you are going, then settle on the target over the last 25 percent
    const u = s.t / s.dur, face = Math.max(0, Math.min(1, (u - 0.75) / 0.25))
    const ahead = R.at(poly, Math.min(poly.length, d + 3))
    const wantYaw = Math.atan2(ahead.dx || here.dx, -(ahead.dz || here.dz) || 1)
    let diff = wantYaw - s.yaw; while (diff > Math.PI) diff -= 2 * Math.PI; while (diff < -Math.PI) diff += 2 * Math.PI
    s.yaw += diff * Math.min(1, dt * 5)
    let lx = here.x + Math.sin(s.yaw) * 10, lz = here.z - Math.cos(s.yaw) * 10
    if (face > 0 && s.target) { const k = face * face * (3 - 2 * face); lx += (s.target.pos[0] - lx) * k; lz += (s.target.pos[2] - lz) * k }
    cam.lookAt(lx, EYE, lz)
    if (s.t >= s.dur) this._finish(false)
  }
}
