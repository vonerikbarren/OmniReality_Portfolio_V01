/**
 * modules/OmniAtrium.js (V333) - draws the tower above the lobby and moves you around in it. SERVICES.atrium.
 *
 * Context 'workstation': a tall cylinder with five numbered floors (utils/OmniAtriumModel.js), the spine in the middle with a numbered sign and ring
 * at each floor, a faint wall, and a cloud of tiny particles with now and then a spark that hops between neighbours (a thought passing). Take Me
 * There here is a glide: a smooth 3D path round the spine (never through it). Same shape as the lobby for the other systems: lock / unlock / go /
 * pick, 'omni:lobby-target', 'omni:walk-start' / 'omni:walk-done' { ok, id }. Touch, a key or the Stop button ends a glide. Reduce motion arrives at once
 * and the sparks stay off. The pods and the dome (V334) will be added to the floors; the CEO sphere (V335) will hang outside the top.
 *
 * Standard module contract: constructor(context, options) / init / update(delta SECONDS) / destroy / onResize.
 *   options.next (floorId) => target id to lock first    options.arrive (id) => void
 */
import * as THREE from 'three'
import * as A from '../utils/OmniAtriumModel.js'
import { SERVICES } from '../utils/OmniExtraKinds.js'
import { floorEmitters } from '../utils/OmniFloorsModel.js'
import { buildPods } from './OmniPods.js'
import * as O from '../utils/OmniOfficeModel.js'
import * as LB from '../utils/OmniLabsModel.js'

const INK = 0x2a2d36, GOLD = 0xd8b45a, WALL = 0xaab4c8, SPARK = new THREE.Color(0x3a5fd0), WHITE = new THREE.Color(0xffffff)

export default class OmniAtrium {
  constructor (context, options = {}) {
    this.ctx = context; this.o = options; this.id = 'workstation'; this.group = null; this.visible = false; this.locked = null
    this._geos = []; this._mats = []; this._tex = []; this._targetMeshes = new Map(); this._prev = null
    this._ray = new THREE.Raycaster(); this._down = null; this._glide = null; this.floor = 1
    this._rng = A.makeRng(20261230); this._sparks = []; this._sparkIn = 2; this._sparksOn = true; this._low = false
    this._onCtx = (e) => { const d = e && e.detail; if (!d) return; if (d.id === 'workstation') this.enter(d.source); else this.leave() }
    this._onDown = (e) => { this._down = { x: e.clientX, y: e.clientY, t: performance.now(), el: e.target }; if (this._glide) this.stop('touched the screen') }
    this._onKey = (e) => { if (this._glide && (e.key === 'Escape' || e.key === ' ')) this.stop('a key was pressed') }
    this._onUp = (e) => {
      const d = this._down; this._down = null
      if (!d || !this.visible || e.target !== d.el || e.target !== this.ctx.renderer?.domElement) return
      if (Math.hypot(e.clientX - d.x, e.clientY - d.y) > 6 || performance.now() - d.t > 450) return
      if (e.omniClaimed) return   // V347: the desktop orb took this tap
      const id = this.pick(e.clientX, e.clientY); if (id) this.go(id)
    }
  }

  init () {
    window.addEventListener('omni:context-changed', this._onCtx); window.addEventListener('keydown', this._onKey)
    const el = this.ctx.renderer && this.ctx.renderer.domElement
    if (el) { el.addEventListener('pointerdown', this._onDown); el.addEventListener('pointerup', this._onUp) }
  }
  onResize () {}

  _mat (opts) { const m = new THREE.MeshBasicMaterial({ toneMapped: false, ...opts }); this._mats.push(m); return m }
  _line (color, opacity) { const m = new THREE.LineBasicMaterial({ color, transparent: true, opacity }); this._mats.push(m); return m }
  _keep (g) { this._geos.push(g); return g }

  _sign (text, sub, w, h) {
    const c = document.createElement('canvas'); c.width = 256; c.height = Math.round(256 * h / w)
    const g = c.getContext('2d'); g.fillStyle = '#2a2d36'; g.fillRect(0, 0, c.width, c.height); g.strokeStyle = '#d8b45a'; g.lineWidth = 6; g.strokeRect(5, 5, c.width - 10, c.height - 10)
    g.fillStyle = '#f4f1e8'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '700 ' + Math.round(c.height * (sub ? 0.5 : 0.62)) + 'px "Courier New", monospace'; g.fillText(text, c.width / 2, c.height * (sub ? 0.42 : 0.52))
    if (sub) { g.fillStyle = '#d8b45a'; g.font = Math.round(c.height * 0.17) + 'px "Courier New", monospace'; g.fillText(sub, c.width / 2, c.height * 0.82) }
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; this._tex.push(tex)
    return new THREE.Mesh(this._keep(new THREE.PlaneGeometry(w, h)), this._mat({ map: tex, side: THREE.DoubleSide }))
  }

