/**
 * systems/OmniDrift.js (V314) - OmniDrifting: LENSES over the OmniSense plane, PERSPECTIVES (whose timeline you read) and the TRAIL of acquired rooms. All rules live in utils/OmniDriftModel.js;
 * this service keeps the state, saves it and tells the OmniSense plane which colour each room gets. A lens never changes a room: it only recolours the tiles while it is on.
 *   SERVICES.drift: get() lens() setLens(name) setDim(on) setRoom(key, {swot,truth,requires,learn}) addActor(name,color) removeActor(id) addEvent({actor,room,hour,text}) removeEvent(id)
 *                   setView({actor,observer,hour,window}) acquire(key) undo() clearTrail() colorFor(key) info() trail() openPanel() closePanel() reset()
 *   Events out: omni:drift-changed { reason }.  Saved in this browser: 'omni:drift:v1'.  The drifter that rides the trail, gates on screen, diving and the guided ride come later (D3 to D6).
 */
import * as D from '../utils/OmniDriftModel.js'
import { SERVICES } from '../utils/OmniExtraKinds.js'
import { openDriftPanel, closeDriftPanel } from '../ui/OmniDriftPanel.js'

export const STORE_KEY = 'omni:drift:v1'
const send = (n, d) => { try { window.dispatchEvent(new CustomEvent(n, { detail: d })) } catch (_) { /* no window */ } }

export default class OmniDrift {
  constructor (context, omniNode = null) { this.ctx = context; this.omniNode = omniNode ?? context?.omniNode ?? null; this._inited = false; this._bound = []; this._s = D.emptyDrift(); this._saveT = 0 }
  init () {
    if (this._inited) return; this._inited = true
    try { const raw = localStorage.getItem(STORE_KEY); if (raw) this._s = D.sanitizeDrift(JSON.parse(raw)) } catch (_) { /* first run or bad value: start empty */ }
    const h = () => this.openPanel(); window.addEventListener('omni:drift-panel', h); this._bound.push(['omni:drift-panel', h])
    SERVICES.drift = this
  }
  update () {}
  onResize () {}
  destroy () { clearTimeout(this._saveT); this._flush(); closeDriftPanel(); for (const [n, f] of this._bound) window.removeEventListener(n, f); this._bound = []; if (SERVICES.drift === this) SERVICES.drift = null; this._inited = false }
  _flush () { try { localStorage.setItem(STORE_KEY, JSON.stringify(this._s)) } catch (_) { /* private mode */ } }
  _apply (r, reason) { if (!r.ok) return r; this._s = r.drift; clearTimeout(this._saveT); this._saveT = setTimeout(() => this._flush(), 300); send('omni:drift-changed', { reason }); return r }

  get () { return D.sanitizeDrift(this._s) }
  lens () { return this._s.lens }
  info () { return D.describe(this._s) }
  trail () { return D.trailText(this._s) }
  colorFor (key) { return this._s.lens === 'off' ? null : D.colorsFor(this._s, [key])[key] }
  setLens (name) { return this._apply(D.setLens(this._s, String(name ?? '').toLowerCase()), 'lens') }
  setDim (on) { return this._apply(D.setDim(this._s, on), 'dim') }
  setRoom (key, patch) { return this._apply(D.setRoom(this._s, String(key ?? ''), patch), 'room') }
  addActor (name, color) { return this._apply(D.addActor(this._s, name, color), 'actor') }
  removeActor (id) { return this._apply(D.removeActor(this._s, String(id ?? '')), 'actor') }
  addEvent (ev) { return this._apply(D.addEvent(this._s, ev), 'event') }
  removeEvent (id) { return this._apply(D.removeEvent(this._s, String(id ?? '')), 'event') }
  setView (patch) { return this._apply(D.setView(this._s, patch), 'view') }
  acquire (key, o = {}) { return this._apply(D.acquire(this._s, String(key ?? ''), { ...o, at: o.at ?? this._s.view.hour }), 'trail') }
  undo () { return this._apply(D.undoTrail(this._s), 'trail') }
  clearTrail () { return this._apply(D.clearTrail(this._s), 'trail') }
  reset () { return this._apply({ ok: true, drift: D.emptyDrift() }, 'reset') }
  openPanel () { openDriftPanel(this); return { ok: true } }
  closePanel () { closeDriftPanel(); return { ok: true } }
}
