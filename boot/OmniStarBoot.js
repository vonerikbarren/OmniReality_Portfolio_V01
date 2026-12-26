/* OmniStarBoot.js — V190 (V187 wordmark Omni⟐Star + shooting-star entrance; V190: smaller landed star, light shooting stars after landing,
 * dev intro settings read from localStorage 'omni:dev-intro-v1', window.__omniBootPreview()). Classic (non-module) script: runs as soon as
 * the boot markup is parsed, with no dependency on main.js's ES import graph.
 * See docs/architecture/OMNISTAR_BOOT_DESIGN.md for the timeline and rules.
 *
 *  1. The wordmark "Omni⟐Star" fades in. A 4-pointed star arrives as a SHOOTING STAR from the top right
 *     (curved path, ease-out, tapered comet tail) and lands centred BEHIND the ⟐ glyph.
 *  2. It snaps to 5 points, then morphs to the final mark (a 16-spike sea-urchin
 *     orb; CONFIG.FINAL_MARK / ?bootmark=star12 selects the old 12-point star)
 *     while spinning up, then keeps a slow constant spin; the urchin's spikes breathe.
 *  3. A small 2D-canvas star field fades in; stars lean toward the logo when
 *     the pointer moves / hovers the Enter button, and converge + fade on click.
 *
 * Flight (translate + rotate + the comet tail's translate / rotate / scale / opacity), landing pop and spin
 * are Web Animations on transform-type properties, so they run on the compositor and keep playing
 * even while main.js's module graph blocks the main thread. Only the two short
 * morphs (<path d>) and the star field use the main thread (rAF).
 * The rAF loop bails out as soon as #omni-boot is gone from the document.
 */
