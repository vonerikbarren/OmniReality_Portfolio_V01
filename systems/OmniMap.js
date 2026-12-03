/**
 * systems/OmniMap.js (V305) - the runtime of the OmniMapNode: a node that is a whole landscape (areas on levels, neon paths, a limit at its edge), that sits inside a parent map
 * if you say so, and that you can fly across and look at from above in a mini 3D map beside a tree of all maps.
 *   data.map (utils/OmniMapModel.js) is saved with the node. Where you are, the lit route and the camera flight are live and never saved.
 *   A limit is shown and reported (where() says whether you are inside it); it is not forced on the camera. goTo glides the camera to an area (wall clock, ~1.4 s, Esc stops it).
 *   SERVICES.map: create get set generate addArea setArea removeArea addRoute removeRoute linkArea setParent tree list route clearRoute where goTo follow openPanel closePanel panelState panelAreaScreen
 *   Events in: omni:map-create {opts}.  Events out: omni:map-changed {nodeId}.
 */
import * as THREE from 'three'
import * as M from '../utils/OmniMapModel.js'
import { KIND_MAP, GEO_MAP, SERVICES } from '../utils/OmniExtraKinds.js'
import { openMapPanel, closeMapPanel, mapPanelState, mapPanelAreaScreen } from '../ui/OmniMapPanel.js'

const PERSIST_MS = 300, GLIDE_MS = 1400, FAR = 400
const send = (n, d) => { try { window.dispatchEvent(new CustomEvent(n, { detail: d })) } catch (_) { /* no window */ } }
const newId = () => 'omni_' + Math.random().toString(36).slice(2, 8)
const okId = (v) => typeof v === 'string' && /^[\w-]{1,64}$/.test(v)
const NOT = { ok: false, error: 'That is not a Map node.' }
const nowMs = () => (typeof performance !== 'undefined' ? performance.now() : Date.now())
const ease = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2)

