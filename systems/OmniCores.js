/**
 * systems/OmniCores.js (V315) - OmniCore: every ribbon button has a partner in space, a CUBE (the default form of a Reality: a container that holds the idea).
 * Show the cores and a cube appears for each button of the open ribbon tab (or all of them, or one group), laid out as a grid, a line or a ring in front of you, with the button's symbol
 * in the middle of a glass cube or on every face. Tap a cube and the ribbon does exactly what its button does (the cube only asks the ribbon to press it; the ribbon stays the one owner of the action).
 *   SERVICES.cores: show(opts) hide() toggle() isOn() set(patch) press(id) list() info() forms() ; opts/patch: { scope, layout, symbol, spacing }
 *   Events: omni:cores-toggle (the ribbon's Cores button), omni:cores-changed { reason }.  Asks the ribbon through omni:ribbon-list and omni:ribbon-press.  Settings are saved in 'omni:cores:v1' (not whether it is on).
 *   Forms other than the cube come with C3 (OmniMorph + the new forms); the cube is the only form drawn here.
 */
import * as THREE from 'three'
import * as M from '../utils/OmniCoreModel.js'
import { SERVICES } from '../utils/OmniExtraKinds.js'

export const STORE_KEY = 'omni:cores:v1'
const send = (n, d) => { try { window.dispatchEvent(new CustomEvent(n, { detail: d })) } catch (_) { /* no window */ } }
const TINTS = [0x59a8ff, 0x6fe0a0, 0xffd36b, 0xff9bd0, 0xc79bff, 0x7ee8ff, 0xff9a6b, 0xa8e05a, 0xe0b0ff]
const tintOf = (tab) => { let h = 0; for (const ch of String(tab)) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return TINTS[h % TINTS.length] }

export default class OmniCores {
  constructor (context, omniNode = null) { this.ctx = context; this.omniNode = omniNode ?? context?.omniNode ?? null; this._inited = false; this._bound = []; this._s = M.sanitizeSettings({}); this._on = false; this._group = null; this._cores = []; this._meshes = []; this._tex = new Map(); this._geo = null; this._edges = null; this._t = 0; this._poll = 0; this._saveT = 0; this._down = null; this._hitAt = -1e9 }
  init () {
    if (this._inited) return; this._inited = true
    try { const raw = localStorage.getItem(STORE_KEY); if (raw) this._s = M.sanitizeSettings(JSON.parse(raw)) } catch (_) { /* first run or bad value */ }
    const on = (t, f, target = window, o) => { target.addEventListener(t, f, o); this._bound.push([t, f, target, o]) }
    on('omni:cores-toggle', () => this.toggle())
    const el = this.ctx?.renderer?.domElement
    if (el) {
      on('pointerdown', (e) => { this._down = this._on ? { x: e.clientX, y: e.clientY, t: performance.now() } : null }, el, true)
      on('pointerup', (e) => { const d = this._down; this._down = null; if (!d || !this._on) return; if (Math.hypot(e.clientX - d.x, e.clientY - d.y) > 10 || performance.now() - d.t > 600) return; const hit = this._pick(e); if (hit) { this._hitAt = performance.now(); this.press(hit.userData.core.id, hit.userData.core.tab) } }, el, true)
      on('click', (e) => { if (performance.now() - this._hitAt < 400) { e.stopImmediatePropagation(); e.preventDefault() } }, el, true)   // a tap on a cube is not a tap on the scene behind it
    }
    SERVICES.cores = this
  }
  onResize () {}
  destroy () { clearTimeout(this._saveT); this._flush(); this.hide(); for (const [t, f, target, o] of this._bound) target.removeEventListener(t, f, o); this._bound = []; if (SERVICES.cores === this) SERVICES.cores = null; this._inited = false }
  _flush () { try { localStorage.setItem(STORE_KEY, JSON.stringify(this._s)) } catch (_) { /* private mode */ } }
  _save () { clearTimeout(this._saveT); this._saveT = setTimeout(() => this._flush(), 300) }

