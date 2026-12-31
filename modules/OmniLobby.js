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
import { buildLayout, groupByMaterial, MATERIALS, TARGETS, targetById, FIGURE, FOUNTAIN, constrain, insideRoom } from '../utils/OmniLobbyModel.js'
import { SERVICES } from '../utils/OmniExtraKinds.js'
import { frame as faceFrame, okVideoUrl } from '../utils/OmniFaceModel.js'
import { WALL_SLOTS, KIND_LOOK, wrapText } from '../utils/OmniFeedModel.js'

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
      else if (d.source !== 'landing') this.lock(this._home())   // arriving by a command: the reception is locked, as after the fall
    }
    this._onLanded = () => { if (this.visible) this.lock(this._home()) }   // the fall is over: a simple lock is already on the receptionist
    this._onRefused = () => { if (this.visible) this.lock('receptionist') }   // locked out: the target goes back to the receptionist
    this._prev = null; this._gateOpen = null; this._gates = []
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
    this.parts = buildLayout({ city: !(typeof window !== 'undefined' && window.__OMNI_SITE && window.__OMNI_SITE.guestOnly) })
    const gateParts = this.parts.filter(p => /^gateBeam\d$/.test(p.id))   // V329: separate objects so they can change with the badge
    const byMat = groupByMaterial(this.parts.filter(p => !gateParts.includes(p)))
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
    this._addSign(); this._addCitySign()
    this._addFace()
    this._addGates(gateParts)
    this._addFeedWall()
    this._addFountain()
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
    window.addEventListener('omni:walk-refused', this._onRefused); window.addEventListener('omni:tooth-refused', this._onRefused)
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

  _addCitySign () {
    if (!this.parts.some(p => p.id === 'citySign')) return
    try {
      const c = document.createElement('canvas'); c.width = 768; c.height = 136
      const g = c.getContext('2d'); g.fillStyle = '#2a2d36'; g.fillRect(0, 0, c.width, c.height); g.fillStyle = '#f4f1e8'; g.textAlign = 'center'; g.textBaseline = 'middle'
      g.font = '600 70px "Courier New", monospace'; g.fillText('OmniCity', 384, 52); g.fillStyle = '#d8b45a'; g.font = '28px "Courier New", monospace'; g.fillText('E X I T   T O   T H E   S T R E E T', 384, 108)
      const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; const mat = new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }), plane = new THREE.Mesh(new THREE.PlaneGeometry(8.6, 1.5), mat)
      plane.position.set(0, 8.2, -4.5); plane.rotation.y = Math.PI; plane.name = 'lobby-city-sign'; plane.raycast = () => {}; plane.userData.omniLobby = true
      this.group.add(plane); this._geos.push(plane.geometry); this._mats.push(mat); this._cityTex = tex
    } catch (_) { /* no canvas (headless test) */ }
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

  /** Where the rings start: on the receptionist until you hold a badge, then on the gates (a returning visitor goes straight on). */
  _home () { const t = SERVICES.tooth; return t && t.level >= 1 ? 'gate1' : 'receptionist' }

  /** The receptionist's head: a flat circle that turns to face you. A drawn face until a video is attached (setFaceVideo). */
  _addFace () {
    const R = TARGETS.find(t => t.id === 'receptionist'); if (!R) return
    this._facePos = [FIGURE.pos[0], FIGURE.pos[1], FIGURE.pos[2]]
    this._faceR = FIGURE.radius
    const ring = new THREE.Mesh(new THREE.RingGeometry(this._faceR, this._faceR + 0.07, 40), new THREE.MeshBasicMaterial({ color: 0xd8b45a, side: THREE.DoubleSide, toneMapped: false }))
    const disc = new THREE.Mesh(new THREE.CircleGeometry(this._faceR, 40), new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }))
    disc.position.z = 0.01
    this._face = new THREE.Group(); this._face.name = 'lobby-receptionist-face'; this._face.position.set(...this._facePos)
    for (const m of [ring, disc]) { m.raycast = () => {}; m.userData.omniLobby = true; this._face.add(m); this._geos.push(m.geometry); this._mats.push(m.material) }
    this._disc = disc
    try {
      const c = document.createElement('canvas'); c.width = c.height = 256
      this._faceCtx = c.getContext('2d'); this._faceTex = new THREE.CanvasTexture(c); this._faceTex.colorSpace = THREE.SRGBColorSpace
      disc.material.map = this._faceTex; disc.material.needsUpdate = true; this._faceKey = ''
    } catch (_) { /* no canvas (headless test): a plain white disc */ }
    this._faceMode = 'idle'; this._faceT = 0
    this.group.add(this._face)
    this._paintFace()
  }

  setSpeaking (on) { this._faceMode = on ? 'speaking' : 'idle' }

  /** The drawn stand-in: a full-length figure inside the circle (suit, lapels, scarf), the face on top. Replaced by a full-body picture or video later. */
  _paintFace () {
    if (!this._faceCtx || this._video) return
    const f = faceFrame(this._faceMode, this._faceT); if (f.key === this._faceKey) return
    this._faceKey = f.key
    const g = this._faceCtx, S = 256, h = S / 2
    g.clearRect(0, 0, S, S)
    const bg = g.createLinearGradient(0, 0, 0, S); bg.addColorStop(0, '#f7f8fa'); bg.addColorStop(1, '#dfe3ea'); g.fillStyle = bg; g.fillRect(0, 0, S, S)
    g.fillStyle = '#2b3142'                                   // suit: shoulders, torso, legs
    g.beginPath(); g.moveTo(h - 62, S * 0.5); g.quadraticCurveTo(h, S * 0.43, h + 62, S * 0.5); g.lineTo(h + 52, S * 0.98); g.lineTo(h - 52, S * 0.98); g.closePath(); g.fill()
    g.fillStyle = '#f2f3f6'; g.beginPath(); g.moveTo(h - 16, S * 0.5); g.lineTo(h, S * 0.7); g.lineTo(h + 16, S * 0.5); g.closePath(); g.fill()   // shirt
    g.strokeStyle = '#b8860b'; g.lineWidth = 3; g.beginPath(); g.moveTo(h - 16, S * 0.5); g.lineTo(h, S * 0.7); g.lineTo(h + 16, S * 0.5); g.moveTo(h, S * 0.7); g.lineTo(h, S * 0.96); g.stroke()   // gold lapel lines
    g.fillStyle = '#f2f3f6'; g.fillRect(h - 8, S * 0.42, 16, S * 0.09)   // neck
    const hx = h, hy = S * 0.3, hr = S * 0.17                             // head
    g.fillStyle = '#f2f3f6'; g.beginPath(); g.arc(hx, hy, hr, 0, Math.PI * 2); g.fill(); g.strokeStyle = '#1d2230'; g.lineWidth = 2; g.stroke()
    g.fillStyle = '#1d2230'
    for (const sx of [-1, 1]) { g.beginPath(); g.ellipse(hx + sx * f.eyes.x * hr, hy + f.eyes.y * hr, f.eyes.r * hr, Math.max(1.2, f.eyes.r * hr * (f.blink ? 0.2 : 1)), 0, 0, Math.PI * 2); g.fill() }
    g.beginPath(); g.ellipse(hx, hy + f.mouth.y * hr, f.mouth.w * hr * 0.5, Math.max(1.5, f.mouth.h * hr * 0.5), 0, 0, Math.PI * 2); g.fill()
    g.strokeStyle = '#b8860b'; g.lineWidth = 5; g.beginPath(); g.arc(h, h, h - 4, 0, Math.PI * 2); g.stroke()
    this._faceTex.needsUpdate = true
  }

  /** Put a video on the head (same-site, blob: or https only). Returns { ok, error }. clearFaceVideo() goes back to the drawn face. */
  setFaceVideo (url) {
    if (!this._disc) return { ok: false, error: 'the receptionist has no head here' }
    if (!okVideoUrl(url)) return { ok: false, error: 'that address cannot be used for the head (use a file in assets/, a blob: or an https address)' }
    this.clearFaceVideo()
    const v = document.createElement('video')
    v.muted = true; v.loop = true; v.playsInline = true; v.crossOrigin = 'anonymous'; v.preload = 'auto'; v.src = url
    const play = v.play(); if (play && play.catch) play.catch(() => { /* needs a tap first on some phones: the drawn face stays until it can play */ })
    const tex = new THREE.VideoTexture(v); tex.colorSpace = THREE.SRGBColorSpace
    this._video = v; this._videoTex = tex
    this._disc.material.map = tex; this._disc.material.needsUpdate = true
    return { ok: true }
  }
  clearFaceVideo () {
    if (this._video) { try { this._video.pause(); this._video.removeAttribute('src'); this._video.load() } catch (_) { /* already gone */ } }
    if (this._videoTex) this._videoTex.dispose()
    this._video = null; this._videoTex = null
    if (this._disc && this._faceTex) { this._disc.material.map = this._faceTex; this._disc.material.needsUpdate = true; this._faceKey = ''; this._paintFace() }
  }

  /** V331: five plane panels in front of the feed frames. Each is a small canvas, repainted only when the wall moves. */
  _addFeedWall () {
    this._feed = []
    for (let i = 0; i < WALL_SLOTS; i++) {
      const cv = document.createElement('canvas'); cv.width = 264; cv.height = 240
      const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace
      const mat = new THREE.MeshBasicMaterial({ map: tex, toneMapped: false })
      const m = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 3.8), mat); m.name = 'lobby-feed-' + i
      m.position.set(19.4, 5, -10 - i * 4.8); m.rotation.y = -Math.PI / 2; m.raycast = () => {}; m.userData.omniLobby = true
      this.group.add(m); this._geos.push(m.geometry); this._mats.push(mat); this._feed.push({ cv, tex, mesh: m })
    }
    this._onFeed = (e) => this._paintFeed((e.detail && e.detail.window) || [], e.detail && e.detail.selected)
    window.addEventListener('omni:feed-changed', this._onFeed)
    this._paintFeed([], null)
  }
  _paintFeed (cards, selected) {
    if (!this._feed) return
    this._feed.forEach((p, i) => {
      const c = cards[i] || null, g = p.cv.getContext('2d'), W = p.cv.width, H = p.cv.height
      g.fillStyle = '#f7f8fa'; g.fillRect(0, 0, W, H)
      if (c) {
        const look = KIND_LOOK[c.kind] || KIND_LOOK.tip, head = c.channelTitle || look.label
        g.fillStyle = c.channelColor || look.color; g.fillRect(0, 0, W, 34); g.fillStyle = '#fff'; g.font = '700 17px "Courier New", monospace'; g.textBaseline = 'middle'; g.fillText(head, 12, 18)
        if (c.n > 1) { g.textAlign = 'right'; g.fillText((c.i + 1) + '/' + c.n, W - 10, 18); g.textAlign = 'left' }
        g.fillStyle = look.color; g.font = '700 13px "Courier New", monospace'; g.textBaseline = 'top'; g.fillText(look.label, 12, 40)
        g.fillStyle = '#1d2230'; g.font = '700 21px "Courier New", monospace'; g.textBaseline = 'top'
        wrapText(c.title, 21, 2).forEach((l, k) => g.fillText(l, 12, 60 + k * 25))
        g.fillStyle = '#3a4153'; g.font = '16px "Courier New", monospace'
        wrapText(c.body, 27, 6).forEach((l, k) => g.fillText(l, 12, 116 + k * 20))
        if (c.id === selected) { g.strokeStyle = '#b8860b'; g.lineWidth = 8; g.strokeRect(4, 4, W - 8, H - 8) }
      } else { g.fillStyle = '#aab0bd'; g.font = '18px "Courier New", monospace'; g.textBaseline = 'middle'; g.fillText('(empty)', 12, H / 2) }
      p.tex.needsUpdate = true
    })
  }

  /** V331: the fountain's water: a disc in the basin and a few hundred drops thrown up from the bowl (one Points object, moved a little each frame). */
  _addFountain () {
    const [fx, fz] = FOUNTAIN.pos
    const disc = new THREE.Mesh(new THREE.CircleGeometry(FOUNTAIN.radius - 0.12, 32), new THREE.MeshBasicMaterial({ color: 0x6bb7e8, transparent: true, opacity: 0.85, toneMapped: false, depthWrite: false }))
    disc.rotation.x = -Math.PI / 2; disc.position.set(fx, 0.62, fz); disc.raycast = () => {}; disc.userData.omniLobby = true; disc.name = 'lobby-water'
    this.group.add(disc); this._geos.push(disc.geometry); this._mats.push(disc.material)
    const N = 180, pos = new Float32Array(N * 3)
    this._dropSeed = Array.from({ length: N }, (_, i) => { const a = (i * 2.399963) % (Math.PI * 2), h = (i * 0.61803) % 1; return { a, vr: 0.5 + 0.9 * ((i * 0.37) % 1), vy: 3.6 + 1.8 * h, ph: ((i * 0.754877) % 1) * 1.15 } })
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    const pts = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0x3f95d6, size: 0.14, sizeAttenuation: true, transparent: true, opacity: 0.9, toneMapped: false, depthWrite: false }))
    pts.frustumCulled = false; pts.raycast = () => {}; pts.userData.omniLobby = true; pts.name = 'lobby-fountain'
    this.group.add(pts); this._geos.push(geo); this._mats.push(pts.material); this._water = { disc, pts, t: 0 }
    this._moveDrops(0)
  }
  _moveDrops (dt) {
    const w = this._water; if (!w) return
    w.t += dt; const a = w.pts.geometry.attributes.position, [fx, fz] = FOUNTAIN.pos, LIFE = 1.15
    for (let i = 0; i < this._dropSeed.length; i++) {
      const d = this._dropSeed[i], t = (w.t + d.ph) % LIFE
      a.setXYZ(i, fx + Math.cos(d.a) * d.vr * t, FOUNTAIN.jetY + d.vy * t - 4.9 * t * t, fz + Math.sin(d.a) * d.vr * t)
    }
    a.needsUpdate = true
  }

  /** The gate beams: amber with a translucent barrier while closed, green and open with a Guest badge. */
  _addGates (parts) {
    for (const p of parts) {
      const beam = new THREE.Mesh(new THREE.BoxGeometry(p.size[0], p.size[1], p.size[2]), new THREE.MeshBasicMaterial({ color: 0xd98a00, toneMapped: false }))
      beam.position.set(...p.pos)
      const panel = new THREE.Mesh(new THREE.BoxGeometry(p.size[0] - 0.1, 1.9, 0.04), new THREE.MeshBasicMaterial({ color: 0xd98a00, transparent: true, opacity: 0.32, depthWrite: false, toneMapped: false }))
      panel.position.set(p.pos[0], 1.25, p.pos[2]); panel.renderOrder = 3
      for (const m of [beam, panel]) { m.raycast = () => {}; m.userData.omniLobby = true; this.group.add(m); this._geos.push(m.geometry); this._mats.push(m.material) }
      this._gates.push({ beam, panel })
    }
    this._setGates(false)
  }
  _setGates (open) {
    this._gateOpen = open
    for (const g of this._gates) { g.beam.material.color.setHex(open ? 0x1f9d55 : 0xd98a00); g.panel.visible = !open }
  }
  _level () { const t = SERVICES.tooth; return t && Number.isFinite(t.level) ? t.level : 0 }

  /** Walls: keep the camera inside the room, stop it at closed gates (open gates pass only through the three lanes), push it off the columns. */
  _collide () {
    const cam = this.ctx.camera, p = cam.position
    if (!insideRoom(p)) { this._prev = null; return }   // outside the room (the fall, a far flight): free; the walls only hold you once you are in
    const open = this._level() >= 1
    const prev = this._prev || { x: p.x, y: p.y, z: p.z }
    const r = constrain(prev, { x: p.x, y: p.y, z: p.z }, { gatesOpen: open })
    if (r.hit) {
      const dx = r.x - p.x, dy = r.y - p.y, dz = r.z - p.z
      p.set(r.x, r.y, r.z)
      const o = SERVICES.orbit && SERVICES.orbit.controls; if (o && o.target) o.target.set(o.target.x + dx, o.target.y + dy, o.target.z + dz)   // the pivot moves with you so the orbit does not pull you back in
    }
    this._prev = { x: p.x, y: p.y, z: p.z }
  }

  setVisible (on) { this.visible = !!on; if (this.group) this.group.visible = this.visible }

  update (delta) {
    if (!this.visible || !this._face) { this._prev = null; return }
    const open = this._level() >= 1; if (open !== this._gateOpen) this._setGates(open)
    this._collide()
    if (!this._feedShown && SERVICES.feed) { this._feedShown = true; const g = SERVICES.feed.get(); this._paintFeed(g.window, g.selected) }
    if (this._water) { const post = SERVICES.post && SERVICES.post.get && SERVICES.post.get(), calm = !!post && post.mode === 'low'; this._water.pts.visible = !calm; if (!calm) this._moveDrops(Math.min(0.1, Math.max(0, Number.isFinite(delta) ? delta : 0))) }
    const cam = this.ctx.camera
    this._face.rotation.y = Math.atan2(cam.position.x - this._facePos[0], cam.position.z - this._facePos[2])   // turn to face you (sideways only)
    this._faceT += Math.min(0.25, Math.max(0, Number.isFinite(delta) ? delta : 0))
    this._paintFace()
  }
  onResize () {}

  destroy () {
    if (this._onFeed) window.removeEventListener('omni:feed-changed', this._onFeed)
    window.removeEventListener('omni:context-changed', this._onCtx); window.removeEventListener('omni:user-landed', this._onLanded); window.removeEventListener('omni:walk-refused', this._onRefused); window.removeEventListener('omni:tooth-refused', this._onRefused)
    const el = this.ctx.renderer && this.ctx.renderer.domElement; if (el) { el.removeEventListener('pointerdown', this._onDown); el.removeEventListener('pointerup', this._onUp) }
    this.clearFaceVideo(); if (this._faceTex) this._faceTex.dispose()
    this.unlock(); this._targetMeshes.clear()
    this._geos.forEach(g => g.dispose()); this._mats.forEach(m => m.dispose()); if (this._tex) this._tex.dispose()
    this._geos = []; this._mats = []; this._tex = null
    if (this.group) { this.ctx.scene.remove(this.group); this.group = null }
  }
}
