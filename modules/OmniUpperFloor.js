/**
 * modules/OmniUpperFloor.js (V332) - draws the floor you are standing on above the lobby (the workstation floor, the CEO's office).
 *
 * One floor at a time: when the context becomes a floor (utils/OmniFloorsModel.js) this builds it (parts merged per material, signs on small
 * canvases, the CEO as a circle) and hides it again when you leave. It also does what the lobby does for its own room: lock a target, walk to it
 * on tap, keep the camera inside the walls and out of the desks, and tell the walking, receiver and pad systems which places exist here.
 * SERVICES.floor. Same shape as the lobby: lock / unlock / go / pick, 'omni:lobby-target' events.
 *
 * Standard module contract: constructor(context, options) / init / update(delta SECONDS) / destroy / onResize.
 *   options.next  (floorId) => target id to lock first    options.arrive  (floorId) => void  (called after the camera is placed)
 */
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { groupByMaterial, MATERIALS } from '../utils/OmniLobbyModel.js'
import { FLOORS, isFloor, constrainFloor, floorEmitters } from '../utils/OmniFloorsModel.js'
import { frame as faceFrame, okVideoUrl } from '../utils/OmniFaceModel.js'
import { makeGraph } from '../utils/OmniRouteModel.js'
import { SERVICES } from '../utils/OmniExtraKinds.js'

export default class OmniUpperFloor {
  constructor (context, options = {}) {
    this.ctx = context; this.o = options
    this.id = null; this.group = null; this.visible = false; this.locked = null
    this._geos = []; this._mats = []; this._tex = []; this._targetMeshes = new Map(); this._prev = null
    this._ray = new THREE.Raycaster(); this._down = null
    this._face = null; this._faceMode = 'idle'; this._faceT = 0
    this._onCtx = (e) => {
      const d = e && e.detail; if (!d) return
      if (isFloor(d.id) && !FLOORS[d.id].atrium && !FLOORS[d.id].city) this.enter(d.id, d.source); else this.leave()   // V333: 'workstation' is the tower, drawn by OmniAtrium
    }
    this._onDown = (e) => { this._down = { x: e.clientX, y: e.clientY, t: performance.now(), el: e.target } }
    this._onUp = (e) => {
      const d = this._down; this._down = null
      if (!d || !this.visible || e.target !== d.el || e.target !== this.ctx.renderer?.domElement) return
      if (Math.hypot(e.clientX - d.x, e.clientY - d.y) > 6 || performance.now() - d.t > 450) return
      const id = this.pick(e.clientX, e.clientY); if (id) this.go(id)
    }
  }

  init () {
    window.addEventListener('omni:context-changed', this._onCtx)
    const el = this.ctx.renderer && this.ctx.renderer.domElement
    if (el) { el.addEventListener('pointerdown', this._onDown); el.addEventListener('pointerup', this._onUp) }
  }
  onResize () {}

  /** Build the floor, show it, tell the other systems where they are, put the camera at the spawn and lock the next target. */
  enter (id, source) {
    if (this.id === id && this.group) { this.setVisible(true); return }
    this._dispose(); const f = FLOORS[id]; if (!f) return
    this.id = id; this.group = new THREE.Group(); this.group.name = 'OmniFloor-' + id
    const byMat = groupByMaterial(f.parts), edgeGeos = []
    for (const key of Object.keys(byMat)) {
      const spec = MATERIALS[key], geos = []
      for (const p of byMat[key]) {
        const g = p.shape === 'box' ? new THREE.BoxGeometry(p.size[0], p.size[1], p.size[2]) : p.shape === 'cyl' ? new THREE.CylinderGeometry(p.size[0], p.size[0], p.size[1], 20) : new THREE.SphereGeometry(p.size[0], 20, 14)
        g.translate(p.pos[0], p.pos[1], p.pos[2]); if (spec.edges) edgeGeos.push(new THREE.EdgesGeometry(g, 35)); geos.push(g)
      }
      const merged = mergeGeometries(geos, false); geos.forEach(g => g.dispose())
      const mat = new THREE.MeshBasicMaterial({ color: spec.color, transparent: spec.opacity < 1, opacity: spec.opacity, toneMapped: false })
      const mesh = new THREE.Mesh(merged, mat); mesh.name = 'floor-' + key; mesh.raycast = () => {}; mesh.userData.omniFloor = true
      this.group.add(mesh); this._geos.push(merged); this._mats.push(mat)
    }
    if (edgeGeos.length) {
      const lines = new THREE.LineSegments(mergeGeometries(edgeGeos, false), new THREE.LineBasicMaterial({ color: 0x7d8494, transparent: true, opacity: 0.55 }))
      edgeGeos.forEach(g => g.dispose()); lines.raycast = () => {}; lines.userData.omniFloor = true
      this.group.add(lines); this._geos.push(lines.geometry); this._mats.push(lines.material)
    }
    for (const l of f.labels) this._addLabel(l)
    for (const t of f.targets) {
      const m = new THREE.Mesh(new THREE.SphereGeometry(t.r, 8, 6), new THREE.MeshBasicMaterial({ visible: false }))
      m.position.set(...t.pos); m.name = 'floor-target-' + t.id; m.userData.floorTarget = t.id
      this.group.add(m); this._targetMeshes.set(t.id, m); this._geos.push(m.geometry); this._mats.push(m.material)
    }
    if (f.figure) this._addFigure(f.figure)
    this.ctx.scene.add(this.group); this.visible = true
    // the walking map, the receiver and the pad now describe this floor
    const walk = SERVICES.walk; if (walk && walk.setPlace) walk.setPlace({ graph: makeGraph(f.nodes, f.edges), targets: f.targets })
    const tooth = SERVICES.tooth; if (tooth && tooth.setEmitters) tooth.setEmitters(floorEmitters(id))
    this._prev = null
    if (source !== 'landing') this._place(f)
    if (this.o.arrive) this.o.arrive(id)
    const next = this.o.next ? this.o.next(id) : f.targets[0].id; this.lock(next || f.targets[0].id)
  }

