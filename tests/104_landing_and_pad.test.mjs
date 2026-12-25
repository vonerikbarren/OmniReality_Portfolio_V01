// V322: the bottom-left pad opens only its own pad, nothing opens by itself on landing, and the white opening look has its wallpaper.
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'); const src = (f) => fs.readFileSync(path.join(root, f), 'utf8')

test('no hand has a global pad toggle: each pad button opens only its own pad', () => {
  const hand = src('ui/Hand.js')
  assert.doesNotMatch(hand, /padIsGlobalToggle\s*:\s*true/)
  assert.match(hand, /padFunction\s*:\s*'Movement pad \(this hand only\)'/)
  assert.match(hand, /omni:pad-toggle/)   // the per-hand path is still there
})

test('the ribbon LH + RH button still toggles both pads together', () => {
  const rib = src('ui/OmniRibbon.js')
  assert.match(rib, /pads-all/)
  assert.match(rib, /omni:pads-global/)
})

test('landing opens no window unless the user opted in', () => {
  const m = src('main.js')
  const i = m.indexOf("omni:user-landed', { detail"); assert.ok(i > 0)
  const block = m.slice(i, i + 2600)
  assert.match(block, /omni:windows-on-landing/)
  assert.match(block, /optIn\('omni:keys-on-landing'\)/)
  assert.doesNotMatch(block, /keysOnLanding\s*=\s*true/)
  // every openFromSide / open call in the landing block sits behind the opt-in flag
  assert.match(block, /if \(!isEmbedded && allWindows\) \{ omniBrowserWindow1\.openFromSide\(\); omniBrowserProperties\.openFromSide\(\) \}/)
  assert.match(block, /if \(!isEmbedded && \(allWindows \|\| optIn\('omni:keys-on-landing'\)\) && !omniKeys\._isOpen\) omniKeys\.open\(\)/)
})

test('the opening backdrop is drawn (V323), the V322 JPG wallpaper is gone, and dark looks drop the backdrop', () => {
  const html = src('index.html'); const boot = src('boot/OmniStarBoot.js')
  assert.doesNotMatch(html, /cyberRoomWhite/)
  assert.ok(!fs.existsSync(path.join(root, 'assets/images/cyberRoomWhite.jpg')))
  assert.match(html, /#omni-boot > #boot-backdrop/)
  assert.match(boot, /classList\.toggle\('boot-dark', lum\(INTRO\.bg\) <= 0\.5\)/)
})
