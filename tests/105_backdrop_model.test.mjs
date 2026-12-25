// V323: the opening screen's ambient backdrops: one recipe per space, pale enough for the black wordmark, blendable, deterministic,
// and the renderer in boot/OmniStarBoot.js is wired to the model with its own import (a failure must not take the spaces down).
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { ROOT } from './helpers.mjs'
import * as M from '../utils/OmniBackdropModel.js'
import { SPACE_IDS } from '../utils/OmniSpaces.js'

test('every space has a recipe, and no recipe is left over', () => {
  assert.deepEqual([...M.RECIPE_IDS].sort(), [...SPACE_IDS].sort())
  assert.equal(SPACE_IDS.length, 12)
})

test('every recipe is finite, pale and inside the limits', () => {
  for (const id of M.RECIPE_IDS) assert.deepEqual(M.checkRecipe(M.recipeFor(id)), [], id)
})

test('the black wordmark stays readable: the base tint is light and the grey bands are faint', () => {
  for (const id of M.RECIPE_IDS) {
    const r = M.recipeFor(id), lum = (0.2126 * r.r + 0.7152 * r.g + 0.0722 * r.b) / 255
    assert.ok(lum > 0.9, id + ' tint ' + lum)
    // the darkest the band can make the page: grey 118 at the band alpha over the tint
    const worst = r.r * (1 - r.bands) + 118 * r.bands
    assert.ok(worst > 200, id + ' band ' + worst)
  }
})

test('the recipes are different from one another', () => {
  const sig = new Set(M.RECIPE_IDS.map(id => JSON.stringify(M.recipeFor(id))))
  assert.equal(sig.size, M.RECIPE_IDS.length)
})

test('an unknown id falls back to the base look', () => {
  assert.deepEqual(M.checkRecipe(M.recipeFor('nope')), [])
})

test('mixRecipes: 0 is a, 1 is b, halfway is between, and bad u is treated as 0', () => {
  const a = M.recipeFor('planck'), b = M.recipeFor('terrestrial'), o = {}
  M.mixRecipes(a, b, 0, o); for (const k of M.BACKDROP_KEYS) assert.equal(o[k], a[k])
  M.mixRecipes(a, b, 1, o); for (const k of M.BACKDROP_KEYS) assert.equal(o[k], b[k])
  M.mixRecipes(a, b, 0.5, o); for (const k of M.BACKDROP_KEYS) assert.ok(Math.abs(o[k] - (a[k] + b[k]) / 2) < 1e-9)
  M.mixRecipes(a, b, NaN, o); assert.equal(o.glow, a.glow)
  M.mixRecipes(a, b, 7, o); assert.equal(o.glow, b.glow)
  for (const u of [0.1, 0.3, 0.77]) assert.deepEqual(M.checkRecipe(M.mixRecipes(a, b, u, {})), [])   // a blend of safe recipes is safe
})

test('recipeForPlan: a still plan is its space, a moving plan blends a to b', () => {
  assert.equal(M.recipeForPlan({ a: 'atomic', b: 'atomic', u: 0, moving: false }, {}).round, M.recipeFor('atomic').round)
  const half = M.recipeForPlan({ a: 'atomic', b: 'planetary', u: 0.5, moving: true }, {})
  assert.ok(Math.abs(half.round - (M.recipeFor('atomic').round + M.recipeFor('planetary').round) / 2) < 1e-9)
  assert.deepEqual(M.checkRecipe(M.recipeForPlan(null, {})), [])
})

test('parallax: far layers barely move, near layers move most, the sign opposes the viewer, and depth is capped', () => {
  const far = M.parallaxOffset(0, 1, 1, 0.08, {}), near = M.parallaxOffset(1, 1, 1, 0.08, {})
  assert.ok(Math.abs(near.x) > Math.abs(far.x) * 4)
  assert.ok(near.x < 0 && near.y < 0)
  assert.ok(Math.abs(near.y) < Math.abs(near.x))                          // less up and down than sideways
  assert.equal(M.parallaxOffset(1, 0, 0, 0.08, {}).x, -0)                 // at rest, nothing moves
  assert.ok(Math.abs(M.parallaxOffset(1, 1, 0, 9, {}).x) <= M.LIMITS.depthMax + 1e-12)
  assert.ok(Math.abs(M.parallaxOffset(1, 50, 0, 0.08, {}).x) <= 0.08 + 1e-12)   // the viewer position is clamped
  assert.equal(M.parallaxOffset(NaN, NaN, NaN, NaN, {}).x, -0)
})

