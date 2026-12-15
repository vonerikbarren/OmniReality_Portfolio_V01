/**
 * ui/OmniCuesPanel.js (V317) - the Cues panel: build the cue track of the master Expression with taps, no typing of commands.
 * The clock row shows where the wallpaper video (or the preview playhead) is; "Show selected here" / "Hide selected here" add a cue for the selected node at the clock time;
 * the list edits each cue (nudge, move to the clock, remove); the grid row sets the bpm, the first beat and the bars, with tap tempo.
 * Movable like the other panels. Built from createElement, plain text only. All state lives in SERVICES.cues (rules: utils/OmniCueModel.js).
 */
import { SERVICES } from '../utils/OmniExtraKinds.js'
import * as M from '../utils/OmniCueModel.js'
import { makePanelMovable } from './OmniPanelDrag.js'

let live = null
const el = (tag, css, text) => { const e = document.createElement(tag); if (css) e.style.cssText = css; if (text !== undefined) e.textContent = text; return e }
const btn = (label, title, fn, on = false) => { const b = el('button', 'font-size:11px;padding:3px 8px;margin:0 3px 3px 0;cursor:pointer;' + (on ? 'background:#3b5bd9;color:#fff;border:1px solid #8fa8ff' : ''), label); b.type = 'button'; b.title = title; b.addEventListener('click', fn); return b }
const row = (...kids) => { const r = el('div', 'display:flex;flex-wrap:wrap;align-items:center;gap:4px;margin:4px 0'); r.append(...kids); return r }
const field = (w, ph, type = 'text') => { const i = el('input', 'font-size:11px;width:' + w + 'px'); i.type = type; i.placeholder = ph; return i }
export function closeCuesPanel () { if (live) { live.close(); live = null } }
export const cuesPanelOpen = () => !!live

