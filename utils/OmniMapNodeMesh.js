/**
 * utils/OmniMapNodeMesh.js (V305) - the body of an OmniMapNode: the landscape itself, in the "net home" look (dark glass floor, a faint grid, raised glowing plates for areas,
 * neon paths that turn at right angles, pylons and gates, light packets running along the paths). The base slab is the only thing you can click; everything on it is
 * see-through to clicks (raycast no-op) so a big map never swallows picking. No shaders, one draw call per kind of part (instanced).
 * mesh.userData.mapView = { rebuild(map), setRoute(points|null), setHere(local [x,z]|null), update(seconds), extent }.
 */
import * as THREE from 'three'
import * as M from './OmniMapModel.js'

const MAX_PACKETS = 48
const hex = (c) => new THREE.Color(c)
const noHit = (o) => { o.raycast = () => {}; o.frustumCulled = false; return o }

export function buildMapMesh (map) {
  const mat = new THREE.MeshBasicMaterial({ color: 0x0b1224, fog: false })
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(1, 0.3, 1), mat); mesh.name = 'OmniMapNode'
  const parts = new THREE.Group(); parts.name = 'OmniMapParts'; mesh.add(parts)
  const box = new THREE.BoxGeometry(1, 1, 1); const tmp = new THREE.Object3D(); const col = new THREE.Color()
  const owned = [box]; const ownedMats = [mat]; let partMats = []
  let state = { map: null, plates: null, tops: null, ribbons: null, props: null, packets: null, lines: [], routeLine: null, here: null, polys: [] }
  const basic = (opts) => { const m = new THREE.MeshBasicMaterial({ fog: false, ...opts }); partMats.push(m); return m }
  const lineMat = (c, o = 1) => { const m = new THREE.LineBasicMaterial({ color: c, transparent: o < 1, opacity: o, fog: false }); partMats.push(m); return m }
  const clear = () => {
    for (const o of [...parts.children]) { parts.remove(o); o.geometry && o.geometry !== box && o.geometry.dispose?.(); o.dispose?.() }
    for (const m of partMats) m.dispose(); partMats = []
    state = { map: null, plates: null, tops: null, ribbons: null, props: null, packets: null, lines: [], routeLine: null, here: null, polys: [] }
  }
  const instanced = (n, material) => { const im = new THREE.InstancedMesh(box, material, Math.max(1, n)); im.count = 0; return noHit(im) }
  const put = (im, px, py, pz, sx, sy, sz, color, ry = 0, rx = 0) => {
    tmp.position.set(px, py, pz); tmp.rotation.set(rx, ry, 0, 'YXZ'); tmp.scale.set(sx, sy, sz); tmp.updateMatrix(); im.setMatrixAt(im.count, tmp.matrix); im.setColorAt(im.count, col.set(color)); im.count++
  }
  const finish = (im) => { im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true; return im }

  function rebuild (raw) {
    const m = M.sanitizeMap(raw); clear(); state.map = m; const style = M.STYLES[m.style]; const E = M.extentOf(m); const dim = M.dimOf(m.size)
    mesh.geometry.dispose(); mesh.geometry = new THREE.BoxGeometry(E * 2, 0.3, E * 2); mat.color.set(style.floor); const top = 0.15
    // grid: a line every two cells
    const pts = []; for (let i = 0; i <= dim; i += 2) { const v = (i - dim / 2) * M.TILE; pts.push(-E, top + 0.02, v, E, top + 0.02, v, v, top + 0.02, -E, v, top + 0.02, E) }
    const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)); const grid = noHit(new THREE.LineSegments(gg, lineMat(style.line, 0.8))); parts.add(grid)
    // the limit
    const lc = m.limit === 'void' ? '#ff4d5e' : m.limit === 'wrap' ? '#7ffcff' : '#ffd84a'; const rim = [[-E, -E], [E, -E], [E, E], [-E, E]]
    const lp = []; for (let i = 0; i < 4; i++) { const a = rim[i], b = rim[(i + 1) % 4]; lp.push(a[0], top + 0.1, a[1], b[0], top + 0.1, b[1]); if (m.limit === 'wall') { lp.push(a[0], top, a[1], a[0], top + 14, a[1], a[0], top + 14, a[1], b[0], top + 14, b[1]) } if (m.limit === 'wrap') lp.push(a[0] * 0.97, top + 0.2, a[1] * 0.97, b[0] * 0.97, top + 0.2, b[1] * 0.97) }
    const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(lp, 3)); parts.add(noHit(new THREE.LineSegments(lg, lineMat(lc, 1))))
    // areas: raised plates (taller on higher levels) with a bright inset on top, and props by kind
    const n = m.areas.length; const plates = instanced(n, basic({ color: 0xffffff })), tops = instanced(n, basic({ color: 0xffffff })), props = instanced(n * 5, basic({ color: 0xffffff }))
    for (const a of m.areas) {
      const [wx, , wz] = M.areaWorld(m, a); const h = 0.5 + a.level * M.LEVEL_H; const w = a.w * M.TILE, d = a.d * M.TILE; const c = M.AREA_KINDS[a.kind].color
      put(plates, wx, top + h / 2, wz, w, h, d, new THREE.Color(c).multiplyScalar(0.28)); put(tops, wx, top + h + 0.04, wz, w * 0.86, 0.08, d * 0.86, c)
      const y0 = top + h
      if (a.kind === 'tower') put(props, wx, y0 + 4 + a.level, wz, 1.4, 8 + 2 * a.level, 1.4, c)
      else if (a.kind === 'gate') { put(props, wx - w * 0.32, y0 + 2.5, wz, 0.8, 5, 0.8, c); put(props, wx + w * 0.32, y0 + 2.5, wz, 0.8, 5, 0.8, c); put(props, wx, y0 + 5.2, wz, w * 0.8, 0.8, 0.8, c) }
      else if (a.kind === 'terminal') { put(props, wx, y0 + 1.2, wz, w * 0.3, 2.4, 0.5, c); put(props, wx, y0 + 0.5, wz + 0.8, w * 0.3, 1, 1.2, c) }
      else if (a.kind === 'garden') { for (let i = 0; i < 3; i++) put(props, wx + (i - 1) * w * 0.25, y0 + 0.9 + i * 0.3, wz + ((i % 2) - 0.5) * d * 0.25, 1.1, 1.8 + i * 0.6, 1.1, c) }
      else if (a.kind === 'vault') put(props, wx, y0 + 1.2, wz, w * 0.6, 2.4, d * 0.6, c)
      else if (a.kind === 'hub') { for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) put(props, wx + sx * w * 0.4, y0 + 1.6, wz + sz * d * 0.4, 0.7, 3.2, 0.7, c) }
    }
    finish(plates); finish(tops); finish(props); parts.add(plates, tops, props); state.plates = plates; state.tops = tops; state.props = props
    // routes: a flat ribbon per leg (it tilts to climb a level), and the legs kept for the light packets
    const legs = []; const ribbons = instanced(m.routes.length * (M.MAP_LIMITS.via + 1), basic({ color: 0xffffff })); const rc = style.route
    for (const r of m.routes) {
      const poly = M.polylineOf(m, r); if (poly.length < 2) continue; const pw = poly.map(p => M.cellToWorld(m, p[0], p[1], p[2])); const chain = []
      for (let i = 1; i < pw.length; i++) {
        const a = pw[i - 1], b = pw[i]; const dx = b[0] - a[0], dz = b[2] - a[2], dy = b[1] - a[1]; const hor = Math.hypot(dx, dz); const len = Math.hypot(hor, dy); if (len < 1e-6) continue
        put(ribbons, (a[0] + b[0]) / 2, top + 0.5 + (a[1] + b[1]) / 2 + 0.05, (a[2] + b[2]) / 2, 1.2, 0.1, len, rc, Math.atan2(dx, dz), -Math.atan2(dy, hor)); chain.push(a, b)
      }
      if (pw.length >= 2) legs.push(pw.map(p => [p[0], top + 0.7 + p[1] + 0.5, p[2]]))
    }
    finish(ribbons); parts.add(ribbons); state.ribbons = ribbons
    // light packets that run along the paths (a few per route, capped)
    const packets = instanced(MAX_PACKETS, basic({ color: 0xffffff })); packets.count = 0; state.packets = packets; parts.add(packets); state.legs = legs; state.runners = []
    for (let i = 0; i < Math.min(MAX_PACKETS, legs.length * 2); i++) state.runners.push({ leg: i % Math.max(1, legs.length), t: (i * 0.37) % 1, speed: 0.12 + ((i * 7) % 5) * 0.03, dir: i % 2 ? 1 : -1 })
    return m
  }
  const lenOf = (pl) => { let l = 0; for (let i = 1; i < pl.length; i++) l += Math.hypot(pl[i][0] - pl[i - 1][0], pl[i][1] - pl[i - 1][1], pl[i][2] - pl[i - 1][2]); return l }
  const pointAt = (pl, t) => { const total = lenOf(pl); let want = t * total; for (let i = 1; i < pl.length; i++) { const l = Math.hypot(pl[i][0] - pl[i - 1][0], pl[i][1] - pl[i - 1][1], pl[i][2] - pl[i - 1][2]); if (want <= l || i === pl.length - 1) { const k = l > 0 ? Math.min(1, want / l) : 0; return [pl[i - 1][0] + (pl[i][0] - pl[i - 1][0]) * k, pl[i - 1][1] + (pl[i][1] - pl[i - 1][1]) * k, pl[i - 1][2] + (pl[i][2] - pl[i - 1][2]) * k] } want -= l } return pl[pl.length - 1] }
  function setRoute (points) {
    if (state.routeLine) { parts.remove(state.routeLine); state.routeLine.geometry.dispose(); state.routeLine = null }
    if (!points || points.length < 2 || !state.map) return
    const top = 0.15; const flat = []; for (const p of points) { const w = M.cellToWorld(state.map, p[0], p[1], p[2] ?? 0); flat.push(w[0], top + 1.6 + w[1], w[2]) }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(flat, 3)); state.routeLine = noHit(new THREE.Line(g, lineMat(0xffffff, 1))); parts.add(state.routeLine)
  }
  function setHere (xz) {
    if (!xz) { if (state.here) state.here.visible = false; return }
    if (!state.here) { const g = new THREE.ConeGeometry(1.2, 3, 4); state.here = noHit(new THREE.Mesh(g, basic({ color: 0xffffff }))); state.here.rotation.x = Math.PI; parts.add(state.here) }
    state.here.visible = true; state.here.position.set(xz[0], (xz[2] ?? 0) + 6, xz[1])
  }
  function update (seconds) {
    const p = state.packets; if (!p || !state.legs?.length) return; const dt = Math.min(0.1, Math.max(0, Number(seconds) || 0)); p.count = 0
    for (const r of state.runners) { r.t += r.speed * dt * r.dir; if (r.t > 1) r.t -= 1; if (r.t < 0) r.t += 1; const pl = state.legs[r.leg]; if (!pl) continue; const q = pointAt(pl, r.t); put(p, q[0], q[1], q[2], 0.9, 0.5, 0.9, M.STYLES[state.map.style].glow) }
    finish(p)
  }
  mesh.userData.keepMaterial = true
  mesh.userData.mapView = { rebuild, setRoute, setHere, update, get extent () { return state.map ? M.extentOf(state.map) : 0 } }
  mesh.userData.mapDispose = () => { clear(); mesh.geometry.dispose(); for (const g of owned) g.dispose(); for (const m of ownedMats) m.dispose(); for (const m of partMats) m.dispose() }
  rebuild(map)
  return mesh
}
export function releaseMapMesh (mesh) { try { mesh.userData?.mapDispose?.() } catch (_) { /* gone */ } if (mesh?.userData) { delete mesh.userData.mapView; delete mesh.userData.mapDispose } }