  enter (source) {
    if (this.group) { this.setVisible(true); return }
    const R = A.ATRIUM.radius, H = A.TOP_Y + 60, g = new THREE.Group(); g.name = 'OmniAtrium'; this.group = g
    // the wall: a faint open cylinder, vertical mullions, and a ring at every floor
    const wall = new THREE.Mesh(this._keep(new THREE.CylinderGeometry(R, R, H, 64, 1, true)), this._mat({ color: WALL, transparent: true, opacity: 0.07, side: THREE.DoubleSide, depthWrite: false }))
    wall.position.y = H / 2 - 10; wall.raycast = () => {}; g.add(wall)
    const mull = []; for (let i = 0; i < 48; i++) { const a = (i / 48) * Math.PI * 2; mull.push(Math.cos(a) * R, -10, Math.sin(a) * R, Math.cos(a) * R, H - 10, Math.sin(a) * R) }
    const mg = this._keep(new THREE.BufferGeometry()); mg.setAttribute('position', new THREE.Float32BufferAttribute(mull, 3)); const ml = new THREE.LineSegments(mg, this._line(0x7d8494, 0.35)); ml.raycast = () => {}; g.add(ml)
    for (let n = 1; n <= A.ATRIUM.floors; n++) {
      const y = A.floorY(n)
      const ring = new THREE.Mesh(this._keep(new THREE.RingGeometry(R - 0.5, R, 96)), this._mat({ color: GOLD, side: THREE.DoubleSide })); ring.rotation.x = -Math.PI / 2; ring.position.y = y; ring.raycast = () => {}; g.add(ring)
      const disc = new THREE.Mesh(this._keep(new THREE.RingGeometry(A.ATRIUM.spineR + 1, R - 0.5, 96)), this._mat({ color: WALL, transparent: true, opacity: 0.1, side: THREE.DoubleSide, depthWrite: false })); disc.rotation.x = -Math.PI / 2; disc.position.y = y; disc.raycast = () => {}; g.add(disc)
      // the floor signal: a ring round the spine and a numbered sign facing out four ways
      const sr = new THREE.Mesh(this._keep(new THREE.TorusGeometry(A.ATRIUM.spineR + 1.6, 0.14, 8, 40)), this._mat({ color: GOLD })); sr.rotation.x = Math.PI / 2; sr.position.y = y + 3; sr.raycast = () => {}; g.add(sr)
      for (let k = 0; k < 4; k++) { const s = this._sign(String(n), 'FLOOR', 3.2, 3.2); const a = (k / 4) * Math.PI * 2; s.position.set(Math.cos(a) * (A.ATRIUM.spineR + 0.1), y + 3, Math.sin(a) * (A.ATRIUM.spineR + 0.1)); s.rotation.y = Math.PI / 2 - a; s.raycast = () => {}; g.add(s) }
      const rs = this._sign(String(n), 'FLOOR', 6, 6); rs.position.set(-R + 0.4, y + 6, 0); rs.rotation.y = Math.PI / 2; rs.raycast = () => {}; g.add(rs)   // a big number on the wall too
    }
    const spine = new THREE.Mesh(this._keep(new THREE.CylinderGeometry(A.ATRIUM.spineR, A.ATRIUM.spineR, H, 24)), this._mat({ color: INK })); spine.position.y = H / 2 - 10; spine.raycast = () => {}; g.add(spine)
    // doors on the wall: the lift to the lobby (floor 1) and a placeholder for the CEO's sphere (top floor, V335 makes it real)
    const lift = new THREE.Mesh(this._keep(new THREE.BoxGeometry(0.6, 8, 8)), this._mat({ color: GOLD })); lift.position.set(-R + 0.6, 4, 0); lift.raycast = () => {}; g.add(lift)
    const ls = this._sign('LOBBY', 'LIFT', 7, 3.2); ls.position.set(-R + 1.1, 10.5, 0); ls.rotation.y = Math.PI / 2; ls.raycast = () => {}; g.add(ls)
    const sph = new THREE.Group(); sph.name = 'atrium-sphere'; sph.position.set(A.SPHERE.x, A.SPHERE.homeY, 0); g.add(sph); this._sph = sph
    const wf = new THREE.Mesh(this._keep(new THREE.SphereGeometry(A.SPHERE.r, 24, 16)), this._mat({ color: GOLD, wireframe: true, transparent: true, opacity: 0.55 })); wf.raycast = () => {}; sph.add(wf)
    const sh = new THREE.Mesh(this._keep(new THREE.SphereGeometry(A.SPHERE.r - 0.2, 24, 16)), this._mat({ color: 0xf1e6c4, transparent: true, opacity: 0.1, side: THREE.BackSide, depthWrite: false })); sh.raycast = () => {}; sph.add(sh)
    const cc = document.createElement('canvas'); cc.width = cc.height = 128; const cx = cc.getContext('2d'); cx.fillStyle = '#d8b45a'; cx.beginPath(); cx.arc(64, 64, 60, 0, Math.PI * 2); cx.fill(); cx.strokeStyle = '#2a2d36'; cx.lineWidth = 5; cx.stroke(); cx.fillStyle = '#2a2d36'; cx.beginPath(); cx.arc(44, 54, 6, 0, Math.PI * 2); cx.arc(84, 54, 6, 0, Math.PI * 2); cx.fill(); cx.beginPath(); cx.arc(64, 74, 20, 0.2, Math.PI - 0.2); cx.stroke()
    const ct = new THREE.CanvasTexture(cc); ct.colorSpace = THREE.SRGBColorSpace; this._tex.push(ct); const ceoFig = new THREE.Sprite(new THREE.SpriteMaterial({ map: ct, toneMapped: false })); this._mats.push(ceoFig.material); ceoFig.scale.set(6, 6, 1); ceoFig.position.set(8, 0, 0); ceoFig.name = 'sphere-ceo'; ceoFig.raycast = () => {}; sph.add(ceoFig)
    const door = this._sign('OMNIMUS', 'DOOR', 6, 2.8); door.position.set(0, 6, -10); door.rotation.y = 0; door.raycast = () => {}; sph.add(door)
    const cs = this._sign('CEO', 'TOP FLOOR', 7, 3.2); cs.position.set(R - 0.6, A.TOP_Y + 9, 0); cs.rotation.y = -Math.PI / 2; cs.raycast = () => {}; g.add(cs)
    for (const t of [...A.TARGETS, ...O.MEET_TARGETS, ...LB.TARGETS]) { const m = new THREE.Mesh(this._keep(new THREE.SphereGeometry(t.r, 8, 6)), this._mat({ visible: false })); m.position.set(...t.pos); m.name = 'atrium-target-' + t.id; m.userData.atriumTarget = t.id; g.add(m); this._targetMeshes.set(t.id, m) }
    this._area = 'tower'; this._pods = buildPods(THREE, g, 4); this._addManager(g); this._addLabs(g)
    this._addThoughts(g)
    this.ctx.scene.add(g); this.visible = true
    const tooth = SERVICES.tooth; if (tooth && tooth.setEmitters) tooth.setEmitters(floorEmitters('workstation'))
    this._prev = null
    if (source !== 'landing') this._place()
    if (this.o.arrive) this.o.arrive('workstation')
    const next = this.o.next ? this.o.next('workstation') : 'floor3'; this.lock(next || 'floor3')
  }

