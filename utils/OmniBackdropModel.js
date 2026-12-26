/**
 * utils/OmniBackdropModel.js - the ambient backdrops of the opening screen (V323). Pure: no DOM, no Three, no clock, no randomness.
 *
 * A backdrop is a quiet, pale, layered "waiting room" behind the logo: a far glow, floor and ceiling bands, rungs of light that run toward
 * a vanishing point (and a faint reflection of them), and a few drifting specks. Each layer sits at a depth, and depth decides how far
 * the layer slides when the viewer moves: that is the parallax.
 *
 * Every one of the twelve spaces (utils/OmniSpaces.js) has a RECIPE: a flat object of numbers. Numbers only, so two recipes can be blended
 * while the opening zooms from one space to the next. boot/OmniStarBoot.js draws whatever recipe this file hands it.
 *
 * Legibility rule (tested): the backdrop stays light and low in contrast so the black wordmark and the loading bar always read on it.
 */

export const BACKDROP_KEYS = Object.freeze([
  'r', 'g', 'b',      // base tint, 0..255 (always pale)
  'glow',             // far glow around the vanishing point, 0..1
  'bands',            // floor and ceiling bands, 0..1
  'horizon',          // where the vanishing point sits, fraction of the height (0.5 = middle)
  'gap',              // clear strip of light around the horizon, fraction of the height
  'mirror',           // strength of the reflection below the horizon, 0..1
  'rungs',            // how many rungs of light, 0..14
  'spread',           // how wide the rungs open toward the viewer, 0.2..1.4
  'round',            // 0 = angular zigzag rungs, 1 = round rings
  'rungAlpha',        // brightness of the rungs, 0..1
  'specks',           // how many drifting specks, 0..80
  'speckSize',        // speck radius in low-resolution pixels, 0.5..3
  'speed',            // how fast the rungs travel toward the viewer (rungs per second), 0..0.4
  'depth'             // parallax strength, 0..1 (fraction of the width the nearest layer may slide)
])

export const LIMITS = Object.freeze({
  rgbMin: 224,            // every colour channel of the tint is at least this: the backdrop is pale
  glowMax: 0.6, bandsMax: 0.36, mirrorMax: 0.8, rungAlphaMax: 0.9,
  depthMax: 0.12,         // parallax never slides a layer more than 12 percent of the width
  specksMax: 80, rungsMax: 14
})

// the base the corridor of the first picture gave: pale grey bands, a bright horizon strip, white rungs, a reflection
const BASE = Object.freeze({
  r: 244, g: 244, b: 245, glow: 0.42, bands: 0.29, horizon: 0.47, gap: 0.07, mirror: 0.55,
  rungs: 9, spread: 1.0, round: 0, rungAlpha: 0.75, specks: 14, speckSize: 1.2, speed: 0.06, depth: 0.06
})

const mk = (o) => Object.freeze({ ...BASE, ...o })

/** One recipe per space. Small changes of tint, geometry and tempo: each space has its own mood but the family look is the same. */
export const RECIPES = Object.freeze({
  planck:        mk({ r: 243, g: 243, b: 247, glow: 0.45, bands: 0.11, rungs: 0, specks: 70, speckSize: 0.8, speed: 0.02, depth: 0.09, mirror: 0.3 }),
  subatomic:     mk({ r: 245, g: 242, b: 247, glow: 0.4, bands: 0.14, rungs: 3, spread: 0.7, round: 0.2, specks: 48, speckSize: 1.0, speed: 0.05, depth: 0.08 }),
  atomic:        mk({ r: 242, g: 244, b: 248, glow: 0.38, bands: 0.13, rungs: 7, spread: 0.8, round: 1, rungAlpha: 0.7, specks: 26, speed: 0.04, depth: 0.07 }),
  molecular:     mk({ r: 243, g: 246, b: 247, glow: 0.3, bands: 0.18, rungs: 8, spread: 0.9, round: 0.7, rungAlpha: 0.65, specks: 30, speckSize: 1.4, speed: 0.05 }),
  cellular:      mk({ r: 246, g: 245, b: 243, glow: 0.34, bands: 0.22, horizon: 0.5, gap: 0.05, rungs: 6, spread: 0.85, round: 0.9, rungAlpha: 0.6, specks: 22, speckSize: 1.8, speed: 0.035, mirror: 0.4 }),
  tissue:        mk({ r: 247, g: 244, b: 243, glow: 0.3, bands: 0.25, rungs: 10, spread: 0.95, round: 0.5, specks: 18, speckSize: 1.6, speed: 0.045 }),
  terrestrial:   mk({ r: 244, g: 246, b: 244, glow: 0.28, bands: 0.34, horizon: 0.52, gap: 0.09, rungs: 8, spread: 1.2, round: 0, rungAlpha: 0.6, specks: 8, speed: 0.07, mirror: 0.65 }),
  planetary:     mk({ r: 243, g: 244, b: 248, glow: 0.4, bands: 0.22, horizon: 0.5, rungs: 5, spread: 1.1, round: 1, rungAlpha: 0.55, specks: 16, speed: 0.03, depth: 0.07 }),
  stellar:       mk({ r: 246, g: 244, b: 240, glow: 0.5, bands: 0.14, rungs: 4, spread: 0.9, round: 0.8, rungAlpha: 0.6, specks: 34, speckSize: 1.0, speed: 0.025, depth: 0.08 }),
  galactic:      mk({ r: 244, g: 243, b: 248, glow: 0.42, bands: 0.18, rungs: 11, spread: 1.05, round: 0.3, specks: 44, speed: 0.05, depth: 0.08 }),
  intergalactic: mk({ r: 243, g: 245, b: 248, glow: 0.3, bands: 0.16, rungs: 12, spread: 1.3, round: 0, rungAlpha: 0.5, specks: 30, speckSize: 0.9, speed: 0.04, depth: 0.1 }),
  universal:     mk({ r: 245, g: 245, b: 245, glow: 0.46, bands: 0.09, rungs: 2, spread: 0.6, round: 0.5, rungAlpha: 0.45, specks: 60, speckSize: 0.8, speed: 0.015, depth: 0.1, mirror: 0.3 })
})

