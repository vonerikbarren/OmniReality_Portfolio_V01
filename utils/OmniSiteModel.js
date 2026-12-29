/**
 * utils/OmniSiteModel.js (V329) - the pure rules behind tools/make-site.mjs, which turns this build into a static, guest-only client site.
 *
 * A site is the same engine with: the libraries served from its own vendor/ folder (no CDN for the core), a small config line in the page
 * (window.__OMNI_SITE = { name, guestOnly, built }) that makes the lobby the whole site and hides the builder chrome, and no tests, tools or docs.
 * Strings in, strings out: the tool does the file work, this file does the thinking so it can be tested.
 */
export const NAME_MAX = 40

/** A client name for the page and the folder: 2 to 40 letters, digits, spaces, dashes. */
export function checkSiteName (name) {
  if (typeof name !== 'string') return 'give a name'
  const t = name.trim()
  if (t.length < 2 || t.length > NAME_MAX) return 'the name must be 2 to ' + NAME_MAX + ' characters'
  if (!/^[\p{L}\p{N} -]+$/u.test(t)) return 'use letters, digits, spaces and dashes only'
  return ''
}
export const slug = (name) => String(name).normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, NAME_MAX) || 'site'

/** The import map a site uses: everything next to the page. */
export const localImports = (prefix = './vendor/') => ({   // an import map address must start with ./ or / (a bare vendor/... is read as a package name and refused: the site would never boot)
  three: prefix + 'three/build/three.module.js',
  'three/addons/': prefix + 'three/examples/jsm/',
  gsap: prefix + 'gsap.js',
  d3: prefix + 'd3.js',
  'd3-sankey': prefix + 'd3-sankey.js'
})

const safeJson = (o) => JSON.stringify(o).replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/\u2028|\u2029/g, '')

/** Rewrite the page: local import map, local JSZip, and the site line. Throws if the page is not shaped as expected. */
export function rewriteHtml (html, { name, guestOnly = true, built = '' }) {
  const err = checkSiteName(name); if (err) throw new Error(err)
  const mapRe = /<script type="importmap">[\s\S]*?<\/script>/
  if (!mapRe.test(html)) throw new Error('the page has no import map')
  const site = '<script>window.__OMNI_SITE = ' + safeJson({ name: name.trim(), guestOnly: !!guestOnly, built: String(built).slice(0, 40) }) + '</script>\n  '
  let out = html.replace(mapRe, site + '<script type="importmap">\n  ' + JSON.stringify({ imports: localImports() }, null, 2).replace(/\n/g, '\n  ') + '\n  </script>')
  const zipRe = /<script defer src="https:\/\/cdn\.jsdelivr\.net\/npm\/jszip@[^"]+"><\/script>/
  if (!zipRe.test(out)) throw new Error('the page has no JSZip tag')
  out = out.replace(zipRe, '<script defer src="vendor/jszip.min.js"></script>')
  return out
}

/** CDN addresses still in a page (the tool reports them; the lazy ones in code are listed in the guide). */
export const cdnLeft = (html) => [...String(html).matchAll(/https:\/\/(?:cdn\.jsdelivr\.net|unpkg\.com|cdnjs\.cloudflare\.com)[^"'\s)]*/g)].map(m => m[0])

/** The relative module specifiers a JS file imports ('./x.js', '../y.js'), static and dynamic, so the tool can copy what an addon needs. */
export function relativeImports (src) {
  const out = new Set()
  for (const m of String(src).matchAll(/(?:\bfrom\s*|\bimport\s*\(?\s*)['"](\.{1,2}\/[^'"]+)['"]/g)) out.add(m[1])
  return [...out]
}

/** The bare 'three/addons/...' files the app asks for (static and dynamic), so only those (and what they import) are copied. */
export function addonsUsed (src) {
  const out = new Set()
  for (const m of String(src).matchAll(/['"]three\/addons\/([^'"]+\.js)['"]/g)) out.add(m[1])
  return [...out]
}

/** Folders and files a site never carries. */
export const EXCLUDE = Object.freeze(['tests', 'tools', 'docs', 'node_modules', '.git', '.vendor', 'claude'])
export const excluded = (relPath) => { const p = relPath.replace(/\\/g, '/'); return EXCLUDE.some(x => p === x || p.startsWith(x + '/')) || /\.zip$/i.test(p) || /(^|\/)package-lock\.json$/.test(p) }

/** Cloudflare Pages / Netlify headers file: modest caching and the usual hardening. */
export const headersFile = () => `/*
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
  Permissions-Policy: camera=(), microphone=(), geolocation=()
/vendor/*
  Cache-Control: public, max-age=31536000, immutable
/assets/*
  Cache-Control: public, max-age=86400
`
