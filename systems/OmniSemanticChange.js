/**
 * systems/OmniSemanticChange.js (V303) - the runtime of the semantic CHANGE (the verb of OmniSemantics): a node changes on the visual channel of one axiom, always with two cues
 * (utils/OmniSemanticChangeModel.js). It never builds geometry shaders: size, light, colour, spin, a small orbiting marker, distance with a line, detail lines, edge glow, fading, greying,
 * an outline, a halo, wobble and flicker are all ordinary scene parts that are added for the change and taken away when it ends. Live only: nothing here is saved.
 *   A change arrives, rests, then returns (or holds until cleared). At most 12 nodes change at once. A semantics cube refuses a change on a face that is not defined yet.
 *   SERVICES.semchange: apply(id, change) clear(id) clearAll() active() cues(id) legend() quizStart(opts) quizStop() quizState() quizAnswer(axis, dir) quizResults() openLegend() closeLegend()
 *   Events out: omni:semchange-done {nodeId}
 */
import * as THREE from 'three'
import * as M from '../utils/OmniSemanticChangeModel.js'
import { AXIOM_ORDER } from '../utils/OmniSemanticsSkin.js'
import { AXIOMS } from '../data/OmniAxiomData.js'
import { SERVICES } from '../utils/OmniExtraKinds.js'
import { openLegendPanel, closeLegendPanel, openQuizPanel, closeQuizPanel } from '../ui/OmniSemanticPanels.js'

const MAX_RIGS = 12
const COOL = new THREE.Color('#5aa9ff'), WARM = new THREE.Color('#ff8a3c'), WHITE = new THREE.Color('#ffffff')
const send = (n, d) => { try { window.dispatchEvent(new CustomEvent(n, { detail: d })) } catch (_) { /* no window */ } }
const okId = (v) => typeof v === 'string' && /^[\w-]{1,64}$/.test(v)
const axisColor = (axis) => AXIOMS.find(a => a.id === axis)?.color ?? '#ff9bd0'
const edgeCache = new WeakMap()
const nowMs = () => (typeof performance !== 'undefined' ? performance.now() : Date.now())

export default class OmniSemanticChange {
  constructor (context, omniNode = null) { this.ctx = context; this.omniNode = omniNode ?? context?.omniNode ?? null; this._inited = false; this._bound = []; this._rigs = new Map(); this._quiz = null; this._v = new THREE.Vector3() }
  init () { if (this._inited) return; this._inited = true; SERVICES.semchange = this }
  destroy () { this.clearAll(); this.quizStop(); closeLegendPanel(); if (SERVICES.semchange === this) SERVICES.semchange = null; this._inited = false }
  onResize () {}
  _mesh (id) { return this.omniNode?.getMeshById?.(id) ?? null }
  legend () { return M.legend() }
  active () { return [...this._rigs.keys()] }
  cues (id) { const r = this._rigs.get(id); return r ? { ...r.cues } : null }
  _faceDefined (id, axis) {
    try { const p = SERVICES.poly?.getPoly?.(id); if (!p || !Array.isArray(p.faces)) return true; const i = AXIOM_ORDER.indexOf(axis); const f = p.faces[i]; if (!f || !(f.tags ?? []).includes('semantics')) return true
      const label = String(f.label ?? '').trim(); const txt = String(f.content?.text ?? '').trim(); return !!(label && label !== '(not defined)') || !!txt || f.content?.type === 'image' || f.content?.type === 'video' } catch (_) { return true }
  }

