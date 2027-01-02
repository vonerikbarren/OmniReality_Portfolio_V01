/**
 * ui/OmniPad.js (V328, V330) - the OmniPad, shown only in the lobby. Built like a chat box.
 *
 * It sits at the bottom right, above the right-hand pad. Closed it is ONE bar: the signal light and what it hears ("Can connect: Reception"). Open,
 * the body slides up from that bar with three tabs:
 *   Go     Take me there, the destinations, Stop
 *   Talk   the receptionist's conversation: her line, your choices, a name box when she asks
 *   ID     your badge as a cube (six faces), the Member key ring, the profile file buttons (Export, Import, Forget me)
 *   Notes  (V330) the Bomber's Notebook: write notes, read the log of what happened to you
 *   Feed   (V331) the cards on the lobby wall: scroll them, read one, pin it to your notebook, post your own
 *   People (V330) contacts: ring the receptionist from anywhere, add a person, place or system
 * It opens by itself when something needs you (she starts talking, something is refused) and slides back down after a few quiet seconds, and
 * while you walk, so the view stays clear. Tapping the bar opens or closes it. Reduce motion: no sliding, no pulse.
 *
 * Reads: omni:lobby-target, omni:walk-*, omni:tooth-*, omni:talk, omni:badge-changed, omni:context-changed. Acts through SERVICES.lobby,
 * SERVICES.walk, SERVICES.tooth, SERVICES.reception. Built with createElement and textContent only (what a visitor types never becomes markup).
 */
import { SERVICES } from '../utils/OmniExtraKinds.js'
import { PAD_DESTINATIONS, targetById } from '../utils/OmniLobbyModel.js'
import { lookOf, TYPES } from '../utils/OmniToothModel.js'
import { NAME_MAX } from '../utils/OmniProfileModel.js'
import { isPlace, FLOORS } from '../utils/OmniFloorsModel.js'
import { LIMITS as FD_LIMITS, KIND_LOOK, CHANNELS as FD_CHANNELS } from '../utils/OmniFeedModel.js'
import { LIMITS as NB_LIMITS, KINDS as NB_KINDS, stamp } from '../utils/OmniNotebookModel.js'
import * as LB from '../utils/OmniLabsModel.js'
import { makeMusicControls } from './OmniMusicControls.js'
const LAB_PAD = LB.PAD_IDS

const GLYPH = { dot: '\u00B7', ring: '\u25CB', diamond: '\u25C7', solid: '\u25CF', cross: '\u2715' }
const FACES = { identity: 'ID', information: 'INFO', space: 'SPACE', time: 'TIME', power: 'POWER', expression: 'EXPR' }
export const QUIET_MS = 12000

const CSS = `
#omni-pad { --tooth: #9aa1b0; --beat: 1s; position: fixed; right: 8px; bottom: 150px; z-index: 40; display: none; width: min(288px, calc(100vw - 16px)); font: 13px "Courier New", monospace; color: #1d2230; }
#omni-pad.is-on { display: block; }
#omni-pad .pad-card { background: rgba(247, 248, 250, 0.95); border: 2px solid var(--tooth); border-radius: 14px; box-shadow: 0 2px 14px rgba(30, 35, 50, 0.2); overflow: hidden; transition: border-color 0.3s; }
#omni-pad button { font: inherit; color: inherit; background: #fff; border: 1px solid #aab0bd; border-radius: 10px; min-height: 44px; padding: 6px 10px; cursor: pointer; text-align: left; }
#omni-pad button:hover, #omni-pad button:focus-visible { border-color: #1d2230; outline: none; }
#omni-pad .pad-bar { display: flex; align-items: center; gap: 8px; width: 100%; border: 0; border-radius: 0; background: transparent; min-height: 46px; }
#omni-pad .pad-light { flex: none; width: 24px; height: 24px; display: inline-flex; align-items: center; justify-content: center; font-size: 18px; line-height: 1; color: var(--tooth); border-radius: 50%; box-shadow: 0 0 0 2px var(--tooth); }
#omni-pad.is-beating .pad-light { animation: pad-beat var(--beat) ease-in-out infinite; }
@keyframes pad-beat { 0%, 100% { box-shadow: 0 0 0 2px var(--tooth); } 50% { box-shadow: 0 0 0 6px var(--tooth); } }
#omni-pad .pad-word { flex: 1; font-size: 12px; }
#omni-pad .pad-title { font-size: 10px; letter-spacing: 0.12em; color: #5b6272; }
#omni-pad .pad-chev { transition: transform 0.25s; }
#omni-pad.is-open .pad-chev { transform: rotate(180deg); }
#omni-pad .pad-body { max-height: 0; opacity: 0; overflow: hidden; transition: max-height 0.28s ease, opacity 0.2s; padding: 0 8px; }
#omni-pad.is-open .pad-body { max-height: 70vh; opacity: 1; padding: 0 8px 8px; overflow-y: auto; }
#omni-pad .pad-tabs { display: grid; grid-template-columns: repeat(3, 1fr); gap: 4px; margin-bottom: 6px; }
#omni-pad .pad-tabs button { min-height: 34px; flex: 1; text-align: center; padding: 2px 4px; font-size: 12px; }
#omni-pad .pad-tabs button[aria-selected="true"] { background: #1d2230; color: #f7f8fa; }
#omni-pad .pad-pane { display: none; }
#omni-pad .pad-pane.is-here { display: flex; flex-direction: column; gap: 6px; }
#omni-pad .pad-go { width: 100%; font-weight: 700; background: #1d2230; color: #f7f8fa; border-color: #1d2230; }
#omni-pad .pad-go small { display: block; font-weight: 400; opacity: 0.8; font-size: 11px; }
#omni-pad .pad-list { display: flex; flex-direction: column; gap: 6px; }
#omni-pad .pad-steps { display: grid; grid-template-columns: 1fr 1fr 1fr 1fr; gap: 6px; }
#omni-pad .pad-status { min-height: 1.3em; font-size: 12px; color: #3a4153; }
#omni-pad .pad-stop { display: none; }
#omni-pad.is-walking .pad-stop { display: block; }
#omni-pad .pad-connect { width: 100%; margin-top: 6px; }
#omni-pad .pad-say { background: #eef0f4; border-radius: 10px; padding: 8px; line-height: 1.35; font-size: 12px; }
#omni-pad .pad-name { font: inherit; padding: 8px; border: 1px solid #aab0bd; border-radius: 10px; min-height: 40px; }
#omni-pad .pad-badge { font-weight: 700; }
#omni-pad .pad-scene { width: 64px; height: 64px; margin: 6px auto 10px; perspective: 260px; }
#omni-pad .pad-cube { position: relative; width: 64px; height: 64px; transform-style: preserve-3d; transform: rotateX(-24deg) rotateY(-32deg); animation: pad-spin 14s linear infinite; }
@keyframes pad-spin { to { transform: rotateX(-24deg) rotateY(328deg); } }
#omni-pad .pad-cube i { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; font: 700 10px "Courier New", monospace; font-style: normal; background: #e6e8ee; color: #7a8190; border: 1px solid #aab0bd; }
#omni-pad .pad-cube i.is-lit { background: #fff0b8; color: #5a4300; border-color: #b8860b; }
#omni-pad .pad-cube i:nth-child(1) { transform: translateZ(32px); } #omni-pad .pad-cube i:nth-child(2) { transform: rotateY(90deg) translateZ(32px); }
#omni-pad .pad-cube i:nth-child(3) { transform: rotateY(180deg) translateZ(32px); } #omni-pad .pad-cube i:nth-child(4) { transform: rotateY(-90deg) translateZ(32px); }
#omni-pad .pad-cube i:nth-child(5) { transform: rotateX(90deg) translateZ(32px); } #omni-pad .pad-cube i:nth-child(6) { transform: rotateX(-90deg) translateZ(32px); }
#omni-pad .pad-faces { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: 1fr 1fr; gap: 4px; }
#omni-pad .pad-faces li { border: 1px solid #aab0bd; border-radius: 8px; padding: 4px 6px; font-size: 11px; opacity: 0.55; }
#omni-pad .pad-faces li.is-lit { opacity: 1; border-color: #b8860b; background: #fff7dc; font-weight: 700; }
#omni-pad .pad-note { font-size: 11px; color: #5b6272; }
#omni-pad .pad-row { display: flex; gap: 4px; flex-wrap: wrap; }
#omni-pad .pad-row button { min-height: 36px; flex: 1; text-align: center; font-size: 11px; padding: 2px 6px; }
#omni-pad .pad-item { display: flex; align-items: center; gap: 6px; border: 1px solid #d3d7e0; border-radius: 10px; padding: 4px 6px; background: #fff; font-size: 12px; }
#omni-pad .pad-item span { flex: 1; overflow-wrap: anywhere; }
#omni-pad .pad-item button { min-height: 36px; min-width: 40px; flex: none; text-align: center; padding: 2px 8px; font-size: 11px; }
#omni-pad .pad-log { list-style: none; margin: 0; padding: 0; font-size: 11px; color: #3a4153; display: flex; flex-direction: column; gap: 2px; }
#omni-pad .pad-log time { color: #7a8190; margin-right: 6px; }
#omni-pad .pad-kind { font-size: 10px; font-weight: 700; letter-spacing: 0.1em; margin-right: 4px; }
#omni-pad .pad-item.is-picked { border-color: #b8860b; background: #fff7dc; }
#omni-pad .pad-dome-face[aria-pressed="true"] { background: #1d2230; color: #f7f8fa; }
#omni-pad .pad-dome-panel { font-size: 12px; }
#omni-pad .pad-summon-mode { flex: 1; font-size: 12px; }
#omni-pad .pad-summon-mode[aria-pressed="true"] { background: #1d2230; color: #f7f8fa; }
#omni-pad .pad-sceneopen[aria-pressed="true"] { background: #1d2230; color: #f7f8fa; }
#omni-pad .pad-sceneopen { flex: 1; font-size: 12px; }
#omni-pad .pad-zmode[aria-pressed="true"], #omni-pad .pad-ws-open[aria-pressed="true"] { background: #1d2230; color: #f7f8fa; }
#omni-pad .pad-ws-open { text-align: left; font-size: 12px; } #omni-pad .pad-ws-merge, #omni-pad .pad-ws-primary, #omni-pad .pad-ws-del, #omni-pad .pad-ws-restore, #omni-pad .pad-ws-merge-yes, #omni-pad .pad-ws-merge-no { font-size: 11px; }
#omni-pad textarea.pad-field { resize: vertical; }
#omni-pad .pad-feed-chan[aria-pressed="true"] { background: #1d2230; color: #f7f8fa; }
#omni-pad .pad-h { font-size: 10px; letter-spacing: 0.1em; color: #5b6272; margin-top: 4px; }
#omni-pad .pad-field { font: inherit; padding: 8px; border: 1px solid #aab0bd; border-radius: 10px; min-height: 40px; width: 100%; box-sizing: border-box; background: #fff; }
@media (prefers-reduced-motion: reduce) { #omni-pad.is-beating .pad-light, #omni-pad .pad-cube { animation: none; } #omni-pad .pad-body, #omni-pad .pad-card, #omni-pad .pad-chev { transition: none; } }
`