  /** The floor manager: a round figure (a face on a disc, like the receptionist and the CEO) standing near your desk. */
  _addManager (g) {
    const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d')
    x.fillStyle = '#e8dfc8'; x.beginPath(); x.arc(64, 64, 60, 0, Math.PI * 2); x.fill(); x.strokeStyle = '#2a2d36'; x.lineWidth = 5; x.stroke()
    x.fillStyle = '#2a2d36'; x.beginPath(); x.arc(44, 54, 6, 0, Math.PI * 2); x.arc(84, 54, 6, 0, Math.PI * 2); x.fill(); x.lineWidth = 5; x.beginPath(); x.arc(64, 74, 20, 0.2, Math.PI - 0.2); x.stroke()
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; this._tex.push(tex)
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, toneMapped: false })); this._mats.push(sp.material); sp.scale.set(3.2, 3.2, 1); sp.position.set(...A.MANAGER_POS); sp.name = 'atrium-manager'; sp.raycast = () => {}; g.add(sp); this._manager = sp
    const lab = this._sign('MANAGER', 'FLOOR 3', 3.6, 1.6); lab.position.set(A.MANAGER_POS[0], A.MANAGER_POS[1] + 2.6, A.MANAGER_POS[2]); lab.raycast = () => {}; g.add(lab)
  }

  /** The thought particles: one Points object (a slow drift of the whole cloud) and a small pool of spark lines. */
  _addThoughts (g) {
    const P = A.PARTICLES; this._cloud = A.makeCloud(P.count, 7)
    const geo = this._keep(new THREE.BufferGeometry()); geo.setAttribute('position', new THREE.Float32BufferAttribute(this._cloud.slice(), 3))
    this._pts = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0x5b6a9a, size: P.size, sizeAttenuation: true, transparent: true, opacity: 0.8, depthWrite: false, toneMapped: false })); this._mats.push(this._pts.material)
    this._pts.frustumCulled = false; this._pts.raycast = () => {}; this._pts.name = 'atrium-thoughts'; this._thoughts = new THREE.Group(); this._thoughts.add(this._pts); g.add(this._thoughts)
    const maxSeg = P.maxSparks * (P.hops[1] + 1)
    this._sparkGeo = this._keep(new THREE.BufferGeometry()); this._sparkPos = new Float32Array(maxSeg * 6); this._sparkCol = new Float32Array(maxSeg * 6)
    this._sparkGeo.setAttribute('position', new THREE.BufferAttribute(this._sparkPos, 3)); this._sparkGeo.setAttribute('color', new THREE.BufferAttribute(this._sparkCol, 3)); this._sparkGeo.setDrawRange(0, 0)
    const sm = new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.9, toneMapped: false }); this._mats.push(sm)
    this._sparkLines = new THREE.LineSegments(this._sparkGeo, sm); this._sparkLines.frustumCulled = false; this._sparkLines.raycast = () => {}; this._sparkLines.name = 'atrium-sparks'; this._thoughts.add(this._sparkLines)
    this._sparkIn = A.nextSparkIn(this._rng); this._t = 0
  }
  _reduced () { try { return !!window.matchMedia('(prefers-reduced-motion: reduce)').matches } catch (_) { return false } }
  /** Sparks off, or fewer particles, when asked (Omni Atrium set sparks(off)) or in the lightest post mode. */
  setSparks (on) { this._sparksOn = !!on; if (!on) { this._sparks = []; if (this._sparkGeo) this._sparkGeo.setDrawRange(0, 0) } }
  get sparksOn () { return this._sparksOn }

  _updateThoughts (dt) {
    if (!this._thoughts) return
    const post = SERVICES.post && SERVICES.post.get && SERVICES.post.get(), low = !!post && post.mode === 'low'
    if (low !== this._low) { this._low = low; this._pts.geometry.setDrawRange(0, low ? A.PARTICLES.lowCount : A.PARTICLES.count) }
    const calm = this._reduced(); this._t += dt
    if (!calm) { this._thoughts.rotation.y += dt * 0.012; this._thoughts.position.y = Math.sin(this._t * 0.15) * 0.8 }
    if (calm || low || !this._sparksOn) { if (this._sparks.length) { this._sparks = []; this._sparkGeo.setDrawRange(0, 0) } return }
    this._sparkIn -= dt
    if (this._sparkIn <= 0 && this._sparks.length < A.PARTICLES.maxSparks) { const path = A.planSpark(this._cloud, this._rng); if (path.length) this._sparks.push({ path, age: 0 }); this._sparkIn = A.nextSparkIn(this._rng) }
    let n = 0; const pos = this._sparkPos, col = this._sparkCol, c = this._cloud
    this._sparks = this._sparks.filter(s => (s.age += dt) < A.PARTICLES.sparkSeconds)
    for (const s of this._sparks) {
      const segs = s.path.length - 1
      for (let i = 0; i < segs; i++) {
        const lv = A.sparkLevel(i, segs, s.age); if (lv <= 0.01) continue
        const a = s.path[i] * 3, b = s.path[i + 1] * 3, o = n * 6
        pos[o] = c[a]; pos[o + 1] = c[a + 1]; pos[o + 2] = c[a + 2]; pos[o + 3] = c[b]; pos[o + 4] = c[b + 1]; pos[o + 5] = c[b + 2]
        const k = Math.min(1, lv), r = WHITE.r + (SPARK.r - WHITE.r) * k, gg = WHITE.g + (SPARK.g - WHITE.g) * k, bb = WHITE.b + (SPARK.b - WHITE.b) * k
        col[o] = col[o + 3] = r; col[o + 1] = col[o + 4] = gg; col[o + 2] = col[o + 5] = bb; n++
      }
    }
    this._sparkGeo.setDrawRange(0, n * 2); this._sparkGeo.attributes.position.needsUpdate = true; this._sparkGeo.attributes.color.needsUpdate = true
  }

  leave () {
    if (!this.group) return
    this.stop('you left'); this.unlock(); this._dispose(); this.visible = false
    const tooth = SERVICES.tooth; if (tooth && tooth.resetEmitters) tooth.resetEmitters()
  }

  _place () {
    const cam = this.ctx.camera, orbit = SERVICES.orbit
    if (orbit && orbit.disable) orbit.disable()
    cam.position.set(...A.SPAWN.pos); cam.lookAt(...A.SPAWN.look)
    if (orbit && orbit.controls) orbit.controls.target.set(0, A.SPAWN.pos[1] + 10, 0)
    if (orbit && orbit.enable) orbit.enable()
    this.floor = 1
  }

  // --- the same things the lobby does for its own targets
  _tgt (id) { return A.targetById(id) || O.meetTargetById(id) || LB.targetById(id) }
  lock (id) {
    const t = this._tgt(id), m = this._targetMeshes.get(id); if (!t || !m) return false
    this.locked = id; const tg = SERVICES.targeting; if (tg && tg.lockOn) tg.lockOn(m, t.label)
    window.dispatchEvent(new CustomEvent('omni:lobby-target', { detail: { id, label: t.label, group: t.group } })); return true
  }
  unlock () {
    if (!this.locked) return
    this.locked = null; const tg = SERVICES.targeting; if (tg && tg.release) tg.release()
    window.dispatchEvent(new CustomEvent('omni:lobby-target', { detail: { id: null, label: '', group: '' } }))
  }
  pick (clientX, clientY) {
    const el = this.ctx.renderer.domElement, r = el.getBoundingClientRect()
    this._ray.setFromCamera({ x: ((clientX - r.left) / r.width) * 2 - 1, y: -((clientY - r.top) / r.height) * 2 + 1 }, this.ctx.camera)
    const hit = this._ray.intersectObjects([...this._targetMeshes.values()], false)[0]; return hit ? hit.object.userData.atriumTarget : null
  }
  setVisible (on) { this.visible = !!on; if (this.group) this.group.visible = this.visible }

  /** V335: call the CEO's sphere to your floor, step in, ride it up to its home. No fade: you watch it go. */
  _callSphere () {
    const cam = this.ctx.camera, sph = this._sph; if (!sph) return { ok: false, error: 'the sphere is not here' }
    if (this._inSphere) { window.dispatchEvent(new CustomEvent('omni:walk-done', { detail: { ok: true, id: 'ceotop' } })); return { ok: true, duration: 0 } }
    this.lock('ceotop'); this.stop('a new glide')
    const f = A.floorOf(cam.position.y), dockY = A.sphereDockY(f), eased = (x) => x * x * (3 - 2 * x)
    window.dispatchEvent(new CustomEvent('omni:walk-start', { detail: { id: 'ceotop', label: "the CEO's sphere", duration: 12 } }))
    if (this._reduced()) { sph.position.y = A.SPHERE.homeY; this._enterSphere(); return { ok: true, duration: 0 } }
    this._seq = { phase: 'call', t: 0, from: sph.position.y, to: dockY, dur: Math.max(0.05, A.sphereSeconds(sph.position.y - dockY) * (Math.abs(sph.position.y - dockY) < 0.1 ? 0.05 : 1)), eased }
    return { ok: true, duration: 12 }
  }
  _enterSphere () {
    const cam = this.ctx.camera, o = SERVICES.orbit, sy = this._sph.position.y; this._inSphere = true; this._seq = null
    if (o && o.disable) o.disable(); cam.position.set(A.SPHERE.x - 6, sy, 0); cam.lookAt(A.SPHERE.x + 10, sy, 0); if (o && o.controls) o.controls.target.set(A.SPHERE.x + 10, sy, 0); if (o && o.enable) o.enable()
    this._prev = null; window.dispatchEvent(new CustomEvent('omni:walk-done', { detail: { ok: true, id: 'ceotop' } }))
  }
  /** Step out of the sphere and glide back to floor 3 (the CEO's "back" choice). */
  leaveSphere () { this._inSphere = false; this._prev = null; const cam = this.ctx.camera; cam.position.set(A.ATRIUM.radius - 12, cam.position.y, 0); return this.go('floor3') }
  get inSphere () { return !!this._inSphere }

  /** Take Me There: glide to a target's stand. { ok, duration } or { ok: false, error }. */
  go (id) {
    if (id === 'meet') id = O.meetIdFor(this.ctx.camera.position.y)   // the pad's shortcut: the meeting sphere on the floor you are on
    if (id === 'labsdoor' && this.visible) return this._toLabs()
    if (id === 'labsback' && this.visible && this._area === 'labs') return this._fromLabs()
    if (id === 'ceotop' && this.visible) { { const D = SERVICES.dome; if (D && !D.get().carry) D.sit(false) } return this._callSphere() }
    if (this._inSphere) { this._inSphere = false; this._prev = null }
    const t = this._tgt(id); if (!t || !this.visible) return { ok: false, error: 'there is no "' + String(id).slice(0, 20) + '" here' }
    this.lock(id); this.stop('a new glide')
    { const D = SERVICES.dome; if (D && id !== 'mydesk' && !D.get().carry) D.sit(false) }
    const cam = this.ctx.camera, from = [cam.position.x, cam.position.y, cam.position.z], pts = this._area === 'labs' ? [from, [...t.stand]] : A.planGlide(from, t.stand), secs = A.glideSeconds(A.pathLength(pts))
    const orbit = SERVICES.orbit && SERVICES.orbit.controls, off = orbit && orbit.target ? [orbit.target.x - from[0], orbit.target.y - from[1], orbit.target.z - from[2]] : [0, 0, -10]
    if (this._reduced()) { this._arrive(id, t, pts[pts.length - 1]); return { ok: true, duration: 0 } }
    this._glide = { id, t, pts, secs, age: 0, off }
    window.dispatchEvent(new CustomEvent('omni:walk-start', { detail: { id, label: t.label, duration: secs } })); return { ok: true, duration: secs }
  }
  stop (why = 'stopped') {
    if (this._seq && (['enter', 'rise', 'labenter', 'fly'].includes(this._seq.phase))) return false
    if (this._seq && !this._glide) { this._seq = null; window.dispatchEvent(new CustomEvent('omni:walk-done', { detail: { ok: false, id: 'ceotop', reason: why } })); return true }
    if (!this._glide) return false
    this._seq = null
    const id = this._glide.id; this._glide = null
    window.dispatchEvent(new CustomEvent('omni:walk-done', { detail: { ok: false, id, reason: why } })); return true
  }
  _arrive (id, t, p) {
    const cam = this.ctx.camera, orbit = SERVICES.orbit
    if (orbit && orbit.disable) orbit.disable()
    cam.position.set(p[0], p[1], p[2])
    const look = t && t.look ? [...t.look] : id === 'ceotop' ? [A.ATRIUM.radius, p[1] + 2, 0] : id === 'liftback' ? [-A.ATRIUM.radius, p[1], 0] : id === 'mydesk' ? [p[0] - 10, p[1], p[2]] : id === 'manager' ? [A.MANAGER_POS[0], A.MANAGER_POS[1], A.MANAGER_POS[2]] : [0, p[1] + 4, 0]
    cam.lookAt(...look); if (orbit && orbit.controls) orbit.controls.target.set(...look)
    if (orbit && orbit.enable) orbit.enable()
    this._prev = null; this.floor = A.floorOf(p[1])
    window.dispatchEvent(new CustomEvent('omni:walk-done', { detail: { ok: true, id } }))
    if (t && t.room) window.dispatchEvent(new CustomEvent('omni:lab-door', { detail: { id, label: t.label, room: t.room } }))
    if (id === 'mydesk' && SERVICES.dome) SERVICES.dome.sit(true)
    if (id === 'manager' && SERVICES.manager) SERVICES.manager.open()
    if (/^meet\d$/.test(id)) { const f = Number(id.slice(4)); window.dispatchEvent(new CustomEvent('omni:meeting', { detail: { floor: f, people: SERVICES.office ? SERVICES.office.present(f) : [] } })) }
  }

  update (delta) {
    if (!this.visible) return
    const dt = Math.min(0.1, Math.max(0, Number.isFinite(delta) ? delta : 0))
    const cam = this.ctx.camera
    if (this._glide) {
      const gl = this._glide; gl.age += dt; const f = Math.min(1, gl.age / gl.secs), p = A.pointAt(gl.pts, f)
      cam.position.set(p[0], p[1], p[2]); const o = SERVICES.orbit && SERVICES.orbit.controls; if (o && o.target) o.target.set(p[0] + gl.off[0], p[1] + gl.off[1], p[2] + gl.off[2])
      this._prev = null
      if (f >= 1) { const g = this._glide; this._glide = null; if (g.then) g.then(); else this._arrive(g.id, g.t, g.pts[g.pts.length - 1]) }
    } else if (this._seq) {
      this._prev = null; this._stepSeq(dt)
    } else if (this._inSphere) {
      this._prev = null   // inside the sphere you are outside the wall on purpose
    } else {
      const prev = this._prev || { x: cam.position.x, y: cam.position.y, z: cam.position.z }, r = (this._area === 'labs' ? LB : A).constrain(prev, { x: cam.position.x, y: cam.position.y, z: cam.position.z })
      if (r.hit) { const dx = r.x - cam.position.x, dy = r.y - cam.position.y, dz = r.z - cam.position.z; cam.position.set(r.x, r.y, r.z); const o = SERVICES.orbit && SERVICES.orbit.controls; if (o && o.target) o.target.set(o.target.x + dx, o.target.y + dy, o.target.z + dz) }
      this._prev = { x: cam.position.x, y: cam.position.y, z: cam.position.z }
    }
    const fl = A.floorOf(cam.position.y); if (fl !== this.floor) { this.floor = fl; window.dispatchEvent(new CustomEvent('omni:atrium-floor', { detail: { floor: fl } })) }
    this._updateThoughts(dt)
  }

  // --- V336: OmniLabs: a second sphere at the floor 3 door, and the 2000 units to the lab corridor. Both spheres move only from the pad.
  _refuse (error) { window.dispatchEvent(new CustomEvent('omni:walk-refused', { detail: { error } })); return { ok: false, error } }
  _addLabs (g) {
    const L = LB.LABS, rot = Math.PI / 2, tube = new THREE.Group(); tube.name = 'omnilabs'; g.add(tube)
    const open = (len, op) => { const m = new THREE.Mesh(this._keep(new THREE.CylinderGeometry(L.tubeR, L.tubeR, len, 40, 1, true)), this._mat({ color: WALL, transparent: true, opacity: op, side: THREE.DoubleSide, depthWrite: false })); m.rotation.x = rot; m.raycast = () => {}; return m }
    const ringG = this._keep(new THREE.TorusGeometry(L.tubeR, 0.25, 6, 48)), ringM = this._mat({ color: GOLD })
    for (let k = 0; k < L.cylinders; k++) {
      const z = LB.cylStart(k), c = open(L.cylLen, 0.1); c.position.set(0, L.y, z + L.cylLen / 2); tube.add(c)
      for (const zz of [z, z + L.cylLen]) { const r = new THREE.Mesh(ringG, ringM); r.position.set(0, L.y, zz); r.raycast = () => {}; tube.add(r) }
    }
    for (let k = 0; k < LB.GAPS; k++) { const c = open(L.gapLen, 0.05); c.position.set(0, L.y, LB.gapStart(k) + L.gapLen / 2); tube.add(c) }
    const sg = this._keep(new THREE.SphereGeometry(L.sphereR, 14, 10)), wm = this._mat({ color: GOLD, wireframe: true, transparent: true, opacity: 0.4 }), fm = this._mat({ color: 0xf1e6c4, transparent: true, opacity: 0.12, depthWrite: false }), dg = this._keep(new THREE.PlaneGeometry(2.4, 3.8)), dm = this._mat({ color: INK, side: THREE.DoubleSide })
    for (const r of LB.ROOMS) {
      const a = new THREE.Mesh(sg, wm), b = new THREE.Mesh(sg, fm); a.position.set(...r.pos); b.position.set(...r.pos); a.raycast = b.raycast = () => {}; tube.add(a, b)
      const d = new THREE.Mesh(dg, dm); d.position.set(r.door[0] - r.side * 0.05, r.door[1] - 0.6, r.door[2]); d.rotation.y = r.side < 0 ? rot : -rot; d.raycast = () => {}; tube.add(d)
      const sn = this._sign(r.label, '', 3.2, 1.2); sn.position.set(r.door[0] - r.side * 0.1, r.door[1] + 2.1, r.door[2]); sn.rotation.y = r.side < 0 ? rot : -rot; sn.raycast = () => {}; tube.add(sn)
    }
    const es = this._sign('OMNILABS', 'LAB CORRIDOR', 14, 5); es.position.set(0, L.y + L.tubeR - 5, L.z0 + 2); es.rotation.y = Math.PI; es.raycast = () => {}; tube.add(es)
    // the Labs sphere: docked at the floor 3 door, on the +z side of the tower
    const R = A.ATRIUM.radius, y = A.floorY(3) + 12, ls = new THREE.Group(); ls.name = 'atrium-labsphere'; ls.position.set(0, y, R + 20); g.add(ls); this._labSph = ls; this._labHome = [0, y, R + 20]
    const w2 = new THREE.Mesh(this._keep(new THREE.SphereGeometry(14, 22, 14)), this._mat({ color: GOLD, wireframe: true, transparent: true, opacity: 0.55 })), s2 = new THREE.Mesh(this._keep(new THREE.SphereGeometry(13.8, 22, 14)), this._mat({ color: 0xf1e6c4, transparent: true, opacity: 0.1, side: THREE.BackSide, depthWrite: false })); w2.raycast = s2.raycast = () => {}; ls.add(w2, s2)
    const ds = this._sign('OMNILABS', 'DOOR', 6, 2.8); ds.position.set(0, 4, 8); ds.rotation.y = Math.PI; ds.raycast = () => {}; ls.add(ds)
  }
  _flightEmitters (labs) { const tooth = SERVICES.tooth; if (!tooth || !tooth.setEmitters) return; if (!labs) { tooth.setEmitters(floorEmitters('workstation')); return } tooth.setEmitters(LB.TARGETS.map(t => ({ id: t.id, label: t.label, type: 'information', pos: [t.pos[0], t.pos[1], t.pos[2]], range: 60, needs: 0 }))) }
  _toLabs () {
    const D = SERVICES.dome, cam = this.ctx.camera, eased = (x) => x * x * (3 - 2 * x)
    if (!SERVICES.labAccess || !SERVICES.labAccess.has()) return this._refuse('OmniLabs needs LabAccess: finish the OmniDome tutorial (the floor manager can show you)')
    if (this._area === 'labs') return { ok: false, error: 'you are already in OmniLabs' }
    this.lock('labsdoor'); this.stop('a new glide'); if (D && !D.get().carry) D.sit(false)
    window.dispatchEvent(new CustomEvent('omni:walk-start', { detail: { id: 'labsdoor', label: 'OmniLabs', duration: 14 } }))
    if (this._inSphere) { this._beginFlight(this._sph, 'out'); return { ok: true, duration: 14 } }
    const t = A.targetById('labsdoor'), from = [cam.position.x, cam.position.y, cam.position.z], pts = A.planGlide(from, t.stand), secs = A.glideSeconds(A.pathLength(pts)), ls = this._labSph
    const o = SERVICES.orbit && SERVICES.orbit.controls, off = [0, 0, 20]
    const enter = () => { const f2 = [cam.position.x, cam.position.y, cam.position.z]; this._seq = { phase: 'labenter', t: 0, dur: 1.4, eased, from: f2, to: [ls.position.x, ls.position.y, ls.position.z - 5], sph: ls, dirZ: 1, after: () => { this._inSphere = true; this._labCarrier = ls; this._beginFlight(ls, 'out') } } }
    if (this._reduced()) { cam.position.set(ls.position.x, ls.position.y, ls.position.z - 5); this._inSphere = true; this._labCarrier = ls; this._beginFlight(ls, 'out', true); return { ok: true, duration: 0 } }
    this._seq = { phase: 'walk', t: 0, dur: 1, eased }; this._glide = { id: 'labsdoor', t: null, pts, secs, age: 0, off, then: enter }
    void o; return { ok: true, duration: 14 }
  }
  /** V345: arrive at the start of the OmniLabs corridor on foot (the way out of the city tunnel), as if the sphere had just landed you. */
  arriveLabs () {
    if (!this.visible || !this.group) return { ok: false, error: 'the tower is not showing' }
    const cam = this.ctx.camera, o = SERVICES.orbit, L = LB.LABS
    this._seq = null; this._inSphere = false; this._prev = null; this._glide = null; this._area = 'labs'; this._flown = null
    if (o && o.disable) o.disable()
    cam.position.set(0, L.y, L.z0 + 14); cam.lookAt(0, L.y, L.z0 + 56); if (o && o.controls) o.controls.target.set(0, L.y, L.z0 + 56)
    this._flightEmitters(true); if (o && o.enable) o.enable(); this.lock('labsent')
    window.dispatchEvent(new CustomEvent('omni:atrium-area', { detail: { area: 'labs' } })); return { ok: true }
  }
  /** V345: step out of the OmniLabs corridor straight back to the tower (used by Retire), no sphere ride. */
  leaveLabsNow () {
    if (this._area !== 'labs') return { ok: true }
    const cam = this.ctx.camera, o = SERVICES.orbit, y3 = A.floorY(3) + 12, R = A.ATRIUM.radius
    this._seq = null; this._inSphere = false; this._prev = null; this._glide = null; this._area = 'tower'; this._flown = null
    cam.position.set(0, y3, R - 12); cam.lookAt(0, y3, 0); if (o && o.controls) o.controls.target.set(0, y3, 0); this._flightEmitters(false)
    window.dispatchEvent(new CustomEvent('omni:atrium-area', { detail: { area: 'tower' } })); return { ok: true }
  }
  _beginFlight (sph, dir, instant = false) {
    const cam = this.ctx.camera, eased = (x) => x * x * (3 - 2 * x), L = LB.LABS, y3 = A.floorY(3) + 12
    const from = [sph.position.x, sph.position.y, sph.position.z], rel = [cam.position.x - sph.position.x, cam.position.y - sph.position.y, cam.position.z - sph.position.z]
    const isCeo = sph === this._sph, to = dir === 'out' ? [0, L.y, L.z0 - 22] : (isCeo ? [A.SPHERE.x, y3, 0] : [...this._labHome])
    this._flightSph = sph; this._carrier = sph
    const q = { phase: 'fly', t: 0, dur: LB.flightSeconds(Math.hypot(to[0] - from[0], to[1] - from[1], to[2] - from[2])), eased, sph, from, to, rel, dir, dirZ: dir === 'out' ? 1 : -1 }
    this._inSphere = true; this._seq = q; this._prev = null
    if (!instant) { this._talkRide(sph, dir); this._startStreaks(from, to) }
    if (instant) { q.t = q.dur; this._stepSeq(0.001) }
  }
  _endFlight (q) {
    const cam = this.ctx.camera, o = SERVICES.orbit, L = LB.LABS, y3 = A.floorY(3) + 12, R = A.ATRIUM.radius
    this._seq = null; this._inSphere = false; this._prev = null; this._endTalk(q.sph); this._stopStreaks(); if (o && o.disable) o.disable()
    if (q.dir === 'out') {
      this._area = 'labs'; this._flown = q.sph; cam.position.set(0, L.y, L.z0 + 14); cam.lookAt(0, L.y, L.z0 + 56); if (o && o.controls) o.controls.target.set(0, L.y, L.z0 + 56)
      this._flightEmitters(true); if (o && o.enable) o.enable(); this.lock('labsent')
      window.dispatchEvent(new CustomEvent('omni:atrium-area', { detail: { area: 'labs' } })); window.dispatchEvent(new CustomEvent('omni:walk-done', { detail: { ok: true, id: 'labsdoor' } }))
    } else {
      const isCeo = q.sph === this._sph; this._area = 'tower'; this._flown = null
      if (isCeo) { q.sph.position.set(A.SPHERE.x, A.SPHERE.homeY, 0); cam.position.set(R - 12, y3, 0) } else cam.position.set(0, y3, R - 12)
      cam.lookAt(0, y3, 0); if (o && o.controls) o.controls.target.set(0, y3, 0); this._flightEmitters(false); if (o && o.enable) o.enable(); this.lock('floor3')
      window.dispatchEvent(new CustomEvent('omni:atrium-area', { detail: { area: 'tower' } })); window.dispatchEvent(new CustomEvent('omni:walk-done', { detail: { ok: true, id: 'labsback' } }))
    }
  }
  /** Somebody talks to you on the ride: the sphere attendant, or the CEO in his own sphere. */
  _talkRide (sph, dir) { const ceo = sph === this._sph, S = ceo ? SERVICES.ceo : SERVICES.attendant; if (S && S.open) S.open(ceo ? (dir === 'out' ? 'labs' : 'labsback') : (dir === 'out' ? 'out' : 'back')) }
  _endTalk (sph) { const S = sph === this._sph ? SERVICES.ceo : SERVICES.attendant; if (S && S.close) S.close() }
  /** Speed streaks: a still field of short lines along the flight path; the faster you go the longer they stretch. */
  _startStreaks (from, to) {
    this._stopStreaks(); if (this._reduced() || !this.group) return
    const n = 320, rng = A.makeRng(777), d = [to[0] - from[0], to[1] - from[1], to[2] - from[2]], dist = Math.hypot(...d) || 1, dir = d.map(v => v / dist)
    const up = Math.abs(dir[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], u = [dir[1] * up[2] - dir[2] * up[1], dir[2] * up[0] - dir[0] * up[2], dir[0] * up[1] - dir[1] * up[0]], ul = Math.hypot(...u), uu = u.map(v => v / ul)
    const w = [dir[1] * uu[2] - dir[2] * uu[1], dir[2] * uu[0] - dir[0] * uu[2], dir[0] * uu[1] - dir[1] * uu[0]]
    const seeds = new Float32Array(n * 3)
    for (let i = 0; i < n; i++) { const t = rng() * dist, a = rng() * Math.PI * 2, r = 7 + rng() * 38; for (let k = 0; k < 3; k++) seeds[i * 3 + k] = from[k] + dir[k] * t + (uu[k] * Math.cos(a) + w[k] * Math.sin(a)) * r }
    const geo = new THREE.BufferGeometry(), pos = new Float32Array(n * 6); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    const mat = new THREE.LineBasicMaterial({ color: 0xcfe0ff, transparent: true, opacity: 0.8, toneMapped: false, depthWrite: false }), lines = new THREE.LineSegments(geo, mat); lines.frustumCulled = false; lines.raycast = () => {}; lines.name = 'flight-streaks'
    this.group.add(lines); this._streaks = { lines, geo, mat, seeds, pos, dir, n }
  }
  _updateStreaks (q, dt) {
    const s = this._streaks; if (!s) return; const f = Math.min(1, q.t / q.dur), dist = Math.hypot(q.to[0] - q.from[0], q.to[1] - q.from[1], q.to[2] - q.from[2]), speed = dist * 6 * f * (1 - f) / q.dur
    const len = Math.min(70, speed * 0.05), cam = this.ctx.camera, c = [cam.position.x, cam.position.y, cam.position.z]; void dt
    for (let i = 0; i < s.n; i++) {
      const x = s.seeds[i * 3], y = s.seeds[i * 3 + 1], z = s.seeds[i * 3 + 2], near = Math.hypot(x - c[0], y - c[1], z - c[2]) < 260, L = near ? len : 0, o = i * 6
      s.pos[o] = x; s.pos[o + 1] = y; s.pos[o + 2] = z; s.pos[o + 3] = x - s.dir[0] * L; s.pos[o + 4] = y - s.dir[1] * L; s.pos[o + 5] = z - s.dir[2] * L
    }
    s.geo.attributes.position.needsUpdate = true; s.mat.opacity = Math.min(0.85, 0.15 + speed / 60)
  }
  _stopStreaks () { const s = this._streaks; if (!s) return; if (this.group) this.group.remove(s.lines); s.geo.dispose(); s.mat.dispose(); this._streaks = null }
  _fromLabs () {
    const cam = this.ctx.camera, eased = (x) => x * x * (3 - 2 * x), L = LB.LABS, sph = this._flown; if (!sph) return { ok: false, error: 'the sphere is not here' }
    this.lock('labsback'); this.stop('a new glide')
    const t = LB.targetById('labsback'), from = [cam.position.x, cam.position.y, cam.position.z], pts = [from, [...t.stand]], secs = A.glideSeconds(A.pathLength(pts))
    window.dispatchEvent(new CustomEvent('omni:walk-start', { detail: { id: 'labsback', label: 'the tower', duration: 14 } }))
    const enter = () => { const f2 = [cam.position.x, cam.position.y, cam.position.z]; this._seq = { phase: 'labenter', t: 0, dur: 1.4, eased, from: f2, to: [sph.position.x, sph.position.y, sph.position.z + 5], sph, dirZ: -1, after: () => this._beginFlight(sph, 'back') } }
    if (this._reduced()) { cam.position.set(sph.position.x, sph.position.y, sph.position.z + 5); this._beginFlight(sph, 'back', true); return { ok: true, duration: 0 } }
    this._seq = { phase: 'walk', t: 0, dur: 1, eased }; this._glide = { id: 'labsback', t: null, pts, secs, age: 0, off: [0, 0, -20], then: enter }; void L
    return { ok: true, duration: 14 }
  }
  /** Put the camera straight at a target (used after Omnimus: back at your desk). */
  land (id) { const t = this._tgt(id); if (!t || !this.visible) return false; this._seq = null; this._glide = null; this._inSphere = false; this._arrive(id, t, [...t.stand]); this.lock(id === 'mydesk' ? 'floor3' : id); return true }
  get area () { return this._area }

  _stepSeq (dt) {
    const q = this._seq, sph = this._sph, cam = this.ctx.camera, o = SERVICES.orbit && SERVICES.orbit.controls; q.t += dt; const f = Math.min(1, q.t / q.dur), e = q.eased(f)
    const look = (y) => { cam.lookAt(A.SPHERE.x + 10, y, 0); if (o && o.target) o.target.set(A.SPHERE.x + 10, y, 0) }
    if (q.phase === 'call') {
      sph.position.y = q.from + (q.to - q.from) * e
      if (f >= 1) {
        const from = [cam.position.x, cam.position.y, cam.position.z], stand = [A.SPHERE.standX, q.to, 0], pts = A.planGlide(from, stand), secs = A.glideSeconds(A.pathLength(pts)), off = [A.SPHERE.x + 10 - stand[0], 0, 0]
        this._seq = { phase: 'walk', t: 0, dur: 1, eased: q.eased, y: q.to }
        this._glide = { id: 'ceotop', t: null, pts, secs, age: 0, off, then: () => { this._seq = { phase: 'enter', t: 0, dur: 1.6, eased: q.eased, y: q.to, from: [cam.position.x, cam.position.y, cam.position.z] } } }
      }
    } else if (q.phase === 'labenter') {
      const sp = q.sph.position, tx = q.to; cam.position.set(q.from[0] + (tx[0] - q.from[0]) * e, q.from[1] + (tx[1] - q.from[1]) * e, q.from[2] + (tx[2] - q.from[2]) * e)
      cam.lookAt(sp.x, sp.y, sp.z + q.dirZ * 40); if (o && o.target) o.target.set(sp.x, sp.y, sp.z + q.dirZ * 40)
      if (f >= 1) q.after()
    } else if (q.phase === 'fly') {
      const sp = q.sph.position; sp.set(q.from[0] + (q.to[0] - q.from[0]) * e, q.from[1] + (q.to[1] - q.from[1]) * e, q.from[2] + (q.to[2] - q.from[2]) * e)
      cam.position.set(sp.x + q.rel[0], sp.y + q.rel[1], sp.z + q.rel[2]); cam.lookAt(sp.x, sp.y, sp.z + q.dirZ * 40); if (o && o.target) o.target.set(sp.x, sp.y, sp.z + q.dirZ * 40)
      this._updateStreaks(q, dt)
      if (f >= 1) this._endFlight(q)
    } else if (q.phase === 'enter') {
      const tx = A.SPHERE.x - 6; cam.position.set(q.from[0] + (tx - q.from[0]) * e, q.y, 0); look(q.y)
      if (f >= 1) { const dy = A.SPHERE.homeY - sph.position.y; this._seq = Math.abs(dy) < 0.1 ? null : { phase: 'rise', t: 0, dur: A.sphereSeconds(dy), eased: q.eased, from: sph.position.y, to: A.SPHERE.homeY }; if (!this._seq) this._enterSphere() }
    } else if (q.phase === 'rise') {
      const y = q.from + (q.to - q.from) * e; sph.position.y = y; cam.position.set(A.SPHERE.x - 6, y, 0); look(y)
      if (f >= 1) this._enterSphere()
    }
  }

  _dispose () {
    if (this.group) { this.ctx.scene.remove(this.group); this.group = null }
    this._geos.forEach(g => g.dispose()); this._mats.forEach(m => m.dispose()); this._tex.forEach(t => t.dispose())
    this._geos = []; this._mats = []; this._tex = []; if (this._pods) this._pods.dispose(); this._pods = null; this._manager = null; this._targetMeshes.clear(); this._stopStreaks(); this._sph = null; this._labSph = null; this._flown = null; this._area = 'tower'; this._seq = null; this._inSphere = false; this._thoughts = null; this._pts = null; this._sparks = []; this._glide = null
  }

  destroy () {
    window.removeEventListener('omni:context-changed', this._onCtx); window.removeEventListener('keydown', this._onKey)
    const el = this.ctx.renderer && this.ctx.renderer.domElement; if (el) { el.removeEventListener('pointerdown', this._onDown); el.removeEventListener('pointerup', this._onUp) }
    this.unlock(); this._dispose()
  }
}
