/**
 * systems/OmniFade.js (V332) - a short fade to black while something changes behind it (the lift, a door). SERVICES.fade.
 *
 * run(fn) fades the page to black, calls fn once it is dark, then fades back in. Returns a promise that resolves when it is light again.
 * With "Reduce motion" there is no fade: fn just runs. Only one fade at a time: a second run() while one is going runs fn at once without a fade.
 * Built with createElement; the cover is aria-hidden and never takes taps for longer than the fade.
 */
export default class OmniFade {
  constructor (win = window, options = {}) { this.win = win; this.doc = win.document; this.ms = Number.isFinite(options.ms) ? options.ms : 350; this.el = null; this.busy = false }
  _reduced () { try { return !!this.win.matchMedia('(prefers-reduced-motion: reduce)').matches } catch (_) { return false } }
  get isFading () { return this.busy }
  run (fn) {
    const safe = () => { try { return fn && fn() } catch (_) { return undefined } }
    if (this.busy || this._reduced() || this.ms <= 0) { safe(); return Promise.resolve() }
    this.busy = true
    const d = this.doc, el = d.createElement('div')
    el.setAttribute('aria-hidden', 'true'); el.id = 'omni-fade'
    el.style.cssText = 'position:fixed;inset:0;background:#000;opacity:0;z-index:2000;pointer-events:all;transition:opacity ' + this.ms + 'ms ease'
    d.body.appendChild(el); this.el = el
    return new Promise((resolve) => {
      const wait = (n) => new Promise(r => this.win.setTimeout(r, n))
      this.win.requestAnimationFrame(() => { el.style.opacity = '1' })
      wait(this.ms + 60).then(() => { safe(); return wait(120) }).then(() => { el.style.opacity = '0'; return wait(this.ms + 60) }).then(() => { el.remove(); this.el = null; this.busy = false; resolve() })
    })
  }
  destroy () { if (this.el) this.el.remove(); this.el = null; this.busy = false }
}
