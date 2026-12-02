/**
 * utils/OmniLoopNodeMesh.js (V296) - the body of a LoopNode: a torus (a ring that goes round). Colour = state: preview blue, live amber, error red.
 * mesh.userData.loopView = { apply(loop) } returns the state shown.
 */
import * as THREE from 'three'
import { loopState } from './OmniLoopModel.js'
export const STATE_COLORS = { preview: 0x59a8ff, live: 0xffb15a, error: 0xff5a5a }
export function buildLoopMesh (loopRaw) {
  const geo = new THREE.TorusGeometry(1, 0.32, 16, 40); const mat = new THREE.MeshStandardMaterial({ color: STATE_COLORS.preview, roughness: 0.4, metalness: 0.15 })
  const mesh = new THREE.Mesh(geo, mat); mesh.name = 'OmniLoopNode'; let last = ''
  mesh.userData.loopView = { apply (l) { const s = loopState(l); if (s !== last) { mat.color.setHex(STATE_COLORS[s]); last = s } return s } }
  mesh.userData.loopView.apply(loopRaw); return mesh
}
export function releaseLoopMesh (mesh) { try { mesh.geometry?.dispose?.(); mesh.material?.dispose?.() } catch (_) { /* gone */ } if (mesh?.userData) delete mesh.userData.loopView }
