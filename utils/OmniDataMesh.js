/**
 * utils/OmniDataMesh.js (V308) - the body of an OmniDataNode in the Tron look: a dark pad with a faint grid, and on it the data as glowing bars (one per row), points (x and y columns)
 * or a table sheet. One InstancedMesh for all bars or points (colour by value: cyan low, magenta high) and one LineSegments for the axes, so 64 bars cost three draw calls.
 * The pad is the only thing you can click. No shaders. mesh.userData.dataView = { rebuild(dataset), info }.
 */
import * as THREE from 'three'
import * as D from './OmniDataModel.js'

const noHit = (o) => { o.raycast = () => {}; o.frustumCulled = false; return o }
const W = 12; const DEPTH = 6; const H = 7
let SHARED = null
const shared = () => (SHARED ??= { box: new THREE.BoxGeometry(1, 1, 1), plane: new THREE.PlaneGeometry(1, 1) })

function drawTable (canvas, ds) {
  const g = canvas.getContext('2d'); if (!g) return
  const cols = ds.columns.slice(0, 6); const rows = ds.rows.slice(0, 9)
  g.fillStyle = '#050912'; g.fillRect(0, 0, canvas.width, canvas.height); g.strokeStyle = '#22e4ff'; g.lineWidth = 4; g.strokeRect(2, 2, canvas.width - 4, canvas.height - 4)
  const cw = (canvas.width - 24) / Math.max(1, cols.length); g.textBaseline = 'middle'
  g.font = 'bold 22px sans-serif'; g.fillStyle = '#22e4ff'; cols.forEach((c, i) => g.fillText(String(c.name).slice(0, 12), 14 + i * cw, 26))
  g.strokeStyle = '#1c4a5a'; g.lineWidth = 1; g.beginPath(); g.moveTo(10, 46); g.lineTo(canvas.width - 10, 46); g.stroke()
  g.font = '20px sans-serif'; rows.forEach((r, ri) => { g.fillStyle = ri % 2 ? '#9fe8f5' : '#dff8ff'; cols.forEach((c, i) => { const v = r[i]; g.fillText(v === null ? '' : String(v).slice(0, 12), 14 + i * cw, 70 + ri * 28) }) })
  g.fillStyle = '#ff9a3c'; g.font = '16px sans-serif'; g.fillText(ds.rows.length + ' rows' + (ds.rows.length > rows.length ? ' (first ' + rows.length + ')' : '') + (ds.columns.length > cols.length ? ', ' + ds.columns.length + ' columns' : ''), 14, canvas.height - 14)
}

