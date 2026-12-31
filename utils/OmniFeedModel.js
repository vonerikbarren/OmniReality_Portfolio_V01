/**
 * utils/OmniFeedModel.js (V331) - the lobby feed, pure rules.
 *
 * The feed is a list of cards: { id, kind, title, body }. It starts with a few built-in cards (tips and what is coming) and the visitor can add
 * their own (kept on this device, newest first, capped). The wall shows WALL_SLOTS cards at a time; only those few are drawn. The pad's Feed
 * tab shows the same list. Nothing here touches the page or the network: a live source (a real feed) is another way to fill the same list later.
 */
export const VERSION = 1
export const WALL_SLOTS = 5
export const LIMITS = Object.freeze({ user: 30, title: 40, body: 160, id: 24 })
/** V342: the wall has four boards, one per channel: how to use Omni, news and remarks from the founder, visitor voices (a live feed once there is a server) and what is on around OmniCity. */
export const CHANNELS = Object.freeze([
  Object.freeze({ id: 'guide', title: 'HOW TO USE OMNI', short: 'How to', color: '#2b7a4b' }),
  Object.freeze({ id: 'news', title: 'NEWS AND REMARKS', short: 'News', color: '#2a5fa8' }),
  Object.freeze({ id: 'voices', title: 'VISITOR VOICES', short: 'Voices', color: '#6a3fa0' }),
  Object.freeze({ id: 'local', title: 'AROUND OMNICITY', short: 'Local', color: '#a8691f' })
])
export const CHANNEL_IDS = Object.freeze(CHANNELS.map(c => c.id))
export const POSTABLE = Object.freeze(['voices', 'news'])   // the two boards you can write on for now (news is the founder's: no sign-in yet, so it is open while testing)
export const channelById = (id) => CHANNELS.find(c => c.id === id) || null
export const KINDS = Object.freeze(['tip', 'build', 'soon', 'mine', 'news', 'voice', 'local'])
export const KIND_LOOK = Object.freeze({
  tip: Object.freeze({ label: 'TIP', color: '#2b7a4b' }), build: Object.freeze({ label: 'BUILD', color: '#2a5fa8' }),
  soon: Object.freeze({ label: 'SOON', color: '#a8691f' }), mine: Object.freeze({ label: 'MINE', color: '#6a3fa0' }),
  news: Object.freeze({ label: 'NEWS', color: '#2a5fa8' }), voice: Object.freeze({ label: 'VOICE', color: '#6a3fa0' }), local: Object.freeze({ label: 'LOCAL', color: '#a8691f' })
})
export const IMPORT_MAX_CHARS = 20000

