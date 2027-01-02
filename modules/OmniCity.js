/**
 * modules/OmniCity.js (V338) - draws OmniCity, the street outside the lobby, and moves you round it. SERVICES.city. Context 'omnicity'.
 *
 * The geometry comes from utils/OmniCityModel.js: the square plaza, OmniStarCorp (left, a tall round tower with its door), OmniServices (in front),
 * the two reserved plots, roads with lane dashes, seeded buildings with lit windows (one merged mesh), street lamps, two rivers with bridges, and a dusk sky.
 * Same shape as the lobby and the tower for the other systems: lock / unlock / go / pick, 'omni:lobby-target', 'omni:walk-start' / 'omni:walk-done'.
 * Take Me There glides up over the roofs and down again. No collision with the sky; the ground, the buildings and the tower stop you.
 * Standard module contract: constructor(context) / init / update(delta SECONDS) / destroy / onResize.
 */
import * as THREE from 'three'
import * as C from '../utils/OmniCityModel.js'
import { SERVICES } from '../utils/OmniExtraKinds.js'
import { pointAt, pathLength, makeRng } from '../utils/OmniAtriumModel.js'
import * as PN from '../utils/OmniPanelsModel.js'
import * as SK from '../utils/OmniCityTimeModel.js'
import { floorEmitters } from '../utils/OmniFloorsModel.js'
import * as TRE from '../utils/OmniCityTreeModel.js'
import * as TRL from '../utils/OmniTrailsModel.js'
import * as SKY from '../utils/OmniDataSkyModel.js'
import * as LT from '../utils/OmniLabTunnelModel.js'

export default class OmniCity {
  constructor (context, options = {}) {
    this.ctx = context; this.o = options; this.id = 'omnicity'; this.group = null; this.visible = false; this.locked = null; this._geos = []; this._mats = []; this._tex = []
    this.panel = null; this.heading = 'east'; this.sparks = 0; this.visited = new Set(); this._hops = []; this._hop = null; this._tiles = null; this._load()
    this._tint = []; this._skyMeshes = null; this._facTexes = []; this._cells = null; this._hourNow = null; this._tickIn = 0; this._relightIn = 30; this.timeMode = 'auto'; this.panelMode = 'special'; this._loadOpts()
    this._targetMeshes = new Map(); this._ray = new THREE.Raycaster(); this._down = null; this._glide = null; this._prev = null; this._list = null
    this._onCtx = (e) => { const d = e && e.detail; if (!d) return; if (d.id === 'omnicity') this.enter(); else this.leave() }
    this._onDown = (e) => { this._down = { x: e.clientX, y: e.clientY, t: performance.now(), el: e.target }; if (this._glide) this.stop('touched the screen') }
    this._onKey = (e) => { if (this._glide && (e.key === 'Escape' || e.key === ' ')) this.stop('a key was pressed') }
    this._onUp = (e) => {
      const d = this._down; this._down = null
      if (!d || !this.visible || e.target !== d.el || e.target !== this.ctx.renderer?.domElement) return
      if (Math.hypot(e.clientX - d.x, e.clientY - d.y) > 6 || performance.now() - d.t > 450) return
      const id = this.pick(e.clientX, e.clientY); if (id) this.go(id)
    }
  }
  init () {
    window.addEventListener('omni:context-changed', this._onCtx); window.addEventListener('keydown', this._onKey)
    const el = this.ctx.renderer && this.ctx.renderer.domElement; if (el) { el.addEventListener('pointerdown', this._onDown); el.addEventListener('pointerup', this._onUp) }
  }
  onResize () {}

  _mat (o, kind = 'shade') { const m = new THREE.MeshBasicMaterial({ toneMapped: false, ...o }); this._mats.push(m); if (kind !== 'none' && m.color) this._tint.push({ m, base: m.color.clone(), kind }); return m }
  _keep (g) { this._geos.push(g); return g }
  _canvas (w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c }
  _sign (text, sub, w, h, bg = '#2a2d36') {
    const c = this._canvas(512, Math.round(512 * h / w)), g = c.getContext('2d'); g.fillStyle = bg; g.fillRect(0, 0, c.width, c.height); g.strokeStyle = '#d8b45a'; g.lineWidth = 8; g.strokeRect(6, 6, c.width - 12, c.height - 12)
    g.fillStyle = '#f4f1e8'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '700 ' + Math.round(c.height * (sub ? 0.42 : 0.55)) + 'px "Courier New", monospace'; g.fillText(text, c.width / 2, c.height * (sub ? 0.4 : 0.52))
    if (sub) { g.fillStyle = '#d8b45a'; g.font = Math.round(c.height * 0.16) + 'px "Courier New", monospace'; g.fillText(sub, c.width / 2, c.height * 0.8) }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; this._tex.push(t)
    return new THREE.Mesh(this._keep(new THREE.PlaneGeometry(w, h)), this._mat({ map: t, side: THREE.DoubleSide }, 'none'))
  }
  _facade () {
    const c = this._canvas(256, 256), t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; this._tex.push(t); this._facTexes.push(t)
    if (!this._facCanvas) { this._facCanvas = c; const rng = makeRng(5); this._cells = Array.from({ length: 64 }, (_, i) => ({ lit: i > 7 && (i % 8) > 0 && rng() < 0.4, warm: rng() < 0.7, shine: rng() < 0.1 })) } else t.image = this._facCanvas
    this._drawFacade(); return t
  }
  /** Paint the window picture for the time of day: dark with lit windows at night, pale glass in the day. */
  _drawFacade () {
    const c = this._facCanvas; if (!c) return; const g = c.getContext('2d'), night = SK.nightAmount(this._hourNow == null ? SK.FIXED_HOUR.day : this._hourNow), hex = (n) => '#' + n.toString(16).padStart(6, '0')
    g.fillStyle = hex(SK.mixColor(0xa7adba, 0x161a26, night)); g.fillRect(0, 0, 256, 256)
    this._cells.forEach((cell, i) => { const r = Math.floor(i / 8), q = i % 8; let col
      if (night > 0.45 && cell.lit) col = cell.warm ? '#ffd88a' : '#bfe2ff'
      else if (night <= 0.45 && cell.shine) col = '#e3f0fb'
      else col = hex(SK.mixColor(0x6d86a3, 0x232a3c, night))
      g.fillStyle = col; g.fillRect(q * 32 + 6, r * 32 + 7, 20, 17) })
    for (const t of this._facTexes) t.needsUpdate = true
  }
  /** Switch about a fifth of the windows on or off, so the buildings never sit still. */
  _relight () { if (!this._cells) return; for (let i = 8; i < 64; i++) if (i % 8 && Math.random() < 0.2) { const c = this._cells[i]; c.lit = !c.lit; c.warm = Math.random() < 0.7; c.shine = Math.random() < 0.1 } this._drawFacade() }
  _box (w, h, d, color, x, y, z) { const m = new THREE.Mesh(this._keep(new THREE.BoxGeometry(w, h, d)), this._mat({ color })); m.position.set(x, y, z); m.raycast = () => {}; this.group.add(m); return m }

