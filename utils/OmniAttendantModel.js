/**
 * utils/OmniAttendantModel.js (V337) - the Labs sphere attendant's scripted talk during the flight to OmniLabs and back, pure. Same shape as the
 * CEO's and the manager's: start(ctx) / view(state) / step(state, i) -> { state, view, actions }. ctx: { name, node } where node is 'out' or 'back'.
 * The words are a draft for the owner to edit: they are all in NODES.
 */
import { sanitizeName } from './OmniProfileModel.js'

const SPEAKER = 'attendant'
export const NODES = Object.freeze({
  out: { say: "Welcome aboard the Labs sphere{name}. OmniLabs is a long way out, so this takes a little while. Ask me anything on the way, or just watch the view.", choices: [['What are the labs?', 'what'], ['Why so far away?', 'far'], ["I'll watch the view", 'end']] },
  back: { say: "Heading back to the tower{name}. Your desk is just where you left it, and the labs will keep.", choices: [['What are the labs for?', 'what'], ['Thanks', 'end']] },
  what: { say: 'Each lab is a room that teaches one skill you will need in Omnimus, a step above the OmniHand level. They are numbered, and their doors open as they are built.', choices: [['Why so far away?', 'far'], ['Thanks', 'end']] },
  far: { say: 'Learning needs room. The distance keeps the labs from crowding the office, and the trip gives you time to change gears from desk work to lab work.', choices: [['What are the labs?', 'what'], ['Thanks', 'end']] }
})
const fill = (t, name) => t.replace('{name}', name ? ', ' + name : '')
const end = (name) => ({ id: 'end', say: '', choices: [], askName: false, closed: true, speaker: SPEAKER, name })
export function start (ctx) { return { node: ctx && ctx.node === 'back' ? 'back' : 'out', name: sanitizeName(ctx && ctx.name) } }
export function view (state) {
  const n = NODES[state && state.node]; if (!n) return end('')
  return { id: state.node, say: fill(n.say, state.name), choices: n.choices.map(c => c[0]), askName: false, closed: false, speaker: SPEAKER }
}
export function step (state, i) {
  const n = NODES[state && state.node]
  if (!n || !Number.isInteger(i) || i < 0 || i >= n.choices.length) return { state, view: view(state), actions: [] }
  const next = n.choices[i][1]
  if (next === 'end') return { state: { node: 'end', name: state.name }, view: end(state.name), actions: [] }
  const st = { node: next, name: state.name }; return { state: st, view: view(st), actions: [] }
}
export function checkTree () {
  const bad = []
  for (const [id, n] of Object.entries(NODES)) {
    if (!n.say || n.say.length > 420) bad.push(id + ': say'); if (!n.choices.length || n.choices.length > 4) bad.push(id + ': choices')
    for (const [label, next] of n.choices) { if (!label || label.length > 40) bad.push(id + ': label'); if (next !== 'end' && !NODES[next]) bad.push(id + ': next ' + next) }
  }
  return bad
}
