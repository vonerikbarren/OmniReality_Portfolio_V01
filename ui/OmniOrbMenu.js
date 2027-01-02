/**
 * ui/OmniOrbMenu.js (V347) - the ring of buttons that opens round the desktop orb. Plain page buttons placed in a circle at a screen point.
 * open(x, y, items) where items are [{ id, label, note?, off? }]; pick(id) is called when one is pressed. Text is set with textContent only.
 */
const CSS = `
.orbmenu { position: fixed; left: 0; top: 0; width: 0; height: 0; z-index: 70; pointer-events: none; }
.orbmenu .orbmenu-item { position: absolute; transform: translate(-50%, -50%); min-width: 64px; padding: 7px 10px; border-radius: 16px; border: 1px solid rgba(255,255,255,.6); background: rgba(10,10,14,.88); color: #fff; font: 12px system-ui, sans-serif; cursor: pointer; pointer-events: auto; white-space: nowrap; }
.orbmenu .orbmenu-item[aria-disabled="true"] { opacity: .4; } .orbmenu .orbmenu-item[aria-pressed="true"] { background: #e8c04a; color: #1d2230; }
`
export default class OmniOrbMenu {
  constructor (doc = (typeof document !== 'undefined' ? document : null)) { this.doc = doc; this.root = null; this.items = []; this.pick = null; this.open_ = false; this.R = 96 }
  get isOpen () { return this.open_ }
  _ensure () {
    const d = this.doc; if (!d || this.root) return
    if (!d.getElementById('omni-orbmenu-style')) { const s = d.createElement('style'); s.id = 'omni-orbmenu-style'; s.textContent = CSS; d.head.appendChild(s) }
    this.root = d.createElement('div'); this.root.className = 'orbmenu'; this.root.setAttribute('role', 'menu'); this.root.hidden = true; (d.getElementById('omni-ui') || d.body).appendChild(this.root)
  }
  open (x, y, items) {
    this._ensure(); if (!this.root) return; this.root.textContent = ''; this.items = items || []; const n = this.items.length
    this.items.forEach((it, i) => {
      const a = -Math.PI / 2 + (i / n) * Math.PI * 2, b = this.doc.createElement('button'); b.type = 'button'; b.className = 'orbmenu-item'; b.dataset.id = it.id; b.textContent = it.label + (it.note ? ': ' + it.note : ''); b.setAttribute('role', 'menuitem')
      if (it.off) b.setAttribute('aria-disabled', 'true'); if (it.on) b.setAttribute('aria-pressed', 'true')
      b.style.left = Math.cos(a) * this.R + 'px'; b.style.top = Math.sin(a) * this.R + 'px'
      b.addEventListener('click', (e) => { e.stopPropagation(); if (this.pick) this.pick(it.id) }); this.root.appendChild(b)
    })
    this.move(x, y); this.root.hidden = false; this.open_ = true
  }
  move (x, y) { if (this.root) { this.root.style.left = Math.round(x) + 'px'; this.root.style.top = Math.round(y) + 'px' } }
  close () { if (this.root) { this.root.hidden = true; this.root.textContent = '' } this.open_ = false }
}
