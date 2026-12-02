/**
 * utils/OmniSkyNodeMesh.js (V300) - the body of a SkyboxNode: a sphere seen from inside AND outside (double sided, like a snow globe), painted from a small canvas
 * (gradient, sun, moon, stars), plus its own point light that is always in the scene (intensity 0 = off, so no shader recompiles) and a raycast that lets clicks
 * through while the viewer is inside. No shaders. mesh.userData.skyView = { setSize(r), draw(look, stars, t), setLight(color, intensity), setInside(b), size }.
 */
import * as THREE from 'three'
const W = 256, H = 128
const css = (n) => '#' + (n >>> 0).toString(16).padStart(6, '0').slice(-6)
export function buildSkyMesh (size = 25) {
  const canvas = typeof document !== 'undefined' ? document.createElement('canvas') : null; if (canvas) { canvas.width = W; canvas.height = H }
  const tex = canvas ? new THREE.CanvasTexture(canvas) : null; if (tex) tex.colorSpace = THREE.SRGBColorSpace
  const mat = new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide, fog: false, color: tex ? 0xffffff : 0x4466aa })
  let geo = new THREE.SphereGeometry(size, 48, 24); const mesh = new THREE.Mesh(geo, mat); mesh.name = 'OmniSkyNode'
  const light = new THREE.PointLight(0xffffff, 0, size * 2, 1); mesh.add(light); let inside = false
  const ctx = canvas?.getContext('2d') ?? null
  const view = {
    size,
    setSize (r) { if (r === view.size) return; view.size = r; geo.dispose(); geo = new THREE.SphereGeometry(r, 48, 24); mesh.geometry = geo; light.distance = r * 2 },
    draw (look, stars, t = 0) {
      if (!ctx) return
      const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, css(look.zenith)); g.addColorStop(0.5, css(look.horizon)); g.addColorStop(0.52, css(look.ground)); g.addColorStop(1, css(look.ground)); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H)
      if (look.starAlpha > 0.01) { ctx.fillStyle = '#ffffff'; for (const s of stars) { ctx.globalAlpha = look.starAlpha * (0.55 + 0.45 * Math.sin(t * 1.5 + s.tw)); ctx.fillRect(s.u * W, s.v * H, s.size, s.size) } ctx.globalAlpha = 1 }
      const disc = (az, el, r, c0, c1) => { if (el < -6) return; const x = (az / 360) * W, y = (0.5 - el / 180) * H; for (const dx of [-W, 0, W]) { const rg = ctx.createRadialGradient(x + dx, y, 0, x + dx, y, r); rg.addColorStop(0, c0); rg.addColorStop(0.35, c0); rg.addColorStop(1, c1); ctx.fillStyle = rg; ctx.fillRect(x + dx - r, y - r, r * 2, r * 2) } }
      disc(look.sunAz, look.sunElev, 13, 'rgba(255,244,214,1)', 'rgba(255,200,120,0)'); disc(look.moonAz, look.moonElev, 9, 'rgba(225,232,255,1)', 'rgba(160,180,255,0)')
      tex.needsUpdate = true
    },
    setLight (color, intensity) { light.color.setHex(color); light.intensity = intensity },
    setInside (b) { inside = !!b }
  }
  mesh.raycast = function (raycaster, hits) { if (inside) return; THREE.Mesh.prototype.raycast.call(this, raycaster, hits) }
  mesh.userData.keepMaterial = true   // the Inspector must not swap this basic, double sided material for a lit one
  mesh.userData.skyView = view; mesh.userData.skyTexture = tex; mesh.userData.skyLight = light
  return mesh
}
export function releaseSkyMesh (mesh) { try { mesh.geometry?.dispose?.(); mesh.material?.map?.dispose?.(); mesh.material?.dispose?.(); mesh.userData?.skyLight?.dispose?.() } catch (_) { /* gone */ } if (mesh?.userData) { delete mesh.userData.skyView; delete mesh.userData.skyTexture; delete mesh.userData.skyLight } }
