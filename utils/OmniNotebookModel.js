/**
 * utils/OmniNotebookModel.js (V330) - the Bomber's Notebook, pure rules.
 *
 * A notebook is { v, notes, contacts, log }. notes: what the visitor wrote down. contacts: people, places and systems you can reach from the
 * pad (the receptionist is always there and cannot be removed). log: what happened to you, newest last, capped. Everything is plain text kept
 * on this device. Times are passed in (milliseconds) so the rules stay deterministic and testable. Nothing here touches the page.
 */
export const VERSION = 1
export const LIMITS = Object.freeze({ notes: 40, contacts: 24, log: 60, noteChars: 280, nameChars: 24, howChars: 80 })
export const KINDS = Object.freeze(['person', 'place', 'system'])
export const IMPORT_MAX_CHARS = 20000

const clean = (s, max) => (typeof s === 'string' ? s.normalize('NFKC').replace(/[\u0000-\u001F\u007F<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max).trim() : '')
export const cleanNote = (s) => clean(s, LIMITS.noteChars)
export const cleanName = (s) => clean(s, LIMITS.nameChars).replace(/[^\p{L}\p{N} .'_-]/gu, '').trim()

/** The one contact every notebook has. */
export const RECEPTION = Object.freeze({ id: 'receptionist', name: 'Receptionist', kind: 'person', how: 'talk', fixed: true })

export const emptyNotebook = () => ({ v: VERSION, notes: [], contacts: [], log: [], seq: 1 })

const num = (x) => (Number.isFinite(x) && x >= 0 && x < 8.64e15 ? x : 0)

/** Accept anything: returns { ok, notebook, error }. Junk is dropped, limits applied, never throws. */
export function normalize (raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return { ok: false, notebook: emptyNotebook(), error: 'not a notebook' }
  if (raw.v !== VERSION) return { ok: false, notebook: emptyNotebook(), error: 'unknown notebook version' }
  const arr = (a) => (Array.isArray(a) ? a : [])
  const notes = arr(raw.notes).map(n => ({ id: Math.floor(num(n && n.id)), text: cleanNote(n && n.text), at: num(n && n.at) })).filter(n => n.id > 0 && n.text).slice(-LIMITS.notes)
  const seen = new Set([RECEPTION.id])
  const contacts = []
  for (const c of arr(raw.contacts)) {
    const id = clean(c && c.id, 32).toLowerCase().replace(/[^a-z0-9_-]/g, ''), name = cleanName(c && c.name)
    if (!id || !name || seen.has(id) || !KINDS.includes(c.kind)) continue
    seen.add(id); contacts.push({ id, name, kind: c.kind, how: clean(c.how, LIMITS.howChars), fixed: false })
    if (contacts.length >= LIMITS.contacts) break
  }
  const log = arr(raw.log).map(l => ({ at: num(l && l.at), kind: clean(l && l.kind, 16), text: clean(l && l.text, 120) })).filter(l => l.kind && l.text).slice(-LIMITS.log)
  const top = Math.max(0, ...notes.map(n => n.id))
  return { ok: true, notebook: { v: VERSION, notes, contacts, log, seq: Math.max(top + 1, Math.floor(num(raw.seq)) || 1) } }
}

const base = (nb) => normalize(nb).notebook

/** Write a note down. Empty text is refused. When full, the oldest note falls off. */
export function addNote (nb, text, now) {
  const b = base(nb), t = cleanNote(text)
  if (!t) return { ok: false, notebook: b, error: 'the note is empty' }
  const notes = [...b.notes, { id: b.seq, text: t, at: num(now) }].slice(-LIMITS.notes)
  return { ok: true, notebook: { ...b, notes, seq: b.seq + 1 }, id: b.seq }
}
export function removeNote (nb, id) {
  const b = base(nb), notes = b.notes.filter(n => n.id !== Number(id))
  return notes.length === b.notes.length ? { ok: false, notebook: b, error: 'no such note' } : { ok: true, notebook: { ...b, notes } }
}

/** Add a contact. The id comes from the name. Duplicates, the receptionist's id and bad kinds are refused. */
export function addContact (nb, name, kind = 'person', how = '') {
  const b = base(nb), nm = cleanName(name), id = nm.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
  if (!nm || !id) return { ok: false, notebook: b, error: 'a contact needs a name' }
  if (!KINDS.includes(kind)) return { ok: false, notebook: b, error: 'kind must be person, place or system' }
  if (id === RECEPTION.id || b.contacts.some(c => c.id === id)) return { ok: false, notebook: b, error: nm + ' is already in your contacts' }
  if (b.contacts.length >= LIMITS.contacts) return { ok: false, notebook: b, error: 'your contacts are full (' + LIMITS.contacts + ')' }
  return { ok: true, notebook: { ...b, contacts: [...b.contacts, { id, name: nm, kind, how: clean(how, LIMITS.howChars), fixed: false }] }, id }
}
export function removeContact (nb, id) {
  const b = base(nb)
  if (id === RECEPTION.id) return { ok: false, notebook: b, error: 'the receptionist stays in your contacts' }
  const contacts = b.contacts.filter(c => c.id !== id)
  return contacts.length === b.contacts.length ? { ok: false, notebook: b, error: 'no such contact' } : { ok: true, notebook: { ...b, contacts } }
}
/** Every contact, the fixed one first. */
export const allContacts = (nb) => [RECEPTION, ...base(nb).contacts]

/** Add a line to the log (what happened). The log keeps the newest LIMITS.log lines. A repeat of the last line is not added twice. */
export function addLog (nb, kind, text, now) {
  const b = base(nb), k = clean(kind, 16), t = clean(text, 120)
  if (!k || !t) return { ok: false, notebook: b, error: 'a log line needs a kind and text' }
  const last = b.log[b.log.length - 1]
  if (last && last.kind === k && last.text === t) return { ok: true, notebook: b, same: true }
  return { ok: true, notebook: { ...b, log: [...b.log, { at: num(now), kind: k, text: t }].slice(-LIMITS.log) } }
}

/** A short clock for the log: "Dec 29, 14:02" from a time in ms (UTC, so it is the same in tests). */
export function stamp (ms) {
  if (!Number.isFinite(ms) || ms <= 0) return ''
  const d = new Date(ms), M = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], p = (n) => String(n).padStart(2, '0')
  return M[d.getUTCMonth()] + ' ' + d.getUTCDate() + ', ' + p(d.getUTCHours()) + ':' + p(d.getUTCMinutes())
}

export const exportJson = (nb) => JSON.stringify({ omni: 'notebook', ...base(nb) }, null, 1)
export function importJson (text) {
  if (typeof text !== 'string' || !text.length) return { ok: false, error: 'empty file' }
  if (text.length > IMPORT_MAX_CHARS) return { ok: false, error: 'that file is too big to be a notebook' }
  let raw; try { raw = JSON.parse(text) } catch (_) { return { ok: false, error: 'that is not a notebook file' } }
  if (!raw || raw.omni !== 'notebook') return { ok: false, error: 'that is not an Omni notebook' }
  const r = normalize(raw); return r.ok ? { ok: true, notebook: r.notebook } : r
}
