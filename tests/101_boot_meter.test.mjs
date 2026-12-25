// V320: the percentage on the opening screen's loading bar is real progress (files arrived, then start-up stages), it only goes up,
// and it is never a timer.
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import vm from 'node:vm'
import { ROOT } from './helpers.mjs'

const SRC = fs.readFileSync(path.join(ROOT, 'boot/OmniBootMeter.js'), 'utf8')

function rig ({ js = 0, other = 0, stored = null } = {}) {
  const timers = []; const store = new Map(); if (stored != null) store.set('omni:boot-modules:v1', String(stored))
  const attrs = {}; const track = { setAttribute: (k, v) => { attrs[k] = v } }
  const bar = { style: {}, parentNode: track }; const pct = { textContent: '' }
  const res = { js, other }
  const win = {}
  const ctx = { window: win,
    document: { getElementById: (id) => ({ 'boot-progress-bar': bar, 'boot-percent': pct })[id] ?? null },
    performance: { getEntriesByType: () => [...Array.from({ length: res.js }, (_, i) => ({ name: 'http://x/f' + i + '.js?v=1' })), ...Array.from({ length: res.other }, (_, i) => ({ name: 'http://x/i' + i + '.png' }))] },
    localStorage: { getItem: (k) => store.has(k) ? store.get(k) : null, setItem: (k, v) => store.set(k, v) },
    setTimeout: (fn) => { timers.push(fn); return timers.length }, parseInt, Math, String }
  vm.runInNewContext(SRC, ctx)
  const run = (n = 40) => { for (let i = 0; i < n && timers.length; i++) timers.shift()() }
  return { win, bar, pct, attrs, store, res, run, shown: () => win.__omniBoot.percent() }
}

test('starts at 0 % and shows it', () => {
  const r = rig(); assert.equal(r.shown(), 0); assert.equal(r.pct.textContent, '0%'); assert.equal(r.bar.style.width, '0%')
})

test('files arriving move it up, in proportion to what the last visit needed', () => {
  const r = rig({ js: 50, stored: 100 }); r.run(); assert.equal(r.shown(), 42)           // 50 / 100 * 85
  r.res.js = 100; r.run(); assert.equal(r.shown(), 85)
  assert.equal(r.pct.textContent, '85%'); assert.equal(r.bar.style.width, '85%'); assert.equal(r.attrs['aria-valuenow'], '85')
})

test('it never passes 85 % on files alone, however many arrive', () => {
  const r = rig({ js: 5000, stored: 100 }); r.run(100); assert.equal(r.shown(), 85)
})

test('only JavaScript files count', () => {
  const r = rig({ js: 0, other: 400, stored: 100 }); r.run(); assert.equal(r.shown(), 0)
})

test('the first visit uses an estimate (250 files)', () => {
  const r = rig({ js: 125 }); r.run(); assert.equal(r.shown(), 42)
})

test('stages: main.js running 92, modules registered 97, ready 100 (and the file count is stored for next time)', () => {
  const r = rig({ js: 260, stored: 250 }); r.run()
  r.win.__omniBoot.stage(1); r.run(); assert.equal(r.shown(), 92)
  r.win.__omniBoot.stage(2); r.run(); assert.equal(r.shown(), 97)
  r.win.__omniBoot.stage(3); assert.equal(r.shown(), 100); assert.equal(r.pct.textContent, '100%'); assert.equal(r.store.get('omni:boot-modules:v1'), '260')
})

test('it only goes up: a lower file count or an earlier stage never moves it back', () => {
  const r = rig({ js: 100, stored: 100 }); r.run(); assert.equal(r.shown(), 85)
  r.res.js = 10; r.run(); assert.equal(r.shown(), 85)
  r.win.__omniBoot.stage(2); r.run(); assert.equal(r.shown(), 97)
  r.win.__omniBoot.stage(1); r.run(); assert.equal(r.shown(), 97)
})

test('with nothing arriving it stays put (no timer pushes it forward)', () => {
  const r = rig({ js: 0, stored: 100 }); r.run(200); assert.equal(r.shown(), 0)
})

test('a silly stored value is ignored', () => {
  const r = rig({ js: 125, stored: 'banana' }); r.run(); assert.equal(r.shown(), 42)
  const r2 = rig({ js: 125, stored: 9 }); r2.run(); assert.equal(r2.shown(), 42)
})

test('the page and main.js are wired to it', () => {
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8'); const main = fs.readFileSync(path.join(ROOT, 'main.js'), 'utf8')
  assert.match(html, /id="boot-percent"/); assert.match(html, /role="progressbar"/)
  assert.ok(html.indexOf('boot/OmniBootMeter.js') > 0 && html.indexOf('boot/OmniBootMeter.js') < html.indexOf('src="./main.js"'))
  assert.ok(!/transition: width 14s/.test(html), 'the 14 second fake trickle is gone')
  assert.ok(!/style\.width = '90%'/.test(html))
  for (const n of [1, 2, 3]) assert.match(main, new RegExp('__omniBoot\\?\\.stage\\?\\.\\(' + n + '\\)'))
  assert.ok(main.indexOf('stage?.(2)') < main.indexOf('base.start()') && main.indexOf('base.start()') < main.indexOf('stage?.(3)'))
})
