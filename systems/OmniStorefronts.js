/**
 * systems/OmniStorefronts.js (V307) - the runtime of the OmniStorefront node: one of your stores standing in the scene as a small building (kiosk, shop, arcade gate, display tower).
 * It only references a store. Walking in makes that store the active one and opens it (OmniStoreScene does the rest), so many fronts cost almost nothing: only one store is loaded.
 * Fronts have three levels of detail chosen by distance inside a draw-call budget (a mall), and their sign follows the store (name, item count, missing).
 * Place a front where you aim, at a point, on a map area, or in a cell of a container.
 *   data.storefront (utils/OmniStorefrontModel.js) is saved with the node.
 *   SERVICES.storefronts: create get set list stores storeInfo open leave approach place mall unmall mallStats setBudget refresh info openPalette
 *   Events in: omni:storefront-create {opts}, omni:storefront-open {nodeId}.  Events out: omni:storefront-changed {nodeId}.
 */
import * as THREE from 'three'
import * as F from '../utils/OmniStorefrontModel.js'
import * as Store from '../utils/OmniStoreModel.js'
import { KIND_STOREFRONT, GEO_STOREFRONT, SERVICES } from '../utils/OmniExtraKinds.js'

const PERSIST_MS = 300
const TICK_S = 0.5
const nowMs = () => (typeof performance !== 'undefined' ? performance.now() : 0)
const send = (n, d) => { try { window.dispatchEvent(new CustomEvent(n, { detail: d })) } catch (_) { /* no window */ } }
const newId = () => 'omni_' + Math.random().toString(36).slice(2, 8)
const okId = (v) => typeof v === 'string' && /^[\w-]{1,64}$/.test(v)
const NOT = { ok: false, error: 'That is not a Storefront node.' }
const ease = (t) => t * t * (3 - 2 * t)

export default class OmniStorefronts {
  constructor (context, omniNode = null) { this.ctx = context; this.omniNode = omniNode ?? context?.omniNode ?? null; this._inited = false; this._bound = []; this._persist = new Map(); this._clean = new WeakSet(); this._sig = new Map(); this._acc = 0; this._budget = F.DEFAULT_BUDGET; this._stats = { fronts: 0, counts: { full: 0, simple: 0, dot: 0, hidden: 0 }, cost: 0, budget: F.DEFAULT_BUDGET }; this._back = null; this._g = null }
  init () {
    if (this._inited) return; this._inited = true
    const on = (n, fn) => { const h = (e) => fn(e.detail ?? {}, e); window.addEventListener(n, h); this._bound.push([n, h]) }
    on('omni:storefront-create', (d, e) => { const out = this.create(d); if (e.detail && typeof e.detail === 'object') e.detail.out = out })
    on('omni:storefront-open', (d) => { if (okId(d.nodeId)) this.open(d.nodeId) })
    on('omni:extra-mesh-released', (d) => { if (d.kind === KIND_STOREFRONT) { this._forget(d.id); this._sig.delete(d.id) } })
    on('omni:store-changed', () => { this._acc = TICK_S })
    on('omni:identity-changed', () => { this._acc = TICK_S })
    const esc = (e) => { if (e.key === 'Escape' && this._g) this._endGlide(false) }; window.addEventListener('keydown', esc); this._bound.push(['keydown', esc])
    SERVICES.storefronts = this
  }
  destroy () { this._endGlide(false); this._persist.forEach(t => clearTimeout(t)); this._persist.clear(); for (const [n, h] of this._bound) window.removeEventListener(n, h); this._bound = []; if (SERVICES.storefronts === this) SERVICES.storefronts = null; this._inited = false }
  onResize () {}

  _data (id) { return this.omniNode?.getNodeData?.(id) ?? null }
  _mesh (id) { return this.omniNode?.getMeshById?.(id) ?? null }
  isNode (id) { return this._data(id)?.nodeKind === KIND_STOREFRONT }
  list () { try { return (this.omniNode?.getAllNodes?.() ?? []).filter(d => d?.nodeKind === KIND_STOREFRONT).map(d => d.id) } catch (_) { return [] } }
  get (id) { const d = this._data(id); if (!d || d.nodeKind !== KIND_STOREFRONT) return null; if (!this._clean.has(d.storefront)) { d.storefront = F.sanitizeFront(d.storefront); this._clean.add(d.storefront) } return d.storefront }
  _forget (id) { clearTimeout(this._persist.get(id)); this._persist.delete(id) }
  _persistSoon (id) { clearTimeout(this._persist.get(id)); this._persist.set(id, setTimeout(() => this.flush(id), PERSIST_MS)) }
  flush (id) { clearTimeout(this._persist.get(id)); this._persist.delete(id); const d = this._data(id); if (!d) return false; send('omni:force-save', {}); send('omni:node-updated', { id, data: d }); return true }

