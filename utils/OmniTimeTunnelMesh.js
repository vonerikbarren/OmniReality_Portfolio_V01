/**
 * utils/OmniTimeTunnelMesh.js (V301) - the body of a TimeTunnelNode: an open tube lying along the X axis (a wireframe you can see through and be inside), one sphere per speed point
 * (V312: a sphere per NODE - speed: slow = blue, fast = orange, normal = grey; marker = green, link = magenta, stop = red; the selected node is yellow) and a ring for the playhead. No shaders. mesh.userData.tunnelView = { setSize(length, radius), setMarkers(list), setPlayhead(x), markerCount() }.
 */
import * as THREE from 'three'
const mk = (c) => new THREE.MeshBasicMaterial({ color: c, fog: false })
export function buildTunnelMesh (length = 60, radius = 4) {
  let geo = new THREE.CylinderGeometry(radius, radius, length, 24, 1, true); geo.rotateZ(Math.PI / 2)
  const mat = new THREE.MeshBasicMaterial({ color: 0x4aa3ff, wireframe: true, transparent: true, opacity: 0.45, side: THREE.DoubleSide, fog: false })
  const mesh = new THREE.Mesh(geo, mat); mesh.name = 'OmniTimeTunnel'
  const mats = { slow: mk(0x3a7bff), fast: mk(0xff9a2e), normal: mk(0xb8c0cc), marker: mk(0x39ff88), link: mk(0xff3cf0), stop: mk(0xff4040), selected: mk(0xffee55) }
  const ringMat = mk(0xffffff); let ringGeo = new THREE.TorusGeometry(radius * 1.02, Math.max(0.05, radius * 0.04), 8, 32); const ring = new THREE.Mesh(ringGeo, ringMat); ring.rotation.y = Math.PI / 2; ring.name = 'OmniTunnelPlayhead'; mesh.add(ring)
  const sphereGeo = new THREE.SphereGeometry(1, 12, 8); const balls = []; let L = length, R = radius
  const view = {
    length, radius,
    setSize (len, rad) { if (len === L && rad === R) return; L = len; R = rad; view.length = len; view.radius = rad; geo.dispose(); geo = new THREE.CylinderGeometry(rad, rad, len, 24, 1, true); geo.rotateZ(Math.PI / 2); mesh.geometry = geo; ringGeo.dispose(); ringGeo = new THREE.TorusGeometry(rad * 1.02, Math.max(0.05, rad * 0.04), 8, 32); ring.geometry = ringGeo; for (const b of balls) b.scale.setScalar(Math.max(0.15, rad * 0.12)) },
    setMarkers (list, selectedId = '') {
      while (balls.length) { const b = balls.pop(); mesh.remove(b) }
      for (const k of Array.isArray(list) ? list : []) { const b = new THREE.Mesh(sphereGeo, k.id === selectedId ? mats.selected : (mats[k.kind] ?? mats.normal)); b.userData.tunnelNodeId = k.id; b.position.set(k.x, 0, 0); b.scale.setScalar(Math.max(0.15, R * 0.12) * (k.rate > 1 ? 1 + Math.min(1, (k.rate - 1) / 8) : 1)); b.name = 'OmniTunnelKey:' + k.id; b.userData.keyId = k.id; b.raycast = () => {}; mesh.add(b); balls.push(b) }
    },
    setPlayhead (x) { ring.position.x = Number.isFinite(x) ? x : 0 },
    markerCount () { return balls.length }
  }
  ring.raycast = () => {}
  mesh.userData.keepMaterial = true
  mesh.userData.tunnelView = view; mesh.userData.tunnelMats = [mat, ringMat, ...Object.values(mats)]; mesh.userData.tunnelDisposables = () => { sphereGeo.dispose(); ringGeo.dispose() }
  return mesh
}
export function releaseTunnelMesh (mesh) { try { mesh.geometry?.dispose?.(); for (const m of mesh.userData?.tunnelMats ?? []) m.dispose?.(); mesh.userData?.tunnelDisposables?.() } catch (_) { /* gone */ } if (mesh?.userData) { delete mesh.userData.tunnelView; delete mesh.userData.tunnelMats; delete mesh.userData.tunnelDisposables } }
