/**
 * utils/OmniCollisionSettings.js (V310) - remembers the camera-collision switch and size in this browser ('omni:collision-v1').
 * Every access is wrapped: with no storage (private window, blocked data) or a bad stored value the defaults stay (on, 0.6).
 */
export const STORE_KEY = 'omni:collision-v1'
export const DEFAULTS = { on: true, radius: 0.6 }
/** read the saved choice: { on, radius } - always clean */
export function loadCollision () {
  const out = { ...DEFAULTS }
  try {
    const raw = globalThis.localStorage?.getItem(STORE_KEY); if (!raw) return out
    const o = JSON.parse(raw)
    if (o && typeof o === 'object') { if (typeof o.on === 'boolean') out.on = o.on; const r = Number(o.radius); if (Number.isFinite(r) && r >= 0.1 && r <= 3) out.radius = r }
  } catch (_) { /* no storage or a bad value: keep the defaults */ }
  return out
}
export function saveCollision (state) { try { globalThis.localStorage?.setItem(STORE_KEY, JSON.stringify({ on: state?.on === true, radius: Number(state?.radius) || DEFAULTS.radius })) } catch (_) { /* no storage */ } }
