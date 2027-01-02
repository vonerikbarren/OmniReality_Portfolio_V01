/**
 * utils/OmniSummonModel.js (V344) - the node summon, pure.
 *
 * When a node is made it is summoned in three parts: (1) the wireframe draws itself in, (2) little data streams fly in toward the wireframe,
 * (3) the node materializes (a scan ring sweeps up it while it fades in from a bright flash). Sound effects will hook onto the stage events later.
 * This file only gives numbers for a progress value 0..1: how much of each part is done, where the streams are, where the scan ring is.
 * Nothing here touches three.js or the page; systems/OmniSummon.js draws it.
 */
import { makeRng } from './OmniAtriumModel.js'

export const MODES = Object.freeze(['full', 'simple', 'off'])
export const LIMITS = Object.freeze({ min: 0.8, max: 6, seconds: 2.4, active: 8, queue: 40, streams: 48, wireVerts: 6000, meshes: 20, simpleSeconds: 0.35 })
/** When each part runs, as a share of the whole summon: [start, end]. */
export const PHASES = Object.freeze({ wire: [0, 0.45], stream: [0.2, 0.7], material: [0.55, 1] })
export const STAGES = Object.freeze(['wire', 'stream', 'materialize', 'done'])

const fin = (n, d = 0) => (Number.isFinite(n) ? n : d)
export const clamp01 = (n) => Math.min(1, Math.max(0, fin(n, 0)))
const ease = (t) => 1 - Math.pow(1 - clamp01(t), 3)
const part = (p, [a, b]) => clamp01((p - a) / (b - a))
export const clampSeconds = (s) => { const n = typeof s === 'string' && s.trim() !== '' ? Number(s) : s; return typeof n === 'number' && Number.isFinite(n) ? Math.min(LIMITS.max, Math.max(LIMITS.min, n)) : LIMITS.seconds }
/** { mode, seconds } from anything saved. */
export const normalizeSaved = (x) => { const o = x && typeof x === 'object' ? x : {}; return { mode: MODES.includes(o.mode) ? o.mode : 'full', seconds: clampSeconds(o.seconds) } }

/** How far along each part is for progress p: wire 0..1 (how much of the wireframe is drawn), stream 0..1, material 0..1, wireAlpha (the wireframe fades out at the end). */
export function phaseOf (p) {
  const q = clamp01(p), m = part(q, PHASES.material)
  return { p: q, wire: ease(part(q, PHASES.wire)), stream: part(q, PHASES.stream), material: ease(m), wireAlpha: q < 0.8 ? 1 : q >= 1 ? 0 : clamp01(1 - (q - 0.8) / 0.2), flash: (1 - ease(m)) * 0.6, scan: m > 0 && m < 1 ? Math.sin(Math.PI * m) : 0 }
}
/** The part that is running now (for sound and event hooks): the latest one that has begun. */
export function stageOf (p) { const q = clamp01(p); return q >= 1 ? 'done' : q >= PHASES.material[0] ? 'materialize' : q >= PHASES.stream[0] ? 'stream' : 'wire' }
/** How many line vertices to draw of `total` (always an even number: lines come in pairs). */
export function wireCount (total, wire) { const t = Math.max(0, Math.floor(fin(total, 0))), n = Math.floor(t * clamp01(wire)); return Math.min(t - (t % 2), n - (n % 2)) }
/** Height of the scan ring between the bottom and top of the node for the material progress. */
export const scanY = (minY, maxY, material) => fin(minY, 0) + (fin(maxY, 0) - fin(minY, 0)) * clamp01(material)

/**
 * Where the data streams are: n points, each flying from a shell 2.2 out (unit scale) to one of the targets (points of the wireframe, unit scale),
 * curving a little as they go. Deterministic for a seed. Returns a flat array [x, y, z, ...] of length 3n (empty when there are no targets).
 */
export function streamPositions (n, seed, targets, stream) {
  const count = Math.max(0, Math.min(LIMITS.streams, Math.floor(fin(n, 0)))), T = Array.isArray(targets) ? targets.filter(t => Array.isArray(t) && t.length === 3 && t.every(Number.isFinite)) : []
  if (!count || !T.length) return []
  const rng = makeRng(Math.floor(fin(seed, 1)) >>> 0), s = ease(stream), out = []
  for (let i = 0; i < count; i++) {
    const u = rng() * 2 - 1, a = rng() * Math.PI * 2, r = Math.sqrt(1 - u * u), start = [r * Math.cos(a) * 2.2, u * 2.2, r * Math.sin(a) * 2.2], to = T[i % T.length], swirl = Math.sin(s * Math.PI) * 0.25
    out.push(start[0] + (to[0] - start[0]) * s + Math.cos(a + 1.3) * swirl, start[1] + (to[1] - start[1]) * s, start[2] + (to[2] - start[2]) * s + Math.sin(a + 1.3) * swirl)
  }
  return out
}
/** Can another summon start now? Up to 8 at once; the rest wait in a queue of up to 40; past that they are shown at once. */
export const slot = (active, queued) => (active < LIMITS.active ? 'start' : queued < LIMITS.queue ? 'wait' : 'skip')
