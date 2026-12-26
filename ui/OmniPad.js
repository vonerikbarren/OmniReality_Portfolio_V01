/**
 * ui/OmniPad.js (V326) - the OmniPad shell. Shown only in the lobby.
 *
 * A small panel on the right edge (the middle of the right side is free of hands and ribbon). Collapsed it is ONE button: "Take me there: <what is
 * locked>". Open it to pick a destination (Reception, Gates, Elevators, Feed) and see what is happening. The ID, Profiler, Contacts and Feed tabs
 * arrive in later builds; this is the first tab, "Go".
 *
 * Reads: omni:lobby-target, omni:walk-start, omni:walk-done, omni:walk-refused, omni:context-changed. Acts through SERVICES.lobby and SERVICES.walk.
 * Built with createElement and textContent only (nothing typed by anyone is ever turned into markup).
 */
import { SERVICES } from '../utils/OmniExtraKinds.js'
import { PAD_DESTINATIONS, targetById } from '../utils/OmniLobbyModel.js'
import { lookOf, TYPES, whyNot } from '../utils/OmniToothModel.js'

const GLYPH = { dot: '\u00B7', ring: '\u25CB', diamond: '\u25C7', solid: '\u25CF', cross: '\u2715' }
const FACES = { identity: 'Identity', information: 'Information', space: 'Space', time: 'Time', power: 'Power', expression: 'Expression' }

const CSS = `
#omni-pad { position: fixed; right: 8px; top: 38%; z-index: 40; display: none; flex-direction: column; align-items: stretch; gap: 6px; width: 212px; font: 13px "Courier New", monospace; color: #1d2230; }
#omni-pad.is-on { display: flex; }
#omni-pad { --tooth: #9aa1b0; --beat: 0s; }
#omni-pad .pad-card { background: rgba(247, 248, 250, 0.92); border: 2px solid var(--tooth); transition: border-color 0.3s; border-radius: 12px; padding: 8px; box-shadow: 0 2px 12px rgba(30, 35, 50, 0.18); backdrop-filter: blur(6px); }
#omni-pad .pad-head { display: flex; align-items: center; justify-content: space-between; letter-spacing: 0.12em; font-size: 11px; color: #5b6272; margin-bottom: 6px; }
#omni-pad button { font: inherit; color: inherit; background: #fff; border: 1px solid #aab0bd; border-radius: 10px; min-height: 44px; padding: 6px 10px; cursor: pointer; text-align: left; }
#omni-pad button:hover, #omni-pad button:focus-visible { border-color: #1d2230; outline: none; }
#omni-pad .pad-go { width: 100%; font-weight: 700; background: #1d2230; color: #f7f8fa; border-color: #1d2230; }
#omni-pad .pad-go small { display: block; font-weight: 400; opacity: 0.8; font-size: 11px; }
#omni-pad .pad-toggle { min-height: 28px; padding: 0 8px; border-radius: 8px; text-align: center; }
#omni-pad .pad-list { display: none; flex-direction: column; gap: 6px; margin-top: 8px; }
#omni-pad.is-open .pad-list { display: flex; }
#omni-pad .pad-status { min-height: 1.3em; font-size: 12px; color: #3a4153; }
#omni-pad .pad-sig { display: flex; align-items: center; gap: 8px; padding: 4px 2px 8px; font-size: 12px; }
#omni-pad .pad-light { width: 22px; height: 22px; display: inline-flex; align-items: center; justify-content: center; font-size: 18px; line-height: 1; color: var(--tooth); border-radius: 50%; box-shadow: 0 0 0 2px var(--tooth); }
#omni-pad.is-beating .pad-light { animation: pad-beat var(--beat) ease-in-out infinite; }
@keyframes pad-beat { 0%, 100% { box-shadow: 0 0 0 2px var(--tooth); } 50% { box-shadow: 0 0 0 6px var(--tooth); } }
@media (prefers-reduced-motion: reduce) { #omni-pad.is-beating .pad-light { animation: none; } #omni-pad .pad-card { transition: none; } }
#omni-pad .pad-tabs { display: flex; gap: 4px; margin-bottom: 6px; }
#omni-pad .pad-tabs button { min-height: 32px; flex: 1; text-align: center; padding: 2px 6px; }
#omni-pad .pad-tabs button[aria-selected="true"] { background: #1d2230; color: #f7f8fa; }
#omni-pad .pad-connect { width: 100%; margin-top: 6px; }
#omni-pad .pad-pane { display: none; }
#omni-pad .pad-pane.is-here { display: block; }
#omni-pad .pad-faces { list-style: none; margin: 6px 0; padding: 0; display: grid; grid-template-columns: 1fr 1fr; gap: 4px; }
#omni-pad .pad-faces li { border: 1px solid #aab0bd; border-radius: 8px; padding: 4px 6px; font-size: 11px; opacity: 0.55; }
#omni-pad .pad-faces li.is-lit { opacity: 1; border-color: #b8860b; background: #fff7dc; font-weight: 700; }
#omni-pad .pad-note { font-size: 11px; color: #5b6272; margin-top: 6px; }
#omni-pad .pad-stop { display: none; }
#omni-pad.is-walking .pad-stop { display: block; }
`

