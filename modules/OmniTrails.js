/**
 * modules/OmniTrails.js (V343) - the white breathing trails on every floor of the tower. SERVICES.trails. Rules in utils/OmniTrailsModel.js.
 * A path from every pod to the centre, a ring round the spine and a thin stem up to each pod. Drawn only while the tower is. The owner can
 * turn them off (Omni Trails set mode(off)); the choice is kept on this device. Standard module contract.
 */
import * as THREE from 'three'
import * as T from '../utils/OmniTrailsModel.js'
import { ATRIUM } from '../utils/OmniAtriumModel.js'
import { SERVICES } from '../utils/OmniExtraKinds.js'

const KEY = 'omni:trails-v1'
export default class OmniTrails {
  constructor (context) { this.ctx = context; this.group = null; this.on = true; this._geos = []; this._mats = []; this._floors = []; this._t = 0 }
  init () { try { if (localStorage.getItem(KEY) === 'off') this.on = false } catch (e) { /* no storage */ } }
  onResize () {}
  setMode (mode) {
    const m = String(mode || '').toLowerCase(); if (m !== 'on' && m !== 'off') return { ok: false, error: 'mode must be on or off' }
    this.on = m === 'on'; try { localStorage.setItem(KEY, m) } catch (e) { /* no storage */ } return { ok: true, mode: m }
  }
  get () { return { on: this.on, built: !!this.group, floors: this._floors.length } }
  _mat (o) { const m = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, blending: THREE.AdditiveBlending, ...o }); this._mats.push(m); return m }
  _build () {
    const g = new THREE.Group(); g.name = 'OmniTrails'; this.group = g
    for (let f = 1; f <= ATRIUM.floors; f++) {
      const fg = new THREE.Group(); fg.name = 'trail-floor-' + f
      const mk = (width, name, o) => { const r = T.floorRibbon(f, width), geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(r.positions, 3)); geo.setIndex(r.indices); this._geos.push(geo); const m = new THREE.Mesh(geo, this._mat(o)); m.name = name; m.raycast = () => {}; m.renderOrder = 2; fg.add(m); return m }
      const glow = mk(T.TRAIL.glowWidth, 'trail-glow-' + f, { color: 0xbcd8ff, opacity: 0.2 }), core = mk(T.TRAIL.width, 'trail-core-' + f, { color: 0xffffff, opacity: 0.9 })
      const tf = T.trailsFor(f), sp = []; for (const s of tf.stems) sp.push(...s.a, ...s.b)
      const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3)); this._geos.push(sg)
      const sm = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.4, toneMapped: false, depthWrite: false, blending: THREE.AdditiveBlending }); this._mats.push(sm)
      const stems = new THREE.LineSegments(sg, sm); stems.name = 'trail-stems-' + f; stems.raycast = () => {}; fg.add(stems)
      g.add(fg); this._floors.push({ floor: f, glow, core, stems, phase: f * 1.3 })
    }
    this.ctx.scene.add(g)
  }
  update (delta) {
    const at = SERVICES.atrium, show = !!(at && at.visible) && this.on
    if (!show) { if (this.group) this.group.visible = false; return }
    if (!this.group) this._build(); this.group.visible = true
    this._t += Math.min(0.1, Math.max(0, Number.isFinite(delta) ? delta : 0))
    for (const F of this._floors) { const b = T.breath(this._t, F.phase); F.core.material.opacity = 0.35 + 0.6 * b; F.glow.material.opacity = 0.06 + 0.22 * b; F.stems.material.opacity = 0.15 + 0.35 * b }
  }
  destroy () { if (this.group) this.ctx.scene.remove(this.group); this.group = null; this._geos.forEach(g => g.dispose()); this._mats.forEach(m => m.dispose()); this._geos = []; this._mats = []; this._floors = [] }
}
