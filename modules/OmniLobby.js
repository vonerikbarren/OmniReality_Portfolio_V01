/**
 * modules/OmniLobby.js (V325) - the OmniStarCorp lobby, built from code only.
 *
 * Turns the pure layout in utils/OmniLobbyModel.js into meshes: every part of one material is merged into ONE geometry, so the whole room is
 * about a dozen draw calls (cheap on the Fold7). Sharp edges get a thin ink line, in one merged line object. The scene has no lights, so the
 * materials are flat and pale (the opening-screen look). A canvas sign hangs over the elevators.
 *
 * It shows only while the current place is the lobby ('omni:context-changed'). Meshes ignore raycasts so clicks pass through to the nodes.
 * Standard module contract: constructor(context, options) / init / update / destroy / onResize.
 */
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { buildLayout, groupByMaterial, MATERIALS, TARGETS, targetById } from '../utils/OmniLobbyModel.js'
import { SERVICES } from '../utils/OmniExtraKinds.js'

export default class OmniLobby {
  constructor (context, options = {}) {
    this.ctx = context
    this.group = null
    this.parts = []
    this.visible = options.visible !== false
    this.stats = { parts: 0, meshes: 0, lines: 0 }
    this._geos = []; this._mats = []; this._tex = null
    this._targetMeshes = new Map(); this.locked = null
    this._onCtx = (e) => {
      const d = e && e.detail; if (!d) return
      this.setVisible(d.id === 'lobby')
      if (d.id !== 'lobby') this.unlock()
      else if (d.source !== 'landing') this.lock('receptionist')   // arriving by a command: the reception is locked, as after the fall
    }
    this._onLanded = () => { if (this.visible) this.lock('receptionist') }   // the fall is over: a simple lock is already on the receptionist
    this._down = null
    this._onDown = (e) => { this._down = { x: e.clientX, y: e.clientY, t: performance.now(), el: e.target } }
    this._onUp = (e) => {
      const d = this._down; this._down = null
      if (!d || !this.visible || e.target !== d.el || e.target !== this.ctx.renderer?.domElement) return
      if (Math.hypot(e.clientX - d.x, e.clientY - d.y) > 6 || performance.now() - d.t > 450) return   // a drag turns the view, it is not a tap
      const id = this.pick(e.clientX, e.clientY); if (id) this.go(id)
    }
  }

  init () {
    this.group = new THREE.Group(); this.group.name = 'OmniLobby'
    this.parts = buildLayout()
    const byMat = groupByMaterial(this.parts)
    const edgeGeos = []
    for (const key of Object.keys(byMat)) {
      const spec = MATERIALS[key], geos = []
      for (const p of byMat[key]) {
        let g
        if (p.shape === 'box') g = new THREE.BoxGeometry(p.size[0], p.size[1], p.size[2])
        else if (p.shape === 'cyl') g = new THREE.CylinderGeometry(p.size[0], p.size[0], p.size[1], 20)
        else g = new THREE.SphereGeometry(p.size[0], 20, 14)
        g.translate(p.pos[0], p.pos[1], p.pos[2])
        if (spec.edges) edgeGeos.push(new THREE.EdgesGeometry(g, 35))
        geos.push(g)
      }
      const merged = mergeGeometries(geos, false)
      geos.forEach(g => g.dispose())
      const mat = new THREE.MeshBasicMaterial({ color: spec.color, transparent: spec.opacity < 1, opacity: spec.opacity, depthWrite: spec.opacity >= 1, toneMapped: false })
      const mesh = new THREE.Mesh(merged, mat); mesh.name = 'lobby-' + key; mesh.raycast = () => {}; mesh.userData.omniLobby = true
      if (spec.opacity < 1) mesh.renderOrder = 2
      this.group.add(mesh); this._geos.push(merged); this._mats.push(mat); this.stats.meshes++
    }
    if (edgeGeos.length) {
      const lines = new THREE.LineSegments(mergeGeometries(edgeGeos, false), new THREE.LineBasicMaterial({ color: 0x7d8494, transparent: true, opacity: 0.55 }))
      edgeGeos.forEach(g => g.dispose()); lines.name = 'lobby-edges'; lines.raycast = () => {}; lines.userData.omniLobby = true
      this.group.add(lines); this._geos.push(lines.geometry); this._mats.push(lines.material); this.stats.lines = 1
    }
    this._addSign()
    for (const t of TARGETS) {   // invisible spheres: what the rings lock onto and what a tap hits
      const m = new THREE.Mesh(new THREE.SphereGeometry(t.r, 8, 6), new THREE.MeshBasicMaterial({ visible: false }))
      m.position.set(...t.pos); m.name = 'lobby-target-' + t.id; m.userData.lobbyTarget = t.id
      this.group.add(m); this._targetMeshes.set(t.id, m); this._geos.push(m.geometry); this._mats.push(m.material)
    }
    this.stats.parts = this.parts.length
    this.group.visible = this.visible
    this.ctx.scene.add(this.group)
    window.addEventListener('omni:context-changed', this._onCtx)
    window.addEventListener('omni:user-landed', this._onLanded)
    const el = this.ctx.renderer && this.ctx.renderer.domElement
    if (el) { el.addEventListener('pointerdown', this._onDown); el.addEventListener('pointerup', this._onUp) }
    this._ray = new THREE.Raycaster()
  }

