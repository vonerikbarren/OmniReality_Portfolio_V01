import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')
const src = (f) => fs.readFileSync(path.join(root, f), 'utf8')
const strip = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '')
test('the Storefront kind is wired in every place an extra kind needs', () => {
  const k = src('utils/OmniExtraKinds.js')
  for (const needle of ['KIND_STOREFRONT =', 'GEO_STOREFRONT =', 'storefronts: null', 'buildStorefrontMesh', 'releaseStorefrontMesh', 'sanitizeFront', 'KIND_CONTAINER, KIND_STOREFRONT', 'd.nodeKind === KIND_STOREFRONT']) assert.ok(k.includes(needle), needle)
  assert.ok(src('utils/OmniScanModel.js').includes('storefrontNode'))
  const i = src('ui/OmniExtraKindInspector.js'); assert.ok(i.includes('storefrontKindBlockHTML') && i.includes('wireStorefrontKindBlock'))
  assert.ok(src('ui/OmniRemixModules.js').includes('new OmniStorefronts('))
  assert.ok(src('ui/OmniRibbon.js').includes('omni:storefront-create'))
  const p = src('ui/OmniDrawModePicker.js'); assert.ok(p.includes('data-mode="storefront"') && p.includes("'storefront'") && p.includes('omni:storefront-create'))
  const c = src('systems/OmniLangCommands.js'); for (const a of ['create', 'set', 'open', 'leave', 'look', 'place', 'stores', 'mall', 'unmall', 'budget', 'info', 'list', 'styles']) assert.ok(c.includes(`registerOmni('Storefront', '${a}'`), a)
  assert.ok(src('systems/OmniStorefronts.js').includes('SERVICES.storefronts = this'))
})
test('the Storefront files use no shaders, no unsafe markup, no storage; text has no emoji', () => {
  const mesh = strip(src('utils/OmniStorefrontMesh.js')); assert.ok(!/ShaderMaterial/.test(mesh) && /keepMaterial/.test(mesh) && /raycast = \(\) => \{\}/.test(mesh))
  for (const f of ['systems/OmniStorefronts.js']) assert.ok(!/innerHTML|eval\(|fetch\(|localStorage/.test(strip(src(f))), f)
  for (const f of ['ui/OmniStorefrontInspector.js', 'systems/OmniStorefronts.js', 'utils/OmniStorefrontMesh.js', 'utils/OmniStorefrontModel.js']) assert.ok(!/[\u{1F300}-\u{1FAFF}☀-➿]/u.test(src(f)), f)
})
test('a front only references a store: the store model is read, never written except to make it active', () => {
  const s = strip(src('systems/OmniStorefronts.js')).replace(/\/\/.*$/gm, '')
  const used = [...s.matchAll(/Store\.(\w+)/g)].map(m => m[1]); for (const u of used) assert.ok(['peekStore', 'activeStoreId', 'listStores', 'setActiveStore'].includes(u), u)
  assert.ok(/omni:store-open/.test(s) && /omni:store-close/.test(s))
})
