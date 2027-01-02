/**
 * utils/DevBeatModel.js (V345) - DEV ONLY: find the tempo (BPM) and first beat of a song from its samples, pure.
 * Method: cut the mono samples into short blocks, take how fast the loudness rises between blocks (the onset curve), then test every tempo from 70 to 200
 * in quarter steps by how well the onset curve repeats at that beat length and at two, three and four times it. The best few are returned, and
 * each is also given as half and double time, because a detector alone cannot tell 87 from 174: the person picks. It does not read audio files itself
 * (the panel decodes them). Fixed numbers in, fixed numbers out.
 */
export const RANGE = Object.freeze({ min: 70, max: 200, step: 0.25 })
export const HOP = 256
const fin = (v) => Number.isFinite(v)

/** Mono samples -> onset curve. Returns { env, rate } where rate is blocks per second. */
export function onsetCurve (samples, sampleRate) {
  const n = Math.floor((samples && samples.length ? samples.length : 0) / HOP), rate = sampleRate / HOP
  if (n < 8 || !fin(rate) || rate <= 0) return { env: new Float32Array(0), rate: 0 }
  const e = new Float32Array(n)
  for (let b = 0; b < n; b++) { let s = 0; const o = b * HOP; for (let i = 0; i < HOP; i++) { const v = samples[o + i]; s += v * v } e[b] = Math.log(1 + 400 * Math.sqrt(s / HOP)) }
  const on = new Float32Array(n); let mean = 0
  for (let b = 1; b < n; b++) { const d = e[b] - e[b - 1]; on[b] = d > 0 ? d : 0; mean += on[b] }
  mean /= n; for (let b = 0; b < n; b++) on[b] = Math.max(0, on[b] - mean)
  return { env: on, rate }
}
/** How well the curve repeats with a gap of `lag` blocks (lag may be fractional). */
function repeat (env, lag) {
  const n = env.length, m = n - Math.ceil(lag) - 1; if (m < 16) return 0
  const li = Math.floor(lag), f = lag - li; let s = 0
  for (let i = 0; i < m; i++) s += env[i] * (env[i + li] * (1 - f) + env[i + li + 1] * f)
  return s / m
}
/** Score every tempo; returns [{ bpm, score }] sorted best first (all tempos, for tests and the panel's picture). */
export function scores (env, rate) {
  const out = []; if (!env.length || !rate) return out
  for (let bpm = RANGE.min; bpm <= RANGE.max + 1e-9; bpm += RANGE.step) {
    const lag = 60 / bpm * rate; let s = 0
    for (let k = 1; k <= 4; k++) s += repeat(env, lag * k) / Math.sqrt(k)
    out.push({ bpm, score: s })
  }
  return out
}
/** The seconds of the first beat: the offset inside one beat where the onsets pile up most. */
export function firstBeat (env, rate, bpm) {
  const period = 60 / bpm * rate; if (!env.length || !fin(period) || period < 2) return 0
  const steps = Math.max(1, Math.floor(period)); let best = 0, bestS = -1
  for (let o = 0; o < steps; o++) { let s = 0; for (let t = o; t < env.length; t += period) s += env[Math.floor(t)] || 0; if (s > bestS) { bestS = s; best = o } }
  return Math.round(best / rate * 1000) / 1000
}
/** analyse(samples, sampleRate) -> { ok, bpm, alternatives:[{bpm,note}], firstBeat, confidence } (confidence 0-1: how far the best stands above the average tempo). */
export function analyse (samples, sampleRate) {
  if (!samples || !samples.length || !fin(sampleRate) || sampleRate < 8000) return { ok: false, error: 'no audio to read' }
  if (samples.length / sampleRate < 6) return { ok: false, error: 'the song is too short to find a tempo (it needs about 6 seconds)' }
  const { env, rate } = onsetCurve(samples, sampleRate), sc = scores(env, rate)
  if (!sc.length) return { ok: false, error: 'could not read the beat' }
  let sum = 0; for (const s of sc) sum += s.score
  const avg = sum / sc.length
  // the best, then the best that is not next to it (a peak is wide)
  const sorted = [...sc].sort((a, b) => b.score - a.score), picks = []
  for (const s of sorted) { if (picks.every(p => Math.abs(p.bpm - s.bpm) > 6)) picks.push(s); if (picks.length === 3) break }
  const top = picks[0]; if (!top || !(top.score > 0)) return { ok: false, error: 'no clear beat found' }
  const round = (v) => Math.round(v * 10) / 10, alt = []
  for (const p of picks.slice(1)) alt.push({ bpm: round(p.bpm), note: 'another strong tempo' })
  if (top.bpm / 2 >= 40) alt.push({ bpm: round(top.bpm / 2), note: 'half time' })
  if (top.bpm * 2 <= 260) alt.push({ bpm: round(top.bpm * 2), note: 'double time' })
  const conf = Math.max(0, Math.min(1, (top.score - avg) / (top.score || 1)))
  return { ok: true, bpm: round(top.bpm), alternatives: alt, firstBeat: firstBeat(env, rate, top.bpm), confidence: Math.round(conf * 100) / 100 }
}
/** The playlist line to paste: { file, bpm, firstBeat }. */
export function entry (file, result) {
  const f = String(file == null ? '' : file).replace(/[^\w .\-/]/g, '').slice(0, 120)
  return JSON.stringify({ file: f, bpm: result && fin(result.bpm) ? result.bpm : null, firstBeat: result && fin(result.firstBeat) ? result.firstBeat : 0 })
}
