import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module'
const require = createRequire('/home/claude/work2/OmniReality_Portfolio_V294/tests/browser/package.json')
const { chromium } = (() => { for (const n of ['playwright', 'playwright-core']) { try { return require(n) } catch (_) {} } throw new Error('no playwright') })()
const APP = '/tmp/site-test2'
const MIME = { '.js': 'text/javascript', '.mjs': 'text/javascript', '.html': 'text/html', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.mp4': 'video/mp4', '.webp': 'image/webp' }
const srv = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; const f = path.join(APP, p); if (!f.startsWith(APP) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.statusCode = 404; r.end('no'); return } r.setHeader('content-type', MIME[path.extname(f)] || 'application/octet-stream'); r.end(fs.readFileSync(f)) })
await new Promise(r => srv.listen(0, r)); const port = srv.address().port
const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'] })
const pg = await (await b.newContext({ viewport: { width: 1280, height: 800 } })).newPage()
const blocked = [], errs = []
await pg.route(/^https?:\/\/(?!127\.0\.0\.1)/, (route) => { blocked.push(route.request().url()); route.abort() })
pg.on('pageerror', e => errs.push(e.message))
pg.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text().slice(0, 200)) }); pg.on('requestfailed', r => errs.push('failed: ' + r.url().slice(0, 140)))
await pg.goto(`http://127.0.0.1:${port}/index.html`, { waitUntil: 'commit' })
await pg.waitForTimeout(30000); console.log('blocked', blocked.length, blocked.slice(0,8).join(' | ')); console.log(errs.slice(0,14).join('\n')); console.log(await pg.evaluate(() => (document.getElementById('boot-enter-btn')?.className) + ' | ' + document.body.innerText.slice(0,200).replace(/\n/g,' / ')))
await b.close(); srv.close()
