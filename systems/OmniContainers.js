/**
 * systems/OmniContainers.js (V306) - the runtime of the OmniContainer node: a sandbox object made of voxel cells (a room, a tower, a dome, a building inside a sphere, anything),
 * with smaller containers inside it. Place it where you aim, on a map area, or at a point; it snaps to the voxel lattice by default so it lines up with the voxel rooms.
 *   data.container (utils/OmniContainerModel.js) is saved with the node. No physics engine: nothing falls. V309 adds camera collision (below); the rules are occupancy rules (a child must fit; probe says what is at a point).
 *   Camera collision (V309): while you steer the camera yourself, a move that would take it through a wall, glass or floor of a solid container is cut short and slides along the surface; doors let it through;
 *   a camera that starts inside something may leave; glides and flights made by the app (orbit controls switched off) and jumps over 12 units are never blocked. Radius 0.6, on by default; Omni Container collide.
 *   SERVICES.containers: create get set applyPreset cell fill door addChild moveChild removeChild renameChild editInside probe probeCamera snap rooms collision setCollision setSolid bump stats tree place aimPoint list openPalette closePalette
 *   Events in: omni:container-create {opts}.  Events out: omni:container-changed {nodeId}.
 */
import * as THREE from 'three'
import * as C from '../utils/OmniContainerModel.js'
import { loadCollision, saveCollision } from '../utils/OmniCollisionSettings.js'
import { KIND_CONTAINER, GEO_CONTAINER, SERVICES } from '../utils/OmniExtraKinds.js'
import { openContainerPalette, closeContainerPalette } from '../ui/OmniContainerPalette.js'

const PERSIST_MS = 300
const send = (n, d) => { try { window.dispatchEvent(new CustomEvent(n, { detail: d })) } catch (_) { /* no window */ } }
const newId = () => 'omni_' + Math.random().toString(36).slice(2, 8)
const okId = (v) => typeof v === 'string' && /^[\w-]{1,64}$/.test(v)
const NOT = { ok: false, error: 'That is not a Container node.' }
const pathOf = (p) => (Array.isArray(p) ? p.map(String) : (typeof p === 'string' && p ? p.split('/').filter(Boolean) : []))

