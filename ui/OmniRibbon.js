/**
 * ui/OmniRibbon.js — ⟐OmniRibbon (V169): an Excel-"Home"-style toolbar right under the GlobalBar.
 *
 * The GlobalBar's top-level menu categories are the "File" of the Realities world: they cascade
 * DOWN into one item at a time. The ribbon takes the same idea one level up: the tools you reach for
 * most, laid out flat as large icon + label buttons in captioned groups, in tabs so more can be
 * added later.
 *
 *   Tabs        OmniStar · Home · Create · Tools · Sandbox · Inspector · Realities · Time & Value · Hands      (V227: RIBBON_LAYOUT / RIBBON_ORDER below)
 *   Body        groups of buttons, a caption under each group, thin separators, horizontal scroll
 *   Collapse    chevron at the right (and double-click a tab) -> tabs only; tab + collapsed persist
 *   Phones      <= 700px: tabs row only; tapping a tab drops its body over the scene as an overlay,
 *               tap the tab again / outside / Escape closes it; 44px+ tap targets
 *
 * HONESTY RULES — every button reuses something that already exists:
 *   - panels open through the same `omni:nav-select {item}` the drawers dispatch;
 *   - toggles dispatch the same events the keyboard handlers / Hand cells do (omni:system-toggle,
 *     omni:pad-toggle, omni:osh-toggle, ...); the hand-menu buttons .click() the real Hand cells,
 *     exactly like main.js's 1-4 / Shift key bindings;
 *   - "key" in a tooltip is only ever a binding that really exists (main.js keydown handlers,
 *     ui/OmniKeyboardShortcutsPanel.js). Otherwise it is "—".
 *   - Ctrl/Cmd+F1 was NOT bound: main.js already routes every F1 to the terminal tunnel.
 *
 * Every button carries data-omni-tip / -key / -desc, which ⟐OmniNotify (utils/OmniNotifyHub.js)
 * shows on hover / focus / long-press.
 *
 * Layout: the ribbon owns utils/OmniLayout's --omni-ribbon-h (tabs + body when docked, tabs only
 * when collapsed / on phones) so everything anchored under the bar can follow. Its left edge is
 * --omni-ribbon-left (the docked OmniNotify box sits to its left).
 *
 * Module contract: constructor / init / update / destroy / onResize.
 */

import * as WindowManager from './WindowManager.js'
import * as HandBanner from '../utils/OmniHandBanner.js'
import {
  BAR_H, initLayout, setRibbonHeight, computeRibbonHeight,
  PHONE_MAX, RIBBON_TABS_H_DESKTOP as TABS_H_DESKTOP, RIBBON_TABS_H_PHONE as TABS_H_PHONE, RIBBON_BODY_H as BODY_H,
  RIBBON_STORAGE_KEY as STORAGE_KEY,
} from '../utils/OmniLayout.js'
import { INSPECTOR_SECTIONS } from '../utils/OmniInspectorSections.js'
import * as PrimaryTime from '../utils/PrimaryTime.js'
import * as TerminalShells from '../utils/TerminalShells.js'   // V192: the terminals' master on / off (pressed state of the Terminal button)
import * as TL from '../utils/OmniTimeline.js'
import { EYE_GLYPH } from '../utils/OmniGlyphs.js'

export { STORAGE_KEY, PHONE_MAX, TABS_H_DESKTOP, TABS_H_PHONE, BODY_H }
export { INSPECTOR_SECTIONS }   // V170: the list lives in utils/OmniInspectorSections.js (shared with the Inspector's own icon strip)

// ── Tiny action helpers (each is one real, existing event / handler) ──────────

const ev = (name, detail) => window.dispatchEvent(new CustomEvent(name, { detail }))
const nav = (item) => () => ev('omni:nav-select', { drawer: 'ribbon', item, parent: null, path: `ribbon/${item}` })
const sys = (system) => () => ev('omni:system-toggle', { system })
const note = (name, desc) => ev('omni:notify-info', { name, desc, holdMs: 3500 })
/** Same trick as main.js's HAND_KEY_BINDINGS: click the real Hand cell so every existing behaviour runs. */
const cell = (selector, what) => () => {
  const b = document.querySelector(selector)
  if (b && !b.disabled) b.click()
  else note(what, 'That hand cell is not available right now.')
}
/** V193: Reset HUD. Forget the saved window sizes, re-dock the OmniNotify box, put the userCompass back; nothing else is touched. */
function resetHud () {
  let n = 0
  try { n = WindowManager.resetWindowSizes() } catch (_) { /* chrome not ready */ }
  try { window.dispatchEvent(new CustomEvent('omni:hud-reset', { detail: {} })) } catch (_) { /* no window */ }
  try { window.dispatchEvent(new CustomEvent('omni:user-compass-set', { detail: { resetPos: true } })) } catch (_) { /* no window */ }
  try { window.dispatchEvent(new CustomEvent('omni:layout-changed')) } catch (_) { /* no window */ }
  try { window.dispatchEvent(new CustomEvent('omni:notify-info', { detail: { name: '↺ Reset HUD', desc: `Window sizes reset (${n} open), OmniNotify re-docked, userCompass back in place.` } })) } catch (_) { /* no window */ }
  return n
}
const fakeKey = (key, code) => () => window.dispatchEvent(new KeyboardEvent('keydown', { key, code, bubbles: true }))

// ── The tab table ─────────────────────────────────────────────────────────────
// b(id, icon, label, key, desc, run, extras)  extras: { pressed(s), dim(s), name }

const b = (id, icon, label, key, desc, run, extra = {}) => ({ id, icon, label, key, desc, run, name: label, ...extra })
/** V190: which hand a Hands-tab button belongs to (lh / rh / oh / ch). A divider is drawn wherever the hand changes between two neighbours. */
const HAND_TAG = { lh: 'lh', rh: 'rh', omnihand: 'oh', conscious: 'ch' }
export const handDividerBetween = (prev, cur) => !!prev && (prev.hand ?? null) !== (cur.hand ?? null) && !!((prev.hand ?? null) || (cur.hand ?? null))

/**
 * V227: the long Home and Realities tabs are split by job. The buttons themselves are unchanged (same ids, same behaviour); only which tab and group
 * they sit in. To add a button later, put it in the tab it belongs to by adding its id to a list below, or add a new button to the right tab above.
 *   Home          Dashboard, Navigation, Windows, Sound, Assistance
 *   Create        Draw · Nodes · Media nodes
 *   Tools         Build · Studio · Editors
 *   Sandbox       Remix and the Sandbox (more experiments will live here)
 *   Realities     Realities, Axes, Scopes, Save          Time & Value   Chronos, Value
 */
export const RIBBON_LAYOUT = {
  create:  { id: 'create',  label: 'Create',  icon: '✚', tip: 'Create tab: draw nodes and make special and media nodes', groups: [
    ['Draw', ['draw', 'draw-static', 'draw-dynamic', 'draw-behavior']],
    ['Nodes', ['path-node', 'terminal-shell', 'note-node', 'sticky-note', 'flash-node', 'rhythm-node', 'epistemics-node', 'stored-video-node', 'stored-reality-node', 'edge-node', 'source-node', 'node-order', 'floor-panels', 'voxel-rooms']],
    ['Media nodes', ['sound-node', 'music-node', 'song-node', 'mix-node', 'doc-node', 'poly-node']],
    ['Time and logic', ['time-node', 'time-pad', 'claim-node']] ] },
  tools:   { id: 'tools',   label: 'Tools',   icon: '⬢', tip: 'Tools tab: code, scanning, dimensions, studios and editors', groups: [
    ['Build', ['transform-bar', 'omni-ide', 'omni-acquisitioner', 'omni-scan', 'omni-meter', 'omni-pointing', 'omni-dimensions', 'omni-vibration']],
    ['Studio', ['mixer', 'translator', 'presenter', 'gallery', 'sound-settings', 'expression-settings', 'expression', 'beatpad', 'browser', 'omnidj']],
    ['Editors', ['song-editor', 'mix-editor', 'doc-editor', 'poly-editor', 'audio-library']] ] },
  sandbox: { id: 'sandbox', label: 'Sandbox', icon: '⚗', tip: 'Sandbox tab: experiments kept apart from your portfolio', groups: [
    ['Experiments', ['omni-sandbox', 'omni-remix', 'omni-remix-sparks']],
    ['Painter', ['omni-paint', 'omni-paint-undo', 'omni-paint-mode', 'omni-paint-lab']],
    ['Demos', ['omni-demo-meaning']],
    ['Lineup', ['lineup-walk', 'lineup-prev', 'lineup-next', 'lineup-numbers']],
    ['Pages', ['docwin-back', 'docwin-fwd']] ] },
  timevalue: { id: 'timevalue', label: 'Time & Value', icon: '⧖', tip: 'Time & Value tab: OmniChronos controls and the OmniStore, exchange and wallet', groups: [
    ['Chronos', ['chronos', 'chronos-play', 'chronos-back', 'chronos-fwd', 'chronos-start', 'chronos-add', 'chronos-marker', 'time-ruler']],
    ['Value', ['store', 'exchange', 'wallet', 'talent', 'store-settings', 'dev-store']] ] },
}
/** Order of the tabs left to right. Anything not listed keeps its place at the end, so a tab added later still shows. */
export const RIBBON_ORDER = ['omnistar', 'home', 'create', 'tools', 'sandbox', 'inspector', 'realities', 'timevalue', 'hands']

export function rearrange (base) {
  const all = new Map(); for (const t of base) for (const g of t.groups) for (const btn of g.btns) all.set(btn.id, btn)
  const used = new Set(), tabs = new Map()
  for (const def of Object.values(RIBBON_LAYOUT)) {
    const groups = def.groups.map(([caption, ids]) => ({ caption, btns: ids.map(id => all.get(id)).filter(Boolean) })).filter(g => g.btns.length)
    for (const g of groups) for (const btn of g.btns) used.add(btn.id)
    tabs.set(def.id, { id: def.id, label: def.label, icon: def.icon, tip: def.tip, groups })
  }
  const out = []
  for (const t of base) {   // the old tabs, minus what moved out; an emptied group disappears
    const groups = t.groups.map(g => ({ ...g, btns: g.btns.filter(btn => !used.has(btn.id)) })).filter(g => g.btns.length)
    if (groups.length) out.push({ ...t, groups })
  }
  for (const t of tabs.values()) out.push(t)
  const rank = (t) => { const i = RIBBON_ORDER.indexOf(t.id); return i < 0 ? 999 : i }
  return out.map((t, i) => [t, i]).sort((a, b) => rank(a[0]) - rank(b[0]) || a[1] - b[1]).map(x => x[0])
}

