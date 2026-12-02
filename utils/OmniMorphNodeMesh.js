/**
 * utils/OmniMorphNodeMesh.js (V295) — the body of a MorphNode: ONE indexed mesh on the shared icosphere grid. The maths is in utils/OmniMorphModel.js.
 * mesh.userData.morphView = { apply(morph, progress?) } blends the two shapes and the colour. The grid is rebuilt only when the shapes or the detail change;
 * a change of progress only rewrites the position and normal arrays. No textures, no shaders (a standard material, so the depth buffer and selection tint just work).
 */
import * as THREE from 'three'
import * as M from './OmniMorphModel.js'

export function buildMorphMesh (morphRaw) {
  const m0 = M.sanitizeMorph(morphRaw)
  const geo = new THREE.BufferGeometry()
  const mat = new THREE.MeshStandardMaterial({ color: m0.colorFrom, roughness: 0.45, metalness: 0.1 })
  const mesh = new THREE.Mesh(geo, mat); mesh.name = 'OmniMorphNode'
  let key = '', arr = null, pos = null, nor = null, lastE = NaN, lastSize = NaN, lastColor = -1
  const view = {
    /** show `morph` at `progress` (default: its own). Returns the eased value shown. */
    apply (morphRaw2, progress) {
      const m = M.sanitizeMorph(morphRaw2); const k = m.from + '|' + m.to + '|' + m.detail
      if (k !== key) {
        key = k; arr = M.buildMorphArrays(m.from, m.to, m.detail); pos = new Float32Array(3 * arr.n); nor = new Float32Array(3 * arr.n)
        geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); geo.setIndex(new THREE.BufferAttribute(arr.index, 1)); lastE = NaN
      }
      const p = progress === undefined ? m.progress : Math.min(1, Math.max(0, Number(progress) || 0)); const e = M.easeValue(m.ease, p)
      if (e !== lastE || m.size !== lastSize) {
        M.blendInto(arr, e, m.size, pos, nor); geo.attributes.position.needsUpdate = true; geo.attributes.normal.needsUpdate = true
        geo.boundingSphere = geo.boundingSphere ?? new THREE.Sphere(); geo.boundingSphere.set(new THREE.Vector3(), m.size * 1.01); geo.boundingBox = null
        lastE = e; lastSize = m.size
      }
      const c = M.mixColor(m.colorFrom, m.colorTo, e); if (c !== lastColor) { mat.color.setHex(c); lastColor = c }
      return e
    }
  }
  mesh.userData.morphView = view; view.apply(m0)
  return mesh
}
export function releaseMorphMesh (mesh) {
  try { mesh.geometry?.dispose?.(); const m = mesh.material; if (m) (Array.isArray(m) ? m : [m]).forEach(x => x.dispose?.()) } catch (_) { /* already gone */ }
  if (mesh?.userData) delete mesh.userData.morphView
}
