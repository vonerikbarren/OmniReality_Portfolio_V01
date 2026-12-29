/**
 * utils/OmniProfileModel.js (V328) - the visitor's local profile, pure rules.
 *
 * A profile is { v, badge, visits, first, last }. badge is null (no badge) or { level, name, issued }. level 1 = Guest. Nothing here is security:
 * it lives on this device, anyone with the device can change it, and imports are capped at Guest. Real Member badges come with accounts later.
 * Times are passed in (milliseconds) so the rules stay deterministic and testable.
 */
export const VERSION = 1
export const NAME_MAX = 24
export const IMPORT_MAX_CHARS = 4000

/** A badge name: letters, numbers, spaces and . ' - _ only, single spaces, trimmed, at most NAME_MAX. Anything else is dropped; '' means no name. */
export function sanitizeName (s) {
  if (typeof s !== 'string') return ''
  const t = s.normalize('NFKC').replace(/[^\p{L}\p{N} .'_-]/gu, '').replace(/\s+/g, ' ').trim()
  return t.slice(0, NAME_MAX).trim()
}

export const emptyProfile = () => ({ v: VERSION, badge: null, visits: 0, first: 0, last: 0 })
export const levelOf = (p) => (p && p.badge && Number.isInteger(p.badge.level) ? Math.max(0, Math.min(2, p.badge.level)) : 0)
export const nameOf = (p) => (p && p.badge && typeof p.badge.name === 'string' ? p.badge.name : '')

/** A new profile with a Guest badge (replaces any older badge). */
export function issueGuest (p, name, now) {
  const base = normalize(p).profile
  return { ...base, badge: { level: 1, name: sanitizeName(name), issued: Number.isFinite(now) ? now : 0 } }
}
/** A Member badge (level 2), from the key ring. Showcase only: the ring accepts any complete entry, so this is not security. */
export function issueMember (p, name, now) {
  const base = normalize(p).profile
  return { ...base, badge: { level: 2, name: sanitizeName(name), issued: Number.isFinite(now) ? now : 0 } }
}
/** Count a visit. */
export function touchVisit (p, now) {
  const base = normalize(p).profile, t = Number.isFinite(now) ? now : 0
  return { ...base, visits: Math.min(1e6, base.visits + 1), first: base.first || t, last: t }
}

/** Accept anything, return { ok, profile, error }: unknown keys are dropped, bad fields fall back to an empty value, never throws. */
export function normalize (raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return { ok: false, profile: emptyProfile(), error: 'not a profile' }
  if (raw.v !== VERSION) return { ok: false, profile: emptyProfile(), error: 'unknown profile version' }
  const num = (x) => (Number.isFinite(x) && x >= 0 && x < 8.64e15 ? x : 0)
  let badge = null
  const b = raw.badge
  if (b && typeof b === 'object' && Number.isInteger(b.level) && b.level >= 1 && b.level <= 2) badge = { level: b.level, name: sanitizeName(b.name), issued: num(b.issued) }
  return { ok: true, profile: { v: VERSION, badge, visits: Math.floor(Math.min(1e6, num(raw.visits))), first: num(raw.first), last: num(raw.last) } }
}

export const exportJson = (p) => JSON.stringify({ omni: 'profile', ...normalize(p).profile }, null, 1)

/** Read an exported file. Capped to Guest: a file cannot make you a Member. */
export function importJson (text) {
  if (typeof text !== 'string' || !text.length) return { ok: false, error: 'empty file' }
  if (text.length > IMPORT_MAX_CHARS) return { ok: false, error: 'that file is too big to be a profile' }
  let raw; try { raw = JSON.parse(text) } catch (_) { return { ok: false, error: 'that is not a profile file' } }
  if (!raw || raw.omni !== 'profile') return { ok: false, error: 'that is not an Omni profile' }
  const r = normalize(raw); if (!r.ok) return r
  if (r.profile.badge && r.profile.badge.level > 1) r.profile.badge.level = 1
  return r
}
