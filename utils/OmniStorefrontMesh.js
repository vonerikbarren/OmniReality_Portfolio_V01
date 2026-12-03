/**
 * utils/OmniStorefrontMesh.js (V307) - the body of an OmniStorefront in the Battle Network + Tron look: dark slabs with bright edge lines in the store's colour, pale glass, an amber door
 * (red when the store is closed) and a glowing sign. Three levels of detail so a mall of fronts is cheap: full (the whole building), simple (one block, lines and the sign), dot (a beacon).
 * All the edges of a front are ONE LineSegments, so a full front is about a dozen draw calls. The pad is the only thing you can click. No shaders.
 * mesh.userData.storefrontView = { rebuild(front, store), setLod(name), lod, cost(name), counts }.
 */
import * as THREE from 'three'
import * as F from './OmniStorefrontModel.js'

const noHit = (o) => { o.raycast = () => {}; o.frustumCulled = false; return o }
let SHARED = null
const shared = () => (SHARED ??= { box: new THREE.BoxGeometry(1, 1, 1), edge: new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1)), plane: new THREE.PlaneGeometry(1, 1) })

function drawSign (canvas, lines, color, closed) {
  const g = canvas.getContext('2d'); if (!g) return
  g.clearRect(0, 0, canvas.width, canvas.height); g.fillStyle = '#050912'; g.fillRect(0, 0, canvas.width, canvas.height)
  g.strokeStyle = closed ? '#ff3355' : color; g.lineWidth = 6; g.strokeRect(3, 3, canvas.width - 6, canvas.height - 6)
  g.fillStyle = closed ? '#ff6677' : color; g.textAlign = 'center'; g.textBaseline = 'middle'
  let size = 34; g.font = `bold ${size}px sans-serif`; while (size > 14 && g.measureText(lines[0]).width > canvas.width - 28) { size -= 2; g.font = `bold ${size}px sans-serif` }
  g.fillText(lines[0], canvas.width / 2, lines[1] ? 36 : 48)
  if (lines[1]) { g.font = '20px sans-serif'; g.globalAlpha = 0.85; g.fillText(lines[1], canvas.width / 2, 78); g.globalAlpha = 1 }
}