function buildTabs () {
  const padBtn = (hand, label, name) => b(`pad-${hand}`, '⚇', label, '—',
    `Show or hide ${name}'s movement pad (the same as its ⚇ cell). Pad on/off is reported back by the pad itself.`,
    (s) => ev('omni:pad-toggle', { hand, visible: !s.pads[hand] }), { name: `${name} pad`, pressed: (s) => !!s.pads[hand], hand: HAND_TAG[hand] })
  // V187: one hand on its own (the pair buttons above switch two at once). Hiding a hand never closes its pad.
  const handShow = (hand, label, name, icon) => b(`show-${hand}`, icon, label, '—',
    `Shows or hides ${name} on its own (the pair buttons switch two hands at once). Hiding a hand never closes its pad or tunnel; keys 1-4 / Shift and the menus on this tab keep working.`,
    (s) => ev('omni:hand-visible-set', { hand, visible: !s.handShown[hand] }), { name: `${name} shown`, pressed: (s) => !!s.handShown[hand], hand: HAND_TAG[hand] })
  const handSettings = (item, label, hand, extraDesc) => b(`set-${hand}`, '⚙', label, '—',
    `Opens ⟐OmniHands on the ${label} view: speed, pad-on-start, pad dock${extraDesc}.`, nav(item), { name: `${label} settings`, hand: HAND_TAG[hand] })

  const base = [
    {
      id: 'omnistar', label: 'OmniStar', icon: '✧',
      tip: 'OmniStar tab — the user guide and the search',
      groups: [
        { caption: 'OmniStar', btns: [
          b('docs', '≡', 'Docs', '—', 'Opens the Docs panel: the user guide inside the app, a table of contents on the left, the page on the right, a search field that finds and highlights words across all pages. PageDown / PageUp turn pages while it is focused.', nav('⟐OmniDocs'), { name: 'Docs' }),
          b('profile', '☺', 'Profile', '—', 'Opens your profile card: the active OmniIdentity and your OmniPlayer progress.', nav('Profile')),
          b('profiler', '✎', 'Profiler', '—', 'Opens the Profiler: a notebook of the people and things you meet or interact with. It logs by itself when a tracked node is visited or a claim gets a testimony, and you can add notes. Saved in this browser only.', () => ev('omni:profiler-toggle')),
          b('omnisense', '▦', 'OmniSense', '—', 'The voxel rooms as containers on a 3D plane, each carrying an OmniVon. See it top down, isometric or from a wide orbit, orbit around it, click a tile to read its equation, and edit the equation of a room.', () => ev('omni:omnisense-panel'), { name: 'OmniSense' }),
          b('logical-expression', '⟐', 'LogicalExpression', '—', 'Your movement signature: the hyperlapses and teleport steps that play after the fall and when you finish something. The panel sets tempo, intensity, vibration, colour and sound, and can draw the signature from what you have built.', () => ev('omni:logical-expression-panel'), { name: 'LogicalExpression' }),
          b('teleprompt', '▭', 'OmniTeleprompt', '—', 'Opens or closes the OmniTeleprompt: a panel that comes up from the bottom (or the left or the top) of the screen and gives you information. Its gear sets the edge, size, text size, opacity, scroll speed and how long it stays.', () => ev('omni:teleprompt-toggle'), { name: 'OmniTeleprompt' }),
          b('disconnect', '⏻', 'Disconnect', '—', 'Disconnects you from Omnimus and takes you back to your desk on floor 3 in the tower, with your dome around you. It does nothing when you are not in Omnimus.', () => ev('omni:disconnect-request'), { name: 'Disconnect' }),
          b('starlight', '✧', 'OmniStarLight', 'Q', 'Opens OmniStarLight, the Spotlight-style search: it lists the main sites of the app (Available or Unavailable) and finds user-guide pages. Arrow keys move, Enter opens, Escape closes.', () => ev('omni:starlight-toggle'), { name: 'OmniStarLight' }),
        ] },
      ],
    },
    {
      id: 'home', label: 'Home', icon: '▦',
      tip: 'Home tab — dashboard, navigation, creating and the everyday tools',
      groups: [
        { caption: 'Dashboard', btns: [
          b('dashboard', '▦', 'Dashboard', '—', 'Opens the OmniPlayer dashboard — Status and Visors are live; Boundaries and Languages are still placeholders. (This is the only dashboard panel in the app.)', nav('⟐OmniPlayer')),
          b('start-hud', '◰', 'Start HUD', 'Enter', 'Toggles the Start HUD overlay (four empty placeholder quadrants for now).', () => ev('omni:osh-toggle')),
        ] },
        { caption: 'Navigation', btns: [
          b('navmap', '⌖', 'NavMap', '—', 'Opens the ⟐NavMap panel: pick a portal and travel there.', nav('⟐NavMap')),
          b('minimap', '◎', 'MiniMap', 'm', 'Shows or hides the corner mini map.', () => ev('omni:minimap-toggle-request'), { pressed: (s) => s.minimap }),
          b('landing', '⌂', 'Landing', 'c', 'Flies the camera back to the landing point (0, 2, 0).', () => ev('omni:return-to-landing')),
          b('places-back', '\u2190', 'Back', '\u2014', 'Flies the camera back to the previous place you stopped at. Places are recorded by themselves when you stop somewhere new (at least 6 units from the last one), however you got there. A new arrival after going back drops the places ahead, like a browser.', () => ev('omni:places-back', {})),
          b('places-forward', '\u2192', 'Forward', '\u2014', 'Flies the camera forward again to the place you came back from. Does nothing if you are at your latest place. Omni Places list shows the whole history.', () => ev('omni:places-forward', {})),
        ] },
        { caption: 'Create', btns: [
          b('draw', '✎', 'OmniDraw', 'n', 'Opens the OmniDraw mode picker (Static, Dynamic, Behavior, Cell, Chat, Log).', nav('⟐OmniDraw')),
          b('draw-static', '▢', 'Static', '—', 'Opens OmniDraw (Static): place a node from a form.', nav('⟐OmniDrawStatic'), { name: 'OmniDraw Static' }),
          b('draw-dynamic', '◇', 'Dynamic', '—', 'Opens OmniDraw (Dynamic): spawn a node in front of the camera.', nav('⟐OmniDrawDynamic'), { name: 'OmniDraw Dynamic' }),
          b('draw-behavior', '↯', 'Behavior', '—', 'Opens OmniDraw (BehaviorNode): the behaviour-node creation flow.', nav('⟐OmniDrawBehavior'), { name: 'OmniDraw Behavior' }),
          b('path-node', '⤳', 'Path node', '—', 'Creates an OmniPathNode in front of the camera: an ordered path of nodes, attached one to the next (LINK) or built from the hierarchy (GENEALOGY). Opens the node order panel.', () => { ev('omni:path-create-request', { select: true }); nav('⟐OmniNodeOrder')() }, { name: 'New path node' }),
          b('terminal-shell', '›_', 'Terminal node', '—', 'Creates a TerminalShellTunnel node in front of the camera: an in-scene terminal that moves with the node. The Terminal button switches every terminal tunnel on and off together; its settings are in the Inspector and in ⟐TerminalSettings.', () => ev('omni:terminal-shell-create-request', { select: true }), { name: 'New TerminalShellTunnel' }),
          b('sound-node', '♪', 'Sound node', '—', 'Creates a SoundNode in front of the camera: a speaker you can place. It makes a sound (a note, a pad, a beat), its bell and rings pulse with the sound, and it can send out particles. Its settings are in ⟐SoundNodeSettings and in the Inspector.', () => ev('omni:sound-node-create', { select: true }), { name: 'New sound node' }),
          b('music-node', '♫', 'Music node', '—', 'Creates a MusicNode in front of the camera: a step sequencer you can place. Its plate lights the playing step. Edit the pattern, record from the keys or MIDI, and play it in ⟐OmniSequencer and in the Inspector.', () => ev('omni:music-node-create', { select: true }), { name: 'New music node' }),
          b('song-node', '♬', 'Song node', '—', 'Creates a SongNode in front of the camera and opens ⟐OmniSong: a timeline where you arrange music nodes and audio clips on lanes, mix them (volume, pan, sends), label sections, change tempo and automate. Its record lights the playing part.', () => { ev('omni:song-node-create', { select: true }); nav('⟐OmniSong')() }, { name: 'New song node' }),
          b('doc-node', '▤', 'Doc node', '—', 'Creates a DocNode in front of the camera, facing you, and opens ⟐OmniDoc: a flat sheet that shows a document inside the space. Pick a page of the guide or import a PDF, markdown, text or an image, turn pages, set the width. It is drawn as a plain 2D texture (no CSS3D, no extra GPU context), only as sharp as its distance needs, and not at all when off screen.', () => { ev('omni:doc-node-create', { select: true }); nav('⟐OmniDoc')() }, { name: 'New doc node' }),
          b('poly-node', '⬡', 'Poly node', '—', 'Creates a PolyNode in front of the camera and opens ⟐OmniPoly: a cube, tetrahedron, octahedron, dodecahedron, icosahedron, plane, folded strip or ring whose every face holds its own colour, pattern, text, image, document or sound, on both sides. Tap a face in the space to choose what to do with it.', () => { ev('omni:poly-node-create', { select: true }); nav('⟐OmniPoly')() }, { name: 'New poly node' }),
          b('time-node', '◷', 'Time node', '—', 'Creates a TimeCube in front of the camera: a cube whose six sides hold a start and end date and time, a title and its status, with a ring round it and an icosahedron that travels the ring as the time is fulfilled (paused and glowing when halted). Select one and use the Inspector TimeNode section to add the next cube to its sequence.', () => ev('omni:time-node-create', { select: true }), { name: 'New TimeNode' }),
          b('time-pad', '▦', 'TimePad', '—', 'Opens the OmniTimePad: a board of buttons; press one and its timed list of actions starts, halts, resumes or resets TimeCubes.', () => ev('omni:timepad-board', { action: 'toggle' }), { name: 'OmniTimePad' }),
          b('transform-bar', '⇄', 'Transform bar', '—', 'Opens a small bar that follows the selected node: Move, Rotate or Scale it with exact numbers. Scale keeps the shape by default (all three axes together). Has Undo and Reset.', () => ev('omni:transform-bar-request', { action: 'toggle' }), { name: 'Transform bar' }),
          b('rhythm-node', '♩', 'Rhythm', '—', 'Makes a Rhythm node: a beat source. Every beat can pulse, bounce, spin or flash any node you bind to it. With a node selected it is bound to that node and started.', () => ev('omni:rhythm-node-create', { select: true, bindSelected: true, start: true }), { name: 'New rhythm node' }),
          b('epistemics-node', '◉', 'Epistemics', '—', 'Makes an Epistemics node: one step in how a thing gets passed down (event, observation, memory, rumour, gossip, narrative, record, absence, what-if). With one selected, makes the NEXT layer from it. Never says what is true: it shows what was kept and lost.', () => ev('omni:epistemics-node-create', { select: true, fromSelected: true }), { name: 'New epistemics node' }),
          b('source-node', '❡', 'Source node', '—', 'Makes a SourceNode: where a claim came from, kept once so many claims can cite it. With an Epistemics node selected it lifts that node\'s source label and address into a source (or reuses a matching one) and links it with a Cites line. Needs an https address; it is never fetched.', () => ev('omni:source-node-create', { fromSelected: true, select: true }), { name: 'New source node' }),
          b('edge-node', '⟷', 'Edge node', '—', 'Makes an EdgeNode on a line between two nodes (select one end first): it says how you travel that line. A line you ride, a tunnel you go through, a torus you loop or an orbit you circle, with control points that bend the route. The Presenter rides it.', () => ev('omni:edgenode-create', { select: true }), { name: 'New edge node' }),
          b('stored-video-node', '▭', 'Stored video', '—', 'Makes a StoredVideoNode: a flat plane that plays a video from your library. Key out a green (or blue) backdrop so only the person is left.', () => ev('omni:stored-video-node-create', { select: true }), { name: 'New stored video node' }),
          b('multi-video-node', '▤', 'MultiVideo', '—', 'Makes a MultiVideoNode: clips cut together on a timeline with transitions, key coordinates that move the node and the camera in step with the video, and a text layer. Open its editor from the Inspector.', () => ev('omni:multivideo-node-create', { select: true }), { name: 'New MultiVideo node' }),
          b('morph-node', '\u25c8', 'Morph', '—', 'Makes a MorphNode: one body that changes between two solid shapes and a colour. Drive it with Omni Morph go, a key, or a loop.', () => ev('omni:morph-node-create', { select: true }), { name: 'New Morph node' }),
          b('loop-node', '\u27f3', 'Loop', '—', 'Makes a LoopNode: do safe steps (warp, effects, morph) to many nodes at once, with a preview first and a receipt after.', () => ev('omni:loop-node-create', { select: true }), { name: 'New Loop node' }),
          b('metric-node', '\u25a3', 'Metric', '—', 'Makes a MetricNode: a cube or bar that shows a live reading from this device (speed, memory, battery). Readings the device cannot give say so.', () => ev('omni:metric-node-create', { select: true }), { name: 'New Metric node' }),
          b('take-node', '\u25cf', 'Take', '—', 'Makes a TakeNode: a keymap and a recorded performance. Perform with the keyboard, record it, and replay it for visitors. Replays are key events, not video.', () => ev('omni:take-node-create', { select: true }), { name: 'New Take node' }),
          b('orbit-node', '\u25cb', 'Orbit', '—', 'Makes an OrbitNode: a path of circular arcs. The camera rides it around a node for an outside view, or a node rides it. You can only look while riding, and Let go is always there.', () => ev('omni:orbit-node-create', { select: true }), { name: 'New Orbit node' }),
          b('sky-node', '\u263c', 'Sky', '—', 'Makes a SkyboxNode: a small sky with its own fast day and night and its own light. Step inside to see it; the light fades out when nobody is in it.', () => ev('omni:sky-node-create', { select: true }), { name: 'New Sky node' }),
          b('timetunnel-node', '\u29d6', 'Time tunnel', '—', 'Makes a TimeTunnelNode: one fast clock drawn as a tunnel. Speed points slow it down or speed it up; skies attached to it show its time. Open the timeline to play, seek and move the points.', () => ev('omni:timetunnel-create', { select: true }), { name: 'New Time tunnel node' }),
          b('meta-node', '\u29c9', 'Meta', '—', 'Makes an OmniMetaNode: a timeline whose layers are other nodes, text and other Meta nodes. Keys move nodes or the camera and can bring the Teleprompt out. Open the timeline to play and seek; Esc lets go of the camera.', () => ev('omni:meta-node-create', { select: true }), { name: 'New Meta node' }),
          b('epifield-node', '\u25ce', 'Story field', '—', 'Makes an Epistemics field: a sphere that pushes on stories inside it (herd, emotional gravity, incentive, authority or identity). Nodes inside feel it most at the centre. Run a story from an Event to see how it spreads.', () => ev('omni:epifield-create', { select: true }), { name: 'New Epistemics field' }),
          b('map-node', '\u25a6', 'Map', '—', 'Makes an OmniMapNode: a whole landscape for a reality, in a neon net-home look: areas on levels joined by glowing paths, a limit at the edge, and a parent map above it. Open the mini 3D map to see where you are and the routes you can take.', () => ev('omni:map-create', { select: true }), { name: 'New Map node' }),
          b('container-node', '\u25a3', 'Containers', '—', 'Opens the sandbox palette: rooms, halls, apartments, towers, domes, rings, pavilions and buildings inside spheres, made of voxel cells in a Tron look. Click one to place it where you are aiming; it snaps to the voxel lattice.', () => ev('omni:container-palette', {}), { name: 'Sandbox containers' }),
          b('storefront-node', '\u25ea', 'Storefront', '—', 'Puts one of your stores in the scene as a small building (kiosk, shop, arcade gate or display tower) where you are aiming. Walk in from the Inspector to open that store; put it in a container or on a map area.', () => ev('omni:storefront-create', { select: true }), { name: 'Storefront' }),
          b('data-node', '\u25a4', 'Data', '—', 'Puts a small table of data in the scene where you are aiming, starting with a sample you can replace by pasting a CSV in the Inspector. Shown as bars, points or a table sheet.', () => ev('omni:data-create', { sample: 'demo', select: true }), { name: 'Data' }),
          b('stack-toggle', '\u2630', 'Stack', '\u2014', 'Stack mode. While it is on, every node you create lands on top of the selected node and becomes the selected one, so you can keep adding. Tap again to turn it off.', () => ev('omni:stack-mode', {}), { name: 'Stack mode' }),
          b('layers-panel', '\u2637', 'Layers', '\u2014', 'Opens the OmniLayerPanel: every stack of nodes (layers, top first) and the nodes of every Time tunnel, in one movable panel.', () => ev('omni:layers-panel', {}), { name: 'OmniLayerPanel' }),
          b('drift-lens', '\u2316', 'Lens', '\u2014', 'Opens the Lens panel for the OmniSense plane: Truth, SWOT or Perspective (read one actor\'s own timeline, as seen by another), mark rooms and collect them on a trail.', () => ev('omni:drift-panel', {}), { name: 'OmniDrift lens' }),
          b('cues-panel', '\u25D4', 'Cues', '\u2014', 'Opens the Cues panel: things that happen at set moments of the wallpaper video (the master Expression). Select a node and tap Show selected here while the video plays; the node appears at that moment and the loop resets it. Set a bpm (or tap along) for a beat grid. Omni Cue ... has the same as commands.', () => ev('omni:cues-panel', {}), { name: 'OmniCues' }),
          b('cores-toggle', '\u25A3', 'Cores', '\u2014', 'Shows a cube for every button of the open ribbon tab, in the space in front of you. Tap a cube to do what its button does. Omni Core ... has the options (symbol in the middle or on every face, line / grid / ring).', () => ev('omni:cores-toggle', {}), { name: 'OmniCores' }),
          b('collide-toggle', '\u25a2', 'Collide', '\u2014', 'Turns camera collision on or off. On: walls, glass and floors of solid containers stop the camera (doors let it through). Off: you fly straight through. The choice is remembered in this browser.', () => ev('omni:collision-toggle', {}), { name: 'Camera collision' }),
          b('stored-reality-node', '▣', 'Stored reality', '—', 'Makes a StoredRealityNode: a whole course kept inside one small box. With nodes inside it or selected, Store keeps them in the box; Expand lays them out again. Many nodes cost one mesh while stored.', () => ev('omni:stored-reality-node-create', { select: true }), { name: 'New stored reality node' }),
          b('flash-node', '▥', 'Flashcards', '—', 'Makes a Flashcards node: a deck of cards in one node. Each side can hold text, a picture and a sound. Edit the cards, then Study: flip, got it, again.', () => ev('omni:flash-node-create', { select: true }), { name: 'New flashcards node' }),
          b('sticky-note', '❏', 'Sticky note', '—', 'Makes a small coloured sticky note in front of the camera. With a node selected it is stuck on that node: it follows the node, and keeps its place if you drag it. Edit it like any note.', () => ev('omni:sticky-note-create', { select: true, useSelected: true }), { name: 'New sticky note' }),
        b('claim-node', '⟐', 'Claim node', '—', 'Creates a ClaimNode (DimensionalScripting) in front of the camera: a claim that is true, false and undefined at once, judged at a scale you choose, with testimonies from people, bots, AI and sensors kept apart. Public, or sealed with a key.', () => ev('omni:claim-node-create', { select: true }), { name: 'New ClaimNode' }),
          b('mix-node', '♫♫', 'Mix node', '—', 'Creates an OmniMusicMixNode in front of the camera and opens ⟐OmniMix: a mixing desk with DJ behaviour. Strips play song nodes, sound nodes and audio clips with volume, pan, filter, EQ and sends; a crossfader (A / Through / B) and DJ moves (crossfade, fade, filter sweep) are saved as automation you can replay. Record fader moves while it plays.', () => { ev('omni:mix-node-create', { select: true }); nav('⟐OmniMix')() }, { name: 'New mix node' }),
          b('voxel-rooms', '▦', 'Voxel rooms', '—', 'Opens ⟐OmniVoxel: fixed-size rooms on the grid (build in all six directions), each linked to its neighbours by lines and points, subdivided from half down to 256 a side, with stops you can route between. A node\'s own shape (even a sphere) gives stops too.', nav('⟐OmniVoxel'), { name: 'Voxel rooms' }),
        b('omni-dimensions', '◇', 'OmniDimensions', '—', 'Opens ⟐OmniDimensions: choose the axiom (OmniHand) and the perspective (ConsciousHand), make Dimensional Nodes that only show their inside to the matching view, and group nodes into Spaces and Planes.', nav('⟐OmniDimensions'), { name: 'OmniDimensions' }),
        b('omni-vibration', '〰', 'OmniVibration', '—', 'Opens ⟐OmniVibration: looped, rhythmic motion (bounce, sway, pulse, dance) for you or for the selected node, with a sustain time.', nav('⟐OmniVibration'), { name: 'OmniVibration' }),
        b('omni-ide', '{ }', 'OmniIDE', '—', 'Opens ⟐OmniIDE: a file tree, tabbed editor with colouring and a formatter, and a terminal, for .omni scripts. Works offline.', nav('⟐OmniIDE'), { name: 'OmniIDE' }),
        b('omni-acquisitioner', '▤', 'OmniNodeAcquisitioner', '—', 'Opens ⟐OmniNodeAcquisitioner: what has arrived in a tunnel, stacked like Tetris pieces, with an inspector beside it. Tunnels only receive when you open them.', nav('⟐OmniNodeAcquisitioner'), { name: 'OmniNodeAcquisitioner' }),
        b('omni-remix', '⚂', 'Remix', '—', 'Deals every node (or the selected one) a random combination: an axiom and perspective, a palette colour, a size, a turn and a name. Tap again for another deal. Undo is on the note that appears. Same thing from the terminal: Omni Remix roll.', () => ev('omni:remix-request', { action: 'roll' }), { name: 'Remix nodes' }),
        b('omni-paint', '✐', 'Paint', '—', 'OmniConstruction painter. Turns the brush on: drag across the scene (finger or mouse) to spray small nodes into the Sandbox instead of turning the camera. Esc or the Off chip turns it off. Brush: Omni Construction set shape(box) color(#ff8800) size(.5) radius(1.5) density(3) mode(ground|air) rainbow(true).', () => ev('omni:construction-request', { action: 'toggle' }), { name: 'Paint' }),
        b('omni-demo-meaning', '▶', 'Meaning demo', '—', 'Plays a 10-second sequence in front of you: three nodes, and each axiom makes one change (Power grows one, Time speeds one, Expression changes a colour, Space brings them closer) with a caption. Esc stops it. Same as: Omni Demo play name(meaning). Add captions(false) to test whether people read the change without help.', () => ev('omni:demo-request', { action: 'play' }), { name: 'Meaning demo' }),
        b('lineup-walk', '⇢', 'Walk lineup', '—', 'Walks the camera along the first lineup, stopping at each node with a caption. Tap again (or Esc) to stop. Make a lineup first: Omni Lineup create.', () => ev('omni:lineup-request', { action: 'walkFirst' }), { name: 'Walk lineup' }),
        b('lineup-prev', '◀', 'Prev stop', '—', 'During a lineup walk, goes back to the previous node.', () => ev('omni:lineup-request', { action: 'prev' }), { name: 'Prev stop' }),
        b('lineup-next', '▶', 'Next stop', '—', 'During a lineup walk, skips ahead to the next node.', () => ev('omni:lineup-request', { action: 'next' }), { name: 'Next stop' }),
        b('lineup-numbers', '①', 'Numbers', '—', 'Shows or hides the small number above each node that is in a lineup (its place in the sequence). Omni Lineup numbers total(true) shows 2/6 instead of 2.', () => ev('omni:badges-request', { action: 'toggle' }), { name: 'Numbers' }),
        b('docwin-back', '⟵', 'Pages back', '—', 'Flips the newest doc window back one page. Make one first: Omni Doc window.', () => ev('omni:docwindow-request', { action: 'flip', dir: -1 }), { name: 'Pages back' }),
        b('docwin-fwd', '⟶', 'Pages forward', '—', 'Flips the newest doc window forward one page.', () => ev('omni:docwindow-request', { action: 'flip', dir: 1 }), { name: 'Pages forward' }),
        b('omni-paint-mode', '◐', 'Spray / Surface', '—', 'Switches the painter between spraying small pieces into the Sandbox and painting colour straight onto a node. With the right hand, its Material tool does the same while the painter is on.', () => ev('omni:construction-request', { action: 'paintmode' }), { name: 'Spray / Surface' }),
        b('omni-paint-lab', '⚗', 'Next lab', '—', 'Steps to the next brush lab (Confetti, Stars, Moss, Pebbles, Crayon, Airbrush, then yours). Omni Construction labs lists them.', () => ev('omni:construction-request', { action: 'nextlab' }), { name: 'Next lab' }),
        b('omni-paint-undo', '↶', 'Undo paint', '—', 'Takes back the last painted stroke.', () => ev('omni:construction-request', { action: 'undo' }), { name: 'Undo paint' }),
        b('omni-sandbox', '⚗', 'Sandbox', '—', 'Makes a few random nodes in the Sandbox, a marked-off area apart from your portfolio, and deals them a random combination. Tap again to add more. Omni Sandbox clear confirm wipes only the Sandbox.', () => ev('omni:sandbox-request', { action: 'spawn' }), { name: 'Sandbox spawn' }),
        b('omni-remix-sparks', '✺', 'Sparks', '—', 'Shows five random combinations as ideas only. Nothing in the scene changes.', () => ev('omni:remix-request', { action: 'sparks' }), { name: 'Sparks' }),
        b('omni-meter', '⇕', 'OmniMeter', '—', 'Shows or hides the OmniMeter (Internal): where you are on each axis (up/down, left/right, depth) as markers on the screen edges, with an optional session clock. The ⚙ button (top right) chooses which meters show.', nav('⟐OmniMeter'), { name: 'OmniMeter (internal)', pressed: (s) => !!s.meter }),
        b('omni-pointing', '⌖', 'Pointing', '—', 'Turns OmniMeter (External) on or off: hover (or tap) the floor to read the coordinate of the nearest grid point, and click or tap for its menu. Points sit on a 20-unit grid.', nav('⟐OmniMeterExternal'), { name: 'OmniMeter (external / pointing)', pressed: (s) => !!s.pointing }),
        b('omni-scan', '◎', 'OmniScan', '—', 'Opens ⟐OmniScan: tells you about the node in the middle circle of the screen, as plain text or as JSON. Pin it to hold one node.', nav('⟐OmniScan'), { name: 'OmniScan' }),
        b('note-node', '✎', 'Note node', '—', 'Creates an OmniNote in front of the camera and opens ⟐OmniNote: a rich-text note (headings, lists, tables, pictures, fonts, colours) that shows what you write on a sheet in the space.', () => { ev('omni:note-node-create', { select: true }); nav('⟐OmniNote')() }, { name: 'New note node' }),
          b('node-order', '⇅', 'Node order', '—', 'Opens ⟐OmniNodeOrder: the nodes of a path in order, drag to reorder, jump to a node, add, remove.', nav('⟐OmniNodeOrder'), { name: 'Node order panel' }),
          b('floor-panels', '▦', 'Floor panels', '—', 'Opens ⟐FloorNodeMakerSettings (Admin): Tetris-piece floor panels, a blueprint grid, pictures / GIFs / videos on the faces, Place in scene.', nav('⟐FloorNodeMakerSettings'), { name: 'Floor panel maker' }),
        ] },
        { caption: 'Tools', btns: [
          b('mixer', '♫', 'Music player', 'k', 'Toggles OmniMusicPlayer (it was called OmniMixer before V195).', nav('⟐OmniMusicPlayer'), { name: 'OmniMusicPlayer' }),
          b('translator', '⇄', 'Translator', 't', 'Toggles OmniTranslator.', () => ev('omni:translator-toggle')),
          b('presenter', '▤', 'Presenter', 'p', 'Toggles the ⟐p OmniPresenter.', sys('omnipresenter')),
          b('gallery', '▥', 'Gallery', 'g', 'Toggles the ⟐g OmniGallery.', sys('omnigallery')),
          b('sound-settings', '♬', 'Sound settings', '—', 'Opens ⟐SoundNodeSettings: every setting of the selected node\'s sound and sound particles, presets, Play / Stop / Audition, copy and paste. Global sound options are in Admin > UI Settings.', nav('⟐SoundNodeSettings'), { name: 'Sound node settings' }),
          b('expression-settings', '⌨', 'Expression settings', '—', 'Opens ⟐OmniExpressionTypingSettings: the key map, octaves, pitch bend and modulation, the instrument and MIDI keyboards. Ctrl/Cmd+K itself turns Expression typing on and off (Esc leaves).', nav('⟐OmniExpressionTypingSettings'), { name: 'Expression settings' }),
          b('expression', '⌗', 'Expression', '—', 'Opens OmniExpression: an on-screen keyboard for both hands (touch or mouse, the keys light up when you play on the computer keys or a MIDI keyboard). Maximize the window for the four quadrants; Split puts each hand in its own window.', () => ev('omni:expression-open'), { name: 'OmniExpression' }),
          b('beatpad', '⊞', 'BeatPad', '—', 'Opens OmniBeatPad: 16 pads in a 4x4 grid. Tap to play; Edit (or a long press) binds a pad to a sound node or a note, with one-shot / hold / toggle modes and choke groups.', nav('OmniBeatPad'), { name: 'OmniBeatPad' }),
          b('browser', '◫', 'Browser', 'b', 'Opens the OmniBrowser (window 1). The b key toggles it; this button only opens it.', nav('⟐OmniBrowserWindow')),
          b('omnidj', '◉', 'OmniDJ', '—', 'Opens ⟐OmniDJ: six jog-wheel circles and six decks with volume, 3-band EQ, cue, mute, loop, pitch, crossfader and master. Tracks come from the OmniMusicPlayer library. The same DJ can sit in an OmniExpression quadrant.', nav('⟐OmniDJ'), { name: 'OmniDJ' }),
          b('song-editor', '⟐', 'Song editor', '—', 'Opens ⟐OmniSong: the timeline of the selected song node, with lanes as a mixer, clips, sections, tempo track, automation, the clip library and the master strip.', nav('⟐OmniSong'), { name: 'Song editor' }),
          b('mix-editor', '⟐', 'Mixer', '—', 'Opens ⟐OmniMix: the mixing desk of the selected mix node (strips, crossfader, DJ moves, automation).', nav('⟐OmniMix'), { name: 'Mixer' }),
          b('doc-editor', '▤', 'Documents', '—', 'Opens ⟐OmniDoc: choose the document of the selected doc node, import a PDF / markdown / text / image, turn pages, size the sheet, copy its text.', nav('⟐OmniDoc'), { name: 'Documents' }),
          b('poly-editor', '⬡', 'Poly faces', '—', 'Opens ⟐OmniPoly: choose the shape of the selected poly node and, face by face, the colour, tags, event and content (pattern, text, image, document, sound).', nav('⟐OmniPoly'), { name: 'Poly faces' }),
          b('audio-library', '♪', 'Audio library', '—', 'Opens ⟐OmniAudioLibrary: import sound files (WAV, MP3, OGG, M4A ... whatever your browser can play) by button or drag and drop, see their waveform, preview, rename and delete them. Songs use these files as audio clips.', nav('⟐OmniAudioLibrary'), { name: 'OmniAudioLibrary' }),
        ] },
        { caption: 'Windows', btns: [
          b('panelcontrol', '❐', 'PanelControl', '—', 'Opens ⟐PanelControl: the list of panels and their state.', nav('⟐PanelControl')),
          b('tray', '▲', 'Panel Tray', '—', 'Opens or closes the OmniPanelTray, where minimized panels wait.', () => ev('omni:paneltray-toggle', {}), { pressed: (s) => s.tray }),
        ] },
        { caption: 'Sound', btns: [
          b('sound-viewer', '♪', 'Sound viewer', '—', 'Opens ⟐SoundViewer: the frequency picture of a sound node or of the whole mix — spectrum bars and line, scope, scrolling spectrogram, the 7 band meters, peak note, envelope phase, freeze and zoom.', nav('⟐SoundViewer'), { name: 'Sound viewer' }),
          b('particle-viewer', '✦', 'Particle viewer', '—', 'Opens ⟐SoundParticleViewer: the particle formation of a sound node (top, front, side or orbit) with its live count, plus the formation, count and size controls.', nav('⟐SoundParticleViewer'), { name: 'Particle viewer' }),
          b('sequencer', '▦', 'Sequencer', '—', 'Opens ⟐OmniSequencer: the step grid and piano roll of the selected music node, with Play, Record (count-in, quantize), tracks, instruments and pattern presets.', nav('⟐OmniSequencer'), { name: 'Sequencer' }),
        ] },
        { caption: 'Assistance', btns: [
          b('shortcuts', '⌨', 'Shortcuts', '—', 'Opens the list of every real keyboard shortcut.', () => {
            const item = (WindowManager.getContextMenu(null).Assistance ?? []).find(i => /shortcut/i.test(i.label))
            if (item) item.action(); else note('Shortcuts', 'The keyboard shortcuts panel is not registered yet.')
          }, { name: 'Keyboard shortcuts' }),
          b('terminal', '›_', 'Terminal', '` / F1', 'Switches ALL the terminal tunnels on or off together (the built-in one and every TerminalShellTunnel node), like the hand tunnels. F1 switches them on; Escape switches them off.', () => ev('omni:terminal-invoke', { toggle: true }), { name: 'Terminal tunnels', pressed: (s) => !!s.terminal }),
          b('fullscreen', '⛶', 'Fullscreen', 'F4', 'Toggles fullscreen (same handler as F4).', fakeKey('F4', 'F4')),
          b('refresh', '⟳', 'Refresh', '—', 'Reloads the page. Nodes, settings and panel sizes are saved in this browser and come back.', () => { try { window.location.reload() } catch (_) { /* no window */ } }),
          b('resethud', '↺', 'Reset HUD', '—', 'Puts the HUD back in its default places without reloading: window sizes, the OmniNotify box (under your profile) and the userCompass. Your data and settings stay.', resetHud, { name: 'Reset HUD' }),
        ] },
      ],
    },
    {
      id: 'inspector', label: 'Inspector', icon: '◧',
      tip: 'Inspector tab — one button per Inspector section',
      groups: [
        { caption: 'Panel', btns: [
          b('inspector', '◧', 'Inspector', '—', 'Opens or closes the OmniInspector panel. It also opens by itself when you select a node.', sys('omniinspector'), { name: 'OmniInspector', pressed: (s) => s.inspector.open }),
        ] },
        { caption: 'Node', btns: INSPECTOR_SECTIONS.slice(0, 4).map(secBtn) },
        { caption: 'Look & logic', btns: INSPECTOR_SECTIONS.slice(4, 8).map(secBtn) },
        { caption: 'Content', btns: INSPECTOR_SECTIONS.slice(8).map(secBtn) },
      ],
    },
    {
      id: 'realities', label: 'Realities', icon: '⟐',
      tip: 'Realities tab — managing realities, axes and scopes (the File-menu logic, one level up)',
      groups: [
        { caption: 'Realities', btns: [
          b('realities', '⟐', 'Realities', '—', 'Opens the ⟐Realities indexed panel.', nav('⟐Realities')),
          b('experiences', '◈', 'Experiences', '—', 'Opens the ⟐Experiences indexed panel.', nav('⟐Experiences')),
          b('perspectives', EYE_GLYPH, 'Perspectives', '—', 'PLANNED. Will list the dimensions (perspectives) of the product the ⟐OmniHand selects, on the ⟐ConsciousHand. Not built yet: the button only tells you so.', () => note('Perspectives', 'ConsciousHand lists the dimensions of the product OmniHand selects (planned)'), { name: 'Perspectives (planned)' }),
          b('spaces', '▫', 'Spaces', '—', 'Opens ⟐Spaces: click an empty slot to save the camera position, a saved slot (⌖) to fly back to it.', nav('⟐Spaces')),
          b('times', '◷', 'Times', '—', 'Opens the ⟐Times indexed panel.', nav('⟐Times')),
          b('course-mbta', '▣', 'MBTA course', '—', 'Builds the first course, Boston\'s MBTA subway (old trains, the problems they caused, why newer trains were bought), kept in one Stored reality box in front of you. Select the box and press Expand to walk it.', () => ev('omni:stored-reality-example', { name: 'mbta' }), { name: 'MBTA course' }),
          b('products', '▣', 'Products', '—', 'Opens the ⟐Products indexed panel.', nav('⟐Products')),
        ] },
        { caption: 'Axes', btns: [
          b('axes', '◬', 'Dim. Axes', '—', 'Opens the Dimensional Axes settings.', nav('⟐DimensionalAxesSettings'), { name: 'Dimensional Axes' }),
          b('axinator', '⇋', 'Axinator', '—', 'Opens the OmniAxinator panel: the tunnels and their nodes.', nav('⟐OmniAxinator'), { name: 'OmniAxinator' }),
          b('tunnels', '◌', 'Tunnels', '—', 'Tunnels follow the pads: when on, a tunnel shows while its pad is open. Shared by all four hands.', (s) => ev('omni:dimension-axes-visible-set', { visible: !s.follow }), { name: 'Tunnels follow pads', pressed: (s) => s.follow }),
          b('domain-grid', '⊞', 'Domain grid', '0 / 9', "Toggles the domain grid sphere's visibility.", () => ev('omni:domaingrid-toggle-visible')),
        ] },
        { caption: 'Scopes', btns: [
          b('visor', '◉', 'Visor', '—', 'Opens OmniVisor: inspect what you are looking at.', nav('⟐OmniVisor'), { name: 'OmniVisor' }),
          b('select', '▭', 'Select', '—', 'Opens OmniSelect: multi-select nodes.', nav('⟐OmniSelect'), { name: 'OmniSelect' }),
          b('floors', '▤', 'Floors', '—', 'Opens the Floor manager.', nav('⟐FloorManager'), { name: 'Floor manager' }),
          b('userspace', '○', 'User space', 'o', 'Toggles the User Space sphere (Shift+O toggles its spin).', () => ev('omni:userspace-toggle-visible')),
        ] },
        { caption: 'Chronos', btns: [
          b('chronos', '◔', 'Chronos', '—', 'Opens OmniChronos: the Program Monitor (player) and the Premiere-style timeline. Primary Time is the playhead.', nav('⟐OmniChronos'), { name: 'OmniChronos' }),
          b('chronos-play', '▶', 'Play', '—', 'Plays or pauses Primary Time — the timeline playhead, the floor clock and the travelling reality node. Works with the Chronos window closed. (Space does the same while the pointer is over the Chronos window.)', () => ev('omni:timeline-play-set', { toggle: true }), { name: 'Chronos play / pause', pressed: (s) => s.timeline.playing }),
          b('chronos-back', '◂', 'Step ◀', '—', 'Steps the playhead back one frame (1/30 s) and pauses. (← while the pointer is over the Chronos window.)', () => ev('omni:timeline-step', { frames: -1 }), { name: 'Chronos step back' }),
          b('chronos-fwd', '▸', 'Step ▶', '—', 'Steps the playhead forward one frame (1/30 s) and pauses. (→ while the pointer is over the Chronos window.)', () => ev('omni:timeline-step', { frames: 1 }), { name: 'Chronos step forward' }),
          b('chronos-start', '⇤', 'To start', '—', 'Moves the playhead to the work-area in point, or to 0. (Home while the pointer is over the Chronos window.)', () => ev('omni:timeline-seek', { t: TL.getState().workArea.in ?? 0 }), { name: 'Chronos to start' }),
          b('chronos-add', '＋', 'Add node', '—', 'Adds the node selected in the scene to the timeline as a 5-second clip at the playhead (first unlocked track).', () => ev('omni:timeline-add-selected'), { name: 'Add selected node to timeline' }),
          b('chronos-marker', '⚑', 'Marker', '—', 'Adds a marker at the playhead. (M while the pointer is over the Chronos window; M elsewhere still toggles the minimap.)', () => ev('omni:timeline-marker-add', { t: TL.getT() }), { name: 'Chronos add marker' }),
          b('time-ruler', '⇕', 'Time ruler', '—', 'Opens the TimeData ruler: a vertical 00:00 to 24:00 ruler with the time already used, and week, month, year and decade lines. Its baseline and lines are set in ⟐TimeDataRulerSettings (Admin).', nav('⟐TimeDataRuler'), { name: 'TimeData ruler' }),
        ] },
        { caption: 'Value', btns: [
          b('store', '⟐', 'Store', '—', 'SANDBOX. Opens the ⟐OmniStore shelf (fruit and veg test store) in the scene: sections, media lenses, click a product for its exchange.', nav('⟐OmniStore'), { name: 'OmniStore (sandbox)' }),
          b('exchange', '◎', 'Exchange', '—', 'SANDBOX. Opens the radial exchange panel: the product in the middle, every accepted exchange form around it; buy, sell, and the window / wish / cart list.', nav('⟐OmniExchange'), { name: 'OmniExchange (sandbox)' }),
          b('wallet', '▤', 'Wallet', '—', 'SANDBOX. Opens the wallet: balances per value type, the stated remainder ledger, transactions, grant / reset sandbox value.', nav('⟐Wallet'), { name: 'Wallet (sandbox)' }),
          b('talent', '◉', 'Talent', '—', 'SANDBOX. Opens ⟐OmniTalent: your value across value types and tiers as a sunburst, treemap or sankey, with the rate-loop check. Works outside the store.', nav('⟐OmniTalent'), { name: 'OmniTalent (sandbox)' }),
          b('store-settings', '✎', 'Store Settings', '—', "Opens ⟐OmniStoreSettings (Admin): your store's colours, backdrop, presets and name. Changes show live in the open store.", nav('⟐OmniStoreSettings'), { name: 'Store Settings' }),
          b('dev-store', '⌘', 'Dev Store', '—', 'DEV ONLY. Opens ⟐DevOmniStoreSettings: store type records, catalog JSON import / export, items per page, test data, notes for Claude, dump state. Not part of the user settings.', nav('⟐DevOmniStoreSettings'), { name: 'Dev Store [DEV]' }),
        ] },
        { caption: 'Save', btns: [
          b('save', '⤓', 'Save nodes', '—', 'Writes all nodes and edges to this browser now (they also auto-save). To keep a copy as a file, use Export scene; to load one, use Import scene.', () => ev('omni:force-save')),
          b('scene-export', '⇪', 'Export scene', '—', 'Downloads the whole scene (every node and edge) as a .omni.json file. Same as: Omni Scene export. Not in the file yet: hand settings, painter strokes, scene orbs, uploaded media.', () => ev('omni:scene-file-request', { action: 'export' }), { name: 'Export scene' }),
          b('scene-import', '⇩', 'Import scene', '—', 'Opens the file picker for a .omni.json file and REPLACES the scene with it (Omni Scene import mode(merge) adds instead).', () => { if (window.confirm('Replace the current scene with the file you choose?')) ev('omni:scene-file-request', { action: 'import', mode: 'replace' }) }, { name: 'Import scene' }),
        ] },
      ],
    },
    {
      id: 'hands', label: 'Hands', icon: '⚇',
      tip: 'Hands tab — pads, the hands banner, hand menus and settings',
      groups: [
        { caption: 'Pads', btns: [
          padBtn('lh', 'LH', '⟐LogicalHand'), padBtn('rh', 'RH', '⟐CreativeHand'),
          padBtn('omnihand', 'OmniHand', '⟐OmniHand'), padBtn('conscious', 'Conscious', '⟐ConsciousHand'),
          b('pads-all', '⚇', 'LH + RH', '—', 'Shows or hides the two lower pads together (omni:pads-global moves LH and RH only).', (s) => ev('omni:pads-global', { visible: !(s.pads.lh && s.pads.rh), source: 'ribbon' }), { name: 'Lower pads together', pressed: (s) => !!(s.pads.lh && s.pads.rh) }),
        ] },
        { caption: 'Summon', btns: [
          b('banner', '⚇', '⟐Hands', '—', 'Shows or hides the top hands banner (⟐OmniHand + ⟐ConsciousHand). Pressed = both shown, half = one shown (click shows both). Hiding it never closes a pad or tunnel.', () => ev('omni:hands-banner-set', { visible: !HandBanner.isVisible() }), { name: '⟐Hands banner', pressed: (s) => s.banner, mixed: (s) => s.bannerMixed }),
          b('banner-bottom', '⚉', '⟐Hands LH/RH', '—', 'Shows or hides the bottom hands (⟐LogicalHand + ⟐CreativeHand). Pressed = both shown, half = one shown (click shows both). Hiding them never closes a pad.', () => ev('omni:hands-bottom-set', { visible: !HandBanner.isBottomVisible() }), { name: '⟐Hands (LH / RH)', pressed: (s) => s.bannerBottom, mixed: (s) => s.bannerBottomMixed }),
          handShow('lh', 'LH', '⟐LogicalHand', '⚉'), handShow('rh', 'RH', '⟐CreativeHand', '⚉'),
          handShow('omnihand', 'OH', '⟐OmniHand', '⚇'), handShow('conscious', 'CH', '⟐ConsciousHand', '⚇'),
        ] },
        { caption: 'Menus', btns: [
          b('menu-omnimenu', '☰', '⟐mniMenu', '1', "Opens the ⟐mniMenu drawer (the ⟐OmniHand's ☰). Works while the banner is hidden.", cell('.omni-hand--tl .hand-cell--hamburger', '⟐mniMenu'), { hand: 'oh' }),
          b('menu-navmenu', '☰', '⟐NavMenu', '2', "Opens the ⟐NavMenu drawer (the ⟐ConsciousHand's ☰). Works while the banner is hidden.", cell('.omni-hand--tr .hand-cell--hamburger', '⟐NavMenu'), { hand: 'ch' }),
        ] },
        { caption: 'Tools', btns: [
          b('tools-lh', '⬢', 'LH tools', 'Left Shift', "Opens the ⟐LogicalHand's radial tool menu.", cell('.omni-hand--bl .hand-cell--radial', 'LH tools'), { hand: 'lh' }),
          b('tools-rh', '⬢', 'RH tools', 'Right Shift', "Opens the ⟐CreativeHand's radial tool menu.", cell('.omni-hand--br .hand-cell--radial', 'RH tools'), { hand: 'rh' }),
          b('tools-omnihand', '⬢', 'OmniHand', '3', "Opens the ⟐OmniHand's radial tool menu.", cell('.omni-hand--tl .hand-cell--radial', 'OmniHand tools'), { name: 'OmniHand tools', hand: 'oh' }),
          b('tools-conscious', '⬢', 'Conscious', '4', "Opens the ⟐ConsciousHand's radial tool menu.", cell('.omni-hand--tr .hand-cell--radial', 'ConsciousHand tools'), { name: 'ConsciousHand tools', hand: 'ch' }),
        ] },
        { caption: 'Settings', btns: [
          handSettings('⟐LogicalHand', 'LH', 'lh', ', ammo, fire'),
          handSettings('⟐CreativeHand', 'RH', 'rh', ', ammo, fire'),
          handSettings('⟐OmniHand', 'OmniHand', 'omnihand', ', travel timing, marker'),
          handSettings('⟐ConsciousHand', 'Conscious', 'conscious', ', travel timing, marker'),
        ] },
        { caption: 'Fire & tunnels', btns: [
          b('fire-lh', '✦', 'LH fire', '—', "Opens ⟐OmniHands on the ⟐LogicalHand: element kind, chain, Fire distance, max alive for the pad's centre Fire button.", nav('⟐LogicalHand'), { name: 'LH Fire distance', hand: 'lh' }),
          b('fire-rh', '✦', 'RH fire', '—', "Opens ⟐OmniHands on the ⟐CreativeHand: payloads, Fire distance, max alive for the pad's centre Fire button.", nav('⟐CreativeHand'), { name: 'RH Fire distance', hand: 'rh' }),
          b('tunnel-lh', 'Λ', 'LH tunnel', '—', "Shows or hides the LogicalHand's tunnel (the Λ line, 7 to 1 o'clock). It is view only: its pad moves the camera. The same as the ◎ button on the LH pad.", () => ev('omni:hand-tunnel-toggle', { hand: 'lh' }), { name: 'LH tunnel', hand: 'lh', pressed: (s) => !!s.tunnels?.lh }),
          b('tunnel-rh', 'Ψ', 'RH tunnel', '—', "Shows or hides the CreativeHand's tunnel (the Ψ line, 4 to 10 o'clock). It is view only: its pad moves the camera. The same as the ◎ button on the RH pad.", () => ev('omni:hand-tunnel-toggle', { hand: 'rh' }), { name: 'RH tunnel', hand: 'rh', pressed: (s) => !!s.tunnels?.rh }),
          b('orbit-tunnels-visible', '\u25CC', 'Tunnels on/off', '\u2014', 'Shows or hides both OrbitTunnels (the torus tunnels round the whole reality) with one tap. Omni OrbitTunnel show / hide does the same. Riding one shows it again. The setting is kept per device.', () => ev('omni:orbit-tunnels-visible', {}), { name: 'OrbitTunnels on/off' }),
          b('orbit-tunnel', '◯', 'OrbitTunnel', '—', 'Opens the OrbitTunnel panel: the horizontal and vertical torus tunnels round the whole reality, at the far end of the regular tunnels. Style (wireframe / image / video), size, particles and speed, Enter / Exit, and the orbitTraversal ride round the inside of the tube.', () => ev('omni:orbit-tunnel-panel-toggle')),
          b('hand-tunnels', '◌', 'Tunnels', '—', 'Tunnels follow the pads (shared by all four hands).', (s) => ev('omni:dimension-axes-visible-set', { visible: !s.follow }), { name: 'Tunnels follow pads', pressed: (s) => s.follow }),
          b('hand-axinator', '⇋', 'Axinator', '—', 'Opens the OmniAxinator panel: pin tunnels, list their nodes.', nav('⟐OmniAxinator'), { name: 'OmniAxinator' }),
        ] },
      ],
    },
  ]

  return rearrange(base)

  function secBtn ({ id, label, glyph, desc }) {
    const where = id === 'location' ? ' (only for a location node — OmniPointing)' : ''
    return b(`sec-${id}`, glyph, label, '—',
      `${desc} Opens the Inspector if it is closed and toggles its ${label} section${where} (phones keep one section open at a time). Dim until a node is selected.`,
      (s) => {
        if (!s.inspector.loaded || (id === 'location' && !s.inspector.sections.includes('location'))) {
          note(`Inspector · ${label}`, id === 'location' && s.inspector.loaded ? 'The selected node is not a location node.' : 'Select a node first — the Inspector sections appear once a node is loaded.')
          if (!s.inspector.open) ev('omni:system-toggle', { system: 'omniinspector' })
          return
        }
        ev('omni:inspector-section-open', { section: id, toggle: true })   // same call the Inspector's own strip icons make
      },
      { name: `Inspector · ${label}`, pressed: (s) => !!s.inspector.openSections[id], dim: (s) => !s.inspector.loaded || (id === 'location' && !s.inspector.sections.includes('location')) })
  }
}

