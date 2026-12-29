/**
 * systems/OmniNotebook.js (V330) - the Bomber's Notebook: notes, contacts and a log of what happened to you. SERVICES.notebook.
 *
 * Kept on this device (store: { load, save, clear }, key 'omni:notebook-v1'). The log fills in by itself from what the visitor does: taking or
 * upgrading a badge, arriving somewhere, connecting to something. Notes and contacts are written by the visitor (OmniPad tabs Profiler and
 * Contacts, or the Omni Notebook commands). call(id) rings a contact: the receptionist starts talking from wherever you stand; other contacts
 * just show their line. Events: 'omni:notebook-changed' { notes, contacts, log }. 'omni:forgotten' (from the receptionist) wipes it.
 *
 * Standard module contract. No three.js import.   options: store, now () => ms, win, reception () => OmniReceptionist|null
 */
import * as N from '../utils/OmniNotebookModel.js'
import { targetById } from '../utils/OmniLobbyModel.js'

export default class OmniNotebook {
  constructor (context, options = {}) { this.ctx = context; this.o = options; this.win = options.win || (typeof window !== 'undefined' ? window : null); this.store = options.store; this.nb = N.emptyNotebook(); this._h = [] }
  _now () { return this.o.now ? this.o.now() : 0 }
  _emit () { try { this.win && this.win.dispatchEvent(new CustomEvent('omni:notebook-changed', { detail: this.get() })) } catch (_) { /* no events in a bare test */ } }
  _save () { if (this.store) this.store.save(this.nb) }
  _set (nb) { this.nb = nb; this._save(); this._emit() }
  get () { return { notes: this.nb.notes, contacts: N.allContacts(this.nb), log: this.nb.log } }

  init () {
    const r = N.normalize(this.store && this.store.load()); this.nb = r.ok ? r.notebook : N.emptyNotebook()
    const on = (n, f) => { if (this.win) { this.win.addEventListener(n, f); this._h.push([n, f]) } }
    on('omni:badge-changed', (e) => { const l = (e.detail || {}).level; if (l === 1) this.log('badge', 'Took a Guest badge'); else if (l === 2) this.log('badge', 'Upgraded to a Member badge') })
    on('omni:walk-done', (e) => { const d = e.detail || {}; if (d.ok) { const t = targetById(d.id); this.log('walk', 'Arrived at ' + (t ? t.label : d.id)) } })
    on('omni:tooth-connected', (e) => { const d = e.detail || {}; if (d.id) { const t = targetById(d.id); this.log('connect', 'Connected: ' + (t ? t.label : d.id)) } })
    on('omni:forgotten', () => this.forgetAll())
  }
  onResize () {}
  update () {}
  destroy () { for (const [n, f] of this._h) this.win && this.win.removeEventListener(n, f); this._h = [] }

  log (kind, text) { const r = N.addLog(this.nb, kind, text, this._now()); if (r.ok && !r.same) this._set(r.notebook); return r }
  addNote (text) { const r = N.addNote(this.nb, text, this._now()); if (r.ok) { this.nb = r.notebook; this.log('note', 'Wrote a note') } else return r; return r }
  removeNote (id) { const r = N.removeNote(this.nb, id); if (r.ok) this._set(r.notebook); return r }
  addContact (name, kind, how) { const r = N.addContact(this.nb, name, kind, how); if (r.ok) { this.nb = r.notebook; this.log('contact', 'Added ' + N.cleanName(name) + ' to contacts') } return r }
  removeContact (id) { const r = N.removeContact(this.nb, id); if (r.ok) this._set(r.notebook); return r }

  /** Ring a contact. The receptionist answers wherever you are; the others show how to reach them. */
  call (id) {
    const c = N.allContacts(this.nb).find(x => x.id === id); if (!c) return { ok: false, error: 'no such contact' }
    if (c.id === N.RECEPTION.id) {
      const R = this.o.reception && this.o.reception(); if (!R) return { ok: false, error: 'the receptionist is not here' }
      R.open(); this.log('call', 'Called the receptionist'); return { ok: true, say: R.get().view.say }
    }
    this.log('call', 'Tried to reach ' + c.name); return { ok: true, say: c.how ? c.name + ': ' + c.how : c.name + ' has no line yet' }
  }
  forgetAll () { this.nb = N.emptyNotebook(); if (this.store) this.store.clear(); this._emit() }
  exportText () { return N.exportJson(this.nb) }
  importText (text) { const r = N.importJson(text); if (!r.ok) return r; this._set(r.notebook); return { ok: true, notes: r.notebook.notes.length, contacts: r.notebook.contacts.length } }
}