  /** what the store behind a front is right now: { id, name, products, typeId, active } or null when it is gone (or not yours) */
  storeInfo (storeId) {
    if (!okId(storeId)) return null
    try { const st = Store.peekStore(storeId); if (!st) return null; return { id: st.id, name: st.name, products: st.products.length, typeId: st.typeId, active: Store.activeStoreId() === st.id } } catch (_) { return null }
  }
  stores () { try { return Store.listStores().map(s => ({ id: s.id, name: s.name, typeId: s.typeId, typeLabel: s.typeLabel, layout: s.layout, products: s.products, active: s.active })) } catch (_) { return [] } }
  info (id) { const f = this.get(id); if (!f) return NOT; const m = this._mesh(id); const st = this.storeInfo(f.storeId); return { ok: true, front: f, store: st, text: F.describeFront(f, st), lod: m?.userData?.storefrontView?.lod ?? null, position: m ? m.position.toArray() : null } }

  _commit (id, f) {
    const d = this._data(id); if (!d) return NOT; d.storefront = F.sanitizeFront(f); this._clean.add(d.storefront)
    const st = this.storeInfo(d.storefront.storeId); try { this._mesh(id)?.userData?.storefrontView?.rebuild(d.storefront, st) } catch (_) { /* no mesh yet */ }
    d.label = d.storefront.name || st?.name || 'Store'; this._sig.set(id, this._sigOf(d.storefront, st)); send('omni:storefront-changed', { nodeId: id }); this._persistSoon(id); return { ok: true, front: d.storefront }
  }
  _sigOf (f, st) { return F.signText(f, st).join('|') + '|' + (st?.typeId ?? '') + '|' + f.style + f.accent + f.closed + f.scale + f.facing + f.sign }

  // ── where things go ──
  aimPoint () {
    const cam = this.ctx.camera; const dir = new THREE.Vector3(); cam.getWorldDirection(dir)
    if (dir.y < -0.02) { const t = -cam.position.y / dir.y; if (t > 0 && t < 300) return [cam.position.x + dir.x * t, 0, cam.position.z + dir.z * t] }
    dir.y = 0; if (dir.lengthSq() < 1e-6) dir.set(0, 0, -1); dir.normalize(); return [cam.position.x + dir.x * 30, 0, cam.position.z + dir.z * 30]
  }
  /** a spot from options: position(x,y,z) | on(map) area(a1) | in(container) cell(x,y,z) | the aim point. Returns { ok, position, scale? } or { ok:false, error } */
  _spot (o, style) {
    const p = o?.position; if (Array.isArray(p) && p.length >= 3 && p.slice(0, 3).every(Number.isFinite)) return { ok: true, position: [p[0], p[1], p[2]] }
    if (o?.on) { const s = SERVICES.map?.areaSurface?.(String(o.on), String(o.area ?? 'a1')); return s ? { ok: true, position: s } : { ok: false, error: 'There is no area ' + (o.area ?? 'a1') + ' on map ' + o.on + '.' } }
    if (o?.in) {
      const cid = String(o.in); const c = SERVICES.containers?.get?.(cid); const cm = this._mesh(cid)
      if (!c || !cm) return { ok: false, error: cid + ' is not a Container node.' }
      const cell = Array.isArray(o.cell) ? o.cell.map(Number) : [0, 1, 0]; const chk = F.cellCheck(c, cell); if (!chk.ok) return chk
      cm.updateWorldMatrix(true, false); const w = cm.localToWorld(new THREE.Vector3(...chk.point)).toArray()
      return { ok: true, position: w, scale: o.fit === false ? undefined : F.fitScale(style, chk.cellSize), supported: chk.supported }
    }
    return { ok: true, position: this.aimPoint() }
  }