// ── Styles ────────────────────────────────────────────────────────────────────

const STYLES = /* css */`
#omni-ribbon {
  --orb-bg     : var(--omni-theme-bg, rgba(10, 10, 14, 0.80));
  --orb-border : var(--omni-theme-border, rgba(255, 255, 255, 0.10));
  --orb-text   : var(--omni-theme-text, rgba(255, 255, 255, 0.95));
  --orb-dim    : var(--omni-theme-text-dim, rgba(255, 255, 255, 0.66));
  --orb-accent : var(--omni-theme-accent, rgba(255, 255, 255, 0.95));
  --orb-head   : var(--omni-theme-header-bg, rgba(255, 255, 255, 0.04));
  --orb-tabs-h : ${TABS_H_DESKTOP}px;
  --orb-body-h : ${BODY_H}px;
  --mono       : 'Courier New', Courier, monospace;

  position: fixed; top: var(--omni-bar-h, ${BAR_H}px); left: var(--omni-ribbon-left, 0px); right: 0;
  z-index: 49; box-sizing: border-box;
  background: var(--orb-bg);
  backdrop-filter: blur(18px) saturate(1.4); -webkit-backdrop-filter: blur(18px) saturate(1.4);
  border-bottom: 1px solid var(--orb-border);
  font-family: var(--mono); color: var(--orb-text);
  pointer-events: auto; user-select: none; -webkit-font-smoothing: antialiased;
}
.orb-tabs { box-sizing: border-box; display: flex; align-items: stretch; overflow-x: auto; overflow-y: hidden; scrollbar-width: none; height: var(--orb-tabs-h); background: var(--orb-head); border-bottom: 1px solid var(--orb-border); }
.orb-tab {
  display: flex; align-items: center; gap: 6px; padding: 0 14px; background: none; border: none;
  border-bottom: 2px solid transparent; margin-bottom: -1px;
  color: var(--orb-dim); font-family: var(--mono); font-size: 11px; letter-spacing: 0.04em; cursor: pointer; white-space: nowrap;
}
.orb-tab:hover { color: var(--orb-text); background: rgba(255,255,255,0.05); }
.orb-tab.is-active { color: var(--orb-text); border-bottom-color: var(--orb-accent); background: rgba(255,255,255,0.06); }
.orb-tab-ico { font-size: 13px; line-height: 1; }
.orb-spacer { flex: 1; }
.orb-collapse {
  width: 30px; background: none; border: none; color: var(--orb-dim); cursor: pointer;
  font-family: var(--mono); font-size: 12px; transition: transform 0.15s ease;
}
.orb-collapse:hover { color: var(--orb-text); background: rgba(255,255,255,0.06); }
#omni-ribbon[data-collapsed="true"] .orb-collapse { transform: rotate(180deg); }

.orb-body { height: var(--orb-body-h); box-sizing: border-box; }
.orb-panel { display: none; height: 100%; }
.orb-panel.is-active { display: block; }
.orb-scroll { display: flex; align-items: stretch; height: 100%; padding: 0 6px; overflow-x: auto; overflow-y: hidden; scrollbar-width: thin; }
.orb-group { display: flex; flex-direction: column; flex: 0 0 auto; padding: 3px 4px 2px; }
.orb-btns { display: flex; gap: 2px; flex: 1; min-height: 0; }
.orb-cap { text-align: center; font-size: 9px; color: var(--orb-dim); letter-spacing: 0.05em; white-space: nowrap; height: 13px; line-height: 13px; }
.orb-sep { flex: 0 0 1px; margin: 6px 3px; background: var(--orb-border); }
/* V190 Hands tab: a visible divider wherever two neighbouring buttons belong to different hands (LH | RH | OH | CH), plus a thin coloured cap per hand */
.orb-hsep { flex: 0 0 1px; align-self: stretch; margin: 2px 4px; background: rgba(255,255,255,0.34); border-radius: 1px; }
.orb-btn[data-hand] { box-shadow: inset 0 2px 0 var(--orb-hand, transparent); }
.orb-btn[data-hand="lh"] { --orb-hand: rgba(110,170,255,0.85); }
.orb-btn[data-hand="rh"] { --orb-hand: rgba(255,170,90,0.85); }
.orb-btn[data-hand="oh"] { --orb-hand: rgba(190,140,255,0.85); }
.orb-btn[data-hand="ch"] { --orb-hand: rgba(120,230,160,0.85); }

.orb-btn {
  display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 2px;
  min-width: 52px; padding: 2px 5px; background: none; border: 1px solid transparent; border-radius: 5px;
  color: var(--orb-text); font-family: var(--mono); cursor: pointer;
  transition: background 0.1s ease, border-color 0.1s ease;
}
.orb-btn:hover { background: rgba(255,255,255,0.09); border-color: var(--orb-border); }
.orb-btn:active { background: rgba(255,255,255,0.16); }
.orb-btn:focus-visible { outline: 1px solid var(--orb-accent); outline-offset: 1px; }
.orb-btn.is-pressed { background: rgba(255,255,255,0.16); border-color: var(--orb-accent); }
.orb-btn.is-dim { opacity: 0.4; }
.orb-btn.is-mixed { background: linear-gradient(90deg, rgba(255,255,255,0.16) 50%, transparent 50%); border-color: var(--orb-accent); }   /* V187: one hand of a pair shown */
.orb-ico { font-size: 20px; line-height: 22px; height: 22px; pointer-events: none; }
.orb-lbl { font-size: 9.5px; line-height: 1.1; white-space: nowrap; pointer-events: none; }

/* collapsed (desktop) or phone: the body is an overlay under the tabs row */
#omni-ribbon[data-mode="overlay"] .orb-body {
  display: none; position: absolute; left: 0; right: 0; top: 100%;
  background: var(--orb-bg); border-bottom: 1px solid var(--orb-border);
  backdrop-filter: blur(18px) saturate(1.4); -webkit-backdrop-filter: blur(18px) saturate(1.4);
  box-shadow: 0 10px 24px rgba(0,0,0,0.45);
}
#omni-ribbon[data-mode="overlay"].is-open .orb-body { display: block; }
#omni-ribbon[data-mode="overlay"].is-open { z-index: 2500; }  /* the dropped body must sit above the notify box (z 51) and, V231, above floating windows (200+): on a phone the Inspector covered the buttons */

@media (max-width: ${PHONE_MAX}px) {
  #omni-ribbon { --orb-tabs-h: ${TABS_H_PHONE}px; --orb-body-h: 76px; left: 0; }
  /* V227: nine tabs do not fit in 390px, so the tab row scrolls sideways; icons first, the label shows on the active tab only */
  .orb-tabs { overflow-x: auto; overflow-y: hidden; scrollbar-width: none; -webkit-overflow-scrolling: touch; }
  .orb-tabs::-webkit-scrollbar { display: none; }
  .orb-tab { flex: 0 0 auto; min-width: 46px; justify-content: center; gap: 4px; padding: 0 10px; font-size: 10.5px; letter-spacing: 0; }
  .orb-tab .orb-tab-lbl { display: none; } .orb-tab.is-active .orb-tab-lbl { display: inline; }
  .orb-tab-ico { font-size: 16px; }
  .orb-spacer { display: none; }
  .orb-collapse { display: none; }
  .orb-btn { min-width: 60px; min-height: 52px; }
  .orb-ico { font-size: 22px; }
  .orb-lbl { font-size: 10px; }
}
`