export default class OmniPad {
  constructor (win = window) { this.win = win; this.doc = win.document; this.root = null; this.locked = null; this.walking = false; this._h = []; this._timer = null; this.tab = 'go' }

  mount (parent = this.doc.body) {
    if (this.root) return this.root
    const d = this.doc, el = (tag, cls, text) => { const n = d.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n }
    const style = el('style'); style.textContent = CSS; d.head.appendChild(style); this.style = style
    const root = el('div'); root.id = 'omni-pad'; root.setAttribute('role', 'region'); root.setAttribute('aria-label', 'OmniPad')
    const card = el('div', 'pad-card')

    // the bar: always visible
    this.bar = el('button', 'pad-bar'); this.bar.type = 'button'; this.bar.setAttribute('aria-expanded', 'false'); this.bar.setAttribute('aria-controls', 'omni-pad-body')
    this.light = el('span', 'pad-light', GLYPH.dot); this.light.setAttribute('aria-hidden', 'true')
    this.sigWord = el('span', 'pad-word', 'No signal'); this.sigWord.setAttribute('role', 'status'); this.sigWord.setAttribute('aria-live', 'polite')
    this.bar.append(this.light, this.sigWord, el('span', 'pad-title', 'PAD'), el('span', 'pad-chev', '\u25B4'))

    // the body: slides up
    const body = el('div', 'pad-body'); body.id = 'omni-pad-body'; this.body = body
    const tabs = el('div', 'pad-tabs'); tabs.setAttribute('role', 'tablist'); this.tabBtns = {}; this.panes = {}
    for (const [id, label] of [['go', 'Go'], ['talk', 'Talk'], ['id', 'ID'], ['notes', 'Notes'], ['people', 'People'], ['feed', 'Feed'], ['dome', 'Dome']]) { const b = el('button', '', label); b.type = 'button'; b.setAttribute('role', 'tab'); b.dataset.tab = id; b.addEventListener('click', () => this.showTab(id)); tabs.appendChild(b); this.tabBtns[id] = b; this.panes[id] = el('div', 'pad-pane') }

    // Go
    this.go = el('button', 'pad-go'); this.go.type = 'button'
    this.goLabel = el('span', '', 'Take me there'); this.goSub = el('small', '', 'Reception'); this.go.append(this.goLabel, this.goSub)
    this.list = el('div', 'pad-list')
    this.dests = el('div', 'pad-list'); this.stop = el('button', 'pad-stop', 'Stop'); this.stop.type = 'button'; this.list.append(this.dests, this.stop)
    this.skip = el('button', 'pad-skip', 'Skip ahead to Omnimus'); this.skip.type = 'button'; this.skip.hidden = true   // V332: a returning Member who has met the CEO
    this.setDestinations(PAD_DESTINATIONS)
    this.status = el('div', 'pad-status', '')
    this.steps = el('div', 'pad-steps'); this.steps.hidden = true   // V339: board-game moves in OmniCity
    for (const [d, label] of [['north', 'North'], ['west', 'West'], ['east', 'East'], ['south', 'South']]) { const b = el('button', 'pad-step', label); b.type = 'button'; b.dataset.dir = d; b.addEventListener('click', () => { const C = SERVICES.city, r = C ? C.step(d) : { ok: false, error: 'the city is not running' }; if (!r.ok) this.status.textContent = r.error }); this.steps.appendChild(b) }
    this.panes.go.append(this.go, this.list, this.steps, this.skip, this.status)

    // Talk
    this.say = el('div', 'pad-say', 'Walk up to the receptionist, or press Talk below.'); this.say.setAttribute('aria-live', 'polite')
    this.nameBox = el('input', 'pad-name'); this.nameBox.type = 'text'; this.nameBox.maxLength = NAME_MAX; this.nameBox.placeholder = 'Name on the badge (optional)'; this.nameBox.setAttribute('aria-label', 'Name on the badge, optional'); this.nameBox.autocomplete = 'off'; this.nameBox.hidden = true
    this.choices = el('div', 'pad-list')
    this.talkStart = el('button', 'pad-talk-start', 'Talk to the receptionist'); this.talkStart.type = 'button'
    this.panes.talk.append(this.say, this.nameBox, this.choices, this.talkStart)

    // ID
    this.badgeLine = el('div', 'pad-status pad-badge', 'Badge: none')
    const scene = el('div', 'pad-scene'); this.cube = el('div', 'pad-cube'); this.cubeFaces = {}
    for (const t of TYPES) { const f = el('i', '', FACES[t]); this.cube.appendChild(f); this.cubeFaces[t] = f }
    scene.appendChild(this.cube); scene.setAttribute('aria-hidden', 'true')
    this.faces = el('ul', 'pad-faces'); this.faceEls = {}
    for (const t of TYPES) { const li = el('li', '', t[0].toUpperCase() + t.slice(1)); this.faces.appendChild(li); this.faceEls[t] = li }
    this.idNote = el('div', 'pad-note', '')
    const row = el('div', 'pad-row')
    this.exportBtn = el('button', 'pad-export', 'Export'); this.importBtn = el('button', 'pad-import', 'Import'); this.forgetBtn = el('button', 'pad-forget', 'Forget me')
    for (const b of [this.exportBtn, this.importBtn, this.forgetBtn]) { b.type = 'button'; row.appendChild(b) }
    this.file = el('input'); this.file.type = 'file'; this.file.accept = '.json,application/json'; this.file.hidden = true
    this.idStatus = el('div', 'pad-note', '')
    this.ringBtn = el('button', 'pad-ring', 'Member key ring'); this.ringBtn.type = 'button'
    this.music = makeMusicControls(this.doc, SERVICES, 'pad-music')   // V343: background music volume, mute, next
    this.sumBtns = {}; const sumRow = el('div', 'pad-row'); for (const [m, label] of [['full', 'Summon: full'], ['simple', 'Summon: simple'], ['off', 'Summon: off']]) { const b = el('button', 'pad-summon-mode', label); b.type = 'button'; b.dataset.mode = m; b.addEventListener('click', () => { const S = SERVICES.summon; if (S) { S.setMode(m); this._paintSummon() } }); this.sumBtns[m] = b; sumRow.appendChild(b) }   // V344
    this.sumNote = el('div', 'pad-note pad-summon-note', 'When a node is made its wireframe draws in, data streams fly to it, and it materializes. Simple is a quick fade; Off shows it at once.')
    this.panes.id.append(this.badgeLine, scene, this.faces, this.idNote, this.ringBtn, row, this.file, this.idStatus, this.music.root, el('div', 'pad-h', 'NODE SUMMON'), sumRow, this.sumNote)

    // Notes (the Profiler: the Bomber's Notebook)
    this.noteBox = el('input', 'pad-field pad-note-in'); this.noteBox.type = 'text'; this.noteBox.maxLength = NB_LIMITS.noteChars; this.noteBox.placeholder = 'Write a note'; this.noteBox.setAttribute('aria-label', 'Write a note'); this.noteBox.autocomplete = 'off'
    this.noteAdd = el('button', 'pad-note-add', 'Add note'); this.noteAdd.type = 'button'
    this.noteList = el('div', 'pad-list'); this.logList = el('ul', 'pad-log'); this.nbStatus = el('div', 'pad-note', '')
    this.panes.notes.append(this.noteBox, this.noteAdd, this.noteList, el('div', 'pad-h', 'WHAT HAPPENED'), this.logList, this.nbStatus)

    // People (contacts)
    this.peopleList = el('div', 'pad-list')
    this.cName = el('input', 'pad-field pad-c-name'); this.cName.type = 'text'; this.cName.maxLength = NB_LIMITS.nameChars; this.cName.placeholder = 'New contact name'; this.cName.setAttribute('aria-label', 'New contact name'); this.cName.autocomplete = 'off'
    this.cKind = el('select', 'pad-field pad-c-kind'); this.cKind.setAttribute('aria-label', 'Kind of contact')
    for (const k of NB_KINDS) { const o = el('option', '', k); o.value = k; this.cKind.appendChild(o) }
    this.cHow = el('input', 'pad-field pad-c-how'); this.cHow.type = 'text'; this.cHow.maxLength = NB_LIMITS.howChars; this.cHow.placeholder = 'How to reach them (optional)'; this.cHow.setAttribute('aria-label', 'How to reach them'); this.cHow.autocomplete = 'off'
    this.cAdd = el('button', 'pad-c-add', 'Add contact'); this.cAdd.type = 'button'; this.callStatus = el('div', 'pad-status pad-call-status', '')
    this.panes.people.append(this.peopleList, this.callStatus, el('div', 'pad-h', 'ADD SOMEONE'), this.cName, this.cKind, this.cHow, this.cAdd)

    // Feed
    this.feedUp = el('button', 'pad-feed-up', 'Up'); this.feedDown = el('button', 'pad-feed-down', 'Down'); this.feedUp.type = this.feedDown.type = 'button'
    const fr = el('div', 'pad-row'); fr.append(this.feedUp, this.feedDown); this.feedWhere = el('div', 'pad-note', '')
    this.feedChans = el('div', 'pad-row pad-feed-chans'); this.feedChanBtns = {}; for (const c of FD_CHANNELS) { const b = el('button', 'pad-feed-chan', c.short); b.type = 'button'; b.dataset.channel = c.id; b.addEventListener('click', () => { const F = SERVICES.feed; if (F) F.setChannel(c.id) }); this.feedChanBtns[c.id] = b; this.feedChans.appendChild(b) }
    this.fTo = el('select', 'pad-field pad-f-to'); this.fTo.setAttribute('aria-label', 'Post to'); for (const [v, t] of [['voices', 'Post to: Visitor voices'], ['news', 'Post to: News (founder, testing)']]) { const o = el('option', '', t); o.value = v; this.fTo.appendChild(o) }
    this.feedList = el('div', 'pad-list'); this.feedRead = el('div', 'pad-say', 'Tap a card to read it.'); this.feedPin = el('button', 'pad-feed-pin', 'Pin to my notebook'); this.feedPin.type = 'button'; this.feedPin.hidden = true
    this.fTitle = el('input', 'pad-field pad-f-title'); this.fTitle.type = 'text'; this.fTitle.maxLength = FD_LIMITS.title; this.fTitle.placeholder = 'Your card title'; this.fTitle.setAttribute('aria-label', 'Your card title'); this.fTitle.autocomplete = 'off'
    this.fBody = el('input', 'pad-field pad-f-body'); this.fBody.type = 'text'; this.fBody.maxLength = FD_LIMITS.body; this.fBody.placeholder = 'Card text (optional)'; this.fBody.setAttribute('aria-label', 'Card text'); this.fBody.autocomplete = 'off'
    this.fPost = el('button', 'pad-f-post', 'Post to my feed'); this.fPost.type = 'button'; this.fStatus = el('div', 'pad-note pad-f-status', '')
    this.panes.feed.append(this.feedChans, fr, this.feedWhere, this.feedList, this.feedRead, this.feedPin, el('div', 'pad-h', 'POST YOUR OWN'), this.fTo, this.fTitle, this.fBody, this.fPost, this.fStatus)

    // Dome (V334): spin the ring of widgets, build rows, carry it with you
    const dbtn = (cls, t) => { const b = el('button', cls, t); b.type = 'button'; return b }
    this.dLeft = dbtn('pad-dome-left', 'Spin left'); this.dRight = dbtn('pad-dome-right', 'Spin right'); this.dRowUp = dbtn('pad-dome-rowup', 'Row above'); this.dRowDown = dbtn('pad-dome-rowdown', 'Row below'); this.dCarry = dbtn('pad-dome-carry', 'Carry my dome: off'); this.dSit = dbtn('pad-dome-sit', 'Go to my desk')
    const dr1 = el('div', 'pad-row'); dr1.append(this.dLeft, this.dRight); const dr2 = el('div', 'pad-row'); dr2.append(this.dRowUp, this.dRowDown)
    this.dZBack = dbtn('pad-dome-zback', 'Z panel: back'); this.dZNext = dbtn('pad-dome-znext', 'Z panel: next'); this.dZAdd = dbtn('pad-dome-zadd', 'New note behind'); this.dZNote = el('div', 'pad-note pad-dome-znote', 'The Z buttons step through what the mode under WORKSPACES says: layers (the panels stacked behind), states (this workspace\'s snapshots) or workspaces. Layers need you to sit at your desk.'); const dr3 = el('div', 'pad-row'); dr3.append(this.dZBack, this.dZNext)   // V343
    this.domeWhere = el('div', 'pad-note pad-dome-where', ''); this.domeList = el('div', 'pad-list pad-dome-list')
    this.domeTut = el('div', 'pad-note pad-dome-tut', '')
    // V341: panel editor: pick a panel in the list, choose which side shows it, write a note
    this.dAddNote = dbtn('pad-dome-addnote', 'New note panel'); this.dSel = null; this.dSelLabel = el('div', 'pad-note pad-dome-sel', 'Pick a panel below, or make a new note.')
    this.dFaces = el('div', 'pad-row'); this.dFaceBtns = {}; for (const [f, t] of [['in', 'Inside'], ['out', 'Outside'], ['both', 'Both']]) { const b = dbtn('pad-dome-face', t); b.dataset.face = f; b.addEventListener('click', () => this._domeFace(f)); this.dFaceBtns[f] = b; this.dFaces.appendChild(b) }
    this.dTitle = el('input', 'pad-field pad-dome-title'); this.dTitle.type = 'text'; this.dTitle.maxLength = 24; this.dTitle.placeholder = 'Note title'; this.dTitle.setAttribute('aria-label', 'Note title'); this.dTitle.autocomplete = 'off'
    this.dText = el('textarea', 'pad-field pad-dome-text'); this.dText.maxLength = 400; this.dText.rows = 4; this.dText.placeholder = 'Write your note here'; this.dText.setAttribute('aria-label', 'Note text')
    this.dSave = dbtn('pad-dome-save', 'Save note'); this.dEditStatus = el('div', 'pad-note pad-dome-edit-status', '')
    this.dAddNote.addEventListener('click', () => { const D = SERVICES.dome; if (!D) return; const r = D.addNote('', 'My note', 'in'); if (r.ok) { this._domeSelect(r.addr); this.dEditStatus.textContent = 'New note panel ' + r.addr + '. Spin the dome to find it.' } else this.dEditStatus.textContent = r.error })
    this.dSave.addEventListener('click', () => { const D = SERVICES.dome; if (!D || !this.dSel) { this.dEditStatus.textContent = 'Pick a panel first'; return } const r = D.setNote(this.dSel, this.dText.value, this.dTitle.value); this.dEditStatus.textContent = r.ok ? 'Saved.' : r.error })
    this.dGrant = dbtn('pad-dome-grant', 'Testing: give me LabAccess now'); this.dGrant.addEventListener('click', () => { const L = SERVICES.labAccess; if (L) { L.grant(); this.dEditStatus.textContent = 'LabAccess (Guest) granted for testing.' } })
    // V343: the workstation is a scene manager: saved contexts of your Omnimus (omniDesktop is the default one)
    // V346: workspaces (whole desktops), snapshots, merge, and what the Z buttons step through
    this.wsZ = el('div', 'pad-row'); this.wsZb = {}; for (const [m, t] of [['layers', 'Layers'], ['states', 'States'], ['workspaces', 'Workspaces']]) { const b = dbtn('pad-zmode', t); b.dataset.mode = m; b.addEventListener('click', () => { const W = SERVICES.workspaces; if (!W) return; const r = W.setZMode(m); this.wsStatus.textContent = r.ok ? 'The Z buttons now step through ' + m : r.error }); this.wsZ.appendChild(b); this.wsZb[m] = b }
    this.wsList = el('div', 'pad-list pad-ws-list'); this.wsName = el('input', 'pad-field pad-ws-name'); this.wsName.type = 'text'; this.wsName.maxLength = 24; this.wsName.placeholder = 'Workspace name'; this.wsName.setAttribute('aria-label', 'Workspace name')
    this.wsNew = dbtn('pad-ws-new', 'New workspace'); this.wsNew.addEventListener('click', () => { const W = SERVICES.workspaces; if (!W) return; const r = W.create(this.wsName.value); this.wsStatus.textContent = r.ok ? 'Made and opened ' + r.title : r.error; if (r.ok) this.wsName.value = '' })
    this.wsSnap = dbtn('pad-ws-snap', 'Take a snapshot'); this.wsSnap.addEventListener('click', () => { const W = SERVICES.workspaces; if (!W) return; const r = W.snapshot(this.wsName.value || 'snapshot'); this.wsStatus.textContent = r.ok ? 'Snapshot ' + r.n + ' saved' : r.error })
    this.wsSnaps = el('div', 'pad-list pad-ws-snaps'); this.wsStatus = el('div', 'pad-note pad-ws-status', 'A workspace is a whole desktop. Merging is confirmed first and can be undone by going back to its snapshot.'); this._wsAsk = null
    this.scList = el('div', 'pad-list pad-scene-list'); this.scName = el('input', 'pad-field pad-scene-name'); this.scName.type = 'text'; this.scName.maxLength = 24; this.scName.placeholder = 'Scene name'; this.scName.setAttribute('aria-label', 'Scene name')
    this.scSave = dbtn('pad-scene-save', 'Save this as a scene'); this.scStatus = el('div', 'pad-note pad-scene-status', '')
    this.scSave.addEventListener('click', () => { const S = SERVICES.scenes; if (!S) return; const r = S.save(this.scName.value); this.scStatus.textContent = r.ok ? (r.isNew ? 'Saved new scene ' : 'Saved over scene ') + r.title : r.error; if (r.ok) this.scName.value = '' })
    this.panes.dome.append(this.domeWhere, this.domeTut, dr1, dr2, dr3, this.dZAdd, this.dZNote, this.dCarry, this.dSit, el('div', 'pad-h', 'PANELS'), this.domeList, this.dAddNote, this.dSelLabel, this.dFaces, this.dTitle, this.dText, this.dSave, this.dEditStatus, el('div', 'pad-h', 'WORKSPACES'), this.wsZ, this.wsList, this.wsName, this.wsNew, this.wsSnap, this.wsSnaps, this.wsStatus, el('div', 'pad-h', 'SCENES'), this.scList, this.scName, this.scSave, this.scStatus, this.dGrant)
    this.connect = el('button', 'pad-connect', 'Connect'); this.connect.type = 'button'; this.connect.hidden = true
    body.append(tabs, this.panes.go, this.panes.talk, this.panes.id, this.panes.notes, this.panes.people, this.panes.feed, this.panes.dome, this.connect)
    card.append(this.bar, body); root.appendChild(card); parent.appendChild(root); this.root = root

    this.bar.addEventListener('click', () => this.toggle())
    root.addEventListener('pointerdown', () => this._poke(), true)
    this.go.addEventListener('click', () => this._goTo(this.locked || 'receptionist'))
    this.stop.addEventListener('click', () => { const w = SERVICES.walk; if (w) w.stop('you pressed Stop') })
    this.connect.addEventListener('click', () => { const T = SERVICES.tooth; if (!T) return; const h = T.get().head; if (!h.id) return; const r = T.connect(h.id); this.status.textContent = r.ok ? 'Connected: ' + h.label : r.error; if (!r.ok) this.showTab('go') })
    this.talkStart.addEventListener('click', () => { const c = this._here(); const S = c === 'ceo' ? SERVICES.ceo : c === 'workstation' ? SERVICES.manager : c === 'omnicity' ? null : SERVICES.reception; if (S) S.open() })
    this.skip.addEventListener('click', () => { const J = SERVICES.journey; if (J) J.skip().then((r) => { if (r && !r.ok && r.error) this.status.textContent = r.error }) })
    this.ringBtn.addEventListener('click', () => { const R = SERVICES.reception; if (R) this.idStatus.textContent = R.openRing() ? 'The key ring is open: any complete entry works (showcase).' : 'The key ring is not available here.' })
    this.noteAdd.addEventListener('click', () => { const N = SERVICES.notebook; if (!N) return; const r = N.addNote(this.noteBox.value); this.nbStatus.textContent = r.ok ? 'Written down.' : r.error; if (r.ok) this.noteBox.value = '' })
    this.noteBox.addEventListener('keydown', (e) => { if (e.key === 'Enter') this.noteAdd.click() })
    this.cAdd.addEventListener('click', () => { const N = SERVICES.notebook; if (!N) return; const r = N.addContact(this.cName.value, this.cKind.value, this.cHow.value); this.callStatus.textContent = r.ok ? 'Added.' : r.error; if (r.ok) { this.cName.value = ''; this.cHow.value = '' } })
    this.feedUp.addEventListener('click', () => { const F = SERVICES.feed; if (F) F.scroll(-1) })
    this.feedDown.addEventListener('click', () => { const F = SERVICES.feed; if (F) F.scroll(1) })
    this.feedPin.addEventListener('click', () => { const F = SERVICES.feed, N = SERVICES.notebook; if (!F || !N) return; const c = F.get().list.find(x => x.id === F.selected); if (!c) return; const r = N.addNote(c.title + ': ' + c.body); this.fStatus.textContent = r.ok ? 'Pinned to your notebook.' : r.error })
    this.fPost.addEventListener('click', () => { const F = SERVICES.feed; if (!F) return; const r = F.post(this.fTitle.value, this.fBody.value, this.fTo.value); this.fStatus.textContent = r.ok ? 'Posted.' : r.error; if (r.ok) { this.fTitle.value = ''; this.fBody.value = '' } })
    this.exportBtn.addEventListener('click', () => this._export())
    this.importBtn.addEventListener('click', () => this.file.click())
    this.file.addEventListener('change', () => this._import())
    this.forgetBtn.addEventListener('click', () => { const R = SERVICES.reception; if (R) { R.forgetAll(); this.idStatus.textContent = 'Forgotten: no badge, no visits, no notes kept on this device.' } })

    const on = (name, fn) => { this.win.addEventListener(name, fn); this._h.push([name, fn]) }
    on('omni:lobby-target', (e) => { const dd = e.detail || {}; this.locked = dd.id; this.goSub.textContent = dd.label || 'Reception' })
    on('omni:walk-start', (e) => { this.walking = true; root.classList.add('is-walking'); this.status.textContent = 'Walking to ' + ((e.detail && e.detail.label) || '') + '...'; this._later(1500) })
    on('omni:walk-done', (e) => {
      this.walking = false; root.classList.remove('is-walking')
      const dd = e.detail || {}, t = targetById(dd.id) || ((FLOORS[this._here()] || { targets: [] }).targets.find(x => x.id === dd.id))
      this.status.textContent = dd.ok ? 'Arrived: ' + (t ? t.label : '') : 'Stopped (' + (dd.reason || '') + ')'
    })
    on('omni:walk-refused', (e) => { this.status.textContent = (e.detail && e.detail.error) || 'You cannot go there yet'; this.showTab('go'); this.open() })
    on('omni:tooth-changed', (e) => this._tooth(e.detail || {}))
    on('omni:tooth-connected', (e) => { const dd = e.detail || {}; if (/^feed/.test(dd.id || '')) { this.showTab('feed'); this.open() } else if (/^elevator/.test(dd.id || '')) { this.status.textContent = 'The lift is here.'; this.showTab('go'); this.open() } })
    on('omni:tooth-refused', (e) => { this.status.textContent = (e.detail && e.detail.error) || 'Refused'; this.showTab('go'); this.open() })
    on('omni:talk', (e) => this._talk((e.detail && e.detail.view) || null))
    on('omni:feed-changed', (e) => this._feed(e.detail || {}))
    on('omni:music-changed', () => this.music.paint()); on('omni:scenes-changed', () => this._scenes()); on('omni:workspaces-changed', () => this._workspaces()); on('omni:dome-changed', () => this._dome()); on('omni:dome-sit', () => this._dome())
    on('omni:labaccess-changed', (e) => { this._dome(); const d = e.detail || {}; if (d.granted) { this.status.textContent = 'LabAccess (Guest) granted: the OmniLabs door on floor 3 is yours now.'; this.showTab('go'); this.open() } })
    on('omni:atrium-area', (e) => { const labs = e.detail && e.detail.area === 'labs'; this.setDestinations(labs ? LAB_PAD.map(id => [id, LB.targetById(id).label]) : FLOORS.workstation.destinations) })
    on('omni:city-door', () => { this.status.textContent = 'OmniCity is being built: the street is coming in the next build. You will step out here.'; this.showTab('go'); this.open() })
    on('omni:lab-door', (e) => { const d = e.detail || {}; this.status.textContent = 'Lab ' + (d.label || '') + ' is closed for now: each lab will teach one skill you need in Omnimus (above the OmniHand level, not built yet).'; this.showTab('go'); this.open() })
    this.dLeft.addEventListener('click', () => { const D = SERVICES.dome; if (D) D.spin(-1) }); this.dRight.addEventListener('click', () => { const D = SERVICES.dome; if (D) D.spin(1) })
    const D0 = () => SERVICES.dome, zDo = (fn) => { const D = SERVICES.dome; if (!D) return; const r = fn(D); this.dEditStatus.textContent = r.ok ? 'Z panels moved.' : r.error }
    this.dZBack.addEventListener('click', () => zDo(() => SERVICES.workspaces ? SERVICES.workspaces.zStep(-1) : D0().cycle(-1))); this.dZNext.addEventListener('click', () => zDo(() => SERVICES.workspaces ? SERVICES.workspaces.zStep(1) : D0().cycle(1))); this.dZAdd.addEventListener('click', () => zDo(D => { const r = D.addBehind('', 'Behind note', 'in'); if (r.ok) this._domeSelect(r.addr); return r }))
    this.dCarry.addEventListener('click', () => { const D = SERVICES.dome; if (D) D.setCarryOn(!D.get().carry) }); this.dSit.addEventListener('click', () => { this._goTo('mydesk') })
    this.dRowUp.addEventListener('click', () => { const D = SERVICES.dome; if (D) D.growRow(1) }); this.dRowDown.addEventListener('click', () => { const D = SERVICES.dome; if (D) D.growRow(-1) })
    on('omni:notebook-changed', (e) => this._book(e.detail || {}))
    on('omni:badge-changed', () => { if (SERVICES.tooth) this._tooth(SERVICES.tooth.get()) })
    on('omni:meeting', (e) => { const d = e.detail || {}, p = d.people || []; this.status.textContent = 'Meeting sphere, floor ' + d.floor + ': ' + (p.length ? p.join(', ') + (p.length === 1 ? ' is' : ' are') + ' here.' : 'nobody is here right now.') })
    on('omni:panel-landed', (e) => { const d = e.detail || {}; this.status.textContent = (d.first ? 'New panel. ' : '') + (d.text || d.label || '') })
    on('omni:context-changed', (e) => { const id = e.detail && e.detail.id; this._places(id); this.setShown(isPlace(id) && id !== 'omnicity') })
    on('omni:journey-changed', () => this._skipShown())
    on('omni:ride', (e) => { this.status.textContent = 'Going to ' + ((e.detail && e.detail.to) || '') + '...'; this.showTab('go'); this.open() })
    on('omni:ride-done', (e) => { const d = e.detail || {}; if (!d.ok) this.status.textContent = 'Could not go there' })
    const c = SERVICES.context && SERVICES.context.get && SERVICES.context.get(); this._places(c && c.id); this.setShown(!!(c && isPlace(c.id) && c.id !== 'omnicity'))
    if (SERVICES.tooth) this._tooth(SERVICES.tooth.get())   // the first scan may have been announced before this panel existed
    this._talk(SERVICES.reception ? SERVICES.reception.get().view : null)
    this._book(SERVICES.notebook ? SERVICES.notebook.get() : {})
    this._feed(SERVICES.feed ? SERVICES.feed.get() : {})
    this.showTab('go')
    return root
  }

