/**
 * modules/OmniDesktopOrb.js (V347) - the desktop orb: a small translucent sphere with the diamond at its core, floating in front of you while you sit at
 * your desk (SERVICES.orb). Tap it and a ring of buttons opens round it: Programs, Internet, Workspaces, Edit, Undo, Redo, Orb style, Retire.
 * Programs and Internet are announced but arrive later. The rules are utils/OmniDesktopModel.js, the edit state is SERVICES.desktop.
 * Only drawn while you sit (omni:dome-sit). Standard module contract: constructor(context) / init / update(delta) / destroy / onResize.
 */
import * as THREE from 'three'
import * as M from '../utils/OmniDesktopModel.js'
import OmniOrbMenu from '../ui/OmniOrbMenu.js'
import { SERVICES } from '../utils/OmniExtraKinds.js'

const MARK = String.fromCodePoint(0x27D0)
export default class OmniDesktopOrb {
  constructor (context) { this.ctx = context; this.group = null; this.visible = false; this.menu = new OmniOrbMenu(); this._geos = []; this._mats = []; this._tex = []; this._h = []; this._t = 0; this._down = null; this._spot = null }
  init () {
    const on = (t, n, f) => { t.addEventListener(n, f); this._h.push([t, n, f]) }
    on(window, 'omni:dome-sit', (e) => this._sit(!!(e.detail && e.detail.sitting))); on(window, 'omni:desktop-changed', () => this._style())
    on(window, 'keydown', (e) => { if (e.key === 'Escape') this.menu.close() })
    this.menu.pick = (id) => this._pick(id)
  }
  onResize () {}
  get () { return { visible: this.visible, open: this.menu.isOpen, spot: this._spot ? [...this._spot] : null } }
  _mat (o) { const m = new THREE.MeshBasicMaterial({ toneMapped: false, depthWrite: false, ...o }); this._mats.push(m); return m }
  _build () {
    const g = new THREE.Group(); g.name = 'OmniDesktopOrb'; this.group = g
    // the page's canvas only exists once the app is running, so the tap listeners are added here, the first time you sit
    const el = this.ctx.renderer && this.ctx.renderer.domElement
    if (el) { const d = (e) => { this._down = { x: e.clientX, y: e.clientY } }, u = (e) => this._up(e, el); el.addEventListener('pointerdown', d); window.addEventListener('pointerup', u, true); this._h.push([el, 'pointerdown', d], [window, 'pointerup', u, true]) }   // capture: the orb gets the tap before the tower's Take Me There pick, and marks it claimed
    const shell = new THREE.Mesh(this._keep(new THREE.SphereGeometry(1, 24, 16)), this._mat({ color: 0xffffff, transparent: true, opacity: 0.16, side: THREE.DoubleSide })); shell.name = 'orb-shell'
    const wire = new THREE.Mesh(this._keep(new THREE.IcosahedronGeometry(1.01, 1)), this._mat({ color: 0xffffff, wireframe: true, transparent: true, opacity: 0.35 })); wire.raycast = () => {}; wire.name = 'orb-wire'
    const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.font = 'bold 96px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(MARK, 64, 68)
    const tex = new THREE.CanvasTexture(c); this._tex.push(tex); const core = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false })); this._mats.push(core.material); core.scale.setScalar(1.1); core.raycast = () => {}; core.name = 'orb-core'
    g.add(shell, wire, core); g.visible = false; this.ctx.scene.add(g); this._shell = shell; this._wire = wire; this._core = core; this._style()
  }
  _keep (g) { this._geos.push(g); return g }
  _style () {
    if (!this.group) return; const D = SERVICES.desktop, o = D ? D.get().orb : M.defaultOrb(), col = M.ORB.colors[o.color] || 0xffffff
    this._shell.material.color.setHex(col); this._wire.material.color.setHex(col); this._core.material.color.setHex(col); this._size = o.size
  }
  _sit (on) {
    if (on) { if (!this.group) this._build(); this.group.visible = true; this.visible = true; this._spot = null } else { this.visible = false; if (this.group) this.group.visible = false; this.menu.close() }
  }
  _ndc (e, el) { const r = el.getBoundingClientRect(); return new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1) }
  _up (e, el) {
    const d = this._down; this._down = null; if (!d || !this.visible || !this.group || e.target !== el) return
    if (Math.hypot(e.clientX - d.x, e.clientY - d.y) > 6) return
    const rc = new THREE.Raycaster(); rc.setFromCamera(this._ndc(e, el), this.ctx.camera)
    if (rc.intersectObject(this._shell, false).length) { e.omniClaimed = true; if (this.menu.isOpen) this.menu.close(); else this._open() } else if (this.menu.isOpen) { e.omniClaimed = true; this.menu.close() }
  }
  /** Where the orb is on the screen, as pixels. */
  _screen () { const el = this.ctx.renderer.domElement, r = el.getBoundingClientRect(), v = this.group.position.clone().project(this.ctx.camera); return { x: r.left + (v.x * 0.5 + 0.5) * r.width, y: r.top + (-v.y * 0.5 + 0.5) * r.height } }
  _items () {
    const D = SERVICES.desktop, g = D ? D.get() : { edit: false, canUndo: false, canRedo: false, orb: { color: 'white' } }
    return M.MENU.map(m => ({ id: m.id, label: m.label, note: m.id === 'edit' ? (g.edit ? 'on' : 'off') : m.id === 'style' ? g.orb.color : undefined, on: m.id === 'edit' && g.edit, off: (m.id === 'undo' && !g.canUndo) || (m.id === 'redo' && !g.canRedo) }))
  }
  _open () { const p = this._screen(); this.menu.open(p.x, p.y, this._items()) }
  open () { if (!this.visible) return { ok: false, error: 'sit at your desk first: the orb is part of your desktop' }; this._open(); return { ok: true } }
  close () { this.menu.close(); return { ok: true } }
  _say (t) { try { window.dispatchEvent(new CustomEvent('omni:notify-push', { detail: { text: t } })) } catch (_) { /* none */ } }
  _pick (id) {
    const D = SERVICES.desktop, W = SERVICES.workspaces; let r = null
    if (id === 'programs') this._say('Programs (small apps you build and run here) arrive in the next build')
    else if (id === 'internet') this._say('The Internet (web pages in your space) arrives in a later build')
    else if (id === 'workspaces' && W) { const g = W.get(), i = g.spaces.findIndex(w => w.id === g.current), n = g.spaces[(i + 1) % g.spaces.length]; r = W.open(n.id); this._say(r.ok ? 'Workspace: ' + r.title : r.error) }
    else if (id === 'edit' && D) { const on = !D.get().edit; D.setEdit(on); this._say('Edit mode ' + (on ? 'on: move panels, restyle the orb' : 'off')) }
    else if (id === 'undo' && D) { r = D.undo(); this._say(r.ok ? 'Undone' : r.error) }
    else if (id === 'redo' && D) { r = D.redo(); this._say(r.ok ? 'Redone' : r.error) }
    else if (id === 'style' && D) { r = D.cycleStyle(); this._say(r.ok ? 'Orb: ' + r.orb.color : r.error) }
    else if (id === 'retire') window.dispatchEvent(new CustomEvent('omni:retire'))
    this.menu.close()
  }
  update (delta) {
    if (!this.visible || !this.group) return
    const dt = Math.min(0.1, Math.max(0, Number.isFinite(delta) ? delta : 0)); this._t += dt
    const cam = this.ctx.camera, k = 1 - Math.exp(-dt * 5)
    if (!this.menu.isOpen) { const dir = cam.getWorldDirection(new THREE.Vector3()), want = M.orbSpot([cam.position.x, cam.position.y, cam.position.z], [dir.x, dir.y, dir.z]); if (!this._spot) this._spot = want; else this._spot = this._spot.map((v, i) => v + (want[i] - v) * k); this.group.position.set(...this._spot) }
    const s = (this._size || M.ORB.sizeDefault) * (1 + 0.04 * Math.sin(this._t * 1.6)); this.group.scale.setScalar(s); this._wire.rotation.y += dt * 0.4
    if (this.menu.isOpen) { const p = this._screen(); this.menu.move(p.x, p.y) }
  }
  destroy () { for (const [t, n, f, c] of this._h) t.removeEventListener(n, f, c); this._h = []; this.menu.close(); if (this.group) this.ctx.scene.remove(this.group); this._geos.forEach(g => g.dispose()); this._mats.forEach(m => m.dispose()); this._tex.forEach(t => t.dispose()); this.group = null }
}