function injectStyles () {
  if (document.getElementById('omni-ribbon-styles')) return
  const tag = document.createElement('style')
  tag.id = 'omni-ribbon-styles'
  tag.textContent = STYLES
  document.head.appendChild(tag)
}

const esc = (s) => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))

// ── The ribbon ────────────────────────────────────────────────────────────────

export default class OmniRibbon {
  constructor (context) {
    this.ctx = context
    this._el = null
    this._tabs = buildTabs()
    this._btns = new Map()     // `${tab}/${id}` -> { def, el }
    this._s = { tab: 'home', collapsed: false }
    this._open = false         // overlay open (phone / collapsed)
    this.state = {
      minimap: false, tray: false, banner: HandBanner.isVisible(), bannerBottom: HandBanner.isBottomVisible(), bannerMixed: HandBanner.getPairState('top').mixed, bannerBottomMixed: HandBanner.getPairState('bottom').mixed, handShown: HandBanner.getHandStates(), follow: true,
      pads: { lh: false, rh: false, omnihand: false, conscious: false },
      tunnels: { lh: false, rh: false, omnihand: false, conscious: false },   // V282: lit state of each hand's tunnel
      meter: false, pointing: false,
      terminal: TerminalShells.isOn(),
      timeline: { playing: PrimaryTime.isPlaying() },
      inspector: { open: false, loaded: false, sections: [], openSections: {} },
    }
    this._listeners = []
  }