  // --- opening and closing
  get isOpen () { return !!this.root && this.root.classList.contains('is-open') }
  open () { if (!this.root) return; this.root.classList.add('is-open'); this.bar.setAttribute('aria-expanded', 'true'); this._poke() }
  retract () { if (!this.root) return; this.root.classList.remove('is-open'); this.bar.setAttribute('aria-expanded', 'false'); clearTimeout(this._timer) }
  toggle () { this.isOpen ? this.retract() : this.open() }
  /** Slide back down after `ms` of quiet. Stays up while a conversation is open. */
  _later (ms) { clearTimeout(this._timer); this._timer = setTimeout(() => { const R = SERVICES.reception; if (R && R.get().open) return this._later(QUIET_MS); this.retract() }, ms) }
  _poke () { if (this.isOpen) this._later(QUIET_MS) }

  showTab (id) {
    this.tab = id
    for (const k of Object.keys(this.panes)) { this.panes[k].classList.toggle('is-here', k === id); this.tabBtns[k].setAttribute('aria-selected', String(k === id)) }
    this.connect.hidden = id !== 'go' || this.connect.dataset.can !== '1'
  }

  _here () { const c = SERVICES.context && SERVICES.context.get && SERVICES.context.get(); return c ? c.id : null }
  /** The module that draws the place you are in (the lobby, or a floor above it). */
  _placeModule () { return SERVICES.placeNow ? SERVICES.placeNow() : SERVICES.lobby }
  _goTo (id) { const L = this._placeModule(); if (L && L.go) L.go(id) }
  /** The destination buttons follow the place: the lobby's, or the floor's. */
  setDestinations (list) {
    if (!this.dests) return
    const d = this.doc; this.dests.replaceChildren()
    for (const [id, label] of list) { const b = d.createElement('button'); b.type = 'button'; b.textContent = label; b.dataset.target = id; b.addEventListener('click', () => this._goTo(id)); this.dests.appendChild(b) }
  }
  _places (id) {
    this.setDestinations(FLOORS[id] ? FLOORS[id].destinations : PAD_DESTINATIONS.filter(d => !(SERVICES.context && SERVICES.context.guestOnly && (d[0] === 'citydoor' || d[0] === 'elevator1'))))
    if (this.steps) this.steps.hidden = id !== 'omnicity'
    this.goSub.textContent = FLOORS[id] ? FLOORS[id].targets[0].label : 'Reception'; this.talkStart.textContent = id === 'ceo' ? 'Talk to the CEO' : id === 'workstation' ? 'Talk to the floor manager' : id === 'omnicity' ? 'Nobody to talk to out here yet' : 'Talk to the receptionist'; this._skipShown()
  }
  /** Paint the Dome tab. */
  _paintSummon () { const S = SERVICES.summon; if (!S || !this.sumBtns) return; const m = S.get().mode; for (const [k, b] of Object.entries(this.sumBtns)) b.setAttribute('aria-pressed', k === m ? 'true' : 'false') }
  /** V346: paint the workspaces: the Z mode, each workspace with open / primary / merge / remove, and this one's snapshots. */
  _workspaces () {
    const W = SERVICES.workspaces; if (!W || !this.wsList) return
    const g = W.get(), d = this.doc, mk = (cls, text, fn) => { const b = d.createElement('button'); b.type = 'button'; b.className = cls; b.textContent = text; b.addEventListener('click', fn); return b }
    for (const [m, b] of Object.entries(this.wsZb)) b.setAttribute('aria-pressed', m === g.zmode ? 'true' : 'false')
    this.wsList.replaceChildren()
    for (const w of g.spaces) {
      const row = d.createElement('div'); row.className = 'pad-row'
      const o = mk('pad-ws-open', w.line.replace(/^[* ] /, ''), () => { const r = W.open(w.id); this.wsStatus.textContent = r.ok ? 'Opened ' + r.title : r.error }); o.dataset.ws = w.id; o.setAttribute('aria-pressed', w.id === g.current ? 'true' : 'false'); o.style.flex = '1'; row.appendChild(o)
      if (w.id !== g.current) row.appendChild(mk('pad-ws-merge', 'Merge in', () => { const p = W.plan(w.id); if (!p.ok) { this.wsStatus.textContent = p.error; return } this._wsAsk = w.id; this.wsStatus.textContent = p.text; this._workspaces() }))
      if (!w.demo && !w.primary) row.appendChild(mk('pad-ws-primary', 'Primary', () => { const r = W.setPrimary(w.id); this.wsStatus.textContent = r.ok ? w.id + ' is now the primary' : r.error }))
      if (!w.demo && !w.primary) row.appendChild(mk('pad-ws-del', 'Del', () => { const r = W.remove(w.id); this.wsStatus.textContent = r.ok ? 'Removed ' + w.id : r.error }))
      this.wsList.appendChild(row)
      if (this._wsAsk === w.id && w.id !== g.current) { const yes = mk('pad-ws-merge-yes', 'Yes, merge ' + w.id + ' into ' + g.current, () => { const r = W.merge(w.id, g.current, true); this._wsAsk = null; this.wsStatus.textContent = r.ok ? r.plan.text : r.error; this._workspaces() }); this.wsList.appendChild(yes); this.wsList.appendChild(mk('pad-ws-merge-no', 'Cancel', () => { this._wsAsk = null; this.wsStatus.textContent = 'Merge cancelled'; this._workspaces() })) }
    }
    this.wsSnaps.replaceChildren(); const cur = g.spaces.find(w => w.id === g.current)
    if (cur && cur.snaps.length) for (const sn of cur.snaps.slice().reverse()) this.wsSnaps.appendChild(mk('pad-ws-restore', 'Go back to #' + sn.n + ' ' + sn.label, () => { const r = W.restore(sn.n); this.wsStatus.textContent = r.ok ? 'Went back to snapshot ' + r.restored + (r.returned ? '; ' + r.returned + ' is back' : '') : r.error }))
  }
  _scenes () {
    const S = SERVICES.scenes; if (!S || !this.scList) return
    const g = S.get(); this.scList.replaceChildren()
    for (const sc of g.scenes) {
      const row = this.doc.createElement('div'); row.className = 'pad-row'
      const b = this.doc.createElement('button'); b.type = 'button'; b.className = 'pad-sceneopen'; b.dataset.scene = sc.id; b.setAttribute('aria-pressed', sc.id === g.current ? 'true' : 'false'); b.textContent = sc.line
      b.addEventListener('click', () => { const r = S.open(sc.id); this.scStatus.textContent = r.ok ? 'Opened ' + r.title : r.error }); row.appendChild(b)
      if (!sc.builtin) { const x = this.doc.createElement('button'); x.type = 'button'; x.className = 'pad-scene-del'; x.dataset.sceneDel = sc.id; x.textContent = 'Del'; x.addEventListener('click', () => { const r = S.remove(sc.id); this.scStatus.textContent = r.ok ? 'Removed ' + sc.title : r.error }); row.appendChild(x) }
      this.scList.appendChild(row)
    }
  }
  _dome () {
    const D = SERVICES.dome; if (!this.domeWhere || !D) return
    const d = D.get(), rows = Object.keys(d.rows).map(Number).sort((x, y) => y - x)
    this.domeWhere.textContent = (D.sitting ? 'Sitting at your desk. ' : 'Go to your desk to wear the dome. ') + d.cols + ' columns, rows ' + rows[rows.length - 1] + ' to ' + rows[0] + ', facing column ' + d.yaw + '.'
    { const LA = SERVICES.labAccess; if (LA && this.domeTut) { const g = LA.get(); this.domeTut.textContent = g.access !== 'none' ? 'LabAccess (Guest): yes' : 'LabAccess tutorial: ' + Object.keys(g.text).map(k => (g.steps.includes(k) ? '[x] ' : '[ ] ') + g.text[k]).join(', ') } }
    { const on = !!D.sitting; for (const b of [this.dZBack, this.dZNext, this.dZAdd]) b.disabled = !on; this.dZNote.textContent = on ? 'Z panels are stacked one behind another. Back and Next bring another one to the front of the column facing you.' : 'Z panels are the panels stacked one behind another. Sit at your desk (the dome is active there) to cycle them.' }
    this.dCarry.textContent = 'Carry my dome: ' + (d.carry ? 'on' : 'off')
    this.domeList.replaceChildren(); for (const p of D.panels()) { const r = this.doc.createElement('button'); r.type = 'button'; r.className = 'pad-dome-panel'; r.dataset.addr = p.addr; r.textContent = p.addr + '  ' + p.title + ' (' + (p.kind === 'note' ? 'note' : p.view) + ', ' + ({ in: 'inside', out: 'outside', both: 'both sides' }[p.face] || 'inside') + ')'; r.addEventListener('click', () => this._domeSelect(p.addr)); this.domeList.appendChild(r) }
    if (this.dSel && !d.panels[this.dSel]) this.dSel = null; this._domeSelPaint(); this._scenes(); this._workspaces(); this._paintSummon()
  }
  _domeSelect (addr) { this.dSel = addr; this._domeSelPaint(true) }
  _domeFace (f) { const D = SERVICES.dome; if (!D || !this.dSel) { this.dEditStatus.textContent = 'Pick a panel first'; return } const r = D.setFace(this.dSel, f); this.dEditStatus.textContent = r.ok ? 'Contents show ' + { in: 'inside', out: 'outside', both: 'on both sides' }[f] + '.' : r.error }
  _domeSelPaint (fill) {
    const D = SERVICES.dome, p = D && this.dSel ? D.get().panels[this.dSel] : null
    this.dSelLabel.textContent = p ? 'Editing ' + this.dSel + ': ' + p.title + ' (' + (p.kind === 'note' ? 'note' : 'space') + ')' : 'Pick a panel below, or make a new note.'
    for (const [f, b] of Object.entries(this.dFaceBtns)) b.setAttribute('aria-pressed', p && (p.face || 'in') === f ? 'true' : 'false')
    if (fill && p) { this.dTitle.value = p.title || ''; this.dText.value = p.kind === 'note' ? (p.text || '') : '' }
  }
  _skipShown () { const J = SERVICES.journey; if (this.skip) this.skip.hidden = !(J && J.canSkip() && !J.busy) }
  setShown (on) { if (!this.root) return; this.root.classList.toggle('is-on', !!on); if (on) { this.open(); this._later(QUIET_MS) } else this.retract() }