  isOn () { return this._on }
  settings () { return { ...this._s } }
  forms () { return { ...M.formsAvailable(), table: M.FORMS.map(f => ({ id: f.id, meaning: f.meaning, built: f.built })) } }
  info () { return M.describe(this._s, this._meshes.length) }
  list () { return this._cores.map(c => c.tab + '/' + c.id + '  ' + c.symbol + '  ' + c.label) }
  toggle () { return this._on ? this.hide() : this.show() }
  /** ask the ribbon for its buttons; resolves to { items, activeTab } (the ribbon answers at once) */
  _ask () { let out = null; send('omni:ribbon-list', { reply: (r) => { out = r } }); return out }
  set (patch) { const next = M.sanitizeSettings({ ...this._s, ...(patch && typeof patch === 'object' ? patch : {}) }); const rebuild = next.symbol !== this._s.symbol || next.layout !== this._s.layout || next.spacing !== this._s.spacing || next.scope !== this._s.scope; this._s = next; this._save(); if (this._on && rebuild) this.show(); return { ok: true } }

  show (opts = {}) {
    if (opts && Object.keys(opts).length) { this._s = M.sanitizeSettings({ ...this._s, ...opts }); this._save() }
    const scene = this.ctx?.scene, cam = this.ctx?.camera; if (!scene || !cam) return { ok: false, error: 'the scene is not ready' }
    const r = this._ask(); if (!r || !Array.isArray(r.items)) return { ok: false, error: 'the ribbon is not running' }
    const all = M.coresFrom(r.items); const cores = M.inScope(all, this._s.scope, r.activeTab)
    if (!cores.length) return { ok: false, error: 'no buttons in that scope (' + this._s.scope + ')' }
    this._clear(); this._cores = cores
    const pos = M.layoutCores(cores.length, this._s.layout, this._s.spacing)
    const g = new THREE.Group(); g.name = 'omni-cores'; this._geo = this._geo ?? new THREE.BoxGeometry(1.5, 1.5, 1.5); this._edges = this._edges ?? new THREE.EdgesGeometry(this._geo)
    cores.forEach((c, i) => g.add(this._make(c, pos[i], i)))
    // put the plane in front of the camera, far enough that the whole set fits the view, turned to face it
    const fov = THREE.MathUtils.degToRad(cam.fov || 60) / 2, aspect = cam.aspect || 1; let mx = 1, my = 1; for (const p of pos) { mx = Math.max(mx, Math.abs(p.x) + 1.6); my = Math.max(my, Math.abs(p.y) + 2.4) }
    const dist = Math.min(220, Math.max(9, Math.max(my / Math.tan(fov), mx / (Math.tan(fov) * aspect)) * 1.08))
    const fwd = new THREE.Vector3(); cam.getWorldDirection(fwd); g.position.copy(cam.position).addScaledVector(fwd, dist); g.lookAt(cam.position)
    g.traverse(o => { o.frustumCulled = false }); scene.add(g); this._group = g; this._on = true; this._t = 0
    send('omni:cores-changed', { reason: 'show' }); return { ok: true, count: cores.length }
  }
  hide () { const was = this._on; this._clear(); this._on = false; if (was) send('omni:cores-changed', { reason: 'hide' }); return { ok: true } }
  _clear () {
    if (this._group) { this._group.parent?.remove(this._group); this._group.traverse(o => { if (o.material) { for (const m of [].concat(o.material)) m.dispose() } }) }
    for (const t of this._tex.values()) t.dispose(); this._tex.clear(); this._group = null; this._meshes = []; this._cores = []
  }