const card = (id, kind, title, body, channel) => Object.freeze({ id, kind, title, body, channel })
export const STARTER = Object.freeze([
  // 1. how to use Omni
  card('s-wall', 'tip', 'How this wall works', 'Four boards: how to, news, visitor voices, and what is on in the city. Use Up and Down on the pad Feed tab.', 'guide'),
  card('s-walk', 'tip', 'Take Me There', 'Tap anything with a ring, or press Go on the pad, and you are walked there. Touch the screen to stop.', 'guide'),
  card('s-badge', 'tip', 'Get a badge', 'The receptionist gives a Guest badge in about four taps. It opens the gates.', 'guide'),
  card('s-pad', 'tip', 'The OmniPad', 'The box at the bottom right. Its edge goes green when something near you can connect.', 'guide'),
  card('s-notes', 'tip', 'Your notebook', 'Notes and People tabs keep what you write on this device. Call the receptionist from anywhere.', 'guide'),
  card('s-gates', 'build', 'Gates with a reader', 'Amber is closed, green is open. Walls and columns stop you; the gate lanes let you through.', 'guide'),
  card('s-key', 'build', 'The Member key ring', 'Upgrade at reception or on the ID tab. A showcase today: not a real password.', 'guide'),
  // 2. news and remarks from the founder (sample words until he posts his own)
  card('s-n-hello', 'news', 'A word from the founder', 'Sample text: remarks to employees and visitors will be posted on this board.', 'news'),
  card('s-n-new', 'news', 'What is new', 'The street outside, the OmniPhone and glasses, day and night, and notes in your dome.', 'news'),
  card('s-sites', 'build', 'Client sites', 'One command turns this lobby into a static, guest-only site you can host.', 'news'),
  card('s-lift', 'soon', 'The elevator ride', 'Member badges ride to Omnimus, the lab, with a short fade.', 'news'),
  card('s-paths', 'soon', 'Short and long paths', 'One button to the lab, or a guided tour of the whole place.', 'news'),
  // 3. visitor voices (a live feed once there is a server)
  card('s-v-live', 'soon', 'Live voices soon', 'When the server is on, anyone can post here and everyone sees it. Until then it is your device only.', 'voices'),
  card('s-v-1', 'voice', 'A visitor says', 'Sample post: the tower is bigger than I expected. I spun my dome for ten minutes.', 'voices'),
  card('s-v-2', 'voice', 'Another visitor', 'Sample post: the city at sunset is the best part.', 'voices'),
  // 4. what is on in OmniCity
  card('s-l-1', 'local', 'Sample: market on the square', 'A sample event: the open-air market sets up on the square at noon.', 'local'),
  card('s-l-2', 'local', 'OmniSchool', 'The OmniEducationCenter stands east of the square. Classes are coming.', 'local'),
  card('s-l-3', 'local', 'Sample: river walk', 'A sample event: a guided walk along both rivers. The city tour is planned.', 'local'),
  card('s-live', 'soon', 'A live feed', 'Cards from real sources, once there is a backend. Until then this list is local.', 'local')
])

