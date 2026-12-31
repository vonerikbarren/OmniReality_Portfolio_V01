/**
 * modules/OmniDomeView.js (V334) - draws your OmniDome while you sit at your desk. SERVICES.domeView.
 *
 * A ring of curved panels (slices of a cylinder) round your seat, rows above and below, layers behind the front pane, spun by whole columns
 * (it turns smoothly). Empty slots in rows you built show as a faint ghost. Anchored: the dome stays at your desk. Carry: it follows the camera
 * wherever you fly in the tower, facing the way you were looking when you turned it on. Only the front pane is meant to be live (later); the
 * others show a label. Standard module contract.   Needs SERVICES.dome.
 */
import * as THREE from 'three'
import * as D from '../utils/OmniDomeModel.js'
import { USER_POD } from '../utils/OmniAtriumModel.js'
import { faceSpine } from '../utils/OmniPodsModel.js'
import { SERVICES } from '../utils/OmniExtraKinds.js'

const heading = (cam) => { const v = new THREE.Vector3(); cam.getWorldDirection(v); return Math.atan2(v.x, v.z) }
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a))

export default class OmniDomeView {
  constructor (context) { this.ctx = context; this.group = null; this.visible = false; this._geos = []; this._mats = []; this._tex = []; this.fwd = faceSpine(USER_POD.x, USER_POD.z); this.rot = 0; this._h = [] }
  init () {
    const on = (n, f) => { window.addEventListener(n, f); this._h.push([n, f]) }
    on('omni:dome-changed', () => { const c = this._dome().carry; if (c && !this._carry) this.faceCamera(); this._carry = c; if (this.visible) this._build() }); on('omni:dome-sit', (e) => this._sit(!!(e.detail && e.detail.sitting)))
  }
  onResize () {}
  _dome () { return SERVICES.dome ? SERVICES.dome.get() : D.defaultDome() }
  _sit (on) {
    if (on) {
      this.fwd = faceSpine(USER_POD.x, USER_POD.z)
      if (!this.group) { this.group = new THREE.Group(); this.group.name = 'OmniDome'; this.group.position.set(USER_POD.x, USER_POD.y, USER_POD.z); this.ctx.scene.add(this.group) }
      this.group.visible = true; this.visible = true; this._build(); this.rot = this._target()
    } else if (this.group) { this.visible = false; this.group.visible = false }
  }
  _target () { const d = this._dome(); return this.fwd - d.yaw * (Math.PI * 2 / d.cols) }
  /** Turn the carried dome to face the way the camera faces (called when carry goes on). */
  faceCamera () { this.fwd = heading(this.ctx.camera) }
  _clear () { if (!this.group) return; for (const c of [...this.group.children]) this.group.remove(c); this._geos.forEach(g => g.dispose()); this._mats.forEach(m => m.dispose()); this._tex.forEach(t => t.dispose()); this._geos = []; this._mats = []; this._tex = [] }
  _label (p, front) {
    const c = document.createElement('canvas'); c.width = 256; c.height = 128; const g = c.getContext('2d'), note = p.kind === 'note'
    g.fillStyle = note ? '#2a2a1c' : '#1b2236'; g.fillRect(0, 0, 256, 128); g.strokeStyle = front ? '#d8b45a' : note ? '#8a8350' : '#5b6a9a'; g.lineWidth = 6; g.strokeRect(3, 3, 250, 122)
    g.fillStyle = '#f4f1e8'; g.textAlign = 'center'; g.font = '700 ' + (note ? 18 : 26) + 'px "Courier New", monospace'; g.fillText(String(p.title).slice(0, note ? 22 : 16), 128, note ? 26 : 58)
    if (note) { g.textAlign = 'left'; g.fillStyle = '#e8e4c8'; g.font = '14px "Courier New", monospace'; const words = String(p.text || '').split(/\s+/).filter(Boolean); let line = '', y = 50; for (const w of words) { const t = line ? line + ' ' + w : w; if (g.measureText(t).width > 232) { g.fillText(line, 12, y); y += 17; line = w; if (y > 118) break } else line = t } if (line && y <= 118) g.fillText(line, 12, y); if (!words.length) { g.fillStyle = '#8a8668'; g.fillText('(empty note: write in the pad Dome tab)', 12, 56, 232) } }
    else { g.fillStyle = '#9fb0d8'; g.font = '16px "Courier New", monospace'; g.fillText(p.view + ' . ' + p.addr, 128, 92) }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; this._tex.push(t); return t
  }
  _build () {
    if (!this.group) return; this._clear()
    const d = this._dome(), slot = Math.PI * 2 / d.cols
    const mk = (addr, p) => {
      const geo = D.geometryOf({ ...d, yaw: 0 }, addr); if (!geo) return
      const g = new THREE.CylinderGeometry(geo.radius, geo.radius, geo.height, 14, 1, true, geo.angle - geo.length / 2, geo.length); this._geos.push(g)
      const ghost = !p, face = ghost ? 'in' : (p.face || 'in'), tex = ghost ? null : this._label({ ...p, addr }, parseInt(addr.split('.c')[1], 10) === d.yaw)
      const side = (inside) => {   // inside = the face you see from the middle of the ring: it reads mirrored unless flipped
        const t = tex ? tex.clone() : null; if (t) { this._tex.push(t); t.needsUpdate = true; if (inside) { t.wrapS = THREE.RepeatWrapping; t.repeat.x = -1; t.offset.x = 1 } }
        const m = new THREE.MeshBasicMaterial({ color: ghost ? 0x7d8494 : 0xffffff, map: t, side: inside ? THREE.BackSide : THREE.FrontSide, toneMapped: false, transparent: true, opacity: ghost ? 0.12 : 0.92, depthWrite: false }); this._mats.push(m)
        const mesh = new THREE.Mesh(g, m); mesh.position.y = geo.y; mesh.raycast = () => {}; mesh.name = ghost ? 'dome-ghost' : 'dome-panel'; mesh.userData.face = inside ? 'in' : 'out'; this.group.add(mesh)
      }
      if (ghost || face === 'in' || face === 'both') side(true)
      if (!ghost && (face === 'out' || face === 'both')) side(false)
    }
    for (const r of Object.keys(d.rows).map(Number)) for (let c = 0; c < d.cols; c++) { const a = D.addrOf(r, c, 0), p = d.panels[a]; mk(a, p) }
    for (const p of D.list(d)) if (p.l > 0) mk(p.addr, p)
    void slot
  }
  update (delta) {
    if (!this.visible || !this.group) return
    const dt = Math.min(0.1, Math.max(0, Number.isFinite(delta) ? delta : 0)), d = this._dome(), cam = this.ctx.camera
    const k = 1 - Math.exp(-dt * 6); this.rot += wrap(this._target() - this.rot) * k; this.group.rotation.y = this.rot
    if (d.carry) { const p = this.group.position; p.x += (cam.position.x - p.x) * k; p.y += (cam.position.y - p.y) * k; p.z += (cam.position.z - p.z) * k }
    else { const p = this.group.position; p.x += (USER_POD.x - p.x) * k; p.y += (USER_POD.y - p.y) * k; p.z += (USER_POD.z - p.z) * k }
  }
  destroy () { for (const [n, f] of this._h) window.removeEventListener(n, f); this._h = []; this._clear(); if (this.group) this.ctx.scene.remove(this.group); this.group = null }
}
