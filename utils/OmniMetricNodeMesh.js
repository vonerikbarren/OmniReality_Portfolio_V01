/**
 * utils/OmniMetricNodeMesh.js (V297) - the body of a MetricNode: a box that is a cube (grows evenly) or a bar (grows up from its base). Standard material, no shaders.
 * mesh.userData.metricView = { set(body, shape) , tick(delta) , shown() }: set gives the target (scale + colour), tick eases the shown scale toward it.
 */
import * as THREE from 'three'
export function buildMetricMesh (bodyRaw, shape = 'cube') {
  const cubeGeo = new THREE.BoxGeometry(1, 1, 1); const barGeo = new THREE.BoxGeometry(1, 1, 1); barGeo.translate(0, 0.5, 0)
  const mat = new THREE.MeshStandardMaterial({ color: 0x7a7f8a, roughness: 0.5, metalness: 0.1 })
  const mesh = new THREE.Mesh(cubeGeo, mat); mesh.name = 'OmniMetricNode'
  const target = new THREE.Vector3(1, 1, 1); let first = true; const col = new THREE.Color()
  const view = {
    set (body, sh) { mesh.geometry = sh === 'bar' ? barGeo : cubeGeo; target.set(body.scale[0], body.scale[1], body.scale[2]); mat.color.setHex(body.color); if (first) { mesh.scale.copy(target); first = false } },
    tick (delta) { const k = 1 - Math.pow(0.001, Math.min(0.25, Math.max(0, Number(delta) || 0))); mesh.scale.lerp(target, k) },
    shown () { return mesh.scale.toArray() },
    target () { return target.toArray() }
  }
  mesh.userData.metricView = view; mesh.userData.metricGeos = [cubeGeo, barGeo]; col.setHex(0); view.set(bodyRaw, shape)
  return mesh
}
export function releaseMetricMesh (mesh) { try { (mesh.userData?.metricGeos ?? [mesh.geometry]).forEach(g => g?.dispose?.()); mesh.material?.dispose?.() } catch (_) { /* gone */ } if (mesh?.userData) { delete mesh.userData.metricView; delete mesh.userData.metricGeos } }
