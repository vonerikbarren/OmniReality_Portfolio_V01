/**
 * utils/OmniBgMusicModel.js (V343) - the background music rules, pure.
 *
 * A short playlist (the owner's 4 or 5 songs) plays quietly behind everything: 42% by default, crossfading from one song to the next. Each song can
 * be tied to places (the context ids, like lobby or omnicity) or to none, which means "anywhere". The list comes from assets/music/playlist.json.
 * Nothing here plays sound or touches the page: the system (systems/OmniBgMusic.js) does that.
 */
export const DEFAULTS = Object.freeze({ vol: 0.42, fade: 3, maxTracks: 12 })
export const EXT = /\.(mp3|ogg|wav|m4a|aac|webm|flac)$/i
export const MODES = Object.freeze(['shuffle', 'order'])

const fin = (n, d) => (Number.isFinite(n) ? n : d)
/** A volume from 0 to 1 (a number or a numeric string). Anything else gives the default. */
export const clampVol = (v) => { const n = typeof v === 'string' && v.trim() !== '' ? Number(v) : v; return typeof n === 'number' && Number.isFinite(n) ? Math.min(1, Math.max(0, n)) : DEFAULTS.vol }
/** Volume typed as 0 to 100 (percent) to 0 to 1; null when it is not a number. */
export const fromPercent = (p) => { const n = typeof p === 'string' && p.trim() !== '' ? Number(p) : p; return typeof n === 'number' && Number.isFinite(n) ? Math.min(1, Math.max(0, n / 100)) : null }
export const percent = (v) => Math.round(clampVol(v) * 100)

const cleanId = (t) => { const s = String(t ?? '').trim().toLowerCase(); return /^[a-z0-9][a-z0-9_-]{0,23}$/.test(s) ? s : null }
const cleanFile = (f) => {
  const s = String(f ?? '').trim(); if (!s) return null
  if (/^data:audio\/[a-z0-9.+-]+[;,]/i.test(s)) return s.length <= 200000 ? s : null
  if (s.length > 200 || /^[a-z][a-z0-9+.-]*:/i.test(s) || s.startsWith('//') || s.startsWith('/') || s.includes('..') || s.includes('\\') || /[<>"'`\s]/.test(s)) return null
  return EXT.test(s) ? s : null
}
/** The playlist file, cleaned: { tracks: [{ id, file, title, places, gain }] } (at most 12; bad entries are dropped). */
export function cleanManifest (x) {
  const list = x && Array.isArray(x.tracks) ? x.tracks : [], tracks = []
  for (const t of list) {
    if (tracks.length >= DEFAULTS.maxTracks) break
    const file = cleanFile(t && t.file); if (!file) continue
    const places = (Array.isArray(t.places) ? t.places : []).map(cleanId).filter(Boolean).slice(0, 8)
    const title = String(t.title ?? '').replace(/[\u0000-\u001F\u007F<>]/g, '').trim().slice(0, 40) || ('Song ' + (tracks.length + 1))
    tracks.push({ id: 't' + tracks.length, file, title, places, gain: Math.min(1, Math.max(0.2, fin(Number(t.gain), 1))) })
  }
  return { tracks }
}
/** What is kept on the device: { vol, muted, on }. */
export function normalizeSaved (x) { const o = x && typeof x === 'object' ? x : {}; return { vol: clampVol(o.vol), muted: o.muted === true, on: o.on !== false } }
/** May this song play in this place? A song with no places plays anywhere. */
export const allowedIn = (track, ctx) => !!track && (!track.places.length || track.places.includes(cleanId(ctx) || ''))
/** Which song next: the index, or -1 when no song is allowed here. In shuffle mode rng() (0..1) picks among the allowed ones (never the same song again if there is another). */
export function nextIndex (tracks, ctx, cur, mode = 'shuffle', rng = () => 0) {
  const ok = []; (tracks || []).forEach((t, i) => { if (allowedIn(t, ctx)) ok.push(i) }); if (!ok.length) return -1
  if (mode === 'order') { const after = ok.find(i => i > cur); return after !== undefined ? after : ok[0] }
  const pool = ok.length > 1 ? ok.filter(i => i !== cur) : ok; return pool[Math.min(pool.length - 1, Math.floor(clampVol(rng()) * pool.length))]
}
/** Move a fade level (0..1) toward 1 (dir 1) or 0 (dir -1) over `secs` seconds. */
export const fadeStep = (level, dir, dt, secs = DEFAULTS.fade) => { const step = Math.max(0, fin(dt, 0)) / Math.max(0.05, fin(secs, DEFAULTS.fade)); return Math.min(1, Math.max(0, fin(level, 0) + (dir < 0 ? -step : step))) }
/** The volume an audio element gets: your volume times the song's own gain times its fade level; zero when muted. */
export const effective = (vol, muted, gain, level) => (muted ? 0 : Math.min(1, Math.max(0, clampVol(vol) * Math.min(1, Math.max(0, fin(gain, 1))) * Math.min(1, Math.max(0, fin(level, 0))))))
/** True when it is time to start the crossfade into the next song: this close to the end. */
export const nearEnd = (duration, time, fade = DEFAULTS.fade) => Number.isFinite(duration) && duration > fade * 2 && Number.isFinite(time) && duration - time <= fade
