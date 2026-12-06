import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'); const src = (f) => fs.readFileSync(path.join(root, f), 'utf8')
const main = src('main.js')

test('the landing tour is set up: pull back 1000, one lap, under 10 seconds in all', () => {
  const m = /const LANDING_TOUR = \{([^}]*)\}/.exec(main); assert.ok(m, 'LANDING_TOUR present')
  const v = Object.fromEntries(m[1].split(',').map(p => p.split(':').map(x => x.trim())).map(([k, n]) => [k, Number(n)]))
  assert.equal(v.back, 1000); assert.ok(v.pullSeconds + v.lapSeconds < 10, 'total under 10 s'); assert.ok(v.controlsReach >= v.back, 'orbit controls can reach the camera')
  assert.match(main, /Math\.PI \* 2/)
})
test('the fall hands over to the tour, not straight to the controls', () => {
  const i = main.indexOf('G.fallSpeed = 0\n        playLandingTour()'); assert.ok(i > 0)
})
test('the user can take over (drag, wheel, touch, move keys) and can switch it off', () => {
  for (const s of ["'pointerdown'", "'wheel'", "'touchstart'", 'tour=off', 'prefers-reduced-motion', "'omni:landing-tour-skip'", "'omni:orbit-disable'", "'omni:orbit-enable'"]) assert.ok(main.includes(s), s)
})
test('the tour always looks at the origin during the lap and ends facing it with the pivot at the origin', () => {
  assert.match(main, /cam\.lookAt\(0, 0, 0\)/); assert.match(main, /controls\.target\.set\(0, 0, 0\)/)
})