  // ── making and changing ──
  create (opts = {}) {
    try {
      const o = opts && typeof opts === 'object' ? opts : {}
      let storeId = o.storeId; if (storeId === undefined || storeId === '') { try { storeId = Store.activeStoreId() } catch (_) { storeId = '' } }
      const st = this.storeInfo(String(storeId)); if (!st) return { ok: false, error: 'There is no store ' + storeId + ' among yours. Omni Storefront stores lists them.' }
      const f = F.sanitizeFront({ storeId: st.id, name: o.name, style: o.style ?? F.styleForType(st.typeId), accent: o.accent, facing: o.facing, scale: o.scale, closed: o.closed, sign: o.sign, showCount: o.showCount, mall: o.mall })
      const sp = this._spot(o, f.style); if (!sp.ok) return sp; if (sp.scale && o.scale === undefined) f.scale = sp.scale
      const id = okId(o.id) ? o.id : newId(); if (this._data(id)) return { ok: false, error: 'There is already a node called ' + id }
      send('omni:node-create-request', { nodeKind: KIND_STOREFRONT, storefront: f, id, label: f.name || st.name, geometry: GEO_STOREFRONT, primitive: 'objective', color: '#060a14', position: sp.position, rotation: [0, Number.isFinite(o.rotY) ? o.rotY : 0, 0], scale: [1, 1, 1], noParent: true, noSelect: o.select !== true })
      if (this.omniNode && !this._data(id)) return { ok: false, error: 'The storefront could not be made.' }
      return { ok: true, nodeId: id, front: f, position: sp.position, storeId: st.id }
    } catch (err) { return { ok: false, error: String(err?.message ?? err) } }
  }
  set (id, patch) {
    const cur = this.get(id); if (!cur) return NOT
    if (patch && patch.storeId !== undefined && patch.storeId !== '' && !this.storeInfo(String(patch.storeId))) return { ok: false, error: 'There is no store ' + patch.storeId + ' among yours.' }
    const r = F.setFront(cur, patch); return r.ok ? this._commit(id, r.front) : r
  }

  // ── walking in ──
  _glideTo (to, look, ms = 900) {
    const cam = this.ctx.camera; this._endGlide(false)
    const m = new THREE.Matrix4().lookAt(new THREE.Vector3(...to), new THREE.Vector3(...look), new THREE.Vector3(0, 1, 0)); const q = new THREE.Quaternion().setFromRotationMatrix(m)
    this._g = { t0: nowMs(), ms, from: cam.position.clone(), to: new THREE.Vector3(...to), q0: cam.quaternion.clone(), q1: q, look: [...look] }; send('omni:orbit-disable', {})
  }
  _endGlide (done) { const g = this._g; if (!g) return; this._g = null; send('omni:orbit-target-set', { x: g.look[0], y: g.look[1], z: g.look[2] }); send('omni:orbit-enable', {}); if (done) this._after?.(); this._after = null }
  gliding () { return !!this._g }
  /** fly the camera to the street in front of a store (does not open it) */
  approach (id) {
    const f = this.get(id); const m = this._mesh(id); if (!f || !m) return NOT
    m.updateWorldMatrix(true, false); const fp = F.footprint(f); const dist = Math.max(8, fp[2] * 1.6 + 6); const dir = new THREE.Vector3(0, 0, 1).applyQuaternion(m.getWorldQuaternion(new THREE.Quaternion())); dir.y = 0; dir.normalize()
    const at = m.getWorldPosition(new THREE.Vector3()); const to = at.clone().addScaledVector(dir, dist).add(new THREE.Vector3(0, Math.max(2.5, fp[1] * 0.45), 0)); const look = at.clone().add(new THREE.Vector3(0, fp[1] * 0.4, 0))
    this._after = null; this._glideTo(to.toArray(), look.toArray()); return { ok: true, to: to.toArray() }
  }
  /** make the store behind this front the active one and open it; remembers where you stood so leave() can bring you back */
  open (id) {
    const f = this.get(id); const m = this._mesh(id); if (!f) return NOT
    if (f.closed) return { ok: false, error: 'This store is marked closed. Open it with Omni Storefront set id(...) closed(off).' }
    if (!f.storeId) return { ok: false, error: 'This front has no store. Set one with Omni Storefront set id(...) store(...).' }
    if (!this.storeInfo(f.storeId)) return { ok: false, error: 'The store of this front is gone (deleted, or it belongs to another identity). Choose another with Omni Storefront set.' }
    if (!Store.setActiveStore(f.storeId)) return { ok: false, error: 'That store could not be opened.' }
    const cam = this.ctx.camera; this._back = { pos: cam.position.toArray(), look: m ? m.getWorldPosition(new THREE.Vector3()).toArray() : [0, 0, 0], from: id }
    send('omni:store-open', { fly: true }); return { ok: true, storeId: f.storeId, name: this.storeInfo(f.storeId)?.name }
  }
  /** close the store and glide back to where you were when you walked in */
  leave () {
    send('omni:store-close', {}); const b = this._back; this._back = null
    if (!b) return { ok: true, back: false }
    this._glideTo(b.pos, b.look); return { ok: true, back: true }
  }

  // ── placing ──
  _moveTo (id, mesh, p, scale) {
    send('omni:node-position-set', { id, position: { x: p[0], y: p[1], z: p[2] } }); mesh.position.set(p[0], p[1], p[2]); mesh.updateMatrixWorld(true)
    if (scale) { const cur = this.get(id); if (cur) this._commit(id, { ...cur, scale }) }
    send('omni:force-save', {}); send('omni:storefront-changed', { nodeId: id })
  }
  /** move the front to a point, an area of a map, a cell of a container (it shrinks to fit unless fit(off)), or where you aim */
  place (id, o = {}) {
    const f = this.get(id); const m = this._mesh(id); if (!f || !m) return NOT
    const sp = this._spot(o, f.style); if (!sp.ok) return sp
    this._moveTo(id, m, sp.position, sp.scale); return { ok: true, position: sp.position, scale: sp.scale ?? f.scale, supported: sp.supported }
  }

