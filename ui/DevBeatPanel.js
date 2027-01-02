/**
 * ui/DevBeatPanel.js - DevBeat: DEV ONLY (V345, Developer drawer slot 9). Pick a song file, it finds the tempo (BPM) and first beat and gives you the
 * playlist line to paste. The maths is utils/DevBeatModel.js; this panel only decodes the file and shows the answer. Nothing is uploaded: the file is
 * decoded in this page. You can also tap along to check a tempo. No user-facing module imports this file. Text goes in with textContent / .value only.
 * A detector cannot tell 87 from 174, so half and double time are listed and you choose.
 */
import OmniSettingsPanelBase from './OmniSettingsPanelBase.js'
import * as Beat from '../utils/DevBeatModel.js'

export const PANEL_ID = 'devbeat'
export const NAV_ITEM = '⟐DevBeat'
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e }

export default class DevBeatPanel extends OmniSettingsPanelBase {
  constructor () {
    super({ id: PANEL_ID, label: '⟐DevBeat', iconLabel: '⟐DB', navItems: [NAV_ITEM], className: 'dbt-panel', devOnly: true, bannerText: 'DEV ONLY: finds the tempo and first beat of a song file. Nothing is uploaded or saved.' })
    this._last = null; this._taps = []
  }
  refresh () {}
  _msg (t, kind = '') { const m = this.body && this.body.querySelector('[data-ref="msg"]'); if (m) { m.textContent = t; m.className = 'oss-msg' + (kind ? ' is-' + kind : '') } }
  _show (name, r) {
    const out = this.body.querySelector('[data-ref="out"]'); out.textContent = ''
    if (!r.ok) { this._msg(r.error, 'err'); return }
    this._last = { name, r }
    out.append(el('div', 'oss-sec', 'Tempo: ' + r.bpm + ' BPM'), el('div', 'oss-dim', 'First beat at ' + r.firstBeat + ' s. Confidence ' + Math.round(r.confidence * 100) + '%. Clean beats are usually right; a loose or changing tempo is not.'))
    const alts = el('div', 'oss-row')
    for (const a of r.alternatives) { const b = el('button', 'oss-btn', a.bpm + ' (' + a.note + ')'); b.type = 'button'; b.addEventListener('click', () => this._pick(a.bpm)); alts.appendChild(b) }
    out.appendChild(alts); this._line()
    this._msg('Done. If it is half or double what you hear, press the other one.', 'ok')
  }
  _pick (bpm) { if (!this._last) return; this._last.r = { ...this._last.r, bpm }; this._line() }
  _line () {
    const t = this.body.querySelector('[data-ref="line"]'); t.value = this._last ? Beat.entry(this._last.name, this._last.r) : ''
  }
  async _read (file) {
    this._msg('Reading ' + file.name + ' ...')
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext; if (!Ctx) { this._msg('This browser cannot decode audio here.', 'err'); return }
      const ctx = new Ctx(), buf = await ctx.decodeAudioData(await file.arrayBuffer()); if (ctx.close) ctx.close()
      const n = buf.length, mono = new Float32Array(n), ch = buf.numberOfChannels
      for (let c = 0; c < ch; c++) { const d = buf.getChannelData(c); for (let i = 0; i < n; i++) mono[i] += d[i] / ch }
      await new Promise(r => setTimeout(r, 20))
      this._show(file.name, Beat.analyse(mono, buf.sampleRate))
    } catch (e) { this._msg('Could not read that file: ' + (e && e.message ? e.message : 'unknown'), 'err') }
  }
  _tap () {
    const now = performance.now(); if (this._taps.length && now - this._taps[this._taps.length - 1] > 2500) this._taps = []
    this._taps.push(now); if (this._taps.length > 12) this._taps.shift()
    const n = this._taps.length, out = this.body.querySelector('[data-ref="tap"]')
    if (n < 3) { out.textContent = 'Keep tapping...'; return }
    const bpm = Math.round(60000 / ((this._taps[n - 1] - this._taps[0]) / (n - 1)) * 10) / 10; out.textContent = 'Tapped tempo: ' + bpm + ' BPM'
  }
  buildBody (body) {
    const file = el('input'); file.type = 'file'; file.accept = 'audio/*'; file.setAttribute('aria-label', 'Song file'); file.addEventListener('change', () => { const f = file.files && file.files[0]; file.value = ''; if (f) this._read(f) })
    const out = el('div'); out.setAttribute('data-ref', 'out')
    const line = el('textarea', 'oss-input is-wide'); line.rows = 2; line.readOnly = true; line.setAttribute('data-ref', 'line'); line.setAttribute('aria-label', 'Playlist line')
    const copy = el('button', 'oss-btn', 'Copy playlist line'); copy.type = 'button'; copy.addEventListener('click', () => { try { navigator.clipboard.writeText(line.value); this._msg('Copied.', 'ok') } catch (_) { line.select(); this._msg('Press copy on the selected text.') } })
    const tap = el('button', 'oss-btn', 'Tap the beat'); tap.type = 'button'; tap.addEventListener('click', () => this._tap())
    const tapOut = el('div', 'oss-dim'); tapOut.setAttribute('data-ref', 'tap')
    const msg = el('div', 'oss-msg'); msg.setAttribute('role', 'status'); msg.setAttribute('aria-live', 'polite'); msg.setAttribute('data-ref', 'msg')
    body.append(el('div', 'oss-sec', 'Song file'), file, out, el('div', 'oss-sec', 'Playlist line'), line, copy, el('div', 'oss-sec', 'Tap to check'), tap, tapOut, msg, el('div', 'oss-dim', 'Put the number in assets/music/playlist.json as bpm (and firstBeat) for that song.'))
  }
}