  /** Paint the receiver: edge colour, light shape, pulse, the words, the Connect button, the badge. */
  _tooth (d) {
    const head = d.head || { state: 'far' }, look = lookOf(head.state), r = this.root; if (!r) return
    r.style.setProperty('--tooth', look.color); r.style.setProperty('--beat', (look.pulse || 1) + 's')
    r.classList.toggle('is-beating', look.pulse > 0); r.dataset.tooth = head.state
    this.light.textContent = GLYPH[look.shape] || GLYPH.dot
    this.sigWord.textContent = head.state === 'far' ? look.word : look.word + ': ' + head.label
    const can = head.state === 'green' || head.state === 'amber'
    this.connect.dataset.can = can ? '1' : '0'; this.connect.hidden = !can || this.tab !== 'go'; if (can) this.connect.textContent = 'Connect: ' + head.label
    const lv = d.level || 0, R = SERVICES.reception, nm = R && lv >= 1 ? R.get().name : ''
    this.badgeLine.textContent = 'Badge: ' + ['none', 'Guest', 'Member'][lv] + (nm ? ' \u00B7 ' + nm : '')
    const lit = (t) => (t === 'identity' && lv >= 1) || (lv >= 2 && (t === 'space' || t === 'information'))
    for (const t of TYPES) { this.faceEls[t].classList.toggle('is-lit', lit(t)); this.cubeFaces[t].classList.toggle('is-lit', lit(t)) }
    this.ringBtn.hidden = lv >= 2
    this.idNote.textContent = lv === 0 ? 'No badge yet. The receptionist gives a Guest badge: tap Talk.' : lv === 1 ? 'Guest badge: the gates open. A Member badge (with an account, later) opens the elevators.' : 'Member badge: the elevators to Omnimus open.'
  }

