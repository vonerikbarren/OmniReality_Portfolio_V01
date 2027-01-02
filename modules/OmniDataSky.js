/**
 * modules/OmniDataSky.js (V344) - the sky city above OmniCity. SERVICES.datasky. Rules and places: utils/OmniDataSkyModel.js.
 * Nine structures of data realities made of nodes: a core, satellite nodes in the shape of their domain, white nexus lines between them, and a
 * placeholder glyph label (the owner's icon library replaces the glyphs later). The cloud is literally a cloud of server racks. The Path Hub links to them all with white lines.
 * Each structure stays hidden until you come within reach of it, then it is SUMMONED (wireframe, data streams, materialize; SERVICES.summon).
 * Drawn only while OmniCity is visible. Standard module contract: constructor(context) / init / update(delta) / destroy / onResize.
 */
import * as THREE from 'three'
import * as K from '../utils/OmniDataSkyModel.js'
import * as TRL from '../utils/OmniTrailsModel.js'
import { SERVICES } from '../utils/OmniExtraKinds.js'

const REACH = 260
function glyph (ctx, kind, s, color) {
  ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = s * 0.08; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; const c = s / 2, r = s * 0.32; ctx.beginPath()
  const poly = (pts) => { ctx.moveTo(pts[0][0], pts[0][1]); for (const p of pts.slice(1)) ctx.lineTo(p[0], p[1]); ctx.closePath(); ctx.stroke() }
  if (kind === 'ring') { ctx.arc(c, c, r, 0, 7); ctx.stroke(); ctx.beginPath(); ctx.arc(c, c, r * 0.4, 0, 7); ctx.stroke() }
  else if (kind === 'star') { const pts = []; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, d = i % 2 ? r * 0.45 : r; pts.push([c + Math.cos(a) * d, c + Math.sin(a) * d]) } poly(pts) }
  else if (kind === 'leaf') { ctx.moveTo(c - r, c + r); ctx.quadraticCurveTo(c - r, c - r, c + r, c - r); ctx.quadraticCurveTo(c + r, c + r, c - r, c + r); ctx.stroke(); ctx.beginPath(); ctx.moveTo(c - r, c + r); ctx.lineTo(c + r * 0.4, c - r * 0.4); ctx.stroke() }
  else if (kind === 'book') { ctx.rect(c - r, c - r * 0.8, r * 2, r * 1.6); ctx.stroke(); ctx.beginPath(); ctx.moveTo(c, c - r * 0.8); ctx.lineTo(c, c + r * 0.8); ctx.stroke() }
  else if (kind === 'pair') { ctx.arc(c - r * 0.5, c, r * 0.5, 0, 7); ctx.stroke(); ctx.beginPath(); ctx.arc(c + r * 0.5, c, r * 0.5, 0, 7); ctx.stroke() }
  else if (kind === 'spark') { ctx.moveTo(c, c - r); ctx.lineTo(c + r * 0.25, c - r * 0.25); ctx.lineTo(c + r, c); ctx.lineTo(c + r * 0.25, c + r * 0.25); ctx.lineTo(c, c + r); ctx.lineTo(c - r * 0.25, c + r * 0.25); ctx.lineTo(c - r, c); ctx.lineTo(c - r * 0.25, c - r * 0.25); ctx.closePath(); ctx.stroke() }
  else if (kind === 'gear') { ctx.arc(c, c, r * 0.7, 0, 7); ctx.stroke(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; ctx.beginPath(); ctx.moveTo(c + Math.cos(a) * r * 0.7, c + Math.sin(a) * r * 0.7); ctx.lineTo(c + Math.cos(a) * r, c + Math.sin(a) * r); ctx.stroke() } }
  else { poly([[c, c - r], [c + r, c + r], [c - r, c + r]]); ctx.beginPath(); ctx.moveTo(c, c - r * 0.3); ctx.lineTo(c, c + r * 0.3); ctx.stroke() }
}
export default class OmniDataSky {
  constructor (context) { this.ctx = context; this.group = null; this.items = []; this._geos = []; this._mats = []; this._tex = []; this._t = 0; this.visible = false }
  init () {}
  onResize () {}
  get () { return { built: !!this.group, shown: this.items.filter(i => i.shown).length, total: this.items.length } }
  _mat (o) { const m = new THREE.MeshBasicMaterial({ toneMapped: false, ...o }); this._mats.push(m); return m }
  _geo (g) { this._geos.push(g); return g }
  _shape (name) {
    const g = { box: () => new THREE.BoxGeometry(1, 1.7, 1), octa: () => new THREE.OctahedronGeometry(0.8), tetra: () => new THREE.TetrahedronGeometry(0.9), torus: () => new THREE.TorusGeometry(0.6, 0.22, 8, 16), sphere: () => new THREE.SphereGeometry(0.7, 12, 8), cone: () => new THREE.ConeGeometry(0.7, 1.5, 8), dodeca: () => new THREE.DodecahedronGeometry(0.8) }
    return this._geo((g[name] || g.sphere)())
  }
  _label (s) {
    const cv = document.createElement('canvas'); cv.width = 256; cv.height = 96; const c = cv.getContext('2d'), col = '#' + K.colorOf(s.domain).toString(16).padStart(6, '0')
    c.fillStyle = 'rgba(16,20,38,0.78)'; c.fillRect(0, 0, 256, 96); c.strokeStyle = col; c.lineWidth = 3; c.strokeRect(2, 2, 252, 92)
    glyph(c, K.DOMAINS[s.domain].glyph, 80, col); c.translate(0, 0); c.fillStyle = '#fff'; c.font = 'bold 20px sans-serif'; c.textBaseline = 'middle'; c.fillText(s.label.slice(0, 20), 88, 36); c.font = '14px sans-serif'; c.fillStyle = col; c.fillText(K.DOMAINS[s.domain].name, 88, 66)
    const t = new THREE.CanvasTexture(cv); this._tex.push(t); const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, toneMapped: false })); this._mats.push(sp.material); sp.scale.set(s.size * 2.6, s.size * 2.6 * 96 / 256, 1); sp.position.set(0, s.size * 1.9, 0); sp.raycast = () => {}; return sp
  }
  _line (pairs, opacity) { const pts = []; for (const [a, b] of pairs) pts.push(new THREE.Vector3(...a), new THREE.Vector3(...b)); const g = this._geo(new THREE.BufferGeometry().setFromPoints(pts)), m = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }); this._mats.push(m); const l = new THREE.LineSegments(g, m); l.raycast = () => {}; return l }
  _build () {
    const g = new THREE.Group(); g.name = 'OmniDataSky'; this.group = g
    for (const s of K.STRUCTURES) {
      const sg = new THREE.Group(); sg.name = 'sky-' + s.id; sg.position.set(...s.pos); const col = K.colorOf(s.domain)
      const core = new THREE.Mesh(this._geo(new THREE.IcosahedronGeometry(s.size * 0.5, 1)), this._mat({ color: col })); core.raycast = () => {}; sg.add(core)
      const ring = new THREE.Group(); ring.name = 'nodes'
      for (const n of K.nodesOf(s)) { const m = new THREE.Mesh(this._shape(n.shape), this._mat({ color: col })); m.position.set(...n.pos); m.scale.setScalar(n.size); m.raycast = () => {}; if (s.kind === 'cloud') m.scale.set(n.size * 0.6, n.size * 1.4, n.size * 0.6); ring.add(m) }
      if (s.kind === 'cloud') for (let i = 0; i < 6; i++) { const a = i * 1.05, p = new THREE.Mesh(this._geo(new THREE.SphereGeometry(s.size * 0.5, 10, 8)), this._mat({ color: 0xeaf2ff, transparent: true, opacity: 0.55, depthWrite: false })); p.position.set(Math.cos(a) * s.size * 1.1, -s.size * 0.9 + Math.sin(i) * 1.2, Math.sin(a) * s.size * 1.1); p.scale.set(1.2, 0.6, 1.2); p.raycast = () => {}; ring.add(p) }
      sg.add(ring); const links = this._line(K.linksOf(s), 0.5); sg.add(links); const label = this._label(s); sg.add(label)
      g.add(sg); this.items.push({ s, group: sg, ring, links, label, shown: false, phase: this.items.length * 0.9, y0: s.pos[1] }); sg.visible = false
    }
    const hub = this._line(K.skyLinks(), 0.45); hub.name = 'hub-links'; g.add(hub); this._hubLinks = hub
    this.ctx.scene.add(g)
  }
  _show (it) {
    it.shown = true; it.group.visible = true; it.label.visible = false
    const S = SERVICES.summon, done = () => { it.label.visible = true }
    if (S && S.get().mode !== 'off') { const r = S.summon(it.group, { id: 'sky-' + it.s.id, seconds: 3.2, onDone: done }); if (!r.ok) done() } else done()
  }
  update (delta) {
    const city = SERVICES.city, on = !!(city && city.visible)
    if (!on) { if (this.group) this.group.visible = false; return }
    if (!this.group) this._build(); this.group.visible = true
    const dt = Math.min(0.1, Math.max(0, Number.isFinite(delta) ? delta : 0)); this._t += dt; const cam = this.ctx.camera, b = TRL.breath(this._t, 1.1)
    for (const it of this.items) {
      if (!it.shown && Math.hypot(cam.position.x - it.s.pos[0], cam.position.y - it.s.pos[1], cam.position.z - it.s.pos[2]) < REACH) this._show(it)
      if (!it.shown) continue
      it.group.position.y = it.y0 + Math.sin(this._t * 0.5 + it.phase) * 1.2; it.ring.rotation.y += dt * 0.12; it.links.material.opacity = 0.2 + 0.4 * b
    }
    this._hubLinks.material.opacity = 0.15 + 0.4 * b
  }
  destroy () { if (this.group) this.ctx.scene.remove(this.group); this.group = null; this._geos.forEach(g => g.dispose()); this._mats.forEach(m => m.dispose()); this._tex.forEach(t => t.dispose()); this._geos = []; this._mats = []; this._tex = []; this.items = [] }
}