export const RECIPE_IDS = Object.freeze(Object.keys(RECIPES))

/** The recipe of a space; an unknown id falls back to the base look. */
export function recipeFor (id) { return RECIPES[id] || BASE }

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v)
const lerp = (a, b, u) => a + (b - a) * u

/** Blend two recipes into `out` (a plain object, reused by the caller). u is 0..1, 0 = a. Returns out. */
export function mixRecipes (a, b, u, out) {
  const t = Number.isFinite(u) ? clamp(u, 0, 1) : 0
  const o = out || {}
  for (let i = 0; i < BACKDROP_KEYS.length; i++) { const k = BACKDROP_KEYS[i]; o[k] = lerp(a[k], b[k], t) }
  return o
}

/** The recipe to draw for a plan from utils/OmniSpaces.js rotationPlan(): space a, or a blend of a and b during a zoom. */
export function recipeForPlan (plan, out) {
  if (!plan) return mixRecipes(BASE, BASE, 0, out)
  const a = recipeFor(plan.a)
  if (!plan.moving) return mixRecipes(a, a, 0, out)
  return mixRecipes(a, recipeFor(plan.b), plan.u, out)
}

/**
 * How far a layer slides, as a fraction of the screen width, when the viewer is at (px, py) in -1..1.
 * `layer` is 0 for the farthest layer and 1 for the nearest. Far layers barely move, near layers move most (parallax).
 * Writes { x, y } into out (y moves a third as much as x, so the room feels wide rather than seasick).
 */
export function parallaxOffset (layer, px, py, depth, out) {
  const o = out || { x: 0, y: 0 }
  const L = clamp(Number.isFinite(layer) ? layer : 0, 0, 1)
  const d = clamp(Number.isFinite(depth) ? depth : 0, 0, LIMITS.depthMax)
  const k = d * (0.15 + 0.85 * L * L)
  const X = Number.isFinite(px) ? clamp(px, -1, 1) : 0, Y = Number.isFinite(py) ? clamp(py, -1, 1) : 0
  o.x = -X * k
  o.y = -Y * k * 0.33
  return o
}

/** The slow idle sway used when nobody is moving the pointer: a small figure-of-eight, seconds in, -1..1 on both axes. */
export function idleSway (tSec, out) {
  const o = out || { x: 0, y: 0 }
  const t = Number.isFinite(tSec) ? tSec : 0
  o.x = Math.sin(t * 0.21) * 0.6
  o.y = Math.sin(t * 0.42 + 0.7) * 0.4
  return o
}

/**
 * Where rung k of n sits. `phase` is the travel (0..1 then wraps), so the rungs glide toward the viewer and the nearest one fades out as a
 * new far one fades in. Returns { z, near } where z is 0 (at the vanishing point) .. 1 (at the viewer) and near is the same as a perspective
 * weight (rungs bunch up toward the vanishing point: z is squared-ish), plus fade 0..1.
 */
export function rungState (k, n, phase, out) {
  const o = out || { z: 0, scale: 0, fade: 0 }
  const cnt = Math.max(1, n | 0)
  let f = ((k / cnt) + (Number.isFinite(phase) ? phase : 0)) % 1; if (f < 0) f += 1
  o.z = f
  o.scale = f * f                    // perspective: rungs bunch up near the vanishing point
  o.fade = Math.min(1, f / 0.12) * Math.min(1, (1 - f) / 0.2)
  return o
}

/** A cheap, fixed scatter for the specks (no Math.random): the same speck i is always in the same place. Returns { x, y, z } in 0..1. */
export function speckSeed (i, out) {
  const o = out || { x: 0, y: 0, z: 0 }
  const h = (k) => { const s = Math.sin(i * 127.1 + k * 311.7 + 1.3) * 43758.5453123; return s - Math.floor(s) }
  o.x = h(1); o.y = h(2); o.z = h(3)
  return o
}

/** A recipe is safe if every number is finite and inside LIMITS: used by tests, and by anything that builds a custom recipe. */
export function checkRecipe (r) {
  const problems = []
  for (const k of BACKDROP_KEYS) if (!Number.isFinite(r[k])) problems.push(k + ' is not a number')
  if (problems.length) return problems
  for (const k of ['r', 'g', 'b']) if (r[k] < LIMITS.rgbMin || r[k] > 255) problems.push(k + ' is not pale')
  if (r.glow < 0 || r.glow > LIMITS.glowMax) problems.push('glow out of range')
  if (r.bands < 0 || r.bands > LIMITS.bandsMax) problems.push('bands out of range')
  if (r.mirror < 0 || r.mirror > LIMITS.mirrorMax) problems.push('mirror out of range')
  if (r.rungAlpha < 0 || r.rungAlpha > LIMITS.rungAlphaMax) problems.push('rungAlpha out of range')
  if (r.depth < 0 || r.depth > LIMITS.depthMax) problems.push('depth out of range')
  if (r.specks < 0 || r.specks > LIMITS.specksMax) problems.push('specks out of range')
  if (r.rungs < 0 || r.rungs > LIMITS.rungsMax) problems.push('rungs out of range')
  if (r.horizon < 0.3 || r.horizon > 0.7) problems.push('horizon out of range')
  if (r.round < 0 || r.round > 1) problems.push('round out of range')
  return problems
}
