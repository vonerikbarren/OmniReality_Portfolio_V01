/**
 * ui/OmniDriftPanel.js (V314) - the Lens panel: pick a lens (Off, Truth, SWOT, Perspective) for the OmniSense plane, mark the picked room (S W O T, true / false / undefined), choose whose
 * timeline to read (actor), who is looking (observer) and the hour, add actors and events, and acquire rooms onto the trail. Movable like the other panels. Built from createElement
 * (plain text, no innerHTML). All state lives in SERVICES.drift (utils/OmniDriftModel.js holds the rules); the OmniSense plane recolours itself on omni:drift-changed.
 */
import { SERVICES } from '../utils/OmniExtraKinds.js'
import * as D from '../utils/OmniDriftModel.js'
import { makePanelMovable } from './OmniPanelDrag.js'

let live = null
const el = (tag, css, text) => { const e = document.createElement(tag); if (css) e.style.cssText = css; if (text !== undefined) e.textContent = text; return e }
const btn = (label, title, fn, on = false) => { const b = el('button', 'font-size:11px;padding:3px 8px;margin:0 3px 3px 0;cursor:pointer;' + (on ? 'background:#3b5bd9;color:#fff;border:1px solid #8fa8ff' : ''), label); b.type = 'button'; b.title = title; b.addEventListener('click', (e) => { e.stopPropagation(); fn() }); return b }
const row = (...kids) => { const r = el('div', 'display:flex;flex-wrap:wrap;align-items:center;gap:4px;margin:4px 0'); r.append(...kids); return r }
const sel = (options, value, fn) => { const s = el('select', 'font-size:11px;max-width:120px'); for (const [v, t] of options) { const o = el('option', '', t); o.value = v; s.append(o) } s.value = value; s.addEventListener('change', () => fn(s.value)); return s }
export function closeDriftPanel () { if (live) { live.close(); live = null } }
export const driftPanelOpen = () => !!live

