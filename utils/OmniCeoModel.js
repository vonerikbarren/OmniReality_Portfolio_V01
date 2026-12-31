/**
 * utils/OmniCeoModel.js (V332) - the CEO's scripted conversation in his office, pure. Same shape as the receptionist's (utils/OmniDialogueModel.js):
 * start(ctx) picks the first node; step(state, choice) returns { state, view, actions }. ctx is { name, met } (the visitor's badge name and
 * whether they have already been here). Actions: 'walk:omnimus' (walk to the door), 'walk:back' (back to the workstation floor), 'mark' (the
 * visitor has met the CEO). The words are a draft for the owner to edit: they are all in NODES.
 */
import { sanitizeName } from './OmniProfileModel.js'

const MORE = ['Take me into Omnimus', 'end', 'walk:omnimus']
export const NODES = Object.freeze({
  hello: { say: "Welcome up{name}. I'm Von'Erik Barren-Tucker, the founder and CEO of OmniStar Industries. This floor is where your own systems will live, and this is where I tell you what you are about to walk into.", choices: [['What is OmniStar?', 'what', 'mark'], ['What is Omnimus?', 'omnimus', 'mark'], MORE, ['Back to my workstation', 'end', 'walk:back']] },
  again: { say: 'Welcome back{name}. Same offer as before: ask me anything, or the door to Omnimus is on my right.', choices: [['What is OmniStar?', 'what'], ['What is Omnimus?', 'omnimus'], MORE, ['Back to my workstation', 'end', 'walk:back']] },
  what: { say: 'OmniStar builds OmniRealities: digital spaces of logic that people can walk through, the way you just walked from the lobby to your desk. The idea is simple. Systems do the work, you watch over them, and you get your hours back.', choices: [['What is Omnimus?', 'omnimus'], MORE, ['Thanks', 'bye']] },
  omnimus: { say: 'Omnimus is the lab, the place where you have the most control. It is a workspace of nodes you can build, connect and watch. It is large, so take your time. Press Escape or touch the screen to stop moving at any point.', choices: [MORE, ['What is OmniStar?', 'what'], ['Not yet', 'bye']] },
  labs: { say: 'On our way to OmniLabs{name}. It is far on purpose: you should feel that you are going somewhere. Ask me anything on the way.', choices: [['What will I learn there?', 'labswhat'], ['Why so far?', 'labsfar'], ["I'll enjoy the ride", 'end']] },
  labswhat: { say: 'Each lab teaches one skill you will need in Omnimus, higher than the OmniHand level. They are still being built, so for now you will see numbered doors.', choices: [['Why so far?', 'labsfar'], ['Thanks', 'end']] },
  labsfar: { say: 'The tower is for working with people and the labs are for learning. I want a clear break between the two, and a long ride does that nicely.', choices: [['What will I learn there?', 'labswhat'], ['Thanks', 'end']] },
  labsback: { say: 'Back to the tower{name}. Come to the labs any time you like.', choices: [['Thanks', 'end']] },
  bye: { say: 'Any time. The door to Omnimus is on my right when you are ready.', choices: [MORE, ['Back to my workstation', 'end', 'walk:back']] }
})
export const NODE_IDS = Object.freeze(Object.keys(NODES))
export const ACTIONS = Object.freeze(['walk:omnimus', 'walk:back', 'mark'])
const fill = (text, name) => text.replace('{name}', name ? ', ' + name : '')

export function start (ctx) { const name = sanitizeName(ctx && ctx.name); const node = ctx && ctx.node && NODES[ctx.node] ? ctx.node : (ctx && ctx.met ? 'again' : 'hello'); return { node, name } }
export function view (state) {
  const n = NODES[state && state.node]
  if (!n) return { id: 'end', say: '', choices: [], askName: false, closed: true, speaker: 'ceo' }
  return { id: state.node, say: fill(n.say, state.name), choices: n.choices.map(c => c[0]), askName: false, closed: false, speaker: 'ceo' }
}
export function step (state, i) {
  const n = NODES[state && state.node]
  if (!n || !Number.isInteger(i) || i < 0 || i >= n.choices.length) return { state, view: view(state), actions: [] }
  const [, next, action] = n.choices[i], actions = action ? [action] : []
  if (next === 'end') return { state: { node: 'end', name: state.name }, view: { id: 'end', say: '', choices: [], askName: false, closed: true, speaker: 'ceo' }, actions }
  const st = { node: next, name: state.name }; return { state: st, view: view(st), actions }
}
export function checkTree () {
  const bad = []
  for (const [id, n] of Object.entries(NODES)) {
    if (!n.say || n.say.length > 420) bad.push(id + ': say')
    if (!n.choices.length || n.choices.length > 4) bad.push(id + ': choices')
    for (const [label, next, action] of n.choices) {
      if (!label || label.length > 40) bad.push(id + ': label')
      if (next !== 'end' && !NODES[next]) bad.push(id + ': next ' + next)
      if (action && !ACTIONS.includes(action)) bad.push(id + ': action ' + action)
    }
  }
  return bad
}
