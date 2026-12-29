/**
 * utils/OmniDialogueModel.js (V328) - the receptionist's scripted conversation, pure.
 *
 * A fixed tree in code (no live AI model: cost and safety, and it works offline). start(profile) picks the first node; step(state, choice, input)
 * returns { state, view, actions }. view is what the pad shows: { id, say, choices:[labels], askName, closed }. actions are things the
 * system should DO: 'issue' (give a Guest badge, with input.name), 'forget' (drop the badge), 'walk:gates', 'walk:elevators', 'ring' (open the key ring).
 * Text may use {name}; it is filled from the profile or the typed name, always through sanitizeName.
 */
import { sanitizeName, levelOf, nameOf } from './OmniProfileModel.js'

export const NODES = Object.freeze({
  hello: { say: "Welcome to OmniStar Corp. I'm the receptionist. To use the gates you need a badge, and I can give you a Guest badge now.", choices: [['Get a Guest badge', 'terms'], ['What is this place?', 'about'], ['Not now', 'bye']] },
  again: { say: "Welcome back. You don't have a badge yet. Shall we get you one?", choices: [['Get a Guest badge', 'terms'], ['What is this place?', 'about'], ['Not now', 'bye']] },
  about: { say: 'This is the lobby of OmniStar Corp, the first company in OmniCity. The gates lead to the elevators, and the elevators lead to Omnimus, the lab where things get built. The feed wall on your right shows what is new.', choices: [['Get a Guest badge', 'terms'], ['Thanks', 'end']] },
  terms: { say: 'A Guest badge is kept on this device only. This is a showcase, so please do not use a real password anywhere here. Would you like a name on the badge? You can leave it blank.', askName: true, choices: [['Take the badge', 'issued', 'issue'], ['Never mind', 'bye']] },
  issued: { say: 'Here is your Guest badge{name}. Its Identity face is lit, and the gates are open to you now.', choices: [['Take me to the gates', 'end', 'walk:gates'], ['What about Member badges?', 'member']] },
  member: { say: 'A Member badge opens the elevators to Omnimus, the lab. Members use the key ring: a glyph, a string and digits. This is a showcase, so any complete entry works and nothing real is checked.', choices: [['Open the key ring', 'end', 'ring'], ['Take me to the gates', 'end', 'walk:gates'], ['Thanks', 'end']] },
  upgraded: { say: 'Welcome, Member{name}. The elevators to Omnimus are open to you.', choices: [['Take me to the elevators', 'end', 'walk:elevators'], ['Thanks', 'end']] },
  backMember: { say: 'Welcome back{name}. Your Member badge is on file: the gates and the elevators are open.', choices: [['Take me to the elevators', 'end', 'walk:elevators'], ['Replace my badge', 'terms', 'forget'], ['Thanks', 'end']] },
  back: { say: 'Welcome back{name}. Your Guest badge is on file and the gates are open.', choices: [['Take me to the gates', 'end', 'walk:gates'], ['Upgrade to Member', 'member'], ['Replace my badge', 'terms', 'forget'], ['Thanks', 'end']] },
  bye: { say: 'Come back any time. Without a badge the gates stay closed.', choices: [['Goodbye', 'end']] }
})
export const NODE_IDS = Object.freeze(Object.keys(NODES))

const fill = (text, name) => text.replace('{name}', name ? ', ' + name : '')

/** Which node opens the conversation. */
export function start (profile) {
  const lv = levelOf(profile)
  if (lv >= 2) return { node: 'backMember', name: nameOf(profile) }
  if (lv >= 1) return { node: 'back', name: nameOf(profile) }
  return { node: profile && profile.visits > 1 ? 'again' : 'hello', name: '' }
}

export function view (state) {
  const n = NODES[state && state.node]
  if (!n) return { id: 'end', say: '', choices: [], askName: false, closed: true }
  return { id: state.node, say: fill(n.say, state.name), choices: n.choices.map(c => c[0]), askName: !!n.askName, closed: false }
}

/** Take choice number `i` (0-based). Out-of-range or garbage choices change nothing. */
export function step (state, i, input = {}) {
  const n = NODES[state && state.node]
  if (!n || !Number.isInteger(i) || i < 0 || i >= n.choices.length) return { state, view: view(state), actions: [] }
  const [, next, action] = n.choices[i]
  const actions = action ? [action] : []
  let name = state.name || ''
  if (action === 'issue') name = sanitizeName(input && input.name)
  if (action === 'forget') name = ''
  if (next === 'end') return { state: { node: 'end', name }, view: { id: 'end', say: '', choices: [], askName: false, closed: true }, actions }
  const st = { node: next, name }
  return { state: st, view: view(st), actions }
}

/** Every node must lead somewhere real, and every path must be able to end. */
export function checkTree () {
  const bad = []
  for (const [id, n] of Object.entries(NODES)) {
    if (!n.say || n.say.length > 400) bad.push(id + ': say')
    if (!n.choices.length || n.choices.length > 4) bad.push(id + ': choices')
    for (const [label, next, action] of n.choices) {
      if (!label || label.length > 40) bad.push(id + ': label')
      if (next !== 'end' && !NODES[next]) bad.push(id + ': next ' + next)
      if (action && !['issue', 'forget', 'walk:gates', 'walk:elevators', 'ring'].includes(action)) bad.push(id + ': action ' + action)
    }
  }
  return bad
}