export function openDriftPanel (svc) {
  closeDriftPanel(); if (typeof document === 'undefined') return null
  const root = el('div', 'position:fixed;left:12px;top:84px;width:min(380px,96vw);max-height:76vh;z-index:9000;background:rgba(12,16,26,.95);color:#e8eefc;border:1px solid #3b4b72;border-radius:8px;padding:8px;font:11px system-ui,sans-serif;display:flex;flex-direction:column')
  root.id = 'omni-drift-panel'
  const head = el('div', 'display:flex;align-items:center;gap:6px;margin-bottom:6px'); head.dataset.testid = 'odp-handle'
  head.append(el('div', 'flex:1;font-weight:600', 'Lens'), btn('Close', 'Close the lens panel', () => closeDriftPanel()))
  const body = el('div', 'overflow:auto;flex:1;min-height:40px'); body.dataset.testid = 'odp-body'
  const msgBox = el('div', 'color:#ffb36b;min-height:14px;margin-top:4px'); msgBox.dataset.testid = 'odp-msg'
  root.append(head, body, msgBox)
  const run = (r) => { msgBox.textContent = r && r.ok === false ? r.error : ''; return r }
  const picked = () => SERVICES.omnisense?.get?.().picked ?? ''
  let hourInput = null, hourLabel = null

  function draw () {
    const s = svc.get(); body.textContent = ''
    const lensRow = row(...D.LENSES.map(l => btn(D.LENS_NAMES[l], l === 'off' ? 'No lens: the plane looks as it did' : 'Show the ' + D.LENS_NAMES[l] + ' lens on the OmniSense plane', () => run(svc.setLens(l)), s.lens === l)))
    lensRow.dataset.testid = 'odp-lenses'
    const dim = btn('Dim the rest: ' + (s.dim ? 'on' : 'off'), 'On: rooms the lens says nothing about are darkened (sense feel). Off: they stay as they are (glow only).', () => run(svc.setDim(!s.dim)))
    body.append(lensRow, row(dim), el('div', 'color:#9fb0d8', D.describe(s)))
    const key = picked()
    const rbox = el('div', 'border:1px solid #2a3556;border-radius:6px;padding:6px;margin:6px 0'); rbox.dataset.testid = 'odp-room'
    if (!key) rbox.append(el('div', 'color:#9fb0d8', 'Open OmniSense and tap a room to mark it.'))
    else {
      const rm = s.rooms[key] ?? D.sanitizeRoom({}); rbox.append(el('div', 'font-weight:600', 'Room ' + key + (rm.requires.length ? '  (needs ' + rm.requires.join(' and ') + ')' : '')))
      rbox.append(row(el('span', '', 'SWOT'), ...['S', 'W', 'O', 'T'].map(k => btn(k, D.SWOT[k], () => run(svc.setRoom(key, { swot: rm.swot === k ? '' : k })), rm.swot === k))))
      rbox.append(row(el('span', '', 'Truth'), ...D.TRUTH.map(k => btn(k, 'Mark this room ' + k, () => run(svc.setRoom(key, { truth: rm.truth === k ? '' : k })), rm.truth === k))))
      const acq = s.trail.some(t => t.room === key)
      rbox.append(row(btn(acq ? 'Acquired' : 'Acquire', D.gateOpen(s, key) ? 'Add this room to the trail' : 'Locked until: ' + D.missing(s, key).join(', '), () => run(svc.acquire(key))), btn('Undo', 'Take the last room off the trail', () => run(svc.undo()))))
    }
    body.append(rbox)
    const pbox = el('div', 'border:1px solid #2a3556;border-radius:6px;padding:6px;margin:6px 0'); pbox.dataset.testid = 'odp-persp'
    pbox.append(el('div', 'font-weight:600', 'Perspective'))
    const actors = [['', '(none)'], ...s.actors.map(a => [a.id, a.name])]
    pbox.append(row(el('span', '', 'Reading'), sel(actors, s.view.actor, v => run(svc.setView({ actor: v }))), el('span', '', 'seen by'), sel(actors, s.view.observer, v => run(svc.setView({ observer: v })))))
    hourInput = el('input'); hourInput.type = 'range'; hourInput.min = '0'; hourInput.max = String(D.LIMITS.hourMax); hourInput.step = '0.5'; hourInput.value = String(s.view.hour); hourInput.style.cssText = 'flex:1;min-width:120px'; hourInput.dataset.testid = 'odp-hour'
    hourLabel = el('span', 'min-width:48px', 'hour ' + s.view.hour)
    hourInput.addEventListener('input', () => { hourLabel.textContent = 'hour ' + hourInput.value; svc.setView({ hour: Number(hourInput.value) }) })
    pbox.append(row(hourInput, hourLabel))
    const nm = el('input', 'font-size:11px;width:90px'); nm.type = 'text'; nm.placeholder = 'new actor'; nm.maxLength = 24
    pbox.append(row(nm, btn('+ Actor', 'Add someone whose timeline you can read', () => { run(svc.addActor(nm.value)); nm.value = '' })))
    const tx = el('input', 'font-size:11px;width:150px'); tx.type = 'text'; tx.placeholder = 'what happens'; tx.maxLength = 120
    pbox.append(row(tx, btn('+ Event', 'Add an event for the reading actor, in the picked room, at the chosen hour', () => { if (!s.view.actor) return run({ ok: false, error: 'choose who you are reading first' }); if (!key) return run({ ok: false, error: 'tap a room in OmniSense first' }); run(svc.addEvent({ actor: s.view.actor, room: key, hour: s.view.hour, text: tx.value })); tx.value = '' })))
    for (const e of D.track(s, s.view.actor)) pbox.append(row(el('span', 'flex:1', 'h' + e.hour + '  ' + e.room + '  ' + e.text), btn('\u2715', 'Remove this event', () => run(svc.removeEvent(e.id)))))
    body.append(pbox)
    if (s.trail.length) { const t = el('pre', 'white-space:pre-wrap;margin:6px 0;color:#bcd'); t.textContent = svc.trail(); t.dataset.testid = 'odp-trail'; body.append(t, row(btn('Clear trail', 'Forget the acquired rooms', () => run(svc.clearTrail())))) }
  }
  const evs = ['omni:drift-changed', 'omni:omnisense-changed']
  const on = (e) => { if (e.type === 'omni:drift-changed' && e.detail?.reason === 'view' && document.activeElement === hourInput) return; draw() }
  for (const n of evs) window.addEventListener(n, on)
  document.body.appendChild(root); const mover = makePanelMovable(root, head, 'drift'); draw()
  live = { root, close () { for (const n of evs) window.removeEventListener(n, on); mover.destroy(); root.remove() } }; return root
}
