/**
 * ui/OmniPhone.js (V340) - the OmniPhone: what you carry outside instead of the OmniPad. Shown only in OmniCity.
 * Closed it is one bar. Open it shows a row of apps: Moves (step), Places (Take Me There), Map, Sparks, Glasses.
 * Acts through SERVICES.city and SERVICES.glasses; reads omni:panel-landed, omni:walk-*, omni:glasses-changed, omni:context-changed.
 * Built with createElement and textContent only.
 */
import { SERVICES } from '../utils/OmniExtraKinds.js'
import * as C from '../utils/OmniCityModel.js'
import * as PN from '../utils/OmniPanelsModel.js'
import * as PM from '../utils/OmniPhoneModel.js'
import * as SKY from '../utils/OmniDataSkyModel.js'
import { makeMusicControls } from './OmniMusicControls.js'

const CSS = `
#omni-phone { position: fixed; right: 8px; bottom: 150px; z-index: 41; display: none; width: min(288px, calc(100vw - 16px)); font: 13px "Courier New", monospace; color: #e9ecf6; }
#omni-phone.is-on { display: block; }
#omni-phone .ph-card { background: rgba(18, 22, 40, 0.94); border: 2px solid #5a79d6; border-radius: 18px; box-shadow: 0 2px 16px rgba(10, 14, 30, 0.5); overflow: hidden; }
#omni-phone button { font: inherit; color: inherit; background: #262d52; border: 1px solid #4a5690; border-radius: 10px; min-height: 44px; padding: 6px 10px; cursor: pointer; text-align: left; }
#omni-phone button:hover, #omni-phone button:focus-visible { border-color: #bcc8ff; outline: none; }
#omni-phone .ph-bar { display: flex; align-items: center; gap: 8px; width: 100%; border: 0; border-radius: 0; background: transparent; min-height: 46px; }
#omni-phone .ph-title { flex: 1; letter-spacing: 0.12em; font-size: 12px; }
#omni-phone .ph-body { display: none; padding: 0 8px 8px; max-height: 70vh; overflow-y: auto; }
#omni-phone.is-open .ph-body { display: block; }
#omni-phone .ph-apps { display: grid; grid-template-columns: repeat(3, 1fr); gap: 4px; margin-bottom: 6px; }
#omni-phone .ph-apps button { min-height: 40px; padding: 2px; font-size: 11px; text-align: center; }
#omni-phone .ph-apps button[aria-selected="true"] { background: #5a79d6; color: #fff; }
#omni-phone .ph-pane { display: none; flex-direction: column; gap: 6px; }
#omni-phone .ph-pane.is-here { display: flex; }
#omni-phone .ph-steps { display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px; }
#omni-phone .ph-status { min-height: 1.3em; font-size: 12px; color: #c9d2f5; margin-top: 6px; }
#omni-phone canvas { width: 100%; aspect-ratio: 1; border-radius: 10px; background: #101426; touch-action: manipulation; }
#omni-phone .ph-opt[aria-pressed="true"] { background: #5a79d6; color: #fff; }
#omni-phone .ph-note { font-size: 12px; color: #aab4de; }
#omni-phone .ph-goup { background: #e8c04a; color: #1d2230; }
`
export default class OmniPhone {
  constructor (win = window) { this.win = win; this.doc = win.document; this.root = null; this.app = 'moves'; this._h = []; this._timer = null; this.open = false }
  mount (parent = this.doc.body) {
    if (this.root) return this.root
    const d = this.doc, el = (tag, cls, text) => { const n = d.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n }
    const style = el('style'); style.textContent = CSS; d.head.appendChild(style); this.style = style
    const root = el('div'); root.id = 'omni-phone'; root.setAttribute('role', 'region'); root.setAttribute('aria-label', 'OmniPhone')
    const card = el('div', 'ph-card')
    this.bar = el('button', 'ph-bar'); this.bar.type = 'button'; this.bar.setAttribute('aria-expanded', 'false'); this.bar.append(el('span', '', '\u25A0'), el('span', 'ph-title', 'OMNIPHONE'), el('span', 'ph-chev', '\u25B4'))
    const body = el('div', 'ph-body'); this.body = body
    this.apps = el('div', 'ph-apps'); this.apps.setAttribute('role', 'tablist'); this.panes = {}
    for (const a of PM.APPS) { const b = el('button', 'ph-app', a.label); b.type = 'button'; b.dataset.app = a.id; b.setAttribute('role', 'tab'); b.title = a.hint; b.addEventListener('click', () => this.showApp(a.id)); this.apps.appendChild(b); const p = el('div', 'ph-pane'); p.dataset.app = a.id; this.panes[a.id] = p }
    // Moves
    this.steps = el('div', 'ph-steps')
    for (const [dir, label] of [['north', 'North'], ['west', 'West'], ['east', 'East'], ['south', 'South']]) { const b = el('button', 'ph-step', label); b.type = 'button'; b.dataset.dir = dir; b.addEventListener('click', () => { const C0 = SERVICES.city, r = C0 ? C0.step(dir) : { ok: false, error: 'the city is not running' }; if (!r.ok) this.say(r.error) }); this.steps.appendChild(b) }
    this.upBtn = el('button', 'ph-goup', 'Go up'); this.upBtn.type = 'button'; this.upBtn.hidden = true; this.upBtn.addEventListener('click', () => { const C0 = SERVICES.city, r = C0 ? C0.goUp() : { ok: false, error: 'the city is not running' }; this.say(r.ok ? 'Going up to ' + (r.label || 'the sky') : r.error) })   // V344: the gateway panels lead up to the OmniDataSky
    this.downBtn = el('button', 'ph-godown', 'Back down to the square'); this.downBtn.type = 'button'; this.downBtn.hidden = true; this.downBtn.addEventListener('click', () => { const C0 = SERVICES.city, r = C0 ? C0.goDown() : { ok: false, error: 'the city is not running' }; this.say(r.ok ? 'Going down to the square' : r.error) })
    this.panes.moves.append(this.steps, this.upBtn, this.downBtn, el('div', 'ph-note', 'North is toward OmniServices. Glowing gateway panels lead up to the OmniDataSky.'))
    // Places
    this.places = el('div', 'ph-pane-list'); this.places.style.cssText = 'display:flex;flex-direction:column;gap:6px'
    for (const t of C.TARGETS) { const b = el('button', 'ph-place', t.label); b.type = 'button'; b.dataset.target = t.id; b.addEventListener('click', () => this._go(t.id)); this.places.appendChild(b) }
    this.stopBtn = el('button', 'ph-stop', 'Stop'); this.stopBtn.type = 'button'; this.stopBtn.addEventListener('click', () => { const C0 = SERVICES.city; this.say(C0 && C0.stop('stopped') ? 'Stopped' : 'You were not moving') }); this.places.appendChild(this.stopBtn); this.panes.places.appendChild(this.places)
    // Map
    this.map = el('canvas', 'ph-map'); this.map.width = this.map.height = 300; this.map.addEventListener('click', (e) => { const r = this.map.getBoundingClientRect(), s = this.map.width / r.width, id = PM.mapPick((e.clientX - r.left) * s, (e.clientY - r.top) * s, this.map.width); if (id) this._go(id); else this.say('Tap a named place on the map to go there') }); this.panes.map.append(this.map, el('div', 'ph-note', 'Gold = places. Dots = panels you have visited. Tap a place to go.'))
    // Sparks
    this.sparkLine = el('div', 'ph-note', ''); this.sparkReset = el('button', 'ph-forget', 'Forget my panels and sparks'); this.sparkReset.type = 'button'; this.sparkReset.addEventListener('click', () => { const C0 = SERVICES.city; if (C0) { C0.resetPanels(); this.say('Panels and sparks cleared'); this._paint() } }); this.panes.sparks.append(this.sparkLine, this.sparkReset)
    // Glasses
    this.glassBtn = el('button', 'ph-glass', ''); this.glassBtn.type = 'button'; this.glassBtn.addEventListener('click', () => { const G = SERVICES.glasses; if (G) { G.set(!G.on); this._paint() } }); this.panes.glasses.append(this.glassBtn, el('div', 'ph-note', 'OmniGlasses write the name of every special panel and place over the street, and tick the ones you have visited.'))
    // Options: time of day, the ground panel layer, and the pocket (not built yet)
    this.timeBtns = {}; this.panelBtns = {}; const optRow = (title, items, store, act) => { const h = el('div', 'ph-note', title), row = el('div', 'ph-steps'); row.style.gridTemplateColumns = 'repeat(' + Math.min(items.length, 3) + ', 1fr)'; for (const [id, label] of items) { const b = el('button', 'ph-opt', label); b.type = 'button'; b.dataset.opt = id; b.addEventListener('click', () => act(id)); store[id] = b; row.appendChild(b) } return [h, row] }
    this.timeNote = el('div', 'ph-note', '')
    this.panes.options.append(...optRow('Time of day', [['auto', 'Real clock'], ['day', 'Day'], ['dusk', 'Dusk'], ['dawn', 'Dawn'], ['night', 'Night']], this.timeBtns, (id) => { const C0 = SERVICES.city, r = C0 ? C0.setTimeMode(id) : { ok: false, error: 'the city is not running' }; this.say(r.ok ? 'Time: ' + id : r.error); this._paint() }), this.timeNote,
      ...optRow('Ground panels (the glowing tiles)', [['special', 'Only special'], ['all', 'Show all'], ['off', 'Hide']], this.panelBtns, (id) => { const C0 = SERVICES.city, r = C0 ? C0.setPanelMode(id) : { ok: false, error: 'the city is not running' }; this.say(r.ok ? 'Ground panels: ' + id : r.error); this._paint() }),
      el('div', 'ph-note', 'Pocket: items from event panels will be kept here once they are built.'))
    this.music = makeMusicControls(document, SERVICES, 'ph-music'); this.panes.options.append(this.music.root)   // V343
    this.status = el('div', 'ph-status', ''); this.status.setAttribute('role', 'status'); this.status.setAttribute('aria-live', 'polite')
    body.append(this.apps, ...PM.APPS.map(a => this.panes[a.id]), this.status)
    card.append(this.bar, body); root.appendChild(card); parent.appendChild(root); this.root = root
    this.bar.addEventListener('click', () => this.setOpen(!this.open))
    const on = (n, f) => { this.win.addEventListener(n, f); this._h.push([n, f]) }
    on('omni:music-changed', () => { if (this.music) this.music.paint() })
    on('omni:panel-landed', (e) => { const x = e.detail || {}; this.say((x.first ? 'New panel. ' : '') + (x.text || x.label || '')); this._paint() })   // V344: _paint also shows Go up on a gateway
    on('omni:walk-start', (e) => { this.say('Going to ' + ((e.detail || {}).label || '...')); if (this.open && this.app !== 'map') this.setOpen(false) })
    on('omni:walk-done', (e) => { const x = e.detail || {}; if (!x.ok) this.say('Stopped.') })
    on('omni:glasses-changed', () => this._paint())
    on('omni:context-changed', (e) => this._shown(e.detail && e.detail.id))
    this.showApp('moves'); this._shown(SERVICES.context && SERVICES.context.get && (SERVICES.context.get() || {}).id)
    return root
  }
  say (t) { if (this.status) this.status.textContent = String(t || '') }
  _go (id) { const C0 = SERVICES.city; if (!C0) { this.say('The city is not running'); return } const r = C0.go(id); if (r && r.ok === false) this.say(r.error) }
  _shown (id) { if (!this.root) return; const on = id === 'omnicity'; this.root.classList.toggle('is-on', on); if (!on) this.setOpen(false) }
  setOpen (on) { this.open = !!on; if (!this.root) return; this.root.classList.toggle('is-open', this.open); this.bar.setAttribute('aria-expanded', this.open ? 'true' : 'false'); if (this.open) { this._paint(); this._timer = this._timer || this.win.setInterval(() => this._paint(), 600) } else if (this._timer) { this.win.clearInterval(this._timer); this._timer = null } }
  showApp (id) { if (!PM.appById(id)) return false; this.app = id; for (const b of this.apps.children) b.setAttribute('aria-selected', b.dataset.app === id ? 'true' : 'false'); for (const k of Object.keys(this.panes)) this.panes[k].classList.toggle('is-here', k === id); this._paint(); return true }
  _paint () {
    if (!this.root) return
    const C0 = SERVICES.city, G = SERVICES.glasses
    if (this.app === 'sparks' && C0) { const g = C0.get(); this.sparkLine.textContent = PM.sparksLine(g.sparks, g.visited, g.total) }
    if (C0 && this.app === 'options') { const g = C0.get(); for (const [id, b] of Object.entries(this.timeBtns)) b.setAttribute('aria-pressed', g.time.mode === id ? 'true' : 'false'); for (const [id, b] of Object.entries(this.panelBtns)) b.setAttribute('aria-pressed', g.panelMode === id ? 'true' : 'false'); this.timeNote.textContent = 'It is ' + g.time.words + ' in OmniCity (' + g.time.phase + ').' }
    if (this.upBtn && C0) { const p = C0.panel, gate = !!(p && p.type === 'gate'), st = gate ? SKY.structureById(p.to) : null; this.upBtn.hidden = !gate; if (st) this.upBtn.textContent = 'Go up to ' + st.label; const cam = SERVICES.lineup && SERVICES.lineup.context ? SERVICES.lineup.context.camera : null; this.downBtn.hidden = !(cam && cam.position.y > 120) }
    if (this.glassBtn) this.glassBtn.textContent = 'OmniGlasses: ' + (G && G.on ? 'on (tap to turn off)' : 'off (tap to turn on)')
    if (this.app === 'map' && C0) this._drawMap()
  }
  _drawMap () {
    const c = this.map, g = c.getContext('2d'), S = c.width, K = C.CITY, cam = SERVICES.lineup && SERVICES.lineup.context ? SERVICES.lineup.context.camera : null, C0 = SERVICES.city
    g.fillStyle = '#101426'; g.fillRect(0, 0, S, S)
    g.strokeStyle = '#2d3558'; g.lineWidth = 1; for (const l of C.LINES) { const a = PM.mapXY(l, -K.half, S), b = PM.mapXY(l, K.half, S); g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); const c1 = PM.mapXY(-K.half, l, S), c2 = PM.mapXY(K.half, l, S); g.beginPath(); g.moveTo(c1[0], c1[1]); g.lineTo(c2[0], c2[1]); g.stroke() }
    g.strokeStyle = '#2f6fb5'; g.lineWidth = 6; g.beginPath(); for (let x = -K.half; x <= K.half; x += 25) { const p = PM.mapXY(x, C.riverZ(x), S); if (x === -K.half) g.moveTo(p[0], p[1]); else g.lineTo(p[0], p[1]) } g.stroke()
    g.beginPath(); for (let z = C.RIVER_B.from; z <= K.half; z += 25) { const p = PM.mapXY(C.riverX(z), z, S); if (z === C.RIVER_B.from) g.moveTo(p[0], p[1]); else g.lineTo(p[0], p[1]) } g.stroke()
    const rect = (r, col) => { const a = PM.mapXY(r.x - r.w / 2, r.z - r.d / 2, S), b = PM.mapXY(r.x + r.w / 2, r.z + r.d / 2, S); g.fillStyle = col; g.fillRect(a[0], a[1], b[0] - a[0], b[1] - a[1]) }
    rect({ x: 0, z: 0, w: K.plazaHalf * 2, d: K.plazaHalf * 2 }, '#6b6650'); rect(K.services, '#cfc7b0'); rect(K.east, '#cfc7b0'); rect(K.south, '#39404f')
    { const p = PM.mapXY(K.corp.x, K.corp.z, S); g.fillStyle = '#d8b45a'; g.beginPath(); g.arc(p[0], p[1], K.corp.r * S / (K.half * 2), 0, Math.PI * 2); g.fill() }
    if (C0) { g.fillStyle = '#7fe0a8'; for (const k of C0.visited) { const [x, z] = k.split(',').map(Number); if (!Number.isFinite(x)) continue; const p = PM.mapXY(x, z, S); g.fillRect(p[0] - 1, p[1] - 1, 2, 2) } }
    g.fillStyle = '#f6e3a4'; g.strokeStyle = '#7a5f1a'; g.lineWidth = 1; for (const t of C.TARGETS.filter(x => x.group !== 'sky')) { const sp = PM.mapSpot(t), p = PM.mapXY(sp[0], sp[1], S); g.beginPath(); g.arc(p[0], p[1], 5, 0, Math.PI * 2); g.fill(); g.stroke() }
    if (cam) { const p = PM.mapXY(cam.position.x, cam.position.z, S), e = cam.matrixWorld.elements, ang = Math.atan2(-e[10], -e[8]); g.save(); g.translate(p[0], p[1]); g.rotate(ang); g.fillStyle = '#ff5a6e'; g.beginPath(); g.moveTo(9, 0); g.lineTo(-6, 6); g.lineTo(-6, -6); g.closePath(); g.fill(); g.restore() }
  }
  destroy () { for (const [n, f] of this._h) this.win.removeEventListener(n, f); this._h = []; if (this._timer) this.win.clearInterval(this._timer); if (this.root) this.root.remove(); if (this.style) this.style.remove(); this.root = null }
}