  leave () {
    if (!this.group) return
    this.unlock(); this._dispose(); this.visible = false; this.id = null
    const walk = SERVICES.walk; if (walk && walk.resetPlace) walk.resetPlace()
    const tooth = SERVICES.tooth; if (tooth && tooth.resetEmitters) tooth.resetEmitters()
  }

  _place (f) {
    const cam = this.ctx.camera, orbit = SERVICES.orbit
    if (orbit && orbit.disable) orbit.disable()
    cam.position.set(...f.spawn.pos); cam.lookAt(...f.spawn.look)
    if (orbit && orbit.controls) orbit.controls.target.set(...f.spawn.orbitTarget)
    if (orbit && orbit.enable) orbit.enable()
  }

  _addLabel (l) {
    try {
      const c = document.createElement('canvas'); c.width = 512; c.height = Math.round(512 * (l.size[1] / l.size[0]))
      const g = c.getContext('2d'); g.fillStyle = '#2a2d36'; g.fillRect(0, 0, c.width, c.height)
      g.fillStyle = '#f4f1e8'; g.textAlign = 'center'; g.textBaseline = 'middle'
      g.font = '600 ' + Math.round(c.height * (l.sub ? 0.42 : 0.55)) + 'px "Courier New", monospace'; g.fillText(l.text, c.width / 2, c.height * (l.sub ? 0.38 : 0.5))
      if (l.sub) { g.fillStyle = '#d8b45a'; g.font = Math.round(c.height * 0.2) + 'px "Courier New", monospace'; g.fillText(l.sub.toUpperCase(), c.width / 2, c.height * 0.76) }
      const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace
      const mat = new THREE.MeshBasicMaterial({ map: tex, toneMapped: false, side: THREE.DoubleSide })
      const m = new THREE.Mesh(new THREE.PlaneGeometry(l.size[0], l.size[1]), mat); m.position.set(...l.pos); m.rotation.y = l.rotY || 0; m.raycast = () => {}; m.name = 'floor-label'
      this.group.add(m); this._geos.push(m.geometry); this._mats.push(mat); this._tex.push(tex)
    } catch (_) { /* no canvas (headless test): no sign */ }
  }