  // ── Module contract ─────────────────────────────────────────────────────

  init () {
    initLayout()
    if (document.getElementById('omni-ribbon')) { this._dup = true; return }   // already mounted (defence only — UI.init now runs once, V170)
    injectStyles()
    this._load()
    this._build()
    this._bind()
    this._apply()
    ev('omni:inspector-state-request')
  }

  update () {}
  onResize () { if (!this._dup) this._apply() }

  destroy () {
    if (this._dup) return
    this._listeners.forEach(([t, n, f, o]) => t.removeEventListener(n, f, o))
    this._listeners = []
    setRibbonHeight(0)
    this._el?.remove()
    document.getElementById('omni-ribbon-styles')?.remove()
  }

  // ── Public ──────────────────────────────────────────────────────────────

  isPhone () { return (window.innerWidth || 1024) <= PHONE_MAX }
  getTab () { return this._s.tab }
  isCollapsed () { return this._s.collapsed }
  isOverlay () { return this.isPhone() || this._s.collapsed }
  getHeight () { return this._height() }

  setTab (id) {
    if (!this._tabs.some(t => t.id === id)) return
    this._s.tab = id
    this._save()
    this._apply()
  }

  setCollapsed (v) {
    this._s.collapsed = !!v
    this._open = false
    this._save()
    this._apply()
  }