export function openCuesPanel (svc) {
  closeCuesPanel(); if (typeof document === 'undefined') return null
  const root = el('div', 'position:fixed;left:12px;top:84px;width:min(400px,96vw);max-height:78vh;z-index:9000;background:rgba(12,16,26,.95);color:#e8eefc;border:1px solid #3b4b72;border-radius:8px;padding:8px;font:12px system-ui,sans-serif;display:flex;flex-direction:column')
  root.id = 'omni-cues-panel'
  const head = el('div', 'display:flex;align-items:center;gap:6px;margin-bottom:6px'); head.dataset.testid = 'ocp-handle'
  head.append(el('div', 'flex:1;font-weight:600', 'Cues'), btn('Close', 'Close the cues panel', () => closeCuesPanel()))
  const body = el('div', 'overflow:auto;flex:1;min-height:40px'); body.dataset.testid = 'ocp-body'
  const msgBox = el('div', 'color:#ffb36b;min-height:14px;margin-top:4px'); msgBox.dataset.testid = 'ocp-msg'
  root.append(head, body, msgBox)
  const say = (t, bad = false) => { msgBox.style.color = bad ? '#ffb36b' : '#9fe0b0'; msgBox.textContent = t }
  const run = (r, okText = '') => { if (r && r.ok === false) say(r.error || 'That did not work.', true); else say(okText); return r }
  let clockLabel = null, slider = null, clearArmed = false

  const clockText = () => { const n = svc.now(); const s = svc.state(); const bar = n.bar && n.bar.bar > 0 ? '  bar ' + n.bar.bar + '.' + n.bar.beat : ''; return n.source === 'none' ? 'No clock: set a video wallpaper, or turn the preview on' : (n.source === 'video' ? 'Video ' : 'Preview ') + n.when + ' / ' + M.formatTime(n.duration) + (n.playing ? '  playing' : '  paused') + bar + (s.enabled ? '' : '  (track OFF)') }
  const tickClock = () => { if (!clockLabel) return; clockLabel.textContent = clockText(); const n = svc.now(); if (slider && document.activeElement !== slider) { slider.max = String(Math.max(1, n.duration)); slider.value = String(n.t) } }
  const nowT = () => { const n = svc.now(); return n.source === 'none' ? null : n.t }
  const snapIf = (t) => (svc.get().bpm > 0 && snapBox?.checked ? M.snapToBeat(svc.get(), t) : Math.round(t * 1000) / 1000)
  let snapBox = null

  function draw () {
    const s = svc.get(); body.textContent = ''; clearArmed = false
    // ── the clock ──
    clockLabel = el('div', 'color:#9fb0d8;margin-bottom:2px'); clockLabel.dataset.testid = 'ocp-clock'
    const st = svc.state()
    slider = el('input', 'flex:1;min-width:120px'); slider.type = 'range'; slider.min = '0'; slider.max = String(Math.max(1, st.duration || 20)); slider.step = '0.05'; slider.value = String(st.t); slider.disabled = st.source !== 'preview'; slider.title = st.source === 'preview' ? 'Scrub the preview playhead' : 'Only the preview playhead can be scrubbed here; the video has its own controls'
    slider.addEventListener('input', () => { svc.seek(Number(slider.value)); tickClock() })
    body.append(clockLabel, row(btn('Preview ' + (st.source === 'preview' ? 'on' : 'off'), 'A playhead of our own, for testing with no video', () => { svc.preview(st.source !== 'preview'); draw() }, st.source === 'preview'),
      btn(st.playing && st.source === 'preview' ? 'Pause' : 'Play', 'Play or pause the preview playhead', () => { const r = st.playing ? svc.pause() : svc.play(); run(r); draw() }), slider))
    // ── add at the clock ──
    snapBox = el('input'); snapBox.type = 'checkbox'; snapBox.checked = s.bpm > 0; snapBox.disabled = !(s.bpm > 0); snapBox.title = 'Snap new cue times to the beat grid (needs a bpm)'
    const sel = () => svc.selectedId?.() ?? null
    const quick = (action) => { const id = sel(); const t = nowT(); if (!id) return say('Select a node first.', true); if (t === null) return say('There is no clock yet: set a video wallpaper or turn the preview on.', true); const r = run(svc.add({ action, t: snapIf(t), targets: [id] }), ''); if (r.ok) say('Cue ' + r.cue.id + ': ' + action + ' ' + id + ' at ' + M.formatTime(r.cue.t)) }
    const q = row(btn('Show selected here', 'A cue: the selected node appears at the clock time (it starts hidden)', () => quick('show')), btn('Hide selected here', 'A cue: the selected node goes away at the clock time', () => quick('hide')), el('label', 'font-size:11px;color:#9fb0d8', 'snap'), snapBox)
    q.dataset.testid = 'ocp-quick'; body.append(q)
    // ── custom add ──
    const kind = el('select', 'font-size:11px'); for (const [v, t] of [['show', 'show'], ['hide', 'hide'], ['command', 'run']]) { const o = el('option', '', t); o.value = v; kind.append(o) }
    const what = field(150, 'node ids, or Omni command'); const when = field(60, 'when (now)')
    what.maxLength = M.LIMITS.line; when.title = 'Seconds (42.5), minutes (0:42) or a bar (bar 12 beat 3, needs a bpm). Empty = the clock time.'
    const useSel = btn('Use selected', 'Put the selected node id in the box', () => { const id = sel(); if (id) what.value = what.value && kind.value !== 'command' ? what.value + ',' + id : id; else say('Select a node first.', true) })
    const add = btn('+ Add', 'Add this cue', () => {
      let t = when.value.trim() ? M.parseWhen(s, when.value) : nowT(); if (t === null) return say(when.value.trim() ? 'Could not read the time "' + when.value + '": use 42.5, 0:42 or bar 12 beat 3 (bar needs a bpm).' : 'There is no clock yet: type a time.', true)
      const raw = kind.value === 'command' ? { action: 'command', t, line: what.value } : { action: kind.value, t, targets: what.value.split(/[\s,]+/).filter(Boolean) }
      const r = run(svc.add(raw)); if (r.ok) { say('Cue ' + r.cue.id + ' added at ' + M.formatTime(r.cue.t)); what.value = ''; when.value = '' }
    })
    const c = row(kind, what, when, useSel, add); c.dataset.testid = 'ocp-custom'; body.append(c)
    // ── the list ──
    const list = svc.list(); const box = el('div', 'border:1px solid #2a3556;border-radius:6px;padding:4px;margin:6px 0;max-height:240px;overflow:auto'); box.dataset.testid = 'ocp-list'
    if (!list.length) box.append(el('div', 'color:#9fb0d8;padding:4px', 'No cues yet. Select a node, then tap "Show selected here" while the video plays.'))
    for (const cu of list) {
      const r = row(el('span', 'min-width:84px;font-weight:600', cu.when), el('span', 'min-width:44px;color:#9fb0d8', cu.action === 'command' ? 'run' : cu.action), el('span', 'flex:1;word-break:break-all', cu.what + (cu.name ? '  [' + cu.name + ']' : '')),
        btn('\u2212', 'Half a second earlier', () => run(svc.move(cu.id, Math.max(0, cu.t - 0.5)))), btn('+', 'Half a second later', () => run(svc.move(cu.id, cu.t + 0.5))),
        btn('Now', 'Move this cue to the clock time', () => { const t = nowT(); if (t === null) return say('There is no clock yet.', true); run(svc.move(cu.id, snapIf(t))) }),
        btn('\u2715', 'Remove this cue', () => run(svc.remove(cu.id)))); r.dataset.testid = 'ocp-cue-' + cu.id; box.append(r)
    }
    body.append(box)
    // ── the grid ──
    const bpm = field(52, 'bpm', 'number'); bpm.value = s.bpm || ''; bpm.min = '20'; bpm.max = '300'; bpm.step = '0.5'; const off = field(52, 'first beat s', 'number'); off.value = s.offset; off.step = '0.05'; const bars = field(40, 'beats/bar', 'number'); bars.value = s.beatsPerBar; bars.min = '1'; bars.max = '8'
    const tapOut = el('span', 'color:#9fb0d8', s.bpm ? s.bpm + ' bpm' : 'no grid')
    const g = row(el('span', '', 'Grid'), bpm, off, bars, btn('Set', 'Set the beat grid (bpm 0 or empty = off). It only snaps and displays; cues stay in seconds.', () => { const t = svc.get(); t.beatsPerBar = Number(bars.value) || 4; svc.set(t); run(svc.setBpm(Number(bpm.value) || 0, Number(off.value) || 0), 'Grid set'); draw() }),
      btn('Tap', 'Tap along to the music; after 3 taps the bpm is set', () => { const r = svc.tap(); tapOut.textContent = r.taps < 3 ? 'tap ' + r.taps + ': keep tapping' : r.bpm + ' bpm'; if (r.taps >= 3) bpm.value = r.bpm }), btn('Reset taps', 'Start the taps over', () => { svc.resetTaps(); tapOut.textContent = 'taps cleared' }), tapOut)
    g.dataset.testid = 'ocp-grid'; body.append(g)
    // ── track ──
    const clr = btn('Clear all', 'Remove every cue (tap twice)', () => { if (!clearArmed) { clearArmed = true; clr.textContent = 'Sure? tap again'; return } const r = svc.clear(); say(r.removed + ' cue(s) removed'); draw() })
    body.append(row(btn(s.enabled ? 'Track on' : 'Track OFF', 'Turn the whole cue track on or off (nodes go back as they were when it is off)', () => { svc.enable(!s.enabled); draw() }, s.enabled), clr))
    tickClock()
  }
  const evs = ['omni:cues-changed', 'omni:node-selected']
  const on = () => { if (root.contains(document.activeElement) && document.activeElement?.tagName === 'INPUT' && document.activeElement.type !== 'range') return; draw() }
  for (const n of evs) window.addEventListener(n, on)
  const timer = setInterval(tickClock, 250)
  document.body.appendChild(root); const mover = makePanelMovable(root, head, 'cues'); draw()
  live = { root, close () { clearInterval(timer); for (const n of evs) window.removeEventListener(n, on); mover.destroy(); root.remove() } }; return root
}
