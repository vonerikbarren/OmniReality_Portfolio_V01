/**
 * utils/OmniContainerMesh.js (V306) - the body of an OmniContainer in the Tron look: a dark glass pad with a faint grid and a glowing rim, dark voxel bodies, and bright lines on every edge
 * where the surface turns a corner (cyan for the top container, orange for what is inside it, magenta and green deeper). Doors glow amber, glass panes are pale and see-through.
 * The pad is the only thing you can click; voxels and lines are not (raycast no-op), so a big building never swallows picking. No shaders; one instanced mesh per role and level.
 * mesh.userData.containerView = { rebuild(container), cellSize, count }.
 */
import * as THREE from 'three'
import * as C from './OmniContainerModel.js'

const noHit = (o) => { o.raycast = () => {}; o.frustumCulled = false; return o }

export function buildContainerMesh (container) {
  const padMat = new THREE.MeshBasicMaterial({ color: 0x060a14, fog: false }); const mesh = new THREE.Mesh(new THREE.BoxGeometry(1, 0.3, 1), padMat); mesh.name = 'OmniContainer'
  const parts = new THREE.Group(); parts.name = 'OmniContainerParts'; mesh.add(parts)
  const box = new THREE.BoxGeometry(1, 1, 1); let partMats = []; let count = 0; let cellSize = 5
  const tmp = new THREE.Object3D()
  const clear = () => { for (const o of [...parts.children]) { parts.remove(o); o.traverse?.((n) => { if (n.geometry && n.geometry !== box) n.geometry.dispose(); n.dispose?.() }) } for (const m of partMats) m.dispose(); partMats = []; count = 0 }
  const basic = (o) => { const m = new THREE.MeshBasicMaterial({ fog: false, ...o }); partMats.push(m); return m }
  const lineMat = (c, op = 1) => { const m = new THREE.LineBasicMaterial({ color: c, transparent: op < 1, opacity: op, fog: false }); partMats.push(m); return m }

  function level (c, depth, cs, group) {
    const look = C.LOOKS.tron; const col = new THREE.Color(look.depthColors[Math.min(depth, look.depthColors.length - 1)])
    const by = [[], [], [], []]; for (const e of c.cells) by[e[3]].push(e)
    const mats = [basic({ color: new THREE.Color(look.body).lerp(col, 0.1) }), basic({ color: new THREE.Color(look.body).lerp(col, 0.18) }), basic({ color: new THREE.Color(look.glass), transparent: true, opacity: 0.16, depthWrite: false }), basic({ color: new THREE.Color(look.door), transparent: true, opacity: 0.55, depthWrite: false })]
    for (let r = 0; r < 4; r++) {
      if (!by[r].length) continue; const im = noHit(new THREE.InstancedMesh(box, mats[r], by[r].length)); const g = r === 2 ? 0.98 : 0.94
      by[r].forEach((e, i) => { tmp.position.set((e[0] + 0.5) * cs, (e[1] + 0.5) * cs, (e[2] + 0.5) * cs); tmp.rotation.set(0, 0, 0); tmp.scale.set(cs * g, cs * g, cs * g); tmp.updateMatrix(); im.setMatrixAt(i, tmp.matrix) })
      im.instanceMatrix.needsUpdate = true; group.add(im); count += by[r].length
    }
    const edges = C.featureEdges(c); const edgeColor = [col, col, new THREE.Color(look.glass), new THREE.Color(look.door)]
    for (let r = 0; r < 4; r++) {
      const arr = edges[C.ROLES[r]]; if (!arr.length) continue; const pos = new Float32Array(arr.length); for (let i = 0; i < arr.length; i++) pos[i] = arr[i] * cs
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); group.add(noHit(new THREE.LineSegments(g, lineMat(edgeColor[r], r === 2 ? 0.8 : 1))))
    }
    for (const ch of c.children) { const sub = new THREE.Group(); sub.position.set(ch.offset[0] * cs, ch.offset[1] * cs, ch.offset[2] * cs); group.add(sub); level(ch.container, depth + 1, cs / ch.k, sub) }
  }

  function rebuild (raw) {
    const c = C.sanitizeContainer(raw); clear(); const cs = C.cellSize(c.unit); cellSize = cs; const W = c.size[0] * cs, D = c.size[2] * cs; const top = 0
    mesh.geometry.dispose(); mesh.geometry = new THREE.BoxGeometry(W, 0.3, D); mesh.geometry.translate(0, -0.15, 0)
    const cyan = new THREE.Color(C.LOOKS.tron.depthColors[0])
    const gp = []; for (let i = 0; i <= c.size[0]; i++) gp.push(i * cs - W / 2, top + 0.02, -D / 2, i * cs - W / 2, top + 0.02, D / 2); for (let i = 0; i <= c.size[2]; i++) gp.push(-W / 2, top + 0.02, i * cs - D / 2, W / 2, top + 0.02, i * cs - D / 2)
    const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.Float32BufferAttribute(gp, 3)); parts.add(noHit(new THREE.LineSegments(gg, lineMat(cyan.clone().multiplyScalar(0.28), 0.8))))
    const rim = [-W / 2, top + 0.06, -D / 2, W / 2, top + 0.06, -D / 2, W / 2, top + 0.06, -D / 2, W / 2, top + 0.06, D / 2, W / 2, top + 0.06, D / 2, -W / 2, top + 0.06, D / 2, -W / 2, top + 0.06, D / 2, -W / 2, top + 0.06, -D / 2]
    const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.Float32BufferAttribute(rim, 3)); parts.add(noHit(new THREE.LineSegments(rg, lineMat(cyan, 1))))
    const body = new THREE.Group(); body.position.set(-W / 2, 0, -D / 2); parts.add(body); level(c, 0, cs, body)
    return c
  }
  mesh.userData.keepMaterial = true
  mesh.userData.containerView = { rebuild, get cellSize () { return cellSize }, get count () { return count } }
  mesh.userData.containerDispose = () => { clear(); mesh.geometry.dispose(); box.dispose(); padMat.dispose() }
  rebuild(container)
  return mesh
}
export function releaseContainerMesh (mesh) { try { mesh.userData?.containerDispose?.() } catch (_) { /* gone */ } if (mesh?.userData) { delete mesh.userData.containerView; delete mesh.userData.containerDispose } }