  toggleCollapsed () { this.setCollapsed(!this._s.collapsed) }

  // ── Persistence ─────────────────────────────────────────────────────────

  _load () {
    try {
      const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null')
      if (raw && this._tabs.some(t => t.id === raw.tab)) this._s.tab = raw.tab
      if (raw && typeof raw.collapsed === 'boolean') this._s.collapsed = raw.collapsed
    } catch (_) {}
  }

  _save () {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify({ v: 1, tab: this._s.tab, collapsed: this._s.collapsed })) } catch (_) {}
  }

  // ── DOM ─────────────────────────────────────────────────────────────────

  _build () {
    const el = document.createElement('div')
    el.id = 'omni-ribbon'
    el.setAttribute('role', 'region')
    el.setAttribute('aria-label', 'Ribbon')

    const tabsHtml = this._tabs.map(t => `
      <button type="button" class="orb-tab" role="tab" data-tab="${t.id}" aria-selected="false"
              data-omni-tip="${esc(t.label)} tab" data-omni-tip-key="—" data-omni-tip-desc="${esc(t.tip)}. Click the active tab again (or the chevron) to collapse the ribbon.">
        <span class="orb-tab-ico" aria-hidden="true">${t.icon}</span><span class="orb-tab-lbl">${esc(t.label)}</span>
      </button>`).join('')

    const panelsHtml = this._tabs.map(t => `
      <div class="orb-panel" role="tabpanel" data-panel="${t.id}"><div class="orb-scroll">
        ${t.groups.map((g, gi) => `${gi ? '<span class="orb-sep" aria-hidden="true"></span>' : ''}
          <div class="orb-group" data-group="${esc(g.caption)}">
            <div class="orb-btns">${g.btns.map((btn, bi) => `${handDividerBetween(g.btns[bi - 1], btn) ? '<span class="orb-hsep" aria-hidden="true"></span>' : ''}
              <button type="button" class="orb-btn"${btn.hand ? ` data-hand="${btn.hand}"` : ''} data-tab="${t.id}" data-btn="${btn.id}"
                      data-omni-tip="${esc(btn.name)}" data-omni-tip-key="${esc(btn.key)}" data-omni-tip-desc="${esc(btn.desc)}"
                      data-omni-tip-source="Ribbon · ${esc(t.label)} · ${esc(g.caption)}">
                <span class="orb-ico" aria-hidden="true">${esc(btn.icon)}</span><span class="orb-lbl">${esc(btn.label)}</span>
              </button>`).join('')}
            </div>
            <div class="orb-cap">${esc(g.caption)}</div>
          </div>`).join('')}
      </div></div>`).join('')

    el.innerHTML = `
      <div class="orb-tabs" role="tablist">${tabsHtml}<span class="orb-spacer"></span>
        <button type="button" class="orb-collapse" aria-label="Collapse the ribbon"
                data-omni-tip="Collapse ribbon" data-omni-tip-key="—" data-omni-tip-desc="Folds the ribbon down to its tab row (the tab and fold state are remembered). Ctrl+F1 is not used: F1 already opens the terminal.">⌃</button>
      </div>
      <div class="orb-body">${panelsHtml}</div>`
    this._el = el
    ;(document.getElementById('omni-ui') ?? document.body).appendChild(el)

    this._tabs.forEach(t => t.groups.forEach(g => g.btns.forEach(def => {
      this._btns.set(`${t.id}/${def.id}`, { def, el: el.querySelector(`.orb-btn[data-tab="${t.id}"][data-btn="${def.id}"]`) })
    })))
  }

  _on (target, name, fn, opts) {
    target.addEventListener(name, fn, opts)
    this._listeners.push([target, name, fn, opts])
  }

  _bind () {
    const el = this._el
    this._on(el, 'click', (e) => {
      const tab = e.target.closest('.orb-tab')
      if (tab) return this._onTabClick(tab.dataset.tab)
      if (e.target.closest('.orb-collapse')) return this.toggleCollapsed()
      const btn = e.target.closest('.orb-btn')
      if (btn) this._onButton(btn)
    })
    this._on(el, 'dblclick', (e) => { if (e.target.closest('.orb-tab') && !this.isPhone()) this.toggleCollapsed() })
    // Wheel scrolls the body sideways (Excel-style) when it overflows.
    this._on(el.querySelector('.orb-body'), 'wheel', (e) => {
      const sc = e.target.closest?.('.orb-scroll')
      if (!sc || Math.abs(e.deltaX) > Math.abs(e.deltaY) || sc.scrollWidth <= sc.clientWidth) return
      sc.scrollLeft += e.deltaY
      e.preventDefault()
    }, { passive: false })
    this._on(document, 'pointerdown', (e) => {
      if (this._open && !el.contains(e.target)) this._closeOverlay()
    }, true)
    this._on(window, 'keydown', (e) => { if (e.key === 'Escape' && this._open) this._closeOverlay() })
    // V315 (OmniCore): the spatial cubes ask for this list and press buttons through these two events, so a cube and its button always run the same action
    this._on(window, 'omni:ribbon-list', (e) => { try { e.detail?.reply?.(this.itemList()) } catch (_) { /* a bad reply callback must not break the ribbon */ } })
    this._on(window, 'omni:ribbon-press', (e) => { const d = e.detail ?? {}; const entry = this._btns.get(`${d.tab}/${d.id}`); let ok = false; if (entry?.el) { this._onButton(entry.el); this._refresh(); ok = true } try { d.reply?.({ ok }) } catch (_) { /* ignore */ } })

    const st = this.state
    const on = (name, fn) => this._on(window, name, (e) => { fn(e.detail ?? {}); this._refresh() })
    on('omni:minimap-toggle', d => { st.minimap = !!d.visible })
    on('omni:paneltray-state', d => { st.tray = !!d.open })
    on('omni:hands-banner-state', d => { st.banner = !!d.visible; st.bannerMixed = !!d.mixed })
    on('omni:hands-bottom-state', d => { st.bannerBottom = !!d.visible; st.bannerBottomMixed = !!d.mixed })
    on('omni:hand-visible-state', d => { if (d.hand) st.handShown = { ...st.handShown, [d.hand]: !!d.visible } })
    on('omni:dimension-axes-visible', d => { st.follow = !!d.visible })
    on('omni:axinator-tunnel-visible', d => { if (d.id in st.tunnels) st.tunnels = { ...st.tunnels, [d.id]: !!d.visible } })   // V282
    on('omni:axinator-list', d => { for (const t of d.tunnels ?? []) if (t.id in st.tunnels) st.tunnels = { ...st.tunnels, [t.id]: !!t.visible } })
    on('omni:pad-state', d => { if (d.hand in st.pads) st.pads[d.hand] = !!d.visible })
    on(TerminalShells.STATE_EVENT, d => { st.terminal = !!d.on })   // V192
    on('omni:meter-state', d => { st.meter = !!d.open })
    on('omni:omnipointing-active-changed', d => { st.pointing = !!d.active })
    on('omni:primarytime-state', d => { st.timeline = { playing: !!d.playing } })
    on('omni:inspector-state', d => {
      st.inspector = { open: !!d.open, loaded: !!d.loaded, sections: Array.isArray(d.sections) ? d.sections : [], openSections: d.openSections ?? {} }
    })
    this._on(window, 'omni:layout-changed', () => {})   // consumers read the CSS vars; nothing to do here
  }

  // ── Behaviour ───────────────────────────────────────────────────────────

  _onTabClick (id) {
    if (this.isOverlay()) {
      if (this._s.tab === id && this._open) { this._closeOverlay(); return }
      this._s.tab = id
      this._open = true
      this._save()
      this._apply()
      return
    }
    if (this._s.tab === id) { this.toggleCollapsed(); return }   // click the active tab again: fold (also double-click)
    this.setTab(id)
  }

  _closeOverlay () {
    this._open = false
    this._apply()
  }

  _onButton (btnEl) {
    const entry = this._btns.get(`${btnEl.dataset.tab}/${btnEl.dataset.btn}`)
    if (!entry) return
    try { entry.def.run(this.state) } catch (err) { console.warn('⟐Ribbon — action failed:', entry.def.id, err) }
    if (this.isOverlay() && this._open) this._closeOverlay()
  }

  /** V315: every button with where it lives, for the OmniCore cubes (read only: label, symbol, tip, whether it is lit) */
  itemList () {
    const items = []
    for (const t of this._tabs) for (const g of t.groups) for (const def of g.btns) items.push({ tab: t.id, tabLabel: t.label, group: g.caption ?? '', id: def.id, label: def.label, icon: def.icon, desc: def.desc, pressed: def.pressed ? !!def.pressed(this.state) : false })
    return { items, activeTab: this._s.tab }
  }

  /** Click a ribbon button by tab + id (tests / tooling). */
  press (tab, id) { this._btns.get(`${tab}/${id}`)?.el.click() }

  _height () {
    return computeRibbonHeight({ phone: this.isPhone(), collapsed: this._s.collapsed })   // tabs (+ body) + the 1px border
  }

  _apply () {
    if (!this._el) return
    const overlay = this.isOverlay()
    this._el.dataset.mode = overlay ? 'overlay' : 'docked'
    this._el.dataset.collapsed = String(this._s.collapsed)
    this._el.dataset.tab = this._s.tab
    this._el.classList.toggle('is-open', overlay && this._open)
    this._el.querySelectorAll('.orb-tab').forEach(t => {
      const on = t.dataset.tab === this._s.tab
      t.classList.toggle('is-active', on)
      t.setAttribute('aria-selected', String(on))
    })
    this._el.querySelectorAll('.orb-panel').forEach(p => p.classList.toggle('is-active', p.dataset.panel === this._s.tab))
    const c = this._el.querySelector('.orb-collapse')
    if (c) {
      c.dataset.omniTip = this._s.collapsed ? 'Expand ribbon' : 'Collapse ribbon'
      c.setAttribute('aria-label', c.dataset.omniTip)
    }
    this._refresh()
    setRibbonHeight(this._height())
  }

  /** Pressed / dim states from the tracked app state. Cheap: ~55 buttons, runs on events only. */
  _refresh () {
    this._btns.forEach(({ def, el }) => {
      if (!el) return
      const pressed = def.pressed ? !!def.pressed(this.state) : false
      const dim = def.dim ? !!def.dim(this.state) : false
      const mixed = def.mixed ? !!def.mixed(this.state) && !pressed : false
      el.classList.toggle('is-pressed', pressed)
      el.classList.toggle('is-mixed', mixed)
      el.classList.toggle('is-dim', dim)
      if (def.pressed) el.setAttribute('aria-pressed', mixed ? 'mixed' : String(pressed))
      if (def.dim) el.setAttribute('aria-disabled', String(dim))
    })
  }
}
