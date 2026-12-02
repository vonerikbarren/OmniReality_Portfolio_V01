/**
 * systems/OmniLoop.js (V296) - the runtime of the LoopNode. data.loop (utils/OmniLoopModel.js) is saved with the node.
 *   SERVICES.loop: create(opts) get(id) set(id, patch) addStep(id, step) clearSteps(id) preview(id) run(id, {confirm}) receipts(id) list() exportJson(id) importJson(text, opts)
 *   A run sends the planned commands, one by one, through runOmniLine. Only safe steps can be in a loop (see SAFE_STEPS), a preview never runs anything,
 *   and every run leaves a receipt. Scheduling (when.mode = every) is saved but not run yet. Events out: omni:loop-changed, omni:loop-ran.
 */
import * as M from '../utils/OmniLoopModel.js'
import { runOmniLine } from '../utils/OmniLangRegistry.js'
import { KIND_LOOP, GEO_LOOP, SERVICES } from '../utils/OmniExtraKinds.js'

const PIN_DISTANCE = 8, PERSIST_MS = 300
const send = (n, d) => { try { window.dispatchEvent(new CustomEvent(n, { detail: d })) } catch (_) { /* no window */ } }
const newId = () => 'omni_' + Math.random().toString(36).slice(2, 8)

export default class OmniLoop {
  constructor (context, omniNode = null) { this.ctx = context; this.omniNode = omniNode ?? context?.omniNode ?? null; this._inited = false; this._bound = []; this._persist = new Map(); this._running = new Set() }
  init () {
    if (this._inited) return; this._inited = true
    const on = (n, fn) => { const h = (e) => fn(e.detail ?? {}, e); window.addEventListener(n, h); this._bound.push([n, h]) }
    on('omni:loop-node-create', (d, e) => { const out = this.create(d); if (e.detail && typeof e.detail === 'object') e.detail.out = out })
    on('omni:node-created', (d) => this._fixNode(d.node))
    this._syncAll(); SERVICES.loop = this
  }
  destroy () { this._persist.forEach(t => clearTimeout(t)); this._persist.clear(); for (const [n, h] of this._bound) window.removeEventListener(n, h); this._bound = []; if (SERVICES.loop === this) SERVICES.loop = null; this._inited = false }
  update () {}
  onResize () {}

  _data (id) { return this.omniNode?.getNodeData?.(id) ?? null }
  _mesh (id) { return this.omniNode?.getMeshById?.(id) ?? null }
  isNode (id) { return this._data(id)?.nodeKind === KIND_LOOP }
  list () { try { return (this.omniNode?.getAllNodes?.() ?? []).filter(d => d?.nodeKind === KIND_LOOP).map(d => d.id) } catch (_) { return [] } }
  get (id) { const d = this._data(id); if (!d || d.nodeKind !== KIND_LOOP) return null; const s = M.sanitizeLoop({ ...d.loop, id }); d.loop = s; return s }
  receipts (id) { return this.get(id)?.receipts ?? [] }
  _look (id) { const mesh = this._mesh(id), l = this.get(id); mesh?.userData?.loopView?.apply(l) }
  _persistSoon (id) { clearTimeout(this._persist.get(id)); this._persist.set(id, setTimeout(() => this.flush(id), PERSIST_MS)) }
  flush (id) { clearTimeout(this._persist.get(id)); this._persist.delete(id); const d = this._data(id); if (!d) return false; send('omni:force-save', {}); send('omni:node-updated', { id, data: d }); return true }
  _fixNode (d) { if (!d || d.nodeKind !== KIND_LOOP) return; d.loop = M.sanitizeLoop({ ...d.loop, id: d.id }); this._look(d.id) }
  _syncAll () { try { for (const d of this.omniNode?.getAllNodes?.() ?? []) this._fixNode(d) } catch (_) { /* none yet */ } }

  set (id, patch = {}) {
    const d = this._data(id); if (!d || d.nodeKind !== KIND_LOOP) return { ok: false, error: 'That is not a Loop node.' }
    const p = patch && typeof patch === 'object' ? patch : {}; const cur = this.get(id)
    d.loop = M.sanitizeLoop({ ...cur, ...p, when: { ...cur.when, ...(p.when ?? {}) }, select: { ...cur.select, ...(p.select ?? {}) }, caps: { ...cur.caps, ...(p.caps ?? {}) }, review: { ...cur.review, ...(p.review ?? {}) }, estimate: { ...cur.estimate, ...(p.estimate ?? {}) }, id })
    this._look(id); send('omni:loop-changed', { nodeId: id }); this._persistSoon(id); return { ok: true, loop: d.loop, issues: M.lintLoop(d.loop) }
  }
  addStep (id, step) { const cur = this.get(id); if (!cur) return { ok: false, error: 'That is not a Loop node.' }; const s = typeof step === 'string' ? M.cleanStep(step) : M.aliasStep(step); if (!s) return { ok: false, error: 'A loop can only run: ' + M.SAFE_STEPS.join(', ') }; if (cur.do.length >= M.LIMITS.steps) return { ok: false, error: 'A loop keeps at most ' + M.LIMITS.steps + ' steps.' }; return this.set(id, { do: [...cur.do, s] }) }
  clearSteps (id) { return this.set(id, { do: [] }) }