  /** Paint the feed tab: the list (the whole list, the wall's cards marked), the selected card in full, and the remove buttons for your own. */
  _feed (g) {
    if (!this.root || !g.list) return
    const d = this.doc, mk = (tag, cls, text) => { const n = d.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n }
    for (const [id, b] of Object.entries(this.feedChanBtns)) b.setAttribute('aria-pressed', id === g.channel ? 'true' : 'false')
    this.feedList.replaceChildren(); const here = g.list.filter(c => (c.channel || 'guide') === g.channel), ch = FD_CHANNELS.find(c => c.id === g.channel)
    this.feedWhere.textContent = (ch ? ch.title : '') + ': card ' + Math.min(here.length, g.start + 1) + ' of ' + here.length
    for (const c of here.slice(g.start, g.start + 5)) {   // the board's cards from where the wall is; Up and Down move it
      const look = KIND_LOOK[c.kind] || KIND_LOOK.tip, row = mk('div', 'pad-item' + (c.id === g.selected ? ' is-picked' : '')), b = mk('button', '', ''); b.type = 'button'; b.dataset.card = c.id; b.style.flex = '1'
      const k = mk('span', 'pad-kind', look.label); k.style.color = look.color; k.style.flex = 'none'; b.append(k, d.createTextNode(c.title)); b.addEventListener('click', () => { const F = SERVICES.feed; if (F) F.select(c.id) }); row.appendChild(b)
      if (c.kind === 'mine') { const x = mk('button', '', 'Del'); x.type = 'button'; x.dataset.cardDel = c.id; x.setAttribute('aria-label', 'Remove your card ' + c.title); x.addEventListener('click', () => { const F = SERVICES.feed; if (F) F.remove(c.id) }); row.appendChild(x) }
      this.feedList.appendChild(row)
    }
    const sel = g.list.find(c => c.id === g.selected)
    this.feedRead.textContent = sel ? sel.title + ' - ' + (sel.body || '(no text)') : 'Tap a card to read it.'; this.feedPin.hidden = !sel
  }