export default class OmniPad {
  constructor (win = window) { this.win = win; this.doc = win.document; this.root = null; this.locked = null; this.walking = false; this._h = [] }

  mount (parent = this.doc.body) {
    if (this.root) return this.root
    const d = this.doc, el = (tag, cls, text) => { const n = d.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n }
    const style = el('style'); style.textContent = CSS; d.head.appendChild(style); this.style = style
    const root = el('div'); root.id = 'omni-pad'; root.setAttribute('role', 'region'); root.setAttribute('aria-label', 'OmniPad')
    const card = el('div', 'pad-card')
    const head = el('div', 'pad-head'); head.appendChild(el('span', '', 'OMNIPAD \u00B7 GO'))
    this.toggle = el('button', 'pad-toggle', '\u25BE'); this.toggle.type = 'button'; this.toggle.setAttribute('aria-label', 'Show or hide the destinations'); this.toggle.setAttribute('aria-expanded', 'false')
    head.appendChild(this.toggle)
    this.go = el('button', 'pad-go'); this.go.type = 'button'
    this.goLabel = el('span', '', 'Take me there'); this.goSub = el('small', '', 'Reception')
    this.go.append(this.goLabel, this.goSub)
    this.list = el('div', 'pad-list')
    for (const [id, label] of PAD_DESTINATIONS) {
      const b = el('button', '', label); b.type = 'button'; b.dataset.target = id
      b.addEventListener('click', () => this._goTo(id)); this.list.appendChild(b)
    }
    this.stop = el('button', 'pad-stop', 'Stop'); this.stop.type = 'button'
    this.status = el('div', 'pad-status', ''); this.status.setAttribute('aria-live', 'polite')
    this.list.append(this.stop)
    this.sig = el('div', 'pad-sig'); this.light = el('span', 'pad-light', GLYPH.dot); this.light.setAttribute('aria-hidden', 'true'); this.sigWord = el('span', '', 'No signal')
    this.sig.append(this.light, this.sigWord); this.sig.setAttribute('role', 'status'); this.sig.setAttribute('aria-live', 'polite')
    this.connect = el('button', 'pad-connect', 'Connect'); this.connect.type = 'button'; this.connect.hidden = true
    const tabs = el('div', 'pad-tabs'); tabs.setAttribute('role', 'tablist')
    this.tabBtns = {}; this.panes = {}
    for (const [id, label] of [['go', 'Go'], ['id', 'ID']]) { const b = el('button', '', label); b.type = 'button'; b.setAttribute('role', 'tab'); b.dataset.tab = id; b.addEventListener('click', () => this.showTab(id)); tabs.appendChild(b); this.tabBtns[id] = b }
    const goPane = el('div', 'pad-pane'); goPane.append(this.go, this.list, this.status); this.panes.go = goPane
    const idPane = el('div', 'pad-pane'); this.badgeLine = el('div', 'pad-status pad-badge', 'Badge: none'); this.faces = el('ul', 'pad-faces')
    this.faceEls = {}; for (const t of TYPES) { const li = el('li', '', FACES[t]); this.faces.appendChild(li); this.faceEls[t] = li }
    this.idNote = el('div', 'pad-note', 'Ask the receptionist for a Guest badge. Each face lights as you gain that power.')
    idPane.append(this.badgeLine, this.faces, this.idNote); this.panes.id = idPane
    card.append(head, this.sig, tabs, goPane, idPane, this.connect)
    root.appendChild(card); parent.appendChild(root); this.root = root

    this.toggle.addEventListener('click', () => { const on = !root.classList.contains('is-open'); root.classList.toggle('is-open', on); this.toggle.setAttribute('aria-expanded', String(on)); this.toggle.textContent = on ? '\u25B4' : '\u25BE' })
    this.go.addEventListener('click', () => this._goTo(this.locked || 'receptionist'))
    this.connect.addEventListener('click', () => { const T = SERVICES.tooth; if (!T) return; const h = T.get().head; if (!h.id) return; const r = T.connect(h.id); this.status.textContent = r.ok ? 'Connected: ' + h.label : r.error; this.showTab('go') })
    this.showTab('go')
    this.stop.addEventListener('click', () => { const w = SERVICES.walk; if (w) w.stop('you pressed Stop') })

    const on = (name, fn) => { this.win.addEventListener(name, fn); this._h.push([name, fn]) }
    on('omni:lobby-target', (e) => { const d2 = e.detail || {}; this.locked = d2.id; this.goSub.textContent = d2.label || 'Reception' })
    on('omni:walk-start', (e) => { this.walking = true; root.classList.add('is-walking'); this.status.textContent = 'Walking to ' + ((e.detail && e.detail.label) || '') + '...' })
    on('omni:walk-done', (e) => {
      this.walking = false; root.classList.remove('is-walking')
      const dd = e.detail || {}, t = targetById(dd.id)
      this.status.textContent = dd.ok ? 'Arrived: ' + (t ? t.label : '') : 'Stopped (' + (dd.reason || '') + ')'
    })
    on('omni:walk-refused', (e) => { this.status.textContent = (e.detail && e.detail.error) || 'You cannot go there yet' })
    on('omni:tooth-changed', (e) => this._tooth(e.detail || {}))
    on('omni:tooth-refused', (e) => { this.status.textContent = (e.detail && e.detail.error) || 'Refused' })
    on('omni:context-changed', (e) => this.setShown(!!(e.detail && e.detail.id === 'lobby')))
    const c = SERVICES.context && SERVICES.context.get && SERVICES.context.get(); this.setShown(!!(c && c.id === 'lobby'))
    if (SERVICES.tooth) this._tooth(SERVICES.tooth.get())   // the first scan may have been announced before this panel existed
    return root
  }