  /** Lock the rings on a target and say so ('omni:lobby-target'). */
  lock (id) {
    const t = targetById(id), m = this._targetMeshes.get(id); if (!t || !m) return false
    this.locked = id
    const tg = SERVICES.targeting; if (tg && tg.lockOn) tg.lockOn(m, t.label)
    window.dispatchEvent(new CustomEvent('omni:lobby-target', { detail: { id, label: t.label, group: t.group } }))
    return true
  }
  unlock () {
    if (!this.locked) return
    this.locked = null; const tg = SERVICES.targeting; if (tg && tg.release) tg.release()
    window.dispatchEvent(new CustomEvent('omni:lobby-target', { detail: { id: null, label: '', group: '' } }))
  }
  /** Lock a target and walk to it (what a tap does). */
  go (id) {
    if (!this.lock(id)) return { ok: false, error: 'there is no "' + String(id).slice(0, 20) + '" here' }
    const w = SERVICES.walk; if (!w) return { ok: false, error: 'walking is not running' }
    const r = w.to(id)
    if (!r.ok) window.dispatchEvent(new CustomEvent('omni:walk-refused', { detail: { id, reason: r.reason, error: r.error } }))
    return r
  }
  /** The id of the target under a screen point, or null. */
  pick (clientX, clientY) {
    const el = this.ctx.renderer.domElement, r = el.getBoundingClientRect()
    this._ray.setFromCamera({ x: ((clientX - r.left) / r.width) * 2 - 1, y: -((clientY - r.top) / r.height) * 2 + 1 }, this.ctx.camera)
    const hit = this._ray.intersectObjects([...this._targetMeshes.values()], false)[0]
    return hit ? hit.object.userData.lobbyTarget : null
  }

  _addSign () {
    try {
      const c = document.createElement('canvas'); c.width = 1024; c.height = 144
      const g = c.getContext('2d'); g.fillStyle = '#2a2d36'; g.fillRect(0, 0, c.width, c.height)
      g.fillStyle = '#f4f1e8'; g.textAlign = 'center'; g.textBaseline = 'middle'
      g.font = '600 76px "Courier New", monospace'; g.fillText('Omni\u27D0Star Corp', 512, 58)
      g.fillStyle = '#d8b45a'; g.font = '30px "Courier New", monospace'; g.fillText('R E C E P T I O N   \u00B7   E L E V A T O R S', 512, 114)
      this._tex = new THREE.CanvasTexture(c); this._tex.colorSpace = THREE.SRGBColorSpace
      const mat = new THREE.MeshBasicMaterial({ map: this._tex, toneMapped: false })
      const plane = new THREE.Mesh(new THREE.PlaneGeometry(13.6, 1.9), mat)
      plane.position.set(0, 10.8, -51.78); plane.name = 'lobby-sign'; plane.raycast = () => {}; plane.userData.omniLobby = true
      this.group.add(plane); this._geos.push(plane.geometry); this._mats.push(mat)
    } catch (_) { /* no canvas (headless test): the dark sign block is still there */ }
  }

  setVisible (on) { this.visible = !!on; if (this.group) this.group.visible = this.visible }

  update () {}
  onResize () {}

  destroy () {
    window.removeEventListener('omni:context-changed', this._onCtx); window.removeEventListener('omni:user-landed', this._onLanded)
    const el = this.ctx.renderer && this.ctx.renderer.domElement; if (el) { el.removeEventListener('pointerdown', this._onDown); el.removeEventListener('pointerup', this._onUp) }
    this.unlock(); this._targetMeshes.clear()
    this._geos.forEach(g => g.dispose()); this._mats.forEach(m => m.dispose()); if (this._tex) this._tex.dispose()
    this._geos = []; this._mats = []; this._tex = null
    if (this.group) { this.ctx.scene.remove(this.group); this.group = null }
  }
}