export default class OmniContainers {
  constructor (context, omniNode = null) { this.ctx = context; this.omniNode = omniNode ?? context?.omniNode ?? null; this._inited = false; this._bound = []; this._persist = new Map(); this._clean = new WeakSet(); this._colliders = new WeakMap(); this._collide = true; this._radius = 0.6; this._last = null; this._lastQ = new THREE.Quaternion(); this._lastUp = new THREE.Vector3(0, 1, 0); this._glide = false; this._ids = []; this._idsAge = 99; this._stats = { pushes: 0, lastId: '', lastAxes: [], lastAt: null } }
  init () {
    if (this._inited) return; this._inited = true
    this._loadCollision()
    const on = (n, fn) => { const h = (e) => fn(e.detail ?? {}, e); window.addEventListener(n, h); this._bound.push([n, h]) }
    on('omni:container-create', (d, e) => { const out = this.create(d); if (e.detail && typeof e.detail === 'object') e.detail.out = out })
    on('omni:container-palette', () => this.openPalette())
    on('omni:extra-mesh-released', (d) => { if (d.kind === KIND_CONTAINER) { this._forget(d.id); this._idsAge = 99 } })
    on('omni:orbit-disable', () => { this._glide = true; this._last = null })
    on('omni:orbit-enable', () => { this._glide = false; this._last = null })
    on('omni:container-changed', () => { this._idsAge = 99 })
    on('omni:collision-toggle', (d) => { const r = this.setCollision(typeof d.on === 'boolean' ? d.on : !this._collide); try { window.dispatchEvent(new CustomEvent('omni:notify-info', { detail: { name: 'Collision ' + (r.on ? 'on' : 'off'), desc: r.on ? 'Walls, glass and floors of solid containers now stop the camera.' : 'The camera passes through containers.', holdMs: 2500 } })) } catch (_) { /* no window */ } })
    SERVICES.containers = this
  }
  destroy () { this._persist.forEach(t => clearTimeout(t)); this._persist.clear(); closeContainerPalette(); for (const [n, h] of this._bound) window.removeEventListener(n, h); this._bound = []; if (SERVICES.containers === this) SERVICES.containers = null; this._inited = false }
  onResize () {}
  update (delta) {
    if (!this._collide || this._glide) { this._last = null; return }
    const cam = this.ctx?.camera; if (!cam) return
    this._idsAge += Number(delta) || 0.016; if (this._idsAge > 0.5) { this._ids = this.list(); this._idsAge = 0 }   // the list of containers is kept fresh even while the camera is still
    const now = cam.position.clone(); const last = this._last; this._last = now.clone(); const keepQ = this._lastQ.clone(); const keepUp = this._lastUp.clone(); this._lastQ.copy(cam.quaternion); this._lastUp.copy(cam.up)
    if (!last || last.distanceToSquared(now) < 1e-10 || last.distanceTo(now) > 12) return
    let pos = now; let moved = false
    for (const id of this._ids) {
      const c = this.get(id); const m = this._mesh(id); if (!c || !m || !c.solid) continue
      m.updateWorldMatrix(true, false); const sc = Math.max(1e-6, Math.abs(m.scale.x)); const a = m.worldToLocal(last.clone()); const b = m.worldToLocal(pos.clone())
      const col = this._colliderFor(c); const pad = 14 / sc; const bd = col.bounds
      const near = (p) => p.x > bd.min[0] - pad && p.x < bd.max[0] + pad && p.y > bd.min[1] - pad && p.y < bd.max[1] + pad && p.z > bd.min[2] - pad && p.z < bd.max[2] + pad
      if (!near(a) && !near(b)) continue
      const r = col.move([a.x, a.y, a.z], [b.x, b.y, b.z], this._radius / sc)
      if (r.hit) { pos = m.localToWorld(new THREE.Vector3(...r.pos)); moved = true; this._stats = { pushes: this._stats.pushes + 1, lastId: id, lastAxes: r.axes, lastAt: pos.toArray() } }
    }
    // V311: a blocked camera also keeps last frame's view direction and roll. A held orbit button (ORB-U / ORB-D) turns the view and rolls camera.up every frame; with the position pinned by a wall that looked like shaking and a view that kept turning upward
    if (moved) { cam.position.copy(pos); cam.quaternion.copy(keepQ); cam.up.copy(keepUp); this._last = pos.clone(); this._lastQ.copy(keepQ); this._lastUp.copy(keepUp) }
  }
  /** the collision switch is remembered in this browser (utils/OmniCollisionSettings.js) */
  _loadCollision () { const o = loadCollision(); this._collide = o.on; this._radius = o.radius }
  _saveCollision () { saveCollision({ on: this._collide, radius: this._radius }) }
  _colliderFor (c) { let col = this._colliders.get(c); if (!col) { col = C.makeCollider(c); this._colliders.set(c, col) } return col }
  /** the state of camera collision: { ok, on, radius, pushes, lastId, lastAxes, lastAt, gliding } */
  collision () { return { ok: true, on: this._collide, radius: this._radius, gliding: this._glide, ...this._stats } }
  /** switch camera collision on or off (for every container) and/or set the camera's radius (0.1 to 3 units) */
  setCollision (on, radius) {
    if (radius !== undefined) { const r = Number(radius); if (!Number.isFinite(r) || r < 0.1 || r > 3) return { ok: false, error: 'radius is between 0.1 and 3 units.' }; this._radius = r }
    if (on !== undefined) { this._collide = on === true; this._last = null }
    if (on !== undefined || radius !== undefined) this._saveCollision()
    try { window.dispatchEvent(new CustomEvent('omni:collision-changed', { detail: { on: this._collide, radius: this._radius } })) } catch (_) { /* no window */ }
    return this.collision()
  }
  /** make one container solid (stops the camera) or not */
  setSolid (id, on) { return this.set(id, { solid: on === true }) }
  /** what would happen to a move from one world point to another against one container (nothing is moved): { ok, from, to, pos, hit, axes, inside } */
  bump (id, from, to, radius) {
    const c = this.get(id); const m = this._mesh(id); if (!c || !m) return NOT
    const ok3 = (v) => Array.isArray(v) && v.length === 3 && v.every(x => Number.isFinite(Number(x))); if (!ok3(from) || !ok3(to)) return { ok: false, error: 'from and to are three numbers each (world points).' }
    m.updateWorldMatrix(true, false); const sc = Math.max(1e-6, Math.abs(m.scale.x)); const a = m.worldToLocal(new THREE.Vector3(...from.map(Number))); const b = m.worldToLocal(new THREE.Vector3(...to.map(Number)))
    const r = this._colliderFor(c).move([a.x, a.y, a.z], [b.x, b.y, b.z], (radius === undefined ? this._radius : Number(radius)) / sc)
    return { ok: true, pos: m.localToWorld(new THREE.Vector3(...r.pos)).toArray(), hit: r.hit, axes: r.axes, inside: r.inside }
  }

