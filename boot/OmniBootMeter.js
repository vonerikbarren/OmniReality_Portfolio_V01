/**
 * boot/OmniBootMeter.js (V320): the percentage on the opening screen's loading bar. A classic script (no import), loaded before main.js.
 * It is honest, not a timer:
 *   0 to 85 %   the JavaScript files of the app that have arrived, out of the number the LAST visit needed (kept in localStorage 'omni:boot-modules:v1';
 *               the very first visit uses an estimate). It never passes 85 on its own.
 *   92 %        main.js is running (every file has arrived and been read)        window.__omniBoot.stage(1)
 *   97 %        the modules are registered, the scene is about to start          window.__omniBoot.stage(2)
 *   100 %       the scene has started and Enter is ready                         window.__omniBoot.stage(3)  (also stores the file count for next time)
 * The number only goes up. If a file never arrives the bar stops where it is, which is the truth. Window.__omniBoot.percent() reads it.
 */
(function () {
  var DEFAULT_EXPECT = 250, KEY = 'omni:boot-modules:v1'
  var bar = document.getElementById('boot-progress-bar'), pct = document.getElementById('boot-percent')
  var track = bar && bar.parentNode
  var expect = DEFAULT_EXPECT
  try { var v = parseInt(localStorage.getItem(KEY), 10); if (v >= 20 && v <= 5000) expect = v } catch (e) { /* no storage */ }
  var stage = 0, shown = 0
  function jsCount () {
    try { var es = performance.getEntriesByType('resource'), n = 0; for (var i = 0; i < es.length; i++) if (/\.js(\?|#|$)/.test(es[i].name)) n++; return n } catch (e) { return 0 }
  }
  function target () {
    if (stage >= 3) return 100
    if (stage === 2) return 97
    if (stage === 1) return 92
    return Math.min(85, Math.floor(jsCount() / expect * 85))
  }
  function paint () {
    if (bar) bar.style.width = shown + '%'
    if (pct) pct.textContent = shown + '%'
    if (track) track.setAttribute('aria-valuenow', String(shown))
  }
  function tick () {
    var t = target()
    if (t > shown) { shown = Math.min(t, shown + Math.max(1, Math.ceil((t - shown) * 0.3))); paint() }
    if (shown < 100) setTimeout(tick, 120)
  }
  window.__omniBoot = {
    stage: function (n) {
      if (!(n > stage)) return
      stage = n
      if (n >= 3) { try { localStorage.setItem(KEY, String(jsCount())) } catch (e) { /* no storage */ } shown = 100; paint() }
    },
    percent: function () { return shown }
  }
  paint(); tick()
})()
