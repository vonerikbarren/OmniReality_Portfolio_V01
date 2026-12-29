/**
 * systems/OmniTooth.js (V327) - the pad's receiver. SERVICES.tooth. Rules live in utils/OmniToothModel.js.
 *
 * Once a second it measures the distance from you to every emitter (a handful of numbers, no scene work), keeps the list, and when what the
 * pad should say changes it announces 'omni:tooth-changed' { head, list, level } and gives the short sound and vibration for the new state.
 * Sound and vibration fire only on a change, never on every scan. Sound is off if localStorage 'omni:tooth-sound' is 'off'.
 * connect(id): green connects (blue), amber is refused (red, with the reason); red clears when you walk out of range.
 *
 * Standard module contract (constructor(context, options) / init / update(delta SECONDS) / destroy / onResize). No three.js import.
 *   options.emitters   [{ id, label, type, pos, range, needs }]
 *   options.active     () => boolean   (only the lobby has emitters for now)
 *   options.getPos     () => [x,y,z]   (default: the camera)
 *   options.audio      () => AudioContext|null    options.vibrate  (pattern) => void    options.win
 */
import * as M from '../utils/OmniToothModel.js'

export default class OmniTooth {
  constructor (context, options = {}) {
    this.ctx = context; this.o = options
    this.win = options.win || (typeof window !== 'undefined' ? window : null)
    this.emitters = (options.emitters || []).filter(e => M.checkEmitter(e).length === 0).slice(0, M.LIMITS.maxEmitters)
    this.level = 0; this.connected = new Set(); this.refused = new Set()
    this.list = []; this.head = { state: 'far', id: null, label: '', type: null, count: 0 }
    this.lockedId = null; this._t = M.LIMITS.scanEvery; this._ac = null; this.muted = false
  }

  init () {}
  onResize () {}
  destroy () { this.connected.clear(); this.refused.clear(); try { this._ac && this._ac.close && this._ac.close() } catch (_) { /* nothing to close */ } this._ac = null }

  _active () { return this.o.active ? !!this.o.active() : true }
  _pos () { if (this.o.getPos) return this.o.getPos(); const p = this.ctx.camera.position; return [p.x, p.y, p.z] }
  _emit (name, detail) { try { this.win && this.win.dispatchEvent(new CustomEvent(name, { detail })) } catch (_) { /* no events in a bare test */ } }
  _soundOn () { if (this.muted) return false; try { return !(this.win && this.win.localStorage && this.win.localStorage.getItem('omni:tooth-sound') === 'off') } catch (_) { return true } }

  setLevel (n) {
    this.level = Number.isFinite(n) ? Math.max(0, Math.min(2, Math.floor(n))) : 0; this.refused.clear(); this.scan()
    this._emit('omni:tooth-changed', { head: this.head, list: this.list, level: this.level })   // V329: a new badge repaints the pad even when the headline did not change
  }
  /** V332: a floor above the lobby has its own things to sense. resetEmitters() brings the lobby's back. */
  setEmitters (list) {
    if (!this._homeEmitters) this._homeEmitters = this.emitters
    this.emitters = (list || []).filter(e => M.checkEmitter(e).length === 0).slice(0, M.LIMITS.maxEmitters); this.connected.clear(); this.refused.clear(); this.lockedId = null; this.scan()
  }
  resetEmitters () { if (this._homeEmitters) { this.emitters = this._homeEmitters; this._homeEmitters = null; this.connected.clear(); this.refused.clear(); this.lockedId = null; this.scan() } }
  setLocked (id) { this.lockedId = id || null; this.scan() }
  get () { return { head: this.head, list: this.list, level: this.level, connected: [...this.connected] } }

  update (delta) {
    this._t += Math.min(0.5, Math.max(0, Number.isFinite(delta) ? delta : 0))
    if (this._t >= M.LIMITS.scanEvery) { this._t = 0; this.scan() }
  }

  /** Measure now. Returns the new headline. */
  scan () {
    const old = this.head
    if (!this._active()) { this.list = []; this.connected.clear(); this.refused.clear(); this.head = { state: 'far', id: null, label: '', type: null, count: 0 } }
    else {
      const pos = this._pos()
      const full = this.emitters.map(e => ({ e, st: M.stateOf(e, pos, this.level, null, null) }))
      for (const { e, st } of full) if (st === 'far') { this.connected.delete(e.id); this.refused.delete(e.id) }   // walking away drops a connection and forgets a refusal
      this.list = M.scan(this.emitters, pos, this.level, this.connected, this.refused)
      this.head = M.headline(this.list, this.lockedId)
    }
    if (M.changed(old, this.head)) { this._cue(this.head.state); this._emit('omni:tooth-changed', { head: this.head, list: this.list, level: this.level }) }
    return this.head
  }

  /** Try to connect to an emitter in range. */
  connect (id) {
    const e = this.emitters.find(x => x.id === id)
    if (!e) return { ok: false, reason: 'unknown', error: 'there is no "' + String(id).slice(0, 20) + '" to connect to' }
    const st = M.stateOf(e, this._pos(), this.level, this.connected, this.refused)
    if (st === 'far') return { ok: false, reason: 'range', error: e.label + ' is out of range' }
    if (st === 'blue') return { ok: true, state: 'blue', already: true }
    if (this.level < e.needs) { this.refused.add(id); this.scan(); this._emit('omni:tooth-refused', { id, error: M.whyNot(e, this.level) }); return { ok: false, reason: 'badge', error: M.whyNot(e, this.level) } }
    this.refused.delete(id); this.connected.add(id); this.scan()
    this._emit('omni:tooth-connected', { id, label: e.label, type: e.type })
    return { ok: true, state: 'blue' }
  }
  disconnect (id) { const had = this.connected.delete(id); this.scan(); return had }

  _cue (state) {
    const look = M.lookOf(state)
    try { if (look.buzz.length && this.o.vibrate) this.o.vibrate(look.buzz) } catch (_) { /* no vibration here */ }
    if (!look.tones.length || !this._soundOn()) return
    try {
      const ac = this._ac || (this._ac = this.o.audio ? this.o.audio() : null); if (!ac || ac.state === 'closed') return
      if (ac.state === 'suspended' && ac.resume) ac.resume()
      let t = ac.currentTime + 0.01
      for (const [hz, sec] of look.tones) {
        const osc = ac.createOscillator(), g = ac.createGain()
        osc.type = 'sine'; osc.frequency.value = hz
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.06, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + sec)
        osc.connect(g); g.connect(ac.destination); osc.start(t); osc.stop(t + sec + 0.02); t += sec
      }
    } catch (_) { /* sound is a bonus */ }
  }
}
