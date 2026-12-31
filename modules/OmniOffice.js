/**
 * modules/OmniOffice.js (V342) - the people and the meeting spheres of the tower. SERVICES.office. Rules in utils/OmniOfficeModel.js.
 * Fifteen light NPC users (3 per floor): some sit in their pods, some walk their floor, some ride up and down to talk. Each is a round face with a
 * name tag, and a speech bubble while talking. A meeting sphere floats on every floor; Take Me There "Meeting sphere (this floor)" takes you in.
 * Standard module contract: constructor(context) / init / update(delta SECONDS) / destroy / onResize. Drawn only while the tower is.
 */
import * as THREE from 'three'
import * as O from '../utils/OmniOfficeModel.js'
import { SERVICES } from '../utils/OmniExtraKinds.js'

export default class OmniOffice {
  constructor (context) { this.ctx = context; this.group = null; this.crowd = O.makeCrowd(42); this.states = {}; this._geos = []; this._mats = []; this._tex = []; this._fig = new Map(); this._bubbleTex = new Map(); this._rng = () => Math.random() }
  init () { for (const n of this.crowd) this.states[n.id] = O.newState(n, this._rng) }
  onResize () {}
  _canvasTex (w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; this._tex.push(t); return t }
  _faceTex (hue) {
    return this._canvasTex(128, 128, (x) => { x.fillStyle = 'hsl(' + hue + ',55%,78%)'; x.beginPath(); x.arc(64, 64, 60, 0, Math.PI * 2); x.fill(); x.strokeStyle = '#2a2d36'; x.lineWidth = 5; x.stroke(); x.fillStyle = '#2a2d36'; x.beginPath(); x.arc(44, 54, 6, 0, Math.PI * 2); x.arc(84, 54, 6, 0, Math.PI * 2); x.fill(); x.beginPath(); x.arc(64, 72, 18, 0.2, Math.PI - 0.2); x.stroke() })
  }
  _label (text, color = '#f4f1e8', bg = 'rgba(20,24,40,0.78)') {
    return this._canvasTex(256, 64, (x, w, h) => { x.fillStyle = bg; x.fillRect(0, 0, w, h); x.fillStyle = color; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '700 30px "Courier New", monospace'; x.fillText(String(text).slice(0, 14), w / 2, h / 2) })
  }
  _bubble (line) {
    if (this._bubbleTex.has(line)) return this._bubbleTex.get(line)
    const t = this._canvasTex(384, 96, (x, w, h) => { x.fillStyle = '#f7f8fa'; x.strokeStyle = '#2a2d36'; x.lineWidth = 4; x.beginPath(); x.roundRect ? x.roundRect(4, 4, w - 8, h - 8, 18) : x.rect(4, 4, w - 8, h - 8); x.fill(); x.stroke(); x.fillStyle = '#1d2230'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '22px "Courier New", monospace'; x.fillText(line.length > 28 ? line.slice(0, 27) + '.' : line, w / 2, h / 2, w - 24) })
    this._bubbleTex.set(line, t); return t
  }
  _sprite (map, w, h) { const m = new THREE.SpriteMaterial({ map, toneMapped: false, depthWrite: false }); this._mats.push(m); const s = new THREE.Sprite(m); s.scale.set(w, h, 1); s.raycast = () => {}; return s }
  _build () {
    const g = new THREE.Group(); g.name = 'OmniOffice'; this.group = g
    for (const n of this.crowd) {
      const fig = this._sprite(this._faceTex(n.hue), 3, 3), tag = this._sprite(this._label(n.name), 3.4, 0.85), bub = this._sprite(this._bubble(O.LINES[0]), 7, 1.75)
      fig.name = 'office-npc'; fig.userData.npc = n.id; tag.name = 'office-tag'; bub.name = 'office-bubble'; bub.visible = false; g.add(fig, tag, bub); this._fig.set(n.id, { fig, tag, bub, line: null })
    }
    for (const m of O.MEET_SPOTS) {
      const sg = new THREE.Group(); sg.name = 'office-meet-' + m.floor; sg.position.set(m.x, m.y, m.z)
      const wf = new THREE.Mesh(new THREE.SphereGeometry(O.MEET_R, 20, 14), new THREE.MeshBasicMaterial({ color: 0x6fb5a8, wireframe: true, transparent: true, opacity: 0.5, toneMapped: false })); const sh = new THREE.Mesh(new THREE.SphereGeometry(O.MEET_R - 0.15, 20, 14), new THREE.MeshBasicMaterial({ color: 0xcfeee8, transparent: true, opacity: 0.1, side: THREE.BackSide, depthWrite: false, toneMapped: false }))
      this._geos.push(wf.geometry, sh.geometry); this._mats.push(wf.material, sh.material); wf.raycast = sh.raycast = () => {}
      const sign = new THREE.Mesh(new THREE.PlaneGeometry(6, 1.8), new THREE.MeshBasicMaterial({ map: this._canvasTex(384, 112, (x, w, h) => { x.fillStyle = '#16322e'; x.fillRect(0, 0, w, h); x.strokeStyle = '#6fb5a8'; x.lineWidth = 6; x.strokeRect(3, 3, w - 6, h - 6); x.fillStyle = '#e6f6f2'; x.textAlign = 'center'; x.font = '700 40px "Courier New", monospace'; x.fillText('MEETING', w / 2, 50); x.fillStyle = '#9fd3c8'; x.font = '28px "Courier New", monospace'; x.fillText('FLOOR ' + m.floor, w / 2, 92) }), side: THREE.DoubleSide, toneMapped: false })); this._geos.push(sign.geometry); this._mats.push(sign.material); sign.position.y = O.MEET_R + 2; sign.raycast = () => {}
      sg.add(wf, sh, sign); g.add(sg)
    }
    this.ctx.scene.add(g)
  }
  get () { return { npcs: this.crowd.map(n => { const s = this.states[n.id]; return { id: n.id, name: n.name, kind: n.kind, floor: s.floor, mode: s.mode, line: s.line, pos: [...s.pos] } }) } }
  present (floor) { return O.presentIn(floor, this.crowd, this.states) }
  update (delta) {
    const at = SERVICES.atrium, on = !!(at && at.visible); if (!on) { if (this.group) this.group.visible = false; return }
    if (!this.group) this._build(); this.group.visible = true
    const dt = Math.min(0.1, Math.max(0, Number.isFinite(delta) ? delta : 0))
    for (const n of this.crowd) {
      const s = O.stepNpc(this.states[n.id], n, dt, this._rng, this.crowd, this.states), f = this._fig.get(n.id), bob = n.kind === 'dome' ? 0 : Math.sin(performance.now() / 400 + n.hue) * 0.12
      f.fig.position.set(s.pos[0], s.pos[1] + bob, s.pos[2]); f.tag.position.set(s.pos[0], s.pos[1] + 2.5, s.pos[2]); f.bub.position.set(s.pos[0], s.pos[1] + 4.3, s.pos[2])
      const show = !!s.line && s.lineFor > 0; if (show && f.line !== s.line) { f.line = s.line; f.bub.material.map = this._bubble(s.line); f.bub.material.needsUpdate = true } f.bub.visible = show
    }
  }
  destroy () { if (this.group) this.ctx.scene.remove(this.group); this.group = null; this._geos.forEach(g => g.dispose()); this._mats.forEach(m => m.dispose()); this._tex.forEach(t => t.dispose()); this._geos = []; this._mats = []; this._tex = [] }
}
