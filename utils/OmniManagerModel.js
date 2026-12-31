/**
 * utils/OmniManagerModel.js (V334) - the floor manager's scripted conversation, pure. Same shape as OmniCeoModel: start(ctx) / view(state) /
 * step(state, i) -> { state, view, actions }. The manager helps you set up your desk. Actions: 'walk:desk' (go to your desk), 'carry:on', 'carry:off'.
 * The words are a draft for the owner to edit: they are all in NODES.
 */
import { sanitizeName } from './OmniProfileModel.js'

const BACK = ['Something else', 'hello']
export const NODES = Object.freeze({
  hello: { say: "Hi{name}, I'm the floor manager here. Your desk is the gold-ringed one on this floor. Walk up to it and sit, and your monitors wrap round you. How can I help?", choices: [['Take me to my desk', 'end', 'walk:desk'], ['How do my monitors work?', 'monitors'], ['How do I get into OmniLabs?', 'labs'], ['Nothing, thanks', 'end']] },
  monitors: { say: 'Four curved monitors sit round your seat. Each one is a space with smaller things inside it. You can spin them left and right, build rows above and below, and put panes behind the front one. Only the one in front of you is live; the rest wait.', choices: [['Take me to my desk', 'end', 'walk:desk'], ['Can I take my office with me?', 'carry'], BACK] },
  carry: { say: 'Yes. Turn on Carry and the monitors stay with you wherever you fly in the tower. Turn it off and they wait at your desk.', choices: [['Carry my monitors', 'end', 'carry:on'], ['Leave them at my desk', 'end', 'carry:off'], BACK] },
  labs: { say: 'OmniLabs is a long corridor of labs, a long way from here. You get LabAccess (Guest) by doing four things once: sit at your desk, spin the dome, build a row, and turn Carry on. The Dome tab on your pad keeps score. After that, the OmniLabs door on this floor is yours: pick it on the pad and a sphere takes you there.', choices: [['Take me to my desk', 'end', 'walk:desk'], BACK] }
})
export const ACTIONS = Object.freeze(['walk:desk', 'carry:on', 'carry:off'])
const fill = (t, name) => t.replace('{name}', name ? ', ' + name : '')
const end = (name) => ({ id: 'end', say: '', choices: [], askName: false, closed: true, speaker: 'manager', name })
export function start (ctx) { return { node: 'hello', name: sanitizeName(ctx && ctx.name) } }
export function view (state) {
  const n = NODES[state && state.node]; if (!n) return end('')
  return { id: state.node, say: fill(n.say, state.name), choices: n.choices.map(c => c[0]), askName: false, closed: false, speaker: 'manager' }
}
export function step (state, i) {
  const n = NODES[state && state.node]
  if (!n || !Number.isInteger(i) || i < 0 || i >= n.choices.length) return { state, view: view(state), actions: [] }
  const [, next, action] = n.choices[i], actions = action ? [action] : []
  if (next === 'end') return { state: { node: 'end', name: state.name }, view: end(state.name), actions }
  const st = { node: next, name: state.name }; return { state: st, view: view(st), actions }
}
export function checkTree () {
  const bad = []
  for (const [id, n] of Object.entries(NODES)) {
    if (!n.say || n.say.length > 420) bad.push(id + ': say'); if (!n.choices.length || n.choices.length > 4) bad.push(id + ': choices')
    for (const [label, next, action] of n.choices) { if (!label || label.length > 40) bad.push(id + ': label'); if (next !== 'end' && !NODES[next]) bad.push(id + ': next ' + next); if (action && !ACTIONS.includes(action)) bad.push(id + ': action') }
  }
  return bad
}
