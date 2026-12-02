/**
 * utils/OmniTakeNodeMesh.js (V298) - the body of a TakeNode: a flat disc, like a record. Colour = state: idle grey, performing or recording red, playing green.
 * mesh.userData.takeView = { apply(state) }.
 */
import * as THREE from 'three'
export const TAKE_COLORS = { idle: 0x7a7f8a, perform: 0xff5a5a, record: 0xff2a2a, play: 0x5adf8a, empty: 0x59a8ff }
export function buildTakeMesh (state = 'idle') {
  const geo = new THREE.CylinderGeometry(1, 1, 0.25, 40); const mat = new THREE.MeshStandardMaterial({ color: TAKE_COLORS[state] ?? TAKE_COLORS.idle, roughness: 0.4, metalness: 0.2, emissive: 0x000000 })
  const mesh = new THREE.Mesh(geo, mat); mesh.name = 'OmniTakeNode'; let last = ''
  mesh.userData.takeView = { apply (st) { if (st !== last) { mat.color.setHex(TAKE_COLORS[st] ?? TAKE_COLORS.idle); mat.emissive.setHex(st === 'record' || st === 'perform' ? 0x551111 : st === 'play' ? 0x114422 : 0); last = st } } }
  return mesh
}
export function releaseTakeMesh (mesh) { try { mesh.geometry?.dispose?.(); mesh.material?.dispose?.() } catch (_) { /* gone */ } if (mesh?.userData) delete mesh.userData.takeView }
