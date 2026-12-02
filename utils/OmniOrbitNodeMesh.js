/**
 * utils/OmniOrbitNodeMesh.js (V299) - the body of an OrbitNode: a flat ring (like an orbit seen from above). Colour: idle violet, riding amber.
 * mesh.userData.orbitView = { apply(state) }.
 */
import * as THREE from 'three'
export const ORBIT_COLORS = { idle: 0xb48cff, ride: 0xffb15a }
export function buildOrbitNodeMesh (state = 'idle') {
  const geo = new THREE.TorusGeometry(1, 0.07, 10, 56); geo.rotateX(Math.PI / 2)
  const mat = new THREE.MeshStandardMaterial({ color: ORBIT_COLORS[state] ?? ORBIT_COLORS.idle, roughness: 0.4, metalness: 0.2, emissive: 0x000000 })
  const mesh = new THREE.Mesh(geo, mat); mesh.name = 'OmniOrbitNode'; let last = ''
  mesh.userData.orbitView = { apply (st) { if (st !== last) { mat.color.setHex(ORBIT_COLORS[st] ?? ORBIT_COLORS.idle); mat.emissive.setHex(st === 'ride' ? 0x4a2c08 : 0); last = st } } }
  return mesh
}
export function releaseOrbitNodeMesh (mesh) { try { mesh.geometry?.dispose?.(); mesh.material?.dispose?.() } catch (_) { /* gone */ } if (mesh?.userData) delete mesh.userData.orbitView }
