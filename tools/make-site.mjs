// Makes a static, guest-only client site from this build.   node tools/make-site.mjs --name "Client Name" --out ../sites/client-name [--no-guest-only]
// Needs the libraries once: cd tests/browser && npm install && npm run vendor   (three, jszip, and the gsap/d3 bundles in .vendor)
// What it does: copies the app without tests, tools and docs; copies the libraries into vendor/ (no CDN for the core); rewrites index.html
// (local import map, local JSZip, the site line); writes _headers, site.json and DEPLOY.txt. Then it checks that every file the page and the
// modules ask for exists in the output. Deploy the folder to Cloudflare Pages or Netlify as plain static files (no build command).
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'
import * as S from '../utils/OmniSiteModel.js'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i < 0 ? d : (process.argv[i + 1] && !process.argv[i + 1].startsWith('--') ? process.argv[i + 1] : true) }
const name = arg('name'), out = arg('out'), guestOnly = !process.argv.includes('--no-guest-only')
const die = (m) => { console.error('make-site: ' + m); process.exit(1) }
if (!name || name === true) die('give --name "Client Name"')
const bad = S.checkSiteName(name); if (bad) die(bad)
if (!out || out === true) die('give --out <folder> (a new or empty folder outside this repo)')
const OUT = path.resolve(out)
if (OUT === ROOT || OUT.startsWith(ROOT + path.sep)) die('the output folder must be outside the app folder')
if (fs.existsSync(OUT) && fs.readdirSync(OUT).length) die(OUT + ' is not empty')

const NM = path.join(ROOT, 'tests/browser/node_modules'), VD = path.join(ROOT, 'tests/browser/.vendor')
for (const [p, hint] of [[path.join(NM, 'three/build/three.module.js'), 'three'], [path.join(NM, 'jszip/dist/jszip.min.js'), 'jszip'], [path.join(VD, 'gsap.js'), 'gsap bundle'], [path.join(VD, 'd3.js'), 'd3 bundle'], [path.join(VD, 'd3-sankey.js'), 'd3-sankey bundle']]) if (!fs.existsSync(p)) die('missing ' + hint + ' (' + p + '): run  cd tests/browser && npm install && npm run vendor')

// 1. the app
let files = 0
const copyTree = (dir) => {
  for (const e of fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true })) {
    const rel = path.posix.join(dir === '.' ? '' : dir.replace(/\\/g, '/'), e.name)
    if (S.excluded(rel)) continue
    if (e.isDirectory()) copyTree(path.join(dir, e.name))
    else { fs.mkdirSync(path.dirname(path.join(OUT, rel)), { recursive: true }); fs.copyFileSync(path.join(ROOT, rel), path.join(OUT, rel)); files++ }
  }
}
copyTree('.')

// 2. the libraries
const V = path.join(OUT, 'vendor'); fs.mkdirSync(V, { recursive: true })
for (const f of ['gsap.js', 'd3.js', 'd3-sankey.js']) fs.copyFileSync(path.join(VD, f), path.join(V, f))
fs.copyFileSync(path.join(NM, 'jszip/dist/jszip.min.js'), path.join(V, 'jszip.min.js'))
fs.mkdirSync(path.join(V, 'three/build'), { recursive: true }); fs.copyFileSync(path.join(NM, 'three/build/three.module.js'), path.join(V, 'three/build/three.module.js'))
const walkJs = (dir, acc = []) => { for (const e of fs.readdirSync(dir, { withFileTypes: true })) { const p = path.join(dir, e.name); if (e.isDirectory()) walkJs(p, acc); else if (e.name.endsWith('.js')) acc.push(p) } return acc }
const want = new Set(); for (const f of walkJs(OUT)) { if (f.startsWith(V)) continue; for (const a of S.addonsUsed(fs.readFileSync(f, 'utf8'))) want.add(a) }
const jsmSrc = path.join(NM, 'three/examples/jsm'), seen = new Set()
const take = (rel) => {   // an addon plus every relative file it imports
  const norm = path.posix.normalize(rel); if (seen.has(norm)) return; seen.add(norm)
  const from = path.join(jsmSrc, norm); if (!fs.existsSync(from)) die('addon not found in three: ' + norm)
  const to = path.join(V, 'three/examples/jsm', norm); fs.mkdirSync(path.dirname(to), { recursive: true }); fs.copyFileSync(from, to)
  for (const r of S.relativeImports(fs.readFileSync(from, 'utf8'))) take(path.posix.join(path.posix.dirname(norm), r))
}
for (const a of want) take(a)

// 3. the page and the small files
const stamp = (/OmniOS_sandbox_(A\d+_V\d+)/.exec(fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8')) || [])[1] || ''
fs.writeFileSync(path.join(OUT, 'index.html'), S.rewriteHtml(fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8'), { name, guestOnly, built: stamp }))
fs.writeFileSync(path.join(OUT, '_headers'), S.headersFile())
fs.writeFileSync(path.join(OUT, 'site.json'), JSON.stringify({ name: String(name).trim(), slug: S.slug(name), guestOnly, built: stamp, madeWith: 'tools/make-site.mjs' }, null, 2) + '\n')
fs.writeFileSync(path.join(OUT, 'DEPLOY.txt'), `${String(name).trim()} (${stamp})\n\nThis folder is a plain static site: no build step, no server.\nCloudflare Pages: Create project > Direct Upload > drop this folder.  Netlify: drag this folder onto Sites.\nThen add the custom domain in that dashboard and check that https works.\nOpen the site on a real phone and a desktop before telling anyone.\nTwo optional extras load from a CDN when first used: sound (howler) and PDF pages (pdf.js). Everything else is in vendor/.\n`)

// 4. check
const html = fs.readFileSync(path.join(OUT, 'index.html'), 'utf8'), left = S.cdnLeft(html)
const missing = []
for (const v of Object.values(S.localImports())) { const p = path.join(OUT, v); if (v.endsWith('/') ? !fs.existsSync(p) : !fs.existsSync(p)) missing.push(v) }
if (!fs.existsSync(path.join(V, 'jszip.min.js'))) missing.push('vendor/jszip.min.js')
if (left.length) missing.push('still on a CDN in index.html: ' + left.join(', '))
if (missing.length) die('check failed: ' + missing.join('; '))
console.log(`make-site: ${files} app files, ${seen.size} three addons, ${S.slug(name)} ready in ${OUT}\n  guest-only: ${guestOnly}   built from: ${stamp}\n  next: see DEPLOY.txt`)
