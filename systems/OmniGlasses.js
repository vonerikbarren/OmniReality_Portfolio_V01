/**
 * systems/OmniGlasses.js (V340) - the OmniGlasses: an AR layer over the street. SERVICES.glasses.
 * On, it draws names over the panels that do something (and a tick on the ones you have visited) and over the named places, on a see-through canvas
 * above the picture. Only in OmniCity. Saved on this device at omni:glasses-v1. Module contract: constructor(context) / init / update(delta) / destroy / onResize.
 */
import * as THREE from 'three'
import { SERVICES } from '../utils/OmniExtraKinds.js'
import * as PM from '../utils/OmniPhoneModel.js'
import * as PN from '../utils/OmniPanelsModel.js'

export default class OmniGlasses {
  constructor (context) { this.ctx = context; this.on = false; this.canvas = null; this._v = new THREE.Vector3(); this._n = 0; this._shown = 0; this._load() }
  init () { this.onResize() }
  _load () { try { this.on = !!(JSON.parse(localStorage.getItem('omni:glasses-v1') || '{}').on) } catch (_) { this.on = false } }
  _save () { try { localStorage.setItem('omni:glasses-v1', JSON.stringify({ on: this.on })) } catch (_) {} }
  get () { return { on: this.on, labels: this._shown } }
  set (on) { this.on = !!on; this._save(); if (!this.on) this._clear(); window.dispatchEvent(new CustomEvent('omni:glasses-changed', { detail: { on: this.on } })); return this.on }
  _make () {
    if (this.canvas) return
    const c = document.createElement('canvas'); c.id = 'omni-glasses'; c.setAttribute('aria-hidden', 'true'); c.style.cssText = 'position:fixed;left:0;top:0;width:100vw;height:100vh;pointer-events:none;z-index:30'
    document.body.appendChild(c); this.canvas = c; this.g = c.getContext('2d'); this.onResize()
  }
  onResize () { const c = this.canvas; if (!c) return; const dpr = Math.min(2, window.devicePixelRatio || 1); c.width = Math.round(window.innerWidth * dpr); c.height = Math.round(window.innerHeight * dpr); this._dpr = dpr }
  _clear () { if (this.g && this.canvas) this.g.clearRect(0, 0, this.canvas.width, this.canvas.height); this._shown = 0 }
  _project (x, y, z) {
    const cam = this.ctx.camera, v = this._v.set(x, y, z).project(cam); if (v.z > 1 || v.z < -1) return null
    return [(v.x * 0.5 + 0.5) * window.innerWidth, (-v.y * 0.5 + 0.5) * window.innerHeight]
  }
  update () {
    const city = SERVICES.city, show = this.on && city && city.visible
    if (!show) { if (this.canvas && this._shown) this._clear(); if (this.canvas) this.canvas.style.display = 'none'; return }
    this._make(); this.canvas.style.display = 'block'
    if ((this._n++ & 1) === 1) return   // every second frame is plenty
    const g = this.g, cam = this.ctx.camera, k = this._dpr; g.setTransform(k, 0, 0, k, 0, 0); g.clearRect(0, 0, window.innerWidth, window.innerHeight)
    g.font = '12px "Courier New", monospace'; g.textAlign = 'center'; g.textBaseline = 'middle'
    let shown = 0
    for (const { p, dist } of PM.glassPanels(cam.position.x, cam.position.z)) {
      const s = this._project(p.x, PN.panelY(p) + 3.2, p.z); if (!s) continue
      const look = { color: PN.colorOf(p) }, col = '#' + look.color.toString(16).padStart(6, '0'), seen = city.visited.has(p.key), a = Math.max(0.25, 1 - dist / PM.GLASS.radius)
      const named = p.id && !p.id.includes(':') && p.type !== 'empty', txt = (named ? p.label : look.name) + (seen ? ' \u2713' : ''), w2 = g.measureText(txt).width + 14
      g.globalAlpha = a; g.fillStyle = 'rgba(10,14,28,0.7)'; g.fillRect(s[0] - w2 / 2, s[1] - 9, w2, 18); g.strokeStyle = col; g.lineWidth = 1.5; g.strokeRect(s[0] - w2 / 2, s[1] - 9, w2, 18); g.fillStyle = col; g.fillText(txt, s[0], s[1]); shown++
    }
    g.globalAlpha = 1
    for (const t of PM.glassTargets(cam.position.x, cam.position.y, cam.position.z)) {
      const s = this._project(t.pos[0], t.pos[1] + (t.id === 'overlook' ? 0 : 14), t.pos[2]); if (!s) continue
      const txt = t.label + '  ' + PM.fmtDist(t.dist), w = g.measureText(txt).width + 16; g.fillStyle = 'rgba(40,30,8,0.78)'; g.fillRect(s[0] - w / 2, s[1] - 11, w, 22); g.strokeStyle = '#d8b45a'; g.lineWidth = 2; g.strokeRect(s[0] - w / 2, s[1] - 11, w, 22); g.fillStyle = '#f6e3a4'; g.fillText(txt, s[0], s[1]); shown++
    }
    this._shown = shown
  }
  destroy () { if (this.canvas) this.canvas.remove(); this.canvas = null }
}