(function () {
  'use strict'
  var boot = document.getElementById('omni-boot')
  var starEl = document.getElementById('boot-star')
  var pathEl = document.getElementById('boot-star-path')
  var wordEl = document.getElementById('boot-wordmark')
  var markEl = document.getElementById('boot-mark')          // inline-block around the ⟐ (star + comet live inside it)
  var glyphEl = document.getElementById('boot-glyph-char')
  var enterBtn = document.getElementById('boot-enter-btn')
  if (!boot || !starEl || !pathEl || !wordEl || !markEl || !glyphEl) return
  // V190: the untouched markup, kept so the dev panel can replay the intro (window.__omniBootPreview below) without a reload
  var TEMPLATE = boot.outerHTML
  var SELF_SRC = (document.currentScript && document.currentScript.src) || ''

  // ── Shape math ────────────────────────────────────────────
  // ONE star function: 2n vertices, alternating outer / inner radius.
  function starPoints (n, outerR, innerR, rotation) {
    var pts = []
    for (var i = 0; i < n * 2; i++) {
      var a = rotation + i * Math.PI / n - Math.PI / 2
      var r = (i % 2 === 0) ? outerR : innerR
      pts.push([Math.cos(a) * r, Math.sin(a) * r])
    }
    return pts
  }
  // Distance from the origin to the polygon along the ray at angle th.
  function radiusAt (pts, th) {
    var dx = Math.cos(th), dy = Math.sin(th), best = 0
    for (var i = 0; i < pts.length; i++) {
      var p = pts[i], q = pts[(i + 1) % pts.length]
      var ex = q[0] - p[0], ey = q[1] - p[1]
      var ced = dx * ey - dy * ex            // cross(d, e)
      if (Math.abs(ced) < 1e-9) continue
      var t = (p[0] * ey - p[1] * ex) / ced  // cross(P, e) / cross(d, e)
      var s = (p[0] * dy - p[1] * dx) / ced  // -cross(P, d) / cross(e, d)
      if (t > best && s > -1e-6 && s < 1 + 1e-6) best = t
    }
    return best
  }
  // ── Config: every tunable of the final mark lives here ────
  var CONFIG = {
    FINAL_MARK: 'urchin',    // 'urchin' | 'star12'. Override without a rebuild: ?bootmark=star12
    SPIKES: 16,              // spikes, evenly spaced, spike 0 points straight up
    CORE_R: 0.42,            // core disc radius as a fraction of the star box radius (design size)
    TIP_LONG: 1.0,           // tip radius multiplier (x 2.0 core radius) of even spikes
    TIP_SHORT: 0.82,         // same for odd spikes (-> 1.64 x core radius)
    JITTER: [0, -0.05, 0.04, 0.06, -0.03, -0.07, 0.05, -0.04, 0.08], // tip +-%, spikes 0..8; 9..15 mirror 7..1 (fixed, no random)
    BASE_W: 0.17,            // spike base width at the core edge, x core radius
    MIN_BASE_UNITS: 4,       // base width floor in viewBox units (~1 px at the smallest 30 px star box)
    FIT: 1.1,                // whole mark scaled so the nominal long-tip radius = FIT x the old star's outer radius (50)
    STAR_EM: 1.15,           // V190: star box in em of the wordmark font (V187-V189: 3.1 -> the landed mark was ~4x the glyph height; 1.15 -> ~1.35x). Sets --boot-star.
    BREATH_AMP: 0.06,        // spikes group scale 1 +- this
    BREATH_MS: 3200,         // breathing period
    SAMPLES_URCHIN: 400,     // polar samples: divisible by 80 so 4-, 5-star tips and all 16 spikes land exactly on a sample
    SAMPLES_STAR12: 120,     // V185 sampling for the 12-point fallback
    // V190: light shooting stars drawn on the boot canvas AFTER the star has landed (none under prefers-reduced-motion)
    SHOOT_START: 1700,       // virtual ms: the star lands at FLY_END = 1650
    SHOOT_GAP: [350, 1200],  // ms between spawn events (random) (V195: more of them)
    SHOOT_DOUBLE: 0.5,       // chance that an event spawns 2 streaks instead of 1
    SHOOT_LIFE: [600, 1000], // ms a streak lives
    SHOOT_SPEED: [650, 1000],// px / s
    SHOOT_LEN: [90, 170],    // tail length, px
    SHOOT_ANGLE: 135,        // degrees on screen (y down): 135 = down-left; +- SHOOT_SPREAD
    SHOOT_SPREAD: 40,
    SHOOT_ALPHA: 0.5,        // peak head opacity (the colour comes from the dev intro settings)
    SHOOT_TL_SHARE: 0.7,     // V195: share of streaks that start top-left and travel down to 5 o'clock
    SHOOT_TL_ANGLE: 60,      // degrees on screen (y down): 0 = 3 o'clock, 60 = 5 o'clock; +- SHOOT_TL_SPREAD
    SHOOT_TL_SPREAD: 14,
    SHOOT_MAX_LIVE: 7
  }

  // ── V190: intro settings (written by the DEV panel ui/DevOmniStarIntroSettingsPanel.js; this script runs before any module) ─
  // The value in localStorage is NEVER trusted: parsed in try/catch, every field regex-validated / clamped, defaults on any doubt.
  // `?bootintro=off` in the page URL ignores the saved value (escape hatch if a colour made the intro unreadable).
  var INTRO_KEY = 'omni:dev-intro-v1'
  var INTRO_DEFAULTS = { bg: '#ffffff', texture: 'none', textureOpacity: 0.35, customUrl: '', starColor: '#000000', starOpacity: 0.7, fieldOpacity: 1, shootColor: '#000000' }   // V276: LIGHT by default
  var INTRO_TEXTURES = ['none', 'noise', 'grid', 'scanlines', 'dots', 'custom']
  var MAX_DATA_URL = 400000, MAX_HTTPS_URL = 500
  function introHex (v, d) {
    if (typeof v !== 'string') return d
    var m = /^#?([0-9a-fA-F]{6}|[0-9a-fA-F]{3})$/.exec(v.trim())
    if (!m) return d
    var h = m[1].toLowerCase()
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2]
    return '#' + h
  }
  function intro01 (v, d) {
    var n = typeof v === 'number' ? v : (typeof v === 'string' && v.trim() !== '' ? Number(v) : NaN)
    return isFinite(n) ? Math.min(1, Math.max(0, n)) : d
  }
  function introUrl (v) {   // a data: image (png/jpeg/webp/gif, base64, capped) or an https URL without quotes / parentheses / spaces
    if (typeof v !== 'string' || !v) return ''
    if (v.length <= MAX_DATA_URL && /^data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+\/]+=*$/.test(v)) return v
    if (v.length <= MAX_HTTPS_URL && /^https:\/\/[A-Za-z0-9._~:\/?#\[\]@!$&*+,;=%-]+$/.test(v)) return v
    return ''
  }
  function sanitizeIntro (raw) {
    var d = INTRO_DEFAULTS, o = {}
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) raw = {}
    o.bg = introHex(raw.bg, d.bg)
    o.texture = INTRO_TEXTURES.indexOf(raw.texture) >= 0 ? raw.texture : d.texture
    o.textureOpacity = intro01(raw.textureOpacity, d.textureOpacity)
    o.customUrl = introUrl(raw.customUrl)
    if (o.texture === 'custom' && !o.customUrl) o.texture = 'none'
    o.starColor = introHex(raw.starColor, d.starColor)
    o.starOpacity = intro01(raw.starOpacity, d.starOpacity)
    o.fieldOpacity = intro01(raw.fieldOpacity, d.fieldOpacity)
    o.shootColor = introHex(raw.shootColor, d.shootColor)
    return o
  }
  function readIntro () {
    try {
      if (/(^|[?&])bootintro=off(&|$)/.test(window.location.search)) return sanitizeIntro(null)
      var txt = window.localStorage.getItem(INTRO_KEY)
      if (!txt || txt.length > 600000) return sanitizeIntro(null)
      return sanitizeIntro(JSON.parse(txt))
    } catch (e) { return sanitizeIntro(null) }
  }
  function rgbOf (hex) { return parseInt(hex.slice(1, 3), 16) + ',' + parseInt(hex.slice(3, 5), 16) + ',' + parseInt(hex.slice(5, 7), 16) }
  // V276: the few gate settings the boot needs at once (the rest arrive after a dynamic import of utils/OmniGateSettings.js). Same validation rules;
  // tests/32 runs the same inputs through both. `look` (set by the gear panel) wins over the dev intro colours.
  var GATE_KEY = 'omni:gate-v1'
  function readGateLite () {
    var o = { overall: 0.68, bar: 'plain', reduceMotion: false, look: null }
    try {
      if (/(^|[?&])bootintro=off(&|$)/.test(window.location.search)) return o
      var txt = window.localStorage.getItem(GATE_KEY)
      if (!txt || txt.length > 100000) return o
      var j = JSON.parse(txt)
      if (!j || typeof j !== 'object' || Array.isArray(j)) return o
      var n = typeof j.overall === 'number' ? j.overall : (typeof j.overall === 'string' && j.overall.trim() !== '' ? Number(j.overall) : NaN)
      if (isFinite(n)) o.overall = Math.round(Math.min(1, Math.max(0.3, n)) * 100) / 100
      if (j.bar === 'rainbow') o.bar = 'rainbow'
      if (j.reduceMotion === true) o.reduceMotion = true
      if (j.look && typeof j.look === 'object' && !Array.isArray(j.look)) {
        o.look = { bg: introHex(j.look.bg, '#ffffff'), ink: introHex(j.look.ink, '#000000'), starOpacity: Math.round(intro01(j.look.starOpacity, 0.7) * 100) / 100, fieldOpacity: Math.round(intro01(j.look.fieldOpacity, 1) * 100) / 100 }
        o.look.shootColor = introHex(j.look.shootColor, o.look.ink)
      }
    } catch (e) {}
    return o
  }
  function withLook (base, look) {
    var o = {}, k
    for (k in base) o[k] = base[k]
    if (look) { o.bg = look.bg; o.starColor = look.ink; o.starOpacity = look.starOpacity; o.fieldOpacity = look.fieldOpacity; o.shootColor = look.shootColor }
    return o
  }
  var GATE_LITE = readGateLite()
  var INTRO_BASE = readIntro()
  var INTRO = withLook(INTRO_BASE, GATE_LITE.look)
  var STAR_RGB = rgbOf(INTRO.starColor), SHOOT_RGB = rgbOf(INTRO.shootColor)
  function lum (hex) { var r = parseInt(hex.slice(1, 3), 16), g = parseInt(hex.slice(3, 5), 16), b = parseInt(hex.slice(5, 7), 16); return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255 }
  function applyLookVars () {
    STAR_RGB = rgbOf(INTRO.starColor); SHOOT_RGB = rgbOf(INTRO.shootColor)
    var brand = boot.querySelector('.boot-brand')
    if (brand) brand.style.setProperty('--boot-star', CONFIG.STAR_EM + 'em')
    boot.style.setProperty('--boot-bg', INTRO.bg)
    boot.classList.toggle('boot-dark', lum(INTRO.bg) <= 0.5)   // V322: the white-theme wallpaper (index.html) is for light looks only
    boot.style.setProperty('--boot-ink', INTRO.starColor)
    boot.style.setProperty('--boot-ink-rgb', STAR_RGB)
    boot.style.setProperty('--boot-halo-rgb', rgbOf(INTRO.bg))
    boot.style.setProperty('--boot-star-alpha', String(INTRO.starOpacity))
    boot.style.setProperty('--boot-star-color', INTRO.starColor)
    boot.style.setProperty('--boot-star-rgb', STAR_RGB)
    boot.style.setProperty('--boot-comet-mid', STAR_RGB)
    boot.style.setProperty('--boot-star-halo', lum(INTRO.bg) > 0.5 ? '0.10' : '0.22')
    boot.style.setProperty('--boot-overall', String(GATE_LITE.overall))
  }
  applyLookVars()
  var MARK = CONFIG.FINAL_MARK
  try {
    var qm = new URLSearchParams(window.location.search).get('bootmark')
    if (qm === 'urchin' || qm === 'star12') MARK = qm
  } catch (e) {}
  if (MARK !== 'urchin' && MARK !== 'star12') MARK = 'urchin'

  // Resample a star to M polar samples (a ray per sample, radius from the
  // polygon). The morph is a per-sample radius lerp, and the pure shapes stay
  // exact as long as M divides every tip and valley angle.
  var M = MARK === 'urchin' ? CONFIG.SAMPLES_URCHIN : CONFIG.SAMPLES_STAR12
  var OUTER = 50, BOX = 60
  function profile (n, ratio) {
    var pts = starPoints(n, OUTER, OUTER * ratio, 0), out = new Array(M)
    for (var k = 0; k < M; k++) out[k] = radiusAt(pts, -Math.PI / 2 + k * 2 * Math.PI / M)
    return out
  }

  // The urchin: a round core plus N tapered triangular spikes. Built once as
  // (a) a polar radius profile (for the morph, a single <path>) and (b) the
  // layered form (core <circle> + spikes <g>, so the spikes can breathe on
  // their own compositor animation). Both describe the SAME outline: every spike
  // tip and base corner sits exactly on a polar sample, so the swap is seamless.
  function buildUrchin () {
    var n = CONFIG.SPIKES, per = M / n, step = 2 * Math.PI / M
    var coreU = CONFIG.CORE_R * BOX
    var sc = OUTER * CONFIG.FIT / (coreU * 2 * CONFIG.TIP_LONG)
    var coreR = coreU * sc
    var baseW = Math.max(CONFIG.BASE_W * coreR, CONFIG.MIN_BASE_UNITS)
    var hs = Math.max(1, Math.round(Math.asin(Math.min(1, baseW / 2 / coreR)) / step))
    hs = Math.min(hs, Math.floor(per / 2) - 1)
    var phi = hs * step, cs = Math.cos(phi) * coreR, sn = Math.sin(phi) * coreR
    var J = CONFIG.JITTER
    var tips = []
    for (var k = 0; k < n; k++) tips.push(coreR * 2 * ((k % 2 === 0) ? CONFIG.TIP_LONG : CONFIG.TIP_SHORT) * (1 + J[Math.min(k, n - k) % J.length]))
    var prof = new Array(M)
    for (var j = 0; j < M; j++) {
      var k0 = Math.round(j / per), d = j - k0 * per, kk = ((k0 % n) + n) % n
      var r = coreR
      if (Math.abs(d) <= hs) {
        r = radiusAt([[tips[kk], 0], [cs, sn], [cs, -sn]], d * step)
        if (r < coreR) r = coreR
      }
      prof[j] = r
    }
    var LAM = 1.3, dd = ''
    for (k = 0; k < n; k++) {      // spike polygon: tip, base corners, and the edges continued inside the core
      var ang = -Math.PI / 2 + k * per * step, ca = Math.cos(ang), sa = Math.sin(ang), T = tips[k]
      var loc = [[T, 0], [cs, sn], [T + LAM * (cs - T), LAM * sn], [T + LAM * (cs - T), -LAM * sn], [cs, -sn]]
      for (var q = 0; q < 5; q++) {
        dd += (q ? 'L' : 'M') + (loc[q][0] * ca - loc[q][1] * sa).toFixed(2) + ' ' + (loc[q][0] * sa + loc[q][1] * ca).toFixed(2)
      }
      dd += 'Z'
    }
    return { profile: prof, coreR: coreR, spikesD: dd, tips: tips, hs: hs }
  }
  var URCHIN = MARK === 'urchin' ? buildUrchin() : null

  var P4 = profile(4, 0.38), P5 = profile(5, 0.45)
  var PF = URCHIN ? URCHIN.profile : profile(12, 0.72)      // final shape profile
  var COS = new Array(M), SIN = new Array(M)
  for (var k = 0; k < M; k++) { var th = -Math.PI / 2 + k * 2 * Math.PI / M; COS[k] = Math.cos(th); SIN[k] = Math.sin(th) }
  function pathFor (a, b) { // a: 4->5 amount, b: 5->final amount (both 0..1)
    var d = '', e1 = 0, e2 = 0
    if (URCHIN) { e1 = easeInOut(clamp01(b / 0.6)); e2 = easeInOut(clamp01((b - 0.35) / 0.65)) }
    for (var k = 0; k < M; k++) {
      var r = P4[k] + (P5[k] - P4[k]) * a
      if (URCHIN) r = r + (URCHIN.coreR - r) * e1 + (PF[k] - URCHIN.coreR) * e2   // star -> round core, then spikes sprout
      else r = r + (PF[k] - r) * b
      d += (k ? 'L' : 'M') + (COS[k] * r).toFixed(2) + ' ' + (SIN[k] * r).toFixed(2)
    }
    return d + 'Z'
  }

  // Layered final form (urchin only): core circle + spikes group.
  var coreEl = null, spikesEl = null, finalShown = false, breathAnim = null
  if (URCHIN) {
    var NS = 'http://www.w3.org/2000/svg', svgEl = pathEl.ownerSVGElement || pathEl.parentNode
    coreEl = document.createElementNS(NS, 'circle')
    coreEl.setAttribute('class', 'boot-core'); coreEl.setAttribute('r', URCHIN.coreR.toFixed(3)); coreEl.setAttribute('display', 'none')
    spikesEl = document.createElementNS(NS, 'g')
    spikesEl.setAttribute('class', 'boot-spikes'); spikesEl.setAttribute('display', 'none')
    spikesEl.style.transformOrigin = '0px 0px'
    var sp = document.createElementNS(NS, 'path')
    sp.setAttribute('d', URCHIN.spikesD)
    spikesEl.appendChild(sp)
    svgEl.appendChild(coreEl); svgEl.appendChild(spikesEl)
  }
  function showFinal (breathe) {       // same frame: hide the morph path, show the layers
    if (!URCHIN || finalShown) return
    finalShown = true
    pathEl.setAttribute('display', 'none')
    coreEl.removeAttribute('display'); spikesEl.removeAttribute('display')
    if (breathe) {                     // starts at scale 1 = the morph's final geometry, so no pop
      var A = CONFIG.BREATH_AMP, outE = 'cubic-bezier(0.61, 1, 0.88, 1)', inE = 'cubic-bezier(0.12, 0, 0.39, 0)'
      breathAnim = spikesEl.animate([
        { transform: 'scale(1)', easing: outE, offset: 0 },
        { transform: 'scale(' + (1 + A) + ')', easing: inE, offset: 0.25 },
        { transform: 'scale(1)', easing: outE, offset: 0.5 },
        { transform: 'scale(' + (1 - A) + ')', easing: inE, offset: 0.75 },
        { transform: 'scale(1)', offset: 1 }
      ], { duration: CONFIG.BREATH_MS, iterations: Infinity })
    }
  }

  // ── Timeline (ms of virtual time) ─────────────────────────
  var FLY_START = 150, FLY_DUR = 1500, FLY_END = FLY_START + FLY_DUR   // shooting-star flight (same window as the V185 roll)
  var M5_START = 1500, M5_DUR = 250
  var SPIN_START = 1900, M12_DUR = 700
  var FIELD_START = SPIN_START, FIELD_FADE = 1400
  var OMEGA = 2 * Math.PI / 10000          // rad/ms: one revolution per 10 s
  var BURST = 6                            // spin-up overshoot during the 12-morph
  var CONVERGE_MS = 500
  var FLY_SPIN = -720                      // degrees the 4-star spins during the flight (ends tip-up = 0)
  var STAR_ALPHA = INTRO.starOpacity       // final star opacity behind the glyph (default 0.7 = CSS --boot-star-alpha default; V190: dev intro setting)
  var FLY_STEPS = 48                       // keyframes sampled along the curve (linear between; time is the eased parameter)

  var reduced = false
  try { reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches } catch (e) {}
  var SYSTEM_REDUCED = reduced
  if (GATE_LITE.reduceMotion) reduced = true      // V276: the gear panel's Reduce motion
  if (reduced) boot.classList.add('boot-calm')

  function clamp01 (x) { return x < 0 ? 0 : x > 1 ? 1 : x }
  function easeOutCubic (u) { return 1 - Math.pow(1 - u, 3) }
  function easeInOut (u) { return u * u * (3 - 2 * u) }

  // ── Layout measurement (re-run on resize / font load; never per frame) ─
  // slotX/slotY: the centre of the rendered ⟐ ink in viewport px. The inline box of the ⟐ span is measured
  // (transform-free), then corrected to the ink centre with canvas text metrics for the font actually used
  // (the ⟐ may come from a fallback font). The star's CSS centres it on the span box; --mx / --my carry the correction.
  var geo = { slotX: 0, slotY: 0, R: 20, half: 30, mx: 0, my: 0, tail: 200, ink: 0 }
  var mctx = document.createElement('canvas').getContext('2d')
  function measure () {
    var r = markEl.getBoundingClientRect()
    var cs = getComputedStyle(glyphEl)
    var mx = -(parseFloat(cs.letterSpacing) || 0) / 2, my = 0, ink = r.height   // fallback: box centre minus half the trailing letter-spacing
    try {
      mctx.font = cs.fontStyle + ' ' + cs.fontWeight + ' ' + cs.fontSize + ' ' + cs.fontFamily
      var m = mctx.measureText(glyphEl.textContent)
      if (m.actualBoundingBoxAscent != null && m.fontBoundingBoxAscent != null && isFinite(m.actualBoundingBoxAscent)) {
        // inline box content area = [baseline - fontAscent, baseline + fontDescent]; ink = [baseline - actAsc, baseline + actDesc]
        var boxMid = (m.fontBoundingBoxDescent - m.fontBoundingBoxAscent) / 2        // box centre relative to baseline (down +)
        var inkMid = (m.actualBoundingBoxDescent - m.actualBoundingBoxAscent) / 2
        my = inkMid - boxMid
        mx = (m.actualBoundingBoxRight - m.actualBoundingBoxLeft) / 2 - r.width / 2   // r.width includes the trailing letter-spacing, the ink does not
        ink = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent
        if (Math.abs(my) > r.height || Math.abs(mx) > r.width) { mx = -(parseFloat(cs.letterSpacing) || 0) / 2; my = 0 }    // implausible metrics: keep the box centre
      }
    } catch (e) {}
    markEl.style.setProperty('--mx', mx.toFixed(2) + 'px'); markEl.style.setProperty('--my', my.toFixed(2) + 'px')
    geo.mx = mx; geo.my = my; geo.ink = ink
    geo.slotX = r.left + r.width / 2 + mx
    geo.slotY = r.top + r.height / 2 + my
    geo.half = starEl.offsetWidth / 2
    geo.R = starEl.offsetWidth * (OUTER / 120)    // svg viewBox is 120 wide, nominal star radius 50
  }

  // ── Star field ────────────────────────────────────────────
  var canvas = document.createElement('canvas')
  canvas.id = 'boot-starfield'
  canvas.setAttribute('aria-hidden', 'true')
  boot.insertBefore(canvas, boot.firstChild)
  // V190: optional background texture (dev intro setting) — a layer UNDER the star canvas, generated procedurally (no assets)
  function makeTextureTile (kind) {
    var n = kind === 'noise' ? 96 : kind === 'grid' ? 40 : kind === 'scanlines' ? 4 : 16
    var c = document.createElement('canvas'); c.width = c.height = n
    var g = c.getContext('2d'), i
    if (kind === 'noise') {
      var im = g.createImageData(n, n)
      for (i = 0; i < n * n; i++) { var v = (Math.random() * 255) | 0; im.data[i * 4] = im.data[i * 4 + 1] = im.data[i * 4 + 2] = v; im.data[i * 4 + 3] = 255 }
      g.putImageData(im, 0, 0)
    } else if (kind === 'grid') {
      g.fillStyle = '#fff'; g.fillRect(0, 0, n, 1); g.fillRect(0, 0, 1, n)
    } else if (kind === 'scanlines') {
      g.fillStyle = '#fff'; g.fillRect(0, 0, n, 1)
    } else {   // dots
      g.fillStyle = '#fff'; g.beginPath(); g.arc(n / 2, n / 2, 1.6, 0, 6.2832); g.fill()
    }
    return c.toDataURL('image/png')
  }
  if (INTRO.texture !== 'none') {
    try {
      var tex = document.createElement('div')
      tex.id = 'boot-texture'; tex.setAttribute('aria-hidden', 'true')
      tex.style.cssText = 'position:absolute;inset:0;z-index:0;pointer-events:none;opacity:' + INTRO.textureOpacity
      if (INTRO.texture === 'custom') tex.style.cssText += ';background:url("' + INTRO.customUrl + '") center / cover no-repeat'
      else tex.style.cssText += ';background:url("' + makeTextureTile(INTRO.texture) + '") 0 0 / auto repeat'
      boot.insertBefore(tex, canvas)
    } catch (e) {}
  }
  var ctx = canvas.getContext('2d')
  var dpr = 1, vw = 0, vh = 0
  var stars = [], links = []
  var halo = null

  function makeHalo () {
    var c = document.createElement('canvas'); c.width = c.height = 32
    var g = c.getContext('2d'), gr = g.createRadialGradient(16, 16, 0, 16, 16, 16)
    gr.addColorStop(0, 'rgba(' + STAR_RGB + ',0.55)'); gr.addColorStop(1, 'rgba(' + STAR_RGB + ',0)')
    g.fillStyle = gr; g.fillRect(0, 0, 32, 32)
    return c
  }
  function resizeField () {
    vw = window.innerWidth; vh = window.innerHeight
    dpr = Math.min(window.devicePixelRatio || 1, 2)
    canvas.width = Math.round(vw * dpr); canvas.height = Math.round(vh * dpr)
    canvas.style.width = vw + 'px'; canvas.style.height = vh + 'px'
  }
  function seedStars () {
    var n = vw < 700 ? 40 : 80
    stars = []
    for (var i = 0; i < n; i++) {
      var ang = Math.random() * Math.PI * 2, sp = 2 + Math.random() * 5   // px/s
      stars.push({
        x: Math.random(), y: Math.random(),            // normalised 0..1
        vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp,
        size: 0.6 + Math.random() * 1.2,
        a: 0.35 + Math.random() * 0.55,
        tw: 0.4 + Math.random() * 0.9, ph: Math.random() * 6.28,
        delay: Math.random() * 900,                    // staggered fade-in (ms)
        k: 0.6 + Math.random() * 0.4,                  // individual pull strength
        pull: 0
      })
    }
  }

  // ── Attract state ─────────────────────────────────────────
  var over = false           // pointer / touch / focus on the Enter button
  var moveLevel = 0, lastMove = 0
  var clickedAt = -1         // virtual time of the Enter click
  function cleanup () {   // V190: the loop is over (boot removed): drop the window listeners so a preview replay does not pile them up
    window.removeEventListener('pointermove', onMove)
    window.removeEventListener('resize', onResize)
    window.removeEventListener('omni:gate-settings-changed', onGateChanged)
  }
  function onMove (e) {
    var onBtn = !!(enterBtn && e.target && e.target.closest && e.target.closest('#boot-enter-btn'))
    moveLevel = onBtn ? 0.5 : 0.15
    lastMove = T
    if (vw > 0 && vh > 0 && typeof e.clientX === 'number') { bdTx = Math.max(-1, Math.min(1, e.clientX / vw * 2 - 1)); bdTy = Math.max(-1, Math.min(1, e.clientY / vh * 2 - 1)) }   // V323: where the viewer is, for the backdrop's parallax
  }
  function enterNow () {      // V276: Enter pressed: the wordmark, bar and button let go; the spaces and the fall carry on (main.js drives the camera and the form)
    falling = true; GATE.phase = 'falling'
    boot.classList.add('boot-entering')
  }
  if (enterBtn) enterBtn.addEventListener('click', enterNow, { once: true })
  if (!reduced) {
    window.addEventListener('pointermove', onMove, { passive: true })
    if (enterBtn) {
      enterBtn.addEventListener('pointerenter', function () { over = true }, { passive: true })
      enterBtn.addEventListener('pointerleave', function () { over = false }, { passive: true })
      enterBtn.addEventListener('touchstart', function () { over = true }, { passive: true })
      enterBtn.addEventListener('focus', function () { over = true })
      enterBtn.addEventListener('blur', function () { over = false })
      // Registered before main.js's own handler; does no layout / no waiting,
      // so main.js's requestFullscreen() still runs synchronously in the click.
      enterBtn.addEventListener('click', function () { if (clickedAt < 0) clickedAt = T }, { once: true })
    }
  }

  // ── Frame loop ────────────────────────────────────────────
  var T = 0, lastTs = 0, lastKey = '', st = null, flyAnim = null, cometAnim = null, animsOn = false
  var stats = { script: [], interval: [] }
  var raf = 0, ended = false

  function drawField (dt, alphaAll) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.clearRect(0, 0, vw, vh)
    if (alphaAll <= 0.001) return
    var cx = geo.slotX, cy = geo.slotY
    var idle = T - lastMove
    if (idle > 600) moveLevel *= Math.exp(-dt / 700)
    var att = Math.max(over ? 0.5 : 0, moveLevel)
    var converging = clickedAt >= 0
    var conv = converging ? clamp01((T - clickedAt) / CONVERGE_MS) : 0
    var rate = 1 - Math.exp(-dt / (converging ? 140 : 550))
    var fieldT = T - FIELD_START
    var i, s, px, py
    for (i = 0; i < stars.length; i++) {
      s = stars[i]
      s.x += s.vx * dt / 1000 / vw; s.y += s.vy * dt / 1000 / vh
      if (s.x < -0.02) s.x += 1.04; else if (s.x > 1.02) s.x -= 1.04
      if (s.y < -0.02) s.y += 1.04; else if (s.y > 1.02) s.y -= 1.04
      var target = converging ? 0.96 : att * 0.8 * s.k
      s.pull += (target - s.pull) * rate
      var bx = s.x * vw, by = s.y * vh
      s.px = bx + (cx - bx) * s.pull; s.py = by + (cy - by) * s.pull
    }
    var fade = converging ? 1 - easeInOut(conv) : 1
    // constellation lines (optional, faint, capped, motion-only)
    if (!reduced) {
      var cap = vw < 700 ? 4 : 8, maxD = vw < 700 ? 110 : 150
      if (!converging && links.length < cap && fieldT > 1500 && Math.random() < dt / 700) {
        var a = stars[(Math.random() * stars.length) | 0], bestD = maxD * maxD, b = null
        for (i = 0; i < stars.length; i++) {
          s = stars[i]; if (s === a) continue
          var ddx = s.px - a.px, ddy = s.py - a.py, d2 = ddx * ddx + ddy * ddy
          if (d2 < bestD && d2 > 400) { bestD = d2; b = s }
        }
        if (b) links.push({ a: a, b: b, life: 0, span: 6000 + Math.random() * 4000 })
      }
      ctx.lineWidth = 0.6
      for (i = links.length - 1; i >= 0; i--) {
        var L = links[i]; L.life += dt
        if (L.life >= L.span) { links.splice(i, 1); continue }
        var dx = L.b.px - L.a.px, dy = L.b.py - L.a.py, dd = Math.sqrt(dx * dx + dy * dy)
        var la = Math.sin(Math.PI * L.life / L.span) * 0.16 * clamp01(1.6 - dd / maxD) * alphaAll * fade * INTRO.fieldOpacity
        if (la <= 0.003) continue
        ctx.strokeStyle = 'rgba(' + STAR_RGB + ',' + la.toFixed(3) + ')'
        ctx.beginPath(); ctx.moveTo(L.a.px, L.a.py); ctx.lineTo(L.b.px, L.b.py); ctx.stroke()
      }
    }
    ctx.fillStyle = INTRO.starColor
    var secs = T / 1000
    for (i = 0; i < stars.length; i++) {
      s = stars[i]
      var appear = clamp01((fieldT - s.delay) / FIELD_FADE)
      if (appear <= 0) continue
      var al = s.a * appear * alphaAll * fade * INTRO.fieldOpacity * (0.78 + 0.22 * Math.sin(secs * s.tw + s.ph))
      if (al <= 0.01) continue
      ctx.globalAlpha = al
      if (s.size > 1.3) ctx.drawImage(halo, s.px - 8, s.py - 8, 16, 16)
      ctx.beginPath(); ctx.arc(s.px, s.py, s.size * 0.7, 0, 6.2832); ctx.fill()
    }
    ctx.globalAlpha = 1
    if (!reduced) drawShooters(dt, alphaAll * fade, converging)
  }

  // ── V276: the spaces + plexus engine ───────────────────────
  // ONE fixed pool of points (utils/OmniSpaces.js decides where each sits in the current space) joined by faint lines (the plexus).
  // The modules arrive by dynamic import (small, no dependency on main.js's import graph); until then, or if the import fails, the old star field above runs.
  var ENG = null, CFG = null, tsp = 0, lastCaption = '', yawNow = 0
  var POOL_MAX = 200
  var psx = new Float32Array(POOL_MAX), psy = new Float32Array(POOL_MAX), psk = new Float32Array(POOL_MAX), psa = new Float32Array(POOL_MAX)
  var ppull = new Float32Array(POOL_MAX), ppairs = new Uint16Array(POOL_MAX * 8), pdist = new Float32Array(POOL_MAX * 4)
  var pt = { x: 0, y: 0, z: 0, s: 1, a: 1 }, pj = { sx: 0, sy: 0, k: 1, depth: 0 }
  var falling = false
  var GATE = window.__omniGate = window.__omniGate || {}
  GATE.fallSpeed = 0.15; GATE.shudder = 0; GATE.phase = 'idle'
  var barEl = document.getElementById('boot-progress-bar'), trackEl = barEl && barEl.parentNode, capEl = document.getElementById('boot-caption')
  function moduleUrl (rel) { try { return new URL(rel, SELF_SRC || document.baseURI).href } catch (e) { return rel } }
  function applyGateCfg () {
    if (!CFG) return
    GATE_LITE.overall = CFG.overall; GATE_LITE.bar = CFG.bar; GATE_LITE.reduceMotion = CFG.reduceMotion
    INTRO = withLook(INTRO_BASE, CFG.look)
    applyLookVars(); halo = makeHalo()
    if (barEl) barEl.classList.toggle('is-rainbow', CFG.bar === 'rainbow')
    reduced = SYSTEM_REDUCED || CFG.reduceMotion
    boot.classList.toggle('boot-calm', reduced)
    if (!CFG.spaces.caption && capEl) capEl.classList.remove('is-on')
    if (reduced && ENG) { lastCaption = ''; drawSpaces(0, 0.9) }     // calm: one still frame, redrawn when a setting changes
  }
  function onGateChanged (e) { if (e && e.detail && e.detail.settings && ENG) { CFG = ENG.C.sanitizeGateSettings(e.detail.settings); applyGateCfg() } }
  window.addEventListener('omni:gate-settings-changed', onGateChanged)
  if (barEl && GATE_LITE.bar === 'rainbow') barEl.classList.add('is-rainbow')
  try {
    Promise.all([import(moduleUrl('../utils/OmniSpaces.js')), import(moduleUrl('../utils/OmniGateSettings.js'))]).then(function (m) {
      if (!document.getElementById('omni-boot')) return
      ENG = { S: m[0], C: m[1] }; CFG = ENG.C.loadGateSettings()
      GATE.settings = CFG
      applyGateCfg()
      import(moduleUrl('../ui/OmniGateGear.js')).then(function (g) { if (document.getElementById('omni-boot') && !boot.querySelector('#omni-gear')) g.mountGear(boot) }).catch(function () {})
    }).catch(function () { ENG = null })
  } catch (e) { ENG = null }
  try { import(moduleUrl('../utils/OmniBackdropModel.js')).then(function (m) { BD = m; createBackdrop() }).catch(function () {}) } catch (e) {}   // V323: its own import, so a failure here never takes the spaces down


  // ── V323: the backdrop: a pale layered room behind the logo, one recipe per space (utils/OmniBackdropModel.js), parallax from the pointer
  //    (or a slow idle sway). Drawn small (about 480 px wide at most) and scaled up smoothly, so it is cheap and soft. Light looks only.
  var BD = null, bdEl = null, bdCtx = null, bdW = 0, bdH = 0, bdScale = 1
  var bdTx = 0, bdTy = 0, bdPx = 0, bdPy = 0, bdPhase = 0, bdFrame = 0, bdShown = false
  var bdRec = {}, bdOff = { x: 0, y: 0 }, bdSway = { x: 0, y: 0 }, bdRs = { z: 0, scale: 0, fade: 0 }, bdSeed = { x: 0, y: 0, z: 0 }
  function sizeBackdrop () {
    if (!bdEl) return
    bdScale = Math.min(0.4, 480 / Math.max(1, vw))
    bdW = Math.max(8, Math.round(vw * bdScale)); bdH = Math.max(8, Math.round(vh * bdScale))
    if (bdEl.width !== bdW) bdEl.width = bdW
    if (bdEl.height !== bdH) bdEl.height = bdH
  }
  function createBackdrop () {
    try {
      if (bdEl || !document.getElementById('omni-boot')) return
      bdEl = document.createElement('canvas'); bdEl.id = 'boot-backdrop'; bdEl.setAttribute('aria-hidden', 'true')
      boot.insertBefore(bdEl, boot.firstChild)
      bdCtx = bdEl.getContext('2d'); sizeBackdrop()
      if (ENG && CFG && reduced) drawSpaces(0, 0.9)      // calm: one still frame as soon as the model is here
    } catch (e) { bdEl = null; bdCtx = null }
  }
  function drawBackdrop (dt, plan, calm) {
    if (!bdCtx || !BD || boot.classList.contains('boot-dark')) return
    if (!calm && (bdFrame++ & 1)) return                 // every other frame: it is a slow, soft picture
    var W = bdW, H = bdH, r = BD.recipeForPlan(plan, bdRec), c = bdCtx, i, k
    var idle = T - lastMove, tx, ty
    if (calm) { tx = 0; ty = 0 } else {
      BD.idleSway(T / 1000, bdSway)
      tx = idle < 2500 ? bdTx : bdSway.x; ty = idle < 2500 ? bdTy : bdSway.y
      var ks = 1 - Math.exp(-Math.max(dt, 16) / 450); bdPx += (tx - bdPx) * ks; bdPy += (ty - bdPy) * ks
      bdPhase = (bdPhase + r.speed * Math.max(dt, 16) * 2 / 1000) % 1
    }
    var px = calm ? 0 : bdPx, py = calm ? 0 : bdPy
    var R = Math.round(r.r), G = Math.round(r.g), B = Math.round(r.b)
    c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1
    c.fillStyle = 'rgb(' + R + ',' + G + ',' + B + ')'; c.fillRect(0, 0, W, H)
    // layer 0: the far glow
    BD.parallaxOffset(0, px, py, r.depth, bdOff)
    var cx = W * (0.5 + bdOff.x), hy = H * r.horizon + bdOff.y * W
    var gr = c.createRadialGradient(cx, hy, 0, cx, hy, Math.max(W, H) * 0.62)
    gr.addColorStop(0, 'rgba(255,255,255,' + r.glow.toFixed(3) + ')'); gr.addColorStop(1, 'rgba(255,255,255,0)')
    c.fillStyle = gr; c.fillRect(0, 0, W, H)
    // layer 0.25: floor and ceiling bands, with a clear strip at the horizon
    BD.parallaxOffset(0.25, px, py, r.depth, bdOff)
    var by = H * r.horizon + bdOff.y * W, gap = H * r.gap, bx = bdOff.x * W
    var up = c.createLinearGradient(0, 0, 0, by - gap)
    up.addColorStop(0, 'rgba(100,104,118,0)'); up.addColorStop(0.55, 'rgba(100,104,118,' + r.bands.toFixed(3) + ')'); up.addColorStop(1, 'rgba(100,104,118,0)')
    c.fillStyle = up; c.fillRect(bx - 4, 0, W + 8, Math.max(0, by - gap))
    var dn = c.createLinearGradient(0, by + gap, 0, H), ma = r.bands * r.mirror
    dn.addColorStop(0, 'rgba(100,104,118,0)'); dn.addColorStop(0.45, 'rgba(100,104,118,' + ma.toFixed(3) + ')'); dn.addColorStop(1, 'rgba(100,104,118,0)')
    c.fillStyle = dn; c.fillRect(bx - 4, by + gap, W + 8, Math.max(0, H - by - gap))
    // layers 0.4..1: rungs of light running toward the viewer; the lower copy is the faint reflection
    var n = Math.round(r.rungs), ang = 1 - r.round, rnd = r.round
    c.lineCap = 'round'
    for (k = 0; k < n; k++) {
      BD.rungState(k, n, bdPhase, bdRs)
      if (bdRs.fade <= 0.01) continue
      BD.parallaxOffset(0.4 + 0.6 * bdRs.z, px, py, r.depth, bdOff)
      var rcx = W * 0.5 + bdOff.x * W, rhy = H * r.horizon + bdOff.y * W
      var half = r.spread * bdRs.scale * W * 0.62 + 2, dy = bdRs.scale * Math.max(hy, H - hy) * 0.95 + 1
      var al = r.rungAlpha * bdRs.fade * (0.3 + 0.7 * bdRs.scale)
      c.lineWidth = Math.max(0.6, 0.5 + 1.6 * bdRs.scale)
      for (var sg = -1; sg <= 1; sg += 2) {
        var a2 = al * (sg < 0 ? 1 : r.mirror), y0 = rhy + sg * (gap + dy * 0.9)
        if (a2 <= 0.004) continue
        if (ang > 0.01) {          // angular: a flat run and a slant toward the middle, mirrored left and right
          c.strokeStyle = 'rgba(96,100,114,' + (a2 * ang * 0.32).toFixed(3) + ')'   // V324: a soft grey shadow under each white rung so it shows on a pale page
          c.beginPath(); c.moveTo(rcx - half, y0 + 1); c.lineTo(rcx - half * 0.35, y0 + 1); c.lineTo(rcx, y0 + 1 + sg * dy * 0.1); c.lineTo(rcx + half * 0.35, y0 + 1); c.lineTo(rcx + half, y0 + 1); c.stroke()
          c.strokeStyle = 'rgba(255,255,255,' + (a2 * ang).toFixed(3) + ')'
          c.beginPath()
          c.moveTo(rcx - half, y0); c.lineTo(rcx - half * 0.35, y0); c.lineTo(rcx, y0 + sg * dy * 0.1)
          c.lineTo(rcx + half * 0.35, y0); c.lineTo(rcx + half, y0); c.stroke()
        }
        if (rnd > 0.01) {          // round: a ring seen edge-on, upper or lower arc
          c.strokeStyle = 'rgba(96,100,114,' + (a2 * rnd * 0.32).toFixed(3) + ')'
          c.beginPath(); c.ellipse(rcx, rhy + 1, Math.max(1, half * 0.6), Math.max(1, gap + dy * 0.9), 0, sg < 0 ? Math.PI : 0, sg < 0 ? 2 * Math.PI : Math.PI); c.stroke()
          c.strokeStyle = 'rgba(255,255,255,' + (a2 * rnd).toFixed(3) + ')'
          c.beginPath(); c.ellipse(rcx, rhy, Math.max(1, half * 0.6), Math.max(1, gap + dy * 0.9), 0, sg < 0 ? Math.PI : 0, sg < 0 ? 2 * Math.PI : Math.PI); c.stroke()
        }
      }
    }
    // layers by depth: drifting specks (a fixed scatter, so a still frame is stable)
    var ns = Math.round(r.specks), tt = calm ? 0 : T / 1000
    for (i = 0; i < ns; i++) {
      BD.speckSeed(i, bdSeed)
      BD.parallaxOffset(0.3 + 0.7 * bdSeed.z, px, py, r.depth, bdOff)
      var sx = ((bdSeed.x + Math.sin(tt * 0.05 + i) * 0.015 + bdOff.x + 1) % 1) * W, sy = (bdSeed.y + Math.cos(tt * 0.04 + i * 1.7) * 0.015) * H + bdOff.y * W
      c.fillStyle = 'rgba(140,143,152,' + (0.2 + 0.24 * bdSeed.z).toFixed(3) + ')'
      c.beginPath(); c.arc(sx, sy, r.speckSize * (0.5 + 0.8 * bdSeed.z), 0, 6.2832); c.fill()
    }
    if (!bdShown) { bdShown = true; bdEl.style.opacity = '1' }
  }

  function drawSpaces (dt, alphaAll) {
    var S = ENG.S, P = CFG.plexus, calm = reduced
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.clearRect(0, 0, vw, vh)
    if (alphaAll <= 0.001) return
    var n = Math.min(POOL_MAX, vw < 700 ? Math.min(P.count, 60) : P.count)
    if (!calm) tsp += dt / 1000 * P.speed
    var plan = S.rotationPlan(CFG.spaces.enabled, tsp, CFG.spaces)
    drawBackdrop(dt, plan, calm)   // V323
    var yaw = calm ? 0.3 : tsp * 0.07 + 0.3, pitch = 0.38
    var cx = geo.slotX, cy = geo.slotY
    var idle = T - lastMove
    if (idle > 600) moveLevel *= Math.exp(-dt / 700)
    var att = falling ? 0 : Math.max(over ? 0.5 : 0, moveLevel)
    var rate = 1 - Math.exp(-dt / 550)
    var fieldT = calm ? FIELD_FADE + 5000 : T - FIELD_START
    var shake = GATE.shudder > 0.01 ? GATE.shudder * 6 : 0
    if (GATE.shudder > 0) GATE.shudder *= Math.exp(-dt / 320)
    var i, vis = 0
    for (i = 0; i < n; i++) {
      S.blendPoint(plan, i, n, tsp, pt)
      if (!S.project(pt, vw, vh, yaw, pitch, pj)) { psx[i] = NaN; psy[i] = NaN; continue }
      var appear = clamp01((fieldT - (i * 37 % 900)) / FIELD_FADE)
      if (appear <= 0) { psx[i] = NaN; psy[i] = NaN; continue }
      ppull[i] += (att * 0.8 * (0.6 + 0.4 * ((i * 7 % 10) / 10)) - ppull[i]) * rate
      var x = pj.sx + (cx - pj.sx) * ppull[i], y = pj.sy + (cy - pj.sy) * ppull[i]
      if (shake) { x += (Math.random() - 0.5) * shake; y += (Math.random() - 0.5) * shake }
      psx[i] = x; psy[i] = y
      psk[i] = pj.k * pt.s * P.size
      psa[i] = pt.a * appear * (0.4 + 0.6 * (1 - pj.depth * 0.75)) * INTRO.fieldOpacity * alphaAll
      vis++
    }
    // plexus lines: near points join; five alpha buckets keep it to five strokes
    if (P.lineAlpha > 0.005 && vis > 1) {
      var maxD = P.link * S.planLink(plan) * Math.max(0.6, Math.min(vw, vh) / 800)
      var cnt = S.linkPairs(psx, psy, n, maxD, n * 4, 5, ppairs, pdist)
      ctx.lineWidth = 0.7 * Math.max(0.6, P.size * 0.8)
      for (var bk = 0; bk < 5; bk++) {
        ctx.beginPath()
        var any = false
        for (i = 0; i < cnt; i++) {
          var a = ppairs[i * 2], b = ppairs[i * 2 + 1], q = (1 - pdist[i] / maxD) * Math.min(psa[a], psa[b])
          if (Math.min(4, Math.floor(q * 5)) !== bk) continue
          ctx.moveTo(psx[a], psy[a]); ctx.lineTo(psx[b], psy[b]); any = true
        }
        if (any) { ctx.strokeStyle = 'rgba(' + STAR_RGB + ',' + (P.lineAlpha * (0.2 + 0.2 * bk)).toFixed(3) + ')'; ctx.stroke() }
      }
    }
    ctx.fillStyle = INTRO.starColor
    for (i = 0; i < n; i++) {
      if (psx[i] !== psx[i]) continue
      var al = psa[i]; if (al <= 0.01) continue
      var tw = calm ? 1 : 0.85 + 0.15 * Math.sin(tsp * 2 + i)
      ctx.globalAlpha = Math.min(1, al * tw)
      var r = Math.max(0.5, 0.75 * psk[i])
      if (r > 1.5) ctx.drawImage(halo, psx[i] - r * 5, psy[i] - r * 5, r * 10, r * 10)
      ctx.beginPath(); ctx.arc(psx[i], psy[i], r, 0, 6.2832); ctx.fill()
    }
    ctx.globalAlpha = 1
    // the name of the space on show
    if (capEl) {
      var shown = plan.moving && plan.u > 0.5 ? plan.b : plan.a
      var txt = CFG.spaces.caption ? S.spaceInfo(shown).name + '  ·  ' + S.spaceInfo(shown).scale : ''
      if (txt !== lastCaption) { lastCaption = txt; capEl.textContent = txt }
      capEl.classList.toggle('is-on', !!txt && fieldT > FIELD_FADE && !falling)
    }
  }

  // the fall: streaks rush out of the middle, faster as the camera drops (main.js writes window.__omniGate.fallSpeed)
  var warp = [], warpV = 0.15
  function drawWarp (dt) {
    var tgt = typeof GATE.fallSpeed === 'number' && isFinite(GATE.fallSpeed) ? Math.max(0, Math.min(6, GATE.fallSpeed)) : 0.15
    warpV += (tgt - warpV) * (1 - Math.exp(-dt / 260))
    var cx = vw / 2, cy = vh / 2, maxR = Math.hypot(cx, cy) * 1.05, i, w
    if (!warp.length) for (i = 0; i < 90; i++) warp.push({ a: Math.random() * 6.2832, r: 6 + Math.random() * maxR, k: 0.4 + Math.random() })
    ctx.lineWidth = 0.9; ctx.lineCap = 'round'; ctx.strokeStyle = 'rgba(' + STAR_RGB + ',0.42)'
    ctx.beginPath()
    for (i = 0; i < warp.length; i++) {
      w = warp[i]
      var r0 = w.r
      w.r += (4 + w.r * 0.9) * warpV * w.k * dt / 1000
      if (w.r > maxR) { w.r = 6 + Math.random() * 30; w.a = Math.random() * 6.2832; r0 = w.r }
      var ca = Math.cos(w.a), sa = Math.sin(w.a), tail = Math.max(0, r0 - (w.r - r0) * 1.6)
      ctx.moveTo(cx + ca * tail, cy + sa * tail); ctx.lineTo(cx + ca * w.r, cy + sa * w.r)
    }
    ctx.stroke()
  }

  // energy particles riding just outside the loading beam (they look part of it)
  var beamP = [], beamAcc = 0
  function drawBeam (dt) {
    if (!barEl || !trackEl || reduced || falling) return
    var br = barEl.getBoundingClientRect(), tr = trackEl.getBoundingClientRect()
    if (br.width < 8) return
    var rainbow = barEl.classList.contains('is-rainbow'), i, p
    beamAcc += dt / 1000 * 46
    while (beamAcc >= 1 && beamP.length < 40) {
      beamAcc -= 1
      var side = Math.random() < 0.5 ? -1 : 1
      beamP.push({ x: br.left + Math.random() * br.width, y: tr.top + tr.height / 2 + side * tr.height * 0.4, vx: 10 + Math.random() * 34, vy: side * (6 + Math.random() * 20), life: 0, span: 700 + Math.random() * 900, r: 0.6 + Math.random() * 1.1 })
    }
    beamAcc = Math.min(beamAcc, 2)
    for (i = beamP.length - 1; i >= 0; i--) {
      p = beamP[i]; p.life += dt
      if (p.life >= p.span) { beamP.splice(i, 1); continue }
      p.x += p.vx * dt / 1000; p.y += p.vy * dt / 1000; p.vy *= Math.exp(-dt / 900)
      var u = p.life / p.span, al = Math.sin(Math.PI * u) * 0.85
      ctx.globalAlpha = al
      ctx.fillStyle = rainbow ? 'hsl(' + (((p.x - br.left) / 260) * 360 % 360).toFixed(0) + ',90%,55%)' : INTRO.starColor
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.2832); ctx.fill()
    }
    ctx.globalAlpha = 1
  }

  // ── V190: light shooting stars (after the landing) ─────────
  // Thin fading streaks on the boot canvas: one spawn event every SHOOT_GAP ms (1 or 2 streaks), angle biased down-left, short life,
  // low opacity. At most SHOOT_MAX_LIVE alive; cost is a couple of gradient strokes per frame. Nothing is spawned once the Enter click
  // starts the convergence, once the boot fades out, or under prefers-reduced-motion (that path never runs the frame loop at all).
  var shooters = [], nextShoot = -1
  function rnd (r) { return r[0] + Math.random() * (r[1] - r[0]) }
  function spawnShooter () {
    var tl = Math.random() < CONFIG.SHOOT_TL_SHARE      // V195: most streaks come from the top-left corner region toward 5 o'clock
    var a = (tl ? CONFIG.SHOOT_TL_ANGLE + (Math.random() + Math.random() - 1) * CONFIG.SHOOT_TL_SPREAD
              : CONFIG.SHOOT_ANGLE + (Math.random() + Math.random() - 1) * CONFIG.SHOOT_SPREAD) * Math.PI / 180
    shooters.push({
      x: tl ? vw * (-0.05 + Math.random() * 0.45) : vw * (0.25 + Math.random() * 0.8), y: tl ? vh * (-0.05 + Math.random() * 0.35) : vh * (-0.05 + Math.random() * 0.6),
      dx: Math.cos(a), dy: Math.sin(a), sp: rnd(CONFIG.SHOOT_SPEED) / 1000, len: rnd(CONFIG.SHOOT_LEN), life: rnd(CONFIG.SHOOT_LIFE), age: 0
    })
  }
  function drawShooters (dt, alphaAll, converging) {
    var i, sh
    if (!converging && T >= CONFIG.SHOOT_START && !boot.classList.contains('fade-out')) {
      if (nextShoot < 0) nextShoot = T + 300 + Math.random() * 500
      if (T >= nextShoot) {
        var n = Math.random() < CONFIG.SHOOT_DOUBLE ? 2 : 1
        while (n-- > 0 && shooters.length < CONFIG.SHOOT_MAX_LIVE) spawnShooter()
        nextShoot = T + rnd(CONFIG.SHOOT_GAP)
      }
    }
    if (!shooters.length) return
    ctx.lineWidth = 1.2; ctx.lineCap = 'round'
    for (i = shooters.length - 1; i >= 0; i--) {
      sh = shooters[i]; sh.age += dt
      if (sh.age >= sh.life) { shooters.splice(i, 1); continue }
      var u = sh.age / sh.life, env = Math.sin(Math.PI * u)            // fades in and out over its life
      var al = CONFIG.SHOOT_ALPHA * env * alphaAll
      if (al <= 0.004) continue
      var hx = sh.x + sh.dx * sh.sp * sh.age, hy = sh.y + sh.dy * sh.sp * sh.age, tl = sh.len * (0.5 + 0.5 * env)
      var gr = ctx.createLinearGradient(hx - sh.dx * tl, hy - sh.dy * tl, hx, hy)
      gr.addColorStop(0, 'rgba(' + SHOOT_RGB + ',0)'); gr.addColorStop(1, 'rgba(' + SHOOT_RGB + ',' + al.toFixed(3) + ')')
      ctx.strokeStyle = gr
      ctx.beginPath(); ctx.moveTo(hx - sh.dx * tl, hy - sh.dy * tl); ctx.lineTo(hx, hy); ctx.stroke()
    }
  }

  // Compositor animations (created on the first frame so they start with the first paint).
  var EASE_OUT_CUBIC = 'cubic-bezier(0.215, 0.61, 0.355, 1)'
  var comet = null
  // Flight path in px relative to the landing slot: a quadratic Bezier from off-screen top right to (0,0). The parameter
  // is eased (ease-out cubic), so the star decelerates into the glyph; keyframes sample it at equal times (linear between).
  function flightSamples () {
    var pad = geo.half * 2.2
    var p0x = (window.innerWidth - geo.slotX) + pad, p0y = -geo.slotY - pad       // fully off-screen, top right
    var cx = p0x * 0.42, cy = p0y * 0.62                                           // control point: bows the path (starts steeper, sweeps in leftwards)
    var out = [], prev = null
    for (var i = 0; i <= FLY_STEPS; i++) {
      var u = i / FLY_STEPS, e = easeOutCubic(u), q = 1 - e
      var x = q * q * p0x + 2 * q * e * cx, y = q * q * p0y + 2 * q * e * cy
      out.push({ u: u, x: x, y: y })
    }
    var vmax = 0
    for (i = 0; i <= FLY_STEPS; i++) {            // velocity (px per ms) by central differences, angle of travel
      var a0 = out[Math.max(0, i - 1)], a1 = out[Math.min(FLY_STEPS, i + 1)]
      var dtm = (a1.u - a0.u) * FLY_DUR
      out[i].sp = Math.hypot(a1.x - a0.x, a1.y - a0.y) / dtm
      out[i].ang = Math.atan2(a1.y - a0.y, a1.x - a0.x) * 180 / Math.PI
      if (out[i].sp > vmax) vmax = out[i].sp
    }
    for (i = 0; i <= FLY_STEPS; i++) out[i].k = vmax > 0 ? out[i].sp / vmax : 0
    geo.tail = Math.max(200, Math.min(900, vmax * 1000 * 0.38))     // tail length at full speed (px), ~380 ms of travel
    return out
  }
  function flyKeyframes (smp) {
    return smp.map(function (p) {
      return { translate: p.x.toFixed(1) + 'px ' + p.y.toFixed(1) + 'px', rotate: (FLY_SPIN * (1 - easeOutCubic(p.u))).toFixed(2) + 'deg', offset: p.u }
    })
  }
  function tailKeyframes (smp) {         // head at the star centre; scale-x = speed (tail length), opacity fades as it slows
    return smp.map(function (p) {
      var o = clamp01(p.k * 1.6) * 0.95
      return { translate: p.x.toFixed(1) + 'px ' + p.y.toFixed(1) + 'px', rotate: p.ang.toFixed(2) + 'deg', scale: (p.k).toFixed(3) + ' 1', opacity: o.toFixed(3), offset: p.u }
    })
  }
  function sizeComet () {
    comet.style.width = geo.tail.toFixed(0) + 'px'
    comet.style.marginLeft = (-geo.tail + geo.mx).toFixed(1) + 'px'
    comet.style.marginTop = 'calc(var(--boot-star) * -0.21 + ' + geo.my.toFixed(1) + 'px)'
  }
  function startAnimations (now) {
    st = now
    starEl.style.opacity = '1'
    var smp = flightSamples()
    sizeComet()
    var opts = function (o) { o.fill = o.fill || 'both'; return o }
    flyAnim = starEl.animate(flyKeyframes(smp), opts({ delay: FLY_START, duration: FLY_DUR, easing: 'linear' }))
    cometAnim = comet.animate(tailKeyframes(smp), opts({ delay: FLY_START, duration: FLY_DUR, easing: 'linear' }))
    cometAnim.onfinish = function () { if (comet.parentNode) comet.parentNode.removeChild(comet) }
    // the star is full white in flight and settles to its dimmer final alpha (CSS --boot-star-alpha) so the ⟐ stays readable
    var dimAnim = starEl.firstElementChild.animate([{ opacity: 1, offset: 0 }, { opacity: 1, offset: 0.78 }, { opacity: STAR_ALPHA, offset: 1 }],
      { delay: FLY_START, duration: FLY_DUR + 450, easing: 'ease-in-out', fill: 'both' })
    var popAnim = starEl.animate([{ scale: '1' }, { scale: '1.16' }, { scale: '1' }], { delay: M5_START, duration: M5_DUR, easing: 'ease-in-out', fill: 'none' })
    // spin-up: angle = integral of omega(u) over the 12-morph, sampled into keyframes
    var kf = [], ang = 0, N = 24, i
    for (i = 0; i <= N; i++) {
      var u = i / N
      kf.push({ rotate: (ang * 180 / Math.PI).toFixed(3) + 'deg', offset: u })
      var um = (i + 0.5) / N
      ang += OMEGA * (easeInOut(um) + BURST * Math.sin(Math.PI * um)) * (M12_DUR / N)
    }
    var spinUp = starEl.animate(kf, { delay: SPIN_START, duration: M12_DUR, easing: 'linear', fill: 'forwards' })
    var endDeg = ang * 180 / Math.PI
    var steady = starEl.animate([{ rotate: endDeg.toFixed(3) + 'deg' }, { rotate: (endDeg + 360).toFixed(3) + 'deg' }],
      { delay: SPIN_START + M12_DUR, duration: 10000, iterations: Infinity, easing: 'linear', fill: 'none' })
    ;[cometAnim, dimAnim, popAnim, spinUp, steady, flyAnim].forEach(function (an) { an.startTime = now })
    animsOn = true
  }

  function frame (ts) {
    if (!document.getElementById('omni-boot')) { ended = true; cleanup(); return }   // boot removed: stop
    raf = requestAnimationFrame(frame)
    var t0 = performance.now()
    if (!animsOn) startAnimations(ts)
    var dt = lastTs ? Math.min(ts - lastTs, 100) : 16     // drift step is clamped; the timeline itself is wall-clock
    if (lastTs) { stats.interval.push(ts - lastTs); if (stats.interval.length > 900) stats.interval.shift() }
    lastTs = ts
    T = ts - st

    var a = clamp01((T - M5_START) / M5_DUR)
    var b = clamp01((T - SPIN_START) / M12_DUR)
    var ea = easeInOut(a), eb = easeInOut(b)
    var key = ea.toFixed(3) + '|' + eb.toFixed(3)
    if (key !== lastKey) { lastKey = key; pathEl.setAttribute('d', pathFor(ea, eb)) }
    if (b >= 1 && URCHIN && !finalShown) showFinal(true)

    if (ENG && CFG) {       // V276: spaces + plexus, the beam's particles, the fall's streaks
      drawSpaces(dt, 1)
      if (!reduced) drawShooters(dt, 1, falling)
      drawBeam(dt)
      if (falling && !reduced) drawWarp(dt)
    } else {
      drawField(dt, 1)
      if (clickedAt >= 0 && T - clickedAt > CONVERGE_MS + 50) { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, canvas.width, canvas.height) }
    }
    var cost = performance.now() - t0
    stats.script.push(cost); if (stats.script.length > 900) stats.script.shift()
  }

  // ── Init ──────────────────────────────────────────────────
  halo = makeHalo()
  resizeField()
  seedStars()

  function onResize () {
    resizeField(); measure(); sizeBackdrop()
    if (reduced) { drawStatic(); return }
    if (animsOn && T < FLY_END && flyAnim) {       // still flying: re-aim at the new slot
      var smp = flightSamples()
      flyAnim.effect.setKeyframes(flyKeyframes(smp))
      if (comet && comet.parentNode) { sizeComet(); cometAnim.effect.setKeyframes(tailKeyframes(smp)) }
    }
  }
  window.addEventListener('resize', onResize)       // also covers orientation changes
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { if (document.getElementById('omni-boot')) onResize() })

  function drawStatic () {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, vw, vh)
    ctx.fillStyle = INTRO.starColor
    for (var i = 0; i < stars.length; i++) {
      var s = stars[i]; ctx.globalAlpha = s.a * 0.7 * INTRO.fieldOpacity
      ctx.beginPath(); ctx.arc(s.x * vw, s.y * vh, s.size * 0.7, 0, 6.2832); ctx.fill()
    }
    ctx.globalAlpha = 1
  }

  measure()
  window.__omniStarBoot = {
    stats: stats, reduced: reduced, mark: MARK, config: CONFIG, urchin: URCHIN && { coreR: URCHIN.coreR, tips: URCHIN.tips, hs: URCHIN.hs },
    breathing: function () { return !!breathAnim }, pathFor: pathFor, easeInOut: easeInOut, // pathFor/easeInOut: test hooks
    intro: INTRO, sanitizeIntro: sanitizeIntro, shooters: function () { return shooters.length },   // V190: test hooks

    state: function () { return { T: T, ended: ended, links: links.length, over: over, moveLevel: moveLevel, clickedAt: clickedAt, animsOn: animsOn, geo: geo } }
  }
  // V190: replay the intro without a reload (the dev panel calls this after saving). Only possible once the real boot is gone.
  // The untouched markup is re-created and this very script is run again (it re-reads the saved intro settings).
  if (!window.__omniBootPreview) {
    window.__omniBootPreview = function () {
      if (!SELF_SRC || document.getElementById('omni-boot')) return false
      var wrap = document.createElement('div')
      wrap.innerHTML = TEMPLATE
      var el = wrap.firstElementChild
      if (!el) return false
      var btn = el.querySelector('#boot-enter-btn'), bar = el.querySelector('#boot-progress-bar')
      if (bar) { bar.classList.add('is-complete'); bar.style.width = '100%' }
      var pc = el.querySelector('#boot-percent'); if (pc) pc.textContent = '100%'
      if (btn) { btn.classList.add('is-ready'); btn.textContent = 'Close preview' }
      var closed = false
      function close () {
        if (closed) return; closed = true
        window.removeEventListener('keydown', onKey)
        el.classList.add('fade-out')
        setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el) }, 1300)
      }
      function onKey (e) { if (e.key === 'Escape') close() }
      if (btn) btn.addEventListener('click', close)
      window.addEventListener('keydown', onKey)
      document.body.appendChild(el)
      var sc = document.createElement('script')
      sc.src = SELF_SRC.split('?')[0] + '?preview=' + Date.now()
      document.head.appendChild(sc)
      return true
    }
  }
  if (reduced) {
    pathEl.setAttribute('d', pathFor(1, 1))
    showFinal(false)
    starEl.style.opacity = '1'
    stars.length = Math.min(stars.length, 40)
    drawStatic()
    if (ENG && CFG) drawSpaces(0, 0.9)
  } else {
    pathEl.setAttribute('d', pathFor(0, 0))
    comet = document.createElement('span')      // tapered tail behind the flying star (compositor-animated)
    comet.className = 'boot-comet'
    comet.setAttribute('aria-hidden', 'true')
    markEl.insertBefore(comet, starEl)
    raf = requestAnimationFrame(frame)
  }
})()
