import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')
const src = (f) => fs.readFileSync(path.join(root, f), 'utf8')

test('the Collide ribbon button sends the toggle event', () => {
  const s = src('ui/OmniRibbon.js')
  assert.match(s, /b\('collide-toggle'[^\n]*omni:collision-toggle/)
})
test('the container service handles the toggle and uses the settings module', () => {
  const s = src('systems/OmniContainers.js')
  assert.match(s, /on\('omni:collision-toggle'/)
  assert.match(s, /from '\.\.\/utils\/OmniCollisionSettings\.js'/)
  assert.match(s, /this\._loadCollision\(\)/)
  assert.doesNotMatch(s, /localStorage/)
})
test('the settings module keeps the defaults for missing, blocked or bad storage, and range-checks', async () => {
  const M = await import('../utils/OmniCollisionSettings.js')
  const keep = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  const put = (v) => Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: v })
  try {
    put(undefined); assert.deepEqual(M.loadCollision(), { on: true, radius: 0.6 })
    put({ getItem () { throw new Error('blocked') }, setItem () { throw new Error('blocked') } }); assert.deepEqual(M.loadCollision(), { on: true, radius: 0.6 }); M.saveCollision({ on: false, radius: 1 })
    const mem = new Map(); put({ getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v) })
    M.saveCollision({ on: false, radius: 1.2 }); assert.deepEqual(M.loadCollision(), { on: false, radius: 1.2 })
    mem.set(M.STORE_KEY, '{bad'); assert.deepEqual(M.loadCollision(), { on: true, radius: 0.6 })
    mem.set(M.STORE_KEY, JSON.stringify({ on: 'yes', radius: 99 })); assert.deepEqual(M.loadCollision(), { on: true, radius: 0.6 })
    mem.set(M.STORE_KEY, JSON.stringify({ on: false, radius: 0.05 })); assert.deepEqual(M.loadCollision(), { on: false, radius: 0.6 })
  } finally { if (keep) Object.defineProperty(globalThis, 'localStorage', keep); else delete globalThis.localStorage }
})

test('a blocked camera keeps its view direction and roll (V311)', () => {
  const s = src('systems/OmniContainers.js')
  assert.match(s, /cam\.quaternion\.copy\(keepQ\)/)
  assert.match(s, /cam\.up\.copy\(keepUp\)/)
  assert.match(s, /this\._lastQ\.copy\(cam\.quaternion\)/)
})
