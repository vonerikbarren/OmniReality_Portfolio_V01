/**
 * modules/OmniPods.js (V334) - draws the floating pods of the tower: a seat disc and curved monitors (slices of a cylinder) round it, one
 * InstancedMesh per monitor so the whole tower is a handful of draw calls. Your own pod gets a gold ring. Plain scenery: nothing here is
 * clickable. buildPods(THREE, group) returns { dispose, count, mine }.
 */
import * as M from '../utils/OmniPodsModel.js'
import { ATRIUM } from '../utils/OmniAtriumModel.js'

export function buildPods (THREE, group, n = 4) {
  const geos = [], mats = [], all = []
  for (let f = 1; f <= ATRIUM.floors; f++) all.push(...M.placePods(f))
  const arcs = M.monitorArcs(n), screen = new THREE.MeshBasicMaterial({ color: 0x34456b, side: THREE.DoubleSide, toneMapped: false, transparent: true, opacity: 0.85 }); mats.push(screen)
  const dummy = new THREE.Object3D(), made = []
  arcs.forEach((a) => {
    const g = new THREE.CylinderGeometry(M.POD.monitorR, M.POD.monitorR, M.POD.monitorH, 12, 1, true, a.center - a.length / 2, a.length); geos.push(g)
    const im = new THREE.InstancedMesh(g, screen, all.length); im.frustumCulled = false; im.raycast = () => {}; im.name = 'pod-monitors'
    all.forEach((p, i) => { dummy.position.set(p.x, p.y + 0.2, p.z); dummy.rotation.set(0, p.yaw, 0); dummy.updateMatrix(); im.setMatrixAt(i, dummy.matrix) })
    im.instanceMatrix.needsUpdate = true; group.add(im); made.push(im)
  })
  const dg = new THREE.CylinderGeometry(1.5, 1.5, 0.15, 20); geos.push(dg); const dm = new THREE.MeshBasicMaterial({ color: 0x2a2d36, toneMapped: false }); mats.push(dm)
  const disc = new THREE.InstancedMesh(dg, dm, all.length); disc.frustumCulled = false; disc.raycast = () => {}; disc.name = 'pod-seats'
  all.forEach((p, i) => { dummy.position.set(p.x, p.y - 1.3, p.z); dummy.rotation.set(0, 0, 0); dummy.updateMatrix(); disc.setMatrixAt(i, dummy.matrix) }); disc.instanceMatrix.needsUpdate = true; group.add(disc); made.push(disc)
  const mine = all.find(p => p.mine), rg = new THREE.TorusGeometry(2.1, 0.09, 8, 40), rm = new THREE.MeshBasicMaterial({ color: 0xd8b45a, toneMapped: false }); geos.push(rg); mats.push(rm)
  if (mine) { const r = new THREE.Mesh(rg, rm); r.rotation.x = Math.PI / 2; r.position.set(mine.x, mine.y - 1.2, mine.z); r.raycast = () => {}; r.name = 'pod-mine'; group.add(r); made.push(r) }
  return { count: all.length, mine, dispose () { made.forEach(m => group.remove(m)); geos.forEach(g => g.dispose()); mats.forEach(m => m.dispose()) } }
}
