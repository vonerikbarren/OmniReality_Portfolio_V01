/**
 * utils/OmniLabAccessModel.js (V336) - the credential for OmniLabs, pure.
 *
 * LabAccess (Guest) is earned by finishing the OmniDome tutorial: four things done once. The state is { v, steps } and the access is derived from it
 * (all four steps = 'guest'). Higher access levels will come with the back end. The saved copy is kept on this device for now.
 */
export const STEPS = Object.freeze(['sit', 'spin', 'row', 'carry'])
export const TEXT = Object.freeze({ sit: 'Sit at your desk', spin: 'Spin the dome', row: 'Build a row', carry: 'Turn Carry on' })
export const empty = () => ({ v: 1, steps: [] })
export function normalize (x) { if (!x || x.v !== 1 || !Array.isArray(x.steps)) return empty(); return { v: 1, steps: STEPS.filter(s => x.steps.includes(s)) } }
export function mark (state, step) { if (!STEPS.includes(step) || state.steps.includes(step)) return state; return { v: 1, steps: STEPS.filter(s => s === step || state.steps.includes(s)) } }
export const access = (state) => (STEPS.every(s => state.steps.includes(s)) ? 'guest' : 'none')
export const has = (state) => access(state) !== 'none'
/** Which step a dome change completes, given the dome before and after (either may be null): 'spin', 'row', 'carry' or null. */
export function stepOfChange (before, after) {
  if (!after) return null
  if (after.carry && !(before && before.carry)) return 'carry'
  if (before && after.yaw !== before.yaw && after.cols === before.cols) return 'spin'
  if (Object.keys(after.rows).length > (before ? Object.keys(before.rows).length : 1)) return 'row'
  return null
}
