// V318: the in-app guide must be current. It was found stale in V317: the bundled data held 23 pages while the folder held 88,
// and Getting Started still said V188. These checks stop that happening again.
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import { ROOT } from './helpers.mjs'

const dir = path.join(ROOT, 'docs/user-guide')
const pages = fs.readdirSync(dir).filter(f => /^\d\d_.*\.md$/.test(f))

test('the bundled guide data matches the markdown pages (run: node tools/build-docs-data.mjs)', () => {
  const out = execFileSync('node', [path.join(ROOT, 'tools/build-docs-data.mjs'), '--check'], { cwd: ROOT }).toString()
  assert.match(out, /up to date/)
})

test('every guide page (except page 00) is linked from the guide index', () => {
  const readme = fs.readFileSync(path.join(dir, 'README.md'), 'utf8')
  const missing = pages.filter(f => !f.startsWith('00_') && !readme.includes('(' + f + ')'))
  assert.deepEqual(missing, [])
})

test('Getting Started and the index name the current build, not an old one', () => {
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8')
  const v = /OmniOS_sandbox_A00_V(\d+)<\/div>/.exec(html)[1]
  for (const f of ['01_Getting_Started.md', 'README.md']) {
    const t = fs.readFileSync(path.join(dir, f), 'utf8')
    const m = /Applies to: V(\d+)/.exec(t)
    assert.ok(m, f + ' has an Applies to line')
    assert.ok(Number(v) - Number(m[1]) <= 3, f + ' says V' + m[1] + ' but the build is V' + v)
  }
})

test('Getting Started describes the real opening (key ring, landing tour, nine ribbon tabs)', () => {
  const t = fs.readFileSync(path.join(dir, '01_Getting_Started.md'), 'utf8')
  for (const w of ['key ring', 'Landing tour', '?gate=off', '?tour=off', 'Time & Value', 'Export scene']) assert.ok(t.includes(w), 'missing: ' + w)
  assert.ok(!/boot screen is black/.test(t))
})