  _data (id) { return this.omniNode?.getNodeData?.(id) ?? null }
  _mesh (id) { return this.omniNode?.getMeshById?.(id) ?? null }
  isNode (id) { return this._data(id)?.nodeKind === KIND_CONTAINER }
  list () { try { return (this.omniNode?.getAllNodes?.() ?? []).filter(d => d?.nodeKind === KIND_CONTAINER).map(d => d.id) } catch (_) { return [] } }
  get (id) { const d = this._data(id); if (!d || d.nodeKind !== KIND_CONTAINER) return null; if (!this._clean.has(d.container)) { d.container = C.sanitizeContainer(d.container); this._clean.add(d.container) } return d.container }
  _forget (id) { clearTimeout(this._persist.get(id)); this._persist.delete(id) }
  _persistSoon (id) { clearTimeout(this._persist.get(id)); this._persist.set(id, setTimeout(() => this.flush(id), PERSIST_MS)) }
  flush (id) { clearTimeout(this._persist.get(id)); this._persist.delete(id); const d = this._data(id); if (!d) return false; send('omni:force-save', {}); send('omni:node-updated', { id, data: d }); return true }
  _commit (id, c) {
    const d = this._data(id); if (!d) return NOT; d.container = C.sanitizeContainer(c); this._clean.add(d.container)
    try { this._mesh(id)?.userData?.containerView?.rebuild(d.container) } catch (_) { /* no mesh yet */ }
    d.label = d.container.name; send('omni:container-changed', { nodeId: id }); this._persistSoon(id); return { ok: true, container: d.container }
  }
  _edit (id, fn) { const cur = this.get(id); if (!cur) return NOT; const r = fn(cur); if (!r.ok) return r; const out = this._commit(id, r.container); return out.ok ? { ...r, container: out.container } : out }

  // ── where things go ──
  /** where you are aiming: the floor (y = 0) under the middle of the screen, or 40 units ahead when there is no floor in reach */
  aimPoint () {
    const cam = this.ctx.camera; const dir = new THREE.Vector3(); cam.getWorldDirection(dir)
    if (dir.y < -0.02) { const t = -cam.position.y / dir.y; if (t > 0 && t < 300) return [cam.position.x + dir.x * t, 0, cam.position.z + dir.z * t] }
    dir.y = 0; if (dir.lengthSq() < 1e-6) dir.set(0, 0, -1); dir.normalize(); return [cam.position.x + dir.x * 40, 0, cam.position.z + dir.z * 40]
  }
  _spot (o) {
    const p = o?.position; if (Array.isArray(p) && p.length >= 3 && p.slice(0, 3).every(Number.isFinite)) return [p[0], p[1], p[2]]
    if (o?.on) { const s = SERVICES.map?.areaSurface?.(String(o.on), String(o.area ?? 'a1')); if (s) return s }
    return this.aimPoint()
  }
  // ── making and changing ──
  create (opts = {}) {
    try {
      const o = opts && typeof opts === 'object' ? opts : {}; if (o.on && !SERVICES.map?.areaSurface?.(String(o.on), String(o.area ?? 'a1'))) return { ok: false, error: 'There is no area ' + (o.area ?? 'a1') + ' on map ' + o.on + '.' }
      const c = C.makePreset(o.preset ?? 'room', { unit: o.unit, w: o.w, h: o.h, d: o.d, rooms: o.rooms, floors: o.floors, r: o.r }); if (o.name) c.name = String(o.name).slice(0, C.LIMITS.name)
      const cc = C.sanitizeContainer(c); const id = okId(o.id) ? o.id : newId(); if (this._data(id)) return { ok: false, error: 'There is already a node called ' + id }
      let pos = this._spot(o); if (o.snap !== false) pos = C.snapPosition(cc, pos)
      send('omni:node-create-request', { nodeKind: KIND_CONTAINER, container: cc, id, label: cc.name, geometry: GEO_CONTAINER, primitive: 'objective', color: '#060a14', position: pos, rotation: [0, 0, 0], scale: [1, 1, 1], noParent: true, noSelect: o.select !== true })
      if (this.omniNode && !this._data(id)) return { ok: false, error: 'The container could not be made.' }
      return { ok: true, nodeId: id, container: cc, position: pos }
    } catch (err) { return { ok: false, error: String(err?.message ?? err) } }
  }
  set (id, patch) { return this._edit(id, (c) => C.setBasics(c, patch)) }
  /** swap in a preset. A container you have edited is only replaced with force. */
  applyPreset (id, preset, opts = {}) {
    const cur = this.get(id); if (!cur) return NOT; if (!C.PRESET_NAMES.includes(preset)) return { ok: false, error: 'preset is one of: ' + C.PRESET_NAMES.join(', ') }
    if (cur.edited && opts?.force !== true) return { ok: false, error: 'You have edited this container; a preset replaces everything in it. Add force(on) if you mean it.' }
    return this._commit(id, { ...C.makePreset(preset, { unit: opts?.unit ?? cur.unit, w: opts?.w, h: opts?.h, d: opts?.d, rooms: opts?.rooms, floors: opts?.floors, r: opts?.r }), name: cur.name === C.PRESET_INFO[cur.preset]?.label ? C.PRESET_INFO[preset].label : cur.name })
  }
  cell (id, x, y, z, role, path = []) { const p = pathOf(path); return p.length ? this._edit(id, (c) => C.editInside(c, p, 'cell', x, y, z, role)) : this._edit(id, (c) => C.setCell(c, x, y, z, role)) }
  fill (id, a, b, role, path = []) { const p = pathOf(path); return p.length ? this._edit(id, (c) => C.editInside(c, p, 'fill', a, b, role)) : this._edit(id, (c) => C.fillBox(c, a, b, role)) }
  door (id, x, y, z, info) {
    const l = info?.link; if (l && (l.type || l.ref)) { const t = C.sanitizeLink(l); if (!t.type) return { ok: false, error: 'A door link needs type(node|map) and the id of an existing node.' }; if (!this._data(t.ref)) return { ok: false, error: 'There is no node ' + t.ref + '.' }; if (t.type === 'map' && !SERVICES.map?.isNode?.(t.ref)) return { ok: false, error: t.ref + ' is not a Map node.' } }
    return this._edit(id, (c) => C.setDoor(c, x, y, z, info))
  }
  addChild (id, path, spec) { return this._edit(id, (c) => C.addChild(c, pathOf(path), spec)) }
  moveChild (id, path, childId, offset) { return this._edit(id, (c) => C.moveChild(c, pathOf(path), String(childId), offset)) }
  removeChild (id, path, childId) { return this._edit(id, (c) => C.removeChild(c, pathOf(path), String(childId))) }
  renameChild (id, path, childId, name) { return this._edit(id, (c) => C.renameChild(c, pathOf(path), String(childId), name)) }
  stats (id) { const c = this.get(id); return c ? { ok: true, ...C.statsOf(c) } : NOT }
  tree (id) { const c = this.get(id); return c ? { ok: true, tree: C.treeOf(c), text: C.treeText(c) } : NOT }