  /** Paint the notebook: notes, the log (newest first) and the contacts. */
  _book (g) {
    if (!this.root) return
    const d = this.doc, mk = (tag, cls, text) => { const n = d.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n }
    this.noteList.replaceChildren(); this.logList.replaceChildren(); this.peopleList.replaceChildren()
    for (const n of (g.notes || []).slice().reverse()) {
      const row = mk('div', 'pad-item'), x = mk('button', '', 'Del'); x.type = 'button'; x.setAttribute('aria-label', 'Delete this note'); x.dataset.note = String(n.id)
      x.addEventListener('click', () => { const N = SERVICES.notebook; if (N) N.removeNote(n.id) }); row.append(mk('span', '', n.text), x); this.noteList.appendChild(row)
    }
    for (const l of (g.log || []).slice(-8).reverse()) { const li = mk('li'); const t = mk('time', '', stamp(l.at)); li.append(t, d.createTextNode(l.text)); this.logList.appendChild(li) }
    if (!(g.log || []).length) this.logList.appendChild(mk('li', '', 'Nothing yet.'))
    for (const c of (g.contacts || [])) {
      const row = mk('div', 'pad-item'), call = mk('button', '', 'Call'); call.type = 'button'; call.dataset.call = c.id; call.setAttribute('aria-label', 'Call ' + c.name)
      call.addEventListener('click', () => { const N = SERVICES.notebook; if (!N) return; const r = N.call(c.id); this.callStatus.textContent = r.ok ? r.say : r.error; if (r.ok && c.id === 'receptionist') this.showTab('talk') })
      row.append(mk('span', '', c.name + ' (' + c.kind + ')'), call)
      if (!c.fixed) { const x = mk('button', '', 'Del'); x.type = 'button'; x.setAttribute('aria-label', 'Remove ' + c.name); x.dataset.remove = c.id; x.addEventListener('click', () => { const N = SERVICES.notebook; if (N) N.removeContact(c.id) }); row.appendChild(x) }
      this.peopleList.appendChild(row)
    }
  }

