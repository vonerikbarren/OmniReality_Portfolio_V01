/**
 * systems/OmniQuickActions.js (V345) - what the floating quick menu's new buttons do. SERVICES.quick. Rules: utils/OmniQuickModel.js.
 *   omni:hands-toggle  show or hide the four corner Hands (saved). A small class on the page does it, so the Hands keep their own state.
 *   omni:sticky-quick  a sticky note in front of you (stuck to the selected node if one is selected).
 *   omni:retire        save where you are as a scene (lastSession), then go back to your desk in the work office.
 * Commands: Omni Hands show|hide|toggle, Omni Retire.
 */
import * as THREE from 'three'
import * as M from '../utils/OmniQuickModel.js'

export default class OmniQuickActions {
  constructor (context, options = {}) { this.ctx = context; this.o = options; this.S = options.services || {}; this.win = options.win || (typeof window !== 'undefined' ? window : null); this.hidden = false; this._h = [] }
  init () {
    const w = this.win; if (!w) return
    try { this.hidden = M.handsHiddenFrom(w.localStorage.getItem(M.HANDS_KEY)) } catch (_) { this.hidden = false }
    this._style(); this._apply()
    const on = (n, f) => { w.addEventListener(n, f); this._h.push([n, f]) }
    on('omni:hands-toggle', () => this.toggleHands()); on('omni:sticky-quick', () => this.sticky()); on('omni:retire', () => this.retire())
  }
  onResize () {}
  update () {}
  destroy () { for (const [n, f] of this._h) this.win && this.win.removeEventListener(n, f); this._h = [] }
  _style () { const d = this.win.document; if (!d || d.getElementById('omni-quick-style')) return; const s = d.createElement('style'); s.id = 'omni-quick-style'; s.textContent = '.omni-hands-off .omni-hand { display: none !important; }'; d.head.appendChild(s) }
  _apply () { try { this.win.document.documentElement.classList.toggle('omni-hands-off', this.hidden) } catch (_) { /* no page */ } }
  get () { return { handsHidden: this.hidden } }
  _say (t) { try { this.win.dispatchEvent(new CustomEvent('omni:notify-push', { detail: { text: t } })) } catch (_) { /* no page */ } }
  setHands (hidden) { this.hidden = !!hidden; this._apply(); try { this.win.localStorage.setItem(M.HANDS_KEY, M.handsToSave(this.hidden)) } catch (_) { /* full */ } this._say(this.hidden ? 'The four corner Hands are hidden' : 'The four corner Hands are showing'); return { ok: true, hidden: this.hidden } }
  toggleHands () { return this.setHands(!this.hidden) }
  sticky () {
    const St = this.S.sticky, cam = this.ctx && this.ctx.camera; if (!St) return { ok: false, error: 'stickies are not running' }
    let pos
    if (cam) { const d = cam.getWorldDirection(new THREE.Vector3()), p = cam.position; pos = M.stickySpot([p.x, p.y, p.z], [d.x, d.y, d.z], 6) }
    const r = St.create({ useSelected: true, position: pos, select: true, text: '' }); this._say(r && r.ok ? 'Sticky note made' : ((r && r.error) || 'The sticky could not be made')); return r
  }
  retire () {
    const S = this.S, level = S.tooth ? S.tooth.level : 0, at = !!(S.atrium && S.atrium.visible && S.atrium.area === 'tower' && S.atrium.locked === 'mydesk')
    const why = M.retireRefusal(level, at); if (why) { this._say(why); return { ok: false, error: why } }
    let saved = null; if (S.scenes) saved = S.scenes.save(M.RETIRE_SCENE)
    const X = S.context; if (!X) return { ok: false, error: 'the context is not running' }
    const r = X.go('workstation'); if (!r || !r.ok) { this._say((r && r.error) || 'You cannot go there'); return r || { ok: false, error: 'you cannot go there' } }
    let n = 0; const tick = () => { const a = S.atrium; if (a && a.visible && a.group) { if (a.area === 'labs') a.leaveLabsNow(); const g = a.go('mydesk'); this._say('Saved. Back at your desk'); return g } if (++n < 60) setTimeout(tick, 100) }; setTimeout(tick, 400)
    return { ok: true, saved: !!(saved && saved.ok !== false) }
  }
}