  // ── points and places ──
  /** what is at a world point (the camera by default)? Walks into smaller containers and reports the finest one that holds it. */
  probe (id, worldPos) {
    const c = this.get(id); const mesh = this._mesh(id); if (!c || !mesh) return NOT
    const w = Array.isArray(worldPos) ? new THREE.Vector3(...worldPos.map(Number)) : this.ctx.camera.position.clone(); mesh.updateWorldMatrix(true, false); const l = mesh.worldToLocal(w)
    return { ok: true, ...C.probe(c, [l.x, l.y, l.z]), local: [l.x, l.y, l.z] }
  }
  _moveTo (id, mesh, p) { send('omni:node-position-set', { id, position: { x: p[0], y: p[1], z: p[2] } }); mesh.position.set(p[0], p[1], p[2]); mesh.updateMatrixWorld(true); send('omni:force-save', {}); send('omni:container-changed', { nodeId: id }) }
  snap (id) {
    const c = this.get(id); const mesh = this._mesh(id); if (!c || !mesh) return NOT; const p = C.snapPosition(c, mesh.position.toArray()); this._moveTo(id, mesh, p); return { ok: true, position: p }
  }
  /** move the container to a point, an area of a map, or where you are aiming (snapped to the voxel lattice) */
  place (id, o = {}) {
    const c = this.get(id); const mesh = this._mesh(id); if (!c || !mesh) return NOT; if (o.on && !SERVICES.map?.areaSurface?.(String(o.on), String(o.area ?? 'a1'))) return { ok: false, error: 'There is no area ' + (o.area ?? 'a1') + ' on map ' + o.on + '.' }
    let p = this._spot(o); if (o.snap !== false) p = C.snapPosition(c, p); this._moveTo(id, mesh, p); return { ok: true, position: p }
  }
  rooms (id) { const c = this.get(id); const mesh = this._mesh(id); if (!c || !mesh) return NOT; return { ok: true, ...C.roomsOf(c, mesh.position.toArray()) } }
  openPalette () { openContainerPalette(this); return { ok: true } }
  closePalette () { closeContainerPalette(); return { ok: true } }
}