  /** The CEO: a circle that turns to face you, a gold ring, a drawn full-length stand-in until a picture or a video is attached. */
  _addFigure (fig) {
    this._facePos = [...fig.pos]; this._faceR = fig.radius
    const ring = new THREE.Mesh(new THREE.RingGeometry(fig.radius, fig.radius + 0.08, 40), new THREE.MeshBasicMaterial({ color: 0xd8b45a, side: THREE.DoubleSide, toneMapped: false }))
    const disc = new THREE.Mesh(new THREE.CircleGeometry(fig.radius, 40), new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false })); disc.position.z = 0.01
    this._face = new THREE.Group(); this._face.name = 'floor-ceo-face'; this._face.position.set(...fig.pos)
    for (const m of [ring, disc]) { m.raycast = () => {}; this._face.add(m); this._geos.push(m.geometry); this._mats.push(m.material) }
    this._disc = disc
    try { const c = document.createElement('canvas'); c.width = c.height = 256; this._faceCtx = c.getContext('2d'); this._faceTex = new THREE.CanvasTexture(c); this._faceTex.colorSpace = THREE.SRGBColorSpace; disc.material.map = this._faceTex; disc.material.needsUpdate = true; this._faceKey = '' } catch (_) { /* plain white disc */ }
    this.group.add(this._face); this._paintFace()
  }
  setSpeaking (on) { this._faceMode = on ? 'speaking' : 'idle' }
  _paintFace () {
    if (!this._faceCtx || this._media) return
    const f = faceFrame(this._faceMode, this._faceT); if (f.key === this._faceKey) return
    this._faceKey = f.key
    const g = this._faceCtx, S = 256, h = S / 2
    g.clearRect(0, 0, S, S); const bg = g.createLinearGradient(0, 0, 0, S); bg.addColorStop(0, '#f7f8fa'); bg.addColorStop(1, '#dfe3ea'); g.fillStyle = bg; g.fillRect(0, 0, S, S)
    g.fillStyle = '#1d2230'; g.beginPath(); g.moveTo(h - 70, S * 0.5); g.quadraticCurveTo(h, S * 0.42, h + 70, S * 0.5); g.lineTo(h + 58, S * 0.98); g.lineTo(h - 58, S * 0.98); g.closePath(); g.fill()
    g.fillStyle = '#f2f3f6'; g.beginPath(); g.moveTo(h - 16, S * 0.5); g.lineTo(h, S * 0.68); g.lineTo(h + 16, S * 0.5); g.closePath(); g.fill()
    g.fillStyle = '#b8860b'; g.fillRect(h - 4, S * 0.58, 8, S * 0.36)   // a gold tie
    g.fillStyle = '#f2f3f6'; g.fillRect(h - 8, S * 0.42, 16, S * 0.09)
    const hx = h, hy = S * 0.3, hr = S * 0.17
    g.fillStyle = '#f2f3f6'; g.beginPath(); g.arc(hx, hy, hr, 0, Math.PI * 2); g.fill(); g.strokeStyle = '#1d2230'; g.lineWidth = 2; g.stroke()
    g.fillStyle = '#1d2230'
    for (const sx of [-1, 1]) { g.beginPath(); g.ellipse(hx + sx * f.eyes.x * hr, hy + f.eyes.y * hr, f.eyes.r * hr, Math.max(1.2, f.eyes.r * hr * (f.blink ? 0.2 : 1)), 0, 0, Math.PI * 2); g.fill() }
    g.beginPath(); g.ellipse(hx, hy + f.mouth.y * hr, f.mouth.w * hr * 0.5, Math.max(1.5, f.mouth.h * hr * 0.5), 0, 0, Math.PI * 2); g.fill()
    g.strokeStyle = '#b8860b'; g.lineWidth = 5; g.beginPath(); g.arc(h, h, h - 4, 0, Math.PI * 2); g.stroke()
    this._faceTex.needsUpdate = true
  }
  /** A video (assets/, blob: or https) on the CEO's circle. { ok, error } */
  setFaceVideo (url) {
    if (!this._disc) return { ok: false, error: 'the CEO is not here: go to his office first' }
    if (!okVideoUrl(url)) return { ok: false, error: 'that address cannot be used (use a file in assets/, a blob: or an https address)' }
    this.clearFace()
    const v = document.createElement('video'); v.muted = true; v.loop = true; v.playsInline = true; v.crossOrigin = 'anonymous'; v.preload = 'auto'; v.src = url
    const p = v.play(); if (p && p.catch) p.catch(() => { /* a tap may be needed first */ })
    const tex = new THREE.VideoTexture(v); tex.colorSpace = THREE.SRGBColorSpace; this._media = { video: v, tex }
    this._disc.material.map = tex; this._disc.material.needsUpdate = true; return { ok: true }
  }
  /** A still picture (a file in assets/ or an https address) on the CEO's circle: a full-body picture. { ok, error } */
  setFaceImage (url) {
    if (!this._disc) return { ok: false, error: 'the CEO is not here: go to his office first' }
    if (!/^(\.\/)?assets\/[\w./-]+\.(png|jpe?g|webp|gif)$/i.test(url || '') && !/^https:\/\/[^\s]+\.(png|jpe?g|webp|gif)(\?[^\s]*)?$/i.test(url || '')) return { ok: false, error: 'use an image file in assets/ or an https address ending in .png, .jpg, .webp or .gif' }
    this.clearFace()
    const tex = new THREE.TextureLoader().load(url); tex.colorSpace = THREE.SRGBColorSpace; this._media = { tex }
    this._disc.material.map = tex; this._disc.material.needsUpdate = true; return { ok: true }
  }
  clearFace () {
    if (this._media) { const v = this._media.video; if (v) { try { v.pause(); v.removeAttribute('src'); v.load() } catch (_) { /* gone */ } } if (this._media.tex) this._media.tex.dispose() }
    this._media = null
    if (this._disc && this._faceTex) { this._disc.material.map = this._faceTex; this._disc.material.needsUpdate = true; this._faceKey = ''; this._paintFace() }
  }

  // --- the same things the lobby does for its own targets
  lock (id) {
    const t = this.id && FLOORS[this.id].targets.find(x => x.id === id), m = this._targetMeshes.get(id); if (!t || !m) return false
    this.locked = id; const tg = SERVICES.targeting; if (tg && tg.lockOn) tg.lockOn(m, t.label)
    window.dispatchEvent(new CustomEvent('omni:lobby-target', { detail: { id, label: t.label, group: t.group } })); return true
  }
  unlock () {
    if (!this.locked) return
    this.locked = null; const tg = SERVICES.targeting; if (tg && tg.release) tg.release()
    window.dispatchEvent(new CustomEvent('omni:lobby-target', { detail: { id: null, label: '', group: '' } }))
  }
  go (id) {
    if (!this.lock(id)) return { ok: false, error: 'there is no "' + String(id).slice(0, 20) + '" here' }
    const w = SERVICES.walk; if (!w) return { ok: false, error: 'walking is not running' }
    const r = w.to(id); if (!r.ok) window.dispatchEvent(new CustomEvent('omni:walk-refused', { detail: { id, reason: r.reason, error: r.error } })); return r
  }
  pick (clientX, clientY) {
    const el = this.ctx.renderer.domElement, r = el.getBoundingClientRect()
    this._ray.setFromCamera({ x: ((clientX - r.left) / r.width) * 2 - 1, y: -((clientY - r.top) / r.height) * 2 + 1 }, this.ctx.camera)
    const hit = this._ray.intersectObjects([...this._targetMeshes.values()], false)[0]; return hit ? hit.object.userData.floorTarget : null
  }
  setVisible (on) { this.visible = !!on; if (this.group) this.group.visible = this.visible }

  _collide () {
    if (!this.id) return
    const cam = this.ctx.camera, p = cam.position, prev = this._prev || { x: p.x, y: p.y, z: p.z }
    const r = constrainFloor(this.id, prev, { x: p.x, y: p.y, z: p.z })
    if (r.hit) {
      const dx = r.x - p.x, dy = r.y - p.y, dz = r.z - p.z; p.set(r.x, r.y, r.z)
      const o = SERVICES.orbit && SERVICES.orbit.controls; if (o && o.target) o.target.set(o.target.x + dx, o.target.y + dy, o.target.z + dz)
    }
    this._prev = { x: p.x, y: p.y, z: p.z }
  }

  update (delta) {
    if (!this.visible || !this.id) return
    this._collide()
    if (this._face) {
      const cam = this.ctx.camera; this._face.rotation.y = Math.atan2(cam.position.x - this._facePos[0], cam.position.z - this._facePos[2])
      this._faceT += Math.min(0.25, Math.max(0, Number.isFinite(delta) ? delta : 0)); this._paintFace()
    }
  }

  _dispose () {
    if (this.group) { this.ctx.scene.remove(this.group); this.group = null }
    this.clearFace(); if (this._faceTex) { this._faceTex.dispose(); this._faceTex = null }
    this._geos.forEach(g => g.dispose()); this._mats.forEach(m => m.dispose()); this._tex.forEach(t => t.dispose())
    this._geos = []; this._mats = []; this._tex = []; this._targetMeshes.clear(); this._face = null; this._disc = null; this._faceCtx = null
  }

  destroy () {
    window.removeEventListener('omni:context-changed', this._onCtx)
    const el = this.ctx.renderer && this.ctx.renderer.domElement; if (el) { el.removeEventListener('pointerdown', this._onDown); el.removeEventListener('pointerup', this._onUp) }
    this.unlock(); this._dispose()
  }
}
