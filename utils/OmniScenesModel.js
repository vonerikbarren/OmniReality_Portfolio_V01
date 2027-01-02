/**
 * utils/OmniScenesModel.js (V343) - the workstation's scenes, pure.
 *
 * The workstation is a scene manager. A scene is a named, saved context of your Omnimus: which place it is in (the context id), your OmniDome
 * (every panel and what it shows) and, if you saved one, where the camera was. The first scene is `omniDesktop`: the default Omnimus scene, the
 * drop from the ceiling with your four default panels. It is always there. You can save over it, and "reset" puts the original back, but it
 * cannot be removed. Names are not case sensitive ("omniDesktop" and "OMNIDESKTOP" are one scene); the title keeps how you wrote it.
 * Nothing here touches the page or the camera: the system (systems/OmniScenes.js) reads and applies. Saved on this device for now.
 */
import { defaultDome, normalize as normalizeDome } from './OmniDomeModel.js'

export const LIMITS = Object.freeze({ scenes: 12, name: 24, far: 100000 })
export const DEFAULT_ID = 'omnidesktop'
export const DEFAULT_TITLE = 'omniDesktop'

/** A name as an id: lower case letters, digits, _ and -, 1 to 24 long. Anything else gives null. */
export function idOf (name) { const t = String(name ?? '').trim().toLowerCase(); return /^[a-z0-9][a-z0-9_-]{0,23}$/.test(t) ? t : null }
const titleOf = (name) => String(name ?? '').trim().slice(0, LIMITS.name)
const triple = (a) => Array.isArray(a) && a.length === 3 && a.every(n => Number.isFinite(n) && Math.abs(n) <= LIMITS.far) ? a.map(Number) : null
/** A camera pose { pos: [x,y,z], target: [x,y,z] } or null. */
export function cleanPose (p) { const pos = triple(p && p.pos), target = triple(p && p.target); return pos && target ? { pos, target } : null }

/** The built-in scene. */
export function defaultScene () { return { id: DEFAULT_ID, title: DEFAULT_TITLE, context: 'omnimus', dome: defaultDome(), pose: null, builtin: true } }

/** An empty set of scenes: just omniDesktop, and it is the current one. */
export const emptyState = () => ({ v: 1, current: DEFAULT_ID, scenes: { [DEFAULT_ID]: defaultScene() } })

/** Make anything (a saved file, junk) into a valid set of scenes. omniDesktop is always there. */
export function normalize (x) {
  const out = emptyState(); if (!x || x.v !== 1 || typeof x.scenes !== 'object' || !x.scenes) return out
  let n = 0
  for (const [k, s] of Object.entries(x.scenes)) {
    const id = idOf(k); if (!id || !s || typeof s !== 'object') continue
    if (id !== DEFAULT_ID && n >= LIMITS.scenes) continue
    const context = idOf(s.context) || 'omnimus', title = id === DEFAULT_ID ? DEFAULT_TITLE : (titleOf(s.title) || id)
    out.scenes[id] = { id, title, context, dome: normalizeDome(s.dome), pose: cleanPose(s.pose), builtin: id === DEFAULT_ID }
    if (id !== DEFAULT_ID) n++
  }
  out.current = out.scenes[idOf(x.current)] ? idOf(x.current) : DEFAULT_ID
  return out
}
const bad = (error) => ({ ok: false, error }), copy = (o) => JSON.parse(JSON.stringify(o))

/** Save the scene you are in under a name: { context, dome, pose }. A new name makes a new scene; an old one is saved over. */
export function save (state, name, { context, dome, pose } = {}) {
  const id = idOf(name); if (!id) return bad('a scene name is 1 to ' + LIMITS.name + ' letters, digits, _ or -, starting with a letter or digit')
  const ctx = idOf(context); if (!ctx) return bad('I do not know which place you are in')
  const s = normalize(state), isNew = !s.scenes[id]
  if (isNew && Object.keys(s.scenes).length - 1 >= LIMITS.scenes) return bad('you have ' + LIMITS.scenes + ' scenes; remove one first')
  const n = copy(s); n.scenes[id] = { id, title: id === DEFAULT_ID ? DEFAULT_TITLE : (titleOf(name) || id), context: ctx, dome: normalizeDome(dome), pose: cleanPose(pose), builtin: id === DEFAULT_ID }
  n.current = id; return { ok: true, state: n, scene: n.scenes[id], isNew }
}
/** Take a scene out. omniDesktop stays (use reset to get the original back). */
export function remove (state, name) {
  const id = idOf(name), s = normalize(state); if (!id || !s.scenes[id]) return bad('there is no scene called ' + String(name ?? ''))
  if (id === DEFAULT_ID) return bad('omniDesktop is the default scene and stays (use reset to put the original back)')
  const n = copy(s); delete n.scenes[id]; if (n.current === id) n.current = DEFAULT_ID; return { ok: true, state: n }
}
/** Put the original omniDesktop back. */
export function resetDefault (state) { const n = copy(normalize(state)); n.scenes[DEFAULT_ID] = defaultScene(); n.current = DEFAULT_ID; return { ok: true, state: n } }
/** Make a scene the current one. */
export function choose (state, name) { const id = idOf(name), s = normalize(state); if (!id || !s.scenes[id]) return bad('there is no scene called ' + String(name ?? '')); const n = copy(s); n.current = id; return { ok: true, state: n, scene: n.scenes[id] } }
/** The scenes in order: omniDesktop first, then the rest A to Z. */
export const listOf = (state) => { const s = normalize(state); return Object.values(s.scenes).sort((a, b) => (a.builtin ? -1 : b.builtin ? 1 : a.id.localeCompare(b.id))) }
/** One line about a scene, for the pad: "omniDesktop: omnimus, 4 panels, camera saved". */
export const describe = (s) => s.title + ': ' + s.context + ', ' + Object.keys(s.dome.panels).length + ' panel' + (Object.keys(s.dome.panels).length === 1 ? '' : 's') + (s.pose ? ', camera saved' : '')