  /** start a change on a node. change: { axis, dir, rate, scale, hold } */
  apply (id, changeRaw) {
    if (!okId(id)) return { ok: false, error: 'Give the node id.' }; const m = this._mesh(id); if (!m) return { ok: false, error: 'There is no node ' + id + '.' }
    const change = M.sanitizeChange(changeRaw); if (!change) return { ok: false, error: 'A change needs axis(' + M.AXES.join('|') + ') and dir(up|down|hold).' }
    if (change.dir !== 0 && !this._faceDefined(id, change.axis)) return { ok: false, error: 'The ' + change.axis + ' face is not defined yet, so a change there would mean nothing. Define it first (Omni Semantics face).' }
    if (this._rigs.has(id)) this.clear(id); if (this._rigs.size >= MAX_RIGS) return { ok: false, error: 'At most ' + MAX_RIGS + ' nodes change at once.' }
    const mat = Array.isArray(m.material) ? null : m.material; const cam = this.ctx?.camera; const anchorW = cam ? cam.getWorldPosition(new THREE.Vector3()) : new THREE.Vector3(0, 0, 0)
    const parent = m.parent; const anchor = parent ? parent.worldToLocal(anchorW.clone()) : anchorW.clone()
    if (!m.geometry.boundingSphere) m.geometry.computeBoundingSphere()
    const base = { scale: m.scale.clone(), pos: m.position.clone(), rotY: m.rotation.y, color: mat?.color ? mat.color.clone() : null, emissive: mat?.emissive ? mat.emissive.clone() : null, emissiveIntensity: mat?.emissiveIntensity ?? 0, opacity: mat?.opacity ?? 1, transparent: mat?.transparent ?? false }
    const rig = { id, change, t: 0, t0: nowMs(), last: nowMs(), base, anchor, parent, kids: {}, spin: 0, ang: 0, cues: { ...M.NEUTRAL }, radius: m.geometry.boundingSphere?.radius ?? 1 }
    if (mat && change.axis === 'information' && change.dir < 0) { mat.transparent = true; mat.needsUpdate = true }
    this._rigs.set(id, rig); return { ok: true, change, seconds: change.hold ? M.durationOf(change) : Math.round((M.durationOf(change) * 1.6 + M.CHANGE_LIMITS.restSeconds) * 100) / 100 }
  }
  clear (id) {
    const rig = this._rigs.get(id); if (!rig) return { ok: false, error: 'No change is running on ' + id + '.' }; const m = this._mesh(id); this._rigs.delete(id)
    if (m) { m.scale.copy(rig.base.scale); m.position.copy(rig.base.pos); m.rotation.y = rig.base.rotY; const mat = Array.isArray(m.material) ? null : m.material
      if (mat) { if (rig.base.color && mat.color) mat.color.copy(rig.base.color); if (rig.base.emissive && mat.emissive) mat.emissive.copy(rig.base.emissive); if ('emissiveIntensity' in mat) mat.emissiveIntensity = rig.base.emissiveIntensity; if (mat.opacity !== rig.base.opacity || mat.transparent !== rig.base.transparent) { mat.opacity = rig.base.opacity; mat.transparent = rig.base.transparent; mat.needsUpdate = true } } }
    for (const k of Object.values(rig.kids)) { k.parent?.remove(k); k.material?.dispose?.(); if (k.userData.ownGeo) k.geometry?.dispose?.() }
    return { ok: true }
  }
  clearAll () { for (const id of [...this._rigs.keys()]) this.clear(id) }
  _kid (rig, name, make) { if (rig.kids[name]) return rig.kids[name]; const m = this._mesh(rig.id); if (!m) return null; const k = make(m); k.raycast = () => {}; k.name = 'OmniSemantic:' + name; (name === 'line' ? (rig.parent ?? m.parent) : m)?.add(k); rig.kids[name] = k; return k }
  _tint (rig, mat, c) {
    if (!mat?.color || !rig.base.color) return; const col = rig.base.color.clone()
    if (c.warm > 0) col.lerp(WARM, c.warm * 0.85); else if (c.warm < 0) col.lerp(COOL, -c.warm * 0.85)
    if (c.grey > 0) { const g = col.r * 0.3 + col.g * 0.59 + col.b * 0.11; col.lerp(new THREE.Color(g, g, g), c.grey) }
    if (c.brightness > 0) { if ('emissive' in mat) { const e = rig.base.emissive && rig.base.emissive.getHex() !== 0 ? rig.base.emissive : rig.base.color; mat.emissive.copy(e); mat.emissiveIntensity = rig.base.emissiveIntensity + c.brightness } else col.lerp(WHITE, Math.min(1, c.brightness * 0.5)) }
    else if (c.brightness < 0) { col.multiplyScalar(Math.max(0.25, 1 + c.brightness * 0.6)); if ('emissiveIntensity' in mat) mat.emissiveIntensity = rig.base.emissiveIntensity }
    mat.color.copy(col)
  }
  _render (rig, c, dt) {
    const m = this._mesh(rig.id); if (!m) return false; const tt = rig.t; const mat = Array.isArray(m.material) ? null : m.material
    const pulse = 1 + c.pulse * Math.sin(tt * Math.PI * 6) + c.wobble * Math.sin(tt * 29); m.scale.copy(rig.base.scale).multiplyScalar(c.size * pulse)
    this._tint(rig, mat, c); if (c.spin !== 0) { rig.spin += c.spin * dt; m.rotation.y = rig.base.rotY + rig.spin } else if (rig.spin !== 0) { m.rotation.y = rig.base.rotY + rig.spin }
    if (mat && c.clarity !== 1) { mat.opacity = rig.base.opacity * c.clarity } else if (mat && rig.change.axis === 'information' && mat.opacity !== rig.base.opacity) mat.opacity = rig.base.opacity
    if (c.distance !== 1 || rig.kids.line) { m.position.set(rig.anchor.x + (rig.base.pos.x - rig.anchor.x) * c.distance, rig.anchor.y + (rig.base.pos.y - rig.anchor.y) * c.distance, rig.anchor.z + (rig.base.pos.z - rig.anchor.z) * c.distance) }
    if (Math.abs(c.marker) > 0.001) { const k = this._kid(rig, 'marker', () => new THREE.Mesh(new THREE.SphereGeometry(Math.max(0.05, rig.radius * 0.14), 10, 8), new THREE.MeshBasicMaterial({ color: axisColor('time'), fog: false }))); k.userData.ownGeo = true; rig.ang += c.marker * dt; const r = rig.radius * 1.5; k.position.set(Math.cos(rig.ang) * r, 0, Math.sin(rig.ang) * r) }
    if (c.line > 0.001) { const k = this._kid(rig, 'line', () => { const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]), new THREE.LineBasicMaterial({ color: axisColor('space'), transparent: true, opacity: 0, fog: false })); l.frustumCulled = false; return l }); k.userData.ownGeo = true; const p = k.geometry.attributes.position; p.setXYZ(0, rig.base.pos.x, rig.base.pos.y, rig.base.pos.z); p.setXYZ(1, m.position.x, m.position.y, m.position.z); p.needsUpdate = true; k.material.opacity = c.line }
    else if (rig.kids.line) rig.kids.line.material.opacity = 0
    if (c.density > 0.001) { const k = this._kid(rig, 'density', (mm) => new THREE.Mesh(mm.geometry, new THREE.MeshBasicMaterial({ color: axisColor('information'), wireframe: true, transparent: true, opacity: 0, fog: false }))); k.scale.setScalar(1.004); k.material.opacity = c.density } else if (rig.kids.density) rig.kids.density.material.opacity = 0
    if (c.edge > 0.001) { const k = this._kid(rig, 'edge', (mm) => { let g = edgeCache.get(mm.geometry); if (!g) { g = new THREE.EdgesGeometry(mm.geometry, 20); edgeCache.set(mm.geometry, g) } return new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, fog: false })) }); k.scale.setScalar(1.006); k.material.opacity = c.edge } else if (rig.kids.edge) rig.kids.edge.material.opacity = 0
    const flick = c.flicker > 0 ? 1 - c.flicker * (0.5 + 0.5 * Math.sin(tt * 37)) : 1
    if (c.outline > 0.001) { const k = this._kid(rig, 'outline', (mm) => new THREE.Mesh(mm.geometry, new THREE.MeshBasicMaterial({ color: axisColor('identity'), side: THREE.BackSide, transparent: true, opacity: 0, fog: false }))); k.scale.setScalar(1.06 + 0.06 * c.outline + (c.flicker > 0 ? 0.03 * Math.sin(tt * 31) : 0)); k.material.opacity = Math.min(1, c.outline * flick) } else if (rig.kids.outline) rig.kids.outline.material.opacity = 0
    if (c.halo > 0.001) { const k = this._kid(rig, 'halo', (mm) => new THREE.Mesh(mm.geometry, new THREE.MeshBasicMaterial({ color: axisColor('identity'), side: THREE.BackSide, transparent: true, opacity: 0, depthWrite: false, fog: false }))); k.scale.setScalar(1.28); k.material.opacity = c.halo * 0.5 } else if (rig.kids.halo) rig.kids.halo.material.opacity = 0
    return true
  }
  update (delta = 0.016) {
    if (this._rigs.size) { const now = nowMs(); void delta   // wall clock: a change lasts its seconds even when frames are slow
      for (const [id, rig] of [...this._rigs]) { const dt = Math.min(0.1, Math.max(0, (now - rig.last) / 1000)); rig.last = now; rig.t = (now - rig.t0) / 1000; const pr = M.progressAt(rig.change, rig.t); rig.cues = M.cuesAt(rig.change, pr.p); if (!this._render(rig, rig.cues, dt)) { this._rigs.delete(id); continue }; if (pr.phase === 'done') { this.clear(id); send('omni:semchange-done', { nodeId: id }) } } }
  }

  openLegend () { openLegendPanel(M.legend()); return { ok: true } }
  closeLegend () { closeLegendPanel(); return { ok: true } }

  // ── the reading test: five people, captions off, what did each change mean? ──
  quizState () { const q = this._quiz; return q ? { active: true, round: q.i, total: q.rounds.length, answered: q.answers.length, done: q.done, seed: q.seed, node: q.nodeId } : { active: false } }
  quizStart (o = {}) {
    if (!this.omniNode?.getMeshById) return { ok: false, error: 'The node system is not available.' }; const people = this._quiz?.people ?? this._people ?? []; this.quizStop()
    const seed = Number.isFinite(Number(o.seed)) ? Math.round(Number(o.seed)) : 1; const rounds = M.makeRounds(seed, o.rounds); const nodeId = 'semquiz_node'; const cam = this.ctx?.camera
    const dir = new THREE.Vector3(0, 0, -1); if (cam) { cam.updateMatrixWorld?.(true); cam.getWorldDirection(dir) } const at = (cam ? cam.getWorldPosition(new THREE.Vector3()) : new THREE.Vector3(0, 2, 8)).addScaledVector(dir, 9)
    send('omni:node-create-request', { id: nodeId, label: 'Reading test', geometry: 'BoxGeometry', primitive: 'objective', color: '#8a96b8', position: [at.x, at.y, at.z], scale: [1, 1, 1], rotation: [0.3, 0.5, 0], noParent: true, noSelect: true })
    if (!this._mesh(nodeId)) return { ok: false, error: 'The test node could not be made.' }
    this._quiz = { rounds, i: 0, answers: [], seed, nodeId, done: false, shown: false, people }; openQuizPanel(this); this._quizShow(); return { ok: true, rounds: rounds.length, seed }
  }
  _quizShow () { const q = this._quiz; if (!q || q.done) return; const r = q.rounds[q.i]; this.clear(q.nodeId); const res = this.apply(q.nodeId, { axis: r.axis, dir: r.dir, rate: r.rate }); q.shown = res.ok; return res }
  quizReplay () { return this._quiz && !this._quiz.done ? this._quizShow() : { ok: false, error: 'No round is showing.' } }
  /** answer the current round: axis by name, dir optional (up|down). Moves to the next round. */
  quizAnswer (axis, dir) {
    const q = this._quiz; if (!q || q.done) return { ok: false, error: 'There is no test running. Omni Semantics quiz start' }; const a = typeof axis === 'string' ? axis.toLowerCase() : ''; if (!M.AXES.includes(a)) return { ok: false, error: 'Answer with one of ' + M.AXES.join(', ') + '.' }
    const entry = { index: q.rounds[q.i].index, axis: a }; if (dir !== undefined && dir !== null && dir !== '') { if (!(String(dir).toLowerCase() in M.DIRS)) return { ok: false, error: 'Direction is up or down.' }; entry.dir = String(dir).toLowerCase() }
    q.answers.push(entry); q.i++; this.clear(q.nodeId); if (q.i >= q.rounds.length) { q.done = true; q.people.push({ rounds: q.rounds, answers: q.answers }); return { ok: true, done: true, results: this.quizResults() } }
    this._quizShow(); return { ok: true, done: false, round: q.i }
  }
  /** this person's score, and (with everyone who took the test since the session began) the group's */
  quizResults () { const q = this._quiz; if (!q) return null; const mine = M.scoreAnswers(q.rounds, q.answers); const group = M.mergeScores(q.people.length ? q.people : [{ rounds: q.rounds, answers: q.answers }]); return { mine, group, people: q.people.length, text: M.summarize(mine), groupText: q.people.length > 1 ? 'All ' + q.people.length + ' people:\n' + M.summarize(group) : '' } }
  quizStop () { const q = this._quiz; if (!q) { closeQuizPanel(); return { ok: false, error: 'No test is running.' } } this.clear(q.nodeId); try { if (this.omniNode?.getNodeData?.(q.nodeId)) send('omni:node-delete-request', { id: q.nodeId }) } catch (_) { /* gone */ } this._people = q.people; this._quiz = null; closeQuizPanel(); return { ok: true } }
}