  _items (selfId) {
    try { return (this.omniNode?.getAllNodes?.() ?? []).filter(d => d && d.id !== selfId).map(d => ({ id: d.id, kind: d.nodeKind || d.geometry || '', label: d.label ?? '', createdAt: d.createdAt })) } catch (_) { return [] }
  }
  plan (id) { const l = this.get(id); if (!l) return null; return M.planRun(l, this._items(id), Date.now()) }
  /** a dry run: what would be sent. Nothing runs. */
  preview (id) {
    const l = this.get(id); if (!l) return { ok: false, error: 'That is not a Loop node.' }
    const plan = this.plan(id); const receipt = M.makeReceipt(l, plan, [], Date.now(), { preview: true }); this._keep(id, receipt); return { ok: true, preview: true, receipt, plan }
  }
  /** a real run. With preview on and no confirm, it does the dry run instead and says so. */
  async run (id, { confirm = false } = {}) {
    const l = this.get(id); if (!l) return { ok: false, error: 'That is not a Loop node.' }
    if (l.preview && !confirm) return { ...this.preview(id), note: 'Preview is on, so nothing ran. Run again with confirm to do it for real, or turn preview off.' }
    if (this._running.has(id)) return { ok: false, error: 'That loop is already running.' }
    const issues = M.lintLoop(l); if (!l.do.length) return { ok: false, error: 'The loop has no steps.' }
    this._running.add(id)
    try {
      const plan = this.plan(id); const results = []; let stopped = false
      const ctx = { omniNode: this.omniNode, camera: this.ctx?.camera, fs: SERVICES.fs, depth: 1 }
      for (const s of plan.steps) {
        let r; try { r = await runOmniLine(s.command, ctx) } catch (err) { r = { ok: false, error: String(err?.message ?? err) } }
        results.push({ item: s.item, command: s.command, ok: !!r?.ok, error: r?.ok ? '' : (r?.error ?? 'failed') })
        if (!r?.ok && l.onError !== 'skip') { stopped = true; break }
      }
      const receipt = M.makeReceipt(l, plan, results, Date.now(), { stopped, notRun: plan.steps.length - results.length })
      this._keep(id, receipt); send('omni:loop-ran', { nodeId: id, receipt }); return { ok: true, preview: false, receipt, issues }
    } finally { this._running.delete(id) }
  }
  _keep (id, receipt) { const d = this._data(id); if (!d) return; d.loop = M.sanitizeLoop({ ...d.loop, id, receipts: [...(d.loop?.receipts ?? []), receipt] }); this._look(id); send('omni:loop-changed', { nodeId: id }); this._persistSoon(id) }

  exportJson (id) { const l = this.get(id); return l ? JSON.stringify({ ...l, receipts: [], when: { mode: 'manual', every: '', event: '' } }, null, 2) : null }
  /** make a new Loop node from shared text. Preview comes on and nothing is scheduled, whatever the text says. */
  importJson (text, opts = {}) { let raw; try { raw = JSON.parse(String(text ?? '')) } catch (_) { return { ok: false, error: 'That is not valid JSON.' } } const l = M.importLoop(raw); const r = this.create({ ...opts, loop: l, label: l.name || 'Loop' }); return r.ok ? { ...r, issues: M.lintLoop(raw) } : r }

  _positionFor (o) {
    const p = o.position; if (Array.isArray(p) && p.length >= 3 && p.slice(0, 3).every(Number.isFinite)) return [p[0], p[1], p[2]]
    const cam = this.ctx?.camera; if (!cam) return [0, 0, 0]
    const dir = cam.getWorldDirection(cam.position.clone()); const q = cam.position.clone().addScaledVector(dir, PIN_DISTANCE); return [q.x, q.y, q.z]
  }
  create (opts = {}) {
    try {
      const o = opts && typeof opts === 'object' ? opts : {}; const nodeId = typeof o.id === 'string' && /^[\w-]{1,64}$/.test(o.id) ? o.id : newId()
      if (this._data(nodeId)) return { ok: false, error: 'There is already a node called ' + nodeId }
      const loop = M.sanitizeLoop({ ...(o.loop ?? {}), id: nodeId, name: o.name ?? o.loop?.name ?? 'Loop' })
      send('omni:node-create-request', { nodeKind: KIND_LOOP, loop, id: nodeId, label: String(o.label || loop.name || 'Loop').slice(0, 40), geometry: GEO_LOOP, primitive: 'objective', color: '#59a8ff', position: this._positionFor(o), rotation: [0, 0, 0], scale: [1, 1, 1], noParent: true, noSelect: o.select !== true })
      if (this.omniNode && !this._data(nodeId)) return { ok: false, error: 'The node could not be created.' }
      return { ok: true, nodeId }
    } catch (err) { return { ok: false, error: String(err?.message ?? err) } }
  }
}