  _symbolTex (symbol, tint, lit, opaque) {
    const key = symbol + '|' + tint + '|' + lit + '|' + opaque; let t = this._tex.get(key); if (t) return t
    const cv = document.createElement('canvas'); cv.width = cv.height = 128; const x = cv.getContext('2d'); const c = '#' + new THREE.Color(tint).getHexString()
    if (opaque) { x.fillStyle = lit ? '#2a2f1a' : '#10162a'; x.fillRect(0, 0, 128, 128); x.strokeStyle = lit ? '#ffd36b' : c; x.lineWidth = 8; x.strokeRect(4, 4, 120, 120) }
    x.fillStyle = lit ? '#ffd36b' : c; x.font = '80px system-ui, "Segoe UI Symbol", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(symbol, 64, 70)
    t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; this._tex.set(key, t); return t
  }
  _labelTex (label) {
    const key = 'L|' + label; let t = this._tex.get(key); if (t) return t
    const cv = document.createElement('canvas'); cv.width = 256; cv.height = 64; const x = cv.getContext('2d'); x.fillStyle = '#e8eefc'; x.font = '30px system-ui, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'
    let s = label; while (s.length > 1 && x.measureText(s).width > 244) s = s.slice(0, -1); x.fillText(s === label ? s : s + '…', 128, 34)
    t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; this._tex.set(key, t); return t
  }
  /** one core: a cube (form: cube) with the symbol in the middle or on every face, and its label below */
  _make (c, p, i) {
    const tint = tintOf(c.tab); const holder = new THREE.Group(); holder.position.set(p.x, p.y, p.z); holder.userData = { core: c, i, lit: c.pressed }
    let cube
    if (this._s.symbol === 'all') {
      const mat = new THREE.MeshBasicMaterial({ map: this._symbolTex(c.symbol, tint, c.pressed, true) }); cube = new THREE.Mesh(this._geo, mat)
    } else {
      cube = new THREE.Mesh(this._geo, new THREE.MeshBasicMaterial({ color: tint, transparent: true, opacity: 0.16, depthWrite: false }))
      const edges = new THREE.LineSegments(this._edges, new THREE.LineBasicMaterial({ color: c.pressed ? 0xffd36b : tint })); edges.name = 'edges'; cube.add(edges)
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: this._symbolTex(c.symbol, tint, c.pressed, false), transparent: true, depthWrite: false })); sp.name = 'symbol'; sp.scale.set(1.2, 1.2, 1); cube.add(sp)
    }
    cube.userData = { core: c }; cube.name = 'cube'; holder.add(cube); this._meshes.push(cube)
    const lab = new THREE.Sprite(new THREE.SpriteMaterial({ map: this._labelTex(c.label), transparent: true, depthWrite: false })); lab.name = 'label'; lab.scale.set(2.2, 0.55, 1); lab.position.set(0, -1.2, 0); holder.add(lab)
    holder.scale.setScalar(0.001); return holder
  }
  _pick (e) {
    const cam = this.ctx?.camera, el = this.ctx?.renderer?.domElement; if (!cam || !el || !this._group) return null
    const r = el.getBoundingClientRect(); const rc = new THREE.Raycaster(); rc.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), cam)
    const hit = rc.intersectObjects(this._meshes, false)[0]; return hit ? hit.object : null
  }
  /** press the button this core stands for (the ribbon does the work); with no tab given, the first button with that id */
  press (id, tab) {
    let t = tab; if (!t) { const r = this._ask(); const it = r?.items?.find(x => x.id === id); t = it?.tab }
    if (!t) return { ok: false, error: 'no ribbon button called "' + id + '"' }
    let res = null; send('omni:ribbon-press', { tab: t, id, reply: (x) => { res = x } }); return res?.ok ? { ok: true, tab: t, id } : { ok: false, error: 'the ribbon could not press ' + t + '/' + id }
  }
  update (delta) {
    if (!this._on || !this._group) return
    this._t += Math.min(delta, 0.1)
    this._group.children.forEach((h, i) => { const k = Math.min(1, Math.max(0, (this._t - i * 0.012) / 0.35)); const s = k < 1 ? 1 - Math.pow(1 - k, 3) : 1; h.scale.setScalar(Math.max(0.001, s)) })
    this._poll += delta; if (this._poll > 0.6) { this._poll = 0; this._refreshLit() }
  }
  /** keep the glow of toggled buttons in step with the ribbon */
  _refreshLit () {
    const r = this._ask(); if (!r) return; const lit = new Map(r.items.map(x => [x.tab + '/' + x.id, !!x.pressed]))
    for (const h of this._group.children) { const c = h.userData.core; const now = lit.get(c.tab + '/' + c.id) === true; if (now === h.userData.lit) continue; h.userData.lit = now
      const cube = h.getObjectByName('cube'); const tint = tintOf(c.tab)
      if (this._s.symbol === 'all') { cube.material.map = this._symbolTex(c.symbol, tint, now, true); cube.material.needsUpdate = true } else { cube.getObjectByName('edges').material.color.set(now ? 0xffd36b : tint); cube.getObjectByName('symbol').material.map = this._symbolTex(c.symbol, tint, now, false); cube.getObjectByName('symbol').material.needsUpdate = true } }
  }
}
