/**
 * utils/OmniAccessModel.js (V346) - the badges of access shown on every Hand's Access tab, pure.
 * A badge is something you hold (or not) that opens doors: the entry badge (Guest, Member), and the credentials earned by doing things (LabAccess).
 * The rules are the same ones the doors use: OmniCity needs Guest, the floors above need Member, OmniLabs and the lab tunnel need Member and LabAccess.
 * This only reads; it never grants anything. Given { level (0 none, 1 guest, 2 member), lab (LabAccess held), workspace (name or null), primary (bool) }.
 */
export const LEVELS = Object.freeze(['No badge', 'Guest', 'Member'])
/** [{ id, label, held, note }] in a fixed order. */
export function badges (x = {}) {
  const level = Number.isFinite(x.level) ? Math.max(0, Math.min(2, Math.floor(x.level))) : 0, lab = !!x.lab
  return [
    { id: 'entry', label: 'Entry badge: ' + LEVELS[level], held: level >= 1, note: level >= 2 ? 'Member: the floors above the lobby are open' : level === 1 ? 'Guest: the lobby and the street. Upgrade at Reception or on the ID tab' : 'Get a Guest badge from the receptionist' },
    { id: 'city', label: 'OmniCity', held: level >= 1, note: level >= 1 ? 'The street is open' : 'Needs a Guest badge' },
    { id: 'floors', label: 'Tower floors', held: level >= 2, note: level >= 2 ? 'Your desk, the floors and the meeting spheres are open' : 'Needs a Member badge' },
    { id: 'lab', label: 'LabAccess (Guest)', held: lab, note: lab ? 'OmniLabs is open to you' : 'Sit at your desk, spin the dome, build a row and turn Carry on' },
    { id: 'labs', label: 'OmniLabs and the lab tunnel', held: level >= 2 && lab, note: level >= 2 && lab ? 'Open' : 'Needs a Member badge and LabAccess' },
    { id: 'space', label: x.workspace ? 'Workspace: ' + x.workspace + (x.primary ? ' (primary)' : '') : 'Workspace', held: !!x.workspace, note: x.primary ? 'This is your primary desktop' : 'Not your primary desktop' }
  ]
}
/** "3 of 6 badges" */
export const summary = (list) => list.filter(b => b.held).length + ' of ' + list.length + ' badges'
