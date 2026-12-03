/**
 * utils/OmniEpistemicsFieldMesh.js (V304) - the body of an Epistemics field: a small selectable core, a big see-through sphere showing how far the field reaches, and a wire shell.
 * The big sphere and the wire cannot be clicked (raycast is a no-op), so the node stays easy to pick and to drag. No shaders. mesh.userData.fieldView = { setLook(kind, radius, strength) }.
 */
import * as THREE from 'three'
import { FIELD_INFO } from './OmniEpistemicsRunModel.js'
export function buildFieldMesh (kind = 'herd', radius = 8, strength = 0.6) {
  const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false }); const mesh = new THREE.Mesh(new THREE.SphereGeometry(0.35, 14, 10), mat); mesh.name = 'OmniEpistemicsField'
  const gMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.08, depthWrite: false, fog: false, side: THREE.DoubleSide }); const glass = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), gMat); glass.raycast = () => {}; mesh.add(glass)
  const wMat = new THREE.MeshBasicMaterial({ color: 0xffffff, wireframe: true, transparent: true, opacity: 0.18, depthWrite: false, fog: false }); const wire = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 10), wMat); wire.raycast = () => {}; mesh.add(wire)
  const view = { kind: '', setLook (k, r, s) { const info = FIELD_INFO[k] ?? FIELD_INFO.herd; view.kind = k; mat.color.set(info.color); gMat.color.set(info.color); wMat.color.set(info.color); gMat.opacity = 0.04 + 0.14 * Math.max(0, Math.min(1, s)); wMat.opacity = 0.08 + 0.2 * Math.max(0, Math.min(1, s)); const rr = Math.max(0.5, Number(r) || 8); glass.scale.setScalar(rr); wire.scale.setScalar(rr) } }
  view.setLook(kind, radius, strength)
  mesh.userData.keepMaterial = true; mesh.userData.fieldView = view; mesh.userData.fieldDispose = () => { mesh.geometry.dispose(); glass.geometry.dispose(); wire.geometry.dispose(); mat.dispose(); gMat.dispose(); wMat.dispose() }
  return mesh
}
export function releaseFieldMesh (mesh) { try { mesh.userData?.fieldDispose?.() } catch (_) { /* gone */ } if (mesh?.userData) { delete mesh.userData.fieldView; delete mesh.userData.fieldDispose } }
