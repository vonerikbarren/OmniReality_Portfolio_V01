/**
 * utils/OmniQuickModel.js (V345) - rules for the three new tools on the floating quick menu, pure:
 * show/hide the four corner Hands, drop a sticky note in front of you, and Retire (save, then go back to your desk in the work office).
 */
export const HANDS_KEY = 'omni:hands-hidden-v1'
export const RETIRE_SCENE = 'lastSession'
/** Was the saved value "hidden"? Anything odd means shown. */
export const handsHiddenFrom = (raw) => raw === '1' || raw === 1 || raw === true
export const handsToSave = (hidden) => (hidden ? '1' : '0')
/** A spot in front of the camera for a loose sticky note. cam [x,y,z], dir unit [x,y,z]. Bad input gives a spot in front of the origin. */
export function stickySpot (cam, dir, dist = 6) {
  const ok = (v) => Array.isArray(v) && v.length === 3 && v.every(Number.isFinite)
  const d = Math.max(2, Math.min(30, Number.isFinite(dist) ? dist : 6))
  if (!ok(cam) || !ok(dir)) return [0, 2, -d]
  const l = Math.hypot(...dir) || 1
  return [cam[0] + dir[0] / l * d, cam[1] + dir[1] / l * d, cam[2] + dir[2] / l * d]
}
/** Why Retire cannot take you to the work office, or null. level: badge 0-3. */
export function retireRefusal (level, atDesk) {
  if (atDesk) return 'You are already at your desk in the work office'
  if ((level || 0) < 2) return 'The work office is on the floors above the lobby, and needs a Member badge: upgrade at Reception or on the ID tab'
  return null
}