export function buildDataMesh (dataset) {
  const S = shared()
  const padMat = new THREE.MeshBasicMaterial({ color: 0x060a14, fog: false })
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(W + 1.4, 0.3, DEPTH + 1.4), padMat); mesh.name = 'OmniData'; mesh.geometry.translate(0, -0.15, 0)
  const parts = new THREE.Group(); parts.name = 'OmniDataParts'; mesh.add(parts)
  let mats = []; let tex = null; let info = { mode: 'bars', drawn: 0, note: '' }
  const tmp = new THREE.Object3D(); const lo = new THREE.Color(0x22e4ff); const hi = new THREE.Color(0xff3cf0); const col = new THREE.Color()
  const basic = (o) => { const m = new THREE.MeshBasicMaterial({ fog: false, ...o }); mats.push(m); return m }
  const line = (arr, c, op = 1) => { const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(arr, 3)); const m = new THREE.LineBasicMaterial({ color: c, transparent: op < 1, opacity: op, fog: false }); mats.push(m); return noHit(new THREE.LineSegments(geo, m)) }
  const clear = () => { for (const o of [...parts.children]) { parts.remove(o); if (o.geometry && o.geometry !== S.box && o.geometry !== S.plane) o.geometry.dispose(); o.dispose?.() } for (const m of mats) m.dispose(); mats = []; tex?.dispose(); tex = null }

  function rebuild (raw) {
    const ds = D.sanitizeDataset(raw); clear(); const cd = D.chartData(ds); info = { mode: cd.mode, drawn: 0, note: cd.note }
    const x0 = -W / 2; const z0 = -DEPTH / 2
    // floor grid and rim
    const gp = []; for (let i = 0; i <= 12; i++) gp.push(x0 + i, 0.02, z0, x0 + i, 0.02, z0 + DEPTH); for (let i = 0; i <= 6; i++) gp.push(x0, 0.02, z0 + i, x0 + W, 0.02, z0 + i)
    parts.add(line(gp, lo.clone().multiplyScalar(0.28), 0.8))
    parts.add(line([x0, 0.06, z0, x0 + W, 0.06, z0, x0 + W, 0.06, z0, x0 + W, 0.06, z0 + DEPTH, x0 + W, 0.06, z0 + DEPTH, x0, 0.06, z0 + DEPTH, x0, 0.06, z0 + DEPTH, x0, 0.06, z0], lo, 1))
    if (cd.mode === 'table') {
      const cv = typeof globalThis.document !== 'undefined' ? globalThis.document.createElement('canvas') : null
      if (cv) { cv.width = 512; cv.height = 320; drawTable(cv, ds); tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace }
      const sheet = noHit(new THREE.Mesh(S.plane, basic(tex ? { map: tex } : { color: 0x0a1a28 }))); sheet.scale.set(W, W * 0.625, 1); sheet.position.set(0, W * 0.3125 + 0.3, 0); parts.add(sheet)
      parts.add(line([-W / 2, 0.3, 0, -W / 2, W * 0.625 + 0.3, 0, W / 2, 0.3, 0, W / 2, W * 0.625 + 0.3, 0, -W / 2, W * 0.625 + 0.3, 0, W / 2, W * 0.625 + 0.3, 0, -W / 2, 0.3, 0, W / 2, 0.3, 0], lo, 1)); info.drawn = Math.min(9, ds.rows.length); return ds
    }
    const n = cd.points.length; if (!n) return ds
    const sx = (x) => x0 + 0.6 + ((x - cd.xMin) / (cd.xMax - cd.xMin)) * (W - 1.2); const sy = (y) => ((y - cd.yMin) / (cd.yMax - cd.yMin)) * H
    const im = noHit(new THREE.InstancedMesh(S.box, basic({ color: 0xffffff }), n)); const edges = []
    if (cd.mode === 'bars') {
      const bw = Math.min(1.6, (W - 1.2) / n * 0.8); const base = sy(0)
      cd.points.forEach((p, i) => { const h = Math.max(0.08, Math.abs(sy(p.y) - base)); const cx = x0 + 0.6 + (n === 1 ? (W - 1.2) / 2 : (i / (n - 1)) * (W - 1.2)); const cy = Math.min(sy(p.y), base) + h / 2
        tmp.position.set(cx, cy, 0); tmp.scale.set(bw, h, bw); tmp.rotation.set(0, 0, 0); tmp.updateMatrix(); im.setMatrixAt(i, tmp.matrix); im.setColorAt(i, col.copy(lo).lerp(hi, (p.y - cd.yMin) / (cd.yMax - cd.yMin)).multiplyScalar(0.55))
        const a = cx - bw / 2; const b = cx + bw / 2; const t = cy + h / 2; const bt = cy - h / 2; edges.push(a, bt, bw / 2, a, t, bw / 2, b, bt, bw / 2, b, t, bw / 2, a, t, bw / 2, b, t, bw / 2, a, bt, bw / 2, b, bt, bw / 2) })
    } else {
      cd.points.forEach((p, i) => { tmp.position.set(sx(p.x), 0.3 + sy(p.y), 0); tmp.scale.set(0.34, 0.34, 0.34); tmp.rotation.set(0.6, 0.6, 0); tmp.updateMatrix(); im.setMatrixAt(i, tmp.matrix); im.setColorAt(i, col.copy(lo).lerp(hi, (p.y - cd.yMin) / (cd.yMax - cd.yMin))) })
      edges.push(x0 + 0.3, 0.1, 0, x0 + 0.3, H + 0.5, 0, x0 + 0.3, 0.1, 0, x0 + W - 0.3, 0.1, 0)
    }
    im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true; parts.add(im); if (edges.length) parts.add(line(edges, 0xdff8ff, 0.9)); info.drawn = n
    return ds
  }
  mesh.userData.keepMaterial = true
  mesh.userData.dataView = { rebuild, get info () { return { ...info } } }
  mesh.userData.dataDispose = () => { clear(); mesh.geometry.dispose(); padMat.dispose() }
  rebuild(dataset)
  return mesh
}
export function releaseDataMesh (mesh) { try { mesh.userData?.dataDispose?.() } catch (_) { /* gone */ } if (mesh?.userData) { delete mesh.userData.dataView; delete mesh.userData.dataDispose } }
