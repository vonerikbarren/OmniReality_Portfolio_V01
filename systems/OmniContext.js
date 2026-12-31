/**
 * systems/OmniContext.js (V325) - where you are in the ecosystem, and the URL that says so.
 *
 * Holds the current context (utils/OmniContextModel.js), keeps location.hash in step (#/verse/home/omnicity/omnistarcorp/lobby), and tells everyone with
 * 'omni:context-changed' { id, name, kind, path, hash, address, source }. SERVICES.context points here.
 *
 * The lobby is the default landing. It is off (the lab, today's workspace, is the landing as before) when the page is embedded in another page,
 * with ?lobby=off, or with localStorage 'omni:lobby' = 'off'. Not a module: main.js makes it before the scene modules so they can read where to start.
 */
import * as M from '../utils/OmniContextModel.js'

export function lobbyAllowed (win = window) {
  try {
    if (win.self !== win.top) return false
    if (/(^|[?&])lobby=off(&|$)/.test(win.location.search)) return false
    if (win.localStorage.getItem('omni:lobby') === 'off') return false
  } catch (_) { return false }
  return true
}

export default class OmniContext {
  constructor (win = window) {
    this.win = win
    this.reg = M.defaultRegistry()
    this.guestOnly = !!(win.__OMNI_SITE && win.__OMNI_SITE.guestOnly)   // V329: a client site (tools/make-site.mjs): the lobby only, no lab
    this.lobbyOn = lobbyAllowed(win) || this.guestOnly
    this.current = null
    this.gate = null   // V332: (id) => true | false | 'reason text': the floors above the lobby need a Member badge
    this._onHash = () => { const r = this._decide(this.win.location.hash); if (r && r.from === 'address' && r.id !== (this.current && this.current.id)) this._set(r.id, 'address') }   // a nonsense or empty address is ignored while the app is running
  }

  /** The place a hash leads to, with the lobby rule applied: with the lobby off, the lobby becomes the lab. */
  _decide (hash) {
    const r = M.landingFor(this.reg, hash, this.lobbyOn ? 'lobby' : 'omnimus')
    if (r.id === 'lobby' && !this.lobbyOn) return { ...r, id: 'omnimus' }
    if (r.id === 'omnimus' && this.guestOnly) return { ...r, id: 'lobby' }
    if (r.id === 'workstation' || r.id === 'ceo' || r.id === 'omnicity') return { ...r, id: 'lobby' }   // V332: a link never lands you on a floor: the badge and the lift come first
    return r
  }

  /** The id the app starts in, before anything is built: used to decide whether the lobby is visible at load. */
  initialId () { const r = this._decide(this.win.location.hash); return r.id }

  start () {
    const id = this.initialId()
    this._set(id, 'landing', { replace: true })
    this.win.addEventListener('hashchange', this._onHash)
    return this.current
  }

  stop () { this.win.removeEventListener('hashchange', this._onHash) }

  _set (id, source, opts = {}) {
    const c = this.reg.byId[id]; if (!c) return null
    const path = M.pathOf(this.reg, id), hash = M.formatHash(path)
    this.current = { id, name: c.name, kind: c.kind, path, hash, address: M.addressOf(this.reg, id), breadcrumb: M.breadcrumb(this.reg, id) }
    try {
      if (this.win.location.hash !== hash) {
        if (opts.replace || source === 'address') this.win.history.replaceState(null, '', hash)
        else this.win.history.pushState(null, '', hash)
      }
    } catch (_) { /* a sandboxed frame may refuse: the app still works without the URL */ }
    this.win.dispatchEvent(new CustomEvent('omni:context-changed', { detail: { ...this.current, source } }))
    return this.current
  }

  get () { return this.current }

  /** Go to a place by id ('lobby'), by hash ('#/verse/...') or by path text ('verse/home/...'). Returns { ok, ...current } or { ok:false, error }. */
  go (where) {
    const text = String(where == null ? '' : where).trim()
    if (!text) return { ok: false, error: 'say where: an id such as lobby or omnimus, or an address' }
    let target = null
    if (this.reg.byId[text]) target = { id: text, exact: true }
    else {
      const h = M.parseHash(text.startsWith('#') ? text : M.HASH_PREFIX + text.replace(/^\/+/, ''))
      if (!h.ok) return { ok: false, error: 'not an Omni address (' + h.reason + ')' }
      const r = M.resolve(this.reg, h.path)
      if (!r.id) return { ok: false, error: r.reason }
      target = r
    }
    let id = target.id
    if (id === 'lobby' && !this.lobbyOn) id = 'omnimus'
    if (id === 'omnimus' && this.guestOnly) return { ok: false, error: 'Omnimus, the lab, is not part of this site' }
    if ((id === 'workstation' || id === 'ceo' || id === 'omnicity') && this.guestOnly) return { ok: false, error: 'the floors above are not part of this site' }
    if (this.gate) { const g = this.gate(id); if (g !== true && g !== undefined) return { ok: false, error: typeof g === 'string' ? g : 'you cannot go there yet' } }
    if (!this.reg.byId[id].built) return { ok: false, error: this.reg.byId[id].name + ' is not built yet' }
    return { ok: true, ...this._set(id, 'go'), exact: !!target.exact }
  }

  list () { return M.describe(this.reg) }
}