  // ── a mall ──
  /** one front for each of your stores that has none (all(on) = for every store again), laid out around a spot; one group so unmall can take them away */
  mall (o = {}) {
    try {
      const have = new Set(this.list().map(i => this.get(i)?.storeId)); const stores = this.stores(); const pick = o.all === true ? stores : stores.filter(s => !have.has(s.id))
      if (!pick.length) return { ok: false, error: 'Every store of yours already has a front. Add all(on) to make another set.' }
      if (pick.length + this.list().length > F.LIMITS.mallMax) return { ok: false, error: 'A mall holds at most ' + F.LIMITS.mallMax + ' fronts.' }
      const taken = new Set(this.list().map(i => this.get(i)?.mall)); let group = okId(o.group) ? o.group : ''; if (!group) { let n = 1; while (taken.has('mall' + n)) n++; group = 'mall' + n }
      const centre = this._spot({ position: o.position, on: o.on, area: o.area }, 'shop'); if (!centre.ok) return centre
      const lay = F.layoutMall(pick.length, { shape: o.shape, spacing: o.spacing }); const made = []
      for (let i = 0; i < pick.length; i++) {
        const id = (group + '_' + pick[i].id).replace(/[^\w-]/g, '_').slice(0, 64); if (this._data(id)) continue
        const r = this.create({ id, storeId: pick[i].id, mall: group, position: [centre.position[0] + lay[i].position[0], centre.position[1], centre.position[2] + lay[i].position[2]], rotY: lay[i].rotY }); if (r.ok) made.push(id)
      }
      this._acc = TICK_S; return { ok: true, group, ids: made, count: made.length, shape: F.MALL_SHAPES.includes(o.shape) ? o.shape : 'ring' }
    } catch (err) { return { ok: false, error: String(err?.message ?? err) } }
  }
  /** take away every front of a mall group */
  unmall (group) {
    if (!okId(group)) return { ok: false, error: 'give the mall group name, e.g. mall1' }
    const ids = this.list().filter(i => this.get(i)?.mall === group); if (!ids.length) return { ok: false, error: 'There is no mall called ' + group + '.' }
    for (const id of ids) send('omni:node-delete-request', { id }); return { ok: true, count: ids.length, ids }
  }
  setBudget (n) { const v = Number(n); if (!Number.isFinite(v) || v < F.LIMITS.budgetMin || v > F.LIMITS.budgetMax) return { ok: false, error: 'budget is between ' + F.LIMITS.budgetMin + ' and ' + F.LIMITS.budgetMax + ' draw calls.' }; this._budget = Math.round(v); this._acc = TICK_S; return { ok: true, budget: this._budget } }
  mallStats () { return { ok: true, ...this._stats, loaded: this.storeInfo(Store.activeStoreId())?.name ?? '' } }

  /** pick levels of detail inside the budget and refresh signs that changed; runs twice a second, or at once with refresh() */
  refresh () {
    const ids = this.list(); const cam = this.ctx?.camera; const dist = []; const live = []
    for (const id of ids) {
      const m = this._mesh(id); const v = m?.userData?.storefrontView; const f = this.get(id); if (!m || !v || !f) continue
      const st = this.storeInfo(f.storeId); const sig = this._sigOf(f, st)
      if (this._sig.get(id) !== sig) { try { v.rebuild(f, st) } catch (_) { /* skip */ } this._sig.set(id, sig) }
      live.push(v); dist.push(cam ? m.getWorldPosition(new THREE.Vector3()).distanceTo(cam.position) : 0)
    }
    const r = F.chooseLods(dist, this._budget); live.forEach((v, i) => v.setLod(r.lods[i]))
    this._stats = { fronts: live.length, counts: r.counts, cost: r.cost, budget: r.budget }; return this._stats
  }
  update (delta) {
    const g = this._g; if (g) { const t = Math.min(1, (nowMs() - g.t0) / g.ms); const e = ease(t); const cam = this.ctx.camera; cam.position.lerpVectors(g.from, g.to, e); cam.quaternion.slerpQuaternions(g.q0, g.q1, e); if (t >= 1) this._endGlide(true) }
    this._acc += Number(delta) || 0; if (this._acc >= TICK_S) { this._acc = 0; this.refresh() }
  }
  openPalette () { send('omni:storefront-create', { select: true }); return { ok: true } }
}