export default class OmniMap {
  constructor (context, omniNode = null) { this.ctx = context; this.omniNode = omniNode ?? context?.omniNode ?? null; this._inited = false; this._bound = []; this._persist = new Map(); this._clean = new WeakSet(); this._route = new Map(); this._glide = null }
  init () {
    if (this._inited) return; this._inited = true
    const on = (n, fn) => { const h = (e) => fn(e.detail ?? {}, e); window.addEventListener(n, h); this._bound.push([n, h]) }
    on('omni:map-create', (d, e) => { const out = this.create(d); if (e.detail && typeof e.detail === 'object') e.detail.out = out })
    on('omni:extra-mesh-released', (d) => { if (d.kind === KIND_MAP) this._forget(d.id) })
    const kd = (e) => { if (e.key === 'Escape' && this._glide && !/^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName ?? '')) this._endGlide(false) }; window.addEventListener('keydown', kd); this._bound.push(['keydown', kd])
    SERVICES.map = this
  }
  destroy () { this._endGlide(false); this._persist.forEach(t => clearTimeout(t)); this._persist.clear(); closeMapPanel(); for (const [n, h] of this._bound) window.removeEventListener(n, h); this._bound = []; if (SERVICES.map === this) SERVICES.map = null; this._inited = false }
  onResize () {}

  _data (id) { return this.omniNode?.getNodeData?.(id) ?? null }
  _mesh (id) { return this.omniNode?.getMeshById?.(id) ?? null }
  isNode (id) { return this._data(id)?.nodeKind === KIND_MAP }
  list () { try { return (this.omniNode?.getAllNodes?.() ?? []).filter(d => d?.nodeKind === KIND_MAP).map(d => d.id) } catch (_) { return [] } }
  get (id) { const d = this._data(id); if (!d || d.nodeKind !== KIND_MAP) return null; if (!this._clean.has(d.map)) { d.map = M.sanitizeMap(d.map); this._clean.add(d.map) } return d.map }
  _forget (id) { this._route.delete(id); if (this._glide?.id === id) this._endGlide(false); clearTimeout(this._persist.get(id)); this._persist.delete(id) }
  _persistSoon (id) { clearTimeout(this._persist.get(id)); this._persist.set(id, setTimeout(() => this.flush(id), PERSIST_MS)) }
  flush (id) { clearTimeout(this._persist.get(id)); this._persist.delete(id); const d = this._data(id); if (!d) return false; send('omni:force-save', {}); send('omni:node-updated', { id, data: d }); return true }
  _commit (id, map, rebuild = true) {
    const d = this._data(id); if (!d) return NOT; d.map = M.sanitizeMap(map); this._clean.add(d.map)
    if (rebuild) { try { this._mesh(id)?.userData?.mapView?.rebuild(d.map) } catch (_) { /* no mesh yet */ } const r = this._route.get(id); if (r) this._showRoute(id, r.points) }
    d.label = d.map.name; send('omni:map-changed', { nodeId: id }); this._persistSoon(id); return { ok: true, map: d.map }
  }
  _showRoute (id, points) { try { this._mesh(id)?.userData?.mapView?.setRoute(points) } catch (_) { /* no mesh */ } }

  // ── making and changing ──
  _position (o) {
    const p = o?.position; if (Array.isArray(p) && p.length >= 3 && p.slice(0, 3).every(Number.isFinite)) return [p[0], p[1], p[2]]
    const cam = this.ctx.camera; const dir = new THREE.Vector3(); cam.getWorldDirection(dir); dir.y = 0; if (dir.lengthSq() < 1e-6) dir.set(0, 0, -1); dir.normalize()
    const size = M.extentOf(M.makeMap({ size: o?.size })); const q = cam.position.clone().addScaledVector(dir, size + 20); return [q.x, cam.position.y - 12, q.z]
  }
  create (opts = {}) {
    try {
      const o = opts && typeof opts === 'object' ? opts : {}; const map = M.makeMap({ name: o.name, size: o.size, complexity: o.complexity, seed: o.seed ?? 1 + Math.floor(Math.random() * 1e6), style: o.style, limit: o.limit })
      const id = okId(o.id) ? o.id : newId(); if (this._data(id)) return { ok: false, error: 'There is already a node called ' + id }
      send('omni:node-create-request', { nodeKind: KIND_MAP, map, id, label: map.name, geometry: GEO_MAP, primitive: 'objective', color: '#0b1224', position: this._position({ ...o, size: map.size }), rotation: [0, 0, 0], scale: [1, 1, 1], noParent: true, noSelect: o.select !== true })
      if (this.omniNode && !this._data(id)) return { ok: false, error: 'The map could not be made.' }
      return { ok: true, nodeId: id, map }
    } catch (err) { return { ok: false, error: String(err?.message ?? err) } }
  }
  set (id, patch = {}) { const cur = this.get(id); if (!cur) return NOT; const p = patch && typeof patch === 'object' ? patch : {}; return this._commit(id, { ...cur, name: p.name ?? cur.name, style: p.style ?? cur.style, limit: p.limit ?? cur.limit }) }
  /** make the whole landscape again (a new seed, size or complexity). A map a person has edited is only remade with force, because it replaces their areas and routes. */
  generate (id, opts = {}) {
    const cur = this.get(id); if (!cur) return NOT; const o = opts && typeof opts === 'object' ? opts : {}
    if (cur.edited && o.force !== true) return { ok: false, error: 'You have edited this map; generating a new one replaces your areas and routes. Add force(on) if you mean it.' }
    const g = M.makeMap({ name: cur.name, style: cur.style, limit: cur.limit, parent: cur.parent, parentArea: '', size: o.size ?? cur.size, complexity: o.complexity ?? cur.complexity, seed: o.seed ?? cur.seed })
    this._route.delete(id); this._showRoute(id, null); return this._commit(id, g)
  }
  _edit (id, fn) { const cur = this.get(id); if (!cur) return NOT; const r = fn(cur); if (!r.ok) return r; return this._commit(id, r.map) }
  addArea (id, spec) { return this._edit(id, (m) => M.addArea(m, spec)) }
  setArea (id, areaId, patch) { return this._edit(id, (m) => M.setArea(m, String(areaId), patch)) }
  removeArea (id, areaId) { return this._edit(id, (m) => M.removeArea(m, String(areaId))) }
  addRoute (id, a, b, via) { return this._edit(id, (m) => M.addRoute(m, String(a), String(b), via)) }
  removeRoute (id, routeId) { return this._edit(id, (m) => M.removeRoute(m, String(routeId))) }
  /** an area can lead to a scene node or to another map; the link is what Follow uses */
  linkArea (id, areaId, link) {
    const l = M.sanitizeLink(link); if (link && (link.type || link.ref) && !l.type) return { ok: false, error: 'A link needs type(node|map) and the id of an existing node.' }
    if (l.type && !this._data(l.ref)) return { ok: false, error: 'There is no node ' + l.ref + '.' }; if (l.type === 'map' && !this.isNode(l.ref)) return { ok: false, error: l.ref + ' is not a Map node.' }
    if (l.type === 'map' && l.ref === id) return { ok: false, error: 'A map cannot link to itself.' }
    return this._edit(id, (m) => M.setLink(m, String(areaId), l))
  }
  /** put a map inside another map (its parent reality), optionally on one of the parent's areas, which then links to it */
  setParent (id, parentId, areaId = '') {
    const cur = this.get(id); if (!cur) return NOT; const pid = !parentId || parentId === 'none' ? '' : String(parentId)
    if (pid) { const par = this.get(pid); if (!par) return { ok: false, error: pid + ' is not a Map node.' }; const err = M.checkParent(id, pid, (x) => this.get(x)?.parent ?? ''); if (err) return { ok: false, error: err }
      let up = 1, c = pid; while (c && up <= M.MAP_LIMITS.depth + 1) { c = this.get(c)?.parent ?? ''; if (c) up++ } if (up + M.heightBelow(id, this._summaries()) > M.MAP_LIMITS.depth) return { ok: false, error: 'Maps can nest at most ' + M.MAP_LIMITS.depth + ' deep.' }
      if (areaId && !par.areas.some(a => a.id === areaId)) return { ok: false, error: pid + ' has no area ' + areaId + '.' } }
    const r = this._commit(id, { ...cur, parent: pid, parentArea: pid ? String(areaId || '') : '' }); if (!r.ok) return r
    if (pid && areaId) { const l = M.setLink(this.get(pid), String(areaId), { type: 'map', ref: id }); if (l.ok) this._commit(pid, l.map) }
    return r
  }
  _summaries () { return this.list().map(i => { const m = this.get(i); return { id: i, name: m.name, parent: m.parent, parentArea: m.parentArea, areas: m.areas.length, routes: m.routes.length, complexity: m.complexity } }) }
  tree () { return M.buildTree(this._summaries()) }

  // ── routes and where you are ──
  route (id, from, to) { const m = this.get(id); if (!m) return NOT; const r = M.findRoute(m, String(from), String(to)); if (r.ok) { this._route.set(id, r); this._showRoute(id, r.points) } return r }
  clearRoute (id) { this._route.delete(id); this._showRoute(id, null); return { ok: true } }
  /** where the camera is on this map: the area it is on (or the nearest), the distance, whether it is inside the limit, and which way it faces (radians) */
  where (id, pos) {
    const m = this.get(id); const mesh = this._mesh(id); if (!m || !mesh) return NOT
    const cam = this.ctx.camera; const world = pos ? new THREE.Vector3(...pos) : cam.position.clone(); mesh.updateWorldMatrix(true, false); const local = mesh.worldToLocal(world.clone())
    const w = M.whereAt(m, local.x, local.z); const dir = new THREE.Vector3(); cam.getWorldDirection(dir); const d2 = dir.transformDirection(new THREE.Matrix4().copy(mesh.matrixWorld).invert())
    return { ok: true, ...w, local: [local.x, local.y, local.z], facing: Math.atan2(d2.x, d2.z), distanceToMap: Math.max(0, Math.hypot(Math.max(0, Math.abs(local.x) - M.extentOf(m)), Math.max(0, Math.abs(local.z) - M.extentOf(m)))) }
  }
  // ── flying across ──
  _areaWorld (id, areaId) {
    const m = this.get(id); const mesh = this._mesh(id); if (!m || !mesh) return null; const a = areaId ? m.areas.find(x => x.id === areaId) : m.areas[0]; if (!a) return null
    const w = M.areaWorld(m, a); mesh.updateWorldMatrix(true, false); return { area: a, point: mesh.localToWorld(new THREE.Vector3(w[0], w[1] + 0.65 + 1.6, w[2])), size: Math.max(a.w, a.d) * M.TILE }
  }
  /** the world point on top of an area's plate (where something placed on it would stand), or null */
  areaSurface (id, areaId) { const m = this.get(id); const mesh = this._mesh(id); const a = m?.areas.find(x => x.id === areaId); if (!a || !mesh) return null; const w = M.areaWorld(m, a); mesh.updateWorldMatrix(true, false); return mesh.localToWorld(new THREE.Vector3(w[0], w[1] + 0.65, w[2])).toArray() }
  goTo (id, areaId) {
    const m = this.get(id); if (!m) return NOT; const t = this._areaWorld(id, areaId); if (!t) return { ok: false, error: areaId ? 'There is no area ' + areaId + ' on ' + id + '.' : id + ' has no areas.' }
    const cam = this.ctx.camera; this._endGlide(false); const back = new THREE.Vector3(); cam.getWorldDirection(back); back.y = 0; if (back.lengthSq() < 1e-6) back.set(0, 0, -1); back.normalize()
    const to = t.point.clone().addScaledVector(back, -Math.max(8, t.size * 0.9)).add(new THREE.Vector3(0, Math.max(4, t.size * 0.35), 0)); const look = t.point.clone()
    this._glide = { id, areaId: t.area.id, t0: nowMs(), from: cam.position.clone(), to, look, fromQuat: cam.quaternion.clone() }; send('omni:orbit-disable', {})
    return { ok: true, area: t.area.id, to: to.toArray() }
  }
  /** follow what an area links to: another map (fly to its hub) or a scene node (fly to it) */
  follow (id, areaId) {
    const m = this.get(id); if (!m) return NOT; const a = m.areas.find(x => x.id === areaId); if (!a) return { ok: false, error: 'There is no area ' + areaId + '.' }; if (!a.link?.type) return { ok: false, error: a.name + ' does not link anywhere yet.' }
    if (a.link.type === 'map') { if (!this.isNode(a.link.ref)) return { ok: false, error: 'The linked map ' + a.link.ref + ' is gone.' }; const g = this.goTo(a.link.ref); return g.ok ? { ...g, followed: a.link.ref } : g }
    const mesh = this._mesh(a.link.ref); if (!mesh) return { ok: false, error: 'The linked node ' + a.link.ref + ' is gone.' }
    const cam = this.ctx.camera; this._endGlide(false); const p = mesh.getWorldPosition(new THREE.Vector3()); const dir = p.clone().sub(cam.position); dir.y = 0; if (dir.lengthSq() < 1e-6) dir.set(0, 0, -1); dir.normalize()
    this._glide = { id, areaId, t0: nowMs(), from: cam.position.clone(), to: p.clone().addScaledVector(dir, -12).add(new THREE.Vector3(0, 4, 0)), look: p, fromQuat: cam.quaternion.clone() }; send('omni:orbit-disable', {})
    return { ok: true, followed: a.link.ref }
  }
  _endGlide (finished) {
    const g = this._glide; if (!g) return; this._glide = null; const cam = this.ctx?.camera
    if (cam && finished) { cam.up.set(0, 1, 0); cam.position.copy(g.to); cam.lookAt(g.look) }
    if (cam) { const ahead = new THREE.Vector3(0, 0, -4).applyQuaternion(cam.quaternion).add(cam.position); const tgt = finished ? g.look : ahead; send('omni:orbit-target-set', { x: tgt.x, y: tgt.y, z: tgt.z }) }
    send('omni:orbit-enable', {}); send('omni:map-changed', { nodeId: g.id, arrived: !!finished })
  }
  gliding () { return !!this._glide }

  openPanel (id) { if (!this.isNode(id)) return NOT; openMapPanel(this, id); return { ok: true } }
  closePanel () { closeMapPanel(); return { ok: true } }
  panelState () { return mapPanelState() }
  panelAreaScreen (areaId) { return mapPanelAreaScreen(areaId) }

  update (delta = 0.016) {
    const g = this._glide; const cam = this.ctx?.camera
    if (g && cam) { const t = Math.min(1, (nowMs() - g.t0) / GLIDE_MS); const k = ease(t); cam.position.lerpVectors(g.from, g.to, k); const q = new THREE.Quaternion(); const m4 = new THREE.Matrix4().lookAt(cam.position, g.look, new THREE.Vector3(0, 1, 0)); q.setFromRotationMatrix(m4); cam.quaternion.slerpQuaternions(g.fromQuat, q, k); if (t >= 1) this._endGlide(true) }
    let nearest = null; for (const id of this.list()) {
      const mesh = this._mesh(id); const view = mesh?.userData?.mapView; if (!view || !cam) continue
      const d = mesh.getWorldPosition(new THREE.Vector3()).distanceTo(cam.position); if (d > FAR + view.extent * 2) continue
      view.update(delta); if (!nearest || d < nearest.d) nearest = { id, d }
    }
    for (const id of this.list()) { const view = this._mesh(id)?.userData?.mapView; if (!view) continue; if (nearest && nearest.id === id) { const w = this.where(id); if (w?.ok && w.distanceToMap < view.extent) view.setHere([w.local[0], w.local[2], Math.max(0, w.local[1] > 0 ? 0 : 0)]); else view.setHere(null) } else view.setHere(null) }
  }
}