  showTab (id) {
    for (const k of Object.keys(this.panes)) { this.panes[k].classList.toggle('is-here', k === id); this.tabBtns[k].setAttribute('aria-selected', String(k === id)) }
  }

  /** Paint the receiver: edge colour, light shape, pulse, the words, the Connect button, the badge faces. */
  _tooth (d) {
    const head = d.head || { state: 'far' }, look = lookOf(head.state), r = this.root; if (!r) return
    r.style.setProperty('--tooth', look.color); r.style.setProperty('--beat', (look.pulse || 1) + 's')
    r.classList.toggle('is-beating', look.pulse > 0)
    r.dataset.tooth = head.state
    this.light.textContent = GLYPH[look.shape] || GLYPH.dot
    this.sigWord.textContent = head.state === 'far' ? look.word : look.word + ': ' + head.label
    const can = head.state === 'green' || head.state === 'amber'
    this.connect.hidden = !can; if (can) this.connect.textContent = 'Connect: ' + head.label
    const lv = d.level || 0
    this.badgeLine.textContent = 'Badge: ' + ['none', 'Guest', 'Member'][lv]
    for (const t of TYPES) this.faceEls[t].classList.toggle('is-lit', (t === 'identity' && lv >= 1) || (lv >= 2 && (t === 'space' || t === 'information')))
    this.idNote.textContent = lv === 0 ? 'Ask the receptionist for a Guest badge. Each face lights as you gain that power.' : lv === 1 ? 'Guest badge: the gates open. A Member badge opens the elevators (upgrade at Reception).' : 'Member badge: the elevators to Omnimus open.'
  }

  _goTo (id) { const L = SERVICES.lobby; if (L && L.go) L.go(id) }
  setShown (on) { if (this.root) this.root.classList.toggle('is-on', !!on) }

  destroy () {
    for (const [n, f] of this._h) this.win.removeEventListener(n, f)
    this._h = []; if (this.root) this.root.remove(); if (this.style) this.style.remove(); this.root = null
  }
}