test('idleSway stays in -1..1 and moves slowly', () => {
  let maxStep = 0, prev = M.idleSway(0, {}).x
  for (let t = 0.1; t < 120; t += 0.1) { const s = M.idleSway(t, {}); assert.ok(Math.abs(s.x) <= 1 && Math.abs(s.y) <= 1); maxStep = Math.max(maxStep, Math.abs(s.x - prev)); prev = s.x }
  assert.ok(maxStep < 0.05)
})

test('rungState: z wraps in 0..1, perspective bunches rungs near the horizon, the ends fade', () => {
  const o = {}
  for (let k = 0; k < 9; k++) for (const ph of [0, 0.2, 0.5, 0.99, 1.3, -0.4]) { M.rungState(k, 9, ph, o); assert.ok(o.z >= 0 && o.z < 1 && o.fade >= 0 && o.fade <= 1) }
  M.rungState(0, 10, 0.5, o); assert.ok(Math.abs(o.scale - 0.25) < 1e-9)
  M.rungState(0, 10, 0.005, o); assert.ok(o.fade < 0.1)
  M.rungState(0, 10, 0.995, o); assert.ok(o.fade < 0.1)
})

test('speckSeed is deterministic and inside the unit cube', () => {
  for (let i = 0; i < 80; i++) { const a = M.speckSeed(i, {}), b = M.speckSeed(i, {}); assert.deepEqual(a, b); for (const k of ['x', 'y', 'z']) assert.ok(a[k] >= 0 && a[k] < 1) }
  assert.notDeepEqual(M.speckSeed(1, {}), M.speckSeed(2, {}))
})

test('checkRecipe catches a dark, loud or broken recipe', () => {
  const ok = M.recipeFor('atomic')
  assert.ok(M.checkRecipe({ ...ok, r: 120 }).length)
  assert.ok(M.checkRecipe({ ...ok, bands: 0.6 }).length)
  assert.ok(M.checkRecipe({ ...ok, depth: 0.5 }).length)
  assert.ok(M.checkRecipe({ ...ok, glow: NaN }).length)
})

test('model purity and no emoji-range characters', () => {
  const src = fs.readFileSync(path.join(ROOT, 'utils/OmniBackdropModel.js'), 'utf8')
  const code = src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '')
  assert.doesNotMatch(code, /document\.|window\.|localStorage|Math\.random|Date\.now|performance|import |THREE/)
  assert.doesNotMatch(src, /[\u{1F000}-\u{1FFFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}]/u)
})

test('the renderer is wired: its own import, parallax from the pointer, calm mode, light looks only, fades on Enter', () => {
  const boot = fs.readFileSync(path.join(ROOT, 'boot/OmniStarBoot.js'), 'utf8'), html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8')
  assert.match(boot, /import\(moduleUrl\('\.\.\/utils\/OmniBackdropModel\.js'\)\)\.then\(function \(m\) \{ BD = m; createBackdrop\(\) \}\)\.catch\(/)
  assert.doesNotMatch(boot, /Promise\.all\(\[[^\]]*OmniBackdropModel/)       // not part of the spaces import: a failure must not take them down
  assert.match(boot, /drawBackdrop\(dt, plan, calm\)/)
  assert.match(boot, /bdTx = Math\.max\(-1, Math\.min\(1, e\.clientX/)
  assert.match(boot, /if \(calm\) \{ tx = 0; ty = 0 \}/)
  assert.match(boot, /boot\.classList\.contains\('boot-dark'\)\) return/)
  assert.match(html, /#omni-boot\.boot-entering > #boot-backdrop/)
  assert.match(html, /#omni-boot\.boot-dark > #boot-backdrop \{ display: none; \}/)
  assert.doesNotMatch(boot, /[\u{1F000}-\u{1FFFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}]/u)
})