  enter () {
    if (this.group) { this.setVisible(true); this._place(); return }
    const g = new THREE.Group(); g.name = 'OmniCity'; this.group = g
    const K = C.CITY, list = C.buildings(); this._list = list.map(b => ({ x: b.x, z: b.z, w: b.w, d: b.d, h: b.h }))
    // sky (dusk) and ground
    { const sg = this._keep(new THREE.SphereGeometry(6000, 24, 16)), n = sg.attributes.position.count, cols = new Float32Array(n * 3), top = new THREE.Color(0x14173a), mid = new THREE.Color(0x6b4a7a), low = new THREE.Color(0xf2a96a), t = new THREE.Color()
      for (let i = 0; i < n; i++) { const y = sg.attributes.position.getY(i) / 6000; if (y > 0.18) t.copy(mid).lerp(top, Math.min(1, (y - 0.18) / 0.6)); else t.copy(low).lerp(mid, Math.max(0, (y + 0.05) / 0.23)); cols[i * 3] = t.r; cols[i * 3 + 1] = t.g; cols[i * 3 + 2] = t.b }
      sg.setAttribute('color', new THREE.BufferAttribute(cols, 3)); const sky = new THREE.Mesh(sg, this._mat({ vertexColors: true, side: THREE.BackSide, depthWrite: false, fog: false }, 'none')); sky.renderOrder = -10; sky.raycast = () => {}; g.add(sky); this._sky = sky
      const sunM = new THREE.Mesh(this._keep(new THREE.SphereGeometry(150, 16, 12)), this._mat({ color: 0xfff1b8, depthWrite: false, fog: false }, 'none')), moonM = new THREE.Mesh(this._keep(new THREE.SphereGeometry(110, 16, 12)), this._mat({ color: 0xdfe6f5, depthWrite: false, fog: false }, 'none')); sunM.renderOrder = moonM.renderOrder = -9; sunM.raycast = moonM.raycast = () => {}; sky.add(sunM, moonM); this._skyMeshes = { sun: sunM, moon: moonM } }
    { const gm = new THREE.Mesh(this._keep(new THREE.PlaneGeometry(4000, 4000)), this._mat({ color: 0x1b1e27 })); gm.rotation.x = -Math.PI / 2; gm.position.y = -0.1; gm.raycast = () => {}; g.add(gm) }
    // blocks (paved pads between the roads), the plaza
    { const pg = this._keep(new THREE.BoxGeometry(K.block, 0.12, K.block)), pm = this._mat({ color: 0x2c313d }), cells = []
      for (let i = -11; i < 11; i++) for (let j = -11; j < 11; j++) { const x = (i + 0.5) * K.pitch, z = (j + 0.5) * K.pitch; if (Math.abs(x) > K.half || Math.abs(z) > K.half || C.inPlaza(x, z, K.block / 2 + 8) || C.onReserved(x, z, 8, 8, 6)) continue; cells.push([x, z]) }
      const im = new THREE.InstancedMesh(pg, pm, cells.length), d = new THREE.Object3D(); cells.forEach(([x, z], i) => { d.position.set(x, 0.02, z); d.updateMatrix(); im.setMatrixAt(i, d.matrix) }); im.frustumCulled = false; im.raycast = () => {}; g.add(im)
      this._box(K.plazaHalf * 2, 0.2, K.plazaHalf * 2, 0x8f8f8c, 0, 0.05, 0)
      const ob = new THREE.Mesh(this._keep(new THREE.ConeGeometry(3, 16, 4)), this._mat({ color: 0xb8b8b4 })); ob.position.set(0, 8, 0); ob.raycast = () => {}; g.add(ob) }
    // roads and the square: rows of square tiles the colour of the road (asphalt) or of cement (the square); lamps along the roads
    { const all = PN.allPanels(), tg = this._keep(new THREE.BoxGeometry(6.7, 0.1, 6.7)), onLine = (v) => Math.abs(v - Math.round(v / K.pitch) * K.pitch) < 0.01, nearLine = (v) => Math.abs(v - Math.round(v / K.pitch) * K.pitch) < 7.01, tiles = [], seen = new Set()
      const add = (x, z, y, cement) => { const k = x + ',' + z; if (seen.has(k)) return; seen.add(k); tiles.push([x, z, y, cement]) }
      for (const p of all) {
        const y = PN.panelY(p) - 0.02, plaza = Math.abs(p.x) <= K.plazaHalf - 3 && Math.abs(p.z) <= K.plazaHalf - 3
        if (plaza) { add(p.x, p.z, y, true); continue }
        if (onLine(p.x)) { add(p.x - 3.5, p.z, y, false); add(p.x + 3.5, p.z, y, false) }
        else if (onLine(p.z) && !nearLine(p.x)) { add(p.x, p.z - 3.5, y, false); add(p.x, p.z + 3.5, y, false) }
      }
      const asphalt = tiles.filter(t => !t[3]), cement = tiles.filter(t => t[3]), d = new THREE.Object3D()
      for (const [list, col] of [[asphalt, 0x3a3d46], [cement, 0x9a9a96]]) { const im = new THREE.InstancedMesh(tg, this._mat({ color: col }), list.length); list.forEach(([x, z, y], i) => { d.position.set(x, y, z); d.updateMatrix(); im.setMatrixAt(i, d.matrix) }); im.frustumCulled = false; im.raycast = () => {}; im.name = col === 0x3a3d46 ? 'city-road-tiles' : 'city-cement-tiles'; g.add(im) }
      const segs = C.roadSegments(), lg = this._keep(new THREE.BoxGeometry(1.1, 1.1, 1.1)), pg = this._keep(new THREE.CylinderGeometry(0.22, 0.28, 9, 6)), pm = this._mat({ color: 0x3a3f4b }), lamps = []
      this._lampMat = this._mat({ color: 0xffe2a0 }, 'lamp')
      for (const s0 of segs) for (const side of [-1, 1]) { const off = side * (K.road / 2 + 1.2), p = s0.axis === 'z' ? [s0.x + off, s0.z + (side * 17)] : [s0.x + (side * 17), s0.z + off]; if (!C.inRiver(p[0], p[1], 6) && !C.inPlaza(p[0], p[1], 4)) lamps.push(p) }
      const pi = new THREE.InstancedMesh(pg, pm, lamps.length), li = new THREE.InstancedMesh(lg, this._lampMat, lamps.length); lamps.forEach(([x, z], i) => { d.position.set(x, 4.5, z); d.updateMatrix(); pi.setMatrixAt(i, d.matrix); d.position.set(x, 9.3, z); d.updateMatrix(); li.setMatrixAt(i, d.matrix) }); pi.frustumCulled = li.frustumCulled = false; pi.raycast = li.raycast = () => {}; g.add(pi, li) }
    // buildings (one merged mesh) and the facade picture
    { const m = C.buildingMesh(list), geo = this._keep(new THREE.BufferGeometry()); geo.setAttribute('position', new THREE.Float32BufferAttribute(m.positions, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(m.uvs, 2)); geo.setAttribute('color', new THREE.Float32BufferAttribute(m.colors, 3)); geo.setIndex(m.indices); geo.computeBoundingSphere()
      const mesh = new THREE.Mesh(geo, this._mat({ map: this._facade(), vertexColors: true })); mesh.raycast = () => {}; mesh.name = 'city-buildings'; g.add(mesh) }
    // rivers (ribbons) and bridges
    { const ribbon = (pts) => { const pos = [], idx = []; pts.forEach(([x, z, nx, nz], i) => { const w = K.riverW / 2; pos.push(x - nx * w, 0.08, z - nz * w, x + nx * w, 0.08, z + nz * w); if (i) { const a = (i - 1) * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2) } }); const rg = this._keep(new THREE.BufferGeometry()); rg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); rg.setIndex(idx); const rm = new THREE.Mesh(rg, this._mat({ color: 0x2f6fb5, transparent: true, opacity: 0.88, side: THREE.DoubleSide, depthWrite: false })); rm.raycast = () => {}; rm.name = 'city-river'; g.add(rm) }
      const A = [], B = []; for (let x = -K.half; x <= K.half; x += 20) { const dz = (riverZ => (riverZ(x + 1) - riverZ(x - 1)) / 2)(C.riverZ), l = Math.hypot(1, dz); A.push([x, C.riverZ(x), -dz / l, 1 / l]) }
      for (let z = C.RIVER_B.from; z <= K.half; z += 20) { const dx = (C.riverX(z + 1) - C.riverX(z - 1)) / 2, l = Math.hypot(1, dx); B.push([C.riverX(z), z, 1 / l, -dx / l]) }
      ribbon(A); ribbon(B)
      for (const b of C.bridges()) this._box(b.w, 0.9, b.d, 0x8b8f9c, b.x, 0.5, b.z) }
    // OmniStarCorp (left): a tall round tower with its door facing the square
    { const c = K.corp, t = this._facade(); t.repeat.set(12, 7); t.needsUpdate = true; const m = new THREE.Mesh(this._keep(new THREE.CylinderGeometry(c.r, c.r, c.h, 48, 1, false)), this._mat({ map: t, color: 0xd8dcea })); m.position.set(c.x, c.h / 2, c.z); m.name = 'city-corp'; m.raycast = () => {}; g.add(m)
      for (const y of [40, 80, 120, 160, 200]) { const r = new THREE.Mesh(this._keep(new THREE.TorusGeometry(c.r + 0.3, 0.7, 6, 64)), this._mat({ color: 0xd8b45a })); r.rotation.x = Math.PI / 2; r.position.set(c.x, y, c.z); r.raycast = () => {}; g.add(r) }
      const cap = new THREE.Mesh(this._keep(new THREE.CylinderGeometry(c.r + 2, c.r + 2, 3, 48)), this._mat({ color: 0xd8b45a })); cap.position.set(c.x, c.h + 1.5, c.z); cap.raycast = () => {}; g.add(cap)
      this._box(1.2, 7.5, 6.2, 0xd8b45a, c.x + c.r + 0.1, 3.75, 0); this._box(1, 7, 5.4, 0xfff0c8, c.x + c.r + 0.3, 3.5, 0)
      const s = this._sign('OMNI\u27D0STAR CORP', 'RECEPTION', 26, 5.5); s.position.set(c.x + c.r + 0.6, 12, 0); s.rotation.y = Math.PI / 2; s.raycast = () => {}; g.add(s) }
    // OmniServices (in front): a wide low building with a gold roof edge and its door toward the square
    { const v = K.services; this._box(v.w, v.h, v.d, 0xcfc7b0, v.x, v.h / 2, v.z); this._box(v.w + 3, 2.5, v.d + 3, 0xd8b45a, v.x, v.h + 1.2, v.z)
      for (let i = -2; i <= 2; i++) this._box(1.4, v.h - 6, 1.4, 0xf1e6c4, v.x + i * 22, (v.h - 6) / 2, v.z + v.d / 2 + 2.5)
      this._box(7, 7.5, 0.5, 0xfff0c8, v.x, 3.75, v.z + v.d / 2 + 0.3)
      const s = this._sign('OmniServices', 'RESIDENT SERVICES', 34, 6.5); s.position.set(v.x, v.h - 4, v.z + v.d / 2 + 0.6); s.raycast = () => {}; g.add(s) }
    // the OmniSchool (the OmniEducationCenter), on the right (east) of the square: a wide hall, an upper block, a clock tower with a gold roof, columns, its door toward the square
    { const e = K.east, X = e.x + 2, cx = 0xcdbfa0
      this._box(84, 26, 70, cx, X, 13, 0); this._box(86, 2.4, 72, 0xd8b45a, X, 27.2, 0); this._box(56, 22, 46, 0xd9ccb0, X + 14, 38.4, 0); this._box(58, 2, 48, 0xd8b45a, X + 14, 50.4, 0)
      this._box(12, 34, 12, 0xcdbfa0, X - 30, 17, -24); this._box(14, 2, 14, 0xd8b45a, X - 30, 35, -24)
      { const roof = new THREE.Mesh(this._keep(new THREE.ConeGeometry(10.5, 14, 4)), this._mat({ color: 0xd8b45a })); roof.rotation.y = Math.PI / 4; roof.position.set(X - 30, 43, -24); roof.raycast = () => {}; g.add(roof) }
      for (let i = -2; i <= 2; i++) this._box(1.4, 22, 1.4, 0xf1e6c4, e.x - 40 - 1.6, 11, i * 8)
      this._box(0.6, 8, 8.5, 0xfff0c8, X - 42 + 0.1, 4, 0)
      for (let k = -1; k <= 1; k += 2) for (let j = 0; j < 3; j++) this._box(0.4, 6, 4, 0x8fa3c4, X - 42 + 0.1, 17, k * (14 + j * 6) * (k > 0 ? 1 : 1))
      this._box(12, 0.3, 40, 0x8f8f8c, e.x - 44, 0.15, 0)   // a cement forecourt toward the square
      const s = this._sign('OmniEducationCenter', 'OMNISCHOOL', 42, 6.5); s.position.set(X - 42.3, 21, 0); s.rotation.y = -Math.PI / 2; s.raycast = () => {}; g.add(s) }
    // the south plot stays reserved: a slab, an outline and a sign on a post
    for (const [r, name, sx, sz, rot] of [[K.south, 'SOUTH PLOT', 0, 0, Math.PI]]) {
      this._box(r.w, 0.3, r.d, 0x39404f, r.x, 0.15, r.z); this._box(r.w + 2, 0.2, 1.2, 0xd8b45a, r.x, 0.3, r.z - r.d / 2); this._box(r.w + 2, 0.2, 1.2, 0xd8b45a, r.x, 0.3, r.z + r.d / 2); this._box(1.2, 0.2, r.d, 0xd8b45a, r.x - r.w / 2, 0.3, r.z); this._box(1.2, 0.2, r.d, 0xd8b45a, r.x + r.w / 2, 0.3, r.z)
      this._box(0.5, 9, 0.5, 0x3a3f4b, r.x + sx * 0.0, 4.5, r.z); const s = this._sign(name, 'RESERVED: MAJOR BUILDING', 16, 4); s.position.set(r.x, 10, r.z); s.rotation.y = rot; s.raycast = () => {}; g.add(s); void sz
    }
    // OmniCityGroundPanels (OCGPs): only the panels that DO something glow (info, shop, door, event, story, view); the plain ones are just road or cement. Mode: special, all or off.
    { const all = PN.allPanels(), tg = this._keep(new THREE.BoxGeometry(6, 0.12, 6)), tm = this._mat({ color: 0xffffff }, 'none'), im = new THREE.InstancedMesh(tg, tm, all.length), col = new THREE.Color()
      all.forEach((p, i) => { col.setHex(PN.colorOf(p)); if (this.visited.has(p.key)) col.lerp(new THREE.Color(0xffffff), 0.45); im.setColorAt(i, col) })
      im.frustumCulled = false; im.raycast = () => {}; im.name = 'city-panels'; g.add(im); this._tiles = { mesh: im, index: new Map(all.map((p, i) => [p.key, i])) }
      const marked = all.filter(p => p.type !== 'empty'), gg = this._keep(new THREE.OctahedronGeometry(0.9, 0)), gm = this._mat({ color: 0xffffff }, 'none'), gi = new THREE.InstancedMesh(gg, gm, marked.length), d = new THREE.Object3D()
      marked.forEach((p, i) => { d.position.set(p.x, PN.panelY(p) + 2.2, p.z); d.updateMatrix(); gi.setMatrixAt(i, d.matrix); col.setHex(PN.colorOf(p)); gi.setColorAt(i, col) }); gi.frustumCulled = false; gi.raycast = () => {}; gi.name = 'city-panel-gems'; g.add(gi); this._gems = gi
      this._applyPanelMode() }
    // the big tree in the middle of the square (V344): trunk, canopy, white roots that breathe, and a beam up to the Life Reality
    { const tg = new THREE.Group(); tg.name = 'city-tree'
      const trunk = new THREE.Mesh(this._keep(new THREE.CylinderGeometry(TRE.TREE.trunkR1, TRE.TREE.trunkR0, TRE.TREE.trunkH, 12)), this._mat({ color: 0x6b4a2b })); trunk.position.y = TRE.TREE.trunkH / 2; tg.add(trunk)
      const greens = [0x2f8147, 0x3f9a55, 0x4aae63].map(c => this._mat({ color: c })), bg = this._keep(new THREE.IcosahedronGeometry(1, 1))
      for (const b of TRE.canopy()) { const m = new THREE.Mesh(bg, greens[b.shade]); m.position.set(...b.pos); m.scale.setScalar(b.r); tg.add(m) }
      for (const [a, z] of TRE.branches()) { const v = new THREE.Vector3(z[0] - a[0], z[1] - a[1], z[2] - a[2]), len = v.length(), br = new THREE.Mesh(this._keep(new THREE.CylinderGeometry(0.7, 1.3, len, 6)), this._mat({ color: 0x5a3e24 })); br.position.set((a[0] + z[0]) / 2, (a[1] + z[1]) / 2, (a[2] + z[2]) / 2); br.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.normalize()); tg.add(br) }
      const pos = [], idx = []; for (const r of TRE.roots()) { const rb = TRL.ribbon(r.pts, 0.5), base = pos.length / 3; pos.push(...rb.positions); for (const k of rb.indices) idx.push(base + k) }
      const rg = this._keep(new THREE.BufferGeometry()); rg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); rg.setIndex(idx)
      const rm = this._mat({ color: 0xffffff, transparent: true, opacity: 0.8, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }, 'none'), roots = new THREE.Mesh(rg, rm); roots.raycast = () => {}; roots.renderOrder = 2; tg.add(roots)
      const bp = TRE.beam(), bg2 = this._keep(new THREE.BufferGeometry().setFromPoints(bp.map(q => new THREE.Vector3(...q)))), bm = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.6, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }); this._mats.push(bm); const beam = new THREE.Line(bg2, bm); beam.raycast = () => {}; tg.add(beam)
      tg.traverse(o => { if (o.isMesh && o !== roots) o.raycast = () => {} }); g.add(tg); this._treeFx = { rm, bm, t: 0 } }
    // the lab tunnel (V345): a raised tube of white rings along the road at x=70, with breathing lines along it and a gold gate at the far end
    { const tg = new THREE.Group(); tg.name = 'city-labtunnel'; const T = LT.TUNNEL
      const ringG = this._keep(new THREE.TorusGeometry(T.r, 0.22, 6, 28)), ringM = this._mat({ color: 0xffffff, transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending }, 'none')
      const zs = LT.ringZs(), im = new THREE.InstancedMesh(ringG, ringM, zs.length), d = new THREE.Object3D(); zs.forEach((z, i) => { d.position.set(T.x, T.y, z); d.updateMatrix(); im.setMatrixAt(i, d.matrix) }); im.raycast = () => {}; im.renderOrder = 2; tg.add(im)
      const pts = []; for (let k = 0; k < T.lines; k++) { const a = (k / T.lines) * Math.PI * 2, x = T.x + Math.cos(a) * T.r, y = T.y + Math.sin(a) * T.r; pts.push(new THREE.Vector3(x, y, T.z0), new THREE.Vector3(x, y, T.z1)) }
      const lm = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.4, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }); this._mats.push(lm); const ln = new THREE.LineSegments(this._keep(new THREE.BufferGeometry().setFromPoints(pts)), lm); ln.raycast = () => {}; tg.add(ln)
      const gm = this._mat({ color: 0xe8c04a, transparent: true, opacity: 0.35, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }, 'none'), gate = new THREE.Mesh(this._keep(new THREE.CircleGeometry(T.r - 0.3, 28)), gm); gate.position.set(T.x, T.y, T.z1); gate.raycast = () => {}; tg.add(gate)
      const s1 = this._sign('OMNILABS', 'THIS WAY', 12, 3.2); s1.position.set(T.x, T.y + T.r + 3, T.z0 - 0.5); s1.raycast = () => {}; tg.add(s1)
      const s2 = this._sign('OMNILABS', 'GATE', 10, 2.6); s2.position.set(T.x, T.y + T.r + 2.4, T.z1 - 0.5); s2.raycast = () => {}; tg.add(s2)
      g.add(tg); this._tunFx = { lm, gm, t: 0 } }
    // invisible markers for Take Me There
    for (const t of C.TARGETS) { const m = new THREE.Mesh(this._keep(new THREE.SphereGeometry(t.r, 8, 6)), this._mat({ visible: false })); m.position.set(...t.pos); m.userData.cityTarget = t.id; g.add(m); this._targetMeshes.set(t.id, m) }
    this.ctx.scene.add(g); this.visible = true; this._applyTime(true)
    const tooth = SERVICES.tooth; if (tooth && tooth.setEmitters) tooth.setEmitters(floorEmitters('omnicity'))
    this._place()
  }
  // -- time of day (real clock, or held at day / dusk / dawn / night) and the ground panel layer
  _loadOpts () { try { const t = localStorage.getItem('omni:citytime-v1'), m = localStorage.getItem('omni:panelmode-v1'); if (SK.MODES.includes(t)) this.timeMode = t; if (['special', 'all', 'off'].includes(m)) this.panelMode = m } catch (_) {} }
  setTimeMode (m) { if (!SK.MODES.includes(m)) return { ok: false, error: 'time must be one of ' + SK.MODES.join(', ') }; this.timeMode = m; try { localStorage.setItem('omni:citytime-v1', m) } catch (_) {} this._applyTime(true); return { ok: true, mode: m } }
  setPanelMode (m) { if (!['special', 'all', 'off'].includes(m)) return { ok: false, error: 'panels must be special, all or off' }; this.panelMode = m; try { localStorage.setItem('omni:panelmode-v1', m) } catch (_) {} this._applyPanelMode(); return { ok: true, mode: m } }
  _realHour () { const n = new Date(); return n.getHours() + n.getMinutes() / 60 }
  hour () { return SK.hourFor(this.timeMode, this._realHour()) }
  _applyPanelMode () {
    const t = this._tiles; if (!t) return; const all = PN.allPanels(), d = new THREE.Object3D(), m = this.panelMode
    all.forEach((p, i) => { const show = m === 'all' || (m === 'special' && p.type !== 'empty'); d.position.set(p.x, PN.panelY(p) + 0.05, p.z); d.scale.setScalar(show ? 1 : 0); d.updateMatrix(); t.mesh.setMatrixAt(i, d.matrix) })
    t.mesh.instanceMatrix.needsUpdate = true; if (this._gems) this._gems.visible = m !== 'off'
  }
  _applyTime (force) {
    const h = this.hour(), d = SK.dayAmount(h); if (!force && this._hourNow != null && Math.abs(d - SK.dayAmount(this._hourNow)) < 0.012 && !this._timeDirty) return
    const prevHour = this._hourNow; this._hourNow = h; this._timeDirty = false
    const sh = SK.shade(h), lamp = SK.lampsOn(h)
    for (const t of this._tint) { if (t.kind === 'shade') t.m.color.copy(t.base).multiplyScalar(sh); else if (t.kind === 'lamp') t.m.color.setHex(lamp ? 0xffe2a0 : 0x8a8777) }
    if (this._sky) { const c = SK.skyColors(h), geo = this._sky.geometry, pos = geo.attributes.position, col = geo.attributes.color, top = new THREE.Color(c.top), mid = new THREE.Color(c.mid), low = new THREE.Color(c.low), t = new THREE.Color()
      for (let i = 0; i < pos.count; i++) { const y = pos.getY(i) / 6000; if (y > 0.18) t.copy(mid).lerp(top, Math.min(1, (y - 0.18) / 0.6)); else t.copy(low).lerp(mid, Math.max(0, (y + 0.05) / 0.23)); col.setXYZ(i, t.r, t.g, t.b) } col.needsUpdate = true }
    if (this._skyMeshes) { const b = SK.bodies(h); this._skyMeshes.sun.position.set(b.sun[0] * 5200, b.sun[1] * 5200, b.sun[2] * 5200); this._skyMeshes.moon.position.set(b.moon[0] * 5200, b.moon[1] * 5200, b.moon[2] * 5200); this._skyMeshes.sun.visible = b.sunUp; this._skyMeshes.moon.visible = b.moonUp }
    if (prevHour == null || Math.abs(SK.nightAmount(prevHour) - SK.nightAmount(h)) > 0.02 || force) this._drawFacade()
    window.dispatchEvent(new CustomEvent('omni:city-time', { detail: { mode: this.timeMode, hour: h, words: SK.clockWords(h), phase: SK.phaseWord(h) } }))
  }
  _near (stand, look) { const d = [look[0] - stand[0], look[1] - stand[1], look[2] - stand[2]], l = Math.hypot(...d) || 1; return [stand[0] + d[0] / l * 20, stand[1] + d[1] / l * 20, stand[2] + d[2] / l * 20] }   // keep the orbit pivot close: the controls pull the camera back when it is far
  _place () {
    const cam = this.ctx.camera, orbit = SERVICES.orbit; if (orbit && orbit.disable) orbit.disable()
    cam.position.set(...C.SPAWN.pos); cam.lookAt(...C.SPAWN.look); if (orbit && orbit.controls) orbit.controls.target.set(...this._near(C.SPAWN.pos, C.SPAWN.look)); if (orbit && orbit.enable) orbit.enable()
    this._prev = null; this.panel = PN.panelAt(C.SPAWN.pos[0], C.SPAWN.pos[2]); this.heading = 'east'; this._hops = []; this._hop = null; this.lock('square')
  }

  lock (id) { const t = C.targetById(id), m = this._targetMeshes.get(id); if (!t || !m) return false; this.locked = id; const tg = SERVICES.targeting; if (tg && tg.lockOn) tg.lockOn(m, t.label); window.dispatchEvent(new CustomEvent('omni:lobby-target', { detail: { id, label: t.label, group: t.group } })); return true }
  unlock () { if (!this.locked) return; this.locked = null; const tg = SERVICES.targeting; if (tg && tg.release) tg.release(); window.dispatchEvent(new CustomEvent('omni:lobby-target', { detail: { id: null, label: '', group: '' } })) }
  pick (cx, cy) { const el = this.ctx.renderer.domElement, r = el.getBoundingClientRect(); this._ray.setFromCamera({ x: ((cx - r.left) / r.width) * 2 - 1, y: -((cy - r.top) / r.height) * 2 + 1 }, this.ctx.camera); const hit = this._ray.intersectObjects([...this._targetMeshes.values()], false)[0]; return hit ? hit.object.userData.cityTarget : null }
  setVisible (on) { this.visible = !!on; if (this.group) this.group.visible = this.visible }
  _reduced () { try { return !!window.matchMedia('(prefers-reduced-motion: reduce)').matches } catch (_) { return false } }

  go (id) {
    const t = C.targetById(id); if (!t || !this.visible) return { ok: false, error: 'there is no "' + String(id).slice(0, 20) + '" here' }
    this.lock(id); this.stop('a new glide'); this._hops = []; this._hop = null
    const cam = this.ctx.camera, from = [cam.position.x, cam.position.y, cam.position.z], pts = id === 'labgate' ? LT.planThrough(from) : C.planGlide(from, t.stand), secs = C.glideSeconds(pathLength(pts))
    const o = SERVICES.orbit && SERVICES.orbit.controls, nt = this._near(t.stand, t.look), off = [nt[0] - t.stand[0], nt[1] - t.stand[1], nt[2] - t.stand[2]]; void o
    if (this._reduced()) { this._arrive(id, t); return { ok: true, duration: 0 } }
    this._glide = { id, t, pts, secs, age: 0, off }
    window.dispatchEvent(new CustomEvent('omni:walk-start', { detail: { id, label: t.label, duration: secs } })); return { ok: true, duration: secs }
  }
  /** V344: from a gateway panel, fly up to the sky structure it leads to. */
  goUp () {
    const p = this.panel; if (!this.visible) return { ok: false, error: 'you are not in OmniCity' }
    if (!p || p.type !== 'gate') return { ok: false, error: 'stand on a gateway panel first (they glow white or in a domain colour)' }
    const r = this.go('sky-' + p.to); return r.ok ? { ...r, to: p.to, label: (SKY.structureById(p.to) || {}).label } : r
  }
  /** V344: back down to the square from the sky. */
  goDown () { return this.go('square') }
  stop (why = 'stopped') { if (!this._glide) return false; const id = this._glide.id; this._glide = null; window.dispatchEvent(new CustomEvent('omni:walk-done', { detail: { ok: false, id, reason: why } })); return true }
  _arrive (id, t) {
    const cam = this.ctx.camera, orbit = SERVICES.orbit; if (orbit && orbit.disable) orbit.disable()
    cam.position.set(...t.stand); cam.lookAt(...t.look); if (orbit && orbit.controls) orbit.controls.target.set(...this._near(t.stand, t.look)); if (orbit && orbit.enable) orbit.enable()
    this._prev = null; this._hops = []; this._hop = null
    this.panel = t.panel ? PN.panelAt(t.panel[0], t.panel[1]) : null
    window.dispatchEvent(new CustomEvent('omni:walk-done', { detail: { ok: true, id } })); if (this.panel) this._land(this.panel)
    if (id === 'labgate' && this._toLabs) { this._toLabs = false; this._enterLabs() }
  }
  /** V345: fly through the lab tunnel and come out in the OmniLabs corridor. Needs a Member badge and LabAccess. */
  goLabs () {
    if (!this.visible) return { ok: false, error: 'you are not in OmniCity' }
    const why = LT.refusal(SERVICES.tooth ? SERVICES.tooth.level : 0, !!(SERVICES.labAccess && SERVICES.labAccess.has())); if (why) return { ok: false, error: why }
    const r = this.go('labgate'); if (r.ok) this._toLabs = true; return r
  }
  _enterLabs () {
    const X = SERVICES.context, A = () => SERVICES.atrium; if (!X) return
    const r = X.go('workstation'); if (!r || !r.ok) { window.dispatchEvent(new CustomEvent('omni:labs-tunnel', { detail: { ok: false, error: r && r.error } })); return }
    let n = 0; const tick = () => { const a = A(); if (a && a.visible && a.group) { const res = a.arriveLabs(); window.dispatchEvent(new CustomEvent('omni:labs-tunnel', { detail: { ok: !!(res && res.ok) } })); return } if (++n < 60) setTimeout(tick, 100) }; setTimeout(tick, 300)
  }
  // -- board game: step along the panels, roll the dice, landing on a tile does what its type says
  _eyeAt (p) { return C.CITY.eye + (PN.panelY(p) > 0.5 ? 0.9 : 0) }
  _save () { try { localStorage.setItem('omni:city-v1', JSON.stringify({ visited: [...this.visited].slice(0, 9000), sparks: this.sparks })) } catch (_) {} }
  _load () { try { const d = JSON.parse(localStorage.getItem('omni:city-v1') || 'null'); if (d && Array.isArray(d.visited)) { d.visited.forEach(k => { if (typeof k === 'string' && k.length < 20) this.visited.add(k) }); this.sparks = Math.max(0, Math.floor(Number(d.sparks) || 0)) } } catch (_) {} }
  get () { return { time: { mode: this.timeMode, hour: this.hour(), words: SK.clockWords(this.hour()), phase: SK.phaseWord(this.hour()) }, panelMode: this.panelMode, panel: this.panel ? { key: this.panel.key, type: this.panel.type, label: this.panel.label } : null, heading: this.heading, sparks: this.sparks, visited: this.visited.size, total: PN.allPanels().length, moving: !!(this._hop || this._hops.length || this._glide) } }
  resetPanels () { this.visited.clear(); this.sparks = 0; this._save(); if (this._tiles) { const col = new THREE.Color(); PN.allPanels().forEach((p, i) => { col.setHex(PN.colorOf(p)); this._tiles.mesh.setColorAt(i, col) }); this._tiles.mesh.instanceColor.needsUpdate = true } }
  _busy () { return !!(this._hop || this._hops.length || this._glide) }
  step (dir) {
    if (!this.visible) return { ok: false, error: 'you are not in OmniCity' }
    if (!PN.DIRS[dir]) return { ok: false, error: 'direction must be north, south, east or west' }
    if (this._busy()) return { ok: false, error: 'wait until you stop moving' }
    if (!this.panel) return { ok: false, error: 'you are in the air: Take Me There to a place first' }
    const n = PN.neighbor(this.panel, dir); if (!n) return { ok: false, error: 'there is no panel to the ' + dir }
    this.heading = dir; this._hops = [n]; return { ok: true, steps: 1 }
  }
  _land (p) {
    const first = !this.visited.has(p.key), L = PN.landing(p, this.visited); this.visited.add(p.key)
    if (first && this._tiles) { const i = this._tiles.index.get(p.key), col = new THREE.Color(PN.colorOf(p)).lerp(new THREE.Color(0xffffff), 0.45); this._tiles.mesh.setColorAt(i, col); this._tiles.mesh.instanceColor.needsUpdate = true }
    this.sparks += L.spark; this._save()
    window.dispatchEvent(new CustomEvent('omni:panel-landed', { detail: { ...L, key: p.key, sparks: this.sparks } }))
    if (L.door === 'corpdoor' && SERVICES.journey && !SERVICES.journey.busy) SERVICES.journey.ride('lobby')
  }
  update (delta) {
    if (!this.visible) return
    const dt = Math.min(0.1, Math.max(0, Number.isFinite(delta) ? delta : 0)), cam = this.ctx.camera, orbit = SERVICES.orbit && SERVICES.orbit.controls
    if (this._sky) this._sky.position.copy(cam.position)
    if (this._tunFx) { const f = this._tunFx; f.t += dt; const b = TRL.breath(f.t, 0.9); f.lm.opacity = 0.2 + 0.5 * b; f.gm.opacity = 0.2 + 0.3 * b }
    if (this._treeFx) { const f = this._treeFx; f.t += dt; const b = TRL.breath(f.t, 0.7); f.rm.opacity = 0.3 + 0.6 * b; f.bm.opacity = 0.15 + 0.5 * b }
    this._tickIn -= dt; if (this._tickIn <= 0) { this._tickIn = 2; this._applyTime(false) }
    this._relightIn -= dt; if (this._relightIn <= 0) { this._relightIn = 30 + Math.random() * 30; this._relight() }
    if (!this._glide && (this._hop || this._hops.length)) {
      if (!this._hop) { const to = this._hops.shift(), from = this.panel; this._hop = { from, to, age: 0, last: !this._hops.length } }
      const h = this._hop; h.age += dt; const f = Math.min(1, h.age / 0.28), x = h.from.x + (h.to.x - h.from.x) * f, z = h.from.z + (h.to.z - h.from.z) * f, y = this._eyeAt(h.from) + (this._eyeAt(h.to) - this._eyeAt(h.from)) * f
      const dv = PN.DIRS[this.heading], px = cam.position.x, py = cam.position.y, pz = cam.position.z; cam.position.set(x, y, z)
      if (orbit && orbit.target) orbit.target.set(orbit.target.x + x - px, orbit.target.y + y - py, orbit.target.z + z - pz)
      if (f >= 1) { this.panel = h.to; this._hop = null; this._prev = null; if (h.last) { cam.lookAt(x + dv[0] * 20, y, z + dv[1] * 20); if (orbit && orbit.target) orbit.target.set(x + dv[0] * 20, y, z + dv[1] * 20); this._land(h.to) } }
      return
    }
    if (this._glide) {
      const gl = this._glide; gl.age += dt; const f = Math.min(1, gl.age / gl.secs), p = pointAt(gl.pts, f)
      cam.position.set(p[0], p[1], p[2]); if (orbit && orbit.target) orbit.target.set(p[0] + gl.off[0], p[1] + gl.off[1], p[2] + gl.off[2]); this._prev = null
      if (f >= 1) { const g = this._glide; this._glide = null; this._arrive(g.id, g.t) }
    } else {
      const prev = this._prev || { x: cam.position.x, y: cam.position.y, z: cam.position.z }, r = C.constrain(prev, { x: cam.position.x, y: cam.position.y, z: cam.position.z }, this._list)
      if (r.hit) { const dx = r.x - cam.position.x, dy = r.y - cam.position.y, dz = r.z - cam.position.z; cam.position.set(r.x, r.y, r.z); if (orbit && orbit.target) orbit.target.set(orbit.target.x + dx, orbit.target.y + dy, orbit.target.z + dz) }
      this._prev = { x: cam.position.x, y: cam.position.y, z: cam.position.z }
    }
  }
  leave () {
    if (!this.group) return; this.stop('you left'); this.unlock(); this.ctx.scene.remove(this.group); this.group = null; this.visible = false
    this._geos.forEach(g => g.dispose()); this._mats.forEach(m => m.dispose()); this._tex.forEach(t => t.dispose()); this._geos = []; this._mats = []; this._tex = []; this._tiles = null; this._treeFx = null; this._tunFx = null; this._toLabs = false; this._gems = null; this._tint = []; this._skyMeshes = null; this._facTexes = []; this._facCanvas = null; this._cells = null; this._hops = []; this._hop = null; this._targetMeshes.clear(); this._sky = null; this._list = null
    const tooth = SERVICES.tooth; if (tooth && tooth.resetEmitters) tooth.resetEmitters()
  }
  destroy () {
    window.removeEventListener('omni:context-changed', this._onCtx); window.removeEventListener('keydown', this._onKey)
    const el = this.ctx.renderer && this.ctx.renderer.domElement; if (el) { el.removeEventListener('pointerdown', this._onDown); el.removeEventListener('pointerup', this._onUp) }
    this.leave()
  }
}