  /** Show the receptionist's current line. A closed view clears the choices. */
  _talk (view) {
    if (!this.root) return
    const open = !!(view && !view.closed && view.say)
    this.choices.replaceChildren(); this.nameBox.hidden = true
    if (!open) { this.say.textContent = this._here() === 'ceo' ? 'Walk up to the CEO, or press the button below.' : this._here() === 'workstation' ? 'Glide to the floor manager, or press the button below.' : 'Walk up to the receptionist, or press the button below.'; this.talkStart.hidden = false; return }
    this.talkStart.hidden = true; this.say.textContent = view.say
    if (view.askName) { this.nameBox.hidden = false; this.nameBox.value = '' }
    view.choices.forEach((label, i) => {
      const b = this.doc.createElement('button'); b.type = 'button'; b.textContent = label; b.dataset.choice = String(i)
      b.addEventListener('click', () => { const S = view.speaker === 'ceo' ? SERVICES.ceo : view.speaker === 'manager' ? SERVICES.manager : view.speaker === 'attendant' ? SERVICES.attendant : SERVICES.reception; if (S) S.choose(i, this.nameBox.value) })
      this.choices.appendChild(b)
    })
    this.showTab('talk'); this.open()
  }

  _export () {
    const R = SERVICES.reception; if (!R) return
    try {
      const blob = new this.win.Blob([R.exportText()], { type: 'application/json' }), url = this.win.URL.createObjectURL(blob)
      const a = this.doc.createElement('a'); a.href = url; a.download = 'omni-profile.omni.json'; this.doc.body.appendChild(a); a.click(); a.remove()
      setTimeout(() => this.win.URL.revokeObjectURL(url), 2000); this.idStatus.textContent = 'Exported omni-profile.omni.json'
    } catch (_) { this.idStatus.textContent = 'Could not make the file here' }
  }
  _import () {
    const R = SERVICES.reception, f = this.file.files && this.file.files[0]; if (!R || !f) return
    if (f.size > 4000) { this.idStatus.textContent = 'That file is too big to be a profile'; this.file.value = ''; return }
    const fr = new this.win.FileReader()
    fr.onload = () => { const r = R.importText(String(fr.result || '')); this.idStatus.textContent = r.ok ? 'Imported: badge level ' + r.level : r.error; this.file.value = '' }
    fr.onerror = () => { this.idStatus.textContent = 'Could not read that file' }
    fr.readAsText(f)
  }

  destroy () {
    clearTimeout(this._timer)
    for (const [n, f] of this._h) this.win.removeEventListener(n, f)
    this._h = []; if (this.root) this.root.remove(); if (this.style) this.style.remove(); this.root = null
  }
}
