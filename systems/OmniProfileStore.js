/**
 * systems/OmniProfileStore.js (V328) - where the profile is kept. One small interface, two ways to keep it:
 *   load() -> raw object or null     save(profile)     clear()
 * localStore() uses the browser's local storage (key 'omni:profile-v1'); memoryStore() keeps it in the page only (tests, blocked storage).
 * A server-backed store (January) is a third implementation of the same three methods. Nothing here decides what a profile means: that is
 * utils/OmniProfileModel.js.
 */
export const KEY = 'omni:profile-v1'
export const JOURNEY_KEY = 'omni:journey-v1'   // V332: which steps of the way up you have done
export const DOME_KEY = 'omni:dome-v1'   // V334: your OmniDome layout (kept on this device for now)
export const MUSIC_KEY = 'omni:bgmusic-v1'   // V343: background music volume, mute, on/off
export const SCENES_KEY = 'omni:scenes-v1'   // V343: your saved workstation scenes
export const LABS_KEY = 'omni:labaccess-v1'   // V336: your LabAccess steps
export const FEED_KEY = 'omni:feed-v1'   // V331: your own feed cards
export const NOTEBOOK_KEY = 'omni:notebook-v1'   // V330: the Bomber's Notebook is kept beside the profile, under its own key

export function memoryStore (initial = null) {
  let v = initial
  return { kind: 'memory', load: () => v, save: (p) => { v = JSON.parse(JSON.stringify(p)); return true }, clear: () => { v = null } }
}

export function localStore (storage, key = KEY) {
  let s = storage; try { if (!s && typeof localStorage !== 'undefined') s = localStorage } catch (_) { s = null }
  if (!s) return memoryStore()
  const limit = key === KEY ? 4000 : key === SCENES_KEY ? 120000 : 30000   // (the notebook and the feed are bigger than a profile)
  const fall = memoryStore()   // when the browser refuses (private mode, full), the page still works for this visit
  return {
    kind: 'local',
    load () { try { const t = s.getItem(key); if (!t || t.length > limit) return fall.load(); return JSON.parse(t) } catch (_) { return fall.load() } },
    save (p) { fall.save(p); try { s.setItem(key, JSON.stringify(p)); return true } catch (_) { return false } },
    clear () { fall.clear(); try { s.removeItem(key) } catch (_) { /* nothing to remove */ } }
  }
}