export function buildStorefrontMesh (front, store = null) {
  const S = shared()
  const padMat = new THREE.MeshBasicMaterial({ color: 0x060a14, fog: false })
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(1, 0.3, 1), padMat); mesh.name = 'OmniStorefront'
  const parts = new THREE.Group(); parts.name = 'OmniStorefrontParts'; mesh.add(parts)
  const groups = { full: new THREE.Group(), simple: new THREE.Group(), dot: new THREE.Group() }
  for (const k of Object.keys(groups)) { groups[k].name = 'lod_' + k; parts.add(groups[k]) }
  let mats = []; let tex = null; let lod = 'full'; let counts = { full: 0, simple: 0, dot: 0 }
  const tmp = new THREE.Object3D(); const ev = new THREE.Vector3()
  const basic = (o) => { const m = new THREE.MeshBasicMaterial({ fog: false, ...o }); mats.push(m); return m }
  const clear = () => { for (const g of Object.values(groups)) { for (const o of [...g.children]) { g.remove(o); if (o.geometry && o.geometry !== S.box && o.geometry !== S.plane && o.geometry !== S.edge) o.geometry.dispose() } } for (const m of mats) m.dispose(); mats = []; tex?.dispose(); tex = null; counts = { full: 0, simple: 0, dot: 0 } }

  function rebuild (raw, st = null) {
    const f = F.sanitizeFront(raw); clear()
    const col = new THREE.Color(F.accentFor(f, st?.typeId)); const size = F.STYLE_INFO[f.style].size; const [w, h, d] = size
    const fp = F.footprint({ ...f, facing: 0, scale: 1 })
    mesh.geometry.dispose(); mesh.geometry = new THREE.BoxGeometry(fp[0] + 1.2, 0.3, fp[2] + 1.2); mesh.geometry.translate(0, -0.15, 0)
    parts.scale.setScalar(f.scale); parts.rotation.y = -f.facing * Math.PI / 2; mesh.geometry.scale(f.scale, 1, f.scale); if (f.facing % 2) mesh.geometry.rotateY(Math.PI / 2)
    const body = basic({ color: new THREE.Color(0x08101e).lerp(col, 0.1) }); const dark = basic({ color: new THREE.Color(0x050912).lerp(col, 0.06) })
    const glass = basic({ color: col.clone().lerp(new THREE.Color(0xffffff), 0.5), transparent: true, opacity: 0.16, depthWrite: false })
    const doorCol = f.closed ? 0xff3355 : 0xffb02e; const door = basic({ color: doorCol, transparent: true, opacity: f.closed ? 0.35 : 0.55, depthWrite: false })
    const glow = basic({ color: col, transparent: true, opacity: 0.55, depthWrite: false })
    const lineM = new THREE.LineBasicMaterial({ color: col, fog: false }); mats.push(lineM)
    const segs = { full: [], simple: [] }
    const slab = (g, key, cx, cy, cz, sx, sy, sz, mat, edge = true, rx = 0) => {
      tmp.position.set(cx, cy, cz); tmp.rotation.set(rx, 0, 0); tmp.scale.set(sx, sy, sz); tmp.updateMatrix()
      const m = noHit(new THREE.Mesh(S.box, mat)); m.position.copy(tmp.position); m.rotation.copy(tmp.rotation); m.scale.copy(tmp.scale); g.add(m); counts[key]++
      if (edge) { const p = S.edge.getAttribute('position'); for (let i = 0; i < p.count; i++) { ev.fromBufferAttribute(p, i).applyMatrix4(tmp.matrix); segs[key].push(ev.x, ev.y, ev.z) } }
    }
    const G = groups.full
    if (f.style === 'kiosk') {
      slab(G, 'full', 0, 0.5, 0.8, 3.4, 1, 1.2, body); slab(G, 'full', 0, 3, 0, 4, 0.2, 3, dark)
      slab(G, 'full', -1.7, 1.5, -1.2, 0.2, 3, 0.2, body); slab(G, 'full', 1.7, 1.5, -1.2, 0.2, 3, 0.2, body); slab(G, 'full', 0, 1.9, -1.35, 3.6, 2, 0.15, glass)
      slab(G, 'full', 0, 1.15, 0.8, 3.0, 0.08, 1.0, glow, false)
    } else if (f.style === 'shop') {
      slab(G, 'full', 0, 2, -2.85, 8, 4, 0.3, body); slab(G, 'full', -3.85, 2, 0, 0.3, 4, 6, body); slab(G, 'full', 3.85, 2, 0, 0.3, 4, 6, body); slab(G, 'full', 0, 4.15, 0, 8.4, 0.3, 6.4, dark)
      slab(G, 'full', -2.6, 1.7, 2.95, 3, 3, 0.1, glass); slab(G, 'full', 2.6, 1.7, 2.95, 3, 3, 0.1, glass)
      slab(G, 'full', 0, 3.1, 2.95, 2, 0.3, 0.2, door); slab(G, 'full', 0, 1.4, 2.95, 1.8, 2.8, 0.05, door, false); slab(G, 'full', 0, 3.7, 3.6, 8.4, 0.15, 1.6, glow, true, 0.35)
    } else if (f.style === 'arcade') {
      slab(G, 'full', -3.5, 2.5, 0, 1, 5, 1, body); slab(G, 'full', 3.5, 2.5, 0, 1, 5, 1, body); slab(G, 'full', 0, 4.5, 0, 8, 1, 1.2, dark)
      slab(G, 'full', 0, 1.8, 0, 6, 3.6, 0.1, door, false); slab(G, 'full', 0, 0.05, 0, 8, 0.1, 4, glow, false)
    } else {
      slab(G, 'full', 0, 1.5, 0, 3.6, 3, 3.6, body); slab(G, 'full', 0, 4.5, 0, 3, 3, 3, body); slab(G, 'full', 0, 7.2, 0, 2.4, 2.4, 2.4, body); slab(G, 'full', 0, 8.7, 0, 0.3, 0.6, 0.3, glow)
      slab(G, 'full', 0, 3.02, 0, 4, 0.12, 4, glow, true); slab(G, 'full', 0, 6.02, 0, 3.4, 0.12, 3.4, glow, true); slab(G, 'full', 0, 1, 1.85, 1.2, 2, 0.1, door, false)
    }
    const lineFor = (key, g) => { const arr = segs[key]; if (!arr.length) return; const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(arr, 3)); g.add(noHit(new THREE.LineSegments(geo, lineM))); counts[key]++ }
    lineFor('full', groups.full)
    // simple: one dark block with its outline
    slab(groups.simple, 'simple', 0, h * 0.5, 0, w * 0.95, h, d * 0.95, body); lineFor('simple', groups.simple)
    // dot: a beacon you can see from far away
    const bh = Math.max(3, Math.min(h, 9)); const b = noHit(new THREE.Mesh(S.box, glow)); b.scale.set(1.2, bh, 1.2); b.position.y = bh / 2; groups.dot.add(b); counts.dot++
    // the sign (full and simple)
    if (f.sign) {
      const lines = F.signText(f, st)
      let signMat
      const cv = typeof globalThis.document !== 'undefined' ? globalThis.document.createElement('canvas') : null
      if (cv) { cv.width = 256; cv.height = 96; drawSign(cv, lines, '#' + col.getHexString(), f.closed); tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; signMat = basic({ map: tex, transparent: false }) } else signMat = basic({ color: col })
      const sw = Math.min(w, 7); const mk = (g, key) => { const s = noHit(new THREE.Mesh(S.plane, signMat)); s.scale.set(sw, sw * 0.375, 1); s.position.set(0, h + sw * 0.25 + 0.2, d * 0.2); g.add(s); counts[key]++ }
      mk(groups.full, 'full'); mk(groups.simple, 'simple')
    }
    applyLod()
    return f
  }
  function applyLod () { for (const k of Object.keys(groups)) groups[k].visible = k === lod; parts.visible = lod !== 'hidden' }
  function setLod (name) { if (!F.LODS.includes(name)) return false; lod = name; applyLod(); return true }

  mesh.userData.keepMaterial = true
  mesh.userData.storefrontView = { rebuild, setLod, get lod () { return lod }, cost: (n) => (n === 'hidden' ? 0 : counts[n] ?? 0), get counts () { return { ...counts } } }
  mesh.userData.storefrontDispose = () => { clear(); mesh.geometry.dispose(); padMat.dispose() }
  rebuild(front, store)
  return mesh
}
export function releaseStorefrontMesh (mesh) { try { mesh.userData?.storefrontDispose?.() } catch (_) { /* gone */ } if (mesh?.userData) { delete mesh.userData.storefrontView; delete mesh.userData.storefrontDispose } }