const clean = (s, max) => (typeof s === 'string' ? s.normalize('NFKC').replace(/[\u0000-\u001F\u007F<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max).trim() : '')
export const cleanTitle = (s) => clean(s, LIMITS.title)
export const cleanBody = (s) => clean(s, LIMITS.body)

export const emptyUser = () => ({ v: VERSION, items: [], seq: 1 })
const num = (x) => (Number.isFinite(x) && x >= 0 && x < 8.64e15 ? x : 0)

/** Accept anything: { ok, user, error }. Never throws; junk is dropped; the cap is applied. */
export function normalizeUser (raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return { ok: false, user: emptyUser(), error: 'not a feed' }
  if (raw.v !== VERSION) return { ok: false, user: emptyUser(), error: 'unknown feed version' }
  const items = (Array.isArray(raw.items) ? raw.items : []).map(i => ({ id: clean(i && i.id, LIMITS.id).replace(/[^a-z0-9-]/gi, ''), kind: 'mine', channel: i && i.channel === 'news' ? 'news' : 'voices', title: cleanTitle(i && i.title), body: cleanBody(i && i.body), at: num(i && i.at) }))
    .filter(i => i.id && i.title && !i.id.startsWith('s-')).slice(-LIMITS.user)
  const top = Math.max(0, ...items.map(i => Number(i.id.replace(/\D/g, '')) || 0))
  return { ok: true, user: { v: VERSION, items, seq: Math.max(top + 1, Math.floor(num(raw.seq)) || 1) } }
}
const base = (u) => normalizeUser(u).user

/** Add your own card. A title is needed, a body is optional. When full the oldest of yours falls off. */
export function addItem (user, title, body, now, channel = 'voices') {
  const b = base(user), t = cleanTitle(title)
  if (!t) return { ok: false, user: b, error: 'a card needs a title' }
  const id = 'u' + b.seq
  return { ok: true, user: { ...b, items: [...b.items, { id, kind: 'mine', channel: channel === 'news' ? 'news' : 'voices', title: t, body: cleanBody(body), at: num(now) }].slice(-LIMITS.user), seq: b.seq + 1 }, id }
}
export function removeItem (user, id) {
  const b = base(user), items = b.items.filter(i => i.id !== id)
  return items.length === b.items.length ? { ok: false, user: b, error: id && String(id).startsWith('s-') ? 'built-in cards cannot be removed' : 'no such card' } : { ok: true, user: { ...b, items } }
}
/** The whole list: yours (newest first), then the built-in cards. */
export const listOf = (user, remote) => [...base(user).items.slice().reverse(), ...cleanRemote(remote), ...STARTER]
/** Cards that arrive from a server later: { channel, title, body } each. Junk is dropped, text cleaned, ids made safe, at most 40 per channel. */
export function cleanRemote (remote) {
  const out = []; if (!remote || typeof remote !== 'object') return out
  for (const ch of CHANNEL_IDS) { const arr = Array.isArray(remote[ch]) ? remote[ch].slice(0, 40) : []; arr.forEach((c, i) => { const t = cleanTitle(c && c.title); if (t) out.push(Object.freeze({ id: 'r-' + ch + '-' + i, kind: ch === 'voices' ? 'voice' : ch === 'local' ? 'local' : ch === 'news' ? 'news' : 'tip', title: t, body: cleanBody(c && c.body), channel: ch })) }) }
  return out
}
/** The cards of one board. */
export const channelList = (list, ch) => list.filter(c => (c.channel || 'guide') === ch)
/** What the wall shows: one card from each of the four boards (the one at that board's place), then a prompt card. Each carries its board's title and "n of m". */
export function framesOf (list, pos) {
  const frames = CHANNELS.map(ch => { const l = channelList(list, ch.id), i = clampStart(pos && pos[ch.id], l.length, 1), c = l[i] || null; return c ? { ...c, channelTitle: ch.title, channelColor: ch.color, n: l.length, i } : null })
  frames.push({ id: 'cta', kind: 'tip', channel: 'voices', title: 'Add your voice', body: 'Open the pad, tap Feed, and post. Your card shows on the Visitor Voices board.', channelTitle: 'YOUR TURN', channelColor: '#555b6e', n: 1, i: 0 })
  return frames
}

export const maxStart = (len, n = WALL_SLOTS) => Math.max(0, (Number.isFinite(len) ? len : 0) - n)
export const clampStart = (start, len, n = WALL_SLOTS) => Math.min(maxStart(len, n), Math.max(0, Number.isFinite(start) ? Math.floor(start) : 0))
/** The few cards on the wall now. Short lists are padded with nulls so the wall always has WALL_SLOTS places. */
export function windowOf (list, start, n = WALL_SLOTS) {
  const s = clampStart(start, list.length, n), out = list.slice(s, s + n)
  while (out.length < n) out.push(null)
  return out
}
/** Move the wall: dir is -1 (up the list) or 1 (down), by one card. */
export const scrolled = (start, dir, len, n = WALL_SLOTS) => clampStart((Number.isFinite(start) ? start : 0) + (dir < 0 ? -1 : 1), len, n)

/** Break text into at most maxLines lines of at most maxChars, on spaces; a long last line ends with an ellipsis (three dots). */
export function wrapText (text, maxChars, maxLines) {
  const words = String(text || '').split(' ').filter(Boolean), lines = []
  let cur = ''
  for (const w of words) {
    const word = w.length > maxChars ? w.slice(0, maxChars - 1) + '.' : w
    if (!cur) cur = word; else if ((cur + ' ' + word).length <= maxChars) cur += ' ' + word; else { lines.push(cur); cur = word }
  }
  if (cur) lines.push(cur)
  if (lines.length <= maxLines) return lines
  const kept = lines.slice(0, maxLines); let last = kept[maxLines - 1]
  last = (last.length > maxChars - 3 ? last.slice(0, maxChars - 3).trimEnd() : last) + '...'; kept[maxLines - 1] = last; return kept
}

export const exportJson = (user) => JSON.stringify({ omni: 'feed', ...base(user) }, null, 1)
export function importJson (text) {
  if (typeof text !== 'string' || !text.length) return { ok: false, error: 'empty file' }
  if (text.length > IMPORT_MAX_CHARS) return { ok: false, error: 'that file is too big to be a feed' }
  let raw; try { raw = JSON.parse(text) } catch (_) { return { ok: false, error: 'that is not a feed file' } }
  if (!raw || raw.omni !== 'feed') return { ok: false, error: 'that is not an Omni feed' }
  const r = normalizeUser(raw); return r.ok ? { ok: true, user: r.user } : r
}
