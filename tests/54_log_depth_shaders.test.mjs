import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
const src = (p) => fs.readFileSync(new URL('../' + p, import.meta.url), 'utf8')
test('the renderer uses a log depth buffer, so every custom video shader must write depth that way', () => {
  assert.ok(src('scene/BaseScene.js').includes('logarithmicDepthBuffer: true'))
  for (const f of ['utils/OmniMultiVideoMesh.js', 'utils/OmniStoredVideoNodeMesh.js']) { const s = src(f); for (const c of ['logdepthbuf_pars_vertex', 'logdepthbuf_vertex', 'logdepthbuf_pars_fragment', 'logdepthbuf_fragment']) assert.ok(s.includes(c), f + ' ' + c) }
})
