/**
 * ui/OmniAccessBadges.js (V346) - an Access tab on every Hand: press it and a small card lists your badges of access (utils/OmniAccessModel.js).
 * It adds a small button to each .omni-hand element (the four corner Hands) and keeps itself in step when the Hands appear later. Read only.
 * Text goes in with textContent only. Standard module contract: constructor(context, options) / init / update / destroy / onResize.
 */
import * as M from '../utils/OmniAccessModel.js'
import { SERVICES } from '../utils/OmniExtraKinds.js'

const CSS = `
.omni-hand .hand-access-tab { position: absolute; font: 8px var(--mono, monospace); letter-spacing: .1em; text-transform: uppercase; padding: 2px 6px; border-radius: 8px; border: 1px solid rgba(255,255,255,.35); background: rgba(10,10,14,.7); color: rgba(255,255,255,.85); cursor: pointer; pointer-events: auto; white-space: nowrap; }
.omni-hand--tl .hand-access-tab, .omni-hand--tr .hand-access-tab { top: 100%; margin-top: 18px; } .omni-hand--bl .hand-access-tab, .omni-hand--br .hand-access-tab { bottom: 100%; margin-bottom: 18px; }
.omni-hand--tl .hand-access-tab, .omni-hand--bl .hand-access-tab { left: 4px; } .omni-hand--tr .hand-access-tab, .omni-hand--br .hand-access-tab { right: 4px; }
.omni-hand .hand-access-tab[aria-expanded="true"] { background: rgba(255,255,255,.22); }
.omni-hand .hand-access-card { position: absolute; z-index: 60; width: 220px; padding: 8px; border-radius: 10px; background: rgba(10,10,14,.92); border: 1px solid rgba(255,255,255,.4); color: #fff; font: 11px system-ui, sans-serif; pointer-events: auto; }
.omni-hand--tl .hand-access-card, .omni-hand--tr .hand-access-card { top: 100%; margin-top: 40px; } .omni-hand--bl .hand-access-card, .omni-hand--br .hand-access-card { bottom: 100%; margin-bottom: 40px; }
.omni-hand--tl .hand-access-card, .omni-hand--bl .hand-access-card { left: 4px; } .omni-hand--tr .hand-access-card, .omni-hand--br .hand-access-card { right: 4px; }
.hand-access-card .hac-h { font-weight: 700; margin-bottom: 4px; } .hand-access-card .hac-b { display: block; padding: 3px 0; border-top: 1px solid rgba(255,255,255,.12); }
.hand-access-card .hac-b[data-held="true"] .hac-l::before { content: '\\2713 '; color: #8fe3a2; } .hand-access-card .hac-b[data-held="false"] .hac-l { opacity: .6; } .hand-access-card .hac-n { display: block; font-size: 10px; opacity: .7; }
`
export default class OmniAccessBadges {
  constructor (context, options = {}) { this.ctx = context; this.o = options; this.S = options.services || SERVICES; this.doc = options.doc || (typeof document !== 'undefined' ? document : null); this._mo = null; this._h = [] }
  init () {
    const d = this.doc; if (!d) return
    if (!d.getElementById('omni-access-style')) { const s = d.createElement('style'); s.id = 'omni-access-style'; s.textContent = CSS; d.head.appendChild(s) }
    this._scan()
    const root = d.getElementById('omni-ui') || d.body; if (typeof MutationObserver !== 'undefined') { this._mo = new MutationObserver(() => this._scan()); this._mo.observe(root, { childList: true }) }
    const on = (n, f) => { window.addEventListener(n, f); this._h.push([n, f]) }
    on('omni:tooth-changed', () => this._paintAll()); on('omni:workspaces-changed', () => this._paintAll()); on('omni:labaccess-changed', () => this._paintAll())
  }
  onResize () {}
  update () {}
  destroy () { if (this._mo) this._mo.disconnect(); for (const [n, f] of this._h) window.removeEventListener(n, f); this._h = [] }
  /** What you hold now. */
  read () {
    const S = this.S, w = S.workspaces ? S.workspaces.get() : null
    return M.badges({ level: S.tooth ? S.tooth.level : 0, lab: !!(S.labAccess && S.labAccess.has()), workspace: w ? w.current : null, primary: w ? w.current === w.primary : false })
  }
  _scan () { for (const h of this.doc.querySelectorAll('.omni-hand')) if (!h.querySelector('.hand-access-tab')) this._attach(h) }
  _attach (hand) {
    const d = this.doc, tab = d.createElement('button'); tab.type = 'button'; tab.className = 'hand-access-tab'; tab.textContent = 'Access'; tab.setAttribute('aria-expanded', 'false'); tab.setAttribute('aria-label', 'Access badges'); tab.dataset.hand = (hand.id || '').replace('omni-hand-', '')
    tab.addEventListener('click', (e) => { e.stopPropagation(); const card = hand.querySelector('.hand-access-card'); if (card) { card.remove(); tab.setAttribute('aria-expanded', 'false') } else { this._open(hand, tab) } })
    hand.appendChild(tab)
  }
  _open (hand, tab) {
    for (const c of this.doc.querySelectorAll('.hand-access-card')) { const t = c.parentNode && c.parentNode.querySelector('.hand-access-tab'); c.remove(); if (t) t.setAttribute('aria-expanded', 'false') }
    const card = this.doc.createElement('div'); card.className = 'hand-access-card'; hand.appendChild(card); tab.setAttribute('aria-expanded', 'true'); this._paint(card)
  }
  _paint (card) {
    const list = this.read(); card.textContent = ''
    const h = this.doc.createElement('div'); h.className = 'hac-h'; h.textContent = 'Access: ' + M.summary(list); card.appendChild(h)
    for (const b of list) { const r = this.doc.createElement('span'); r.className = 'hac-b'; r.dataset.held = b.held ? 'true' : 'false'; r.dataset.badge = b.id; const l = this.doc.createElement('span'); l.className = 'hac-l'; l.textContent = b.label; const n = this.doc.createElement('span'); n.className = 'hac-n'; n.textContent = b.note; r.append(l, n); card.appendChild(r) }
  }
  _paintAll () { for (const c of this.doc.querySelectorAll('.hand-access-card')) this._paint(c) }
}
