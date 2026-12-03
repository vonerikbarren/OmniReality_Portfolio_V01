/**
 * utils/OmniMetaNodeMesh.js (V302) - the body of an OmniMetaNode: a flat clapper-board slab with a lens ring on its face. The ring shows the state (grey idle, green playing, amber paused).
 * No shaders. mesh.userData.metaView = { setState('idle'|'playing'|'paused') }.
 */
import * as THREE from 'three'
const COLORS = { idle: 0x8892a6, playing: 0x3fdc7a, paused: 0xffb340 }
export function buildMetaMesh () {
  const mat = new THREE.MeshBasicMaterial({ color: 0x2a3350, fog: false }); const mesh = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.1, 0.16), mat); mesh.name = 'OmniMetaNode'
  const ringMat = new THREE.MeshBasicMaterial({ color: COLORS.idle, fog: false }); const ring = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.07, 8, 28), ringMat); ring.position.z = 0.1; ring.raycast = () => {}; mesh.add(ring)
  const bar = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.22, 0.2), new THREE.MeshBasicMaterial({ color: 0xe8eefc, fog: false })); bar.position.set(0, 0.66, 0); bar.raycast = () => {}; mesh.add(bar)
  const view = { state: 'idle', setState (s) { if (!COLORS[s] || s === view.state) return; view.state = s; ringMat.color.setHex(COLORS[s]) } }
  mesh.userData.keepMaterial = true; mesh.userData.metaView = view; mesh.userData.metaDispose = () => { mesh.geometry.dispose(); bar.geometry.dispose(); ring.geometry.dispose(); mat.dispose(); ringMat.dispose(); bar.material.dispose() }
  return mesh
}
export function releaseMetaMesh (mesh) { try { mesh.userData?.metaDispose?.() } catch (_) { /* gone */ } if (mesh?.userData) { delete mesh.userData.metaView; delete mesh.userData.metaDispose } }
