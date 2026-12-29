# Making a client site (V329)

Applies to V329.

`tools/make-site.mjs` turns this build into a static, guest-only site for one client: the same engine, the lobby only, nothing to host but files.

## Once
In `tests/browser` run `npm install` and `npm run vendor` (this fetches three, jszip and bundles gsap and d3 into `.vendor`).

## Each site
`node tools/make-site.mjs --name "Client Name" --out ../sites/client-name`

The output folder (it must be new or empty, and outside the app folder) holds:
- the app without tests, tools and docs;
- `vendor/`: three.js, the three addons the app uses, gsap, d3, d3-sankey and JSZip, so the page does not depend on a CDN for the core;
- `index.html` rewritten: a local import map, local JSZip, and one line `window.__OMNI_SITE = { name, guestOnly, built }`;
- `_headers` (nosniff, referrer policy, caching), `site.json`, and `DEPLOY.txt`.

The tool then checks that nothing in the page still points at a CDN and that every library file it names exists.

## What guest-only does
- Omnimus, the lab, is refused (`Omni Context go to(omnimus)` says it is not part of this site) and the page can only be the lobby.
- The ribbon, the global bar, the dock and the hands are hidden.
- The elevators give off no signal (there is nowhere for them to go yet).
This is the first cut: the lobby is still the OmniStarCorp lobby. Per-client content (name, sign, feed items) is the next step. Builder code is hidden, not removed.

## Deploying
Cloudflare Pages: Create a project, Direct Upload, drop the folder. Netlify: drag the folder onto Sites. No build command. Then add the custom domain and check that https works. Open it on a real phone and a desktop before telling anyone.

## Two things still come from a CDN
Sound (howler) and PDF pages (pdf.js) load from a CDN the first time they are used. Everything else is in `vendor/`.
