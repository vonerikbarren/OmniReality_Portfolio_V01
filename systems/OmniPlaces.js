/**
 * systems/OmniPlaces.js (V321) - the PLACES tracker: where you have been in the space, with Back and Forward.
 * Rules and maths: utils/OmniPlacesModel.js. A place is recorded when the camera has settled (held still about 0.8 s) at least 6 units
 * from the place you are standing in, so it does not matter which tool moved you (Take Me There, a map or container goto, a store glide, walking, orbiting).
 *   SERVICES.places: back() forward() goto(n) list() describe() here() clear() get()
 *   Back and Forward fly the camera to the saved pose (the orbit controls are held off during the flight; Esc stops it). Arriving at a saved place adds nothing.
 *   Events in:  omni:places-back, omni:places-forward (the ribbon buttons).  Events out: omni:places-changed { reason }  and omni:notify-info for the buttons.
 *   Session only: the history is not saved in this browser (a scene-file slot may come later). It is separate from the scene's undo stack.
 */
import * as THREE from 'three'
import gsap from 'gsap'
import * as M from '../utils/OmniPlacesModel.js'
import { SERVICES } from '../utils/OmniExtraKinds.js'

const send = (n, d) => { try { window.dispatchEvent(new CustomEvent(n, { detail: d })) } catch (_) { /* no window */ } }
const notify = (name, desc) => send('omni:notify-info', { name, desc, holdMs: 2200 })
const SAMPLE_EVERY = 0.1

export default class OmniPlaces {
  constructor (context, omniNode = null) {
    this.ctx = context; this.omniNode = omniNode ?? context?.omniNode ?? null; this._bound = []; this._inited = false
    this._s = M.emptyState(); this._settle = M.settleStart(); this._acc = 0; this._n = 0; this._tw = null; this._oc = null; this._ocWas = false
  }
  init () {
    if (this._inited) return; this._inited = true
    const on = (t, f, tgt = window) => { tgt.addEventListener(t, f); this._bound.push([t, f, tgt]) }
    on('omni:places-back', () => this._button('back')); on('omni:places-forward', () => this._button('forward'))
    on('keydown', (e) => { if (e.key === 'Escape' && this._tw) this._stop() })
    SERVICES.places = this
  }
  destroy () { this._stop(); for (const [t, f, g] of this._bound) g.removeEventListener(t, f); this._bound = []; if (SERVICES.places === this) delete SERVICES.places }
  onResize () {}

  // ── reading the camera ──
  _pose () {
    const cam = this.ctx?.camera; if (!cam) return null
    const oc = SERVICES.orbit?.controls ?? this.ctx?.controls ?? null
    const t = oc?.target ?? new THREE.Vector3().copy(cam.position).add(cam.getWorldDirection(new THREE.Vector3()).multiplyScalar(10))
    return { pos: [cam.position.x, cam.position.y, cam.position.z], target: [t.x, t.y, t.z] }
  }
  /** called every frame with the seconds since the last frame; looks at the camera about ten times a second */
  update (delta) {
    this._acc += Number.isFinite(delta) ? delta : 0; if (this._acc < SAMPLE_EVERY) return
    const dt = this._acc; this._acc = 0
    const pose = this._pose(); if (!pose) return
    const r = M.settleStep(this._settle, pose.pos, dt); this._settle = r.s
    if (!r.settled || this._tw) return
    if (M.shouldRecord(this._s, pose)) {
      this._n++; this._s = M.record(this._s, pose, M.autoLabel(this._n), this._clock())
      send('omni:places-changed', { reason: 'arrive', count: this._s.places.length })
    }
  }
  _clock () { return Math.round((typeof performance !== 'undefined' ? performance.now() : 0)) / 1000 }

  // ── history ──
  get () { return { count: this._s.places.length, index: this._s.index, canBack: M.canBack(this._s), canForward: M.canForward(this._s), flying: !!this._tw } }
  list () { return this._s.places.map((p, i) => ({ n: i + 1, label: p.label, pos: p.pos.slice(), target: p.target.slice(), here: i === this._s.index })) }
  describe () { return M.describe(this._s) }
  here () { return M.current(this._s) }
  clear () { this._s = M.clearHistory(this._s); send('omni:places-changed', { reason: 'clear' }); return { ok: true } }
  back () { return this._go(M.back(this._s), 'You are at your first place. There is nothing further back.') }
  forward () { return this._go(M.forward(this._s), 'You are at your latest place. There is nothing ahead.') }
  goto (n) { return this._go(M.goto(this._s, n), 'There is no place ' + n + '. Omni Places list shows them.') }
  _go (r, none) {
    if (!r.place) return { ok: false, error: none }
    this._s = r.state; this._fly(r.place); send('omni:places-changed', { reason: 'move', index: this._s.index })
    return { ok: true, place: r.place, index: this._s.index + 1 }
  }
  _button (which) {
    const r = which === 'back' ? this.back() : this.forward()
    if (!r.ok) notify(which === 'back' ? 'Back' : 'Forward', r.error)
    else notify(which === 'back' ? 'Back' : 'Forward', (r.place.label || 'Place ' + r.index) + ' (' + r.index + ' of ' + this._s.places.length + ')')
  }

  // ── the flight (the same pattern as the OmniSense views: orbit controls off, tween, controls back on) ──
  _fly (place) {
    const cam = this.ctx?.camera; if (!cam) return
    this._stop()
    const oc = SERVICES.orbit?.controls ?? null
    const toP = new THREE.Vector3(...place.pos), toT = new THREE.Vector3(...place.target)
    const from = cam.position.clone(), fromT = oc ? oc.target.clone() : toT.clone(); const dist = from.distanceTo(toP)
    if (oc) { const reach = toP.distanceTo(toT) * 1.3; if (reach > oc.maxDistance) oc.maxDistance = Math.ceil(reach) }   // otherwise the controls pull the camera back in
    this._oc = oc; this._ocWas = oc ? oc.enabled : false; if (oc) oc.enabled = false
    const p = { t: 0 }
    this._tw = gsap.to(p, {
      t: 1, duration: Math.min(2.2, Math.max(0.6, 0.5 + dist / 120)), ease: 'power2.inOut',
      onUpdate: () => { cam.position.lerpVectors(from, toP, p.t); const t = fromT.clone().lerp(toT, p.t); if (oc) oc.target.copy(t); cam.lookAt(t) },
      onComplete: () => this._land(toP, toT)
    })
  }
  _land (toP, toT) {
    const cam = this.ctx?.camera; this._tw = null
    if (cam) { cam.position.copy(toP); if (this._oc) { this._oc.target.copy(toT); this._oc.enabled = this._ocWas; this._oc.update() } else cam.lookAt(toT) }
    this._oc = null; this._settle = M.settleStart()
  }
  _stop () {
    if (!this._tw) return
    this._tw.kill(); this._tw = null
    if (this._oc) { this._oc.enabled = this._ocWas; try { this._oc.update() } catch (_) { /* gone */ } }
    this._oc = null; this._settle = M.settleStart()
  }
}
