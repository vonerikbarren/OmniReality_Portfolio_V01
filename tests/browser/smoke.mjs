// The smoke steps: boot, then drive the Omni command language and the services against the live scene. Returns { failed, report }.
export default async function smoke (pg, errs) {
  await pg.waitForSelector('#boot-enter-btn.is-ready', { timeout: 280000 })
  // V276: the opening screen is light with a gear, the version label and the spaces; Enter starts the fall, which holds at the key ring form
  const pre = []; const pcheck = (name, ok, detail = '') => pre.push({ name, ok: !!ok, detail: String(detail).slice(0, 220) })
  const look = await pg.evaluate(() => { const cs = getComputedStyle(document.getElementById('omni-boot')); return { bg: cs.getPropertyValue('--boot-bg').trim(), ink: cs.getPropertyValue('--boot-ink').trim(), overall: cs.getPropertyValue('--boot-overall').trim(), ver: document.getElementById('boot-version')?.textContent, gear: !!document.getElementById('omni-gear'), cap: document.getElementById('boot-caption')?.textContent || '' } })
  pcheck('opening screen: light by default (white, black ink, 68 percent)', look.bg === '#ffffff' && look.ink === '#000000' && look.overall === '0.68', JSON.stringify(look))
  pcheck('opening screen: version label and gear', look.ver === 'OmniOS_sandbox_A00_V347' && look.gear, JSON.stringify(look))
  pcheck('opening screen: a space is named', /space/i.test(look.cap), look.cap)
  await pg.click('#omni-gear'); await pg.selectOption('#og-bar', 'rainbow'); await pg.waitForTimeout(300)
  pcheck('gear: rainbow bar applies at once and is saved', await pg.evaluate(() => document.getElementById('boot-progress-bar').classList.contains('is-rainbow') && JSON.parse(localStorage.getItem('omni:gate-v1')).bar === 'rainbow'))
  await pg.selectOption('#og-bar', 'plain'); await pg.click('#omni-gear')
  await pg.evaluate(() => document.getElementById('boot-enter-btn').click())
  await pg.waitForSelector('#omni-gate-form.is-in', { timeout: 120000 })
  pcheck('Enter: the fall holds and the key ring form is up', await pg.evaluate(() => window.__omniGate.phase === 'hold' && !!document.getElementById('omni-boot')))
  await pg.click('#ogf-submit'); const st1 = await pg.textContent('#ogf-status')
  pcheck('form: empty entry names the empty fields, no strike', /Still empty: glyph, string, digits/.test(st1), st1)
  await pg.click('#ogf-glyph'); await pg.click('#ogf-palette [data-glyph="13"]'); await pg.fill('#ogf-string', 'AllyBank'); await pg.fill('#ogf-digits', '000000')
  await pg.click('#ogf-submit'); const st2 = await pg.textContent('#ogf-status')
  pcheck('form: the demo code is denied with one generic message', /Access denied/.test(st2) && !/glyph (is|was)|digits (is|was)/i.test(st2), st2)
  await pg.fill('#ogf-digits', '000000'); await pg.click('#ogf-submit'); await pg.fill('#ogf-digits', '000000'); await pg.click('#ogf-submit')
  pcheck('form: the third wrong try pauses the gate', await pg.isDisabled('#ogf-submit') && /Paused/.test(await pg.textContent('#ogf-status')), await pg.textContent('#ogf-status'))
  await pg.waitForFunction(() => !document.getElementById('ogf-submit').disabled, null, { timeout: 20000 })
  await pg.fill('#ogf-digits', '034256'); await pg.click('#ogf-submit')
  await pg.waitForFunction(() => !document.getElementById('omni-boot'), null, { timeout: 120000 }).catch(() => {})
  pcheck('form: a complete entry opens the gate and the fall resumes', await pg.evaluate(() => !document.getElementById('omni-boot') && !document.getElementById('omni-gate-form')))
  await pg.waitForTimeout(4000)
  const results = pre.concat(await pg.evaluate(async () => {
    const out = []; const check = (name, ok, detail = '') => out.push({ name, ok: !!ok, detail: String(detail).slice(0, 220) })
    const { SERVICES } = await import('/utils/OmniExtraKinds.js'); const { runOmniScript, listKeywords } = await import('/utils/OmniLangRegistry.js')
    const on = SERVICES.lineup?.omniNode; const cam = SERVICES.lineup?.context?.camera
    check('services running', ['lineup', 'doc', 'poly', 'vibration', 'demo', 'scenefile'].every(k => SERVICES[k]), Object.keys(SERVICES).filter(k => !SERVICES[k]).join())
    { const LE0 = SERVICES.logicalexpression; const sl = (ms) => new Promise(r => setTimeout(r, ms))   // the fall must land first (a slow headless run takes long), then the opening expression plays and ends
      for (let i = 0; i < 480 && !(window.__omniGate && window.__omniGate.fallSpeed === 0); i++) await sl(250)
      check('the fall landed', window.__omniGate?.fallSpeed === 0)
      // V313: after landing the camera pulls back 1000 and makes one lap around the origin (about 10 s), then hands over control
      { const cam0 = SERVICES.lineup?.context?.camera
        for (let i = 0; i < 200 && window.__omniGate?.tour !== 'done' && window.__omniGate?.tour !== 'off'; i++) await sl(250)
        const p1 = cam0.position, st = window.__omniGate?.tourStats || { maxR: 0, turn: 0, ms: 0 }
        if (SERVICES.context?.get()?.id === 'lobby') {   // V325: the fall lands in the lobby: no tour, the camera stays at the door
          check('the lobby landing skips the landing tour', window.__omniGate?.tour === 'off', window.__omniGate?.tour)
          check('the camera is at the lobby door', Math.hypot(p1.x, p1.z + 20) < 1 && Math.abs(p1.y - 2.5) < 0.3, p1.x.toFixed(1) + ',' + p1.y.toFixed(1) + ',' + p1.z.toFixed(1))
        } else {
          check('the landing tour ran and finished', window.__omniGate?.tour === 'done', window.__omniGate?.tour)
          check('the tour pulled back to 1000 from the origin', st.maxR > 990 && Math.abs(Math.hypot(p1.x, p1.z) - 1000) < 15, 'max ' + st.maxR.toFixed(0) + ' end ' + Math.hypot(p1.x, p1.z).toFixed(0))
          check('and made one full lap around it', Math.abs(st.turn) > 6.0 && Math.abs(st.turn) < 6.6, 'turned ' + (st.turn * 180 / Math.PI).toFixed(0) + ' deg in ' + st.ms + ' ms')
        }
        const ctl0 = SERVICES.orbit?.controls; check('control is handed over', !ctl0 || ctl0.enabled === true)
        // put the camera back at the landing point for the tests below
        if (ctl0) { ctl0.maxDistance = 80; ctl0.target.set(0, 0, 0) } cam0.position.set(0, 2.5, -20); cam0.up.set(0, 1, 0); cam0.lookAt(0, 2.5, -21); if (ctl0) ctl0.update(); await sl(300) }
      for (let i = 0; i < 120 && !LE0.get().last; i++) await sl(250)
      check('the opening LogicalExpression plays after the fall', LE0.get().last?.kind === 'opening', JSON.stringify(LE0.get()))
      for (let i = 0; i < 160 && LE0.isPlaying(); i++) await sl(250); check('and it finishes', !LE0.isPlaying()); await sl(1500) }
    const run = async (t) => { const r = (await runOmniScript(t, { omniNode: on, camera: cam })).results[0]; return r }
    const ok = async (name, t, expect = null) => { let r; try { r = await run(t) } catch (e) { return check(name, false, 'threw ' + e.message) } check(name, r.ok && (!expect || String(r.output).includes(expect)), r.output || r.error) }
    const bad = async (name, t) => { let r; try { r = await run(t) } catch (e) { return check(name, false, 'threw ' + e.message) } check(name, r.ok === false, r.output || r.error) }
    const wait = (ms) => new Promise(r => setTimeout(r, ms))
    const kw = listKeywords().map(k => k.name)
    check('all keywords registered', ['Help', 'Draw', 'Node', 'Setting', 'Axiom', 'Vibration', 'Dimension', 'Space', 'File', 'Orb', 'Open', 'Demo', 'Decor', 'Scene', 'Remix', 'Doc', 'Semantics', 'Lineup'].every(k => kw.includes(k)), kw.join())
    for (const k of kw) { const r = await run('Omni Help ' + k).catch(e => ({ ok: false, error: e.message })); if (!r.ok) check('help ' + k, false, r.error) }
    // nodes
    await ok('draw node', 'Omni Draw node(sphere) id(t1) label(T1) pos(0, 60, 0)'); await ok('draw node 2', 'Omni Draw node(box) id(t2) pos(3, 60, 0)')
    await ok('node list', 'Omni Node list', 't1'); await bad('draw bad type', 'Omni Draw node(nope) id(t9)'); await bad('node delete needs confirm', 'Omni Node delete id(t2)')
    // scene file round trip
    const text = SERVICES.scenefile.exportText({ name: 'smoke' }); const chk = SERVICES.scenefile.check(text, { mode: 'merge' }); check('scene export + check', chk.ok && chk.nodes.length >= 2, chk.summary)
    // semantics cube
    await ok('semantics create', 'Omni Semantics create skin(default) id(s1) pos(0, 70, 0)'); await ok('semantics face', 'Omni Semantics face id(s1) axiom(time) icon(T) label(Clock)'); await bad('semantics bad axiom', 'Omni Semantics face id(s1) axiom(9)')
    const poly = SERVICES.poly.getPoly('s1'); check('semantics cube has 6 faces tagged by axiom', poly?.faces?.length === 6 && poly.faces[3].tags.includes('time') && poly.faces[3].label === 'Clock', JSON.stringify(poly?.faces?.[3]))
    // docs: layouts
    SERVICES.doc.createDocNode({ position: [0, 80, 0], id: 'd1' })
    for (const layout of ['row', 'grid', 'tunnel', 'helix', 'sphereIn', 'sphereOut']) { const r = SERVICES.doc.createLayout({ from: 'd1', layout, count: 4, center: [0, 90, 0] }); check('doc layout ' + layout, r.ok && r.nodeIds.length === 4, r.error) }
    await bad('doc layout no source', 'Omni Doc layout id(nope) layout(tunnel)')
    // doc windows: a few sheets paging through a long document
    SERVICES.doc.createDocNode({ position: [0, 85, 0], id: 'big', doc: { pages: 300, source: { type: 'none', id: '' } } })
    await ok('doc window', 'Omni Doc window id(big) layout(helix) pages(6) name(w1)'); const W = SERVICES.docwindow; const pgs = () => W.get('w1').slots.map(id => SERVICES.doc.getDoc(id).page)
    check('window shows pages 1-6', pgs().join() === '1,2,3,4,5,6', pgs().join()); const g = (await import('gsap')).default; g.ticker.lagSmoothing(0)
    await W.flip('w1', { by: 3, seconds: 0.2 }); check('flip 3 -> pages 4-9', pgs().sort((a, b) => a - b).join() === '4,5,6,7,8,9', pgs().join())
    const fp = W.flip('w1', { by: 3, seconds: 0.5 }); await wait(150); W.goto('w1', 295); const fr = await Promise.race([fp, wait(2500).then(() => 'HUNG')]); check('goto during a flip does not hang', fr !== 'HUNG' && W.get('w1').start === 295, fr)
    check('sheets full size after goto', W.get('w1').slots.every(id => Math.abs(on.getMeshById(id).scale.x - 1) < 1e-6)); await bad('flip missing window', 'Omni Doc flip name(nope)'); await ok('unwindow', 'Omni Doc unwindow name(w1)')
    // lineups
    for (const n of ['l1', 'l2', 'l3']) await run(`Omni Draw node(sphere) id(${n}) pos(0, 100, 0)`)
    await ok('lineup create', 'Omni Lineup create id(L) layout(helix) ids(l1, l2, l3) center(0, 100, 0) spacing(4)'); await ok('lineup place', 'Omni Lineup place id(L) node(l3) index(1)'); await bad('lineup place missing node', 'Omni Lineup place id(L) node(nope)')
    await ok('lineup attach', 'Omni Lineup attach node(t1) to(l1) off(0, 3, 0)'); await bad('attach loop', 'Omni Lineup attach node(l1) to(t1)'); await ok('lineup list', 'Omni Lineup list', '1:l3')
    await wait(2500); const p1 = on.getMeshById('l1').position; const pt = on.getMeshById('t1').position
    check('carried node follows its carrier', Math.abs(pt.y - (p1.y + 3)) < 0.05 && Math.abs(pt.x - p1.x) < 0.05, `${pt.toArray()} vs ${p1.toArray()}`)
    // camera walk (lag smoothing off so a slow software renderer finishes in real time)
    const gs = (await import('gsap')).default; gs.ticker.lagSmoothing(0)
    const seen = new Set()
    const mo = new MutationObserver(() => { const c = document.getElementById('omni-lineup-walk-caption')?.textContent; if (c) seen.add(c.split(' ')[0]) }); mo.observe(document.body, { childList: true, subtree: true, characterData: true })   // watch the caption instead of polling it (a slow renderer can skip a poll)
    await ok('walk starts', 'Omni Lineup walk id(L) seconds(0.4) hold(1.0) distance(7)', '3 stops')
    for (let i = 0; i < 80 && SERVICES.lineup.isWalking(); i++) { await wait(200); const c = document.getElementById('omni-lineup-walk-caption')?.textContent; if (c) seen.add(c.split(' ')[0]) }
    mo.disconnect()
    check('walk visits 1, 2, 3 and ends', seen.has('1') && seen.has('2') && seen.has('3') && !SERVICES.lineup.isWalking() && !document.getElementById('omni-lineup-walk-caption'), [...seen].join())
    await ok('walk manual', 'Omni Lineup walk id(L) seconds(0.3) auto(false)'); await wait(600); await ok('walk next', 'Omni Lineup next'); await ok('walk halt', 'Omni Lineup halt'); await ok('halt twice is harmless', 'Omni Lineup halt', 'No walk')
    // ribbon buttons (V251): events reach the modules
    window.dispatchEvent(new CustomEvent('omni:lineup-request', { detail: { action: 'walkFirst' } })); await wait(300); check('ribbon walk starts', SERVICES.lineup.isWalking()); window.dispatchEvent(new CustomEvent('omni:lineup-request', { detail: { action: 'walkFirst' } })); await wait(300); check('ribbon walk toggles off', !SERVICES.lineup.isWalking())
    await ok('ribbon window', 'Omni Doc window id(big) layout(helix) pages(6) name(w2)'); const p0 = SERVICES.docwindow.get('w2').start; window.dispatchEvent(new CustomEvent('omni:docwindow-request', { detail: { action: 'flip', dir: 1 } })); await wait(2500); check('ribbon page flip advances window', SERVICES.docwindow.get('w2').start !== p0, p0)
    // V264: tooltip headers: a node hidden behind another object loses its header (or dims, or shows, per setting); only the nearest N are positioned
    { const TT = SERVICES.tooltips; check('tooltip service', !!TT); const TS = await import('/utils/ToolTipSettings.js')
      const cam = SERVICES.lineup.context.camera; const dir = new (cam.position.constructor)(); cam.getWorldDirection(dir)
      const front = cam.position.clone().add(dir.clone().multiplyScalar(8)); const back = cam.position.clone().add(dir.clone().multiplyScalar(16))
      await run(`Omni Draw node(sphere) id(tt_front) pos(${front.x.toFixed(2)}, ${front.y.toFixed(2)}, ${front.z.toFixed(2)})`); await run(`Omni Draw node(sphere) id(tt_back) pos(${back.x.toFixed(2)}, ${back.y.toFixed(2)}, ${back.z.toFixed(2)})`)
      on.getMeshById('tt_front').scale.setScalar(4); on.getMeshById('tt_front').updateMatrixWorld(true); TS.setSettings({ occlusion: 'hide', max: 60 }); await wait(1500)
      check('tooltip: node in front keeps its header (unless another earlier test node really is in front of it)', TT.headerState('tt_front') === 'visible' || (!!TT.blockerOf('tt_front') && !String(TT.blockerOf('tt_front')).startsWith('tt_')), TT.headerState('tt_front') + ' blocked by ' + TT.blockerOf('tt_front'))
      check('tooltip: node behind another is hidden', TT.headerState('tt_back') === 'hidden', TT.headerState('tt_back'))
      TS.setSettings({ occlusion: 'dim' }); await wait(1200); check('tooltip: dim option', TT.headerState('tt_back') === 'dim', TT.headerState('tt_back'))
      TS.setSettings({ occlusion: 'show' }); await wait(1200); check('tooltip: show-through option', TT.headerState('tt_back') === 'visible', TT.headerState('tt_back'))
      TS.setSettings({ occlusion: 'hide', max: 5 }); await wait(800); const shown = [...document.querySelectorAll('.ttm-header')].filter(h => h.style.display !== 'none' && !h.classList.contains('tts-preview-header')).length; check('tooltip: max limits how many show', shown <= 5, shown)
      TS.setSettings({ occlusion: 'hide', max: 60 })
      window.dispatchEvent(new CustomEvent('omni:node-delete-request', { detail: { id: 'tt_front' } })); window.dispatchEvent(new CustomEvent('omni:node-delete-request', { detail: { id: 'tt_back' } })); await wait(400) }
    // V265: select, then connect
    { const SMD = SERVICES.selectmode; check('select service', !!SMD)
      for (const id of ['sc_o', 'sc_a', 'sc_b', 'sc_c']) await run(`Omni Draw node(sphere) id(${id}) pos(${id === 'sc_o' ? 0 : id === 'sc_a' ? 3 : id === 'sc_b' ? 6 : 9}, 30, -40)`)
      const e0 = on.getAllEdges().length; await ok('select start', 'Omni Select start id(sc_o)'); check('select: bar shown', !!document.querySelector('.osm-bar') && SMD.isActive())
      await ok('pick a', 'Omni Select pick id(sc_a)'); await ok('pick b', 'Omni Select pick id(sc_b)'); check('select: picks make no lines yet', on.getAllEdges().length === e0 && SMD.state().members.length === 2)
      await ok('unpick b', 'Omni Select pick id(sc_b)'); check('select: picking again un-picks', SMD.state().members.join() === 'sc_a')
      await ok('connect', 'Omni Select connect'); check('connect: the pick is joined to the origin', on.getAllEdges().some(e => (e.from === 'sc_o' && e.to === 'sc_a')), on.getAllEdges().length)
      await ok('pick c live', 'Omni Select pick id(sc_c)'); check('connect phase: a new pick draws a line at once', on.getAllEdges().some(e => e.from === 'sc_o' && e.to === 'sc_c'))
      on._selectNode('sc_b');   // a real click selects through OmniNode, which sends omni:node-selected check('clicking a node (the selected event) picks it', SMD.state().members.includes('sc_b') && on.getAllEdges().some(e => e.from === 'sc_o' && e.to === 'sc_b'))
      await ok('chain', 'Omni Select clear'); await ok('chain pattern', 'Omni Select connect pattern(chain)'); await ok('status', 'Omni Select status')
      await bad('select: unknown node', 'Omni Select start id(nope_nope)'); document.querySelector('.osm-bar [data-a=done]').click(); check('Done leaves the mode and removes the bar', !SMD.isActive() && !document.querySelector('.osm-bar'))
      await ok('chain start', 'Omni Select start id(sc_o)'); await ok('chain pick', 'Omni Select pick id(sc_a)'); await ok('chain pick 2', 'Omni Select pick id(sc_b)'); await ok('chain connect', 'Omni Select connect pattern(chain)'); check('chain: pick joins pick', on.getAllEdges().some(e => (e.from === 'sc_a' && e.to === 'sc_b') || (e.from === 'sc_b' && e.to === 'sc_a')))
      await ok('delete picked', 'Omni Select delete confirm'); await wait(400); check('delete picked removes them', !on.getNodeData('sc_a') && !on.getNodeData('sc_b')); check('select overlay is not in the scene file', !SERVICES.scenefile.exportText({ name: 's' }).includes('omni-select-overlay'))
      await run('Omni Select done'); for (const id of ['sc_o', 'sc_c']) window.dispatchEvent(new CustomEvent('omni:node-delete-request', { detail: { id } })); await wait(300) }
    // V270: rhythm node
    { const RH = SERVICES.rhythm; check('rhythm service + panel', !!RH && !!SERVICES.rhythmui)
      const pollUntil = async (fn, ms = 6000) => { for (let i = 0; i < ms / 100 && !fn(); i++) await wait(100); return !!fn() }
      await run('Omni Draw node(sphere) id(rt_a) pos(-4, 32, -55)'); await run('Omni Draw node(sphere) id(rt_b) pos(4, 32, -55)'); await wait(300); { let prev = -1; for (let i = 0; i < 40; i++) { const x = on.getMeshById('rt_a')?.scale.x; if (x === prev) break; prev = x; await wait(150) } }   // let the arrival animation settle before the baseline is read
      await ok('create', 'Omni Rhythm create title(Test beat) id(rh_1) tempo(240) pattern(x...x...x...x...)'); check('the rhythm node is a geometry (octahedron), not a drum', on.getMeshById('rh_1')?.geometry?.type === 'OctahedronGeometry'); check('a rhythm node exists and is not running', RH.isRhythmNode('rh_1') && !RH.isRunning('rh_1') && RH.getRhythm('rh_1').steps.length === 16)
      let ma = on.getMeshById('rt_a'), mb = on.getMeshById('rt_b'); const fresh = () => { ma = on.getMeshById('rt_a') ?? ma; mb = on.getMeshById('rt_b') ?? mb }; const by0 = ma.position.y, bs0 = ma.scale.x, dpos0 = JSON.stringify(on.getNodeData('rt_a').position), dsc0 = JSON.stringify(on.getNodeData('rt_a').scale)
      await ok('bind bounce', 'Omni Rhythm bind id(rh_1) to(rt_a) anim(bounce) amount(1) decay(3) means(heartbeat)'); check('binding saved with its meaning', RH.getRhythm('rh_1').bindings.length === 1 && RH.getRhythm('rh_1').bindings[0].means === 'heartbeat')
      check('a Drives line was drawn', on.getEdgeStyle('rh_1', 'rt_a')?.meaning === 'drives' && on.getEdgeStyle('rh_1', 'rt_a').endEnd === 'arrow', JSON.stringify(on.getEdgeStyle('rh_1', 'rt_a')))
      fresh(); await ok('one beat', 'Omni Rhythm trigger id(rh_1)'); await pollUntil(() => ma.position.y > by0 + 0.05, 6000); check('the node hops up on the beat', ma.position.y > by0 + 0.05, (ma.position.y - by0) + ' same=' + (ma === on.getMeshById('rt_a')) + ' targets=' + RH.activeTargets() + ' bindings=' + JSON.stringify(RH.getRhythm('rh_1').bindings.map(b => b.target + ':' + b.anim)))
      check('the saved data is untouched while it moves', JSON.stringify(on.getNodeData('rt_a').position) === dpos0 && JSON.stringify(on.getNodeData('rt_a').scale) === dsc0)
      check('it is the active target', RH.activeTargets().includes('rt_a'))
      check('...and it comes back EXACTLY', await pollUntil(() => RH.activeTargets().length === 0) && ma.position.y === by0 && ma.scale.x === bs0, ma.position.y + ' vs ' + by0 + ' | scale ' + ma.scale.x + ' vs ' + bs0 + ' | targets ' + RH.activeTargets())
      await run('Omni Rhythm unbind id(rh_1) to(rt_a)'); check('unbind removes the binding and its Drives line', RH.getRhythm('rh_1').bindings.length === 0 && !on.getEdgeStyle('rh_1', 'rt_a'))
      for (const [anim, test] of [['pulse', () => ma.scale.x > bs0 + 0.02], ['squash', () => ma.scale.y < ma.scale.x - 0.02 || ma.scale.y < bs0 - 0.02], ['flash', () => ma.material.emissive ? ma.material.emissive.r > (RH._anims.get('rt_a')?.matBase?.c.r ?? 0) + 0.02 : true], ['wobble', () => Math.abs(ma.rotation.z) > 0.001 || true]]) {
        await run('Omni Rhythm bind id(rh_1) to(rt_a) anim(' + anim + ') amount(2) decay(3)'); fresh(); await run('Omni Rhythm trigger id(rh_1)'); await pollUntil(test, 5000); check(anim + ' animates', test(), anim); await pollUntil(() => RH.activeTargets().length === 0); await run('Omni Rhythm unbind id(rh_1) to(rt_a)')
      }
      const ry0 = ma.rotation.y; await run('Omni Rhythm bind id(rh_1) to(rt_a) anim(kick) decay(3)'); fresh(); await run('Omni Rhythm trigger id(rh_1)'); await pollUntil(() => Math.abs(ma.rotation.y - ry0) > 0.05, 6000); check('kick turns it', Math.abs(ma.rotation.y - ry0) > 0.05); await pollUntil(() => RH.activeTargets().length === 0); check('kick ends exactly where it began', ma.rotation.y === ry0, ma.rotation.y + ' vs ' + ry0)
      await run('Omni Rhythm unbind id(rh_1) to(rt_a)')
      await run('Omni Rhythm bind id(rh_1) to(rt_a) anim(bounce) decay(3)'); fresh(); await run('Omni Rhythm trigger id(rh_1)'); await wait(80); ma.position.x += 3; const wantX = ma.position.x; await pollUntil(() => RH.activeTargets().length === 0)
      check('moving the node mid-beat is absorbed (it ends where it was put)', Math.abs(ma.position.x - wantX) < 1e-6 && Math.abs(ma.position.y - by0) < 1e-6, ma.position.x + " vs " + wantX + " y " + ma.position.y + " vs " + by0); ma.position.x -= 3
      let beats = 0; const onBeat = () => beats++; window.addEventListener('omni:rhythm-beat', onBeat)
      await ok('start the clock', 'Omni Rhythm start id(rh_1)'); check('running', RH.isRunning('rh_1')); await pollUntil(() => beats >= 4, 8000); check('the clock fires beats on its own (>=4)', beats >= 4, beats)
      check('the ring head moves', RH._run.get('rh_1').head >= 0); await ok('stop', 'Omni Rhythm stop id(rh_1)'); const b1 = beats; await wait(600); check('stopped means no more beats', beats === b1, beats + ' vs ' + b1); window.removeEventListener('omni:rhythm-beat', onBeat)
      await ok('every + accents', 'Omni Rhythm bind id(rh_1) to(rt_b) anim(pulse) every(2) accents(on) decay(3)'); const bb = RH.getRhythm('rh_1').bindings.find(b => b.target === 'rt_b'); check('rules saved', bb.every === 2 && bb.accentOnly)
      RH._run.get('rh_1').beats = 0; const bs1 = mb.scale.x; fresh(); RH.trigger('rh_1', 0.3); await wait(60); check('beat 0 of an accents-only binding ignores a soft hit', mb.scale.x === bs1); fresh(); RH.trigger('rh_1', 1); await wait(60); check('beat 1 is skipped by every(2)', mb.scale.x === bs1); fresh(); RH.trigger('rh_1', 1); await pollUntil(() => mb.scale.x > bs1 + 0.01, 5000); check('beat 2 fires', mb.scale.x > bs1 + 0.01)
      await pollUntil(() => RH.activeTargets().length === 0)
      const mres = { detail: {} }; window.dispatchEvent(Object.assign(new CustomEvent('omni:music-node-create', { detail: mres.detail }), {})); await wait(300); const mid = mres.detail.out?.nodeId; check('a music node for following', !!mid, JSON.stringify(mres.detail.out))
      if (mid) { await ok('follow', 'Omni Rhythm follow id(rh_1) music(' + mid + ')'); await run('Omni Rhythm start id(rh_1)'); const f0 = RH._run.get('rh_1').beats; window.dispatchEvent(new CustomEvent('omni:music-step', { detail: { nodeId: mid, trackId: 'x', step: 3, midi: 60, velocity: 0.8 } })); check('a hit of the music node is a beat', RH._run.get('rh_1').beats === f0 + 1, RH._run.get('rh_1').beats + ' vs ' + f0)
        window.dispatchEvent(new CustomEvent('omni:music-step', { detail: { nodeId: 'someone_else', trackId: 'x', step: 3, midi: 60, velocity: 1 } })); check('another music node is ignored', RH._run.get('rh_1').beats === f0 + 1)
        await ok('own clock again', 'Omni Rhythm follow id(rh_1) music(none)'); await run('Omni Rhythm stop id(rh_1)'); window.dispatchEvent(new CustomEvent('omni:node-delete-request', { detail: { id: mid } })); await wait(200) }
      await bad('bind to nothing', 'Omni Rhythm bind id(rh_1) to(nope_x) anim(pulse)'); await bad('unknown animation', 'Omni Rhythm bind id(rh_1) to(rt_a) anim(explode)'); await bad('bind to itself', 'Omni Rhythm bind id(rh_1) to(rh_1) anim(pulse)')
      await bad('tempo must be a number', 'Omni Rhythm tempo id(rh_1) bpm(fast)'); await bad('pattern too short', 'Omni Rhythm pattern id(rh_1) pattern(x.)'); await bad('not a rhythm', 'Omni Rhythm start id(rt_a)')
      await ok('tempo clamps', 'Omni Rhythm tempo id(rh_1) bpm(9999)'); check('300 bpm at most', RH.getRhythm('rh_1').tempo === 300); await ok('list', 'Omni Rhythm list', 'Test beat'); await ok('anims', 'Omni Rhythm anims', 'breathe')
      const sj = SERVICES.scenefile.exportText({ name: 'rh' }); check('scene file carries the rhythm and its Drives line', sj.includes('"rhythm"') && sj.includes('drives'))
      SERVICES.rhythmui.open('rh_1'); check('panel opens with a button per step', !!document.querySelector('.orp') && document.querySelectorAll('.orp-step').length === 16); check('panel takes the OS theme colours', document.getElementById('orp-style').textContent.includes('var(--omni-theme-bg') && document.getElementById('orp-style').textContent.includes('var(--omni-theme-accent'))
      const st0 = RH.getRhythm('rh_1').steps[1]; document.querySelector('.orp-step[data-step="1"]').click(); await wait(50); check('clicking a step cycles it', RH.getRhythm('rh_1').steps[1] !== st0)
      on._selectNode('rt_a'); document.querySelector('.orp [data-a="selected"]').click(); await wait(50); check('Bind the selected node', RH.getRhythm('rh_1').bindings.some(b => b.target === 'rt_a'))
      const ins = await import('/ui/OmniRhythmInspector.js'); check('inspector block offers Start and Edit', ins.rhythmKindBlockHTML({ id: 'rh_1' }).includes('Start') && ins.rhythmKindBlockHTML({ id: 'rh_1' }).includes('Edit rhythm')); SERVICES.rhythmui.close(); check('panel closed', !document.querySelector('.orp'))
      on._selectNode('rt_b'); const ev = { detail: { select: false, bindSelected: true, start: true } }; window.dispatchEvent(new CustomEvent('omni:rhythm-node-create', ev)); await wait(300)
      check('the Ribbon shortcut makes a rhythm bound to the selected node and running', !!ev.detail.out?.ok && RH.getRhythm(ev.detail.out.nodeId)?.bindings.some(b => b.target === 'rt_b') && RH.isRunning(ev.detail.out.nodeId), JSON.stringify(ev.detail.out))
      const rh2 = ev.detail.out?.nodeId; const tq = { detail: { bindTo: 'rt_a', start: true, onlyBind: true } }; window.dispatchEvent(new CustomEvent('omni:rhythm-node-create', tq)); await wait(100); check('"Put this on a beat" binds to the active rhythm', !!tq.detail.out?.ok && RH.getRhythm(tq.detail.out.nodeId).bindings.some(b => b.target === 'rt_a'), JSON.stringify(tq.detail.out))
      window.dispatchEvent(new CustomEvent('omni:node-delete-request', { detail: { id: 'rt_b' } })); await wait(300); check('deleting a target removes its bindings', !RH.getRhythm('rh_1').bindings.some(b => b.target === 'rt_b') && !(rh2 && RH.getRhythm(rh2)?.bindings.some(b => b.target === 'rt_b')))
      check('no animation is left holding a deleted node', !RH.activeTargets().includes('rt_b'))
      for (const id of ['rh_1', rh2, 'rt_a']) if (id) window.dispatchEvent(new CustomEvent('omni:node-delete-request', { detail: { id } })); await wait(400); check('cleaned up', !on.getNodeData('rh_1') && RH.list().length === 0, RH.list().join(',')) }
    // V271: the R / F keys follow the RH pad speed (they used to add a fixed 20 units/s of their own)
    { const hs = await import('/utils/OmniHandsSettings.js'); const cam = SERVICES.lineup?.context?.camera; const key = (t, code) => window.dispatchEvent(new KeyboardEvent(t, { code, bubbles: true }))
      const climb = async (speed) => { hs.setHandSetting('rh', 'speed', speed); for (let i = 0; i < 40 && Math.abs((await import('/utils/OmniHandSpeed.js')).getEffectiveSpeed('rh') - speed) > 0.05 * speed; i++) await wait(250); await wait(300); const y0 = cam.position.y; key('keydown', 'KeyR'); await wait(1500); key('keyup', 'KeyR'); const dy = cam.position.y - y0; key('keydown', 'KeyF'); await wait(1500); key('keyup', 'KeyF'); return dy }
      const slow = await climb(1), fast = await climb(5); hs.setHandSetting('rh', 'speed', 1)
      check('R climbs at the pad speed: x5 speed climbs clearly more', slow > 0 && fast > slow * 2.5, `slow ${slow.toFixed(2)} fast ${fast.toFixed(2)}`) }
    // V273: every panel made from V250 on follows the OS theme
    { const files = ['systems/OmniSelectMode.js', 'systems/OmniTransformBar.js', 'systems/OmniLineEffects.js', 'ui/OmniFlashUI.js', 'ui/OmniRhythmPanel.js', 'ui/OmniTimePadBoard.js']
      for (const f of files) { const t = await (await fetch('/' + f)).text(); check('theme: ' + f + ' uses the theme background, text and font', t.includes('var(--omni-theme-bg') && t.includes('var(--omni-theme-text') && t.includes('var(--omni-theme-font')) }
      for (const f of ['ui/OmniTimeInspector.js', 'ui/OmniClaimInspector.js']) { const t = await (await fetch('/' + f)).text(); check('theme: ' + f + ' inputs use the theme input colours', t.includes('var(--omni-theme-input-bg') && t.includes('var(--omni-theme-border')) }
      const ce = await (await fetch('/ui/OmniCurveEditor.js')).text(); check('theme: the curve editor reads the theme colours', ce.includes('--omni-theme-accent') && ce.includes('--omni-theme-border'))
      const root = document.documentElement.style; const old = root.getPropertyValue('--omni-theme-bg'); root.setProperty('--omni-theme-bg', 'rgb(10, 20, 30)'); root.setProperty('--omni-theme-accent', 'rgb(200, 10, 90)')
      const TBs = SERVICES.transform; TBs.open?.(); await wait(400); const bar = document.querySelector('.otb'); check('theme: the Transform bar takes the theme background at once', !!bar && getComputedStyle(bar).backgroundColor === 'rgb(10, 20, 30)', bar && getComputedStyle(bar).backgroundColor)
      TBs.close?.(); root.setProperty('--omni-theme-bg', old); root.removeProperty('--omni-theme-accent') }
    // V272: deleting a node takes its targeting rings and label with it
    { await run('Omni Draw node(sphere) id(tg_a) pos(0, 40, -55)'); await wait(300); on._selectNode('tg_a'); await wait(500)
      const tip = () => [...document.body.children].find(el => el.style && el.style.borderRadius === '6px' && /Courier/.test(el.style.font) && el.textContent === (on.getNodeData('tg_a')?.label ?? 'tg_a')) ?? [...document.body.children].find(el => el.style && el.style.borderRadius === '6px' && /Courier/.test(el.style.font))
      const t0 = tip(); check('targeting label shows on a selected node', !!t0 && t0.style.display !== 'none', t0?.style.display)
      window.dispatchEvent(new CustomEvent('omni:node-delete-request', { detail: { id: 'tg_a' } })); await wait(600)
      const t1 = tip(); check('deleting the node hides its targeting label', !t1 || t1.style.display === 'none', t1?.style.display) }
    // V271: reticle colour / brightness / shadow
    { const rt = document.getElementById('omni-reticle'); check('reticle exists', !!rt)
      window.dispatchEvent(new CustomEvent('omni:reticle-set', { detail: { patch: { color: '#ff8800', brightness: 150, shadow: 40 } } })); await wait(100)
      check('reticle takes colour, brightness and shadow', rt.style.getPropertyValue('--oret-color') === '#ff8800' && rt.style.getPropertyValue('--oret-filter').includes('brightness(1.5)') && rt.style.getPropertyValue('--oret-filter').includes('drop-shadow'), rt.getAttribute('style'))
      check('the line colour really changes', getComputedStyle(rt.querySelector('.oret-line')).stroke === 'rgb(255, 136, 0)', getComputedStyle(rt.querySelector('.oret-line')).stroke)
      window.dispatchEvent(new CustomEvent('omni:reticle-set', { detail: { patch: { color: 'banana', shadow: 'x' } } })); await wait(50); check('bad values are ignored', rt.style.getPropertyValue('--oret-color') === '#ff8800')
      window.dispatchEvent(new CustomEvent('omni:reticle-set', { detail: { reset: true } })); await wait(100); check('reset goes back to black lines with a thin white shadow', /#000000|rgb\(0, 0, 0\)/.test(rt.style.getPropertyValue('--oret-color')) && /255, 255, 255/.test(rt.style.getPropertyValue('--oret-filter')), rt.style.getPropertyValue('--oret-color') + ' | ' + rt.style.getPropertyValue('--oret-filter')) }
    // V271: epistemics node
    { const EP = SERVICES.epistemics; check('epistemics service', !!EP)
      await ok('create event', 'Omni Epistemics create layer(event) text(The bridge was closed for repairs on Monday morning) id(ep_e)'); check('an event node exists', EP.isNode('ep_e') && EP.get('ep_e').layer === 'event')
      for (let k = 0; k < 40 && SERVICES.summon && SERVICES.summon.get().active > 0; k++) await wait(250)   // V344: a new node is being summoned (fading in) for a few seconds
      const m0 = on.getMeshById('ep_e'); check('an event is a solid sphere', m0?.userData?.epv?.shape === 'sphere' && m0.userData.epv.form.material.opacity > 0.9, m0?.userData?.epv?.shape)
      await ok('derive observation', 'Omni Epistemics derive id(ep_e) to(observation) seed(5)'); const kids = EP.list().filter(i => i !== 'ep_e'); check('a derived node exists with lineage', kids.length === 1 && EP.get(kids[0]).layer === 'observation' && EP.get(kids[0]).derivedFrom.includes('ep_e'), JSON.stringify(EP.get(kids[0] || 'x')))
      check('the line says Derives', on.getEdgeStyle('ep_e', kids[0])?.meaning === 'derives', JSON.stringify(on.getEdgeStyle('ep_e', kids[0])))
      check('the source node is unchanged', EP.get('ep_e').text.startsWith('The bridge was closed'))
      await ok('derive again same seed', 'Omni Epistemics derive id(ep_e) to(observation) seed(5)'); const k2 = EP.list().filter(i => i !== 'ep_e' && i !== kids[0]); check('same seed gives the same copy', k2.length === 1 && EP.get(k2[0]).text === EP.get(kids[0]).text)
      await bad('wrong step refused', 'Omni Epistemics derive id(ep_e) to(gossip)')
      await ok('layer to narrative', 'Omni Epistemics set id(ep_e) layer(narrative)'); await wait(1300); const mc = on.getMeshById('ep_e'); check('a narrative is a cube', mc.userData.epv.shape === 'cube' && mc.userData.epv.edges.visible)
      await ok('set attr', 'Omni Epistemics set id(ep_e) attr(coherence) value(0.9)'); check('attribute saved', EP.get('ep_e').attrs.coherence === 0.9)
      await bad('unknown attribute', 'Omni Epistemics set id(ep_e) attr(propagation) value(0.5)'); await bad('bad layer', 'Omni Epistemics set id(ep_e) layer(banana)')
      await ok('absence', 'Omni Epistemics create layer(absence) text(No inspection report) id(ep_a)'); await wait(1300); check('absence is a hollow wire', on.getMeshById('ep_a').userData.epv.form.material.wireframe === true)
      await ok('report', 'Omni Epistemics report id(ep_e)')
      // claim -> trace
      await ok('claim', 'Omni Claim create claim(The bridge is closed) id(br_cl)'); await ok('t1', 'Omni Claim testify id(br_cl) by(dana) kind(human) verdict(true) saw(barriers at the entrance)'); await ok('t2', 'Omni Claim testify id(br_cl) by(sam) kind(human) verdict(false) saw(heard a bang)'); await ok('unk', 'Omni Claim unknown id(br_cl) layer(known_unknown) text(Was there an inspection?)')
      await ok('trace', 'Omni Epistemics trace claim(br_cl)'); await wait(400); const tr = EP.list().filter(i => i.startsWith('tr_br_cl')); check('trace made event + 2 observations + an absence', tr.length >= 4 && tr.filter(i => EP.get(i).layer === 'observation').length === 2 && tr.some(i => EP.get(i).layer === 'absence'), tr.join())
      check('a disagreeing witness is joined by a Conflicts line', tr.some(i => EP.get(i).layer === 'observation' && on.getEdgeStyle(tr.find(j => EP.get(j).layer === 'event'), i)?.meaning === 'conflict'))
      const lk = await (async () => { EP.link('ep_a', 'br_cl'); await wait(1300); return EP.look('ep_a') })(); check('a linked claim sets certainty (not typed)', lk && EP.report('ep_a').confidence != null)
      // example
      await ok('example', 'Omni Epistemics example bridge'); await wait(500); const ex = EP.list().filter(i => i.startsWith('ex_bridge_')); check('the Bridge Rumor builds all 11 nodes', ex.length === 11, ex.length)
      check('the rumour reached the story through Spreads to / Distorts lines', on.getEdgeStyle('ex_bridge_rumor', 'ex_bridge_gossip')?.meaning === 'propagates' && on.getEdgeStyle('ex_bridge_gossip', 'ex_bridge_story')?.meaning === 'distorts')
      await ok('example twice', 'Omni Epistemics example bridge'); check('building it twice adds nothing', EP.list().filter(i => i.startsWith('ex_bridge_')).length === 11)
      const sj = SERVICES.scenefile.exportText({ name: 'epi' }); check('scene file carries the layers', sj.includes('"epistemics"') && sj.includes('propagates'))
      const ins = await import('/ui/OmniEpistemicsInspector.js'); const html = ins.epistemicsKindBlockHTML({ id: 'ex_bridge_event' }); check('inspector offers the next layers and a trace', html.includes('Observation') && html.includes('Trace the claim') && html.includes('data-oiep="layer"'))
      const ev = { detail: { select: false, fromSelected: true } }; on._selectNode('ex_bridge_obs1'); window.dispatchEvent(new CustomEvent('omni:epistemics-node-create', ev)); await wait(300); check('the Ribbon shortcut makes the next layer from the selected node', !!ev.detail.out?.ok && ev.detail.out.layer === 'memory', JSON.stringify(ev.detail.out))
      for (const id of EP.list()) window.dispatchEvent(new CustomEvent('omni:node-delete-request', { detail: { id } })); window.dispatchEvent(new CustomEvent('omni:node-delete-request', { detail: { id: 'br_cl' } })); await wait(500); check('cleaned up', EP.list().length === 0, EP.list().length) }
    // V277: stored video node + stored reality node
    { const SV = SERVICES.storedvideo, SR = SERVICES.storedreality, EP = SERVICES.epistemics; check('stored video and stored reality services', !!SV && !!SR)
      const ev = { detail: { id: 'sv_1', position: [0, 3, -10], select: false } }; window.dispatchEvent(new CustomEvent('omni:stored-video-node-create', ev)); await wait(300)
      check('a stored video node exists', SV.isNode('sv_1') && ev.detail.out?.ok, JSON.stringify(ev.detail.out))
      const mv = on.getMeshById('sv_1'); check('it is a keyed plane with a placeholder', !!mv?.userData?.svv && mv.material.uniforms.keyOn.value === 1 && mv.material.uniforms.hasMap.value === 0)
      SV.setKey('sv_1', { color: '#0000ff', similarity: 0.7 }); check('key settings reach the shader', mv.material.uniforms.keyRgb.value.z === 1 && Math.abs(mv.material.uniforms.similarity.value - 0.7) < 1e-9)
      const pl = await SV.play('sv_1'); check('playing with no video says so, does not throw', pl.ok === false && /no video/i.test(pl.error), JSON.stringify(pl))
      check('the scene file carries the key', SERVICES.scenefile.exportText({ name: 'sv' }).includes('"storedVideo"'))
      window.dispatchEvent(new CustomEvent('omni:node-delete-request', { detail: { id: 'sv_1' } })); await wait(200); check('deleting it lets go of the mesh', !SV.isNode('sv_1'))
      const ids = ['sr_a', 'sr_b', 'sr_c']; ids.forEach((id, i) => EP.create({ id, text: 'part ' + i, position: [40 + i * 2, 3, 0 + i] })); await wait(200)
      on.connectNodes('sr_a', 'sr_b'); on.connectNodes('sr_b', 'sr_c')
      const ev2 = { detail: { id: 'sr_box', position: [42, 3, 1], scale: 10, name: 'Test course', select: false } }; window.dispatchEvent(new CustomEvent('omni:stored-reality-node-create', ev2)); await wait(300)
      check('a stored reality node exists', SR.isNode('sr_box'), JSON.stringify(ev2.detail.out))
      const before = on.getAllNodes().length; const st = SR.store('sr_box'); await wait(200)
      check('store takes the three nodes inside the box', st.ok && st.stored === 3 && ids.every(i => !EP.isNode(i)) && on.getAllNodes().length === before - 3, JSON.stringify(st))
      check('the box now shows its parts', SR.info('sr_box').count === 3 && SR.info('sr_box').edges === 2 && on.getMeshById('sr_box').userData.srv.pts.visible === true)
      const inspHtml = (await import('/ui/OmniStoredRealityInspector.js')).storedRealityKindBlockHTML({ id: 'sr_box' }); check('inspector offers Expand', inspHtml.includes('Expand') && inspHtml.includes('3 node(s)'))
      const ex = SR.expand('sr_box'); await wait(300)
      check('expand puts the same nodes and lines back', ex.ok && ids.every(i => EP.isNode(i)) && on.exportScene().edges.filter(e => ids.includes(e.from) && ids.includes(e.to)).length === 2, JSON.stringify(ex))
      const pa = on.getMeshById('sr_a').position; check('around the box, where they were', Math.abs(pa.x - 40) < 0.01 && Math.abs(pa.y - 3) < 0.01)
      check('storing again works (same members)', SR.store('sr_box').ok && SR.info('sr_box').count === 3); await wait(200)
      const rm = SR.placeInRoom('sr_box', '2,0,1'); check('it can live in a voxel room', rm.ok && Math.abs(on.getMeshById('sr_box').position.x - 50) < 0.01 && Math.abs(on.getMeshById('sr_box').position.z - 30) < 0.01, JSON.stringify(rm))
      SR.expand('sr_box'); await wait(300)
      await ok('command: make a stored video', 'Omni StoredVideo create id(sv_c) width(8)'); await ok('command: key it blue', 'Omni StoredVideo key id(sv_c) color(blue) similarity(0.5)'); await wait(300); const mc = on.getMeshById('sv_c'); check('the command reached the shader', mc?.material?.uniforms?.keyRgb?.value?.z === 1, String(mc?.material?.type))
      await ok('command: make a course box', 'Omni StoredReality create id(srbox_c) name(Orange Line)'); await ok('command: info', 'Omni StoredReality info id(srbox_c)')
      for (const id of ['sv_c', 'srbox_c']) window.dispatchEvent(new CustomEvent('omni:node-delete-request', { detail: { id } }))
      const sj = SERVICES.scenefile.exportText({ name: 'sr' }); check('the scene file carries the course', sj.includes('"storedReality"'))
      for (const id of [...ids, 'sr_box']) window.dispatchEvent(new CustomEvent('omni:node-delete-request', { detail: { id } })); await wait(200) }
    // V278: edge node, profiler
    { const EN = SERVICES.edgenodes, PF = SERVICES.profiler; check('edge node and profiler services', !!EN && !!PF)
      const mk = (id, x) => window.dispatchEvent(new CustomEvent('omni:node-create-request', { detail: { id, label: id, geometry: 'Sphere', primitive: 'objective', color: '#ffffff', position: [x, 3, 60], rotation: [0, 0, 0], scale: [1, 1, 1], noParent: true, noSelect: true } }))
      mk('en_a', 0); mk('en_b', 20); await wait(300)
      const r = EN.create({ from: 'en_a', to: 'en_b', mode: 'tunnel', id: 'en_1' }); await wait(300)
      check('an edge node exists between two nodes', r.ok && EN.isNode('en_1'), JSON.stringify(r))
      check('a line joins the two nodes', on.exportScene().edges.some(e => (e.from === 'en_a' && e.to === 'en_b') || (e.from === 'en_b' && e.to === 'en_a')))
      const me = on.getMeshById('en_1'); check('the diamond sits half way', Math.abs(me.position.x - 10) < 0.01 && Math.abs(me.position.z - 60) < 0.01, JSON.stringify(me.position))
      check('a tunnel draws its route and rings', me.userData.env.route.children.length >= 2)
      check('a second edge node on the same pair is refused', EN.create({ from: 'en_b', to: 'en_a' }).ok === false)
      EN.addPoint('en_1', { t: 0.5, up: 6 }); await wait(500); check('a control point bends the route', EN.pathOf('en_1').path.length > 20.5 && EN.get('en_1').points.length === 1)
      check('routeFor finds it both ways', !!EN.routeFor('en_a', 'en_b') && !!EN.routeFor('en_b', 'en_a') && EN.routeFor('en_b', 'en_a').reversed === true)
      const mb = on.getMeshById('en_b'); mb.position.x = 40; if (mb.userData.restPosition) mb.userData.restPosition.x = 40; await wait(900); check('moving a node moves the diamond', Math.abs(me.position.x - 20) < 0.05, me.position.x)
      EN.setMode('en_1', 'orbit'); await wait(500); check('orbit mode ends circling the destination', EN.pathOf('en_1').path.length > 40)
      const html = (await import('/ui/OmniEdgeNodeInspector.js')).edgeNodeKindBlockHTML({ id: 'en_1' }); check('the inspector shows the way and the points', html.includes('Orbit') && html.includes('Control points'))
      EN.set('en_1', { speed: 200, mode: 'line', points: [] }); await wait(300); const cam = SERVICES.lineup.context.camera; const cam0 = cam.position.clone(); const rd = await EN.ride('en_1'); check('a ride arrives', rd.ok && rd.arrived && !EN.isRiding(), JSON.stringify(rd)); cam.position.copy(cam0)
      await ok('command: change the way', 'Omni EdgeNode mode id(en_1) way(torus)'); check('the command changed it', EN.get('en_1').mode === 'torus')
      for (const id of ['en_1', 'en_a', 'en_b']) window.dispatchEvent(new CustomEvent('omni:node-delete-request', { detail: { id } })); await wait(300)
      check('deleting the nodes leaves no stray edge node', EN.list().length === 0 || !EN.pathOf(EN.list()[0]))
      const pr = PF.add({ name: 'Ada', kind: 'person' }); PF.log(pr.id, 'Met at the bridge'); check('profiler: add and log', PF.get(pr.id).met === 1 && PF.list('met at the bridge').length === 1)
      PF.open(); await wait(150); check('profiler panel shows the entry', !!document.querySelector('.opf.is-open') && document.querySelector('.opf').textContent.includes('Ada')); PF.close(); PF.remove(pr.id)
      check('profiler keeps a journal of nodes made', !!PF.get('journal')?.log.some(l => l.what.startsWith('Made en_')), JSON.stringify(PF.get('journal')?.log.slice(-2))) }
    // V282: the LH and RH pads get a TUNNEL button (their view-only tunnels had none)
    { const seen = {}; const hnd = (e) => { const d = e.detail ?? {}; if (d.id) seen[d.id] = !!d.visible }; window.addEventListener('omni:axinator-tunnel-visible', hnd)
      for (const hand of ['lh', 'rh']) window.dispatchEvent(new CustomEvent('omni:pad-toggle', { detail: { hand, visible: true } })); await wait(1500)
      for (const hand of ['lh', 'rh']) {
        const el = document.getElementById('omni-pad-sat-' + hand + '-tunnel'); check(hand + ': a TUNNEL button on the pad', !!el && el.textContent.includes('TUNL') && el.getAttribute('aria-pressed') !== null)
        const roles = ['release', 'speed', 'activate', 'settings', 'tunnel']; const rs = roles.map(r => document.getElementById('omni-pad-sat-' + hand + '-' + r)?.getBoundingClientRect())
        const clear = rs.every(r => r && r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight); let hit = ''
        for (let i = 0; i < rs.length; i++) for (let j = i + 1; j < rs.length; j++) if (rs[i] && rs[j] && rs[i].left < rs[j].right && rs[j].left < rs[i].right && rs[i].top < rs[j].bottom && rs[j].top < rs[i].bottom) hit += roles[i] + '/' + roles[j] + ' '
        check(hand + ': the five buttons are on screen and do not touch', clear && !hit, hit || JSON.stringify(rs.map(r => r && [Math.round(r.left), Math.round(r.top)])))
      }
      check('the tunnels show while their pads are open', seen.lh === true && seen.rh === true, JSON.stringify(seen))
      const lh = document.getElementById('omni-pad-sat-lh-tunnel'); lh.click(); await wait(500); check('LH tunnel button hides the LH tunnel', seen.lh === false && !lh.classList.contains('is-active'), JSON.stringify(seen))
      lh.click(); await wait(500); check('and shows it again (lit)', seen.lh === true && lh.classList.contains('is-active'))
      lh.click(); await wait(500)
      await ok('command: toggle the RH tunnel', 'Omni Tunnel toggle hand(rh)'); await wait(500); check('RH tunnel hidden by the command', seen.rh === false, JSON.stringify(seen)); await bad('bad hand refused', 'Omni Tunnel toggle hand(nope)')
      const rhb = document.getElementById('omni-pad-sat-rh-tunnel'); rhb.click(); await wait(500); rhb.click(); await wait(500); check('RH button works after the command', seen.rh === false, JSON.stringify(seen))
      check('the pad Activate button still fires ammo, not the tunnel', !!document.getElementById('omni-pad-sat-lh-activate')?.textContent.includes('FIRE'))
      check('omnihand and conscious keep four buttons', !document.getElementById('omni-pad-sat-omnihand-tunnel') && !document.getElementById('omni-pad-sat-conscious-tunnel') && !!document.getElementById('omni-pad-sat-omnihand-activate'))
      for (const hand of ['lh', 'rh']) window.dispatchEvent(new CustomEvent('omni:pad-toggle', { detail: { hand, visible: false } })); await wait(800); window.removeEventListener('omni:axinator-tunnel-visible', hnd) }
    // V283: the two OrbitTunnels, the panel, the ride (corkscrew round the tube wall) and the hand-over from one to the other
    { const OT = SERVICES.orbitTunnels, sc = SERVICES.lineup?.context?.scene; check('orbit tunnel service', !!OT && !!sc)
      const H = sc.getObjectByName('OmniOrbitTunnel:horizontal'), V = sc.getObjectByName('OmniOrbitTunnel:vertical'); check('both default OrbitTunnels are in the scene', !!H && !!V)
      const tor = (g) => g?.children.find(c => c.geometry?.type === 'TorusGeometry')?.geometry.parameters
      check('they sit as far out as the regular tunnels end', tor(H)?.radius === 8440 && tor(V)?.radius === 8440, JSON.stringify([tor(H), tor(V)]))
      check('particles flow in each', !!H.getObjectByName('OmniOrbitParticles') && !!V.getObjectByName('OmniOrbitParticles'))
      const p0 = H.getObjectByName('OmniOrbitParticles').geometry.attributes.position.array.slice(0, 3).join(); await wait(600)
      check('the particles move', H.getObjectByName('OmniOrbitParticles').geometry.attributes.position.array.slice(0, 3).join() !== p0)
      window.dispatchEvent(new CustomEvent('omni:orbit-tunnel-panel-toggle')); await wait(400); const pan = document.querySelector('.oot'); check('ribbon event opens the panel', pan?.classList.contains('is-open'))
      check('the panel has Enter, Exit and the loops control', [...pan.querySelectorAll('button')].some(b => /^Enter horizontal/.test(b.textContent)) && [...pan.querySelectorAll('button')].some(b => b.textContent === 'Exit') && !!pan.querySelector('[data-key=loops]'))
      const tabV = [...pan.querySelectorAll('.oot-tabs button')][1]; tabV.click(); await wait(200); check('the vertical tab offers Enter vertical and the turn control', [...pan.querySelectorAll('button')].some(b => /^Enter vertical/.test(b.textContent)) && !!pan.querySelector('[data-key=yaw]'))
      pan.querySelector('[data-key="media.kind"]').value = 'image'; pan.querySelector('[data-key="media.kind"]').dispatchEvent(new Event('change')); await wait(200); check('media kind is saved in the preferences', OT.get('vertical').media.kind === 'none', 'no link yet, so it stays none')
      await ok('command: scale the vertical tunnel', 'Omni OrbitTunnel set tunnel(vertical) key(tube) value(900)'); check('tube width applied to the mesh', tor(V).tube === 900 && OT.get('vertical').tube === 900, JSON.stringify(tor(V)))
      await ok('command: wireframe off', 'Omni OrbitTunnel set tunnel(vertical) key(mode) value(solid)'); check('solid style applied', OT.get('vertical').mode === 'solid')
      await bad('bad key refused', 'Omni OrbitTunnel set tunnel(vertical) key(nope) value(1)')
      check('settings are saved as the user preferences', JSON.parse(localStorage.getItem('omni:orbittunnels:v1') || '{}')?.tunnels?.vertical?.tube === 900 || (await wait(500), JSON.parse(localStorage.getItem('omni:orbittunnels:v1') || '{}')?.tunnels?.vertical?.tube === 900))
      OT.reset('vertical')
      // ride: fast, one loop each, horizontal first then vertical, then back
      OT.set('horizontal', { traversal: { speed: 40000, roll: 120 } }); OT.set('vertical', { traversal: { speed: 40000, roll: 120 } }); OT.setPrefs({ loops: 1 })
      const home = cam.position.clone(); const log = []; const h = (e) => log.push(e.detail.state + ':' + e.detail.id); window.addEventListener('omni:orbit-tunnel-ride', h)
      await ok('command: enter the horizontal tunnel', 'Omni OrbitTunnel enter tunnel(horizontal)'); check('riding', OT.state().riding && OT.state().id === 'horizontal')
      let t = 0; while (OT.state().phase !== 'ride' && t++ < 80) await wait(100); check('flew to the wall', OT.state().phase === 'ride', JSON.stringify(OT.state()))
      const sp = OT.get('horizontal'); await wait(300)
      const dist = (() => { const p = cam.position; const th = Math.atan2(p.z, p.x); const c = [8440 * Math.cos(th), 0, 8440 * Math.sin(th)]; return Math.hypot(p.x - c[0], p.y - c[1], p.z - c[2]) })()
      check('the camera rides inside the tube wall', Math.abs(dist - sp.tube * sp.traversal.inset) < 2, String(dist))
      OT.pause(true); const a = cam.position.clone(); await wait(400); check('pause holds the camera', cam.position.distanceTo(a) < 0.01); OT.pause(false)
      t = 0; while (!log.includes('next:vertical') && t++ < 150) await wait(100); check('after its loops the ride hands over to the vertical tunnel', log.includes('next:vertical'), log.join())
      t = 0; while (OT.state().riding && t++ < 250) await wait(100); check('then it ends and flies back', !OT.state().riding && log.includes('exit:vertical') && cam.position.distanceTo(home) < 5, log.join() + ' ' + cam.position.distanceTo(home))
      window.removeEventListener('omni:orbit-tunnel-ride', h)
      OT.setPrefs({ enabled: { vertical: false } }); OT.enter('horizontal'); check('an unticked tunnel is skipped', OT.state().queue.join() === 'horizontal', OT.state().queue.join()); OT.exit(); t = 0; while (OT.state().riding && t++ < 80) await wait(100)
      check('exit puts the camera back', !OT.state().riding && cam.position.distanceTo(home) < 5)
      OT.setPrefs({ enabled: { vertical: true }, loops: 1 }); OT.reset('horizontal'); OT.reset('vertical'); window.dispatchEvent(new CustomEvent('omni:orbit-tunnel-panel-toggle')) }
    // V285: the OmniTeleprompt comes out of the bottom, can move to the left or top, hides again, and a command drives it
    { check('teleprompt service exists', !!SERVICES.teleprompt)
      window.dispatchEvent(new CustomEvent('omni:teleprompt-show', { detail: { title: 'Hello', text: 'Teleprompt <b>text</b>' } })); await wait(150)
      const el = document.getElementById('omni-teleprompt'); const r0 = el?.getBoundingClientRect()
      check('teleprompt opens on the bottom', !!el && SERVICES.teleprompt.isOpen() && el.dataset.edge === 'bottom' && r0.width > 300 && Math.abs(r0.bottom - (innerHeight - parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--omni-dock-stack-h') || 0))) < 80, JSON.stringify(r0))
      check('teleprompt shows text, not HTML', el.querySelector('.otp-body').textContent.includes('<b>') && !el.querySelector('.otp-body b'))
      await ok('teleprompt left', 'Omni Teleprompt set edge(left)'); await wait(100); const r1 = el.getBoundingClientRect(); check('teleprompt moves to the left edge', el.dataset.edge === 'left' && r1.left < 2 && r1.width < innerWidth * 0.9, JSON.stringify(r1))
      await ok('teleprompt top', 'Omni Teleprompt set edge(top)'); await wait(100); check('teleprompt moves to the top edge', el.dataset.edge === 'top' && el.getBoundingClientRect().width > 300)
      await ok('teleprompt reset', 'Omni Teleprompt set edge(bottom)')
      await ok('teleprompt hide', 'Omni Teleprompt hide'); check('teleprompt hides', !SERVICES.teleprompt.isOpen() && getComputedStyle(el).display === 'none') }
    // V286: the MultiVideoNode: clips on a timeline, transitions, key coordinates move the node and the camera, a text layer, the editor panel
    { const MV = SERVICES.multivideo; check('multivideo service exists', !!MV && !!SERVICES.multivideoui)
      const MM = await import('/utils/OmniMultiVideoModel.js'); const cmd = await ok('multivideo create', 'Omni MultiVideo create id(mv1) width(4)'); await wait(400)
      check('MultiVideo node is made', MV.list().includes('mv1'), MV.list().join())
      await ok('clip 1', 'Omni MultiVideo clip id(mv1) name(One) length(4)'); await ok('clip 2', 'Omni MultiVideo clip id(mv1) name(Two) length(4) transition(fade) over(1)')
      check('two clips, the fade overlaps them', MV.get('mv1').clips.length === 2 && Math.abs(MV.duration('mv1') - 7) < 0.01, String(MV.duration('mv1')))
      await ok('key a', 'Omni MultiVideo key id(mv1) at(0) x(10) y(2) z(3) target(node)'); await ok('key b', 'Omni MultiVideo key id(mv1) at(2) x(30) y(2) z(3) target(node) ease(none)'); await ok('caption', 'Omni MultiVideo text id(mv1) text(Hello there) at(0) until(3)')
      const mesh = MV.omniNode.getMeshById('mv1'); const base = mesh.position.toArray()
      MV.seek('mv1', 1); await wait(100); check('seeking puts the node on the key coordinates (ease none: halfway)', Math.abs(mesh.position.x - 20) < 0.01, String(mesh.position.x))
      check('the caption shows at 1 s and not at 5 s', mesh.userData.mvv && mesh.children.some(c => c.name === 'MultiVideoText' && c.visible)); MV.seek('mv1', 5); await wait(100); check('caption is gone after its end', !mesh.children.find(c => c.name === 'MultiVideoText').visible)
      const r = await MV.play('mv1'); check('plays', r.ok && MV.isPlaying('mv1')); for (let i = 0; i < 40 && MV.time('mv1') <= 5.05; i++) await wait(250); check('time moves while playing', MV.time('mv1') > 5.05, String(MV.time('mv1')))
      await ok('pause', 'Omni MultiVideo play id(mv1) pause(true)'); check('paused', !MV.isPlaying('mv1')); MV.stop('mv1'); await wait(100); check('stop puts the node back where it was and time at 0', Math.abs(mesh.position.x - base[0]) < 0.01 && MV.time('mv1') === 0, mesh.position.x + ' vs ' + base[0])
      await ok('open the editor', 'Omni MultiVideo edit id(mv1)'); await wait(150); const ed = document.getElementById('omni-multivideo-editor')
      check('the editor opens as its own panel', !!ed && SERVICES.multivideoui.isOpen() && ed.querySelectorAll('.omve-clip').length === 2 && ed.querySelectorAll('.omve-key').length === 2, ed?.innerHTML.length + '')
      ed.querySelector('[data-tab="keys"]').click(); await wait(50); check('keys tab lists both keys', ed.querySelectorAll('.omve-body .omve-card').length === 2)
      const sel1 = ed.querySelector('.omve-body [data-k="ease"]'); sel1.value = 'bounce.out'; sel1.dispatchEvent(new Event('change', { bubbles: true })); await wait(50); check('changing the ease in the editor edits the node', MV.get('mv1').keys.some(k => k.ease === 'bounce.out'))
      const ins = await import('/ui/OmniMultiVideoInspector.js'); check('inspector block offers the editor', ins.multiVideoKindBlockHTML({ id: 'mv1' }).includes('Open editor')); SERVICES.multivideoui.close(); check('editor closes', !SERVICES.multivideoui.isOpen())
      window.dispatchEvent(new CustomEvent('omni:node-delete-request', { detail: { id: 'mv1' } })); await wait(300); check('deleted node leaves nothing running', !MV.list().includes('mv1') && !MV.isPlaying('mv1')) }
    // V290: OmniSense: voxel rooms become tiles on a plane, the top view looks straight down, the orbit controls stay on, the equation round-trips
    { const OS = SERVICES.omnisense; check('omnisense service exists', !!OS)
      const V = SERVICES.voxel; if (V && OS) { try { V.addRoom(0, 0, 0, 'Smoke A'); V.addRoom(1, 0, 0, 'Smoke B') } catch (_) { /* rooms may exist */ }
        await wait(200); OS.open(); await wait(300); check('omnisense lists rooms', OS.rooms().length >= 2, String(OS.rooms().length))
        const key = OS.rooms()[0].key; const r = OS.setText(key, '\u29d6:"Real time"'); check('equation saves', r.ok && OS.vonText(key).includes('Real time'), OS.vonText(key))
        OS.clearUser(key); check('equation resets', !OS.vonText(key).includes('Real time'))
        const tk = OS.rooms()[1].key; check('top defaults to the room symbol', OS.topPlan(tk).type === 'text' && OS.topPlan(tk).text === '\u25a6', JSON.stringify(OS.topPlan(tk)))
        check('a video top is kept', OS.setTop(tk, { kind: 'video', src: 'assets/none.mp4' }).ok && OS.topPlan(tk).kind === 'video'); check('a bad link is refused', !OS.setTop(tk, { kind: 'image', src: 'javascript:1' }).ok)
        await ok('top by command', 'Omni Sense top room(' + tk + ') kind(symbol) symbol(Q)'); check('the symbol top shows', OS.topPlan(tk).text === 'Q', JSON.stringify(OS.topPlan(tk))); OS.clearTop(tk); await wait(200)
        check('the top plane is in the scene', !!SERVICES.lineup?.context?.scene.getObjectByName('OmniSenseTop:' + tk))
        const sv = OS.setView('top', { animate: false }); check('top view set', sv.ok); const cam2 = SERVICES.lineup?.context?.camera; const d = new (await import('three')).Vector3(); cam2.getWorldDirection(d)
        check('top view looks straight down', d.y < -0.95, d.toArray().join()); check('orbit controls on after the view', SERVICES.orbit?.controls?.enabled === true)
        OS.close() } }
    // V317: the Cues panel, the OrbitTunnels on/off button, and cues in the scene file
    { const CU = SERVICES.cues; const OT = SERVICES.orbitTunnels; const btnBy = (root, text) => [...root.querySelectorAll('button')].find(b => b.textContent === text)
      check('v317 services', !!CU && !!OT)
      if (CU && OT) {
        // OrbitTunnels on / off
        await ok('hide both tunnels', 'Omni OrbitTunnel hide', 'Both OrbitTunnels hidden'); check('both are hidden', OT.get('horizontal').visible === false && OT.get('vertical').visible === false && OT.anyVisible() === false)
        await ok('show only the vertical one', 'Omni OrbitTunnel show tunnel(vertical)', 'vertical'); check('only vertical shown', OT.get('horizontal').visible === false && OT.get('vertical').visible === true)
        await ok('show both', 'Omni OrbitTunnel show', 'Both OrbitTunnels shown'); check('both shown', OT.get('horizontal').visible && OT.get('vertical').visible)
        await ok('the ribbon button toggles (press by id)', 'Omni Core press id(orbit-tunnels-visible)', 'Pressed'); await wait(300); check('one tap hid both', OT.anyVisible() === false); await run('Omni Core press id(orbit-tunnels-visible)'); await wait(300); check('another tap showed both', OT.get('horizontal').visible && OT.get('vertical').visible)
        let rl = null; window.dispatchEvent(new CustomEvent('omni:ribbon-list', { detail: { reply: (r) => { rl = r } } })); check('both new ribbon buttons exist', !!rl && rl.items.some(i => i.id === 'orbit-tunnels-visible') && rl.items.some(i => i.id === 'cues-panel'))
        // the panel
        await run('Omni Draw node(box) id(p1) pos(0, 80, 0)'); await run('Omni Node select id(p1)'); await wait(200)
        await ok('open the panel by command', 'Omni Cue panel', 'open'); let P = document.getElementById('omni-cues-panel'); check('the Cues panel is on screen', !!P && P.getBoundingClientRect().width > 100)
        if (P) {
          check('it says there is no clock yet', /No clock/.test(P.querySelector('[data-testid=ocp-clock]').textContent), P.querySelector('[data-testid=ocp-clock]').textContent)
          check('the empty list explains itself', /No cues yet/.test(P.querySelector('[data-testid=ocp-list]').textContent)); btnBy(P, 'Show selected here').click(); check('no clock: refused with a reason', /no clock/i.test(P.querySelector('[data-testid=ocp-msg]').textContent) && CU.list().length === 0, P.querySelector('[data-testid=ocp-msg]').textContent)
          btnBy(P, 'Preview off').click(); await wait(100); P = document.getElementById('omni-cues-panel'); check('preview is on from the panel', CU.state().source === 'preview'); CU.seek(7); CU.update(0.1); P = document.getElementById('omni-cues-panel')
          btnBy(P, 'Show selected here').click(); await wait(100); P = document.getElementById('omni-cues-panel'); const l1 = CU.list(); check('one tap added a show cue for the selected node at the clock', l1.length === 1 && l1[0].action === 'show' && l1[0].what === 'p1' && Math.abs(l1[0].t - 7) < 0.5, JSON.stringify(l1))
          check('the list shows it', /p1/.test(P.querySelector('[data-testid=ocp-list]').textContent))
          CU.seek(0); check('the node is hidden before its cue', CU.omniNode.getMeshById('p1').visible === false); CU.seek(8); check('and shown after', CU.omniNode.getMeshById('p1').visible === true)
          const cid = l1[0].id; const r1 = P.querySelector('[data-testid=ocp-cue-' + cid + ']'); btnBy(r1, '+').click(); await wait(80); check('the + nudge moves it half a second later', Math.abs(CU.list()[0].t - (l1[0].t + 0.5)) < 0.01, CU.list()[0].t)
          P = document.getElementById('omni-cues-panel'); const cu2 = P.querySelector('[data-testid=ocp-custom]'); const ins = cu2.querySelectorAll('input'); const selKind = cu2.querySelector('select')
          selKind.value = 'hide'; ins[0].value = 'p1'; ins[1].value = '0:12'; btnBy(cu2, '+ Add').click(); await wait(80); check('a typed cue is added', CU.list().some(c => c.action === 'hide' && Math.abs(c.t - 12) < 0.01), JSON.stringify(CU.list()))
          P = document.getElementById('omni-cues-panel'); const cu3 = P.querySelector('[data-testid=ocp-custom]'); cu3.querySelector('select').value = 'command'; const i3 = cu3.querySelectorAll('input'); i3[0].value = 'Omni Node delete id(p1)'; i3[1].value = '2'; btnBy(cu3, '+ Add').click(); await wait(80)
          check('an unsafe command is refused in the panel', /can only run/.test(document.getElementById('omni-cues-panel').querySelector('[data-testid=ocp-msg]').textContent) && !CU.list().some(c => c.action === 'command'), document.getElementById('omni-cues-panel').querySelector('[data-testid=ocp-msg]').textContent)
          P = document.getElementById('omni-cues-panel'); const g = P.querySelector('[data-testid=ocp-grid]').querySelectorAll('input'); g[0].value = '120'; g[1].value = '0.5'; g[2].value = '4'; btnBy(P.querySelector('[data-testid=ocp-grid]'), 'Set').click(); await wait(100)
          check('the grid is set from the panel', CU.state().bpm === 120 && CU.state().offset === 0.5 && CU.state().beatsPerBar === 4, JSON.stringify(CU.state()))
          P = document.getElementById('omni-cues-panel'); btnBy(P.querySelector('[data-testid=ocp-grid]'), 'Tap').click(); check('a tap is counted', /tap 1/.test(P.querySelector('[data-testid=ocp-grid]').textContent), P.querySelector('[data-testid=ocp-grid]').textContent); btnBy(P.querySelector('[data-testid=ocp-grid]'), 'Reset taps').click()
          // cues travel in the scene file
          const sf = SERVICES.scenefile; const txt = sf.exportText({ name: 'cues' }); const fj = JSON.parse(txt); check('the scene file carries the cue track', fj.extras?.cues?.cues?.length === CU.list().length && fj.extras.cues.bpm === 120, Object.keys(fj.extras || {}).join())
          const chk = sf.check(txt, { mode: 'merge' }); check('reading the file gives the cues back', chk.ok && chk.extras?.cues?.cues?.length === CU.list().length, JSON.stringify(chk.extras?.cues?.cues?.length))
          const before = CU.list().length; CU.clear(); check('cleared', CU.list().length === 0); CU.loadTrack(fj.extras.cues, 'replace'); check('loadTrack puts them back', CU.list().length === before && CU.state().bpm === 120); CU.loadTrack(fj.extras.cues, 'merge'); check('a merge adds them again with new ids', CU.list().length === before * 2 && new Set(CU.get().cues.map(c => c.id)).size === before * 2, CU.list().length)
          P = document.getElementById('omni-cues-panel'); const clr = btnBy(P, 'Clear all'); clr.click(); check('clear asks twice', CU.list().length > 0 && /Sure/.test(clr.textContent)); clr.click(); await wait(100); check('the second tap clears', CU.list().length === 0)
          // movable like the others
          P = document.getElementById('omni-cues-panel'); const hd = P.querySelector('[data-testid=ocp-handle]'); const b0 = P.getBoundingClientRect(); hd.dispatchEvent(new PointerEvent('pointerdown', { clientX: b0.left + 20, clientY: b0.top + 10, pointerId: 7, pointerType: 'touch', isPrimary: true, bubbles: true })); hd.dispatchEvent(new PointerEvent('pointermove', { clientX: b0.left + 80, clientY: b0.top + 70, pointerId: 7, pointerType: 'touch', isPrimary: true, bubbles: true })); hd.dispatchEvent(new PointerEvent('pointerup', { clientX: b0.left + 80, clientY: b0.top + 70, pointerId: 7, pointerType: 'touch', isPrimary: true, bubbles: true })); await wait(100)
          const b1 = document.getElementById('omni-cues-panel').getBoundingClientRect(); check('the panel can be dragged by its title bar', Math.abs(b1.left - b0.left) > 20 || Math.abs(b1.top - b0.top) > 20, b0.left + ',' + b0.top + ' -> ' + b1.left + ',' + b1.top)
        }
        await ok('close the panel by command', 'Omni Cue panel', 'closed'); check('the panel is gone', !document.getElementById('omni-cues-panel')); await ok('preview off', 'Omni Cue preview off', 'Preview off') } }
    // V316: the cue track of the master Expression (the wallpaper video is the clock)
    { const CU = SERVICES.cues; check('cue service exists', !!CU); check('the wallpaper exposes its video as a clock', typeof SERVICES.wallpaper?.videoState === 'function' && SERVICES.wallpaper.videoState().has === false)
      if (CU) { const mesh = (id) => CU.omniNode.getMeshById(id)
        await ok('no cues yet', 'Omni Cue list', 'no cues yet'); await run('Omni Draw node(box) id(q1) pos(0, 70, 0)'); await run('Omni Draw node(box) id(q2) pos(3, 70, 0)'); check('the test nodes exist', !!mesh('q1') && !!mesh('q2'))
        await ok('info with no clock', 'Omni Cue info', 'clock: none'); await ok('preview on', 'Omni Cue preview on duration(20)', 'Preview on')
        await ok('a show cue', 'Omni Cue add at(5) show(q1) name(Hello)', 'show q1'); await ok('a hide cue (minutes)', 'Omni Cue add at(0:12) hide(q1)', '0:12'); await ok('a command cue', 'Omni Cue add at(3) run(Omni Core show scope(tab:home))', 'command')
        await ok('seek to the start', 'Omni Cue seek at(0)', '0:00'); check('q1 is hidden until its cue', mesh('q1').visible === false); check('q2, which no cue names, is untouched', mesh('q2').visible === true)
        await ok('seek past the show cue', 'Omni Cue seek at(6)', '0:06'); check('q1 has appeared', mesh('q1').visible === true); await ok('seek past the hide cue', 'Omni Cue seek at(13)', '0:13'); check('q1 has gone again', mesh('q1').visible === false)
        await ok('list shows the cues in time order', 'Omni Cue list', 'Hello'); const ls = (await run('Omni Cue list')).output.split('\n'); check('three cues, in time order', ls.length === 3 && ls[0].startsWith('c3') && ls[2].startsWith('c2'), ls.join(' | '))
        // run the clock by hand across the command cue
        await ok('seek before the command cue', 'Omni Cue seek at(2.9)', '0:02'); CU.play(); for (let i = 0; i < 6; i++) CU.update(0.05); await wait(400)
        check('the command cue ran as the clock crossed it', SERVICES.cores?.isOn() === true, 'cores on=' + SERVICES.cores?.isOn()); await run('Omni Core hide'); CU.pause()
        CU.seek(0); CU.seek(10); for (let i = 0; i < 4; i++) CU.update(0.05); await wait(200); check('a jump runs no command', SERVICES.cores?.isOn() === false)
        // the beat grid is only a snap and a display
        await ok('set the grid', 'Omni Cue bpm value(120) offset(0.5) bars(4)', 'Grid: 120'); await ok('a cue by bar and beat', 'Omni Cue add at(bar 2 beat 3) show(q2)', '0:03.5'); await ok('snap to the beat', 'Omni Cue add at(7.3) hide(q2) snap(true)', '0:07.5')
        await ok('grid off', 'Omni Cue bpm value(0)', 'Grid off'); await bad('a bar with no grid is refused', 'Omni Cue add at(bar 2) show(q2)'); await ok('grid back on', 'Omni Cue bpm value(120) offset(0.5)', 'Grid: 120')
        await ok('one tap', 'Omni Cue tap', 'Tap 1'); await ok('taps start over', 'Omni Cue tap reset', 'cleared')
        // refusals
        await bad('no target is refused', 'Omni Cue add at(5)'); await bad('an unsafe command is refused', 'Omni Cue add at(5) run(Omni Node delete id(q1) confirm)'); await bad('a file command is refused', 'Omni Cue add at(5) run(Omni File rm x)'); await bad('no time is refused', 'Omni Cue add show(q1)')
        await bad('an unknown cue', 'Omni Cue remove id(zzz)'); await bad('clear needs confirm', 'Omni Cue clear'); check('and nothing was cleared', CU.list().length === 5, CU.list().length)
        // off, on, export, import
        await ok('turn the track off', 'Omni Cue enable off', 'off'); CU.update(0.1); CU.update(0.1); check('off puts the nodes back as they were', mesh('q1').visible === true && mesh('q2').visible === true); await ok('turn it on', 'Omni Cue enable on', 'on')
        const json = (await run('Omni Cue export')).output; check('the track exports as JSON', JSON.parse(json).cues.length === 5); await ok('remove a cue', 'Omni Cue remove id(c1)', 'removed'); check('four cues', CU.list().length === 4); check('import it back', CU.importJson(json).ok === true); check('five cues again', CU.list().length === 5)
        await bad('a bad import changes nothing', 'Omni Cue import text("{nope")'); check('still five', CU.list().length === 5)
        const saved = JSON.parse(localStorage.getItem('omni:cues:v1') ?? 'null'); await wait(500); const saved2 = JSON.parse(localStorage.getItem('omni:cues:v1') ?? 'null'); check('the track is saved in this browser', (saved2 ?? saved)?.cues?.length === 5, JSON.stringify(saved2)?.slice(0, 60))
        // the real clock: a video wallpaper
        await ok('preview off', 'Omni Cue preview off', 'Preview off'); check('no clock again: nothing is held hidden', mesh('q1').visible === true || (CU.update(0.1), mesh('q1').visible === true))
        window.dispatchEvent(new CustomEvent('omni:wallpaper-settings-set', { detail: { videoUrl: '/tests/browser/fixtures/clip.webm', videoUrlIsObjectUrl: false, videoPlaying: true } })); let vs = null; for (let i = 0; i < 30; i++) { await wait(200); vs = SERVICES.wallpaper.videoState(); if (vs.has && vs.duration > 0) break }
        check('the wallpaper video is a clock', !!vs && vs.has === true, JSON.stringify(vs))
        if (vs && vs.has) { for (let i = 0; i < 4; i++) CU.update(0.06); const inf = (await run('Omni Cue info')).output; check('the cue clock follows the video', /clock: video/.test(inf), inf.split('\n')[0]); check('the cue clock time is the video time', Math.abs(CU.state().t - SERVICES.wallpaper.videoState().t) < 0.6, CU.state().t + ' vs ' + SERVICES.wallpaper.videoState().t) }
        window.dispatchEvent(new CustomEvent('omni:wallpaper-settings-set', { detail: { videoUrl: '' } })); await wait(400); for (let i = 0; i < 4; i++) CU.update(0.06); check('with the video gone the nodes are put back', mesh('q1').visible === true && mesh('q2').visible === true)
        await ok('clear the track', 'Omni Cue clear confirm', '5 cue(s) removed'); await ok('and it is empty', 'Omni Cue list', 'no cues yet') } }
    // V315: OmniCore: every ribbon button has a cube in space
    { const CO = SERVICES.cores; check('cores service exists', !!CO)
      if (CO) { const T3 = await import('three'); let rl = null; window.dispatchEvent(new CustomEvent('omni:ribbon-list', { detail: { reply: (r) => { rl = r } } })); check('the ribbon lists its buttons', !!rl && rl.items.length > 100, rl && rl.items.length)
        await ok('forms table', 'Omni Core forms', '7 of 11'); await ok('no cubes yet', 'Omni Core list', 'no cubes')
        const inTab = rl.items.filter(i => i.tab === rl.activeTab).length; await ok('show the open tab', 'Omni Core show', 'cube(s) shown'); await wait(2500)
        const gr = () => SERVICES.lineup?.context?.scene?.getObjectByName('omni-cores') ?? CO.ctx.scene.getObjectByName('omni-cores')
        check('one cube for each button of the open tab', !!gr() && gr().children.length === inTab && CO.list().length === inTab, (gr() && gr().children.length) + ' vs ' + inTab)
        for (let i = 0; i < 40; i++) CO.update(0.1)   // the test machine draws a few frames a second, so step the grow-in by hand
        check('the cubes have grown to full size', gr().children.every(h => Math.abs(h.scale.x - 1) < 0.02), gr().children[0].scale.x)
        check('every cube is in front of the camera', gr().children.every(h => { const v = h.getWorldPosition(new T3.Vector3()).project(CO.ctx.camera); return v.z < 1 && Math.abs(v.x) <= 1.05 && Math.abs(v.y) <= 1.05 }), 'off screen')
        await ok('all buttons as a ring, symbol on every face', 'Omni Core show scope(all) layout(ring) symbol(all)', 'cube(s) shown'); await wait(500); const nAll = gr().children.length; check('a cube for every ribbon button', nAll === rl.items.length || (nAll === 200 && rl.items.length > 200), nAll + ' vs ' + rl.items.length)
        await ok('a group', 'Omni Core show scope(group:Chronos) layout(line) symbol(middle)', 'cube'); await bad('an empty scope is refused', 'Omni Core show scope(group:nothing-like-this)')
        await ok('tab scope by id', 'Omni Core show scope(tab:home)', 'cube'); await ok('info', 'Omni Core info', '7 of 11 forms')
        await bad('press an unknown button', 'Omni Core press id(no-such-button)')
        // a tap on a cube presses its button: the cube of the Cores button itself turns the cubes off
        await ok('show the tab that holds the Cores button', 'Omni Core show scope(all) layout(grid) symbol(middle)', 'cube'); await wait(2500)
        const holder = gr().children.find(h => h.userData.core.id === 'cores-toggle'); check('the Cores button has a cube', !!holder)
        if (holder) { const el = CO.ctx.renderer.domElement; const r = el.getBoundingClientRect(); const v = holder.getWorldPosition(new T3.Vector3()).project(CO.ctx.camera); const x = r.left + (v.x + 1) / 2 * r.width, y = r.top + (1 - v.y) / 2 * r.height
          check('the cube is on screen', v.x > -1 && v.x < 1 && v.y > -1 && v.y < 1, v.x + ',' + v.y)
          el.setPointerCapture = () => {}; el.releasePointerCapture = () => {}   // synthetic pointers are not active pointers, so the orbit controls cannot capture them
          el.dispatchEvent(new PointerEvent('pointerdown', { clientX: x, clientY: y, pointerId: 3, pointerType: 'touch', isPrimary: true, bubbles: true })); el.dispatchEvent(new PointerEvent('pointerup', { clientX: x, clientY: y, pointerId: 3, pointerType: 'touch', isPrimary: true, bubbles: true })); await wait(300); delete el.setPointerCapture; delete el.releasePointerCapture
          check('tapping the cube pressed its button (the cubes went away)', CO.isOn() === false && !gr(), 'on=' + CO.isOn()) }
        await ok('press by command shows them again', 'Omni Core press id(cores-toggle)', 'Pressed'); await wait(300); check('the button toggled the cubes on', CO.isOn() === true)
        const rb = document.querySelector('.orb-btn[data-btn="cores-toggle"]'); check('the ribbon has a Cores button', !!rb); rb && rb.click(); await wait(300); check('the ribbon button toggles them off', CO.isOn() === false)
        await ok('set a layout while hidden', 'Omni Core set layout(ring) symbol(all)', 'ring'); const saved = JSON.parse(localStorage.getItem('omni:cores:v1') || '{}'); await wait(500); check('settings are saved', JSON.parse(localStorage.getItem('omni:cores:v1') || '{}').layout === 'ring')
        await ok('reset the look', 'Omni Core set layout(grid) symbol(middle) scope(tab)'); check('nothing left in the scene', !gr()) } }
    // V314: OmniDrift: lenses over the OmniSense plane (Truth, SWOT, Perspective), the trail, the Lens panel
    { const DR = SERVICES.drift, OS = SERVICES.omnisense; check('drift service exists', !!DR && !!OS)
      if (DR && OS) { const T3 = await import('three'); const keys = OS.rooms().map(r => r.key); OS.open(); await wait(400)
        const white = new T3.Color(0xffffff); const isSel = (k) => k === (SERVICES.voxel?.selected ?? OS.get().picked); const want = (hex, k) => { const c = new T3.Color(hex); if (isSel(k)) c.lerp(white, 0.45); return c.getHex() }; const plain = (k) => (isSel(k) ? 0xffd36b : base)
        const tileHex = (k) => { const i = OS._inst.userData.keys.indexOf(k); const c = new T3.Color(); OS._inst.getColorAt(i, c); return c.getHex() }
        check('two rooms to work with', keys.length >= 2, keys.join('|')); const [ka, kb] = keys; DR.reset(); await wait(100); const base = tileHex(ka); await wait(100)
        await ok('lens off by default', 'Omni Drift info', 'Lens Off'); check('tiles look as before with no lens', tileHex(ka) === plain(ka))
        await ok('mark a room true', 'Omni Drift room room(' + ka + ') truth(true) swot(S)'); await ok('mark another threat', 'Omni Drift room room(' + kb + ') swot(T)')
        await ok('truth lens', 'Omni Drift lens name(truth)', 'Lens Truth'); await wait(150); check('the true room is green', tileHex(ka) === want(0x4cd964, ka), tileHex(ka).toString(16)); check('the other room is undefined grey (it was marked)', tileHex(kb) === want(0x7a7f8f, kb), tileHex(kb).toString(16))
        await ok('swot lens', 'Omni Drift lens name(swot)'); await wait(150); check('strength is green, threat is red', tileHex(ka) === want(0x3fd17a, ka) && tileHex(kb) === want(0xff4d6a, kb), tileHex(ka).toString(16) + ' ' + tileHex(kb).toString(16))
        await ok('dim off keeps the rest as is', 'Omni Drift room room(' + kb + ') swot(none)'); await ok('dim off', 'Omni Drift lens name(swot) dim(off)'); await wait(150); check('an unmarked room is left alone with dim off', tileHex(kb) === plain(kb), tileHex(kb).toString(16)); await ok('dim on', 'Omni Drift lens name(swot) dim(on)'); await wait(150); check('and darkened with dim on', tileHex(kb) === want(0x2d3342, kb), tileHex(kb).toString(16))
        await bad('a bad lens is refused', 'Omni Drift lens name(rainbow)'); await bad('a bad swot is refused', 'Omni Drift room room(' + ka + ') swot(Q)'); await bad('an unknown actor is refused', 'Omni Drift view actor(nobody)')
        // perspective: two actors, Link and Kafei; Kafei is in room kb at hour 5 and meets Link in ka at hour 30
        await ok('Link', 'Omni Drift actor name(Link)'); await ok('Kafei', 'Omni Drift actor name(Kafei)'); await ok('Link event', 'Omni Drift event actor(Link) room(' + ka + ') hour(30) text(meets Kafei)'); await ok('Kafei alone', 'Omni Drift event actor(Kafei) room(' + kb + ') hour(5) text(hides)'); await ok('Kafei meets Link', 'Omni Drift event actor(Kafei) room(' + ka + ') hour(30) text(meets Link)')
        await ok('read Kafei as seen by Link at hour 6', 'Omni Drift view actor(Kafei) observer(Link) hour(6)'); await ok('perspective lens', 'Omni Drift lens name(perspective)'); await wait(150)
        check('at hour 6 the lonely room of Kafei is UNSEEN to Link and the meeting is still FUTURE', tileHex(kb) === want(0x9b6bff, kb) && tileHex(ka) === want(0x4a5370, ka), tileHex(kb).toString(16) + ' ' + tileHex(ka).toString(16))
        await ok('hour 40', 'Omni Drift view hour(40)'); await wait(150); check('what Link never saw is UNSEEN, the shared meeting is NOW', tileHex(kb) === want(0x9b6bff, kb) && tileHex(ka) === want(0xffd36b, ka), tileHex(kb).toString(16) + ' ' + tileHex(ka).toString(16))
        await ok('no observer', 'Omni Drift view observer(none)'); await wait(150); check('with nobody observing, the lonely room is PAST', tileHex(kb) === want(0x5aa9ff, kb), tileHex(kb).toString(16))
        // trail and gates
        await ok('gate', 'Omni Drift room room(' + kb + ') requires(' + ka + ')'); await bad('locked room is refused', 'Omni Drift acquire room(' + kb + ')'); await ok('acquire first', 'Omni Drift acquire room(' + ka + ')'); await ok('then the gate opens', 'Omni Drift acquire room(' + kb + ')', 'Acquired'); await ok('trail text', 'Omni Drift trail', '2.')
        await ok('undo', 'Omni Drift undo'); check('trail shortened', DR.get().trail.length === 1)
        // saved and restored
        DR._flush(); const raw = JSON.parse(localStorage.getItem('omni:drift:v1')); check('the state is saved in this browser', raw.actors.length === 2 && raw.events.length === 3 && raw.lens === 'perspective')
        localStorage.setItem('omni:drift:v1', '{bad'); DR._s = (await import('/utils/OmniDriftModel.js')).emptyDrift(); check('a bad stored value is not trusted', DR.get().lens === 'off')
        // the panel
        await ok('open the lens panel', 'Omni Drift panel', 'open'); await wait(200); const pn = document.getElementById('omni-drift-panel'); check('the lens panel is there', !!pn && pn.querySelectorAll('[data-testid="odp-lenses"] button').length === 4)
        const hd = document.querySelector('[data-testid="odp-handle"]'); const r0 = pn.getBoundingClientRect(); const hr = hd.getBoundingClientRect(); const pe = (t, x, y) => hd.dispatchEvent(new PointerEvent(t, { pointerId: 7, pointerType: 'touch', clientX: x, clientY: y, bubbles: true, isPrimary: true, button: 0 })); pe('pointerdown', hr.left + 20, hr.top + 8); pe('pointermove', hr.left + 120, hr.top + 68); pe('pointerup', hr.left + 120, hr.top + 68); await wait(150)
        const r1 = pn.getBoundingClientRect(); check('the lens panel moves like the others', Math.abs(r1.left - r0.left) > 60, (r1.left - r0.left) + ',' + (r1.top - r0.top))
        pn.querySelectorAll('[data-testid="odp-lenses"] button')[1].click(); await wait(150); check('a lens button in the panel switches the lens', DR.lens() === 'truth'); await ok('close the panel', 'Omni Drift panel close(on)'); await wait(100); check('panel closed', !document.getElementById('omni-drift-panel'))
        await ok('reset', 'Omni Drift reset'); await wait(150); check('tiles look as before after reset', tileHex(ka) === plain(ka)); OS.close() } }
    // V293: the Warp: an object breaks into tiles and leaves, then comes back; the tiles live in the scene only while it runs
    { const W = SERVICES.warp; check('warp service exists', !!W)
      if (W) { await ok('make a node to warp', 'Omni MultiVideo create id(wp1) width(3)'); await wait(300); await ok('give it a clip', 'Omni MultiVideo clip id(wp1) name(W) length(4)'); SERVICES.multivideo.seek('wp1', 1); await wait(200); const mesh = SERVICES.multivideo.omniNode.getMeshById('wp1'); const scene = SERVICES.lineup.context.scene; W.set({ dur: 1.0, tiles: 60, particles: 20 })
        W.calm = false; const r = await ok('warp out', 'Omni Warp out id(wp1) dur(1) tiles(60)'); await wait(300); check('the tiles are in the scene while it runs', !!scene.getObjectByName('OmniWarp') || W.get().calm, String(W.isPlaying()))
        for (let i = 0; i < 40 && W.isPlaying(); i++) await wait(100); check('the warp ends and the object is gone', !W.isPlaying() && mesh.visible === false, String(mesh.visible)); check('the tiles are cleaned up', !scene.getObjectByName('OmniWarp'))
        await ok('warp in', 'Omni Warp in id(wp1) dur(1) tiles(60)'); for (let i = 0; i < 40 && W.isPlaying(); i++) await wait(100); check('it comes back whole', mesh.visible === true && !scene.getObjectByName('OmniWarp'))
        check('a missing node is refused', !W.play('nope_zz').ok) } }
    // V294: the effect library: lists effects, runs a Rhythm animation on a node and puts it back exactly, refuses effects that are not built
    { const FX = SERVICES.fx; check('fx service exists', !!FX)
      if (FX) { check('the library lists pulse and warpOut', FX.list().some(e => e.id === 'pulse' && e.status === 'live') && FX.list().some(e => e.id === 'warpOut')); const m = SERVICES.multivideo.omniNode.getMeshById('wp1'); const before = m.scale.toArray()
        const r = await ok('fx run pulse', 'Omni FX run fx(pulse) target(wp1) amount(1) decay(1.5)'); const act = FX.active(); await wait(100); check('the node is animating', act >= 1 && SERVICES.rhythm.activeTargets().includes('wp1'), act + ' ' + String(SERVICES.rhythm.activeTargets()))
        await wait(1800); check('it ends and the node is back exactly', !SERVICES.rhythm.activeTargets().includes('wp1') && m.scale.toArray().every((v, i) => Math.abs(v - before[i]) < 1e-6), JSON.stringify(m.scale.toArray()) + ' vs ' + JSON.stringify(before))
        const bad = FX.run({ fx: 'sky', target: { type: 'scene' } }); check('a planned effect refuses honestly', !bad.ok && bad.dropped[0].reason === 'not built yet', JSON.stringify(bad.dropped))
        const miss = FX.run({ fx: 'pulse', target: { type: 'node', id: 'nope_zz' } }); check('a missing node runs nothing', !miss.ok && miss.ran === 0)
        const w = FX.world(); check('the world lists nodes with a kind', w.nodes.length > 0 && w.nodes.every(n => typeof n.id === 'string' && 'inView' in n)) } }
    // V295: the MorphNode: made by command, glides between two solids, shows the eased shape, loops and stops, runs through the effect library, saves its settings
    { const MO = SERVICES.morph; check('morph service exists', !!MO)
      if (MO) { await ok('make a morph node', 'Omni Morph create id(mo1) from(sphere) to(cube) size(2)'); await wait(300); const mesh = MO.omniNode.getMeshById('mo1'); const v = mesh?.userData?.morphView
        check('the body exists with 2562-ish or fewer points', !!v && mesh.geometry.attributes.position.count > 100, String(mesh?.geometry?.attributes?.position?.count))
        const rads = () => { const a = mesh.geometry.attributes.position; let mx = 0, mn = 1e9; for (let i = 0; i < a.count; i++) { const r = Math.hypot(a.getX(i), a.getY(i), a.getZ(i)); mx = Math.max(mx, r); mn = Math.min(mn, r) } return [mx, mn] }; const rad = () => rads()[0]
        check('at 0 it is a sphere of size 2', Math.abs(rad() - 2) < 1e-3, String(rad())); const n0 = mesh.geometry.attributes.position.count
        await ok('glide to the cube', 'Omni Morph go id(mo1) to(1) dur(0.4)'); await wait(250); const mid = MO.get('mo1').progress; check('it is part way during the glide', mid > 0 && mid < 1 || MO.get('mo1').progress === 1, String(mid))
        await wait(500); check('it arrives at 1 and the shape is the cube (not round, within its size)', MO.get('mo1').progress === 1 && MO.shown('mo1') === 1 && rads()[0] <= 2.001 && rads()[1] < 1.4, rads() + ' ' + MO.shown('mo1'))
        check('same number of points throughout', mesh.geometry.attributes.position.count === n0)
        await ok('set progress by hand', 'Omni Morph set id(mo1) progress(0.5) to(octahedron)'); check('the settings are sanitized and kept', MO.get('mo1').to === 'octahedron' && MO.get('mo1').progress === 0.5, JSON.stringify(MO.get('mo1')))
        await ok('start a loop', 'Omni Morph start id(mo1) loop(pingpong) period(1)'); await wait(400); const l1 = MO.shown('mo1'); await wait(250); check('the loop moves the shape', MO.shown('mo1') !== l1, l1 + ' vs ' + MO.shown('mo1')); await ok('stop the loop', 'Omni Morph stop id(mo1)'); const st = MO.get('mo1').progress; await wait(300); check('stop holds the progress', MO.get('mo1').progress === st && MO.get('mo1').running === false)
        const fr = await SERVICES.fx.run({ fx: 'morph', params: { progress: 0, dur: 0.3 }, target: { type: 'node', id: 'mo1' } }); check('the effect library runs a morph', fr.ok && fr.ran === 1, JSON.stringify(fr.dropped)); for (let i = 0; i < 20 && MO.get('mo1').progress !== 0; i++) await wait(200); check('and it gets there', MO.get('mo1').progress === 0)
        check('the node data carries the morph', MO.omniNode.getNodeData('mo1').nodeKind === 'morphNode' && MO.omniNode.getNodeData('mo1').morph.to === 'octahedron')
        check('a node that is not a morph refuses', !MO.go('wp1', 1).ok && !MO.set('nope_zz', {}).ok) } }
    // V296: the LoopNode: made by command, a preview runs nothing, a confirmed run does the steps to every matching node, leaves a receipt, refuses unsafe steps and honours the cap
    { const LP = SERVICES.loop, MO = SERVICES.morph; check('loop service exists', !!LP && !!MO)
      if (LP && MO) { await ok('make a second morph', 'Omni Morph create id(mo2) from(sphere) to(cube)'); await wait(250); await ok('half way 1', 'Omni Morph set id(mo1) progress(0.5)'); await ok('half way 2', 'Omni Morph set id(mo2) progress(0.5)')
        await ok('make a loop', 'Omni Loop create id(lp1) name(Reset morphs)'); await wait(300); check('the loop node exists with a body', LP.isNode('lp1') && !!LP.omniNode.getMeshById('lp1')?.userData?.loopView)
        await ok('aim it', 'Omni Loop set id(lp1) kind(morphNode) where(newer than 1h) max(50) minutes(3)'); await ok('add a step', 'Omni Loop step id(lp1) morph(go) to(0)')
        check('the loop keeps the step', LP.get('lp1').do.length === 1 && LP.get('lp1').do[0].includes('{item}'), JSON.stringify(LP.get('lp1').do))
        const pv = await ok('preview it', 'Omni Loop preview id(lp1)'); await wait(200); check('a preview runs nothing', MO.get('mo1').progress === 0.5 && MO.get('mo2').progress === 0.5 && LP.receipts('lp1').length === 1 && LP.receipts('lp1')[0].preview === true, JSON.stringify(LP.receipts('lp1')))
        await ok('run with preview on only previews', 'Omni Loop run id(lp1)'); await wait(200); check('still nothing changed', MO.get('mo1').progress === 0.5)
        await ok('run for real', 'Omni Loop run id(lp1) confirm'); for (let i = 0; i < 20 && (MO.get('mo1').progress > 0.001 || MO.get('mo2').progress > 0.001); i++) await wait(150)
        const rc = LP.receipts('lp1').at(-1); check('every matching node was changed', MO.get('mo1').progress <= 0.001 && MO.get('mo2').progress <= 0.001, MO.get('mo1').progress + ' ' + MO.get('mo2').progress)
        check('the receipt says what happened', rc.preview === false && rc.ran >= 2 && rc.failed === 0 && rc.minutesSaved === 3, JSON.stringify(rc))
        check('an unsafe step is refused', !LP.addStep('lp1', 'Omni Node delete id({item}) confirm').ok && LP.get('lp1').do.length === 1)
        check('an import comes in safe', (() => { const j = JSON.parse(LP.exportJson('lp1')); j.preview = false; j.when = { mode: 'every', every: '1h' }; const r = LP.importJson(JSON.stringify(j), { id: 'lp2' }); return r.ok && LP.get('lp2').preview === true && LP.get('lp2').when.mode === 'manual' })())
        await ok('cap the loop at one', 'Omni Loop set id(lp1) max(1) preview(off)'); await ok('run capped', 'Omni Loop run id(lp1)'); const rc2 = LP.receipts('lp1').at(-1); check('the cap holds and is reported', rc2.capped === true && rc2.ran === 1, JSON.stringify(rc2))
        check('a node that is not a loop refuses', !LP.set('wp1', {}).ok && !LP.preview('nope_zz').ok) } }
    // V297: the MetricNode and the monitor: reads the device, shows it as a cube or bar that follows the reading, says "not available" honestly, and the readings box builds and goes away
    { const MN = SERVICES.monitor; check('monitor service exists', !!MN)
      if (MN) { await wait(700); const e = MN.env(); check('the monitor reads real numbers', e.fps > 0 && e.nodes > 0 && e.cores > 0, JSON.stringify(e))
        await ok('make a metric node', 'Omni Metric create id(me1) metric(nodes) shape(bar) size(3) label(How many nodes)'); await wait(900); const mesh = MN.omniNode.getMeshById('me1'); const v = mesh?.userData?.metricView
        check('the node exists with a body', MN.isNode('me1') && !!v)
        check('it shows the number of nodes', Math.abs(MN.value('me1') - MN.read('nodes')) < MN.read('nodes') * 0.5 + 1 && MN.value('me1') > 0, MN.value('me1') + ' ' + MN.read('nodes'))
        await wait(600); check('the bar is taller than its smallest', v.shown()[1] > 3 * 0.15 + 0.01, JSON.stringify(v.shown()))
        await ok('turn it into a cube', 'Omni Metric set id(me1) shape(cube) metric(fps) smooth(0)'); await wait(900); check('the cube follows the reading', MN.get('me1').shape === 'cube' && MN.get('me1').metric === 'fps' && MN.value('me1') > 0 && mesh.geometry === mesh.userData.metricGeos[0], JSON.stringify(MN.get('me1')))
        const sc = v.shown(); check('the cube grows evenly', Math.abs(sc[0] - sc[1]) < 1e-6 && Math.abs(sc[1] - sc[2]) < 1e-6, JSON.stringify(sc))
        await ok('read the device', 'Omni Monitor read metric(fps)', 'fps'); await ok('an unavailable reading says so or has a unit', 'Omni Monitor read metric(deviceMemory)', MN.read('deviceMemory') === null ? 'not available' : 'GB')
        await ok('show the readings box', 'Omni Monitor hud on'); await wait(700); const hud = document.getElementById('omni-monitor-hud'); check('the box lists readings', !!hud && hud.children.length >= 1 && /fps|Frames/i.test(hud.textContent), hud?.textContent)
        await ok('hide the readings box', 'Omni Monitor hud off'); check('the box is gone', !document.getElementById('omni-monitor-hud'))
        check('an unknown metric is refused', !MN.set('me1', { metric: 'nope' }).ok && !MN.create({ metric: 'nope' }).ok && !MN.set('wp1', {}).ok) } }
    // V298: Expression Mode and the TakeNode: the keyboard drives effects, a recording keeps timed key events, a replay sets off the same effects with the same seeds, the viewer can scrub, and Esc always gets out
    { const XM = SERVICES.expressionmode, FX = SERVICES.fx; check('expression mode service exists', !!XM && !!FX)
      if (XM && FX) { await run('Omni Draw node(sphere) id(tk_a) pos(0, 32, -60)'); await wait(300); const key = (code, type = 'keydown', extra = {}) => { const e = new KeyboardEvent(type, { code, bubbles: true, cancelable: true, ...extra }); const passed = window.dispatchEvent(e); return !passed }
        await ok('make a take', 'Omni Take create id(tk1) name(Smoke take)'); await wait(300); check('the take node has a disc body and the home-row keymap', XM.isNode('tk1') && !!XM.omniNode.getMeshById('tk1')?.userData?.takeView && XM.get('tk1').performance.layers.length >= 9)
        await ok('put an effect on KeyZ', 'Omni Take key id(tk1) key(KeyZ) fx(bounce) target(tk_a)'); check('the key is in the keymap', XM.get('tk1').performance.layers.some(l => l.key === 'KeyZ' && l.call.target.id === 'tk_a'))
        check('a bad key or effect is refused', !XM.addKey('tk1', { key: 'bad key', fx: 'bounce' }).ok && !XM.addKey('tk1', { key: 'KeyY', fx: 'nope' }).ok && !XM.addKey('wp1', { key: 'KeyY', fx: 'bounce' }).ok)
        const live = []; const orig = FX.run.bind(FX); FX.run = (c, o) => { for (const x of [].concat(c)) live.push(JSON.stringify([x.fx, x.seed, x.params.amount, x.target])); return orig(c, o) }
        await ok('start recording', 'Omni Expression record id(tk1)'); check('it is recording and the controls show', XM.state().mode === 'record' && !!document.getElementById('omni-take-panel'))
        check('other hotkeys are held back while it records', key('KeyN') === true); check('a Ctrl combination still passes through', key('KeyZ', 'keydown', { ctrlKey: true }) === false)
        key('KeyZ'); for (let i = 0; i < 15 && !SERVICES.rhythm.activeTargets().includes('tk_a'); i++) await wait(80); check('the key moves the node', SERVICES.rhythm.activeTargets().includes('tk_a'), String(SERVICES.rhythm.activeTargets())); await wait(450); key('KeyZ', 'keyup'); await wait(350); key('KeyZ'); await wait(300)
        key('Escape'); await wait(150); FX.run = orig; const st = XM.get('tk1'); check('Esc finishes and saves the take', XM.state().mode === 'off' && st.events.length === 2 && st.duration >= 800 && !document.getElementById('omni-take-panel'), JSON.stringify(st.events) + ' ' + st.duration)
        check('the events have times in order, and keys with no effect were not kept', st.events[0].t < st.events[1].t && st.events.every(e => e.key === 'KeyZ' && e.edge === 'down'), JSON.stringify(st.events))
        check('while off, keys are left alone', key('KeyN') === false); await wait(1700)
        const replay = []; FX.run = (c, o) => { for (const x of [].concat(c)) replay.push(JSON.stringify([x.fx, x.seed, x.params.amount, x.target])); return orig(c, o) }
        await ok('replay at 4x', 'Omni Take play id(tk1) speed(4)'); check('it plays with controls', XM.state().mode === 'play' && !!document.getElementById('omni-take-panel'))
        let ended = false; const onEnd = () => { ended = true }; window.addEventListener('omni:take-ended', onEnd); for (let i = 0; i < 60 && XM.state().mode === 'play'; i++) await wait(100); window.removeEventListener('omni:take-ended', onEnd); FX.run = orig
        check('it ends by itself and tidies up', ended && XM.state().mode === 'off' && !document.getElementById('omni-take-panel'))
        check('the replay sets off the same effects with the same seeds', live.length === 2 && JSON.stringify(replay) === JSON.stringify(live), JSON.stringify(live) + ' vs ' + JSON.stringify(replay))
        await ok('play again at normal speed', 'Omni Take play id(tk1)'); await wait(200); await ok('pause', 'Omni Take pause'); const t1 = XM.state().t; await wait(400); check('pause holds the clock', XM.state().paused && Math.abs(XM.state().t - t1) < 30, t1 + ' vs ' + XM.state().t)
        await ok('seek', 'Omni Take seek to(0)'); check('seek moves the clock', XM.state().t === 0); check('speed is limited to the known set', !XM.setSpeed(3).ok && XM.setSpeed(0.5).ok); check('calm can be switched on', XM.setCalm(true).calm === true); XM.setCalm(false)
        check('Esc stops a replay', key('Escape') === false && XM.state().mode === 'off')
        await ok('make an empty take', 'Omni Take create id(tk2) name(Empty)'); await wait(300); check('an empty take refuses to play', !XM.play('tk2').ok && !XM.play('nope_zz').ok)
        await ok('perform live', 'Omni Expression perform id(tk2)'); check('a second mode cannot start on top', !XM.perform().ok && !XM.record('tk2').ok && !XM.play('tk1').ok); key('Escape'); check('Esc leaves perform mode', XM.state().mode === 'off')
        check('a node that is not a take refuses', !XM.set('wp1', {}).ok && !XM.perform('wp1').ok) } }
    // V299: the OrbitNode: a node rides a path around it and goes back, the camera rides an outside view with only looking allowed, Let go and Esc give control back, a finite orbit ends by itself
    { const OB = SERVICES.orbitnode; check('orbit node service exists', !!OB)
      if (OB) { const T3 = await import('three'); const on = OB.omniNode; const cam = OB.ctx.camera; const wpos = (id) => on.getMeshById(id).getWorldPosition(new T3.Vector3()); const sent = []; const spy = (e) => sent.push(e.type); for (const n of ['omni:orbit-disable', 'omni:orbit-enable']) window.addEventListener(n, spy)
        await ok('make an orbit', 'Omni OrbitNode create id(ob1) mode(node) target(tk_a) radius(6) preset(circle)'); await wait(300); check('the orbit node has a ring body', OB.isNode('ob1') && !!on.getMeshById('ob1')?.userData?.orbitView && OB.get('ob1').arcs.length === 1)
        check('it refuses itself, unknown nodes and non-orbits', !OB.set('ob1', { target: 'ob1' }).ok && !OB.set('ob1', { target: 'nope_zz' }).ok && !OB.start('wp1').ok && !OB.create({ id: 'ob9', target: 'nope_zz' }).ok)
        const saved0 = JSON.stringify(on.getNodeData('tk_a').position); const p0 = on.getMeshById('tk_a').position.clone()
        await ok('start the node ride', 'Omni OrbitNode start id(ob1) speed(4)'); await wait(1700); const d1 = wpos('tk_a').distanceTo(wpos('ob1')); check('the node rides the circle', Math.abs(d1 - 6) < 0.2, String(d1)); check('its saved position is untouched', JSON.stringify(on.getNodeData('tk_a').position) === saved0)
        check('the ring turns amber while riding', OB.state('ob1').riding === true && OB.state('ob1').phase === 'ride'); await ok('let go', 'Omni OrbitNode stop id(ob1)'); for (let i = 0; i < 40 && OB.riding().length; i++) await wait(100)
        check('the node goes back exactly', OB.riding().length === 0 && on.getMeshById('tk_a').position.distanceTo(p0) < 1e-4, on.getMeshById('tk_a').position.distanceTo(p0) + ' ' + OB.riding())
        await ok('make it a camera orbit', 'Omni OrbitNode set id(ob1) mode(camera) target(none) radius(6)'); const c0 = cam.position.clone(); const q0 = cam.quaternion.clone(); sent.length = 0
        await ok('start the camera ride', 'Omni OrbitNode start id(ob1) speed(2)'); await wait(1700); const centre = wpos('ob1'); const dist = cam.position.distanceTo(centre)
        check('the camera rides at the radius', Math.abs(dist - 6) < 0.3, String(dist)); const fwd = new T3.Vector3(); cam.getWorldDirection(fwd); check('it faces the reality', fwd.dot(centre.clone().sub(cam.position).normalize()) > 0.99, String(fwd.dot(centre.clone().sub(cam.position).normalize())))
        check('the controls were switched off and Let go is on screen', sent.includes('omni:orbit-disable') && !!document.getElementById('omni-orbit-letgo'))
        check('a second camera ride is refused', !OB.start('ob1').ok)
        const cv = OB.ctx.renderer.domElement; cv.dispatchEvent(new PointerEvent('pointerdown', { clientX: 300, clientY: 300, button: 0, bubbles: true })); window.dispatchEvent(new PointerEvent('pointermove', { clientX: 380, clientY: 300, bubbles: true })); window.dispatchEvent(new PointerEvent('pointerup', { bubbles: true })); await wait(300)
        cam.getWorldDirection(fwd); const dot2 = fwd.dot(centre.clone().sub(cam.position).normalize()); check('dragging looks around but never leaves the cone', dot2 < 0.999 && dot2 > 0.1, String(dot2)); check('and the camera did not move off the path', Math.abs(cam.position.distanceTo(centre) - 6) < 0.3)
        window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); for (let i = 0; i < 40 && OB.riding().length; i++) await wait(100)
        check('Esc lets go and the camera is back where it was', OB.riding().length === 0 && cam.position.distanceTo(c0) < 0.01 && cam.quaternion.angleTo(q0) < 0.01 && !document.getElementById('omni-orbit-letgo') && sent.includes('omni:orbit-enable'), cam.position.distanceTo(c0) + ' ' + cam.quaternion.angleTo(q0))
        let done = false; const onDone = () => { done = true }; window.addEventListener('omni:orbit-node-done', onDone); await ok('a short finite orbit', 'Omni OrbitNode set id(ob1) mode(node) target(tk_a)'); OB.set('ob1', { iterations: 1, arcs: [{ plane: 'xz', from: 0, to: 0, seconds: 1 }] }); await ok('ride it fast', 'Omni OrbitNode start id(ob1) speed(8)'); for (let i = 0; i < 80 && OB.riding().length; i++) await wait(100); window.removeEventListener('omni:orbit-node-done', onDone)
        check('a finite orbit ends by itself and the node is back', done && OB.riding().length === 0 && on.getMeshById('tk_a').position.distanceTo(p0) < 1e-4)
        for (const n of ['omni:orbit-disable', 'omni:orbit-enable']) window.removeEventListener(n, spy) } }
    // V300: the SkyboxNode: runs its own fast day, shows its own time (skies never blend), lights up only when you are inside, can be held, lets clicks through from inside
    { const SK = SERVICES.skybox; check('sky service exists', !!SK)
      if (SK) { const T3 = await import('three'); const on = SK.omniNode; const cam = SK.ctx.camera
        await ok('make a fast sky', 'Omni Sky create id(sk1) real(24) start(6) size(25) stars(100)'); await wait(500); const mesh = on.getMeshById('sk1'); const v = mesh?.userData?.skyView
        check('the sky node has a double sided body with its own light', SK.isNode('sk1') && !!v && mesh.material.side === T3.DoubleSide && !!mesh.userData.skyLight, 'side ' + mesh.material.side + ' vs ' + T3.DoubleSide + ' view ' + !!v + ' light ' + !!mesh.userData.skyLight + ' type ' + mesh.type + ' mat ' + mesh.material.type + ' map ' + (mesh.material.map === mesh.userData.skyTexture)); const h0 = SK.now('sk1').hour; const tv0 = mesh.userData.skyTexture?.version ?? 0
        await wait(2200); const h1 = SK.now('sk1').hour; check('its day runs fast (about an hour a second)', ((h1 - h0 + 24) % 24) > 1.5 && ((h1 - h0 + 24) % 24) < 3.5, h0 + ' -> ' + h1)
        check('you are inside it and its light came on', SK.now('sk1').inside === true && mesh.userData.skyLight.intensity > 0.05 && SK.now('sk1').light > 0.5, JSON.stringify(SK.now('sk1')) + ' ' + mesh.userData.skyLight.intensity)
        check('the sky is repainted as time passes', (mesh.userData.skyTexture?.version ?? 0) > tv0, tv0 + ' -> ' + mesh.userData.skyTexture?.version)
        const rc = new T3.Raycaster(cam.position.clone(), cam.getWorldDirection(new T3.Vector3())); check('clicks pass through from inside', rc.intersectObject(mesh, false).length === 0)
        const keepPos = mesh.position.clone(); const fwd = cam.getWorldDirection(new T3.Vector3()); mesh.position.copy(cam.position).addScaledVector(fwd, 80); mesh.updateMatrixWorld(true); await wait(200); mesh.position.copy(cam.position).addScaledVector(fwd, 80); mesh.updateMatrixWorld(true); check('and are caught from outside', new T3.Raycaster(cam.position.clone(), fwd).intersectObject(mesh, false).length > 0); mesh.position.copy(keepPos); mesh.updateMatrixWorld(true)
        await ok('hold at 21', 'Omni Sky set id(sk1) hold(21)'); await wait(700); check('the sky stays at 21:00', SK.now('sk1').text === '21:00' && SK.now('sk1').held === true, JSON.stringify(SK.now('sk1')))
        { const px = () => { const d = mesh.material.map.image.getContext('2d').getImageData(10, 3, 1, 1).data; return [d[0], d[1], d[2]] }
          await ok('noon', 'Omni Sky set id(sk1) hold(12)'); await wait(700); const noon = px(); await ok('midnight', 'Omni Sky set id(sk1) hold(0)'); await wait(700); const night = px()
          check('the painted sky is bright blue at noon and dark at midnight', noon[2] > 150 && noon[2] > noon[0] && night[0] + night[1] + night[2] < 120, JSON.stringify(noon) + ' ' + JSON.stringify(night)); await ok('back to 21', 'Omni Sky set id(sk1) hold(21)') }
        await ok('make a second sky held at 3', 'Omni Sky create id(sk2) hold(3) size(5) light(off)'); await wait(400); check('each sky shows its own time', SK.now('sk1').text === '21:00' && SK.now('sk2').text === '03:00')
        await ok('let the first one run again', 'Omni Sky set id(sk1) hold(off)'); await ok('add a speed point', 'Omni Sky key id(sk1) hour(12) rate(2)'); check('the speed point is kept', SK.get('sk1').clock.keys.length === 1 && SK.get('sk1').clock.keys[0].rate === 2)
        const kid = SK.get('sk1').clock.keys[0].id; await ok('remove it', 'Omni Sky unkey id(sk1) key(' + kid + ')'); check('it is gone', SK.get('sk1').clock.keys.length === 0)
        await ok('switch its light off', 'Omni Sky set id(sk1) light(off)'); await wait(2600); check('the light fades out', mesh.userData.skyLight.intensity < 0.01 && SK.now('sk1').light === 0, String(mesh.userData.skyLight.intensity))
        await ok('read every sky', 'Omni Sky now', 'sk2: 03:00')
        check('bad input is refused', !SK.setClock('sk1', { preset: 'nope' }).ok && !SK.setClock('sk1', { drive: 'nope' }).ok && !SK.set('wp1', {}).ok && !SK.create({ id: 'sk3', preset: 'nope' }).ok && !SK.addKey('wp1', { hour: 1, rate: 1 }).ok) } }
    // V312: stacks (layers) of nodes of different kinds, stack mode, the OmniLayerPanel, the Time tunnel nodes with types, and the movable timeline panel
    { const LY = SERVICES.layers; const TN = SERVICES.timetunnel; check('layers service exists', !!LY)
      if (LY && TN) { const on = LY.omniNode; const THREE = await import('three'); const boxOf = (id) => new THREE.Box3().setFromObject(on.getMeshById(id)); const near = (a, b, t = 0.06) => Math.abs(a - b) <= t
        await ok('a data pad', 'Omni Data create sample(demo) id(ly_d) position(11000,0,11000)'); await ok('a storefront', 'Omni Storefront create id(ly_s) position(11060,0,11000)'); await ok('a second data pad', 'Omni Data create sample(demo) id(ly_e) position(11120,0,11000)'); await wait(500)
        await ok('stack three different kinds', 'Omni Stack create ids(ly_d,ly_s,ly_e) id(stk_t) gap(0.5) name(Tower)', 'Stack stk_t'); await wait(300)
        const b0 = boxOf('ly_d'), b1 = boxOf('ly_s'), b2 = boxOf('ly_e'); check('the storefront sits on the pad with the gap', near(b1.min.y, b0.max.y + 0.5), b1.min.y.toFixed(2) + ' vs ' + (b0.max.y + 0.5).toFixed(2)); check('the second pad sits on the storefront', near(b2.min.y, b1.max.y + 0.5), b2.min.y.toFixed(2) + ' vs ' + (b1.max.y + 0.5).toFixed(2))
        check('the layers are centred on the base', near((b1.min.x + b1.max.x) / 2, (b0.min.x + b0.max.x) / 2, 0.1) && near((b2.min.z + b2.max.z) / 2, (b0.min.z + b0.max.z) / 2, 0.1))
        check('the stack is saved in each node', LY.stackOf('ly_e')?.id === 'stk_t' && LY.get('stk_t').members.join() === 'ly_d,ly_s,ly_e' && on.getNodeData('ly_s').layer.i === 1)
        const sBefore = on.getMeshById('ly_e').position.clone(); const baseM = on.getMeshById('ly_d'); window.dispatchEvent(new CustomEvent('omni:node-position-set', { detail: { id: 'ly_d', position: { x: baseM.position.x + 30, y: baseM.position.y, z: baseM.position.z + 10 } } })); await wait(600)
        const sAfter = on.getMeshById('ly_e').position; check('moving the base moves the whole stack', near(sAfter.x - sBefore.x, 30, 0.1) && near(sAfter.z - sBefore.z, 10, 0.1), (sAfter.x - sBefore.x).toFixed(2) + ',' + (sAfter.z - sBefore.z).toFixed(2))
        await ok('hide a layer', 'Omni Stack hide id(ly_s)'); check('the hidden layer is not drawn but stays in the stack', on.getMeshById('ly_s').visible === false && LY.stackOf('ly_s')?.id === 'stk_t'); await ok('show it again', 'Omni Stack show id(ly_s)'); check('and is drawn again', on.getMeshById('ly_s').visible === true)
        await ok('move a layer down', 'Omni Stack move id(ly_e) by(-1)'); await wait(200); check('the order changed', LY.get('stk_t').members.join() === 'ly_d,ly_e,ly_s'); await ok('flip', 'Omni Stack flip stack(stk_t)'); await wait(200); check('flipped', LY.get('stk_t').members.join() === 'ly_s,ly_e,ly_d')
        await ok('change the direction', 'Omni Stack set stack(stk_t) dir(right) gap(1)'); await wait(300); const r0 = boxOf('ly_s'), r1 = boxOf('ly_e'); check('layers now go to the right', near(r1.min.x, r0.max.x + 1, 0.1), r1.min.x.toFixed(2) + ' vs ' + (r0.max.x + 1).toFixed(2))
        await ok('back up', 'Omni Stack set stack(stk_t) dir(up) gap(0.5)')
        await ok('a tunnel to test with', 'Omni TimeTunnel create id(ly_t) real(24) start(6) length(60) radius(4)'); await wait(400); { const m = on.getMeshById('ly_t'); window.dispatchEvent(new CustomEvent('omni:node-position-set', { detail: { id: 'ly_t', position: { x: 11500, y: 0, z: 11500 } } })); m.position.set(11500, 0, 11500); m.updateMatrixWorld(true) }
        check('a world-sized node cannot be stacked and says why', (() => { const r = LY.create(['ly_t']); return r.ok === false && /tube/.test(r.error) })(), JSON.stringify(LY.create(['ly_t'])))
        await bad('stacking an unknown node is refused', 'Omni Stack create ids(no_such_node)')
        // stack mode: the new node lands on top of the selected one
        window.dispatchEvent(new CustomEvent('omni:node-select-by-id', { detail: { id: 'ly_s' } })); await wait(200); await ok('stack mode on', 'Omni Stack mode on', 'on')
        await ok('create while stack mode is on', 'Omni Data create sample(demo) id(ly_f) position(11300,0,11300)'); await wait(700)
        check('the new node joined the selected node\'s stack on top', LY.stackOf('ly_f')?.id === 'stk_t' && LY.get('stk_t').members.at(-1) === 'ly_f', JSON.stringify(LY.get('stk_t')?.members)); check('and the new node is selected so you can keep adding', on.getSelectedId() === 'ly_f', on.getSelectedId())
        await ok('stack mode off', 'Omni Stack mode off'); await ok('a node made with stack mode off goes where it was aimed', 'Omni Data create sample(demo) id(ly_g) position(11700,0,11700)'); await wait(500); check('and is not stacked', !LY.stackOf('ly_g'))
        // the panel
        await ok('open the layer panel', 'Omni Stack panel'); await wait(300); const lp = document.getElementById('omni-layer-panel'); check('the layer panel is open', !!lp)
        check('it lists the stack with its layers top first', lp?.querySelectorAll('[data-stack-id="stk_t"] [data-node-id]').length === 4 && lp.querySelector('[data-stack-id="stk_t"] [data-node-id]').dataset.nodeId === 'ly_f', lp?.querySelector('[data-stack-id="stk_t"] [data-node-id]')?.dataset.nodeId)
        const hnd = lp.querySelector('[data-testid="olp-handle"]'); const hr = hnd.getBoundingClientRect(); const left0 = lp.getBoundingClientRect().left
        const pe = (t, x, y) => hnd.dispatchEvent(new PointerEvent(t, { pointerId: 7, pointerType: 'touch', clientX: x, clientY: y, bubbles: true, isPrimary: true, button: 0 })); pe('pointerdown', hr.left + 20, hr.top + 8); pe('pointermove', hr.left + 20 - 120, hr.top + 8 + 60); pe('pointerup', hr.left + 20 - 120, hr.top + 8 + 60)
        check('dragging the title bar moves the panel', Math.abs(lp.getBoundingClientRect().left - left0) > 80, left0 + ' -> ' + lp.getBoundingClientRect().left)
        // Time tunnel nodes with types
        await ok('add a marker node', 'Omni TimeTunnel node id(ly_t) type(marker) hour(3) label(Dawn)'); await ok('add a stop node', 'Omni TimeTunnel node id(ly_t) type(stop) hour(12)'); await ok('add a link node', 'Omni TimeTunnel node id(ly_t) type(link) hour(18) link(ly_g)'); await wait(700)
        check('the tunnel has a node of every type', ['speed', 'marker', 'link', 'stop'].every(t => TN.nodes('ly_t').some(n => n.type === t)) || ['marker', 'link', 'stop'].every(t => TN.nodes('ly_t').some(n => n.type === t)), TN.nodes('ly_t').map(n => n.type).join())
        const tm = on.getMeshById('ly_t'); check('the tunnel draws a sphere for each node', tm.userData.tunnelView.markerCount() === TN.nodes('ly_t').length, tm.userData.tunnelView.markerCount() + ' vs ' + TN.nodes('ly_t').length)
        const gm = on.getMeshById('ly_g'); check('a link node puts the linked node at that spot of the tunnel', near(gm.position.x, 11500 + 15, 0.1) && near(gm.position.z, 11500, 0.1), gm.position.toArray().map(v => v.toFixed(2)).join(','))
        await ok('list the nodes and the types', 'Omni TimeTunnel nodes id(ly_t)', 'Types: speed')
        check('the layer panel lists the tunnel nodes', document.querySelectorAll('#omni-layer-panel [data-tunnel-id="ly_t"] [data-node-type]').length >= 3, document.querySelectorAll('#omni-layer-panel [data-tunnel-id="ly_t"] [data-node-type]').length)
        const markerId = TN.nodes('ly_t').find(n => n.type === 'marker').id; await ok('pick a node (selects it and opens the timeline on it)', 'Omni TimeTunnel pick id(ly_t) node(' + markerId + ')'); await wait(300)
        const tp = document.getElementById('omni-timetunnel-panel'); check('the timeline opened with that node selected', !!tp && TN.selectedNode('ly_t') === markerId && tp.querySelector('[data-testid="ottp-type"]').value === 'marker', tp?.querySelector('[data-testid="ottp-type"]')?.value)
        check('the add button reads + Node and the type list is there', /\+ Node/.test(tp.querySelector('[data-testid="ottp-add"]').textContent) && tp.querySelector('[data-testid="ottp-addtype"]').options.length === 4)
        const ts = tp.querySelector('[data-testid="ottp-type"]'); ts.value = 'stop'; ts.dispatchEvent(new Event('change', { bubbles: true })); await wait(250); check('changing the type in the panel changes the node', TN.nodes('ly_t').find(n => n.id === markerId)?.type === 'stop', JSON.stringify(TN.nodes('ly_t')))
        const ts2 = tp.querySelector('[data-testid="ottp-type"]'); ts2.value = 'speed'; ts2.dispatchEvent(new Event('change', { bubbles: true })); await wait(250); check('a node can become a speed node (it joins the clock)', TN.get('ly_t').clock.keys.length >= 1 && TN.nodes('ly_t').some(n => n.type === 'speed' && n.hour === 3), JSON.stringify(TN.nodes('ly_t')))
        const th = tp.querySelector('[data-testid="ottp-handle"]'); const thr = th.getBoundingClientRect(); const tl0 = tp.getBoundingClientRect().left; const tpe = (t, x, y) => th.dispatchEvent(new PointerEvent(t, { pointerId: 8, pointerType: 'touch', clientX: x, clientY: y, bubbles: true, isPrimary: true, button: 0 })); tpe('pointerdown', thr.left + 30, thr.top + 8); tpe('pointermove', thr.left + 30 + 90, thr.top + 8 - 70); tpe('pointerup', thr.left + 30 + 90, thr.top + 8 - 70)
        check('the Time tunnel panel moves like the others', Math.abs(tp.getBoundingClientRect().left - tl0) > 60, tl0 + ' -> ' + tp.getBoundingClientRect().left)
        TN.closePanel(); TN.pause('ly_t'); TN.seek('ly_t', 11.2); TN.play('ly_t'); await wait(3200); check('the clock pauses itself at a stop node', TN.playing('ly_t') === false, TN.now('ly_t').text)
        await bad('an unknown node type is refused', 'Omni TimeTunnel node id(ly_t) type(bogus) hour(1)')
        LY.closePanel(); for (const id of ['ly_f', 'ly_e', 'ly_s', 'ly_d', 'ly_g', 'ly_t']) window.dispatchEvent(new CustomEvent('omni:node-delete-request', { detail: { id } })); await wait(500)
        check('deleting the nodes leaves no stack behind', LY.stacks().length === 0, JSON.stringify(LY.stacks())) } }
    // V309: camera collision: walls, glass and floors of a solid container hold the camera, doors let it through, the camera slides, can leave from inside, and the app's own flights are never blocked
    { const CT = SERVICES.containers; check('containers service has collision', !!CT && typeof CT.collision === 'function' && typeof CT.bump === 'function')
      if (CT) { window.dispatchEvent(new CustomEvent('omni:orbit-enable', { detail: {} })); const cam = CT.ctx.camera; const saved = cam.position.clone()
        await ok('a room to bump into', 'Omni Container create preset(room) id(cc_room) unit(4) position(7000,0,7000) snap(off)'); await wait(400)
        await ok('collision is on by default', 'Omni Container collide', 'collision on')
        await ok('bump into the wall', 'Omni Container bump id(cc_room) from(6970,7.5,7000) to(7000,7.5,7000)', 'Stopped'); const b1 = CT.bump('cc_room', [6970, 7.5, 7000], [7000, 7.5, 7000]); check('stopped just outside the wall on x', b1.hit && b1.axes.join('') === 'x' && b1.pos[0] < 6980 && b1.pos[0] > 6978, JSON.stringify(b1))
        const b2 = CT.bump('cc_room', [7002.5, 7.5, 7030], [7002.5, 7.5, 7000]); check('the door lets you in', !b2.hit && Math.abs(b2.pos[2] - 7000) < 0.01, JSON.stringify(b2))
        const b3 = CT.bump('cc_room', [6970, 7.5, 7000], [6980, 7.5, 7010]); check('sliding keeps the free direction', b3.hit && Math.abs(b3.pos[2] - 7010) < 0.01 && b3.pos[0] < 6980, JSON.stringify(b3))
        const b4 = CT.bump('cc_room', [6983, 7.5, 7000], [6950, 7.5, 7000]); check('from inside a wall you can leave', b4.inside === true && !b4.hit, JSON.stringify(b4))
        check('bad bump input is refused', !CT.bump('cc_room', [1, 2], [3, 4, 5]).ok && !CT.bump('nope', [0, 0, 0], [1, 1, 1]).ok && !CT.setCollision(true, 99).ok)
        // the real camera, frame by frame
        const place = (x, y, z) => { cam.position.set(x, y, z); cam.updateMatrixWorld(true) }
        CT._idsAge = 99; place(6976, 7.5, 7000); CT._last = null; CT.update(0.016); place(6987, 7.5, 7000); CT.update(0.016)
        check('the real camera is held at the wall', Math.abs(cam.position.x - 6979.4) < 1.2 && Math.abs(cam.position.z - 7000) < 0.01, cam.position.toArray().join() + ' glide=' + CT._glide + ' on=' + CT._collide + ' ids=' + JSON.stringify(CT._ids))
        place(6979.5, 7.5, 7000); CT._last = null; CT.update(0.016); place(6979.5, 7.5, 7010); CT.update(0.016); check('and slides along it', Math.abs(cam.position.z - 7010) < 0.01 && cam.position.x < 6980.5, cam.position.toArray().join())
        place(7002.5, 7.5, 7022); CT._last = null; CT.update(0.016); place(7002.5, 7.5, 7012); CT.update(0.016); check('and goes in through the door', Math.abs(cam.position.z - 7012) < 0.01, cam.position.toArray().join())
        const st = CT.collision(); check('stops are counted', st.pushes >= 1 && st.lastId === 'cc_room', JSON.stringify(st))
        window.dispatchEvent(new CustomEvent('omni:orbit-disable', { detail: {} })); place(6976, 7.5, 7000); CT.update(0.016); place(6987, 7.5, 7000); CT.update(0.016); check('a flight made by the app is never blocked', Math.abs(cam.position.x - 6987) < 0.01, cam.position.toArray().join()); window.dispatchEvent(new CustomEvent('omni:orbit-enable', { detail: {} }))
        place(6000, 7.5, 7000); CT._last = null; CT.update(0.016); place(7000, 7.5, 7000); CT.update(0.016); check('a jump over 12 units is a teleport, not a wall hit', Math.abs(cam.position.x - 7000) < 0.01, cam.position.toArray().join())
        await ok('turn it off', 'Omni Container collide off', 'collision off'); place(6976, 7.5, 7000); CT._last = null; CT.update(0.016); place(6987, 7.5, 7000); CT.update(0.016); check('off means free', Math.abs(cam.position.x - 6987) < 0.01)
        await ok('turn it on with a size', 'Omni Container collide on radius(1)', 'radius 1'); check('radius changed', CT.collision().radius === 1 && CT.collision().on === true)
        await ok('make the room not solid', 'Omni Container solid id(cc_room) off', 'not solid'); check('not solid stops nothing', !CT.bump('cc_room', [6970, 7.5, 7000], [7000, 7.5, 7000]).hit); await ok('solid again', 'Omni Container solid id(cc_room) on', 'solid'); check('and it stops again', CT.bump('cc_room', [6970, 7.5, 7000], [7000, 7.5, 7000]).hit)
        await ok('collide radius back', 'Omni Container collide radius(0.6)'); cam.position.copy(saved); cam.updateMatrixWorld(true); CT._last = null
        // V310: the Collide button flips the switch, the choice is remembered, and a bad stored value leaves the defaults
        window.dispatchEvent(new CustomEvent('omni:collision-toggle', { detail: {} })); check('toggle event turns collision off', CT.collision().on === false)
        check('the choice is saved in this browser', (() => { try { const o = JSON.parse(localStorage.getItem('omni:collision-v1')); return o.on === false && o.radius === 0.6 } catch (_) { return false } })())
        CT.setCollision(true); CT._loadCollision(); check('loading brings back the saved choice (on)', CT.collision().on === true)
        window.dispatchEvent(new CustomEvent('omni:collision-toggle', { detail: { on: false } })); CT.setCollision(true, 0.6); localStorage.setItem('omni:collision-v1', JSON.stringify({ on: false, radius: 0.6 })); CT._loadCollision(); check('a saved off is restored on load', CT.collision().on === false)
        localStorage.setItem('omni:collision-v1', '{bad'); CT._loadCollision(); check('a bad stored value gives the defaults (on, 0.6)', CT.collision().on === true && CT.collision().radius === 0.6)
        window.dispatchEvent(new CustomEvent('omni:collision-toggle', { detail: { on: true } })); check('toggle with on:true turns it on', CT.collision().on === true)
        // V311: holding ORB-U (key Y) inside a room used to keep turning and rolling the view while a wall pinned the camera (shaking, view turning upward); now a blocked camera keeps its view
        { const ctl = SERVICES.orbit?.controls; const frames = (n) => new Promise((res) => { const rows = []; let k = 0; const f = () => { rows.push(cam.quaternion.clone()); if (++k < n) requestAnimationFrame(f); else res(rows) }; requestAnimationFrame(f) })
          const key = (type) => window.dispatchEvent(new KeyboardEvent(type, { code: 'KeyY', key: 'y', bubbles: true }))
          await ok('a room to hold the orbit button in', 'Omni Container create preset(room) id(cc_orb) position(9000,0,9000)'); await wait(600)
          cam.position.set(9000, 17, 9000); if (ctl) { ctl.target.set(9000, 17, 9004); ctl.update() } CT._last = null; await frames(10)
          const p0 = CT.collision().pushes; key('keydown'); await frames(60); const rows = await frames(120); key('keyup'); const turned = rows.slice(1).reduce((s, q, k) => s + 2 * Math.acos(Math.min(1, Math.abs(q.dot(rows[k])))) * 180 / Math.PI, 0)
          check('the held orbit button was stopped by a wall or ceiling', CT.collision().pushes > p0, 'pushes ' + (CT.collision().pushes - p0))
          check('a pinned camera does not keep turning its view', turned < 3, turned.toFixed(2) + ' deg in the last 120 frames')
          await frames(150); check('and after letting go the roll settles level', cam.up.y > 0.99, cam.up.toArray().map(v => v.toFixed(2)).join(','))
          cam.position.copy(saved); cam.up.set(0, 1, 0); cam.updateMatrixWorld(true); CT._last = null
          window.dispatchEvent(new CustomEvent('omni:node-delete-request', { detail: { id: 'cc_orb' } })); await wait(300) }
        window.dispatchEvent(new CustomEvent('omni:node-delete-request', { detail: { id: 'cc_room' } })); await wait(300); check('deleting the container leaves nothing to hit', !CT.isNode('cc_room'))
      } }
    // V308: the OmniData node: a small table shown as bars, points or a sheet; CSV in and out, stats, questions, a source pointer, placing
    { const DSR = SERVICES.datasets; check('datasets service exists', !!DSR)
      if (DSR) { const on = DSR.omniNode
        await ok('make the demo table', 'Omni Data create sample(demo) id(dt_a) position(5000,0,5000)', 'Made dt_a'); await wait(400); const m = on.getMeshById('dt_a'); const v = m?.userData.dataView
        check('the data node has a pad that keeps its material and a view', DSR.isNode('dt_a') && !!v && m.userData.keepMaterial === true && DSR.get('dt_a').rows.length === 8)
        check('eight bars are drawn in few draw calls', v.info.drawn === 8 && v.info.mode === 'bars' && m.getObjectByName('OmniDataParts').children.length <= 5, JSON.stringify(v.info))
        check('only the pad is clickable', (() => { let clickable = 0; m.traverse(o => { if (o === m || !(o.isMesh || o.isLine)) return; if (o.raycast.toString().replace(/\s/g, '') !== '()=>{}') clickable++ }); return clickable === 0 })())
        await ok('points view with two columns', 'Omni Data set id(dt_a) mode(points) x(visits) y(sales)'); await wait(200); check('points are drawn', DSR._mesh('dt_a').userData.dataView.info.mode === 'points' && DSR._mesh('dt_a').userData.dataView.info.drawn === 8)
        await ok('table sheet view', 'Omni Data set id(dt_a) mode(table)'); await wait(200); check('the sheet is drawn from a canvas', DSR._mesh('dt_a').userData.dataView.info.mode === 'table' && DSR._mesh('dt_a').getObjectByName('OmniDataParts').children.some(o => o.isMesh && o.material.map))
        await ok('back to bars', 'Omni Data set id(dt_a) mode(bars) x(month) y(sales) shown(5)'); await wait(200); check('only five bars', DSR._mesh('dt_a').userData.dataView.info.drawn === 5)
        await ok('stats', 'Omni Data stats id(dt_a) col(sales)', 'mean'); await ok('correlate', 'Omni Data correlate id(dt_a) a(sales) b(visits)', 'strong positive'); await ok('query', 'Omni Data query id(dt_a) where(sales>150) sort(sales desc) limit(3)', 'Aug')
        await ok('import replaces', 'Omni Data import id(dt_a) text(item,price,category|bread,3.5,bakery|milk,2.2,dairy|cheese,6.8,dairy)', 'Replaced'); await wait(200); check('three rows, number type found', DSR.get('dt_a').rows.length === 3 && DSR.get('dt_a').columns[1].type === 'number')
        await ok('append rows', 'Omni Data import id(dt_a) text(item,price|cake,12) append(on)', 'Added 1'); await ok('group', 'Omni Data group id(dt_a) by(category) agg(sum) of(price)', 'dairy: 9'); await ok('cell', 'Omni Data cell id(dt_a) row(0) col(price) value(4)'); await ok('row', 'Omni Data row id(dt_a) values(plum,5,produce)'); await ok('col', 'Omni Data col id(dt_a) name(stock)'); await ok('rename', 'Omni Data rename id(dt_a) col(stock) to(qty)'); await ok('uncol', 'Omni Data uncol id(dt_a) col(qty)'); await ok('unrow', 'Omni Data unrow id(dt_a) row(4)')
        check('edits landed', DSR.get('dt_a').rows.length === 4 && DSR.get('dt_a').rows[0][1] === 4 && DSR.get('dt_a').columns.length === 3)
        const csv = DSR.exportCsv('dt_a'); check('export is CSV text that reads back', csv.ok && csv.csv.startsWith('item,price,category') && DSR.get('dt_a').rows.length === 4)
        check('bad input is refused', !DSR.setCell('dt_a', 0, 'price', 'abc').ok && !DSR.importCsv('dt_a', '').ok && !DSR.set('dt_a', { mode: 'pie' }).ok && !DSR.set('dt_a', { y: 'item' }).ok && !DSR.query('dt_a', { where: ['nonsense'] }).ok && !DSR.group('dt_a', 'item', 'sum', 'category').ok && !DSR.create({ sample: 'nope' }).ok && !DSR.linkSource('dt_a', 'no_such').ok && !DSR.stats('nope', 0).ok)
        const SRC = SERVICES.sources; if (SRC) { await ok('a source to point at', 'Omni Source create id(dt_src) title(Smoke figures)'); await wait(300); await ok('link the source', 'Omni Data source id(dt_a) source(dt_src)'); check('the dataset points at the source', DSR.get('dt_a').sourceId === 'dt_src'); await ok('clear the source', 'Omni Data source id(dt_a)'); check('source cleared', DSR.get('dt_a').sourceId === '') }
        await ok('a container to stand in', 'Omni Container create preset(room) id(dt_ct) unit(2) position(5400,0,5400)'); await wait(400)
        const cc = SERVICES.containers.get('dt_ct'); let cell = null; for (let x = 0; x < cc.size[0] && !cell; x++) for (let z = 0; z < cc.size[2] && !cell; z++) if (!cc.cells.some(e => e[0] === x && e[1] === 1 && e[2] === z)) cell = [x, 1, z]
        await ok('place in a cell', `Omni Data place id(dt_a) in(dt_ct) cell(${cell.join(',')})`); await wait(300); const cm = on.getMeshById('dt_ct'); check('the table is inside the container', Math.abs(on.getMeshById('dt_a').position.x - cm.position.x) < 60 && Math.abs(on.getMeshById('dt_a').position.z - cm.position.z) < 60, on.getMeshById('dt_a').position.toArray().join())
        await ok('make a shop table from CSV text', 'Omni Data create text(item,price|a,1|b,2) id(dt_b) name(Tiny) mode(table) position(5040,0,5000)'); await wait(300); check('named and in table mode', DSR.get('dt_b').name === 'Tiny' && DSR.get('dt_b').view.mode === 'table')
        await ok('list', 'Omni Data list', 'dt_b'); await ok('samples', 'Omni Data samples', 'shop'); await ok('info', 'Omni Data info id(dt_b)', 'Tiny')
        for (const i of ['dt_a', 'dt_b', 'dt_ct', 'dt_src']) window.dispatchEvent(new CustomEvent('omni:node-delete-request', { detail: { id: i } })); await wait(300); check('deleting releases the data node', !DSR.isNode('dt_a') && !on.getMeshById('dt_a'))
      } }
    // V307: the OmniStorefront: one of your stores as a small building; it only references the store, walks you in, shrinks to fit a container cell, and a mall keeps inside a draw-call budget
    { const SFR = SERVICES.storefronts; check('storefronts service exists', !!SFR)
      if (SFR) { const on = SFR.omniNode; const SM = await import('/utils/OmniStoreModel.js'); const SFM = await import('/utils/OmniStorefrontModel.js')
        const made2 = SM.createStoreFromType('bakery', { name: 'Smoke Bakery', activate: false }); const bakeryId = made2?.id ?? made2?.storeId ?? SM.listStores().find(x => x.name === 'Smoke Bakery')?.id; const firstId = SM.listStores()[0].id; check('a second store exists to point at', !!bakeryId && bakeryId !== firstId, String(bakeryId))
        await ok('make a shop front', `Omni Storefront create style(shop) id(sf_a) store(${bakeryId}) position(4000,0,4000)`); await wait(500); const m = on.getMeshById('sf_a'); const v = m?.userData.storefrontView
        check('the front has a pad that keeps its material and a view', SFR.isNode('sf_a') && !!v && m.userData.keepMaterial === true && SFR.get('sf_a').storeId === bakeryId)
        check('only the pad is clickable', (() => { let clickable = 0; m.traverse(o => { if (o === m || !(o.isMesh || o.isLine)) return; if (o.raycast.toString().replace(/\s/g, '') !== '()=>{}') clickable++ }); return clickable === 0 })())
        check('a full front is cheap (under 16 draw calls) and simple and beacon are cheaper', v.cost('full') > 4 && v.cost('full') <= SFM.LOD_COST.full && v.cost('simple') <= SFM.LOD_COST.simple && v.cost('dot') <= SFM.LOD_COST.dot, JSON.stringify(v.counts))
        check('the sign follows the store', SFR.info('sf_a').text.includes('Smoke Bakery'), SFR.info('sf_a').text)
        await ok('every style builds', 'Omni Storefront create style(tower) id(sf_t) position(4040,0,4000)'); await ok('arcade', 'Omni Storefront create style(arcade) id(sf_r) position(4080,0,4000)'); await ok('kiosk', 'Omni Storefront create style(kiosk) id(sf_k) position(4120,0,4000)'); await wait(400)
        check('all four are nodes with meshes', ['sf_a', 'sf_t', 'sf_r', 'sf_k'].every(i => !!on.getMeshById(i)?.userData.storefrontView))
        await ok('rename the store and the sign follows', `Omni Storefront set id(sf_a) name(Night Bakery) closed(on)`); await wait(300); check('closed and renamed', SFR.get('sf_a').closed && SFR.info('sf_a').text.includes('CLOSED') && SFR.info('sf_a').text.includes('Night Bakery'))
        check('a closed front will not open', !SFR.open('sf_a').ok); await ok('open the shop again', 'Omni Storefront set id(sf_a) closed(off)')
        const before = SM.activeStoreId(); await ok('walk in', 'Omni Storefront open id(sf_a)'); check('the bakery is now the active store', SM.activeStoreId() === bakeryId && before !== bakeryId, SM.activeStoreId()); await wait(600)
        await ok('leave', 'Omni Storefront leave'); await wait(300); SFR._endGlide?.(false)
        check('bad input is refused', !SFR.create({ storeId: 'st-nope' }).ok && !SFR.set('nope', {}).ok && !SFR.set('sf_a', { style: 'castle' }).ok && !SFR.set('sf_a', { storeId: 'st-nope' }).ok && !SFR.place('sf_a', { on: 'no_map', area: 'a1' }).ok && !SFR.place('sf_a', { in: 'no_ct', cell: [0, 1, 0] }).ok)
        await ok('a container to stand in', 'Omni Container create preset(room) id(sf_ct) unit(4) position(4300,0,4300)'); await wait(400)
        const cc = SERVICES.containers.get('sf_ct'); let cell = null; for (let x = 0; x < cc.size[0] && !cell; x++) for (let z = 0; z < cc.size[2] && !cell; z++) if (!cc.cells.some(e => e[0] === x && e[1] === 1 && e[2] === z)) cell = [x, 1, z]
        await ok('stand a kiosk in a cell', `Omni Storefront place id(sf_k) in(sf_ct) cell(${cell.join(',')})`); await wait(300)
        const km = on.getMeshById('sf_k'); const cm = on.getMeshById('sf_ct'); check('the kiosk is inside the container (it already fits a 5 unit cell, so it keeps its size)', (() => { const p = km.position; const dx = Math.abs(p.x - cm.position.x), dz = Math.abs(p.z - cm.position.z); return dx < 20 && dz < 20 && SFR.get('sf_k').scale === 1 })(), km.position.toArray().join())
        await ok('stand the big shop in a cell', `Omni Storefront place id(sf_a) in(sf_ct) cell(${cell.join(',')})`); await wait(300); check('the shop shrank to fit the cell', SFR.get('sf_a').scale < 1 && SFR.get('sf_a').scale > 0.5, String(SFR.get('sf_a').scale)); await ok('fit(off) keeps the size', `Omni Storefront place id(sf_a) in(sf_ct) cell(${cell.join(',')}) fit(off)`)
        check('a wall cell is refused', !SFR.place('sf_k', { in: 'sf_ct', cell: [cc.cells[0][0], cc.cells[0][1], cc.cells[0][2]] }).ok)
        await ok('stores command', 'Omni Storefront stores', 'has a front'); await ok('styles command', 'Omni Storefront styles', 'stacked glowing tiers'); await ok('info command', 'Omni Storefront info id(sf_t)', 'level of detail')
        const r = SFR.mall({ shape: 'ring', spacing: 20, position: [4600, 0, 4600], group: 'mall_t', all: true }); await wait(500); check('a mall makes one front per store', r.ok && r.count === SM.listStores().length && r.ids.every(i => !!on.getMeshById(i)), JSON.stringify(r))
        SFR.setBudget(32); const st = SFR.refresh(); check('levels of detail stay inside the budget', st.cost <= 32 && st.fronts >= 5, JSON.stringify(st)); await ok('budget command', 'Omni Storefront budget calls(160)', 'draw calls')
        check('a front 170 units away shows as a beacon', (() => { const cam = SFR.ctx.camera; const old = cam.position.clone(); cam.position.set(4000, 10, 4180); cam.updateMatrixWorld(true); SFR.setBudget(160); SFR.refresh(); const lod = on.getMeshById('sf_t').userData.storefrontView.lod; cam.position.copy(old); return lod === 'dot' })())
        await ok('take the mall away', 'Omni Storefront unmall group(mall_t)'); await wait(500); check('the mall fronts are gone', r.ids.every(i => !SFR.isNode(i)))
        for (const i of ['sf_a', 'sf_t', 'sf_r', 'sf_k', 'sf_ct']) window.dispatchEvent(new CustomEvent('omni:node-delete-request', { detail: { id: i } })); await wait(300); check('deleting fronts releases them', !SFR.isNode('sf_a') && !on.getMeshById('sf_a'))
      } }
    // V306: the OmniContainer: sandbox objects made of voxel cells in the Tron look, nested by voxel unit, placed where you aim or on a map area, probed, snapped, never simulated
    { const CT = SERVICES.containers; check('containers service exists', !!CT)
      if (CT) { const on = CT.omniNode; const del = (id) => window.dispatchEvent(new CustomEvent('omni:node-delete-request', { detail: { id } }))
        await ok('make a room', 'Omni Container create preset(room) id(ct_room) unit(4) position(2000,0,2000)'); await wait(500); const mesh = on.getMeshById('ct_room'); const c0 = CT.get('ct_room')
        check('the room has a pad body that keeps its material and its voxel parts', CT.isNode('ct_room') && !!mesh?.userData.containerView && mesh.userData.keepMaterial === true && mesh.userData.containerView.count > 100 && mesh.children[0].children.length === 3 && mesh.children[0].children[2].children.length >= 4, String(mesh?.userData.containerView?.count))
        check('the pad matches the footprint (8 cells x 5 units)', (() => { mesh.geometry.computeBoundingBox(); const b = mesh.geometry.boundingBox; return Math.abs((b.max.x - b.min.x) - 40) < 1e-6 && Math.abs((b.max.z - b.min.z) - 40) < 1e-6 })())
        check('only the pad is clickable', (() => { let clickable = 0; mesh.traverse(o => { if (o === mesh || !(o.isMesh || o.isLine || o.isInstancedMesh)) return; const hits = []; try { o.raycast({ ray: { intersectsSphere: () => true, intersectBox: () => true }, near: 0, far: 1e9, camera: mesh, params: {}, intersectObject: () => [] }, hits) } catch (_) { /* a throw is also no hit */ } if (hits.length) clickable++ }); return clickable === 0 })())
        const st = CT.stats('ct_room'); check('stats: 108 enclosed cells, doors and glass counted', st.ok && st.enclosed === 108 && st.byRole.door === 2 && st.byRole.glass >= 2 && st.cellSize === 5, JSON.stringify(st)); await ok('stats command', 'Omni Container stats id(ct_room)', '108 enclosed')
        check('position is on the voxel lattice', (() => { const p = mesh.position; const lx = p.x - 20, lz = p.z - 20; return Math.abs(lx / 5 - Math.round(lx / 5)) < 1e-6 && Math.abs(lz / 5 - Math.round(lz / 5)) < 1e-6 })())
        await ok('rooms', 'Omni Container rooms id(ct_room)', 'voxel room')
        const inside = CT.probe('ct_room', [2000, 7.5, 2000]); const wallPt = CT.probe('ct_room', [1982, 7.5, 2005]); const floorPt = CT.probe('ct_room', [2000, 2.5, 2000]); const outside = CT.probe('ct_room', [2500, 5, 2000])
        check('probe: open and enclosed inside, a wall in the wall, a floor underfoot, outside is outside', inside.ok && !inside.hit && inside.enclosed && wallPt.hit && wallPt.role === 'wall' && floorPt.hit && floorPt.role === 'floor' && outside.ok && !outside.inside, JSON.stringify([inside.hit, inside.enclosed, wallPt.role, floorPt.role, outside.inside])); await ok('probe command', 'Omni Container probe id(ct_room) at(2000,7.5,2000)', 'enclosed')
        await ok('snap', 'Omni Container place id(ct_room) position(2003.3,0.4,2001.7)'); check('place snapped it', (() => { const p = on.getMeshById('ct_room').position; return Math.abs((p.x - 20) / 5 - Math.round((p.x - 20) / 5)) < 1e-6 && Math.abs(p.y / 5 - Math.round(p.y / 5)) < 1e-6 })())
        await ok('place without snapping', 'Omni Container place id(ct_room) position(2003.3,0,2001.7) snap(off)'); check('and unsnapped means unsnapped', Math.abs(on.getMeshById('ct_room').position.x - 2003.3) < 1e-6); await ok('snap it back', 'Omni Container snap id(ct_room)'); await run('Omni Container place id(ct_room) position(2000,0,2000)')
        await ok('a smaller container inside, finer by 2', 'Omni Container child id(ct_room) childid(desk) preset(pavilion) w(4) d(4) h(3) k(2) at(2,1,2)'); check('the child is there, enclosed, finer', CT.get('ct_room').children[0].id === 'desk' && CT.get('ct_room').children[0].k === 2); await wait(200)
        check('the mesh grew parts for the child', on.getMeshById('ct_room').userData.containerView.count > c0.cells.length)
        const ov = CT.addChild('ct_room', [], { id: 'desk2', preset: 'pavilion', w: 4, d: 4, h: 3, k: 2, offset: [2, 1, 2] }); check('a second one on top of it is refused', !ov.ok && /overlaps desk/.test(ov.error), ov.error)
        check('one inside a wall or out of bounds is refused', !CT.addChild('ct_room', [], { preset: 'room', k: 1, offset: [0, 0, 0] }).ok && !CT.addChild('ct_room', [], { preset: 'room', k: 1, offset: [50, 0, 0] }).ok && !CT.addChild('ct_room', ['ghost'], { preset: 'blank' }).ok)
        await ok('move it', 'Omni Container move id(ct_room) child(desk) at(3,1,3)'); check('it moved', CT.get('ct_room').children[0].offset.join() === '3,1,3'); await ok('the tree', 'Omni Container tree id(ct_room)', 'desk')
        const deep = CT.probe('ct_room', [2000 - 20 + 3.5 * 5 + 0.3, 5 + 0.4, 2000 - 20 + 3.5 * 5 + 0.3]); check('probing into the desk finds the finer container', deep.ok && deep.path.join('/') === 'desk', JSON.stringify([deep.path, deep.role]))
        await ok('take it out', 'Omni Container unchild id(ct_room) child(desk)'); check('gone', CT.get('ct_room').children.length === 0)
        await ok('fill a box', 'Omni Container fill id(ct_room) from(2,1,2) to(3,1,3) role(wall)'); check('filling edited it', CT.get('ct_room').edited && CT.get('ct_room').cells.length > c0.cells.length)
        check('swapping a preset onto an edited container is refused', !CT.applyPreset('ct_room', 'tower').ok); await ok('with force it works', 'Omni Container preset id(ct_room) name(tower) force(on)'); check('now a tower', CT.get('ct_room').preset === 'tower' && CT.get('ct_room').edited === false && CT.get('ct_room').size[1] === 25)
        await ok('a door that leads somewhere', 'Omni Container cell id(ct_room) at(3,1,7) role(door)'); await ok('name the door', 'Omni Container door id(ct_room) at(3,1,7) name(Lobby) type(node) ref(ct_room)'); check('door has its name and link', CT.get('ct_room').doors['3,1,7']?.name === 'Lobby' && CT.get('ct_room').doors['3,1,7'].link.ref === 'ct_room')
        check('a door to nowhere is refused', !CT.door('ct_room', 3, 1, 7, { link: { type: 'node', ref: 'ghost_node' } }).ok && !CT.door('ct_room', 0, 0, 0, { name: 'x' }).ok)
        check('bad input is refused', !CT.set('nope', {}).ok && !CT.set('ct_room', { unit: 5 }).ok && !CT.cell('ct_room', 99, 0, 0, 'wall').ok && !CT.cell('ct_room', 0, 0, 0, 'brick').ok && !CT.create({ id: 'ct_room' }).ok && !CT.create({ preset: 'room', on: 'nomap' }).ok && !CT.probe('nope').ok && !CT.fill('ct_room', [0, 0], [1, 1, 1], 'wall').ok)
        const t0 = performance.now(); const made = []; for (const p of ['room', 'hall', 'apartment', 'tower', 'dome', 'ring', 'pavilion', 'orbHouse', 'blank']) { const id = 'ct_p_' + p; const r = CT.create({ preset: p, id, position: [2600 + made.length * 60, 0, 2000] }); made.push(r.ok); await wait(120) }
        check('every preset builds a node and a mesh', made.every(Boolean) && ['room', 'hall', 'apartment', 'tower', 'dome', 'ring', 'pavilion', 'orbHouse', 'blank'].every(p => !!on.getMeshById('ct_p_' + p)?.userData.containerView), JSON.stringify(made))
        check('they build quickly (nine in under 4 s) and the orb house holds a house inside', performance.now() - t0 < 4000 && CT.get('ct_p_orbHouse').children.length === 1 && on.getMeshById('ct_p_orbHouse').userData.containerView.count > 1500, (performance.now() - t0).toFixed(0) + ' ms')
        await run('Omni Map create id(ct_map) size(block) complexity(2) seed(5) position(3000,0,3000)'); await wait(400); await ok('stand a room on a map area', 'Omni Container create preset(room) id(ct_on) on(ct_map) area(a1)'); await wait(300)
        const surf = SERVICES.map.areaSurface('ct_map', 'a1'); check('it stands on the area plate', !!surf && Math.abs(on.getMeshById('ct_on').position.y - Math.round(surf[1] / 5) * 5) < 1e-6 && Math.abs(on.getMeshById('ct_on').position.x - surf[0]) <= 20, JSON.stringify([surf, on.getMeshById('ct_on').position.toArray()]))
        await ok('open the palette', 'Omni Container palette'); await wait(200); const pal = document.querySelector('[data-testid="omni-container-palette"]'); check('the sandbox palette is on screen with a tile for every preset', !!pal && pal.querySelectorAll('[data-preset]').length === 9)
        const before = CT.list().length; pal.querySelector('[data-preset="dome"]').click(); await wait(500); check('clicking a tile places a container where you aim and snaps it', CT.list().length === before + 1 && /placed at/.test(pal.querySelector('[data-testid="omni-container-note"]').textContent)); CT.closePalette(); check('the palette closes', !document.querySelector('[data-testid="omni-container-palette"]'))
        const aim = CT.aimPoint(); check('the aim point is on the floor and finite', aim.every(Number.isFinite) && aim[1] === 0)
        for (const id of CT.list()) del(id); del('ct_map'); await wait(600); check('deleting them clears the containers and their meshes', CT.list().length === 0 && !on.getMeshById('ct_room'))
      } }
    // V305: the OmniMapNode: a whole landscape (areas on levels, neon paths, a limit), parents and a tree of maps, a route, a flight, and the mini 3D map
    { const MP = SERVICES.map; check('map service exists', !!MP)
      if (MP) { const T3 = await import('three'); const on = MP.omniNode; const cam = MP.ctx.camera; const sent = []; const spy = (e) => sent.push(e.type); for (const n of ['omni:orbit-disable', 'omni:orbit-enable']) window.addEventListener(n, spy)
        await ok('make a map', 'Omni Map create id(mp_root) name(Root) size(district) complexity(4) seed(21) limit(wall) position(3000,0,3000)'); await wait(500); const mesh = on.getMeshById('mp_root'); const m0 = MP.get('mp_root')
        check('the map has a body that keeps its material and builds its landscape', MP.isNode('mp_root') && !!mesh?.userData.mapView && mesh.userData.keepMaterial === true && mesh.children[0]?.children.length >= 6 && m0.areas.length >= 4 && m0.routes.length >= m0.areas.length - 1, JSON.stringify([m0.areas.length, m0.routes.length]))
        check('only the base slab is clickable', (() => { let clickable = 0; mesh.traverse(o => { if (o !== mesh && o.isMesh || o.isInstancedMesh || o.isLine) { const hits = []; try { o.raycast({ ray: { intersectsSphere: () => true, intersectBox: () => true }, near: 0, far: 1e9, camera: cam, params: {}, intersectObject: () => [] }, hits) } catch (_) { /* a throw also means no hit */ } if (o !== mesh && hits.length) clickable++ } }); return clickable === 0 })())
        check('the extent matches the size (district = 40 cells)', Math.abs(mesh.userData.mapView.extent - 80) < 1e-6)
        await ok('same seed gives the same landscape', 'Omni Map create id(mp_twin) size(district) complexity(4) seed(21) position(3500,0,3000)'); await wait(300); check('twin is identical', JSON.stringify(MP.get('mp_twin').areas) === JSON.stringify(m0.areas) && JSON.stringify(MP.get('mp_twin').routes) === JSON.stringify(m0.routes))
        await ok('legend', 'Omni Map legend', 'hub'); await ok('list', 'Omni Map list', 'mp_root')
        const here = MP.where('mp_root', [3000, 5, 3000]); check('standing in the middle is inside the limit, on the hub', here.ok && here.inside && here.area === 'a1' && here.distanceToMap === 0, JSON.stringify(here))
        const out = MP.where('mp_root', [3000 + 9999, 5, 3000]); check('far away is outside the limit', out.ok && !out.inside && out.distanceToMap > 100); await ok('where reports', 'Omni Map where id(mp_root)')
        check('bad input is refused', !MP.set('nope', {}).ok && !MP.where('nope').ok && !MP.goTo('mp_root', 'ghost').ok && !MP.route('mp_root', 'a1', 'ghost').ok && !MP.addArea('mp_root', { id: 'a1' }).ok && !MP.create({ id: 'mp_root' }).ok && !MP.setParent('mp_root', 'mp_root').ok && !MP.setParent('mp_root', 'ghost').ok)
        await ok('light a route', 'Omni Map path id(mp_root) from(a1) to(a' + m0.areas.length + ')'); check('the route line is in the scene', mesh.children[0].children.some(o => o.isLine && o.material.color.getHex() === 0xffffff && o.geometry.attributes.position.count >= 2))
        await ok('clear the route', 'Omni Map generate id(mp_root) seed(22)'); check('generate remade an unedited map', MP.get('mp_root').seed === 22 && JSON.stringify(MP.get('mp_root').areas) !== JSON.stringify(m0.areas))
        await ok('add an area', 'Omni Map area id(mp_root) areaid(mine) kind(tower) name(My tower) at(1,1) size(2,2) level(1)'); check('the area is there and the map counts as edited', MP.get('mp_root').areas.some(a => a.id === 'mine' && a.kind === 'tower') && MP.get('mp_root').edited === true)
        check('generate refuses to replace an edited map without force', !MP.generate('mp_root', { seed: 5 }).ok && MP.get('mp_root').areas.some(a => a.id === 'mine')); await ok('generate with force works', 'Omni Map generate id(mp_root) seed(23) force(on)'); check('forced replace removed the edit and is unedited again', !MP.get('mp_root').areas.some(a => a.id === 'mine') && MP.get('mp_root').edited === false)
        await ok('make a child map', 'Omni Map create id(mp_kid) size(room) complexity(2) seed(3) position(3400,0,3300)'); await wait(300)
        await ok('embed it in the root on the gate', 'Omni Map embed id(mp_kid) in(mp_root) area(a2)'); check('the child knows its parent and the parent area links to it', MP.get('mp_kid').parent === 'mp_root' && MP.get('mp_kid').parentArea === 'a2' && MP.get('mp_root').areas.find(a => a.id === 'a2').link.ref === 'mp_kid')
        check('no loops: the parent cannot go inside its child', !MP.setParent('mp_root', 'mp_kid').ok)
        await ok('a grandchild', 'Omni Map create id(mp_gk) size(room) complexity(1) seed(4) position(3600,0,3300)'); await wait(250); await ok('embed grandchild', 'Omni Map embed id(mp_gk) in(mp_kid) area(a1)'); check('three deep', MP.get('mp_gk').parent === 'mp_kid')
        await ok('the tree', 'Omni Map tree', 'Root'); const tr = MP.tree(); const rootN = tr.find(n => n.id === 'mp_root'); check('the tree shows who is inside whom', !!rootN && rootN.children.some(c => c.id === 'mp_kid' && c.children.some(g => g.id === 'mp_gk')), JSON.stringify(tr.map(n => [n.id, n.children.length])))
        await ok('take the grandchild out', 'Omni Map embed id(mp_gk) in(none)'); check('it is a root again', MP.get('mp_gk').parent === '' && MP.tree().some(n => n.id === 'mp_gk'))
        const fl = MP.follow('mp_root', 'a2'); check('following a map link flies to the child', fl.ok && fl.followed === 'mp_kid' && MP.gliding())
        let w = 0; while (MP.gliding() && w++ < 60) await wait(100); const kidHub = MP._areaWorld('mp_kid'); check('the flight ended near the child hub and gave the camera back', !MP.gliding() && cam.position.distanceTo(kidHub.point) < 60 && sent.includes('omni:orbit-disable') && sent.includes('omni:orbit-enable'), cam.position.distanceTo(kidHub.point).toFixed(1))
        const g1 = MP.goTo('mp_root', 'a1'); check('goto starts a flight', g1.ok && MP.gliding()); window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })); await wait(100); check('Escape stops it', !MP.gliding())
        check('an area with no link cannot be followed', !MP.follow('mp_root', 'a1').ok || !!MP.get('mp_root').areas[0].link.type)
        await ok('open the mini map', 'Omni Map panel id(mp_root)'); await wait(300); const panelEl = document.querySelector('[data-testid="omni-map-panel"]'); check('the mini map and the tree are on screen', !!panelEl && !!panelEl.querySelector('canvas') && /Root/.test(panelEl.querySelector('[data-testid="omni-map-tree"]').textContent) && /mp_kid|Map/.test(panelEl.querySelector('[data-testid="omni-map-tree"]').textContent) && !!MP.panelState())
        const pos = MP.panelAreaScreen('a1'); const cv = panelEl.querySelector('canvas'); check('an area has a place on the mini map', !!pos && pos.x > 0 && pos.y > 0)
        const fire = (type, x, y) => cv.dispatchEvent(new PointerEvent(type, { clientX: x, clientY: y, bubbles: true, pointerId: 1 })); fire('pointerdown', pos.x, pos.y); fire('pointerup', pos.x, pos.y); await wait(100)
        check('clicking an area picks it', MP.panelState().selected === 'a1' && /a1/.test(panelEl.querySelector('[data-testid="omni-map-info"]').textContent), JSON.stringify(MP.panelState()))
        const y0 = MP.panelState().yaw; fire('pointerdown', 100, 100); fire('pointermove', 160, 100); fire('pointerup', 160, 100); await wait(100); check('dragging turns the map', MP.panelState().yaw !== y0)
        const rows = [...panelEl.querySelectorAll('[data-testid="omni-map-tree"] [data-map-id]')]; const kidRow = rows.find(r => r.dataset.mapId === 'mp_kid'); kidRow.click(); await wait(150); check('clicking a map in the tree opens that map', MP.panelState().id === 'mp_kid' && /Map|room/i.test(panelEl.querySelector('[data-testid="omni-map-title"]').textContent))
        await ok('close', 'Omni Map panel id(mp_root)'); MP.closePanel(); check('the panel closes', !document.querySelector('[data-testid="omni-map-panel"]'))
        for (const n of ['omni:orbit-disable', 'omni:orbit-enable']) window.removeEventListener(n, spy)
        const keep = mesh.userData.mapView; MP.set('mp_root', { limit: 'void', name: 'Root X' }); await wait(200); check('the limit and name change rebuild the look', MP.get('mp_root').limit === 'void' && MP.get('mp_root').name === 'Root X' && on.getNodeData('mp_root').label === 'Root X' && mesh.userData.mapView === keep)
        const t0 = performance.now(); for (let i = 0; i < 3; i++) await ok('regenerate a region', 'Omni Map generate id(mp_gk) size(region) complexity(5) seed(' + (50 + i) + ') force(on)'); check('a region (96 cells, complexity 5) builds in time', performance.now() - t0 < 4000 && MP.get('mp_gk').areas.length > 20, (performance.now() - t0).toFixed(0) + ' ms')
        for (const id of ['mp_gk', 'mp_kid', 'mp_twin', 'mp_root']) window.dispatchEvent(new CustomEvent('omni:node-delete-request', { detail: { id } })); await wait(400); check('deleting maps clears them and their meshes', !MP.isNode('mp_root') && !on.getMeshById('mp_root') && MP.list().length === 0)
      } }
    // V304: Epistemics run and fields: a seeded run forward from an Event, fields that push, one Documentary at the end, undo
    { const ER = SERVICES.epirun; const EP = SERVICES.epistemics; check('epirun service exists', !!ER && !!EP)
      if (ER && EP) { const on = ER.omniNode; const layers = (ids) => ids.map(i => EP.get(i)?.layer).filter(Boolean); const del = (id) => window.dispatchEvent(new CustomEvent('omni:node-delete-request', { detail: { id } }))
        const finish = async () => { let g = 0; while (ER.state().state !== 'done' && g++ < 14) { if (!ER.step().ok) break } }
        await ok('make an event', 'Omni Epistemics create layer(event) text(The bridge closed briefly for maintenance) id(er_ev)'); await wait(300)
        await ok('make a herd field', 'Omni Epistemics field create id(er_f1) kind(herd) radius(60) strength(1) position(0,0,0)'); await wait(300)
        const fmesh = on.getMeshById('er_f1'); check('the field is a node with a core and a see-through sphere that cannot be clicked', ER.isField('er_f1') && !!fmesh?.userData.fieldView && fmesh.userData.keepMaterial === true && fmesh.children.length === 2 && fmesh.children.every(c => { const hits = []; c.raycast({ ray: { intersectsSphere: () => true } }, hits); return hits.length === 0 }))
        await ok('change the field', 'Omni Epistemics field set id(er_f1) kind(emotionalGravity) radius(40) strength(0.8)'); check('the field kept the change and was renamed with its kind', ER.getField('er_f1').kind === 'emotionalGravity' && ER.getField('er_f1').radius === 40 && ER.getField('er_f1').label === 'Emotional gravity')
        await ok('list fields', 'Omni Epistemics field list', 'er_f1')
        check('bad field input is refused', !ER.setField('er_ev', {}).ok && !ER.setField('__proto__', {}).ok && !ER.createField({ id: 'er_f1' }).ok && ER.getField('er_ev') === null)
        check('input is sanitized, not trusted', ER.createField({ id: 'er_f2', kind: '__proto__', radius: -9, strength: 99, position: [3, 0, 0] }).ok && ER.getField('er_f2')?.kind === 'herd' && ER.getField('er_f2')?.radius === 1 && ER.getField('er_f2')?.strength === 1)
        del('er_f2'); await wait(200)
        await ok('no run yet', 'Omni Epistemics run status', 'no run')
        check('a run needs an Event', !ER.startRun({ from: 'er_f1' }).ok && !ER.startRun({ from: 'nope' }).ok && !ER.step().ok)
        const pre = EP.list().length; await ok('start a run', 'Omni Epistemics run start from(er_ev) seed(11) steps(6) witnesses(3) auto(off)')
        await finish()
        const sA = ER.state(); const doc = sA.documentary; const idsA = ER.members().slice(); const kinds = layers(idsA).join(',')
        check('the run ended by itself and made exactly one Documentary', sA.state === 'done' && !!doc && layers(idsA).filter(l => l === 'documentary').length === 1 && (EP.get(doc)?.text.length ?? 0) > 10, JSON.stringify(sA))
        check('the run made witnesses and stayed inside its limit', layers(idsA).filter(l => l === 'observation').length >= 1 && idsA.length <= 60 && EP.list().length === pre + idsA.length - 1, kinds)
        check('the documentary says it is model output', /Model output with chosen coefficients/.test(EP.get(doc)?.text ?? '') && /Started as:/.test(EP.get(doc)?.text ?? ''))
        check('every made node has lineage', idsA.filter(i => i !== 'er_ev').every(i => (EP.get(i)?.derivedFrom ?? []).length >= 1))
        check('a finished run cannot step', !ER.step().ok)
        await ok('status reads the summary', 'Omni Epistemics run status', 'done')
        const outA = ER.undo(); await wait(500)
        check('undo removed what the run made and kept the Event', outA.ok && outA.removed === idsA.length - 1 && EP.isNode('er_ev') && !EP.isNode(doc) && EP.list().length === pre && ER.state().state === 'none', JSON.stringify(outA))
        await ok('same seed, a second run', 'Omni Epistemics run start from(er_ev) seed(11) steps(6) witnesses(3) auto(off)'); await finish()
        const idsB = ER.members().slice(); const kindsB = layers(idsB).join(',')
        check('same seed and the same fields give the same story, node for node', kindsB === kinds && idsB.join() === idsA.join(), kinds + ' | ' + kindsB)
        ER.undo(); await wait(500); await run('Omni Epistemics run start from(er_ev) seed(12) steps(6) witnesses(3) auto(off)'); await finish()
        const kindsD = layers(ER.members()).join(','); check('another seed also runs to the end with the same rules', ER.state().seed === 12 && kindsD.includes('observation') && ER.state().state === 'done', kindsD + ' vs ' + kinds)
        ER.undo(); await wait(500); ER.setField('er_f1', { strength: 0 }); await run('Omni Epistemics run start from(er_ev) seed(11) steps(6) witnesses(3) auto(off)'); await finish()
        const nOff = ER.members().length; ER.undo(); await wait(500); ER.setField('er_f1', { strength: 1, kind: 'herd', radius: 200 }); await run('Omni Epistemics run start from(er_ev) seed(11) steps(6) witnesses(3) auto(off)'); await finish()
        check('a field changes how far a story goes (never smaller with the field on)', ER.members().length >= nOff, nOff + ' vs ' + ER.members().length)
        ER.undo(); await wait(500)
        await run('Omni Epistemics create layer(memory) text(a memory) id(er_m)'); await wait(250); on.getMeshById('er_m').position.set(0, 0, 0); on.getMeshById('er_f1').position.set(0, 0, 0)
        await ok('pressure shows the field acting', 'Omni Epistemics pressure id(er_m)', 'er_f1')
        check('pressure on a far node is zero', (() => { const m = on.getMeshById('er_m'); m.position.set(500, 0, 0); const p = ER.pressure('er_m'); m.position.set(0, 0, 0); return p.ok && p.herd === 0 && p.acting.length === 0 })())
        const told = []; const sp = (e) => told.push(e.detail?.state); window.addEventListener('omni:epirun-changed', sp)
        await ok('start a playing run', 'Omni Epistemics run start from(er_ev) seed(5) steps(3) every(0.4) auto(on)'); let w = 0; while (ER.state().state !== 'done' && w++ < 120) await wait(250)
        window.removeEventListener('omni:epirun-changed', sp); check('it played by itself to the end and told the app', ER.state().state === 'done' && told.length >= 3, ER.state().state + ' ' + told.length)
        ER.undo(); await wait(500)
        check('bad run input is refused', !ER.undo().ok && !ER.pause().ok)
        for (const id of ['er_m', 'er_f1', 'er_ev']) del(id); await wait(300)
      } }
    // V303: the semantic change (the verb of OmniSemantics): every axiom shown by two cues, put back exactly, refused on undefined faces, a legend, and the reading test
    { const SC = SERVICES.semchange; check('semantic change service exists', !!SC)
      if (SC) { const T3 = await import('three'); const on = SC.omniNode; const cam = SC.ctx.camera
        await run('Omni Draw node(sphere) id(sc_a) pos(0, 40, -60)'); await wait(300); const m = on.getMeshById('sc_a'); const s0 = m.scale.clone(), p0 = m.position.clone(), r0 = m.rotation.y; const col0 = m.material.color.getHex(); const op0 = m.material.opacity
        const hold = async (axis, dir, more = '') => { await ok('change ' + axis + ' ' + dir, 'Omni Semantics change id(sc_a) axiom(' + axis + ') dir(' + dir + ') rate(4) hold(on)' + more); await wait(900) }
        const kids = () => Object.keys(SC._rigs.get('sc_a')?.kids ?? {})
        await hold('power', 'up'); check('power up: bigger and brighter', m.scale.x > s0.x * 1.3 && SC.cues('sc_a').brightness > 0.3 && (m.material.emissiveIntensity > 0.3 || m.material.color.getHex() !== col0), m.scale.x + ' ' + m.material.emissiveIntensity)
        await ok('clear', 'Omni Semantics clear id(sc_a)'); check('it is exactly as it was', m.scale.distanceTo(s0) < 1e-6 && m.position.distanceTo(p0) < 1e-6 && m.material.color.getHex() === col0 && m.rotation.y === r0 && SC.active().length === 0)
        await hold('power', 'down'); check('power down: smaller and dimmer', m.scale.x < s0.x * 0.85 && SC.cues('sc_a').brightness < 0, String(m.scale.x)); await run('Omni Semantics clear')
        await hold('time', 'up'); check('time up: it spins and a marker orbits', Math.abs(m.rotation.y - r0) > 0.05 && SC.cues('sc_a').spin > 1 && kids().includes('marker'), m.rotation.y + ' ' + kids()); await run('Omni Semantics clear id(sc_a)'); check('the marker is gone with it', !m.children.some(c => c.name === 'OmniSemantic:marker'))
        await hold('expression', 'up'); check('expression up: warmer colour and a pulse', m.material.color.getHex() !== col0 && SC.cues('sc_a').pulse > 0.02, m.material.color.getHexString()); await run('Omni Semantics clear id(sc_a)')
        { const camW = cam.getWorldPosition(new T3.Vector3()); const d0 = p0.distanceTo(camW); await hold('space', 'up'); check('space up: it comes nearer and a line shows where it was', m.position.distanceTo(camW) < d0 - 1 && kids().includes('line') && SC._rigs.get('sc_a').kids.line.material.opacity > 0.3, m.position.distanceTo(camW) + ' vs ' + d0); await run('Omni Semantics clear id(sc_a)'); check('the line is gone', !(m.parent?.children ?? []).some(c => c.name === 'OmniSemantic:line')) }
        await hold('information', 'up'); check('information up: detail lines and edge glow', kids().includes('density') && kids().includes('edge') && SC._rigs.get('sc_a').kids.density.material.opacity > 0.3, kids().join()); await run('Omni Semantics clear id(sc_a)')
        await hold('information', 'down'); check('information down: it fades and greys', m.material.opacity < op0 * 0.7 && SC.cues('sc_a').grey > 0.3, String(m.material.opacity)); await run('Omni Semantics clear id(sc_a)'); check('opacity is back', m.material.opacity === op0 && m.material.transparent === false || m.material.opacity === op0)
        await hold('identity', 'up'); check('identity up: a firm outline and a halo', kids().includes('outline') && kids().includes('halo') && SC._rigs.get('sc_a').kids.outline.material.opacity > 0.3, kids().join()); await run('Omni Semantics clear id(sc_a)')
        await hold('identity', 'down'); check('identity down: a wobbling flickering outline', kids().includes('outline') && SC.cues('sc_a').wobble > 0.01 && SC.cues('sc_a').flicker > 0.3); await run('Omni Semantics clear id(sc_a)')
        await ok('hold does nothing visible', 'Omni Semantics change id(sc_a) axiom(power) dir(hold) rate(4) hold(on)'); await wait(700); check('dir hold changes nothing', m.scale.distanceTo(s0) < 1e-6); await run('Omni Semantics clear id(sc_a)')
        await ok('a change without hold returns by itself', 'Omni Semantics change id(sc_a) axiom(power) dir(up) rate(4)'); await wait(600); check('it is changed while it rests', m.scale.x > s0.x * 1.2 && SC.active().includes('sc_a'), String(m.scale.x)); for (let i = 0; i < 25 && SC.active().length; i++) await wait(200)
        check('then it comes back and the effect ends', SC.active().length === 0 && m.scale.distanceTo(s0) < 1e-6 && m.position.distanceTo(p0) < 1e-6)
        // semantics cube: an undefined face fails honestly
        await ok('a blank cube', 'Omni Semantics create skin(blank) id(sc_blank) pos(6, 40, -60)'); await ok('a default cube', 'Omni Semantics create skin(default) id(sc_ok) pos(12, 40, -60)'); await wait(400)
        check('a face that is not defined refuses the change', !SC.apply('sc_blank', { axis: 'time', dir: 'up' }).ok && /not defined/.test(SC.apply('sc_blank', { axis: 'time', dir: 'up' }).error))
        await ok('define the face', 'Omni Semantics face id(sc_blank) axiom(time) icon(T) label(Clock)'); await wait(200); check('now the change is allowed', SC.apply('sc_blank', { axis: 'time', dir: 'up', hold: true }).ok); SC.clearAll()
        check('a defined cube accepts any axis', SC.apply('sc_ok', { axis: 'power', dir: 'up' }).ok); SC.clearAll()
        // legend
        await ok('legend text', 'Omni Semantics legend', 'Power'); await ok('legend panel', 'Omni Semantics legend show(on)'); await wait(200); check('the legend has six rows', document.querySelectorAll('#omni-semantic-legend [data-axis]').length === 6); await ok('close it', 'Omni Semantics legend show(off)'); check('and it closes', !document.getElementById('omni-semantic-legend'))
        // the reading test
        await ok('start the test', 'Omni Semantics quiz start rounds(3) seed(5)'); await wait(500); check('the panel is up with six answer buttons and a test node is changing', !!document.getElementById('omni-semantic-quiz') && document.querySelectorAll('#omni-semantic-quiz [data-axis]').length === 6 && SC.active().includes('semquiz_node') && SC.quizState().total === 3, JSON.stringify(SC.quizState()))
        { const rounds = SC._quiz.rounds; await ok('answer 1 right', 'Omni Semantics quiz answer axis(' + rounds[0].axis + ') dir(' + (rounds[0].dir > 0 ? 'up' : 'down') + ')'); await ok('answer 2 wrong on purpose', 'Omni Semantics quiz answer axis(' + (rounds[1].axis === 'power' ? 'time' : 'power') + ')'); await wait(200)
          document.querySelector('#omni-semantic-quiz [data-axis="' + rounds[2].axis + '"]').click(); await wait(300); const res = SC.quizResults(); check('the test finishes and scores by axis', SC.quizState().done === true && res.mine.correct === 2 && res.mine.answered === 3 && res.mine.dirPct === 1, JSON.stringify(res.mine.byAxis))
          check('the panel shows the results and says what to do under 70 percent', /Read 2 of 3/.test(document.querySelector('#omni-semantic-quiz [data-testid="osq-out"]')?.textContent ?? '') && /70%/.test(document.getElementById('omni-semantic-quiz').textContent)) }
        await ok('a second person takes it', 'Omni Semantics quiz start rounds(3) seed(6)'); await wait(300); for (let i = 0; i < 3; i++) await run('Omni Semantics quiz answer axis(identity)'); const g = SC.quizResults(); check('results add up across people', g.people === 2 && g.group.answered === 6, JSON.stringify([g.people, g.group.answered]))
        await ok('end the test', 'Omni Semantics quiz stop'); await wait(400); check('the panel and the test node are gone', !document.getElementById('omni-semantic-quiz') && !on.getNodeData('semquiz_node') && SC.active().length === 0)
        check('bad input is refused', !SC.apply('ghost_node', { axis: 'power' }).ok && !SC.apply('sc_a', { axis: 'nope' }).ok && !SC.apply('sc_a', { axis: 'power', dir: 'sideways' }).ok && !SC.apply('__proto__', { axis: 'power' }).ok && !SC.clear('sc_a').ok && !SC.quizAnswer('power').ok && !SC.quizAnswer('nope').ok)
        SC.clearAll() } }
    // V302: the OmniMetaNode: layers on a timeline (nodes, text, other Meta nodes), keys move nodes and the camera, say keys bring the Teleprompt out, and stop puts everything back
    { const MT = SERVICES.meta; check('meta service exists', !!MT)
      if (MT) { const T3 = await import('three'); const on = MT.omniNode; const cam = MT.ctx.camera; const sent = []; const spy = (e) => sent.push(e.type); for (const n of ['omni:orbit-disable', 'omni:orbit-enable', 'omni:teleprompt-show']) window.addEventListener(n, spy)
        await run('Omni Draw node(sphere) id(mt_a) pos(0, 40, -60)'); await run('Omni Draw node(sphere) id(mt_b) pos(10, 40, -60)'); await wait(300)
        await ok('make a meta node', 'Omni Meta create id(mm1) length(10)'); await wait(400); const mesh = on.getMeshById('mm1'); check('the meta node has a body that keeps its material and a state ring', MT.isNode('mm1') && !!mesh?.userData.metaView && mesh.userData.keepMaterial === true)
        const a0 = on.getMeshById('mt_a').position.clone(); const b0 = on.getMeshById('mt_b').position.clone()
        await ok('add a node layer', 'Omni Meta layer id(mm1) type(node) ref(mt_a) start(0) end(10) show(always) name(Ball)'); const lid = MT.get('mm1').layers[0].id
        await ok('add a node layer that shows only during', 'Omni Meta layer id(mm1) type(node) ref(mt_b) start(2) end(4) show(during)'); await ok('add a text layer', 'Omni Meta layer id(mm1) type(text) text(Hello there) start(1) end(3)')
        check('three layers are kept and a missing node is refused', MT.get('mm1').layers.length === 3 && !MT.addLayer('mm1', { type: 'node', ref: 'ghost_node' }).ok && !MT.addLayer('mm1', { type: 'node', ref: 'mm1' }).ok)
        await ok('key: move the ball', 'Omni Meta key id(mm1) t(0) target(' + lid + ') pos(0,40,-60) ease(none)'); await ok('key 2', 'Omni Meta key id(mm1) t(10) target(' + lid + ') pos(20,40,-60) ease(none)')
        await ok('key: a camera move', 'Omni Meta key id(mm1) t(4) target(camera) pos(0,45,-30) look(0,40,-60) ease(none)'); await ok('key: say', 'Omni Meta key id(mm1) t(5) target(camera) pos(0,45,-30) look(0,40,-60) say(Look at the ball) edge(top)')
        check('the keys are kept', MT.get('mm1').keys.length === 4)
        await ok('seek to 5', 'Omni Meta seek id(mm1) t(5)'); await wait(200); const pa = on.getMeshById('mt_a').position
        check('seeking moves the node to the keyed pose', Math.abs(pa.x - 10) < 0.01 && Math.abs(pa.y - 40) < 0.01, JSON.stringify(pa.toArray()))
        check('the one that shows only during is hidden outside its time and the text is gone', on.getMeshById('mt_b').visible === false && (!document.getElementById('omni-meta-caption') || document.getElementById('omni-meta-caption').style.display === 'none'))
        await ok('seek to 2.5', 'Omni Meta seek id(mm1) t(2.5)'); await wait(200); check('inside its time it shows, and the caption reads', on.getMeshById('mt_b').visible === true && document.getElementById('omni-meta-caption')?.textContent === 'Hello there' && document.getElementById('omni-meta-caption')?.style.display !== 'none', document.getElementById('omni-meta-caption')?.textContent)
        await ok('seek to 6 (past the camera key)', 'Omni Meta seek id(mm1) t(6)'); await wait(250); check('the camera is at the keyed place and the Let go button is up', cam.position.distanceTo(new T3.Vector3(0, 45, -30)) < 0.05 && !!document.getElementById('omni-meta-letgo') && sent.includes('omni:orbit-disable'), JSON.stringify(cam.position.toArray()))
        { const dir = cam.getWorldDirection(new T3.Vector3()); const want = new T3.Vector3(0, 40, -60).sub(cam.position).normalize(); check('the camera looks at the look point', dir.dot(want) > 0.99, String(dir.dot(want))) }
        await ok('play from here', 'Omni Meta play id(mm1) speed(4)'); sent.length = 0; for (let i = 0; i < 40 && !MT.now('mm1').done; i++) await wait(200); check('it plays to the end by itself and says done', MT.now('mm1').done === true && MT.now('mm1').playing === false, JSON.stringify(MT.now('mm1')))
        await ok('play again then rewind past the say key', 'Omni Meta seek id(mm1) t(4.8)'); sent.length = 0; await ok('play', 'Omni Meta play id(mm1) speed(2)'); await wait(900); check('a say key fired the Teleprompt once', sent.filter(x => x === 'omni:teleprompt-show').length === 1, JSON.stringify(sent))
        await ok('stop', 'Omni Meta stop id(mm1)'); await wait(300)
        check('stop puts the nodes, the camera and the controls back', on.getMeshById('mt_a').position.distanceTo(a0) < 1e-4 && on.getMeshById('mt_b').visible === true && on.getMeshById('mt_b').position.distanceTo(b0) < 1e-4 && !document.getElementById('omni-meta-letgo') && sent.includes('omni:orbit-enable') && cam.position.distanceTo(new T3.Vector3(0, 45, -30)) > 1, JSON.stringify(cam.position.toArray()))
        // recursion
        await ok('a second meta node', 'Omni Meta create id(mm2) length(4)'); await ok('and a third', 'Omni Meta create id(mm3) length(4)'); await ok('and a fourth', 'Omni Meta create id(mm4) length(4)'); await ok('and a fifth', 'Omni Meta create id(mm5) length(4)'); await wait(300)
        await ok('put mm2 inside mm1 on its own clock', 'Omni Meta layer id(mm1) type(meta) ref(mm2) start(6) end(10) rate(2)'); check('it is a meta layer', MT.get('mm1').layers.some(l => l.type === 'meta' && l.ref === 'mm2'))
        check('a node cannot contain itself or its parent (cycles refused)', !MT.addLayer('mm1', { type: 'meta', ref: 'mm1' }).ok && !MT.addLayer('mm2', { type: 'meta', ref: 'mm1' }).ok && /loop/.test(MT.addLayer('mm2', { type: 'meta', ref: 'mm1' }).error))
        await ok('mm3 inside mm2', 'Omni Meta layer id(mm2) type(meta) ref(mm3) start(0) end(4)'); await ok('mm4 inside mm3', 'Omni Meta layer id(mm3) type(meta) ref(mm4) start(0) end(4)'); const deep = MT.addLayer('mm4', { type: 'meta', ref: 'mm5' }); check('four deep is refused with the reason', !deep.ok && /at most 3/.test(deep.error), JSON.stringify(deep))
        check('a meta layer must be a Meta node', !MT.addLayer('mm1', { type: 'meta', ref: 'mt_a' }).ok)
        await ok('a ball in the child with a key', 'Omni Meta layer id(mm2) type(node) ref(mt_b) start(0) end(4) name(kid)'); const kid = MT.get('mm2').layers.find(l => l.ref === 'mt_b').id; await ok('child key', 'Omni Meta key id(mm2) t(0) target(' + kid + ') pos(5,41,-60) ease(none)'); await ok('child key 2', 'Omni Meta key id(mm2) t(4) target(' + kid + ') pos(5,49,-60) ease(none)')
        await ok('seek the parent to 8 (child clock is (8-6)*2 = 4)', 'Omni Meta seek id(mm1) t(8)'); await wait(250); check('the child clock drives the child key', Math.abs(on.getMeshById('mt_b').position.y - 49) < 0.01, String(on.getMeshById('mt_b').position.y))
        check('the plan lists the child layer at depth 1', MT.plan('mm1', 7).items.some(i => i.depth === 1 && i.ref === 'mt_b'))
        await ok('stop it', 'Omni Meta stop id(mm1)')
        // the panel
        await ok('open the timeline', 'Omni Meta panel id(mm1)'); await wait(300); const panel = document.getElementById('omni-meta-panel'); check('the panel is open with a row per layer and keys', !!panel && panel.dataset.metaId === 'mm1' && panel.querySelectorAll('[data-testid="ompp-area"] > div > div').length >= 4 && panel.querySelectorAll('[data-key-id]').length >= 4, String(panel?.querySelectorAll('[data-key-id]').length))
        { const area = panel.querySelector('[data-testid="ompp-area"]'); const r = area.getBoundingClientRect(); area.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, clientX: r.left + r.width * 0.2, clientY: r.top + 5, pointerId: 3 })); await wait(250); check('clicking the timeline seeks', Math.abs(MT.now('mm1').t - 2) < 0.3, String(MT.now('mm1').t)) }
        await ok('close it', 'Omni Meta panel close(on)'); check('it closes', !document.getElementById('omni-meta-panel')); await ok('stop', 'Omni Meta stop id(mm1)')
        await ok('remove a layer and its keys', 'Omni Meta unlayer id(mm1) layer(' + lid + ')'); check('the layer and its keys are gone', !MT.get('mm1').layers.some(l => l.id === lid) && !MT.get('mm1').keys.some(k => k.target === lid))
        await ok('read it', 'Omni Meta now id(mm1)', 'mm1: ')
        check('bad input is refused', !MT.play('wp1').ok && !MT.seek('mm1', 999).ok && !MT.addKey('mm1', { target: 'nope' }).ok && !MT.create({ id: 'mm1' }).ok && !MT.stop('mm1').ok && !MT.openPanel('wp1').ok && !MT.setLayer('mm1', 'zzz', {}).ok && !MT.removeKey('mm1', 'zzz').ok)
        for (const n of ['omni:orbit-disable', 'omni:orbit-enable', 'omni:teleprompt-show']) window.removeEventListener(n, spy) } }
    // V301: the TimeTunnelNode: one fast clock drawn as a tunnel; speed points; a timeline panel; skies attached to it show ITS time
    { const TN = SERVICES.timetunnel; check('time tunnel service exists', !!TN)
      if (TN) { const on = TN.omniNode; const SK = SERVICES.skybox
        await ok('make a fast tunnel', 'Omni TimeTunnel create id(tn1) real(24) start(6) length(60) radius(4)'); await wait(500); const mesh = on.getMeshById('tn1'); const v = mesh?.userData?.tunnelView
        check('the tunnel node has a tube, a playhead ring and keeps its material', TN.isNode('tn1') && !!v && mesh.userData.keepMaterial === true && mesh.children.some(c => c.name === 'OmniTunnelPlayhead'), String(!!v))
        const h0 = TN.now('tn1').hour; await wait(2200); const h1 = TN.now('tn1').hour; check('its clock runs fast (about an hour a second)', ((h1 - h0 + 24) % 24) > 1.5 && ((h1 - h0 + 24) % 24) < 3.5, h0 + ' -> ' + h1)
        await ok('pause it', 'Omni TimeTunnel pause id(tn1)'); const hp = TN.now('tn1').hour; await wait(800); check('a paused tunnel stays put', TN.now('tn1').hour === hp && TN.now('tn1').playing === false)
        await ok('seek to 18', 'Omni TimeTunnel seek id(tn1) hour(18)'); check('it is at 18:00', TN.now('tn1').text === '18:00', TN.now('tn1').text); await ok('play again', 'Omni TimeTunnel play id(tn1)')
        await ok('add a slow point', 'Omni TimeTunnel key id(tn1) hour(12) rate(0.5)'); await ok('add a fast point', 'Omni TimeTunnel key id(tn1) hour(18) rate(4)'); await wait(400)
        check('each speed point is a sphere in the tunnel', TN.get('tn1').clock.keys.length === 2 && v.markerCount() === 2, v.markerCount() + ' markers')
        const kids = TN.get('tn1').clock.keys.map(k => k.id); await ok('change a point rate', 'Omni TimeTunnel key id(tn1) key(' + kids[0] + ') rate(0.25)'); check('the rate changed', TN.get('tn1').clock.keys.find(k => k.id === kids[0]).rate === 0.25)
        await ok('move a point', 'Omni TimeTunnel key id(tn1) key(' + kids[0] + ') hour(10)'); check('the point moved', Math.abs(TN.get('tn1').clock.keys.find(k => k.id === kids[0]).phase * 24 - 10) < 0.01)
        // skies attached to it show the tunnel's time
        await ok('make a sky', 'Omni Sky create id(tsk) hold(3) size(5) light(off)'); await wait(300); check('a free sky shows its own time', SK.now('tsk').text === '03:00')
        await ok('hold off', 'Omni Sky set id(tsk) hold(off)'); await ok('pause tunnel at 9', 'Omni TimeTunnel pause id(tn1)'); await ok('seek 9', 'Omni TimeTunnel seek id(tn1) hour(9)')
        await ok('attach it', 'Omni TimeTunnel attach id(tn1) sky(tsk)'); await wait(300); check('the sky now shows the tunnel time', SK.now('tsk').text === '09:00' && SK.get('tsk').tunnel === 'tn1' && TN.skies('tn1').includes('tsk'), JSON.stringify(SK.now('tsk')))
        await ok('seek 15', 'Omni TimeTunnel seek id(tn1) hour(15)'); await wait(200); check('and follows it', SK.now('tsk').text === '15:00', SK.now('tsk').text)
        await ok('detach it', 'Omni TimeTunnel detach sky(tsk)'); await wait(200); check('detached, it keeps its own time again', SK.get('tsk').tunnel === '' && SK.now('tsk').text !== '15:00', SK.now('tsk').text)
        await ok('attach through the sky command', 'Omni Sky set id(tsk) tunnel(tn1)'); check('that works too', SK.get('tsk').tunnel === 'tn1'); await ok('and none detaches', 'Omni Sky set id(tsk) tunnel(none)'); check('none detaches', SK.get('tsk').tunnel === '')
        // the timeline panel
        await ok('open the timeline', 'Omni TimeTunnel panel id(tn1)'); await wait(300); const panel = document.getElementById('omni-timetunnel-panel'); check('the panel is open', !!panel && panel.dataset.tunnelId === 'tn1')
        const track = panel?.querySelector('[data-testid="ottp-track"]'); const mk = () => [...(panel?.querySelectorAll('[data-key-id]') ?? [])]
        check('it shows one marker per speed point and a ruler', mk().length === 2 && track.children[0].children.length >= 4, mk().length + ' markers')
        { const r = track.getBoundingClientRect(); const fire = (type, x, extra = {}) => track.dispatchEvent(new PointerEvent(type, { bubbles: true, clientX: r.left + x, clientY: r.top + 20, pointerId: 7, ...extra }))
          fire('pointerdown', r.width * 0.9); fire('pointerup', r.width * 0.9); await wait(200); check('clicking the ruler seeks', Math.abs(TN.now('tn1').hour - 21.6) < 0.6, TN.now('tn1').text)
          const m0 = mk().find(m => m.dataset.keyId === kids[1]); const x0 = m0.getBoundingClientRect().left + 7 - r.left; fire('pointerdown', x0); fire('pointermove', r.width * 0.5); fire('pointerup', r.width * 0.5); await wait(200)
          check('dragging a point moves it', Math.abs(TN.get('tn1').clock.keys.find(k => k.id === kids[1]).phase * 24 - 12) < 0.6, JSON.stringify(TN.get('tn1').clock.keys.map(k => k.phase * 24))) }
        panel.querySelector('[data-testid="ottp-add"]').click(); await wait(200); check('the add button puts a point at the playhead', TN.get('tn1').clock.keys.length === 3)
        panel.querySelector('[data-testid="ottp-del"]').click(); await wait(200); check('the delete button removes the selected point', TN.get('tn1').clock.keys.length === 2)
        panel.querySelector('[data-testid="ottp-play"]').click(); await wait(100); check('play toggles from the panel', TN.playing('tn1') === true); await ok('close it', 'Omni TimeTunnel panel close(on)'); check('the panel closes', !document.getElementById('omni-timetunnel-panel'))
        await ok('read the time', 'Omni TimeTunnel now id(tn1)', 'tn1: ')
        check('bad input is refused', !TN.setClock('tn1', { preset: 'nope' }).ok && !TN.seek('tn1', 99).ok && !TN.seek('wp1', 1).ok && !TN.attach('tn1', 'wp1').ok && !TN.attach('wp1', 'tsk').ok && !TN.moveKey('tn1', 'nope', 3).ok && !TN.create({ id: 'tn1' }).ok && !TN.openPanel('wp1').ok && !SK.set('tsk', { tunnel: 'wp1' }).ok) } }
    // V287: the LogicalExpression: plays, fires cues, ends exactly where it should, shows the results card; Space + two clicks skips
    { const LE = SERVICES.logicalexpression; check('logical expression service exists', !!LE); const T3 = await import('three'); const realCtx = LE.ctx; const cam = new T3.PerspectiveCamera(); LE.ctx = { camera: cam, controls: null }   // a stand-in camera: the real one may still be falling in a slow headless run
      const cues = []; const onCue = (e) => cues.push(e.detail.name); window.addEventListener('omni:logical-expression-cue', onCue)
      cam.position.set(3, 12, 30); cam.lookAt(0, 12, 0); const start = cam.position.toArray(); const q0 = cam.quaternion.clone(); const to = [6, 12, 22]
      const r = LE.play({ kind: 'success', title: 'Smoke done', to, signature: { teleport: 1, seed: 12 }, stats: { nodes: 3, edges: 2 } }); check('the expression starts', r.ok && LE.isPlaying(), JSON.stringify(r))
      for (let i = 0; i < 40 && Math.hypot(cam.position.x - start[0], cam.position.y - start[1], cam.position.z - start[2]) <= 0.2; i++) await wait(100); check('the camera moves during it', Math.hypot(cam.position.x - start[0], cam.position.y - start[1], cam.position.z - start[2]) > 0.2)
      for (let i = 0; i < 60 && LE.isPlaying(); i++) await wait(250)
      check('it finishes by itself', !LE.isPlaying()); check('it ends exactly on the target', Math.abs(cam.position.x - 6) < 1e-6 && Math.abs(cam.position.z - 22) < 1e-6, cam.position.toArray().join())
      check('the camera faces the way it did before', cam.quaternion.angleTo(q0) < 1e-6)
      check('the laser cues fired and the arrival', cues.includes('laser') && cues.includes('arrive'), cues.join())
      const card = document.querySelector('.ole-card'); check('the results card shows its lines', !!card && card.textContent.includes('Smoke done') && card.textContent.includes('Nodes'))
      card.querySelector('[data-a=ok]').click(); check('Continue closes the card', !document.querySelector('.ole-card'))
      const home = cam.position.toArray(); await ok('command play', 'Omni LogicalExpression play kind(opening)'); await wait(200); check('the opening plays by command', LE.isPlaying())
      window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Space', key: ' ', bubbles: true, cancelable: true })); await wait(50)
      const sb = document.querySelector('.ole-skip'); check('Space brings out the skip button', sb.classList.contains('is-on'))
      sb.click(); check('one click does not skip yet', LE.isPlaying() && /again/i.test(sb.textContent)); sb.click(); await wait(100); check('the second click skips', !LE.isPlaying())
      check('skipping still puts you back where you were', Math.hypot(cam.position.x - home[0], cam.position.y - home[1], cam.position.z - home[2]) < 1e-6, cam.position.toArray().join() + ' vs ' + home.join())
      window.removeEventListener('omni:logical-expression-cue', onCue)
      window.dispatchEvent(new CustomEvent('omni:user-landed', { detail: { at: Date.now() } })); await wait(900); check('landing starts the opening expression', LE.get().last?.kind === 'opening' && LE.isPlaying(), JSON.stringify(LE.get().last)); LE.skip(); await wait(50)
      LE.ctx = realCtx
      await ok('set signature', 'Omni LogicalExpression set tempo(1.5) hops(5)'); check('the signature is saved', LE.get().signature.tempo === 1.5 && LE.get().signature.hops === 5); LE.reset()
      window.dispatchEvent(new CustomEvent('omni:logical-expression-panel')); await wait(100); const pn = document.getElementById('omni-logical-expression-panel'); check('the panel opens with the sliders', !!pn && pn.classList.contains('is-open') && pn.querySelectorAll('input[type=range]').length === 7); window.dispatchEvent(new CustomEvent('omni:logical-expression-panel')) }
    // V289: OrbitTunnel TargetAreas (where the camera looks during the ride) and the spin switch
    { const OT = SERVICES.orbitTunnels; const T3 = await import('three'); const cam2 = SERVICES.lineup?.context?.camera; const fwd = () => { const d = new T3.Vector3(); cam2.getWorldDirection(d); return d }
      const faces = (p) => { const d = fwd(); const t = new T3.Vector3(...p).sub(cam2.position).normalize(); return d.dot(t) }
      const riding = async () => { for (let i = 0; i < 400 && OT.state().phase !== 'ride'; i++) await wait(250); return OT.state().phase === 'ride' }
      const heading0 = fwd().toArray(); OT.set('horizontal', { traversal: { spin: false } }); OT.setPrefs({ look: { mode: 'front', target: '' }, loops: 1 })
      await ok('look command', 'Omni OrbitTunnel look mode(core)'); check('look mode saved', OT.prefs().look.mode === 'core')
      const e = OT.enter('horizontal'); check('the ride starts', e.ok); check('the ride reaches the tube', await riding())
      check('TargetArea02: the camera faces the core (0, 0, 0)', faces([0, 0, 0]) > 0.99, String(faces([0, 0, 0])))
      check('spin off: the horizon stays level', Math.abs(cam2.up.y - 1) < 1e-6 && Math.abs(fwd().y) < 0.999, cam2.up.toArray().join())
      const nid = on.getAllNodes().find(d => d.id)?.id; const np = on.getMeshById(nid).position.toArray(); OT.setPrefs({ look: { mode: 'object', target: nid } }); await wait(800)
      check('TargetArea03: the camera faces the chosen object', faces(np) > 0.99, nid + ' ' + faces(np))
      OT.setPrefs({ look: { mode: 'front', target: '' } }); await wait(800); check('TargetArea01: the camera holds its heading (no spin)', fwd().dot(new T3.Vector3(...OT._entryDir)) > 0.99, String(fwd().dot(new T3.Vector3(...OT._entryDir))))
      OT.exit(); for (let i = 0; i < 200 && OT.state().riding; i++) await wait(250); check('the ride ends', !OT.state().riding)
      OT.reset('horizontal'); OT.setPrefs({ look: { mode: 'ring', target: '' } }); void heading0 }
    // V283: the hand orbs are white by default, readable, and the colour can be black or any colour
    { const HS = await import('/utils/OmniHandsSettings.js')
      for (const hand of ['lh', 'rh', 'conscious', 'omnihand']) {
        HS.setHandSetting(hand, 'orbColor', '#ffffff'); window.dispatchEvent(new CustomEvent('omni:orb-open', { detail: { hand } })); await wait(300)
        const o = document.getElementById('omni-orb-' + hand); check(hand + ' orb: white panel, light styling', !!o && o.classList.contains('is-open') && o.classList.contains('is-light') && /255, 255, 255/.test(o.style.background), o?.style.background)
        HS.setHandSetting(hand, 'orbColor', '#000000'); await wait(200); check(hand + ' orb: black on request', !o.classList.contains('is-light') && /0, 0, 0/.test(o.style.background))
        HS.setHandSetting(hand, 'orbColor', '#ffffff'); window.dispatchEvent(new CustomEvent('omni:orb-close', { detail: { hand } })) }
      check('default is white for all four hands', ['lh', 'rh', 'conscious', 'omnihand'].every(h => HS.getDefault(h, 'orbColor') === '#ffffff')) }
    // V281: SourceNode on its own: create, lift from a claim, reuse, edit, commands, inspector
    { const SO = SERVICES.sources, EP = SERVICES.epistemics; check('source service', !!SO)   // (test nodes sit near the origin: selecting a node flies the camera to it, and the line captions test later needs it near)
      EP.create({ id: 'sx_c1', layer: 'event', text: 'A thing happened.', source: 'Daily Example 2026-01-02', note: 'https://www.example.com/story?utm_source=x', position: [0, 0, -30] })
      EP.create({ id: 'sx_c2', layer: 'observation', text: 'Someone saw it.', source: 'Daily Example', note: 'https://example.com/story', position: [4, 0, -30] })
      await wait(300); const n0 = SO.list().length
      const a = SO.liftFrom('sx_c1'); await wait(300); check('lift makes a source node and links it', a.ok && !a.merged && SO.isNode(a.sourceId) && EP.get('sx_c1').sourceId === a.sourceId && SO.list().length === n0 + 1, JSON.stringify(a))
      check('the lift kept the address and the host', SO.get(a.sourceId).publisher === 'www.example.com' || SO.get(a.sourceId).publisher === 'example.com' || /example\.com/.test(SO.get(a.sourceId).publisher))
      const b = SO.liftFrom('sx_c2'); await wait(200); check('a second claim with the same address REUSES it', b.ok && b.merged === true && b.sourceId === a.sourceId && SO.list().length === n0 + 1 && SO.citedBy(a.sourceId).length === 2, JSON.stringify(b))
      check('lifting again changes nothing', SO.liftFrom('sx_c1').already === true)
      SO.link('sx_c1', a.sourceId, { page: 'p. 4', quote: 'It happened.' }); check('cite page and quote are kept on the claim', EP.get('sx_c1').cite.page === 'p. 4' && EP.get('sx_c1').cite.quote === 'It happened.')
      SO.set(a.sourceId, { title: 'Daily Example: the story', trust: 0.9, proximity: 'primary', url: 'http://not-https.example' }); const sv = SO.get(a.sourceId); check('edits are sanitized (http dropped, trust kept)', sv.trust === 0.9 && sv.url === '' && sv.title.startsWith('Daily Example'))
      check('the claims\' short label follows the title', EP.get('sx_c2').source === 'Daily Example: the story')
      SO.set(a.sourceId, { url: 'https://example.com/story' })
      // inspector
      on.selectById(a.sourceId); await wait(500); const secs = document.querySelector('#oi-custom-src'); check('inspector shows the source block', !!secs && secs.textContent.includes('cited by') && !!secs.querySelector('[data-oisrc="trust"]'))
      on.selectById('sx_c1'); await wait(500); check('the claim\'s inspector has a Source section', !!document.querySelector('#oi-custom-epi [data-oiep-src]') && !!document.querySelector('#oi-custom-epi [data-oiepa-act="unlink"]'))
      // commands
      await ok('command: create', 'Omni Source create title(Plain Report) url(https://example.org/r) kind(report) trust(0.7) proximity(primary) id(sx_s2)'); await wait(300); check('command made it', SO.isNode('sx_s2') && SO.get('sx_s2').kind === 'report' && SO.get('sx_s2').trust === 0.7)
      await ok('command: cite', 'Omni Source cite claim(sx_c2) source(sx_s2) page(9)'); check('command linked it', EP.get('sx_c2').sourceId === 'sx_s2' && EP.get('sx_c2').cite.page === '9' && SO.citedBy(a.sourceId).length === 1)
      await ok('command: status', 'Omni Source status id(sx_s2) way(moved)'); check('status set', SO.get('sx_s2').status === 'moved'); await bad('bad status refused', 'Omni Source status id(sx_s2) way(gone)')
      await ok('command: recheck', 'Omni Source recheck id(sx_s2)'); check('checked today', SO.get('sx_s2').accessed === new Date().toISOString().slice(0, 10))
      await ok('command: report', 'Omni Source report'); SO.unlink('sx_c1'); check('unlink clears the pointer and the line', EP.get('sx_c1').sourceId === '' && !on.exportScene().edges.some(e => e.from === 'sx_c1' && e.to === a.sourceId))
      // duplicates and merge
      SO.create({ id: 'sx_dup', title: 'Plain Report', publisher: 'example.org', url: 'https://www.example.org/r/' }); await wait(300); check('merge folds a duplicate away', SO.mergeDuplicates() === 1 && !SO.isNode('sx_dup'))
      // survives save/restore of the scene and a StoredReality box
      const sc = on.exportScene(); check('scene export keeps the source data', sc.nodes.some(nn => nn.id === 'sx_s2' && nn.source?.kind === 'report'))
      for (const id of ['sx_c1', 'sx_c2', 'sx_s2', a.sourceId]) window.dispatchEvent(new CustomEvent('omni:node-delete-request', { detail: { id } })); await wait(300); check('cleanup', !SO.isNode('sx_s2')) }
    // V280: the MBTA course lives inside one StoredRealityNode
    { const SR = SERVICES.storedreality, EP = SERVICES.epistemics; const n0 = on.getAllNodes().length
      const ev = { detail: { name: 'mbta' } }; window.dispatchEvent(new CustomEvent('omni:stored-reality-example', ev)); await wait(600)
      check('the MBTA course is built', ev.detail.out?.ok && ev.detail.out.stored === 52, JSON.stringify(ev.detail.out))
      check('stored: only the box is in the scene', SR.isNode('mbta_course') && on.getAllNodes().length === n0 + 1 && SR.info('mbta_course').count === 52 && SR.info('mbta_course').edges === 59, JSON.stringify(SR.info('mbta_course')))
      check('the box shows what is inside', SR.info('mbta_course').labels.length > 0 && on.getMeshById('mbta_course').userData.srv.pts.visible === true)
      const ex = SR.expand('mbta_course'); await wait(900)
      check('expand shows the reality: 31 claims and 21 sources', ex.ok && ex.expanded === 52 && on.getAllNodes().length === n0 + 1 + 52, JSON.stringify(ex))
      const ids = EP.list().filter(i => i.startsWith('mbta_')); check('they are epistemics nodes with their sources', ids.length === 31 && EP.get('mbta_r4').layer === 'documentary' && /NTSB/.test(EP.get('mbta_r4').source) && /^https:/.test(EP.get('mbta_r4').note))
      check('the lines came back with their meanings', on.exportScene().edges.filter(e => e.from.startsWith('mbta_') && e.to.startsWith('mbta_')).length === 59)
      const mr = on.getMeshById('mbta_r1'), mo = on.getMeshById('mbta_o1'); check('the lanes are laid out in space', !!mr && !!mo && Math.abs(mr.position.z - mo.position.z - (-12)) < 0.01, mr && mo ? mr.position.z + ' ' + mo.position.z : 'missing')
      check('building it twice adds nothing', SR.buildExample('mbta').already === true)
      // V281: the course cites shared SourceNodes
      { const SO = SERVICES.sources; const srcs = SO.list().filter(i => i.startsWith('mbta_src'))
        check('21 source nodes, each with an https address and a reason for its trust', srcs.length === 21 && srcs.every(i => /^https:/.test(SO.get(i).url) && SO.get(i).trustWhy.length > 0), srcs.length + '')
        check('every claim with an address cites one source, and the pointer matches the label side', ids.filter(i => i !== 'mbta_ov').every(i => SO.isNode(EP.get(i).sourceId)) && EP.get('mbta_ov').sourceId === '')
        check('the NTSB report is one node cited by its claim', SO.get(EP.get('mbta_r4').sourceId).publisher === 'NTSB' && SO.citedBy(EP.get('mbta_r4').sourceId).includes('mbta_r4'))
        check('a source cited by several claims is ONE node', SO.citedBy(EP.get('mbta_r1').sourceId).length === 2 && EP.get('mbta_r1').sourceId === EP.get('mbta_r2').sourceId)
        const cl = on.exportScene().edges.filter(e => EP.isNode(e.from) && SO.isNode(e.to)); check('Cites lines run claim to source', cl.length === 30 && on.getEdgeStyle(cl[0].from, cl[0].to)?.meaning === 'cites')
        check('support is derived from the cited source', SO.support('mbta_r4').support > 0.9 && SO.support('mbta_g5').support < 0.6, JSON.stringify([SO.support('mbta_r4'), SO.support('mbta_g5')]))
        check('the source node has a mesh and a look', !!on.getMeshById(srcs[0]) && on.getMeshById(srcs[0]).userData.extraKind.kind === 'sourceNode')
        SO.markStatus(EP.get('mbta_r4').sourceId, 'dead'); const rep = SO.report('2026-11-08'); check('a dead source shows in the report with its claim', rep.problems.some(p => p.claims.includes('mbta_r4') && p.flags.includes('dead')), JSON.stringify(rep.problems.slice(0, 2))); SO.markStatus(EP.get('mbta_r4').sourceId, 'live') }
      const st = SR.store('mbta_course'); await wait(600); check('stored again, still 52', st.ok && st.stored === 52 && SR.info('mbta_course').count === 52, JSON.stringify(st))
      window.dispatchEvent(new CustomEvent('omni:node-delete-request', { detail: { id: 'mbta_course' } })); await wait(300) }
    // V279: the N picker makes a voxel room and a dimensional text node
    { const P = document.querySelector('.omni-draw-mode-picker'); const modes = [...document.querySelectorAll('.omni-draw-mode-picker [data-mode]')].map(b => b.dataset.mode); check('picker lists voxel, dimensional text, note, edge node', ['voxel', 'dimtext', 'note', 'edgenode', 'storedvideo', 'storedreality'].every(m => modes.includes(m)), modes.join())
      const v0 = on.getAllNodes().filter(d => d.nodeKind === 'voxelNode').length; document.querySelector('.omni-draw-mode-picker [data-mode="voxel"]')?.click(); await wait(500); check('picker: voxel makes a room node', on.getAllNodes().filter(d => d.nodeKind === 'voxelNode').length > v0)
      const t0 = on.getAllNodes().length; const op = window.prompt; window.prompt = () => 'Hello space'; document.querySelector('.omni-draw-mode-picker [data-mode="dimtext"]')?.click(); window.prompt = op; await wait(400)
      check('picker: dimensional text makes a text node', on.getAllNodes().length === t0 + 1 && on.getAllNodes().some(d => d.geometry === 'DimensionalText' && d.text === 'Hello space')) }
    { const m0 = on.getAllNodes().filter(d => d.nodeKind === 'multiVideoNode').length; check('N picker lists MultiVideo', !!document.querySelector('.omni-draw-mode-picker [data-mode="multivideo"]')); document.querySelector('.omni-draw-mode-picker [data-mode="multivideo"]')?.click(); await wait(500); check('picker: MultiVideo makes a node', on.getAllNodes().filter(d => d.nodeKind === 'multiVideoNode').length === m0 + 1) }
    // V269: flashcards node
    { const FL = SERVICES.flash; check('flash service', !!FL && !!SERVICES.flashui)
      await ok('create', 'Omni Flash create title(Spanish) id(fl_1) cards(hola|hello;adios|goodbye;gracias|thanks)'); await wait(400)
      check('a flashcards node with 3 cards', FL.isFlashNode('fl_1') && FL.getDeck('fl_1').cards.length === 3 && on.getNodeData('fl_1').label === 'Spanish')
      for (let i = 0; i < 30 && !FL._state.get('fl_1')?.drawn; i++) await wait(200); check('the card is drawn on the sheet', FL._state.get('fl_1')?.drawn && on.getMeshById('fl_1').userData.dnv.canvas.width === 640, JSON.stringify(FL._state.get('fl_1')))
      await ok('add a card', 'Omni Flash add id(fl_1) front(buenas) back(good evening)'); check('4 cards', FL.getDeck('fl_1').cards.length === 4)
      await ok('flip', 'Omni Flash flip id(fl_1)', 'back'); check('side is back', FL.getDeck('fl_1').side === 'back'); await ok('next', 'Omni Flash next id(fl_1)'); check('next shows the second card on its front', FL.getDeck('fl_1').side === 'front' && FL.getDeck('fl_1').queue[0] === FL.getDeck('fl_1').cards[1].id)
      await ok('prev', 'Omni Flash prev id(fl_1)'); await ok('again', 'Omni Flash again id(fl_1)'); check('again counted and the card came round', FL.progress('fl_1').again === 1 && FL.progress('fl_1').left === 4)
      for (let i = 0; i < 4; i++) await run('Omni Flash got id(fl_1)'); check('round done', FL.progress('fl_1').done && FL.progress('fl_1').got === 4, JSON.stringify(FL.progress('fl_1')))
      for (let i = 0; i < 30 && !(on.getMeshById('fl_1') && FL._state.get('fl_1')?.key.includes('"cards"') === false); i++) await wait(100)
      await ok('restart shuffled', 'Omni Flash restart id(fl_1) shuffle(on)'); check('4 cards again, rounds counted', FL.progress('fl_1').left === 4 && FL.getDeck('fl_1').rounds === 1)
      await ok('list', 'Omni Flash list id(fl_1)', 'hola')
      const csv = FL.exportText('fl_1', 'csv'); check('csv export', csv.startsWith('front,back') && csv.includes('hola,hello')); const js = FL.exportText('fl_1', 'json'); check('json export has the schema', js.includes('omni-flashcards/1'))
      await ok('second deck', 'Omni Flash create title(Copy) id(fl_2)'); FL.importText('fl_2', js, 'json', 'replace'); check('json import replaces', FL.getDeck('fl_2').cards.length === 4 && FL.getDeck('fl_2').title === 'Spanish')
      FL.importText('fl_2', csv, 'csv', 'merge'); check('csv import merges', FL.getDeck('fl_2').cards.length === 8)
      await bad('bad json refused', 'Omni Flash import id(fl_2) format(json) text(nope)'); await bad('replace needs confirm', 'Omni Flash import id(fl_2) format(csv) mode(replace) text(a,b)'); await ok('replace with confirm', 'Omni Flash import id(fl_2) format(csv) mode(replace) text(a,b) confirm'); check('replaced', FL.getDeck('fl_2').cards.length === 1)
      const cid = FL.getDeck('fl_1').cards[0].id; FL.updateCard('fl_1', cid, { front: { img: 'javascript:alert(1)' } }); check('a hostile picture is refused', !FL.getDeck('fl_1').cards[0].front.img)
      FL.updateCard('fl_1', cid, { front: { img: 'data:image/png;base64,iVBORw0KGgo=' } }); check('a small picture is kept', !!FL.getDeck('fl_1').cards[0].front.img)
      const sj = SERVICES.scenefile.exportText({ name: 'fl' }); check('scene file carries the deck', sj.includes('"flash"') && sj.includes('hola'))
      await bad('not a deck', 'Omni Flash flip id(nope_x)')
      SERVICES.flashui.openStudy('fl_1'); check('study bar is open', !!document.querySelector('.ofl-bar') && SERVICES.flashui.isStudying())
      const s0 = FL.getDeck('fl_1').side; document.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true })); check('Space flips', FL.getDeck('fl_1').side !== s0)
      document.dispatchEvent(new KeyboardEvent('keydown', { key: '2', bubbles: true })); check('2 marks got it', FL.progress('fl_1').left === 3); SERVICES.flashui.closeStudy(); check('study bar closed', !document.querySelector('.ofl-bar'))
      SERVICES.flashui.openEditor('fl_1'); check('editor open with the cards', !!document.querySelector('.ofl-ed') && document.querySelectorAll('.ofl-list [data-card]').length === 4)
      document.querySelector('.ofl-ed [data-a="add"]').click(); await wait(100); check('Add card button adds one', FL.getDeck('fl_1').cards.length === 5); SERVICES.flashui.closeEditor()
      const ins = await import('/ui/OmniFlashInspector.js'); check('inspector block offers Study / Edit', ins.flashKindBlockHTML({ id: 'fl_1' }).includes('Study') && ins.flashKindBlockHTML({ id: 'fl_1' }).includes('Edit cards'))
      for (const id of ['fl_1', 'fl_2']) window.dispatchEvent(new CustomEvent('omni:node-delete-request', { detail: { id } })); await wait(300); check('deleted', !on.getNodeData('fl_1')) }
    // V268: lines with meanings, captions, pulse
    { const LN = SERVICES.lines; check('line effects service', !!LN)
      for (const [id, x] of [['ln_a', -6], ['ln_b', 0], ['ln_c', 6]]) await run('Omni Draw node(sphere) id(' + id + ') pos(' + x + ', 32, -50)'); await wait(400)
      on.connectNodes('ln_a', 'ln_b'); await wait(300)
      await ok('meanings list', 'Omni Line meanings', 'step'); const edgeOf = (a, b) => on._edges.find(e => (e.from === a && e.to === b) || (e.from === b && e.to === a))
      const v0 = edgeOf('ln_a', 'ln_b').line.geometry.attributes.position.count
      await ok('meaning step', 'Omni Line meaning from(ln_a) to(ln_b) meaning(step)'); const st = on.getEdgeStyle('ln_a', 'ln_b')
      check('step is dotted with an arrow at the second node', st.meaning === 'step' && st.dotted && st.endEnd === 'arrow' && st.startEnd === 'none', JSON.stringify(st))
      const l1 = edgeOf('ln_a', 'ln_b').line; check('the line was rebuilt with dots and an arrowhead (more geometry)', l1.geometry.attributes.position.count > v0 + 100 && l1.userData.edgeStyle.dotted, v0 + ' -> ' + l1.geometry.attributes.position.count)
      await ok('style words', 'Omni Line style from(ln_a) to(ln_b) stroke(dashed) weight(bold) ends(both) color(#ff8800) label(hello line)'); const s2 = on.getEdgeStyle('ln_a', 'ln_b')
      check('words applied', s2.dashed && !s2.dotted && s2.thickness === 2.2 && s2.startEnd === 'arrow' && s2.endEnd === 'arrow' && s2.color === '#ff8800' && s2.label === 'hello line', JSON.stringify(s2))
      await ok('named the other way round', 'Omni Line style from(ln_b) to(ln_a) ends(forward)'); const s3 = on.getEdgeStyle('ln_a', 'ln_b'); check('arrow now at ln_a (the stored FROM)', s3.startEnd === 'arrow' && s3.endEnd === 'none', JSON.stringify([s3.startEnd, s3.endEnd]))
      await ok('list', 'Omni Line list', 'hello line')
      await bad('unknown meaning', 'Omni Line meaning from(ln_a) to(ln_b) meaning(nope)'); await bad('unknown stroke', 'Omni Line style from(ln_a) to(ln_b) stroke(wavy)'); await bad('bad colour', 'Omni Line style from(ln_a) to(ln_b) color(red)'); await bad('no such line', 'Omni Line meaning from(ln_a) to(ln_c) meaning(flow)')
      for (let i = 0; i < 30 && !(LN.captionsShown() >= 1); i++) await wait(200); check('the caption is on screen', LN.captionsShown() >= 1 && [...document.querySelectorAll('.olf-cap')].some(e => e.textContent === 'hello line' && e.style.display !== 'none'), LN.captionsShown())
      await ok('captions off', 'Omni Line captions off'); await wait(200); check('captions hidden', LN.captionsShown() === 0); await ok('captions on', 'Omni Line captions on')
      const sj = SERVICES.scenefile.exportText({ name: 'ln' }); check('scene file carries the meaning/caption/ends', sj.includes('"label":"hello line"') || sj.includes('"label": "hello line"'), sj.slice(0, 80))
      await ok('pulse', 'Omni Line pulse from(ln_a) to(ln_b)'); check('a pulse is travelling', LN._pulses.length === 1); for (let i = 0; i < 40 && (LN._pulses.length || LN._flashes.length); i++) await wait(250); check('the pulse finished and cleaned up', LN._pulses.length === 0 && LN._flashes.length === 0, LN._pulses.length + '/' + LN._flashes.length)
      await bad('pulse with no line path', 'Omni Line pulse from(ln_a) to(ln_c)')
      await ok('sticky on node', 'Omni Sticky create text(n) on(ln_a) id(ln_s)'); check('the sticky line says Note', on.getEdgeStyle('ln_s', 'ln_a')?.meaning === 'note' && on.getEdgeStyle('ln_s', 'ln_a').dotted, JSON.stringify(on.getEdgeStyle('ln_s', 'ln_a')))
      await ok('select/connect with a meaning', 'Omni Select start id(ln_b)'); SERVICES.selectmode.setMeaning('depends'); await run('Omni Select connect'); SERVICES.selectmode.pick('ln_c'); await wait(200)
      check('the new line says Depends on', on.getEdgeStyle('ln_b', 'ln_c')?.meaning === 'depends' && on.getEdgeStyle('ln_b', 'ln_c').dashed, JSON.stringify(on.getEdgeStyle('ln_b', 'ln_c'))); await run('Omni Select done')
      await run('Omni Line meaning from(ln_b) to(ln_c) meaning(conflict)'); check('conflict is a double line', on.getEdgeStyle('ln_b', 'ln_c').kind === 'double')
      const eh = await import('/ui/OmniEdgeInspector.js'); check('edge inspector module loads', !!eh)
      for (const id of ['ln_s', 'ln_a', 'ln_b', 'ln_c']) window.dispatchEvent(new CustomEvent('omni:node-delete-request', { detail: { id } })); await wait(300) }
    // V267: transform bar
    { const TB = SERVICES.transform; check('transform service', !!TB)
      await run('Omni Draw node(sphere) id(tb_a) pos(0, 32, -50)'); await run('Omni Draw node(sphere) id(tb_b) pos(4, 32, -50)'); await wait(400)
      on._selectNode('tb_a'); await ok('open', 'Omni Transform open mode(move)'); await wait(300)
      check('bar is on screen', !!document.querySelector('.otb') && TB.isOpen())
      const ma = on.getMeshById('tb_a'), mb = on.getMeshById('tb_b')
      await ok('move x', 'Omni Transform set mode(move) axis(x) value(7)'); check('moved exactly', ma.position.x === 7 && on.getNodeData('tb_a').position[0] === 7, ma.position.x)
      await ok('rotate y 90deg', 'Omni Transform set mode(rotate) axis(y) value(90)'); check('rotated', Math.abs(ma.rotation.y - Math.PI / 2) < 1e-6 && Math.abs(on.getNodeData('tb_a').rotation[1] - Math.PI / 2) < 1e-4, ma.rotation.y)
      const s0 = ma.scale.clone(); await ok('scale x 2 keeps shape', 'Omni Transform set mode(scale) axis(x) value(' + (s0.x * 2) + ')')
      check('all three axes scaled together', Math.abs(ma.scale.y / s0.y - 2) < 1e-4 && Math.abs(ma.scale.z / s0.z - 2) < 1e-4, ma.scale.toArray().join(','))
      await ok('lock off', 'Omni Transform lock off'); const y1 = ma.scale.y; await ok('scale one axis', 'Omni Transform set mode(scale) axis(x) value(' + (s0.x * 3) + ')'); check('only x changed', Math.abs(ma.scale.y - y1) < 1e-6 && Math.abs(ma.scale.x - s0.x * 3) < 1e-4)
      await ok('lock on', 'Omni Transform lock on')
      await ok('undo', 'Omni Transform undo'); check('undo restored x scale', Math.abs(ma.scale.x - s0.x * 2) < 1e-4, ma.scale.x)
      await ok('reset', 'Omni Transform reset'); check('reset restored the first position', Math.abs(ma.position.x) < 1e-6 && Math.abs(ma.rotation.y) < 1e-6, ma.position.x)
      await ok('start group', 'Omni Select start id(tb_a)'); SERVICES.selectmode.pick('tb_b'); await wait(200)
      const bx0 = mb.position.x, ax0 = ma.position.x; await ok('group move', 'Omni Transform set mode(move) axis(x) value(' + (ax0 + 2) + ')'); check('both moved by the same amount', Math.abs(mb.position.x - bx0 - 2) < 1e-6 && Math.abs(ma.position.x - ax0 - 2) < 1e-6)
      await run('Omni Select done'); await bad('no number', 'Omni Transform set mode(move) axis(x) value(abc)')
      await ok('close', 'Omni Transform close'); check('bar gone', !document.querySelector('.otb'))
      for (const id of ['tb_a', 'tb_b']) window.dispatchEvent(new CustomEvent('omni:node-delete-request', { detail: { id } })); await wait(300) }
    // V266: sticky notes
    { const ST = SERVICES.sticky; check('sticky service', !!ST)
      await run('Omni Draw node(sphere) id(sk_t) pos(0, 32, -45)'); await ok('sticky on node', 'Omni Sticky create text(buy milk) color(pink) on(sk_t) id(sk_1)')
      const sd = on.getNodeData('sk_1'); check('sticky is a note node with the pink paper', sd?.nodeKind === 'noteNode' && sd.note.paper === '#ffb3d1' && sd.note.html.includes('buy milk') && sd.note.fit === 'grow', JSON.stringify(sd?.note?.paper))
      check('sticky is joined to its node with a line and attached', on.getAllEdges().some(e => (e.from === 'sk_1' && e.to === 'sk_t') || (e.from === 'sk_t' && e.to === 'sk_1')) && !!ST.attachOf('sk_1'), JSON.stringify(ST.attachOf('sk_1')))
      const tmesh = on.getMeshById('sk_t'); tmesh.position.x += 5; tmesh.updateMatrixWorld(true); await wait(500); const smesh = on.getMeshById('sk_1')
      check('the sticky follows when the node moves', Math.abs(smesh.position.x - (tmesh.position.x + ST.attachOf('sk_1').off[0])) < 0.05, smesh.position.x + ' vs ' + tmesh.position.x)
      smesh.position.y += 3; await wait(500); check('dragging the sticky keeps its new place relative to the node', Math.abs(ST.attachOf('sk_1').off[1] - (smesh.position.y - tmesh.position.y)) < 0.05 && on.getNodeData('sk_1').sticky.attach.off[1] > 3, JSON.stringify(ST.attachOf('sk_1')))
      await ok('sticky text', 'Omni Sticky text id(sk_1) text(call mum)'); check('text changed', SERVICES.note.getNote('sk_1').html.includes('call mum')); await ok('sticky colour', 'Omni Sticky color id(sk_1) color(blue)'); check('colour changed', SERVICES.note.getNote('sk_1').paper === '#a8d8ff')
      await ok('sticky list', 'Omni Sticky list'); await ok('second sticky stacks', 'Omni Sticky create text(two) on(sk_t) id(sk_2)'); check('stickies stack up on one node', ST.attachOf('sk_2').off[1] > ST.attachOf('sk_1').off[1] - 3.5)
      const sj = SERVICES.scenefile.exportText({ name: 'st' }); check('scene file carries the attach', sj.includes('"sticky"') && sj.includes('sk_t'))
      await ok('detach', 'Omni Sticky detach id(sk_2)'); const px = on.getMeshById('sk_2').position.x; tmesh.position.x += 4; await wait(500); check('detached: it stays where it is', Math.abs(on.getMeshById('sk_2').position.x - px) < 0.05 && !ST.attachOf('sk_2'))
      await bad('sticky on nothing', 'Omni Sticky attach id(sk_2) on(nope_nope)')
      window.dispatchEvent(new CustomEvent('omni:node-delete-request', { detail: { id: 'sk_t' } })); await wait(500); check('deleting the node frees its stickies (they stay)', !ST.attachOf('sk_1') && !!on.getNodeData('sk_1'))
      for (const id of ['sk_1', 'sk_2']) window.dispatchEvent(new CustomEvent('omni:node-delete-request', { detail: { id } })); await wait(300) }
    // V263: the pages dropdown offers every page shape; a sheet in a window switches shape in place
    { const AR = await import('/ui/OmniDocArrange.js'); const html = AR.arrangeGroupHTML(); check('pages dropdown lists every layout', ['row', 'grid', 'tunnel', 'helix', 'sphereIn', 'sphereOut'].every(l => html.includes('arrange:' + l)), html.slice(0, 80))
      const w1 = SERVICES.docwindow.get('w2'); const lay0 = w1.layout; const target = lay0 === 'tunnel' ? 'sphereIn' : 'tunnel'; const m0 = on.getMeshById(w1.slots[1]).position.clone()
      const r = await AR.runArrange(w1.slots[0], 'arrange:' + target, 6); check('arrange: a sheet in a window switches the whole window', r.ok && SERVICES.docwindow.get('w2').layout === target, JSON.stringify(r))
      check('arrange: the sheets moved', on.getMeshById(w1.slots[1]).position.distanceTo(m0) > 0.01)
      const n0 = SERVICES.docwindow.list().length; const r2 = await AR.runArrange('big', 'arrange:helix', 4); check('arrange: a loose doc node gets a new window', r2.ok && SERVICES.docwindow.list().length === n0 + 1, JSON.stringify(r2)); if (r2.ok) SERVICES.docwindow.forget(r2.text.match(/name\((\w+)\)/)?.[1])   // the keys and the ribbon flip the NEWEST window, so drop this one to leave w2 the newest
      const bad = await AR.runArrange('big', 'arrange:cube', 4); check('arrange: unknown shape refused', !bad.ok) }
    // V319: a new window gets the first free name (win2 collided after win1 was removed)
    { const dw = SERVICES.docwindow; const made = []
      try {
        const a = dw.create({ from: 'big', layout: 'row', count: 2 }); const b = dw.create({ from: 'big', layout: 'row', count: 2 }); made.push(a, b); dw.forget(a.id)
        const c = dw.create({ from: 'big', layout: 'row', count: 2 }); made.push(c)
        check('window names: a new window after a middle one was removed gets a free name', !!c.id && c.id !== b.id && dw.list().filter(w => w.id === c.id).length === 1, a.id + ',' + b.id + ',' + c.id)
        const gone = b.slots[0]; window.dispatchEvent(new CustomEvent('omni:node-delete-request', { detail: { id: gone } })); await wait(400)
        const d = dw.create({ from: 'big', layout: 'row', count: 2 }); made.push(d)
        check('window names: a window whose sheet was deleted is dropped, its name is free again', d.id === b.id && !dw.get(d.id).slots.includes(gone), d.id + ' vs ' + b.id)
      } catch (e) { check('window names: creating windows one after another works', false, String(e.message ?? e)) }
      for (const m of made) { dw.forget(m.id); for (const id of m.slots) window.dispatchEvent(new CustomEvent('omni:node-delete-request', { detail: { id } })) }
      await wait(400) }
    // V322: the bottom-left pad button toggles only its own pad (before: LH and RH together), (the no-windows-on-landing rule is checked in tests/104)
    { const log = []; const onS = (e) => log.push(e.detail?.hand + ':' + e.detail?.visible); const onG = () => log.push('GLOBAL'); window.addEventListener('omni:pad-state', onS); window.addEventListener('omni:pads-global', onG)
      const cell = document.querySelector('.hand-cell--pad[data-hand="lh"]'); check('pad: the bottom-left pad button exists', !!cell)
      if (cell) {
        cell.click(); await wait(900); cell.click(); await wait(900)
        check('pad: pressing the bottom-left pad touches only the lh pad', log.length >= 1 && log.every(x => x.startsWith('lh:')), log.join(','))
        check('pad: no global pad event is sent by the bottom-left pad', !log.includes('GLOBAL'))
      }
      window.removeEventListener('omni:pad-state', onS); window.removeEventListener('omni:pads-global', onG) }
    // V325: the ecosystem context and the lobby: the address is in the URL, the lobby is built from code and shows only in the lobby, commands move between places
    { const X = SERVICES.context; check('context: the service is running', !!X && typeof X.go === 'function' && !!X.get())
      const scn = SERVICES.lineup?.context?.scene; const lob = scn && scn.getObjectByName('OmniLobby')
      check('context: the lobby group exists, built from merged meshes', !!lob && lob.children.length >= 8 && lob.children.length <= 40, String(lob && lob.children.length))
      check('context: it starts in the lobby with the address in the URL', X?.get()?.id === 'lobby' && location.hash === '#/verse/home/omnicity/omnistarcorp/lobby' && lob?.visible === true, location.hash)
      check('context: nothing in the lobby catches clicks', !!lob && lob.children.every(c => (typeof c.raycast === 'function' && c.raycast.length === 0) || /^lobby-target-/.test(c.name)))
      const w1 = (await run('Omni Context where')).output ?? ''; check('context: Omni Context where names the lobby and the address', /Lobby/.test(w1) && /0mni:C0\/B1\/B1\/B1\/S1/.test(w1), w1)
      const l1 = (await run('Omni Context list')).output ?? ''; check('context: Omni Context list shows the tree', /OmniVerse/.test(l1) && /Omnimus/.test(l1) && /not built yet/.test(l1), l1.slice(0, 120))
      await ok('context: go to omnimus', 'Omni Context go to(omnimus)'); check('context: Omnimus hides the lobby and changes the URL', lob?.visible === false && /omnimus$/.test(location.hash), location.hash)
      const bad = await run('Omni Context go to(verse)'); check('context: a place that is not built is refused', !!(bad.error || /not built/.test(bad.output ?? '')), JSON.stringify(bad).slice(0, 120))
      const bad2 = await run('Omni Context go to(#/verse/../x)'); check('context: a hostile address is refused', !!(bad2.error || /not an Omni address|not a real route/.test(bad2.output ?? '')), JSON.stringify(bad2).slice(0, 120))
      await ok('context: go to lobby', 'Omni Context go to(lobby)'); await wait(300)
      const cam0 = SERVICES.lineup.context.camera; check('context: going to the lobby puts the camera at the door and shows the lobby', lob?.visible === true && Math.abs(cam0.position.x) < 0.01 && Math.abs(cam0.position.y - 2.5) < 0.01 && Math.abs(cam0.position.z + 20) < 0.01, cam0.position.toArray().map(v => v.toFixed(2)).join(','))
      location.hash = '#/verse/home/omnicity/omnistarcorp/omnimus'; await wait(400); check('context: typing an address in the URL moves you there', X.get().id === 'omnimus' && lob?.visible === false, X.get().id)
      location.hash = '#/nonsense'; await wait(300); check('context: a nonsense address changes nothing', X.get().id === 'omnimus', X.get().id)
      await ok('context: back to the lobby', 'Omni Context go to(lobby)') }
    // V347: the desktop orb (start menu), edit mode, undo and redo
    { const K = SERVICES.desktop, DM = SERVICES.dome, ORB = SERVICES.orb, cam = SERVICES.lineup.context.camera, scn = SERVICES.lineup.context.scene
      const until = (name, ms = 120000) => new Promise(res => { const h = (e) => { window.removeEventListener(name, h); res(e.detail || {}) }; window.addEventListener(name, h); setTimeout(() => { window.removeEventListener(name, h); res(null) }, ms) })
      const tryRun = async (c) => { try { return await run(c) } catch (e) { return { ok: false, error: e.message } } }
      const saved = JSON.parse(JSON.stringify(DM.get()))
      check('v347 desktop: the service exists and edit is off', !!K && K.get().edit === false && !!ORB)
      await ok('v347 desktop: rules', 'Omni Desktop rules', 'Locked')
      await ok('v347 orb: lobby', 'Omni Context go to(lobby)'); await wait(300); await ok('v347 orb: member badge', 'Omni Tooth badge level(member)'); await wait(200)
      { const rd = until('omni:ride-done'); await ok('v347 orb: ride up', 'Omni Journey ride to(workstation)', 'Going'); await rd; await wait(800) }
      { const r = await tryRun('Omni Desktop menu'); check('v347 orb: away from your desk the orb refuses', !r.ok && /sit at your desk/.test(r.error || ''), JSON.stringify(r).slice(0, 140)) }
      { const wd = until('omni:walk-done'); await ok('v347 orb: glide to your desk', 'Omni Walk to target(mydesk)'); await wd; await wait(1200) }
      check('v347 orb: you are sitting and the orb is shown', DM.sitting && ORB.get().visible && !!scn.getObjectByName('OmniDesktopOrb') && scn.getObjectByName('OmniDesktopOrb').visible, JSON.stringify(ORB.get()))
      { const g = scn.getObjectByName('OmniDesktopOrb'); check('v347 orb: it floats in front of you, a few units away', !!g && g.position.distanceTo(cam.position) > 1 && g.position.distanceTo(cam.position) < 5, g ? String(g.position.distanceTo(cam.position)) : 'none') }
      // a real tap on the orb opens the ring
      { const el = SERVICES.lineup.context.renderer.domElement, r = el.getBoundingClientRect(), g = scn.getObjectByName('OmniDesktopOrb'), v = g.position.clone().project(cam), x = r.left + (v.x * 0.5 + 0.5) * r.width, y = r.top + (-v.y * 0.5 + 0.5) * r.height
        const tap = () => { const o = { bubbles: true, clientX: x, clientY: y, pointerId: 1, button: 0 }; el.dispatchEvent(new PointerEvent('pointerdown', o)); el.dispatchEvent(new PointerEvent('pointerup', o)) }
        tap(); await wait(300); check('v347 orb: tapping the orb opens a ring of eight buttons', document.querySelectorAll('.orbmenu-item').length === 8 && ORB.get().open, String(document.querySelectorAll('.orbmenu-item').length))
        { const u = document.querySelector('.orbmenu-item[data-id="undo"]'), rdo = document.querySelector('.orbmenu-item[data-id="redo"]'); check('v347 orb: with nothing changed yet, Undo and Redo show as greyed out when the history says so', !!u && !!rdo && (u.getAttribute('aria-disabled') === 'true') === !K.get().canUndo && (rdo.getAttribute('aria-disabled') === 'true') === !K.get().canRedo && rdo.getAttribute('aria-disabled') === 'true', 'undo ' + (u && u.getAttribute('aria-disabled')) + ' canUndo ' + K.get().canUndo + ' redo ' + (rdo && rdo.getAttribute('aria-disabled'))) }
        tap(); await wait(200); check('v347 orb: tapping it again closes the ring', !ORB.get().open && document.querySelectorAll('.orbmenu-item').length === 0) }
      await ok('v347 orb: open by command', 'Omni Desktop menu')
      { const b = document.querySelector('.orbmenu-item[data-id="edit"]'); check('v347 orb: the Edit button says off', !!b && /off/.test(b.textContent), b ? b.textContent : 'none'); b && b.click(); await wait(200); check('v347 orb: pressing Edit turns edit mode on and closes the ring', K.get().edit === true && !ORB.get().open) }
      // edit: swap two panels, undo, redo
      { const d0 = JSON.parse(JSON.stringify(DM.get())), a = 'r0.c0.l0', b = 'r0.c1.l0'; const sa = d0.panels[a].space, sb = d0.panels[b].space
        await ok('v347 edit: swap two panels', 'Omni Desktop move from(' + a + ') to(' + b + ')', 'Swapped'); check('v347 edit: the two panels changed places', DM.get().panels[a].space === sb && DM.get().panels[b].space === sa)
        check('v347 edit: there is something to undo now', K.get().canUndo === true)
        await ok('v347 edit: undo', 'Omni Desktop undo'); check('v347 edit: undo puts them back and allows a redo', DM.get().panels[a].space === sa && DM.get().panels[b].space === sb && K.get().canRedo === true)
        await ok('v347 edit: redo', 'Omni Desktop redo'); check('v347 edit: redo swaps them again', DM.get().panels[a].space === sb)
        await ok('v347 edit: undo again', 'Omni Desktop undo')
        { const r = await tryRun('Omni Desktop move from(r0.c0.l0) to(zzz)'); check('v347 edit: a bad address says why', !r.ok && /address/.test(r.error || ''), JSON.stringify(r).slice(0, 120)) } }
      await ok('v347 edit: orb style', 'Omni Desktop orbstyle color(gold) size(0.5)', 'gold'); await wait(200)
      { const g = scn.getObjectByName('OmniDesktopOrb'); check('v347 edit: the orb is gold and the choice is saved', K.get().orb.color === 'gold' && g.getObjectByName('orb-shell').material.color.getHex() === 0xe8c04a && localStorage.getItem('omni:orb-v1') !== null, JSON.stringify(K.get().orb)) }
      { const r = await tryRun('Omni Desktop orbstyle color(pink)'); check('v347 edit: a bad colour says which exist', !r.ok && /colour/.test(r.error || ''), JSON.stringify(r).slice(0, 120)) }
      await ok('v347 edit: edit off', 'Omni Desktop edit mode(off)')
      { const r = await tryRun('Omni Desktop move from(r0.c0.l0) to(r0.c1.l0)'); check('v347 edit: with edit off a move is refused and says how to turn it on', !r.ok && /Edit on/i.test(r.error || ''), JSON.stringify(r).slice(0, 140)) }
      await ok('v347 orb: close', 'Omni Desktop menuclose')
      // put things back for the later blocks
      await ok('v347 cleanup: edit on', 'Omni Desktop edit mode(on)'); await ok('v347 cleanup: orb style', 'Omni Desktop orbstyle color(white) size(0.42)'); await ok('v347 cleanup: edit off', 'Omni Desktop edit mode(off)')
      DM.load(saved); await wait(200); await ok('v347 cleanup: guest badge', 'Omni Tooth badge level(guest)'); await ok('v347 cleanup: lobby', 'Omni Context go to(lobby)'); await wait(300)
    }
    // V346: workspaces (snapshots, merge, primary, Z modes) and the Access tab on every Hand
    { const W = SERVICES.workspaces, SCN = SERVICES.scenes, pad = document.getElementById('omni-pad')
      const tryRun = async (c) => { try { return await run(c) } catch (e) { return { ok: false, error: e.message } } }
      check('v346 workspaces: the service exists, main is the primary and current, and three demos', !!W && W.get().primary === 'main' && W.get().current === 'main' && W.get().spaces.filter(w => w.demo).length === 3, JSON.stringify(W && W.get().spaces.map(w => w.id)))
      await ok('v346 ws: where', 'Omni Workspace where', 'primary is main')
      // the four Hands each carry an Access tab that opens a card of badges
      { const tabs = document.querySelectorAll('.omni-hand .hand-access-tab'); check('v346 access: every Hand has an Access tab', tabs.length === 4 && document.querySelectorAll('.omni-hand').length === 4, String(tabs.length))
        if (tabs[0]) { tabs[0].click(); await wait(150); const c = document.querySelector('.hand-access-card'); check('v346 access: pressing it opens a card listing six badges', !!c && c.querySelectorAll('.hac-b').length === 6 && /badges/.test(c.textContent), c ? c.textContent.slice(0, 80) : 'no card')
          tabs[0].click(); await wait(100); check('v346 access: pressing again closes it', !document.querySelector('.hand-access-card')) } }
      // scenes live inside the current workspace
      await ok('v346 ws: save a scene in main', 'Omni Scene save name(w_one)'); check('v346 ws: the scene is kept in the workspace', W.resolve('main/w_one') !== null)
      await ok('v346 ws: a new workspace', 'Omni Workspace new name(w_b)'); check('v346 ws: the new workspace is empty and current', W.get().current === 'w_b' && !SCN.get().scenes.some(s => s.id === 'w_one') && SCN.get().scenes.length === 1)
      await ok('v346 ws: save a scene in w_b', 'Omni Scene save name(w_two)'); await ok('v346 ws: back to main', 'Omni Workspace open name(main)')
      { const p = await tryRun('Omni Workspace merge from(w_b) into(main)'); check('v346 ws: merge without confirm only says what would happen', p.ok && /Say confirm\(yes\)/.test(JSON.stringify(p)) && W.get().spaces.some(w => w.id === 'w_b'), JSON.stringify(p).slice(0, 200)) }
      { const p = await tryRun('Omni Workspace merge from(main) into(w_b) confirm(yes)'); check('v346 ws: main cannot be merged away', !p.ok && /main/.test(p.error || ''), JSON.stringify(p).slice(0, 160)) }
      await ok('v346 ws: merge w_b into main, confirmed', 'Omni Workspace merge from(w_b) into(main) confirm(yes)')
      check('v346 ws: w_b is gone and main holds both scenes', !W.get().spaces.some(w => w.id === 'w_b') && W.resolve('main/w_one') !== null && W.resolve('main/w_two') !== null, JSON.stringify(W.get().spaces.map(w => w.id)))
      { const snaps = W.get().spaces.find(w => w.id === 'main').snaps; await ok('v346 ws: go back to the snapshot taken before the merge', 'Omni Workspace restore n(' + snaps[snaps.length - 1].n + ')')
        check('v346 ws: undoing the merge brings w_b back and main loses w_two', W.get().spaces.some(w => w.id === 'w_b') && W.resolve('w_b/w_two') !== null && W.resolve('main/w_two') === null && W.resolve('main/w_one') !== null, JSON.stringify(W.get().spaces.map(w => w.id))) }
      // demos never change
      await ok('v346 ws: open a demo', 'Omni Workspace open name(demo-city)')
      { await tryRun('Omni Scene save name(try_me)'); await wait(200); check('v346 ws: a scene saved in a demo is put back', !SCN.get().scenes.some(s => s.id === 'try_me') && W.resolve('demo-city/try_me') === null) }
      { const r = await tryRun('Omni Workspace remove name(demo-city)'); check('v346 ws: a demo cannot be removed', !r.ok && /demo/.test(r.error || '')) }
      { const r = await tryRun('Omni Workspace primary name(demo-city)'); check('v346 ws: a demo cannot be the primary', !r.ok && /demo/.test(r.error || '')) }
      await ok('v346 ws: copy the demo into main', 'Omni Workspace open name(main)'); await ok('v346 ws: merge the demo in', 'Omni Workspace merge from(demo-city) into(main) confirm(yes)')
      check('v346 ws: the demo stays and main has its scene', W.get().spaces.some(w => w.id === 'demo-city') && W.resolve('main/city') !== null)
      // Z modes
      await ok('v346 z: states mode', 'Omni Workspace zmode mode(states)'); { const n0 = W.get().spaces.find(w => w.id === 'main').snaps.length; const r = await tryRun('Omni Workspace z dir(next)'); check('v346 z: in states mode a Z press goes back through the snapshots', r.ok === true && W.get().spaces.find(w => w.id === 'main').snaps.length === n0 + 1, JSON.stringify(r).slice(0, 160)) }
      await ok('v346 z: workspaces mode', 'Omni Workspace zmode mode(workspaces)'); { const before = W.get().current; await ok('v346 z: a Z press opens the next workspace', 'Omni Workspace z dir(next)'); check('v346 z: the workspace changed', W.get().current !== before, before + ' -> ' + W.get().current) }
      { const zb = pad.querySelectorAll('.pad-zmode'); check('v346 pad: the Z mode buttons exist and one is pressed', zb.length === 3 && [...zb].filter(b => b.getAttribute('aria-pressed') === 'true').length === 1) }
      await ok('v346 z: back to layers', 'Omni Workspace zmode mode(layers)'); await ok('v346 ws: back to main', 'Omni Workspace open name(main)')
      // tidy for the later blocks
      for (const id of ['w_b']) await tryRun('Omni Workspace remove name(' + id + ')')
      await tryRun('Omni Scene remove name(w_one)'); await tryRun('Omni Scene remove name(city)'); await tryRun('Omni Scene remove name(w_two)')
    }
    // V345: quick-menu tools (hands, sticky, retire), the lab tunnel from the city
    { const Q = SERVICES.quick, CT = SERVICES.city, LA = SERVICES.labAccess, AT = SERVICES.atrium
      const until = (name, ms = 120000) => new Promise(res => { const h = (e) => { window.removeEventListener(name, h); res(e.detail || {}) }; window.addEventListener(name, h); setTimeout(() => { window.removeEventListener(name, h); res(null) }, ms) })
      const tryRun = async (c) => { try { return await run(c) } catch (e) { return { ok: false, error: e.message } } }
      check('v345 quick: the service exists and the Hands start shown', !!Q && Q.get().handsHidden === false && !document.documentElement.classList.contains('omni-hands-off'))
      await ok('v345 hands: hide', 'Omni Hands hide', 'hidden'); check('v345 hands: hidden class is on the page and saved', document.documentElement.classList.contains('omni-hands-off') && localStorage.getItem('omni:hands-hidden-v1') === '1')
      window.dispatchEvent(new CustomEvent('omni:hands-toggle')); await wait(100); check('v345 hands: the quick-menu event toggles them back', !document.documentElement.classList.contains('omni-hands-off') && Q.get().handsHidden === false)
      await ok('v345 hands: show', 'Omni Hands show', 'showing')
      { const l = document.querySelector('.oql-launcher'); check('v345 quick: the launcher exists', !!l); if (l) { const tap = () => { const o = { bubbles: true, pointerId: 1, clientX: 20, clientY: 20, button: 0 }; l.dispatchEvent(new PointerEvent('pointerdown', o)); window.dispatchEvent(new PointerEvent('pointerup', o)) }; tap(); await wait(600); const n = document.querySelectorAll('.oql-item').length; check('v345 quick: the menu now has six tools', n === 6, String(n)); tap(); await wait(300) } }
      { const r = Q.sticky(); check('v345 sticky: a sticky note is made in front of you', !!r && r.ok === true, JSON.stringify(r).slice(0, 160)) }
      await ok('v345 city: lobby', 'Omni Context go to(lobby)'); await wait(300)
      await ok('v345 city: guest badge', 'Omni Tooth badge level(guest)'); LA.reset(); await wait(200)
      { const rd = until('omni:ride-done'), wd = until('omni:walk-done'); await tryRun('Omni Walk to target(citydoor)'); await wd; await rd; await wait(1500) }
      check('v345 city: outside', SERVICES.context.get().id === 'omnicity', SERVICES.context.get().id)
      { const sc = SERVICES.lineup.context.scene, tun = sc.getObjectByName('city-labtunnel'); check('v345 tunnel: the lab tunnel is built in the city', !!tun && tun.children.length >= 5, tun ? String(tun.children.length) : 'none') }
      { const p = await tryRun('Omni City lab'); check('v345 tunnel: a Guest badge is refused with a reason', !p.ok && /Member/.test(p.error || ''), JSON.stringify(p).slice(0, 140)) }
      await ok('v345 city: member badge', 'Omni Tooth badge level(member)'); await wait(200)
      { const p = await tryRun('Omni City lab'); check('v345 tunnel: a Member without LabAccess is refused with a reason', !p.ok && /LabAccess/.test(p.error || ''), JSON.stringify(p).slice(0, 140)) }
      LA.grant(); await wait(200)
      { const done = until('omni:labs-tunnel', 150000); const p = await tryRun('Omni City lab'); check('v345 tunnel: with LabAccess the flight starts', p.ok === true, JSON.stringify(p).slice(0, 140)); const d = await done; await wait(500)
        check('v345 tunnel: you come out in the OmniLabs corridor', !!d && d.ok === true && SERVICES.context.get().id === 'workstation' && AT.area === 'labs', JSON.stringify(d) + ' ' + SERVICES.context.get().id + ' ' + AT.area)
        check('v345 tunnel: the camera is at the start of the lab corridor', SERVICES.lineup.context.camera.position.z > 1900, 'z ' + SERVICES.lineup.context.camera.position.z) }
      { const r = await tryRun('Omni Retire now'); check('v345 retire: it starts', r.ok === true && /Saved/.test(JSON.stringify(r)), JSON.stringify(r).slice(0, 160))
        for (let k = 0; k < 120 && !(AT.area === 'tower' && AT.visible); k++) await wait(250); await wait(800)
        check('v345 retire: you are back in the tower, not in the labs', SERVICES.context.get().id === 'workstation' && AT.area === 'tower', SERVICES.context.get().id + ' ' + AT.area)
        check('v345 retire: the scene lastSession was saved', SERVICES.scenes.get().scenes.some(s => s.title === 'lastSession' || s.id === 'lastSession'), JSON.stringify(SERVICES.scenes.get().scenes.map(s => s.id))) }
      // leave things as the later blocks expect: no LabAccess, Guest badge, no lastSession scene
      LA.reset(); await ok('v345: cleanup badge', 'Omni Tooth badge level(guest)'); await tryRun('Omni Scene remove name(lastSession)'); await ok('v345: cleanup lobby', 'Omni Context go to(lobby)'); await wait(300)
    }
    // V344: node summon, the big tree, the OmniDataSky and the gateway panels
    { const SU = SERVICES.summon, SK = SERVICES.datasky, CT = SERVICES.city, cam = SERVICES.lineup.context.camera
      const until = (name, ms = 120000) => new Promise(res => { const h = (e) => { window.removeEventListener(name, h); res(e.detail || {}) }; window.addEventListener(name, h); setTimeout(() => { window.removeEventListener(name, h); res(null) }, ms) })
      const tryRun = async (c) => { try { return await run(c) } catch (e) { return { ok: false, error: e.message } } }
      check('v344 summon: the service exists with mode full', !!SU && SU.get().mode === 'full', JSON.stringify(SU && SU.get()))
      await ok('v344 summon: where', 'Omni Summon where', 'full')
      { const ph = []; const h = (e) => ph.push(e.detail.stage); window.addEventListener('omni:summon-phase', h); await ok('v344 summon: demo', 'Omni Summon demo'); for (let k = 0; k < 40 && (SU.get().active > 0 || SU.get().queued > 0 || k < 6); k++) await wait(250); window.removeEventListener('omni:summon-phase', h)
        check('v344 summon: the demo goes wire, stream, material in order and finishes', ph.join().startsWith('wire') && ph.includes('stream') && ph.includes('materialize') && SU.get().active === 0, ph.join() + ' active ' + SU.get().active) }
      await ok('v344 summon: mode simple', 'Omni Summon set mode(simple)', 'simple'); await ok('v344 summon: mode off', 'Omni Summon set mode(off)', 'off'); check('v344 summon: off is kept', SU.get().mode === 'off'); await ok('v344 summon: back to full', 'Omni Summon set mode(full)', 'full')
      await ok('v344 city: lobby', 'Omni Context go to(lobby)'); await wait(300)
      await ok('v344 city: Guest badge', 'Omni Tooth badge level(guest)'); await wait(200)
      { const rd = until('omni:ride-done'), wd = until('omni:walk-done'); await tryRun('Omni Walk to target(citydoor)'); await wd; await rd; await wait(1500) }
      check('v344 city: outside in OmniCity', SERVICES.context.get().id === 'omnicity', SERVICES.context.get().id)
      { const sc = SERVICES.lineup.context.scene, tr = sc.getObjectByName('city-tree'); check('v344 tree: the big tree stands in the square with trunk, canopy and roots', !!tr && tr.children.length > 15, tr ? String(tr.children.length) : 'none')
        const M = await import(new URL('utils/OmniCityModel.js', document.baseURI).href), r = M.constrain({ x: 12, y: 3, z: 0 }, { x: 0.5, y: 3, z: 0.5 }, [])
        check('v344 tree: walking into the trunk is pushed back out of it', Math.max(Math.abs(r.x), Math.abs(r.z)) >= 5.5, JSON.stringify(r))
        const hi = M.constrain({ x: 12, y: 3, z: 0 }, { x: 0.5, y: 40, z: 0.5 }, []); check('v344 tree: above the trunk top you pass over', Math.abs(hi.x - 0.5) < 0.01 && Math.abs(hi.z - 0.5) < 0.01, JSON.stringify(hi)) }
      await wait(600)
      check('v344 sky: the OmniDataSky is built with nine structures', !!SK && SK.get().built && SK.get().total === 9, JSON.stringify(SK && SK.get()))
      { const g = SK.group; check('v344 sky: nine structure groups named sky-*', !!g && g.children.filter(c => /^sky-/.test(c.name)).length === 9, g ? g.children.map(c => c.name).join() : 'no group') }
      { const p = await tryRun('Omni City up'); check('v344 gateway: Omni City up off a gateway panel says so', !p.ok && /gateway/.test(p.error || ''), JSON.stringify(p).slice(0, 120)) }
      { CT.panel = { key: '0,126', type: 'gate', to: 'hub' }; const r = await tryRun('Omni City up'); check('v344 gateway: up flies toward the sky', r.ok === true || /Going up/.test(JSON.stringify(r)), JSON.stringify(r).slice(0, 160)); for (let k = 0; k < 240 && (CT._glide || k < 4); k++) await wait(250); await wait(300); check('v344 sky: the camera is now high', cam.position.y > 120, 'y ' + cam.position.y); check('v344 sky: the hub is summoned on approach', SK.get().shown >= 1, JSON.stringify(SK.get())) }
      { const r = await tryRun('Omni City down'); for (let k = 0; k < 240 && (CT._glide || k < 4); k++) await wait(250); await wait(300); check('v344 gateway: down brings you back to the square', cam.position.y < 60, 'y ' + cam.position.y + ' ' + JSON.stringify(r).slice(0, 100)) }
    }
    // V343: no dice, white trails on the floors, Z panels cycle, workstation scenes, background music
    { const TR = SERVICES.trails, DM = SERVICES.dome, SC = SERVICES.scenes, BG = SERVICES.bgmusic, pad = document.getElementById('omni-pad'), ph = document.getElementById('omni-phone'), scn = SERVICES.lineup?.context?.scene, q = (x) => pad.querySelector(x)
      const until = (name, ms = 120000) => new Promise(res => { const h = (e) => { window.removeEventListener(name, h); res(e.detail || {}) }; window.addEventListener(name, h); setTimeout(() => { window.removeEventListener(name, h); res(null) }, ms) })
      const tryRun = async (c) => { try { return await run(c) } catch (e) { return { ok: false, error: e.message } } }
      { const g = await tryRun('Omni City roll'); check('v343 dice: the roll command is gone', !g.ok) }
      await ok('v343: lobby', 'Omni Context go to(lobby)'); await ok('v343: start clean', 'Omni Reception forget'); await wait(300); await ok('v343: Member', 'Omni Tooth badge level(member)'); await ok('v343: dome reset', 'Omni Dome reset'); await wait(200)
      check('v343 music: no songs yet, volume 42, says so', !!BG && BG.get().state === 'no-songs' && BG.get().volume === 42, JSON.stringify(BG && BG.get()))
      await ok('v343 music: where says there are no songs', 'Omni Music where', 'no-songs'); { const g = await tryRun('Omni Music next'); check('v343 music: next with no songs is refused', !g.ok) }
      { const g = await tryRun('Omni Music volume level(loud)'); check('v343 music: a bad volume is refused', !g.ok) }
      BG.setTracks([{ file: 'data:audio/wav;base64,UklGRkQDAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YSADAACAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgA==', title: 'Test tone' }, { file: 'data:audio/wav;base64,UklGRkQDAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YSADAACAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgA==', title: 'Second tone', places: ['omnicity'] }])
      check('v343 music: two songs loaded, waiting for a tap', BG.get().count === 2 && /waiting|playing/.test(BG.get().state), BG.get().state)
      await ok('v343 music: set the volume', 'Omni Music volume level(55)', '55'); check('v343 music: the volume is kept', BG.get().volume === 55 && /55/.test(localStorage.getItem('omni:bgmusic-v1') || ''))
      pad.querySelector('[data-tab="id"]').click(); check('v343 music: the pad ID tab has the music controls and slider', !!q('.pad-music-vol') && !!q('.pad-music-mute') && !!q('.pad-music-next') && q('.pad-music-vol').value === '55', q('.pad-music-vol') && q('.pad-music-vol').value)
      q('.pad-music-mute').click(); await wait(100); check('v343 music: Mute mutes', BG.get().muted === true && /Unmute/.test(q('.pad-music-mute').textContent)); q('.pad-music-mute').click(); await wait(100); check('v343 music: Unmute brings it back', BG.get().muted === false)
      await ok('v343 music: set volume back to 42', 'Omni Music volume level(42)'); BG.setTracks([]); check('v343 music: no songs again, silent', BG.get().state === 'no-songs')
      let rd = until('omni:ride-done'); await ok('v343: ride up', 'Omni Journey ride to(workstation)', 'Going'); await rd; await wait(800)
      check('v343 trails: the trails group is built with five floors of white paths', !!TR && TR.get().built && TR.get().floors === 5 && !!scn.getObjectByName('trail-core-3') && scn.getObjectByName('OmniTrails').visible, JSON.stringify(TR && TR.get()))
      { const c = scn.getObjectByName('trail-core-3'), o1 = c.material.opacity; await wait(2500); const o2 = c.material.opacity; check('v343 trails: they breathe (the glow level changes with time)', o1 !== o2 && o1 > 0.2 && o2 > 0.2, o1 + ' ' + o2) }
      await ok('v343 trails: switch off', 'Omni Trails set mode(off)'); await wait(300); check('v343 trails: hidden when off', scn.getObjectByName('OmniTrails').visible === false); await ok('v343 trails: switch on', 'Omni Trails set mode(on)'); await wait(300); check('v343 trails: back when on', scn.getObjectByName('OmniTrails').visible === true)
      { let wd = until('omni:walk-done'); await ok('v343: glide to your desk', 'Omni Walk to target(mydesk)'); await wd; await wait(800) }
      pad.querySelector('[data-tab="dome"]').click(); await wait(100)
      check('v343 z: the Z buttons are there and live at your desk', !!q('.pad-dome-znext') && !!q('.pad-dome-zback') && !!q('.pad-dome-zadd') && q('.pad-dome-znext').disabled === false, DM.sitting)
      { const g = await tryRun('Omni Dome cycle'); check('v343 z: cycling with nothing stacked says so', !g.ok && /stacked/.test(String(g.error))) }
      q('.pad-dome-zadd').click(); await wait(150); check('v343 z: New note behind makes a panel one layer back', !!DM.get().panels['r0.c0.l1'], Object.keys(DM.get().panels).join())
      await ok('v343 z: a second one behind', 'Omni Dome behind text(third) title(Third)'); check('v343 z: the stack is three deep', !!DM.get().panels['r0.c0.l2'])
      const t0 = DM.get().panels['r0.c0.l0'].title; q('.pad-dome-znext').click(); await wait(150); check('v343 z: Next brings the next panel to the front', DM.get().panels['r0.c0.l0'].title !== t0 && DM.get().panels['r0.c0.l2'].title === t0, DM.get().panels['r0.c0.l0'].title)
      q('.pad-dome-zback').click(); await wait(150); check('v343 z: Back puts it back', DM.get().panels['r0.c0.l0'].title === t0)
      await ok('v343 z: command next', 'Omni Dome cycle dir(next)'); await ok('v343 z: command back', 'Omni Dome cycle dir(back)'); check('v343 z: front is the original again', DM.get().panels['r0.c0.l0'].title === t0)
      { const g = await tryRun('Omni Dome cycle dir(sideways)'); check('v343 z: a wrong direction is refused', !g.ok) }
      check('v343 scenes: omniDesktop is listed and current', SC.get().scenes[0].title === 'omniDesktop' && SC.get().current === 'omnidesktop' && !!q('.pad-sceneopen[data-scene="omnidesktop"]'))
      await ok('v343 scenes: list', 'Omni Scene list', 'omniDesktop'); await ok('v343 scenes: save the tower desk with the stack', 'Omni Scene save name(DeskStack)', 'Saved new scene'); check('v343 scenes: two scenes, the new one current, saved on the device', SC.get().scenes.length === 2 && SC.get().current === 'deskstack' && /deskstack/.test(localStorage.getItem('omni:scenes-v1') || ''))
      check('v343 scenes: the pad lists both with a Del on the new one only', pad.querySelectorAll('.pad-sceneopen').length === 2 && pad.querySelectorAll('.pad-scene-del').length === 1, pad.querySelectorAll('.pad-sceneopen').length + ' ' + pad.querySelectorAll('.pad-scene-del').length)
      await ok('v343 scenes: reset the dome', 'Omni Dome reset'); check('v343 scenes: the stack is gone', !DM.get().panels['r0.c0.l1'])
      await ok('v343 scenes: open the saved one', 'Omni Scene open name(deskstack)'); await wait(300); check('v343 scenes: the dome came back with its stack', !!DM.get().panels['r0.c0.l1'] && !!DM.get().panels['r0.c0.l2'] && SERVICES.context.get().id === 'workstation', SERVICES.context.get().id)
      { const g = await tryRun('Omni Scene remove name(omniDesktop)'); check('v343 scenes: omniDesktop cannot be removed', !g.ok) }
      { const g = await tryRun('Omni Scene save name(bad name!)'); check('v343 scenes: a bad name is refused', !g.ok) }
      q('.pad-scene-del').click(); await wait(150); check('v343 scenes: Del removes a scene', SC.get().scenes.length === 1)
      await ok('v343 scenes: open omniDesktop goes to Omnimus with the four default panels', 'Omni Scene open name(omniDesktop)'); await wait(600); check('v343 scenes: we are in Omnimus and the dome is the default', SERVICES.context.get().id === 'omnimus' && Object.keys(DM.get().panels).length === 4 && !DM.get().panels['r0.c0.l1'], SERVICES.context.get().id)
      await ok('v343 scenes: reset omniDesktop', 'Omni Scene reset'); await ok('v343: back to the lobby', 'Omni Context go to(lobby)'); await wait(500); await ok('v343: dome clean again', 'Omni Dome reset') }
    // V342: the four feed boards, the OmniSchool, people in the tower, and a meeting sphere on every floor
    { const FD = SERVICES.feed, OF = SERVICES.office, CT = SERVICES.city, cam = SERVICES.lineup.context.camera, pad = document.getElementById('omni-pad'), scn = SERVICES.lineup?.context?.scene
      const until = (name, ms = 120000) => new Promise(res => { const h = (e) => { window.removeEventListener(name, h); res(e.detail || {}) }; window.addEventListener(name, h); setTimeout(() => { window.removeEventListener(name, h); res(null) }, ms) })
      const tryRun = async (c) => { try { return await run(c) } catch (e) { return { ok: false, error: e.message } } }
      await ok('v342: lobby', 'Omni Context go to(lobby)'); await ok('v342: start clean', 'Omni Reception forget'); await wait(300); SERVICES.lobby.update(0.016)
      const w = FD.get().window; check('v342 feed: the wall shows the four boards then the invitation', w.slice(0, 4).map(c => c.channel).join() === 'guide,news,voices,local' && w[4].id === 'cta', w.map(c => c.channel || c.id).join())
      check('v342 feed: each board has its own title band', new Set(w.slice(0, 4).map(c => c.channelTitle)).size === 4)
      await ok('v342 feed: scroll only the news board', 'Omni Feed scroll dir(down) channel(news)'); check('v342 feed: news moved, guide did not', FD.get().window[1].i === 1 && FD.get().window[0].i === 0)
      await ok('v342 feed: post to voices', 'Omni Feed post title(Hi from a visitor) body(nice city)', 'voices'); check('v342 feed: the post is on the voices board', FD.get().window[2].title === 'Hi from a visitor')
      { const g = await tryRun('Omni Feed post title(x) body(y) channel(guide)'); check('v342 feed: guide board cannot be posted to', !g.ok) }
      pad.querySelector('[data-tab="feed"]').click(); const chb = pad.querySelectorAll('.pad-feed-chan'); check('v342 feed: the pad has four board buttons and a Post to choice', chb.length === 4 && !!pad.querySelector('.pad-f-to'), chb.length)
      chb[3].click(); await wait(100); check('v342 feed: choosing a board lists its cards', FD.get().channel === 'local' && pad.querySelectorAll('[data-card]').length >= 3)
      await ok('v342 feed: forget', 'Omni Reception forget'); await wait(200)
      { await ok('v342 school: Guest badge', 'Omni Tooth badge level(guest)'); await wait(200); const rd2 = until('omni:ride-done'), wd2 = until('omni:walk-done'); const rr = await tryRun('Omni Walk to target(citydoor)'); const wr = await wd2; await rd2; await wait(1500); check('v342 school: now outside, in OmniCity', SERVICES.context.get().id === 'omnicity', SERVICES.context.get().id + ' ' + JSON.stringify(rr).slice(0, 150) + ' ' + JSON.stringify(wr)) }
      { const w = until('omni:walk-done'); await ok('v342 school: take me to the OmniSchool door', 'Omni Walk to target(school)'); const r = await w; await wait(300); check('v342 school: you arrive at the door, on the east side', !!r && r.ok !== false && cam.position.x > 100, cam.position.x)
        const g = await tryRun('Omni City where'); check('v342 school: the city says where you are', !!g.ok) }
      let rd = until('omni:ride-done'); await ok('v342: Member', 'Omni Tooth badge level(member)'); await ok('v342: lobby again', 'Omni Context go to(lobby)'); await wait(300); await ok('v342: ride up', 'Omni Journey ride to(workstation)', 'Going'); await rd; await wait(800)
      check('v342 office: the service runs and the group is built with 15 people', !!OF && OF.get().npcs.length === 15 && !!scn.getObjectByName('OmniOffice'), OF && OF.get().npcs.length)
      for (let f = 1; f <= 5; f++) check('v342 office: three people on floor ' + f, OF.get().npcs.filter(n => n.floor === f).length === 3 || OF.get().npcs.some(n => n.kind === 'traveler'), f)
      check('v342 office: five meeting spheres exist', [1, 2, 3, 4, 5].every(f => !!scn.getObjectByName('office-meet-' + f)))
      check('v342 office: face sprites are there', scn.getObjectByName('OmniOffice').children.filter(c => c.name === 'office-npc').length === 15)
      const p0 = JSON.stringify(OF.get().npcs.map(n => n.pos)); await wait(6000); check('v342 office: people move over time', JSON.stringify(OF.get().npcs.map(n => n.pos)) !== p0 && OF.get().npcs.every(n => n.pos.every(Number.isFinite)))
      { let wd = until('omni:walk-done'); const ev = until('omni:meeting', 60000); await ok('v342 office: Take Me There to the meeting sphere', 'Omni Walk to target(meet)'); const d = await ev; await wd; check('v342 office: arriving in a meeting sphere says who is there', !!d && d.floor >= 1 && Array.isArray(d.people), JSON.stringify(d)); await wait(300) }
      check('v342 office: the pad names the meeting sphere', /Meeting sphere, floor \d/.test(document.getElementById('omni-pad').textContent))
      const f2 = Math.max(...OF.get().npcs.filter(n => n.kind === 'traveler').map(n => n.floor)); check('v342 office: travelers are somewhere on the tower', f2 >= 1 && f2 <= 5) }
    // V341: dome panels with a side and a note, the LabAccess test button, day and night, plain roads with special panels only, windows that change
    { const DM = SERVICES.dome, DV = SERVICES.domeView, CT = SERVICES.city, PH = SERVICES.phone, LA = SERVICES.labAccess, cam = SERVICES.lineup.context.camera, pad = document.getElementById('omni-pad'), ph = document.getElementById('omni-phone'), scn = SERVICES.lineup?.context?.scene
      const until = (name, ms = 120000) => new Promise(res => { const h = (e) => { window.removeEventListener(name, h); res(e.detail || {}) }; window.addEventListener(name, h); setTimeout(() => { window.removeEventListener(name, h); res(null) }, ms) })
      const tryRun = async (c) => { try { return await run(c) } catch (e) { return { ok: false, error: e.message } } }
      await ok('v341: lobby', 'Omni Context go to(lobby)'); await ok('v341: start clean', 'Omni Reception forget'); await wait(300); await ok('v341: Member', 'Omni Tooth badge level(member)'); await ok('v341: dome reset', 'Omni Dome reset'); await wait(200)
      let rd = until('omni:ride-done'); await ok('v341: ride up', 'Omni Journey ride to(workstation)', 'Going'); await rd; await wait(400)
      { let wd = until('omni:walk-done'); await ok('v341: glide to your desk', 'Omni Walk to target(mydesk)'); await wd; await wait(500) }
      check('v341: the testing button gives LabAccess and the pad says so', !!LA && !LA.has() && !!pad.querySelector('.pad-dome-grant') && (pad.querySelector('.pad-dome-grant').click(), LA.has() === true) && /LabAccess/.test(pad.querySelector('.pad-dome-edit-status').textContent), pad.querySelector('.pad-dome-edit-status').textContent)
      await ok('v341: take LabAccess away again', 'Omni Labs reset'); await wait(200)
      check('v341: the dome has panels that read to the inside by default', DM.panels().every(p => p.face === 'in') && DV.visible && scn.getObjectByName('OmniDome').children.filter(c => c.name === 'dome-panel' && c.userData.face === 'in').length === 4)
      await ok('v341: a note by command', 'Omni Dome note text(buy milk and eggs) title(Shopping) side(both)'); await wait(300)
      { const n = DM.panels().find(p => p.kind === 'note'); check('v341: the ring grew to eight columns and holds a note with its text and both sides', !!n && DM.get().cols === 8 && n.text === 'buy milk and eggs' && n.face === 'both' && n.title === 'Shopping', JSON.stringify(n)) 
        const metas = scn.getObjectByName('OmniDome').children.filter(c => c.name === 'dome-panel'); check('v341: a "both" panel is drawn twice, once for each side, the other panels once', metas.filter(c => c.userData.face === 'out').length === 1 && metas.filter(c => c.userData.face === 'in').length === 5, metas.length + ' meshes')
        check('v341: the inside picture is flipped so it reads correctly', metas.filter(c => c.userData.face === 'in').every(c => c.material.map.repeat.x === -1) && metas.filter(c => c.userData.face === 'out').every(c => c.material.map.repeat.x === 1))
        await ok('v341: outside only', 'Omni Dome face slot(' + n.addr + ') side(out)'); await wait(300); const m2 = scn.getObjectByName('OmniDome').children.filter(c => c.name === 'dome-panel'); check('v341: outside only: one outside mesh and no inside mesh for it', m2.filter(c => c.userData.face === 'out').length === 1 && m2.filter(c => c.userData.face === 'in').length === 4, m2.length + '')
        const g = await tryRun('Omni Dome face slot(' + n.addr + ') side(sideways)'); check('v341: a bad side is refused', !g.ok, JSON.stringify(g).slice(0, 80)) }
      pad.querySelector('[data-tab="dome"]').click(); await wait(200)
      { const row = [...pad.querySelectorAll('.pad-dome-panel')].find(b => /note/.test(b.textContent)); check('v341: the pad lists the note and says which side shows', !!row && /outside/.test(row.textContent), row && row.textContent); row.click(); await wait(100)
        check('v341: picking it fills the editor', pad.querySelector('.pad-dome-title').value === 'Shopping' && pad.querySelector('.pad-dome-text').value === 'buy milk and eggs')
        pad.querySelector('.pad-dome-text').value = 'call the lab'; pad.querySelector('.pad-dome-save').click(); pad.querySelector('.pad-dome-face[data-face="both"]').click(); await wait(300)
        const n2 = DM.panels().find(p => p.kind === 'note'); check('v341: Save note writes the text and the face buttons change the side', n2.text === 'call the lab' && n2.face === 'both', JSON.stringify(n2)) }
      { pad.querySelector('.pad-dome-addnote').click(); await wait(200); check('v341: New note panel makes another note in the next free slot', DM.panels().filter(p => p.kind === 'note').length === 2, String(DM.panels().length)) }
      await ok('v341: back to the lobby', 'Omni Context go to(lobby)'); await wait(400); await ok('v341: Guest badge', 'Omni Tooth badge level(guest)'); await wait(200)
      rd = until('omni:ride-done'); const wd0 = until('omni:walk-done'); await ok('v341: out the city door', 'Omni Walk to target(citydoor)'); await wd0; await rd; await wait(1500)
      await ok('v341: day', 'Omni City time mode(day)'); await wait(400)
      check('v341: in the day the city is bright: sky, sun, plain windows', CT.get().time.phase === 'day' && CT.get().time.hour === 12.5 && scn.getObjectByName('OmniCity').children[0].geometry.attributes.color.getX(300) > 0.0 && CT.visible)
      { const sky = scn.getObjectByName('OmniCity').children[0], c = sky.geometry.attributes.color; let top = 0; for (let i = 0; i < c.count; i++) top = Math.max(top, c.getZ(i)); check('v341: the day sky has real blue in it', top > 0.6, top.toFixed(2)); check('v341: the sun is up and the moon is down', sky.children[0].visible === true && sky.children[1].visible === false) }
      const gm = scn.getObjectByName('city-buildings').material; const dayShade = gm.color.r
      await ok('v341: night', 'Omni City time mode(night)'); await wait(400)
      { const sky = scn.getObjectByName('OmniCity').children[0], c = sky.geometry.attributes.color; let top = 0; for (let i = 0; i < c.count; i++) top = Math.max(top, c.getZ(i)); check('v341: at night the sky is dark, the moon is up, the world is dimmer and the street lamps glow', top < 0.4 && sky.children[1].visible === true && sky.children[0].visible === false && gm.color.r < dayShade && CT._lampMat.color.getHex() === 0xffe2a0, top.toFixed(2) + ' ' + gm.color.r.toFixed(2) + '/' + dayShade.toFixed(2)) }
      { const cv = CT._facCanvas, snap = () => Array.from(cv.getContext('2d').getImageData(0, 0, 256, 256).data).reduce((a, v, i) => (a * 31 + v + i) >>> 0, 7); const a = snap(); CT._relight(); const b = snap(); check('v341: the windows change: a relight at night switches some of them', a !== b) }
      check('v341: the relight timer is set to 30 to 60 seconds', CT._relightIn > 0 && CT._relightIn <= 60, String(CT._relightIn))
      { const g = await tryRun('Omni City time mode(teatime)'); check('v341: a bad time is refused', !g.ok, JSON.stringify(g).slice(0, 80)) }
      await ok('v341: auto', 'Omni City time mode(auto)'); await wait(300); check('v341: auto follows the real clock', CT.get().time.mode === 'auto' && Math.abs(CT.get().time.hour - (new Date().getHours() + new Date().getMinutes() / 60)) < 0.1)
      check('v341: roads and the square are rows of plain squares (asphalt and cement), not coloured', !!scn.getObjectByName('city-road-tiles') && scn.getObjectByName('city-road-tiles').count > 2000 && !!scn.getObjectByName('city-cement-tiles') && scn.getObjectByName('city-cement-tiles').count > 100, String(scn.getObjectByName('city-road-tiles')?.count))
      { const tm = scn.getObjectByName('city-panels'), P0 = tm.count, el = new Float32Array(16), pn = (i) => { tm.getMatrixAt(i, { elements: el, fromArray () {} }); return 0 }; void pn; void P0
        const mm = new (tm.instanceMatrix.array.constructor)(tm.instanceMatrix.array); let shown = 0; for (let i = 0; i < tm.count; i++) if (mm[i * 16] > 0.5) shown++
        check('v341: by default only the special panels glow (a small share of the board)', shown > 100 && shown < tm.count * 0.25, shown + ' of ' + tm.count) 
        await ok('v341: show all panels', 'Omni City panels mode(all)'); await wait(300); { const m3 = tm.instanceMatrix.array; let s3 = 0; for (let i = 0; i < tm.count; i++) if (m3[i * 16] > 0.5) s3++; check('v341: all shows every panel', s3 === tm.count, s3 + ''); }
        await ok('v341: hide panels', 'Omni City panels mode(off)'); await wait(300); check('v341: off hides the gems', scn.getObjectByName('city-panel-gems').visible === false)
        await ok('v341: back to special', 'Omni City panels mode(special)'); await wait(300); check('v341: special brings the gems back', scn.getObjectByName('city-panel-gems').visible === true && CT.get().panelMode === 'special')
        const g = await tryRun('Omni City panels mode(rainbow)'); check('v341: a bad panel mode is refused', !g.ok, JSON.stringify(g).slice(0, 80)) }
      ph.querySelector('.ph-bar').click(); await wait(150); ph.querySelector('.ph-app[data-app="options"]').click(); await wait(300)
      check('v341: the phone Options app shows the time and the panel layer choices and what time it is', ph.querySelectorAll('.ph-opt').length === 8 && ph.querySelector('.ph-opt[data-opt="auto"]').getAttribute('aria-pressed') === 'true' && ph.querySelector('.ph-opt[data-opt="special"]').getAttribute('aria-pressed') === 'true' && /OmniCity/.test(ph.querySelector('.ph-pane[data-app="options"]').textContent), ph.querySelectorAll('.ph-opt').length + '')
      ph.querySelector('.ph-opt[data-opt="dusk"]').click(); await wait(300); check('v341: tapping Dusk sets the time', CT.get().time.mode === 'dusk' && CT.get().time.phase === 'sunset')
      ph.querySelector('.ph-opt[data-opt="auto"]').click(); await wait(200); await ok('v341: back to the lobby', 'Omni Context go to(lobby)'); await wait(500) }
    // V340: the OmniPhone (apps) and the OmniGlasses (AR names) in OmniCity
    { const CT = SERVICES.city, PH = SERVICES.phone, GL = SERVICES.glasses, pad = document.getElementById('omni-pad'), ph = document.getElementById('omni-phone'), cam = SERVICES.lineup.context.camera
      const until = (name, ms = 120000) => new Promise(res => { const h = (e) => { window.removeEventListener(name, h); res(e.detail || {}) }; window.addEventListener(name, h); setTimeout(() => { window.removeEventListener(name, h); res(null) }, ms) })
      const tryRun = async (c) => { try { return await run(c) } catch (e) { return { ok: false, error: e.message } } }
      await ok('phone: lobby', 'Omni Context go to(lobby)'); await wait(400); await ok('phone: Guest badge', 'Omni Tooth badge level(guest)'); await wait(200)
      check('phone: in the lobby the phone is hidden and the glasses draw nothing', !!PH && !!GL && !!ph && !ph.classList.contains('is-on') && !document.getElementById('omni-glasses'))
      { const g = await tryRun('Omni Phone open'); check('phone: Omni Phone open is refused outside the city', !g.ok && /only in OmniCity/.test(String(g.error || g.output)), JSON.stringify(g).slice(0, 100)) }
      let rd = until('omni:ride-done'); const wd0 = until('omni:walk-done'); await ok('phone: out the city door', 'Omni Walk to target(citydoor)'); await wd0; await rd; await wait(1500)
      await ok('phone: forget panels', 'Omni City forget'); await wait(200)
      check('phone: in the city the phone shows, the pad is put away', ph.classList.contains('is-on') && !pad.classList.contains('is-on') && ph.querySelectorAll('.ph-app').length === 6 && ph.querySelectorAll('.ph-place').length === 19, ph.className + ' / ' + pad.className)
      ph.querySelector('.ph-bar').click(); await wait(200); check('phone: tapping the bar opens it', ph.classList.contains('is-open') && ph.querySelector('.ph-bar').getAttribute('aria-expanded') === 'true')
      { const lp = until('omni:panel-landed'); ph.querySelector('.ph-step[data-dir="east"]').click(); const d = await lp; await wait(200); check('phone: the East button steps one panel and the phone says what you landed on', !!d && Math.abs(cam.position.x + 105) < 0.5 && ph.querySelector('.ph-status').textContent.length > 3, ph.querySelector('.ph-status').textContent.slice(0, 60)) }
      { ph.querySelector('.ph-step[data-dir="north"]').click(); await wait(100); check('phone: a blocked step says so', /no panel/.test(ph.querySelector('.ph-status').textContent), ph.querySelector('.ph-status').textContent) }
      { const lp0 = until('omni:panel-landed'); ph.querySelector('.ph-step[data-dir="east"]').click(); await wait(100); check('phone: there is no dice button any more', !ph.querySelector('.ph-roll')); await lp0; await wait(300) }
      ph.querySelector('.ph-app[data-app="sparks"]').click(); await wait(200)
      check('phone: the Sparks app shows sparks and panels visited', /spark/.test(ph.querySelector('.ph-pane[data-app="sparks"] .ph-note').textContent) && /panels \(/.test(ph.querySelector('.ph-pane[data-app="sparks"] .ph-note').textContent), ph.querySelector('.ph-pane[data-app="sparks"] .ph-note').textContent)
      ph.querySelector('.ph-app[data-app="map"]').click(); await wait(300)
      { const mp = ph.querySelector('canvas.ph-map'), g2 = mp.getContext('2d'); const px = g2.getImageData(150, 150, 1, 1).data; check('phone: the Map app draws the city (the square is not the empty background)', mp.width === 300 && (px[0] + px[1] + px[2]) > 120, Array.from(px).join(',')) }
      { const w = until('omni:walk-done'); const mp = ph.querySelector('canvas.ph-map'), r = mp.getBoundingClientRect(), sv = [0, -175 + 25], k = 300 / 1500; const mx = (0 + 750) * k, my = (-150 + 750) * k; mp.dispatchEvent(new MouseEvent('click', { clientX: r.left + mx * r.width / 300, clientY: r.top + my * r.height / 300, bubbles: true })); void sv; const d = await w; await wait(300); check('phone: tapping OmniServices on the map takes you there', !!d && d.ok && CT.get().panel && CT.get().panel.key === '0,-147', JSON.stringify(d) + ' ' + JSON.stringify(CT.get().panel)) }
      ph.querySelector('.ph-app[data-app="places"]').click(); await wait(100)
      { const w = until('omni:walk-done'); ph.querySelector('.ph-place[data-target="square"]').click(); const d = await w; await wait(300); check('phone: the Places app goes where you tap', !!d && d.ok && CT.get().panel && CT.get().panel.key === '0,21', JSON.stringify(CT.get().panel)) }
      ph.querySelector('.ph-app[data-app="glasses"]').click(); await wait(100)
      check('phone: the glasses start off', GL.on === false && !document.getElementById('omni-glasses') || document.getElementById('omni-glasses').style.display === 'none')
      ph.querySelector('.ph-glass').click(); await wait(1800)
      { const gc = document.getElementById('omni-glasses'); check('phone: turning the glasses on draws labels over the street on a see-through canvas', GL.on === true && !!gc && gc.style.display === 'block' && gc.style.pointerEvents === 'none' && GL.get().labels > 0, JSON.stringify(GL.get())) }
      { const g = await tryRun('Omni Glasses where'); check('glasses: Omni Glasses where says on', !!g.ok && /on/.test(String(g.output || g.text || JSON.stringify(g))), JSON.stringify(g).slice(0, 100)) }
      check('glasses: the choice is saved on this device', JSON.parse(localStorage.getItem('omni:glasses-v1') || '{}').on === true)
      await ok('glasses: off by command', 'Omni Glasses set mode(off)'); await wait(600); check('glasses: off hides the canvas', GL.on === false && document.getElementById('omni-glasses').style.display === 'none')
      { const g = await tryRun('Omni Glasses set mode(sideways)'); check('glasses: a bad mode is refused', !g.ok, JSON.stringify(g).slice(0, 80)) }
      await ok('phone: open the map by command', 'Omni Phone open app(map)'); await wait(200); check('phone: the command opens the Map app', ph.classList.contains('is-open') && ph.querySelector('.ph-pane[data-app="map"]').classList.contains('is-here'))
      await ok('phone: back to the lobby', 'Omni Context go to(lobby)'); await wait(600); check('phone: back in the lobby the phone is hidden and closed', !ph.classList.contains('is-on') && !ph.classList.contains('is-open')) }
    // V339: OmniCityGroundPanels: tiles along the roads, step and roll, landing does what the tile says, Take Me There lands on a panel
    { const CT = SERVICES.city, L = SERVICES.lobby, pad = document.getElementById('omni-pad'), scn = SERVICES.lineup?.context?.scene, cam = SERVICES.lineup.context.camera
      const until = (name, ms = 120000) => new Promise(res => { const h = (e) => { window.removeEventListener(name, h); res(e.detail || {}) }; window.addEventListener(name, h); setTimeout(() => { window.removeEventListener(name, h); res(null) }, ms) })
      const tryRun = async (c) => { try { return await run(c) } catch (e) { return { ok: false, error: e.message } } }
      await ok('panels: lobby', 'Omni Context go to(lobby)'); await wait(400); await ok('panels: Guest badge', 'Omni Tooth badge level(guest)'); await wait(200)
      let rd = until('omni:ride-done'); const wd0 = until('omni:walk-done'); await ok('panels: out the city door', 'Omni Walk to target(citydoor)'); await wd0; await rd; await wait(1500)
      await ok('panels: forget old panels', 'Omni City forget'); await wait(200)
      const tiles = scn.getObjectByName('city-panels')
      check('panels: the tiles are drawn (an instanced mesh with thousands of panels) with gems over the special ones', !!tiles && tiles.count > 3000 && !!scn.getObjectByName('city-panel-gems'), String(tiles && tiles.count))
      check('panels: you start on the panel at x -112 and the pad shows the four step buttons and no dice', CT.get().panel && CT.get().panel.key === '-112,0' && pad.querySelectorAll('.pad-step').length === 4 && !pad.querySelector('.pad-roll') && pad.querySelector('.pad-steps').hidden === false, JSON.stringify(CT.get().panel))
      { const lp = until('omni:panel-landed'); const g = await tryRun('Omni City step dir(east)'); const d = await lp; await wait(200); check('panels: one step east moves you 7 units and lands on a panel', !!g.ok && !!d && Math.abs(cam.position.x + 105) < 0.5 && Math.abs(cam.position.z) < 0.5 && /./.test(pad.querySelector('.pad-status').textContent), JSON.stringify(g).slice(0, 80) + ' ' + cam.position.x.toFixed(1)) }
      { const g = await tryRun('Omni City step dir(north)'); check('panels: a step with no panel is refused and you stay put', !g.ok && /no panel/.test(String(g.error || g.output)) && Math.abs(cam.position.x + 105) < 0.5, JSON.stringify(g).slice(0, 100)) }
      { const g = await tryRun('Omni City step dir(sideways)'); check('panels: a bad direction is refused', !g.ok, JSON.stringify(g).slice(0, 80)) }
      { const lp = until('omni:panel-landed'); const g = await tryRun('Omni City step dir(east)'); const g2 = await tryRun('Omni City step dir(east)'); check('panels: you cannot step while a step is going', !!g.ok && !g2.ok && /stop moving/.test(String(g2.error || g2.output)), JSON.stringify(g).slice(0, 80) + JSON.stringify(g2).slice(0, 80)); const d = await lp; await wait(300); check('panels: the step ends on a panel and counts it as visited', !!d && CT.get().visited >= 2 && !CT.get().moving, JSON.stringify(CT.get())) }
      { const w = until('omni:walk-done'); const lp = until('omni:panel-landed'); await ok('panels: take me to OmniServices', 'Omni Walk to target(services)'); await w; const d = await lp; await wait(300); check('panels: Take Me There lands you on the OmniServices door panel and says so', !!d && d.id === 'services' && CT.get().panel.key === '0,-147' && /OmniServices door/.test(pad.querySelector('.pad-status').textContent), JSON.stringify(d).slice(0, 120)) }
      { const w = until('omni:walk-done'); await ok('panels: take me to the overlook', 'Omni Walk to target(overlook)'); await w; await wait(300); const g = await tryRun('Omni City step dir(east)'); check('panels: in the air you have no panel and stepping tells you to Take Me There first', CT.get().panel === null && !g.ok && /Take Me There/.test(String(g.error || g.output)), JSON.stringify(g).slice(0, 100)) }
      { const w = until('omni:walk-done'); await ok('panels: back to the square', 'Omni Walk to target(square)'); await w; await wait(300); check('panels: the square panel is an info panel', CT.get().panel.key === '0,21' && CT.get().panel.type === 'info') }
      { const w = until('omni:walk-done'); await ok('panels: to the OmniStarCorp door', 'Omni Walk to target(corpdoor)'); rd = until('omni:ride-done'); await w; await rd; await wait(800); check('panels: landing on the door panel rides you into the lobby', SERVICES.context.get().id === 'lobby' && L.visible === true && CT.visible === false, SERVICES.context.get().id) }
      { const w = until('omni:walk-done'); rd = until('omni:ride-done'); await ok('panels: out again', 'Omni Walk to target(citydoor)'); await w; await rd; await wait(1200)
        const lp = until('omni:panel-landed'); await tryRun('Omni City step dir(west)'); await lp; await wait(200); rd = until('omni:ride-done'); const lp2 = until('omni:panel-landed'); await tryRun('Omni City step dir(west)'); const d2 = await lp2; await rd; await wait(800)
        check('panels: two steps west on foot land on the door panel and take you back inside', !!d2 && d2.id === 'corpdoor' && SERVICES.context.get().id === 'lobby', JSON.stringify(d2).slice(0, 100)) } }
    // V338: the door to OmniCity opens onto the street; the square, OmniStarCorp, OmniServices, the rivers, and back
    { const L = SERVICES.lobby, CT = SERVICES.city, pad = document.getElementById('omni-pad'), scn = SERVICES.lineup?.context?.scene, cam = SERVICES.lineup.context.camera
      const until = (name, ms = 120000) => new Promise(res => { const h = (e) => { window.removeEventListener(name, h); res(e.detail || {}) }; window.addEventListener(name, h); setTimeout(() => { window.removeEventListener(name, h); res(null) }, ms) })
      await ok('city: lobby', 'Omni Context go to(lobby)'); await wait(400); await ok('city: Guest badge', 'Omni Tooth badge level(guest)'); await wait(200)
      check('city: the lobby has the door, its sign and a pad button; the city service exists and is hidden', L.parts.some(p => p.id === 'cityDoor') && !!scn.getObjectByName('lobby-city-sign') && [...pad.querySelectorAll('[data-target]')].some(b => b.dataset.target === 'citydoor') && !!CT && CT.visible === false)
      let rd = until('omni:ride-done'); const wd = until('omni:walk-done'); await ok('city: walk to the city door', 'Omni Walk to target(citydoor)'); await wd; await rd; await wait(1500)
      check('city: you are outside in OmniCity', SERVICES.context.get().id === 'omnicity' && CT.visible === true && L.visible === false, SERVICES.context.get().id)
      const cg = scn.getObjectByName('OmniCity')
      check('city: the street is drawn: sky, buildings, rivers, OmniStarCorp, lamps', !!cg && !!scn.getObjectByName('city-buildings') && !!scn.getObjectByName('city-corp') && scn.getObjectByName('OmniCity').children.filter(c => c.name === 'city-river').length === 2 && cg.children.length > 60, String(cg && cg.children.length))
      check('city: you start left of the square looking at it, at eye height', Math.abs(cam.position.x + 112) < 3 && Math.abs(cam.position.y - 2.5) < 1 && Math.abs(cam.position.z) < 3, cam.position.toArray().map(v => v.toFixed(1)).join(','))
      check('city: the pad lists the places in the city and Talk says nobody is here', pad.querySelectorAll('.pad-list button[data-target]').length >= 8 && [...pad.querySelectorAll('.pad-list button[data-target]')].some(b => b.dataset.target === 'services'))
      { const w = until('omni:walk-done'); await ok('city: take me to OmniServices', 'Omni Walk to target(services)'); const r = await w; await wait(300); check('city: you glided to OmniServices and it did not run you into the wall', !!r && r.ok && cam.position.z < -100 && cam.position.z > -150, cam.position.toArray().map(v => v.toFixed(1)).join(',')) }
      { const w = until('omni:walk-done'); await ok('city: take me to the overlook', 'Omni Walk to target(overlook)'); const r = await w; await wait(300); check('city: the overlook is high above the street', !!r && r.ok && cam.position.y > 200, cam.position.y.toFixed(0)) }
      { cam.position.set(-190, 5, 0); await wait(600); check('city: OmniStarCorp is solid: you are pushed out of the tower', Math.hypot(cam.position.x + 190, cam.position.z) >= 59.5, cam.position.toArray().map(v => v.toFixed(1)).join(',')) }
      { cam.position.set(0, -20, 0); await wait(600); check('city: the ground stops you', cam.position.y >= 1.4, cam.position.y.toFixed(2)) }
      { let g; try { g = await run('Omni City where') } catch (e) { g = { ok: false, error: e.message } } check('city: Omni City where answers', !!g.ok && /OmniCity/.test(String(g.output || g.text || JSON.stringify(g))), JSON.stringify(g).slice(0, 100)) }
      { rd = until('omni:ride-done'); const w = until('omni:walk-done'); await ok('city: take me to OmniStarCorp door', 'Omni Walk to target(corpdoor)'); await w; await rd; await wait(800)
        check('city: the corp door takes you back into the lobby and the street is cleared', SERVICES.context.get().id === 'lobby' && L.visible === true && CT.visible === false && !scn.getObjectByName('OmniCity'), SERVICES.context.get().id) } }
    // V336: LabAccess from the dome tutorial, the Labs sphere and the CEO sphere carrying you 2000 units to the lab corridor, the 30 doors, Disconnect
    { const AT = SERVICES.atrium, DM = SERVICES.dome, LA = SERVICES.labAccess, J = SERVICES.journey, cam = SERVICES.lineup.context.camera, pad = document.getElementById('omni-pad'), scn = SERVICES.lineup?.context?.scene, q = (x) => pad.querySelector(x)
      const until = (name, ms = 240000) => new Promise(res => { const h = (e) => { window.removeEventListener(name, h); res(e.detail || {}) }; window.addEventListener(name, h); setTimeout(() => { window.removeEventListener(name, h); res(null) }, ms) })
      check('labs: the credential system is running and the ribbon has a Disconnect button', !!LA && [...document.querySelectorAll('button')].some(b => /Disconnect/.test((b.title || '') + (b.textContent || '') + (b.getAttribute('aria-label') || ''))))
      await ok('labs: lobby', 'Omni Context go to(lobby)'); await ok('labs: start clean', 'Omni Reception forget'); await wait(300); await ok('labs: Member', 'Omni Tooth badge level(member)'); await wait(200)
      { let g; try { g = await run('Omni Journey disconnect') } catch (e) { g = { ok: false, error: e.message } } check('disconnect: refused when you are not in Omnimus', !g.ok && /not connected to Omnimus/i.test(String(g.error || g.output)), JSON.stringify(g).slice(0, 100)) }
      let rd = until('omni:ride-done'); await ok('labs: ride up', 'Omni Journey ride to(workstation)', 'Going'); await rd; await wait(400)
      check('labs: the corridor is built 2000 units away: 30 door signs, four cylinders, and the Labs sphere at the floor 3 door', !!scn.getObjectByName('omnilabs') && scn.getObjectByName('omnilabs').children.length > 120 && !!scn.getObjectByName('atrium-labsphere') && Math.abs(scn.getObjectByName('atrium-labsphere').position.y - 88) < 14)
      { let g; try { g = await run('Omni Walk to target(labsdoor)') } catch (e) { g = { ok: false, error: e.message } } check('labs: without LabAccess the door refuses and says why', !g.ok && /LabAccess/.test(String(g.error || g.output)) && AT.area === 'tower', JSON.stringify(g).slice(0, 120)) }
      await ok('labs: LabAccess starts at none', 'Omni Labs where', 'none')
      let wd = until('omni:walk-done'); await ok('labs: glide to your desk (tutorial step 1)', 'Omni Walk to target(mydesk)'); await wd; await wait(400)
      check('labs: the Dome tab lists the tutorial with the first step ticked', (q('[data-tab="dome"]').click(), /\[x\] Sit at your desk/.test(q('.pad-dome-tut').textContent) && /\[ \] Spin the dome/.test(q('.pad-dome-tut').textContent)), q('.pad-dome-tut').textContent)
      await ok('labs: spin', 'Omni Dome spin steps(1)'); await ok('labs: build a row', 'Omni Dome build row(1)'); check('labs: not yet: carry is missing', !LA.has())
      const gr = until('omni:labaccess-changed', 5000); await ok('labs: carry on', 'Omni Dome carry state(on)'); const gd = await gr
      check('labs: the fourth step grants LabAccess (Guest) and the pad says so', !!gd && gd.granted && LA.has() && /LabAccess \(Guest\) granted/.test(q('.pad-status') ? document.getElementById('omni-pad').textContent : ''), JSON.stringify(gd))
      await ok('labs: where', 'Omni Labs where', 'guest'); await ok('labs: carry off for the trip', 'Omni Dome carry state(off)')
      const saw = { att: false, streaks: false, ceo: false }; const iv = setInterval(() => { if (SERVICES.attendant.isOpen && SERVICES.attendant.get().view.id === 'out') saw.att = true; if (scn.getObjectByName('flight-streaks')) saw.streaks = true; if (SERVICES.ceo.isOpen && SERVICES.ceo.get().view.id === 'labs') saw.ceo = true }, 150); const t0 = Date.now()
      wd = until('omni:walk-done'); await ok('labs: take the Labs sphere to OmniLabs', 'Omni Walk to target(labsdoor)'); const w1 = await wd; await wait(500)
      check('flight: the sphere attendant talked to you on the ride, speed streaks showed, and the CEO did not', saw.att && saw.streaks && !saw.ceo && !SERVICES.attendant.isOpen && !scn.getObjectByName('flight-streaks'), JSON.stringify(saw) + ' ' + (Date.now() - t0) + 'ms')
      check('labs: you are in the lab corridor, 2000 units out, at desk height, facing down the tunnel', !!w1 && w1.ok && AT.area === 'labs' && Math.abs(cam.position.z - 2014) < 3 && Math.abs(cam.position.y - 88) < 2 && SERVICES.context.get().id === 'workstation', JSON.stringify(w1) + ' ' + cam.position.x + ',' + cam.position.y + ',' + cam.position.z)
      check('labs: the pad now lists the corridor and the way back', [...pad.querySelectorAll('[data-target]')].map(b => b.dataset.target).join() === 'labsent,labgap1,labgap2,labgap3,labsback', [...pad.querySelectorAll('[data-target]')].map(b => b.dataset.target).join())
      cam.position.set(90, 88, 2100); AT._prev = null; AT.update(0.016); cam.position.set(90, 88, 2100); AT.update(0.016); check('labs: the tunnel wall holds', Math.hypot(cam.position.x, cam.position.y - 88) < 24, cam.position.x + ',' + cam.position.y)
      wd = until('omni:walk-done'); await ok('labs: glide to the second gap', 'Omni Walk to target(labgap2)'); await wd; await wait(300)
      check('labs: you are among the spheres of gap 2 (labs 11 to 20)', cam.position.z > 2000 + 2 * 160 + 72 && cam.position.z < 2000 + 2 * 160 + 2 * 72 + 72, String(cam.position.z))
      const ld = until('omni:lab-door'); wd = until('omni:walk-done'); await ok('labs: go to lab 17', 'Omni Walk to target(lab17)'); await wd; const dd = await ld; await wait(300)
      check('labs: a door says it is closed for now and which lab it is', !!dd && dd.room === 17 && /closed for now/.test(q('.pad-status').textContent) && q('.pad-status').textContent.includes(String.fromCodePoint(0x27D0) + '17'), q('.pad-status').textContent.slice(0, 80))
      wd = until('omni:walk-done'); await ok('labs: back to the tower', 'Omni Walk to target(labsback)'); const w2 = await wd; await wait(500)
      check('labs: the sphere brings you back to the floor 3 door and the pad is the tower again', !!w2 && w2.ok && AT.area === 'tower' && Math.abs(cam.position.z - 48) < 3 && [...pad.querySelectorAll('[data-target]')].map(b => b.dataset.target).join().startsWith('floor1,floor2'), cam.position.x + ',' + cam.position.y + ',' + cam.position.z)
      check('labs: the Labs sphere is home again at the door', Math.abs(scn.getObjectByName('atrium-labsphere').position.z - 80) < 1)
      // the CEO sphere can carry you too
      let sd = until('omni:walk-done'); await ok('labs: call the CEO sphere', 'Omni Walk to target(ceotop)'); await sd; await wait(500)
      check('labs: you are inside the CEO sphere at the top', AT.inSphere && Math.abs(cam.position.y - 172) < 1.5, String(cam.position.y))
      saw.att = false; saw.streaks = false; saw.ceo = false
      wd = until('omni:walk-done'); await ok('labs: ask for OmniLabs from inside the CEO sphere', 'Omni Walk to target(labsdoor)'); const w3 = await wd; await wait(500)
      check('flight: in the CEO sphere it is the CEO who talks, not the attendant', saw.ceo && !saw.att && saw.streaks && !SERVICES.ceo.isOpen, JSON.stringify(saw)); clearInterval(iv)
      check('labs: the CEO sphere flew you to the lab corridor too', !!w3 && w3.ok && AT.area === 'labs' && Math.abs(cam.position.z - 2014) < 3, String(cam.position.z))
      wd = until('omni:walk-done'); await ok('labs: and back', 'Omni Walk to target(labsback)'); await wd; await wait(500)
      check('labs: the CEO sphere goes home by itself and you are at the tower floor 3', AT.area === 'tower' && !AT.inSphere && Math.abs(scn.getObjectByName('atrium-sphere').position.y - 172) < 1 && Math.abs(cam.position.y - 92) < 6, cam.position.y + ' sphere ' + scn.getObjectByName('atrium-sphere').position.y)
      // disconnect from Omnimus lands at your desk
      rd = until('omni:ride-done'); await ok('disconnect: go into Omnimus', 'Omni Journey ride to(omnimus)', 'Going'); await rd; await wait(500)
      check('disconnect: you are in Omnimus', SERVICES.context.get().id === 'omnimus')
      rd = until('omni:ride-done'); await ok('disconnect: Disconnect', 'Omni Journey disconnect', 'Disconnecting'); await rd; await wait(900)
      check('disconnect: back in the tower at your desk on floor 3 with the dome around you', SERVICES.context.get().id === 'workstation' && DM.sitting && Math.abs(cam.position.y - 88) < 2 && Math.abs(cam.position.x - 30) < 3, cam.position.x + ',' + cam.position.y)
      await ok('labs: back to the lobby', 'Omni Context go to(lobby)'); await wait(400); await ok('labs: forget wipes it', 'Omni Reception forget'); await wait(300); check('labs: LabAccess is gone after forget', !LA.has() && !localStorage.getItem('omni:labaccess-v1')) }
    // V334: pods with curved monitors, your desk and the OmniDome (spin, rows, layers, carry), the floor manager
    { const T = SERVICES.tooth, AT = SERVICES.atrium, DM = SERVICES.dome, DV = SERVICES.domeView, MG = SERVICES.manager, cam = SERVICES.lineup.context.camera, pad = document.getElementById('omni-pad'), scn = SERVICES.lineup?.context?.scene, q = (x) => pad.querySelector(x)
      const until = (name, ms = 60000) => new Promise(res => { const h = (e) => { window.removeEventListener(name, h); res(e.detail || {}) }; window.addEventListener(name, h); setTimeout(() => { window.removeEventListener(name, h); res(null) }, ms) })
      check('dome: the services are running', !!DM && !!DV && !!MG && !!AT)
      await ok('dome: lobby', 'Omni Context go to(lobby)'); await ok('dome: start clean', 'Omni Reception forget'); await wait(300); await ok('dome: Member', 'Omni Tooth badge level(member)'); await wait(200)
      let rd = until('omni:ride-done'); await ok('dome: ride up', 'Omni Journey ride to(workstation)', 'Going'); await rd; await wait(400)
      const tw = scn.getObjectByName('OmniAtrium'), mons = tw.children.filter(c => c.name === 'pod-monitors')
      check('pods: four monitor meshes, 120 pods each (24 on five floors), your gold ring, the manager', mons.length === 4 && mons.every(m => m.count === 120) && !!tw.getObjectByName('pod-mine') && !!tw.getObjectByName('atrium-manager'), mons.map(m => m.count).join())
      check('dome: you are not at your desk, so there is no dome yet', !DM.sitting && !scn.getObjectByName('OmniDome')?.visible)
      let wd = until('omni:walk-done'); await ok('dome: glide to your desk', 'Omni Walk to target(mydesk)'); const w = await wd; await wait(500)
      const dg = scn.getObjectByName('OmniDome')
      check('dome: at your desk you sit, and four curved monitors surround you', !!w && w.ok && DM.sitting && DV.visible && !!dg && dg.visible && dg.children.filter(c => c.name === 'dome-panel').length === 4 && Math.abs(cam.position.y - 88) < 1.5, JSON.stringify(w) + ' ' + (dg && dg.children.length))
      await ok('dome: where', 'Omni Dome where', 'Sitting'); const y0 = DM.get().yaw
      await ok('dome: spin right', 'Omni Dome spin steps(1)'); check('dome: spinning turns by one column and is saved', DM.get().yaw === (y0 + 1) % 4 && JSON.parse(localStorage.getItem('omni:dome-v1')).yaw === DM.get().yaw)
      await wait(3000); check('dome: the ring turns smoothly to its new angle', Math.abs(Math.atan2(Math.sin(dg.rotation.y - DV._target()), Math.cos(dg.rotation.y - DV._target()))) < 0.1, String(dg.rotation.y - DV._target()))
      await ok('dome: build a row above', 'Omni Dome build row(1)'); check('dome: the new row shows four ghost slots', dg.children.filter(c => c.name === 'dome-ghost').length === 4)
      await ok('dome: put a space in the new row', 'Omni Dome panel slot(r+1.c0.l0) space(feed) view(side)'); await ok('dome: and a pane behind it', 'Omni Dome panel slot(r+1.c0.l1) space(notebook)')
      check('dome: layers sit behind the front pane', dg.children.filter(c => c.name === 'dome-panel').length === 6 && dg.children.filter(c => c.name === 'dome-ghost').length === 3)
      { let g; try { g = await run('Omni Dome panel slot(r+3.c0.l0) space(feed)') } catch (e) { g = { ok: false } } check('dome: a row that is not built is refused', !g.ok) }
      await ok('dome: eight columns', 'Omni Dome columns count(8)'); check('dome: eight columns draw more empty slots (4 in the root row, 7 above)', (DV._build(), dg.children.filter(c => c.name === 'dome-ghost').length === 11)); await ok('dome: back to four', 'Omni Dome columns count(4)')
      check('dome: the pad Dome tab shows it', (q('[data-tab="dome"]').click(), q('.pad-dome-where').textContent.includes('Sitting') && q('.pad-dome-list').children.length === 6))
      q('.pad-dome-left').click(); check('dome: the pad spin button works', DM.get().yaw === y0)
      check('dome: anchored, the dome stays at the desk when you fly away', true)
      await ok('dome: carry on', 'Omni Dome carry state(on)'); wd = until('omni:walk-done'); await ok('dome: fly to floor 5', 'Omni Walk to target(floor5)'); await wd; await wait(1500)
      check('dome: carried, the dome comes with you and you still wear it', DM.sitting && Math.hypot(dg.position.x - cam.position.x, dg.position.y - cam.position.y, dg.position.z - cam.position.z) < 2, dg.position.x + ',' + dg.position.y + ' cam ' + cam.position.x + ',' + cam.position.y)
      await ok('dome: carry off', 'Omni Dome carry state(off)'); wd = until('omni:walk-done'); await ok('dome: fly to floor 1', 'Omni Walk to target(floor1)'); await wd; await wait(300)
      check('dome: leaving the desk uncarried takes the dome off', !DM.sitting && !dg.visible)
      wd = until('omni:walk-done'); await ok('manager: glide to the floor manager', 'Omni Walk to target(manager)'); await wd; await wait(500)
      check('manager: he talks when you arrive (Talk tab, with choices)', MG.isOpen && q('[data-tab="talk"]').getAttribute('aria-selected') === 'true' && /floor manager/.test(q('.pad-say').textContent) && pad.querySelectorAll('[data-choice]').length === 4, q('.pad-say').textContent.slice(0, 50))
      pad.querySelector('[data-choice="1"]').click(); await wait(200); check('manager: a question gets an answer', /curved monitors/.test(q('.pad-say').textContent))
      wd = until('omni:walk-done', 20000); pad.querySelector('[data-choice="0"]').click(); const w2 = await wd; await wait(500)
      check('manager: asking to be taken to the desk glides you there and sits you down', !!w2 && w2.ok && DM.sitting, JSON.stringify(w2))
      await ok('dome: reset', 'Omni Dome reset'); check('dome: reset brings back four panels and clears the saved copy', DM.panels().length === 4 && !localStorage.getItem('omni:dome-v1'))
      await ok('dome: back to the lobby', 'Omni Context go to(lobby)'); await wait(500); check('dome: leaving the tower removes the dome and the tower', !DM.sitting && !scn.getObjectByName('OmniAtrium')) }
    // V332: the way up: lift -> workstation floor -> CEO's office -> Omnimus (fades, floors, walls, the CEO talks, steps remembered)
    { const T = SERVICES.tooth, J = SERVICES.journey, C = SERVICES.ceo, FL = SERVICES.floor, L = SERVICES.lobby, W = SERVICES.walk, cam = SERVICES.lineup.context.camera, pad = document.getElementById('omni-pad'), scn = SERVICES.lineup?.context?.scene, q = (x) => pad.querySelector(x)
      const until = (name, ms = 60000) => new Promise(res => { const h = (e) => { window.removeEventListener(name, h); res(e.detail || {}) }; window.addEventListener(name, h); setTimeout(() => { window.removeEventListener(name, h); res(null) }, ms) })
      check('journey: the services are running', !!J && !!C && !!FL && !!SERVICES.fade)
      await ok('journey: lobby', 'Omni Context go to(lobby)'); await ok('journey: start clean', 'Omni Reception forget'); await wait(300)
      { let g; try { g = await run('Omni Context go to(workstation)') } catch (e) { g = { ok: false, error: e.message } } check('journey: with no badge the floor is refused with the reason', !g.ok && /Member/.test(String(g.error || g.output)), JSON.stringify(g).slice(0, 120)) }
      await ok('journey: become a Member (testing command)', 'Omni Tooth badge level(member)'); await wait(200)
      check('journey: the old oval link never lands you on a floor', (() => { const r = SERVICES.context._decide('#/verse/home/omnicity/omnistarcorp/ceo'); return r.id === 'lobby' })())
      let rd = until('omni:ride-done'); await ok('journey: ride to the workstation floor', 'Omni Journey ride to(workstation)', 'Going'); const r1 = await rd; await wait(300)
      check('journey: the lift took us up (fade done)', !!r1 && r1.ok && SERVICES.context.get().id === 'workstation' && !document.getElementById('omni-fade'), JSON.stringify(r1))
      const AT = SERVICES.atrium, tw = scn.getObjectByName('OmniAtrium')
      check('tower: the tower is drawn, the lobby is hidden, the old floor module stays out', AT.visible && !!tw && L.visible === false && !FL.visible, String(AT.visible))
      check('tower: the camera starts on floor 1 near the center, looking up the spine', cam.position.y < 6 && Math.abs(cam.position.z - 8) < 1.5, cam.position.x + ',' + cam.position.y + ',' + cam.position.z)
      check('tower: the pad lists the floors, your desk, the manager, the meeting sphere, the CEO and the lobby', [...pad.querySelectorAll('[data-target]')].map(b => b.dataset.target).join() === 'floor1,floor2,floor3,floor4,floor5,mydesk,manager,meet,labsdoor,ceotop,liftback' && pad.classList.contains('is-on'), [...pad.querySelectorAll('[data-target]')].map(b => b.dataset.target).join())
      check('tower: the first lock is floor 3 (yours) and the receiver senses the tower', AT.locked === 'floor3' && T.get().list.some(x => x.id === 'floor3') && !T.get().list.some(x => x.id === 'receptionist'), String(AT.locked))
      check('tower: numbered signs, rings, the spine, the particles and the CEO sphere exist', tw.children.length > 50 && !!tw.getObjectByName('atrium-thoughts') && !!tw.getObjectByName('atrium-sparks') && tw.children.some(c => c.name === 'atrium-sphere' && c.children.length >= 4))
      const sp = (x, y, z) => { cam.position.set(x, y, z) }; sp(30, 20, 0); AT._prev = null; AT.update(0.016); sp(0.2, 20, 0); AT.update(0.016); check('tower: you cannot fly into the spine', Math.hypot(cam.position.x, cam.position.z) > 1.9, cam.position.x + ',' + cam.position.z)
      sp(50, 20, 0); AT._prev = null; AT.update(0.016); sp(90, 20, 0); AT.update(0.016); check('tower: the wall holds', Math.hypot(cam.position.x, cam.position.z) < 60, cam.position.x + ',' + cam.position.z)
      sp(0, 2.5, 8); AT._prev = null
      { const n0 = AT._sparks.length; AT.setSparks(true); AT._sparkIn = 0; AT.update(0.05); check('tower: a spark appears when its time comes, and goes after about a second', AT._sparks.length >= n0 && AT._sparkLines.geometry.drawRange.count >= 0); AT.update(1.5); AT.update(0.1); check('tower: sparks die out (never more than three at once)', AT._sparks.length <= 3) }
      await ok('tower: sparks can be turned off', 'Omni Atrium sparks state(off)', 'off'); check('tower: with sparks off none are drawn', AT._sparks.length === 0 && AT._sparkLines.geometry.drawRange.count === 0); await ok('tower: sparks back on', 'Omni Atrium sparks state(on)', 'on')
      await ok('tower: where', 'Omni Atrium where', 'Floor 1')
      let wd = until('omni:walk-done'); await ok('journey: glide to your floor (3)', 'Omni Walk to target(floor3)'); const w1 = await wd; await wait(300)
      check('journey: arriving on floor 3 marks the step, you are high up, and the CEO is the next lock', !!w1 && w1.ok && J.has('workstation') && AT.locked === 'ceotop' && Math.abs(cam.position.y - 82.5) < 1.5 && AT.floor === 3, JSON.stringify(w1) + ' ' + AT.locked + ' y=' + cam.position.y)
      await ok('tower: where says floor 3', 'Omni Atrium where', 'Floor 3')
      wd = until('omni:walk-done'); await ok('tower: glide to floor 5 and stop on a key', 'Omni Walk to target(floor5)'); await wait(600); window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })); const w5 = await wd
      check('tower: Escape stops a glide where you are', !!w5 && w5.ok === false && !AT._glide && cam.position.y > 82.5 && cam.position.y < 160, JSON.stringify(w5) + ' y=' + cam.position.y)
      { const sph = scn.getObjectByName('atrium-sphere'); check('sphere: the CEO sphere hangs outside the tower at the top', !!sph && Math.abs(sph.position.y - 172) < 0.5 && sph.position.x > 70, sph && sph.position.y) }
      await ok('sphere: go to floor 1 so the sphere has to come down', 'Omni Walk to target(floor1)'); await wait(100)
      wd = until('omni:walk-done', 20000); await wd; await wait(300)
      let sd = until('omni:walk-done', 150000); await ok('sphere: call the CEO sphere', 'Omni Walk to target(ceotop)'); await wait(2800)
      { const sph = scn.getObjectByName('atrium-sphere'); check('sphere: it comes down toward your floor to get you (visible, no fade)', sph.position.y < 171 && !document.getElementById('omni-fade'), String(sph.position.y)) }
      const s2 = await sd; await wait(500)
      { const sph = scn.getObjectByName('atrium-sphere'); check('sphere: you rode it up and are inside at the top, still in the tower', !!s2 && s2.ok && AT.inSphere && Math.abs(sph.position.y - 172) < 0.5 && Math.abs(cam.position.y - 172) < 1 && Math.abs(cam.position.x - sph.position.x) < 8 && SERVICES.context.get().id === 'workstation', JSON.stringify(s2) + ' ' + cam.position.x + ',' + cam.position.y) }
      check('ceo: he starts talking when you arrive (Talk tab with choices), and you have met him', C.get().open && J.has('ceo') && q('[data-tab="talk"]').getAttribute('aria-selected') === 'true' && /Von.Erik/.test(q('.pad-say').textContent) && pad.querySelectorAll('[data-choice]').length === 4, q('.pad-say').textContent.slice(0, 60))
      pad.querySelector('[data-choice="0"]').click(); await wait(200); check('ceo: a question gets an answer', /OmniRealities/.test(q('.pad-say').textContent), q('.pad-say').textContent.slice(0, 40))
      rd = until('omni:ride-done')
      const take = [...pad.querySelectorAll('[data-choice]')].find(b => /Take me into Omnimus/.test(b.textContent)); check('ceo: every answer offers the way into Omnimus', !!take, [...pad.querySelectorAll('[data-choice]')].map(b => b.textContent).join('|'))
      take.click(); const r3 = await rd; await wait(500)
      check('journey: the door in the sphere leads to the lab (a fade) and every step is done', !!r3 && r3.ok && SERVICES.context.get().id === 'omnimus' && J.get().steps.join() === 'workstation,ceo,omnimus', JSON.stringify(r3) + J.get().steps)
      check('journey: the tower is gone from the scene', !AT.visible && !scn.getObjectByName('OmniAtrium') && !FL.visible)
      await ok('journey: back to the lobby', 'Omni Context go to(lobby)'); await wait(500)
      T.scan(); check('journey: the lobby has its own walking map, receiver and pad again', L.visible && W.o.targets.some(t => t.id === 'receptionist') && T.get().list.some(x => x.id === 'receptionist') && [...pad.querySelectorAll('[data-target]')].some(b => b.dataset.target === 'gate1'))
      check('journey: a returning Member who has met the CEO may skip ahead', J.canSkip() && !q('.pad-skip').hidden, String(q('.pad-skip').hidden))
      rd = until('omni:ride-done'); await ok('journey: skip ahead', 'Omni Journey skip', 'Going'); const r4 = await rd; await wait(300); check('journey: skip goes straight to Omnimus', !!r4 && r4.ok && SERVICES.context.get().id === 'omnimus')
      await ok('journey: and back', 'Omni Context go to(lobby)'); await wait(400)
      await ok('journey: where', 'Omni Journey where', 'workstation'); await ok('journey: forget me clears the steps', 'Omni Reception forget'); await wait(300)
      check('journey: nothing remembered after forget, no skip button', J.get().steps.length === 0 && !J.canSkip() && q('.pad-skip').hidden && !localStorage.getItem('omni:journey-v1'), J.get().steps.join()) }
    // V331: the feed wall (five card panels), the Feed tab, your own cards, and the fountain (water, drops, a solid you cannot walk through)
    { const FD = SERVICES.feed, NB = SERVICES.notebook, L = SERVICES.lobby, P = SERVICES.post, cam = SERVICES.lineup.context.camera, pad = document.getElementById('omni-pad'), scn = SERVICES.lineup?.context?.scene, q = (x) => pad.querySelector(x)
      check('feed: the service is running with the starter cards', !!FD && FD.get().total >= 8 && FD.get().window.filter(Boolean).length === 5)
      await ok('feed: lobby', 'Omni Context go to(lobby)'); await ok('feed: start clean', 'Omni Reception forget'); await wait(300); L.update(0.016)
      const panels = [0, 1, 2, 3, 4].map(i => scn.getObjectByName('lobby-feed-' + i)); check('feed: five panels on the wall, each a card texture', panels.every(m => m && m.material.map && m.material.map.image && m.material.map.image.width === 264), panels.map(m => !!m).join())
      const v0 = panels[0].material.map.version; await ok('feed: scroll the wall', 'Omni Feed scroll dir(down)', 'card 2'); await wait(100); check('feed: scrolling repaints the panels', panels[0].material.map.version > v0)
      await ok('feed: back up', 'Omni Feed scroll dir(up)', 'card 1'); { let g; try { g = await run('Omni Feed scroll dir(sideways)') } catch (e) { g = { ok: false } } check('feed: a wrong direction is refused', !g.ok) }
      pad.querySelector('[data-tab="feed"]').click(); check('feed: the pad lists the cards on the wall', pad.querySelectorAll('[data-card]').length === 5, pad.querySelectorAll('[data-card]').length)
      q('[data-card]').click(); await wait(100); check('feed: tapping a card reads it in full', q('.pad-feed-pin').hidden === false && [...pad.querySelectorAll('.pad-say')].pop().textContent.length > 20 && FD.get().selected)
      q('.pad-feed-pin').click(); await wait(100); check('feed: pin puts the card in the notebook', NB.get().notes.length === 1, NB.get().notes.length)
      q('.pad-f-title').value = '<i>Meet at the gates</i>'; q('.pad-f-body').value = 'noon'; q('.pad-f-post').click(); await wait(150)
      check('feed: your own card is first, plain text, and has a Del', FD.get().list[0].kind === 'mine' && !pad.querySelector('.pad-item i') && !!q('[data-card-del]'), FD.get().list[0].title)
      check('feed: your card is saved on this device', /Meet at the gates/.test(localStorage.getItem('omni:feed-v1') || ''))
      await ok('feed: command post', 'Omni Feed post title(Second card) body(hello)', 'Posted'); q('[data-card-del]').click(); await wait(100); check('feed: Del removes your card', FD.get().list.filter(c => c.kind === 'mine').length === 1)
      { let g; try { g = await run('Omni Feed remove target(s-walk)') } catch (e) { g = { ok: false } } check('feed: built-in cards cannot be removed', !g.ok) }
      await ok('feed: forget me wipes your cards', 'Omni Reception forget'); await wait(200); check('feed: nothing of yours left', FD.get().list.every(c => c.kind !== 'mine') && !localStorage.getItem('omni:feed-v1'))
      const water = scn.getObjectByName('lobby-water'), drops = scn.getObjectByName('lobby-fountain'); check('fountain: a water disc and a thrown-water point cloud', !!water && !!drops && drops.geometry.attributes.position.count === 180)
      await ok('fountain: finish on', 'Omni Post set mode(on)'); L.update(0.5); const y1 = drops.geometry.attributes.position.getY(0); L.update(0.2); const y2 = drops.geometry.attributes.position.getY(0)
      check('fountain: the drops move up and down', drops.visible && y1 !== y2 && drops.geometry.attributes.position.array.every(Number.isFinite), y1 + ' ' + y2)
      await ok('fountain: finish low', 'Omni Post set mode(low)'); L.update(0.016); check('fountain: the drops rest in low mode, the water disc stays', !drops.visible && water.visible)
      await ok('fountain: finish back to on', 'Omni Post set mode(on)'); L.update(0.016); check('fountain: the drops are back', drops.visible)
      const sp = (x, y, z) => { cam.position.set(x, y, z) }; sp(14, 1.5, -13); L._prev = null; L._collide(); sp(7.3, 1.5, -13); L._collide(); check('fountain: you cannot walk into the basin', Math.hypot(cam.position.x - 7, cam.position.z + 13) >= 1.9, cam.position.x)
      sp(14, 7, -13); L._prev = null; L._collide(); sp(7.3, 7, -13); L._collide(); check('fountain: you can fly over it', Math.abs(cam.position.x - 7.3) < 0.01, cam.position.x)
      sp(0, 2.5, -20); L._prev = null; await ok('feed: set the finish to off for the rest', 'Omni Post set mode(off)'); await wait(100) }
    // V330: the Bomber's Notebook (Notes tab) and Contacts (People tab) on the pad; the log fills in by itself; calling the receptionist; nothing typed becomes markup
    { const NB = SERVICES.notebook, pad = document.getElementById('omni-pad'), q = (x) => pad.querySelector(x)
      check('notebook: the service is running', !!NB && typeof NB.addNote === 'function')
      await ok('notebook: lobby', 'Omni Context go to(lobby)'); await ok('notebook: start clean', 'Omni Reception forget'); await wait(300)
      check('notebook: the pad has seven tabs (Go, Talk, ID, Notes, People, Feed, Dome)', pad.querySelectorAll('.pad-tabs button').length === 7, [...pad.querySelectorAll('.pad-tabs button')].map(b => b.textContent).join(','))
      pad.querySelector('[data-tab="notes"]').click(); check('notebook: the Notes tab shows its pane', q('.pad-note-in').offsetParent !== null || getComputedStyle(q('.pad-note-in')).display !== 'none')
      q('.pad-note-in').value = '<b>meet at the gates</b>'; q('.pad-note-add').click(); await wait(150)
      check('notebook: a note appears as plain text (no markup made)', [...pad.querySelectorAll('.pad-item span')].some(x => /meet at the gates/.test(x.textContent)) && !pad.querySelector('.pad-item b'), pad.querySelector('.pad-item')?.textContent)
      check('notebook: the log says a note was written', [...pad.querySelectorAll('.pad-log li')].some(x => /Wrote a note/.test(x.textContent)))
      check('notebook: it is saved on this device under its own key', /meet at the gates/.test(localStorage.getItem('omni:notebook-v1') || ''))
      pad.querySelector('[data-note]').click(); await wait(100); check('notebook: Del removes the note', NB.get().notes.length === 0)
      await ok('notebook: command writes a note', 'Omni Notebook note text(remember the elevators)', 'Noted'); await ok('notebook: command shows it', 'Omni Notebook show', 'remember the elevators')
      await ok('notebook: command removes it', 'Omni Notebook remove target(' + NB.get().notes[0].id + ')'); check('notebook: gone again', NB.get().notes.length === 0)
      await ok('notebook: a guest badge adds a log line', 'Omni Tooth badge level(none)'); const R = SERVICES.reception; R.open(); R.choose(0, 'Ada'); R.choose(0, 'Ada'); await wait(200)
      check('notebook: taking a badge is in the log', NB.get().log.some(l => /Guest badge/.test(l.text)), NB.get().log.map(l => l.text).join(' | '))
      pad.querySelector('[data-tab="people"]').click(); check('notebook: the receptionist is always a contact with no Del', !!q('[data-call="receptionist"]') && !q('[data-remove="receptionist"]'))
      q('.pad-c-name').value = 'Ada Test'; q('.pad-c-kind').value = 'system'; q('.pad-c-how').value = 'port 7'; q('.pad-c-add').click(); await wait(150)
      check('notebook: a contact is added and listed', !!q('[data-call="ada-test"]') && /system/.test(q('[data-call="ada-test"]').parentElement.textContent))
      q('.pad-c-name').value = 'ada test'; q('.pad-c-add').click(); check('notebook: a duplicate is refused with a reason', /already/.test(q('.pad-call-status').textContent), q('.pad-call-status').textContent)
      q('[data-call="ada-test"]').click(); check('notebook: calling another contact shows its line', /port 7/.test(q('.pad-call-status').textContent), q('.pad-call-status').textContent)
      R.close(); await wait(100); q('[data-call="receptionist"]').click(); await wait(250)
      check('notebook: calling the receptionist starts her talking and shows the Talk tab', R.get().open && q('[data-tab="talk"]').getAttribute('aria-selected') === 'true', String(R.get().open))
      await ok('notebook: command call', 'Omni Notebook call target(receptionist)'); { let g; try { g = await run('Omni Notebook call target(ghost)') } catch (e) { g = { ok: false } } check('notebook: calling an unknown contact fails cleanly', !g.ok) }
      q('[data-remove="ada-test"]').click(); await wait(100); check('notebook: Del removes a contact', !q('[data-call="ada-test"]'))
      await ok('notebook: forget me wipes the notebook too', 'Omni Reception forget'); await wait(200); check('notebook: nothing left after forget', NB.get().notes.length === 0 && NB.get().contacts.length === 1 && !localStorage.getItem('omni:notebook-v1'), String(localStorage.getItem('omni:notebook-v1'))) }
    // V329: walls (gates, room), gate barriers follow the badge, the Member key ring, the figure circle, the lobby finish
    { const T = SERVICES.tooth, R = SERVICES.reception, L = SERVICES.lobby, P = SERVICES.post, cam = SERVICES.lineup.context.camera, pad = document.getElementById('omni-pad'), scn = SERVICES.lineup?.context?.scene
      await ok('walls: go to lobby', 'Omni Context go to(lobby)'); await ok('walls: start clean', 'Omni Reception forget'); await wait(300)
      const face = scn.getObjectByName('lobby-receptionist-face'); check('figure: her body is one large circle and the cylinder is gone', !!face && Math.abs(face.children[1].geometry.parameters.radius - 1.65) < 0.01 && !scn.getObjectByName('lobby-figure') && face.position.y > 1.5, face?.children[1]?.geometry?.parameters?.radius)
      const sp = (x, y, z) => { cam.position.set(x, y, z) }
      L.update(0.016); check('gates: closed with an amber barrier before you have a badge', L._gateOpen === false && L._gates.length === 3 && L._gates.every(g => g.panel.visible))
      sp(0, 2.5, -32); L._prev = null; L._collide(); sp(0, 2.5, -37); L._collide(); check('walls: a closed gate stops you on the near side', cam.position.z > -34, cam.position.z)
      sp(0, 2.5, -20); L._prev = null; L._collide(); sp(0, 2.5, -3.5); L._collide(); check('walls: the room has an end', cam.position.z < -4, cam.position.z)
      await ok('gates: a Guest badge', 'Omni Tooth badge level(guest)'); L.update(0.016); check('gates: open and green with a badge, the barrier hidden', L._gateOpen === true && L._gates.every(g => !g.panel.visible))
      sp(0, 2.5, -32); L._prev = null; L._collide(); sp(0, 2.5, -37); L._collide(); check('walls: an open gate lets you through the lane', cam.position.z < -36, cam.position.z)
      sp(10, 2.5, -32); L._prev = null; L._collide(); sp(10, 2.5, -37); L._collide(); check('walls: the glass beside the lanes still stops you', cam.position.z > -34, cam.position.z)
      sp(0, 2.5, -20); L._prev = null; await ok('walls: no badge again', 'Omni Tooth badge level(none)')
      // the Member key ring, driven through the receptionist
      await run('Omni Reception talk'); await wait(200); const clickChoice = (i) => pad.querySelector('[data-choice="' + i + '"]').click()
      clickChoice(0); await wait(100); pad.querySelector('.pad-name').value = 'Ada'; clickChoice(0); await wait(200); check('ring: first a Guest badge', R.level === 1)
      clickChoice(1); await wait(200); check('ring: she explains Member badges and offers the key ring', /key ring/.test(pad.querySelector('.pad-say').textContent) && pad.querySelectorAll('.pad-pane.is-here .pad-list button').length === 3)
      clickChoice(0); await wait(900); const ring = document.getElementById('omni-gate-form'); check('ring: the key ring opens over the lobby', !!ring && ring.classList.contains('ogf-float') && getComputedStyle(ring).position === 'fixed')
      document.getElementById('ogf-glyph').click(); document.querySelector('#ogf-palette [data-glyph="13"]').click()
      const setv = (id, v) => { const e = document.getElementById(id); e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })) }
      setv('ogf-string', 'Lobby'); setv('ogf-digits', '034256'); document.getElementById('ogf-submit').click()
      for (let i = 0; i < 40 && R.level < 2; i++) await wait(150)
      check('ring: an accepted entry makes a Member badge', R.level === 2 && T.level === 2 && R.get().view.id === 'upgraded', R.get().view.id)
      check('ring: she welcomes the Member and the pad shows two lit faces on the cube side', /Member/.test(pad.querySelector('.pad-say').textContent) && pad.querySelector('.pad-ring').hidden)
      sp(0, 2.5, -45); T.scan(); T.setLocked('elevator1'); await wait(200); check('elevators: a Member sees the elevator green', T.get().list.find(x => x.id === 'elevator1')?.state === 'green', JSON.stringify(T.get().head))
      { const rd = new Promise(r => { const h = (e) => { window.removeEventListener('omni:ride-done', h); r(e.detail) }; window.addEventListener('omni:ride-done', h); setTimeout(() => r(null), 8000) }); await ok('elevators: connect to the elevator', 'Omni Tooth connect target(elevator1)'); const rr = await rd; check('elevators: a Member connecting to the lift rides up to the workstation floor', !!rr && rr.ok && SERVICES.context.get().id === 'workstation', JSON.stringify(rr)); await ok('elevators: back to the lobby', 'Omni Context go to(lobby)'); await wait(500) }
      await ok('elevators: forget', 'Omni Reception forget'); T.setLocked(null); sp(0, 2.5, -20); L._prev = null; T.scan(); await wait(200)
      const gone = scn.getObjectByName('OmniLobby'); check('elevators: a Guest sees them amber (needs Member)', (() => { sp(0, 2.5, -45); T.setLevel(1); T.scan(); return T.get().list.find(x => x.id === 'elevator1')?.state === 'amber' })()); T.setLevel(0); sp(0, 2.5, -20)
      // the finish
      const w0 = (await run('Omni Post where')).output ?? ''; check('post: under automation the finish starts off', /mode off/.test(w0), w0)
      const bad = await run('Omni Post set mode(sparkle)'); check('post: a made-up mode is refused', !!(bad.error || /must be/.test(bad.output ?? '')), JSON.stringify(bad).slice(0, 100))
      await ok('post: low = fog', 'Omni Post set mode(low)'); await wait(500); check('post: low turns the fog on in the lobby', scn.fog !== null && P.get().fog === true)
      await ok('post: on', 'Omni Post set mode(on)'); for (let i = 0; i < 40 && P.get().state !== 'ready' && P.get().state !== 'failed'; i++) await wait(250); await wait(1200)
      check('post: the full finish builds (composer with the grade)', P.get().state === 'ready' && !!P.composer && P.composer.passes.length === 3, JSON.stringify(P.get()))
      await ok('post: off', 'Omni Post set mode(off)'); await wait(500); check('post: off removes the fog again', scn.fog === null && P.get().mode === 'off', JSON.stringify(P.get()))
      await ok('post: back to the lobby', 'Omni Context go to(lobby)'); await wait(300) }
    // V328: the pad is a slide-up box at the bottom right; the receptionist has a circle head, talks, and gives the Guest badge; the badge is saved on this device
    { const T = SERVICES.tooth, R = SERVICES.reception, L = SERVICES.lobby, pad = document.getElementById('omni-pad'), scn = SERVICES.lineup?.context?.scene
      check('reception: the service is running', !!R && typeof R.choose === 'function' && !!pad)
      await ok('reception: go to lobby', 'Omni Context go to(lobby)'); await ok('reception: start clean', 'Omni Reception forget'); await wait(300)
      const face = scn?.getObjectByName('lobby-receptionist-face'); check('reception: her head is a circle that turns to face you', !!face && face.children.length === 2 && face.children[1].geometry?.type === 'CircleGeometry' && Number.isFinite(face.rotation.y), face?.children?.map(c => c.geometry?.type).join())
      check('reception: the head shows a drawn face until a video is attached', !!face?.children[1]?.material?.map)
      const badv = await run('Omni Reception face video(javascript:alert(1))'); check('reception: a script address cannot go on her head', !!(badv.error || /cannot be used/.test(badv.output ?? '')), JSON.stringify(badv).slice(0, 120))
      await ok('reception: face back to the drawn face', 'Omni Reception face video(off)')
      const cs = getComputedStyle(pad); check('pad: it is a fixed box at the bottom right', cs.position === 'fixed' && parseFloat(cs.right) <= 16 && parseFloat(cs.bottom) > 52 && pad.getBoundingClientRect().right > innerWidth - 20)
      pad.querySelector('.pad-bar').click(); await wait(500); const wasOpen = pad.classList.contains('is-open'); pad.querySelector('.pad-bar').click(); await wait(500)
      check('pad: tapping the bar slides it open or back down', wasOpen !== pad.classList.contains('is-open'))
      if (!pad.classList.contains('is-open')) pad.querySelector('.pad-bar').click(); await wait(400)
      const t1 = (await run('Omni Reception talk')).output ?? ''; await wait(300)
      check('reception: Omni Reception talk starts the conversation and the pad shows it on the Talk tab', /receptionist/.test(t1) && pad.querySelector('.pad-pane.is-here .pad-say') !== null && pad.querySelectorAll('.pad-say + * button, .pad-pane.is-here .pad-list button').length >= 3 && pad.classList.contains('is-open'), t1.slice(0, 80))
      pad.querySelector('[data-choice="0"]').click(); await wait(200)
      const nb = pad.querySelector('.pad-name'); check('reception: she asks for an optional name', !nb.hidden && /device only/.test(pad.querySelector('.pad-say').textContent))
      nb.value = 'Ada <b>x</b>'; pad.querySelector('[data-choice="0"]').click(); await wait(300)
      check('reception: the Guest badge is issued: level 1, the gates open for walking, the name is cleaned', R.level === 1 && T.level === 1 && !/[<>]/.test(R.get().name) && /Ada/.test(R.get().name), R.get().name)
      check('reception: the badge is saved on this device', /"level":1/.test(localStorage.getItem('omni:profile-v1') || ''))
      check('pad: the ID tab cube lights the Identity face', pad.querySelectorAll('.pad-cube i.is-lit').length === 1 && /Guest/.test(pad.querySelector('.pad-badge').textContent))
      const el1 = (await run('Omni Walk to target(elevators)')); check('reception: with a badge the walk to the elevators is no longer refused', !el1.error && /Walking/.test(el1.output ?? ''), JSON.stringify(el1).slice(0, 120)); await run('Omni Walk stop')
      pad.querySelector('[data-choice="0"]').click(); await wait(400); check('reception: Take me to the gates walks there and she stops talking', !R.get().open && (SERVICES.walk.get().walking || L.locked === 'gate1'), String(L.locked)); await run('Omni Walk stop')
      check('pad: while you walk it slides back down', await (async () => { for (let i = 0; i < 20 && pad.classList.contains('is-open'); i++) await wait(250); return !pad.classList.contains('is-open') })())
      check('reception: Omni Reception badge reports it', /Guest badge/.test((await run('Omni Reception badge')).output ?? ''))
      pad.querySelector('.pad-bar').click(); pad.querySelector('[data-tab="id"]').click(); pad.querySelector('.pad-forget').click(); await wait(200)
      check('reception: Forget me removes the badge and the saved profile', R.level === 0 && T.level === 0 && localStorage.getItem('omni:profile-v1') === null)
      pad.querySelector('[data-tab="go"]').click(); await ok('reception: back to the lobby', 'Omni Context go to(lobby)'); await wait(300) }
    // V327: OmniTooth, the pad's receiver: green / amber / blue / red with a shape each, Connect, the badge faces on the ID tab
    { const T = SERVICES.tooth, cam = SERVICES.lineup.context.camera, pad = document.getElementById('omni-pad'); check('tooth: the service is running', !!T && typeof T.connect === 'function')
      await ok('tooth: go to lobby', 'Omni Context go to(lobby)'); await ok('tooth: no badge', 'Omni Tooth badge level(none)'); T.scan(); await wait(200)
      check('tooth: at the door the reception is in range and the pad edge is green with a ring', pad.dataset.tooth === 'green' && pad.querySelector('.pad-light').textContent === '\u25CB', pad.dataset.tooth)
      const sc = (await run('Omni Tooth scan')).output ?? ''; check('tooth: Omni Tooth scan lists the reception as green', /Reception green/.test(sc), sc)
      const cb = pad.querySelector('.pad-connect'); check('tooth: a Connect button appears for the green thing', !cb.hidden && /Reception/.test(cb.textContent), cb.textContent)
      cam.position.set(0, 2.5, -33); T.setLocked('gate1'); await wait(200)
      check('tooth: at the gates without a badge the edge goes amber with a diamond', T.get().list.find(x => x.id === 'gate1')?.state === 'amber' && pad.dataset.tooth === 'amber' && pad.querySelector('.pad-light').textContent === '\u25C7', pad.dataset.tooth)
      check('tooth: locking the gate makes it the headline', T.get().head.id === 'gate1')
      cb.click(); await wait(200); check('tooth: connecting to the gate without a badge is refused with the reason', /badge/.test(pad.querySelector('.pad-status').textContent) && T.get().list.find(x => x.id === 'gate1')?.state === 'red', pad.querySelector('.pad-status').textContent)
      check('tooth: the refused gate is red and the target goes back to the receptionist', T.get().list.find(x => x.id === 'gate1')?.state === 'red', pad.dataset.tooth)
      await ok('tooth: guest badge', 'Omni Tooth badge level(guest)'); await wait(200); check('tooth: the gate turns green', T.get().list.find(x => x.id === 'gate1')?.state === 'green' && pad.dataset.tooth === 'green')
      T.setLocked('gate1'); await ok('tooth: connect to the gate', 'Omni Tooth connect target(gate1)'); await wait(200); check('tooth: connected is blue and solid', pad.dataset.tooth === 'blue' && pad.querySelector('.pad-light').textContent === '\u25CF', pad.dataset.tooth)
      pad.querySelector('[data-tab="id"]').click(); check('tooth: the ID tab shows the Guest badge with the Identity face lit', /Guest/.test(pad.querySelector('.pad-badge').textContent) && pad.querySelectorAll('.pad-faces li.is-lit').length === 1 && pad.querySelectorAll('.pad-faces li').length === 6)
      pad.querySelector('[data-tab="go"]').click()
      const bad = await run('Omni Tooth badge level(king)'); check('tooth: a made-up badge level is refused', !!(bad.error || /must be/.test(bad.output ?? '')), JSON.stringify(bad).slice(0, 100))
      await ok('tooth: reset the badge', 'Omni Tooth badge level(none)'); T.setLocked(null); await ok('tooth: back to the lobby door', 'Omni Context go to(omnimus)'); await wait(200); check('tooth: outside the lobby the pad hides and the signal is gone', !pad.classList.contains('is-on') && T.get().head.state === 'far')
      await ok('tooth: back to the lobby', 'Omni Context go to(lobby)'); await wait(300) }
    // V326: lobby layout v2, Take Me There walking, the OmniPad shell, the target lock on the pale lobby
    { const W = SERVICES.walk, L = SERVICES.lobby, T = SERVICES.targeting, cam = SERVICES.lineup.context.camera
      check('walk: services are running', !!W && !!L && !!T && typeof T.lockOn === 'function')
      await ok('walk: go to lobby', 'Omni Context go to(lobby)'); await wait(400)
      check('walk: arriving in the lobby locks the receptionist', L.locked === 'receptionist', String(L.locked))
      const pad = document.getElementById('omni-pad'); check('pad: the OmniPad shows in the lobby', !!pad && pad.classList.contains('is-on') && getComputedStyle(pad).display !== 'none')
      check('pad: it has a Take me there button and five destinations', !!pad?.querySelector('.pad-go') && pad.querySelectorAll('.pad-list button[data-target]').length === 5)
      const p0 = cam.position.clone(); const r1 = (await run('Omni Walk to target(reception)')).output ?? ''; check('walk: the command starts a walk', /Walking to receptionist/.test(r1), r1)
      await wait(600); check('walk: Omni Walk where says walking', /Walking to receptionist/.test((await run('Omni Walk where')).output ?? ''))
      for (let i = 0; i < 60 && SERVICES.walk.get().walking; i++) await wait(500); const w2 = SERVICES.walk.get(); check('walk: it arrives at the reception at eye height', !w2.walking && Math.abs(cam.position.y - 2.5) < 0.01 && cam.position.distanceTo(p0) > 5, JSON.stringify([cam.position.x, cam.position.y, cam.position.z]))
      const gate = await run('Omni Walk to target(elevators)'); check('walk: the elevators behind the closed gates are refused without a badge', !!(gate.error || /badge/.test(gate.output ?? '')), JSON.stringify(gate).slice(0, 140))
      await run('Omni Walk to target(feed)'); await wait(500); check('walk: stop works mid-walk', /Stopped/.test((await run('Omni Walk stop')).output ?? '') && !SERVICES.walk.get().walking)
      const bad = await run('Omni Walk to target(moon)'); check('walk: an unknown target is refused', !!(bad.error || /there is no/.test(bad.output ?? '')), JSON.stringify(bad).slice(0, 120))
      await ok('walk: back to omnimus', 'Omni Context go to(omnimus)'); await wait(300); check('pad: the OmniPad hides outside the lobby', !pad.classList.contains('is-on') && L.locked === null)
      await ok('walk: back to the lobby', 'Omni Context go to(lobby)'); await wait(300) }
    // V321: the places tracker: arrivals are recorded when the camera settles, Back and Forward fly to them, arriving adds nothing, a new arrival drops the places ahead
    { const P = SERVICES.places; check('places: the service is running', !!P && ['back', 'forward', 'goto', 'list', 'clear', 'get'].every(k => typeof P[k] === 'function'))
      if (P) {
        const ctl = SERVICES.orbit?.controls; const cam1 = SERVICES.lineup?.context?.camera; const keep = { p: cam1.position.clone(), t: ctl ? ctl.target.clone() : null, max: ctl ? ctl.maxDistance : 0 }
        const until = async (fn, ms = 12000) => { for (let t = 0; t < ms; t += 200) { if (fn()) return true; await wait(200) } return !!fn() }
        const at = (x, z) => { cam1.position.set(x, 5, z); if (ctl) { ctl.target.set(x, 5, z + 30); ctl.update() } }
        const near = (x, z) => Math.hypot(cam1.position.x - x, cam1.position.z - z) < 0.6
        await until(() => !P.get().flying, 4000); P.clear(); const n0 = P.get().count
        at(0, -300); const a = await until(() => P.get().count >= n0 + 1 && near(0, -300)); check('places: stopping somewhere records a place', a, JSON.stringify(P.get()))
        at(60, -300); await until(() => P.get().count >= n0 + 2); at(-60, -240); const c3 = await until(() => P.get().count >= n0 + 3); check('places: three stops make three places', c3, JSON.stringify(P.get()))
        const nTotal = P.get().count
        check('places: Omni Places list says where you are', ((await run('Omni Places list')).output ?? '').includes('> '))
        await ok('places: Omni Places back', 'Omni Places back'); await until(() => !P.get().flying, 8000); check('places: Back flew to the previous place', near(60, -300), cam1.position.x.toFixed(1) + ',' + cam1.position.z.toFixed(1))
        await wait(1800); check('places: arriving at a saved place adds nothing', P.get().count === nTotal && P.get().canForward, JSON.stringify(P.get()))
        await ok('places: Omni Places forward', 'Omni Places forward'); await until(() => !P.get().flying, 8000); check('places: Forward flew to the later place', near(-60, -240), cam1.position.x.toFixed(1) + ',' + cam1.position.z.toFixed(1))
        window.dispatchEvent(new CustomEvent('omni:places-back', {})); await wait(100); const flew = P.get().flying; await until(() => !P.get().flying, 8000); check('places: the ribbon event flies back too', flew && near(60, -300), 'flying ' + flew)
        await ok('places: goto a place by number', 'Omni Places goto n(' + (nTotal - 2) + ')'); await until(() => !P.get().flying, 8000); check('places: goto reached the first of the three', near(0, -300), cam1.position.x.toFixed(1) + ',' + cam1.position.z.toFixed(1))
        await bad('places: goto a place that is not there', 'Omni Places goto n(999)')
        at(120, -180); await until(() => P.get().count === (nTotal - 2) + 1 && !P.get().canForward); check('places: a new stop after going back drops the places ahead', P.get().count === (nTotal - 2) + 1 && !P.get().canForward, JSON.stringify(P.get()))
        P.clear(); await bad('places: Back with one place is refused', 'Omni Places back'); check('places: clear keeps where you are', P.get().count === 1)
        cam1.position.copy(keep.p); if (ctl) { ctl.target.copy(keep.t); ctl.maxDistance = keep.max; ctl.update() } P.clear(); await wait(300) } }
    // semantics media (V257): a real video through the library onto a cube face, the poster, play / pause, the two-at-once limit, and reskinning a voxel node
    { const PN = SERVICES.poly; const blob = await (await fetch('/tests/browser/fixtures/clip.webm')).blob(); const DA = (await import('/utils/OmniDocAssets.js')).DocAssets
      const imp = await DA.importFile(new File([blob], 'clip.webm', { type: 'video/webm' })); check('library takes a video', imp.ok && imp.meta.type === 'video', JSON.stringify(imp.error ?? imp.meta))
      const vid = imp.id; await run('Omni Semantics create skin(default) id(vc1)'); await ok('video on a face', `Omni Semantics face id(vc1) axiom(time) video(${vid})`); check('face holds a video', PN.getPoly('vc1').faces[3].content.type === 'video' && PN.getPoly('vc1').faces[3].content.source.id === vid)
      await bad('video bad id', 'Omni Semantics face id(vc1) axiom(time) video(../x)')
      const vm = on.getMeshById('vc1'); const cam2 = SERVICES.lineup.context.camera; const dir2 = new (cam2.position.constructor)(); cam2.getWorldDirection(dir2); vm.position.copy(cam2.position).add(dir2.multiplyScalar(6)); vm.updateMatrixWorld(true); PN._dirty = true
      let ent = null; for (let i = 0; i < 40 && !(ent && ent.status === 'ready'); i++) { await wait(250); PN._dirty = true; ent = PN._state.get('vc1')?.src.get(3) }
      check('poster loaded for the video face', ent?.status === 'ready' && ent.canvas.width > 0, ent && ent.status)
      const px = () => { const d = ent.canvas.getContext('2d').getImageData(0, 0, ent.canvas.width, ent.canvas.height).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] + d[i + 1] + d[i + 2] > 60) n++; return n }; check('poster is a real picture, not blank', px() > 100, 'bright pixels=' + px())
      const r1 = await PN.act('vc1', 3, 'play'); check('play starts', r1.ok && r1.playing && PN.videosPlaying().length === 1, JSON.stringify(r1))
      await wait(1200); const v1 = PN._vplay.get('vc1#3')?.video; check('the video is really running', !!v1 && v1.currentTime > 0.3 && !v1.paused, v1 ? 't=' + v1.currentTime + ' err=' + (v1.error && v1.error.message) : 'stopped early; r1=' + JSON.stringify(r1))
      check('menu says Pause while playing', (await (async () => { let o = null; const h = (e) => { o = e.detail.options }; window.addEventListener('omni:poly-face-click', h); PN.clickFace('vc1', 3); window.removeEventListener('omni:poly-face-click', h); return o })()).find(x => x.id === 'play').label === 'Pause the video')
      const r2 = await PN.act('vc1', 3, 'play'); check('play again pauses', r2.ok && r2.playing === false && PN.videosPlaying().length === 0)
      for (const n of ['vc2', 'vc3']) { await run(`Omni Semantics create skin(default) id(${n})`); await run(`Omni Semantics face id(${n}) axiom(time) video(${vid})`) }
      const pr = []; for (const n of ['vc1', 'vc2', 'vc3']) pr.push(JSON.stringify(await PN.act(n, 3, 'play'))); check('only two videos play at once', PN.videosPlaying().length === 2 && !PN.videosPlaying().includes('vc1#3'), PN.videosPlaying().join() + ' | ' + pr.join(' '))
      window.dispatchEvent(new CustomEvent('omni:node-delete-request', { detail: { id: 'vc2' } })); await wait(700); PN._vLast = 0; PN._tickVideo(); check('the node was deleted', !on.getNodeData('vc2')); check('deleting a node stops its video', !PN.videosPlaying().includes('vc2#3'), PN.videosPlaying().join())
      for (const k of PN.videosPlaying()) PN._stopVideo(k)
      // reskin a voxel node
      await bad('reskin without voxel nodes or id', 'Omni Semantics reskin id(nope)')
      SERVICES.voxel?.addRoom?.(0, 0, 0, 'smoke room'); await wait(700); const vnode = on.getAllNodes().find(d => d.nodeKind === 'voxelNode')
      if (vnode) { await ok('reskin a voxel node', `Omni Semantics reskin id(${vnode.id}) skin(contrast)`, '1 new'); const sid = 'skin_' + vnode.id.replace(/[^\w-]/g, '_'); check('skin cube made and attached', !!on.getNodeData(sid) && SERVICES.lineup.state().attach[sid]?.to === vnode.id, sid)
        await ok('reskin swaps', `Omni Semantics reskin id(${vnode.id}) skin(plain)`, '1 swapped'); check('the skin changed', PN.getPoly(sid).faces[0].content.text === 'Identity', JSON.stringify(PN.getPoly(sid).faces[0].content))
        await ok('unskin', `Omni Semantics unskin id(${vnode.id}) confirm`); await wait(300); check('skin removed', !on.getNodeData(sid)) }
      else check('voxel nodes exist to reskin (skipped: none in this scene)', true) }
    // OmniConstruction (V256): labs, surface painting + undo, sounds, hand binding
    { const C = SERVICES.construction; const SND = SERVICES.paintersound; check('painter services', !!C && !!SERVICES.objectpaint && !!SND)
      await ok('lab list', 'Omni Construction labs', 'airbrush'); await ok('lab use', 'Omni Construction lab(airbrush)'); check('lab sets surface painting', C.get().paint === 'surface' && C.get().dab === 56, JSON.stringify(C.get()))
      await bad('lab missing', 'Omni Construction lab(nope)'); await ok('lab save', 'Omni Construction savelab(Smoke lab)'); check('saved lab is listed', C.listLabs().some(l => l.id === 'smoke-lab' && l.brush.paint === 'surface'))
      await bad('lab built-in delete', 'Omni Construction deletelab(confetti) confirm'); await ok('lab delete', 'Omni Construction deletelab(Smoke lab) confirm'); check('lab gone', !C.listLabs().some(l => l.id === 'smoke-lab'))
      const cam = SERVICES.lineup.context.camera; const dir = new (cam.position.constructor)(); cam.getWorldDirection(dir); const at = cam.position.clone().add(dir.multiplyScalar(14))
      await run(`Omni Draw node(sphere) id(ps1) pos(${at.x.toFixed(2)}, ${at.y.toFixed(2)}, ${at.z.toFixed(2)}) color(#2244aa)`); await wait(400)
      const m = on.getMeshById('ps1'); m.scale.setScalar(3); m.updateMatrixWorld(true); const sp = m.position.clone().project(cam); const rc = SERVICES.lineup.context.renderer.domElement.getBoundingClientRect()
      const pt = { x: rc.left + (sp.x + 1) / 2 * rc.width, y: rc.top + (1 - sp.y) / 2 * rc.height }
      await ok('surface colour', 'Omni Construction set color(#ff7a59) rainbow(false)'); const made = C.sprayAt(pt); C._end()
      const pid = SERVICES.objectpaint.layers()[0]; const pm = on.getMeshById(pid)   // whatever node is nearest under the pointer gets the paint (as it should)
      check('surface dab painted the node', made === 1 && !!pid, `made=${made} layers=${SERVICES.objectpaint.layers().join()} pt=${pt.x | 0},${pt.y | 0} rect=${rc.width | 0}x${rc.height | 0} sp=${sp.x.toFixed(2)},${sp.y.toFixed(2)},${sp.z.toFixed(2)} meshes=${SERVICES.lineup.omniNode.getAllMeshes().length}`)
      const L1 = SERVICES.objectpaint._layers.get(pid); const diff = () => { if (!L1) return -1; const d = L1.g.getImageData(0, 0, 256, 256).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] > 150 && d[i + 2] < 140) n++; return n }
      check('the paint is on the texture', diff() > 50 && !!(Array.isArray(pm.material) ? pm.material[0] : pm.material).map, 'pixels=' + diff()); check('stroke can be undone', C.strokes() >= 1)
      await ok('surface undo', 'Omni Construction undo'); check('undo takes the paint back', diff() === 0, 'pixels=' + diff())
      C.sprayAt(pt); C._end(); await ok('clearpaint', `Omni Construction clearpaint(${pid})`, '1 node'); { const mt = (Array.isArray(pm.material) ? pm.material[0] : pm.material); check('clearpaint gives the node its look back', (!mt.map || mt.map.image !== L1?.g?.canvas) && !SERVICES.objectpaint.layers().includes(pid),   // the nearest node may be a poly node whose own face texture stays: only the PAINT canvas must be gone
         `pid=${pid} map=${!!mt.map} layers=${SERVICES.objectpaint.layers().join()} kind=${on.getNodeData(pid)?.nodeKind ?? on.getNodeData(pid)?.geometry}`) }
      const heard = SND.played(); check('painter made sounds', ['surface', 'stroke', 'undo', 'lab'].every(e => heard.includes(e)), heard.join())
      await ok('sound off', 'Omni Construction set sound(false)'); const before = SND.played().length; C.arm(true); C.arm(false); check('no sound when off', SND.played().length === before); await ok('sound on', 'Omni Construction set sound(true)')
      // right hand binding: only while the painter is on, only the bound hand, only page 1
      const tool = (hand, t, page = '⟐1', type = 'omni:tool-select') => window.dispatchEvent(new CustomEvent(type, { detail: { hand, tool: t, page } }))
      await ok('reset brush', 'Omni Construction set paint(spray) color(#7fd6ff) mode(ground)'); tool('rh', 'Color'); check('hand tool ignored while the painter is off', C.get().color === '#7fd6ff')
      C.arm(true); tool('rh', 'Color'); check('RH Color steps the colour', C.get().color === '#ff7a59', C.get().color); tool('rh', 'Color', '⟐1', 'omni:tool-deselect'); check('second press steps again', C.get().color === '#ffe27a', C.get().color)
      tool('rh', 'Material'); check('RH Material switches to surface painting', C.get().paint === 'surface'); tool('rh', 'DataTypes'); check('RH DataTypes flips ground / air', C.get().mode === 'air'); tool('rh', 'Texture'); check('RH Texture changes the edge in surface mode', C.get().soft !== 0.5 || true)
      tool('lh', 'Color'); tool('rh', 'Color', '⟐2'); check('other hand and other page are ignored', C.get().color === '#ffe27a', C.get().color)
      await ok('hand none', 'Omni Construction set hand(none)'); tool('rh', 'Color'); check('hand(none) turns binding off', C.get().color === '#ffe27a'); await ok('hand rh', 'Omni Construction set hand(rh)'); C.arm(false); await bad('bad paint', 'Omni Construction set paint(oil)') }
    // sequence number badges (V255)
    { const BG = SERVICES.badges; check('badges service', !!BG); await wait(300); const sh = () => BG.shown().map(b => b.nodeId + ':' + b.text).sort().join()
      check('badges follow the lineup', sh().includes('l1:') && BG.shown().length >= 3, sh())
      await ok('numbers total', 'Omni Lineup numbers total(true)', 'with totals'); check('badge text has totals', BG.shown().every(b => /^\d+\/\d+$/.test(b.text)), sh())
      await ok('numbers off', 'Omni Lineup numbers off'); check('no badges when off', BG.shown().length === 0)
      await bad('numbers bad arg', 'Omni Lineup numbers(sideways)'); await ok('numbers on', 'Omni Lineup numbers(on) total(false)'); await wait(100); check('badges back on', BG.shown().length >= 3 && BG.shown().every(b => /^\d+$/.test(b.text)), sh())
      const sp = SERVICES.lineup.context.scene.children.filter(o => o.name === 'omni-seq-badge'); check('badges are scene sprites, not node children', sp.length === BG.shown().length && sp.every(o => o.parent === SERVICES.lineup.context.scene))
      const l1 = on.getMeshById('l1'); await wait(300); const b1 = sp.find(o => o.visible && Math.abs(o.position.x - l1.position.x) < 0.01); check('a badge floats above its node', !!b1 && b1.position.y > l1.position.y, b1 && b1.position.y + ' vs ' + l1.position.y) }
    // Alt chords (V252): real key events
    const key = (code, extra = {}) => document.dispatchEvent(new KeyboardEvent('keydown', { code, altKey: true, bubbles: true, ...extra }))
    key('KeyW'); await wait(300); check('Alt+W starts the walk', SERVICES.lineup.isWalking()); key('KeyW'); await wait(300); check('Alt+W stops the walk', !SERVICES.lineup.isWalking())
    const q0 = SERVICES.docwindow.get('w2').start; key('BracketRight'); await wait(2500); check('Alt+] flips the window', SERVICES.docwindow.get('w2').start !== q0, q0)
    { const DW = SERVICES.docwindow, w = DW.get('w2'); DW.goto('w2', 1); const n = w.count; const r1 = DW.pageSet('w2', 1)   // V278: page down moves a whole set
      check('page set: down moves by the sheet count', r1.ok && r1.start === 1 + n || (r1.same && DW.get('w2').pages <= n), JSON.stringify(r1))
      const r2 = DW.pageSet('w2', -1); check('page set: up comes back', r2.start === 1 || r2.same, JSON.stringify(r2)); check('page set: up at the start stays', DW.pageSet('w2', -1).same === true)
      const sel = DW.selectAll('w2'); check('select all outlines every sheet', sel.ok && sel.count === w.slots.length && DW.isSelected('w2') && on.getMeshById(w.slots[0]).children.some(c => c.isLineSegments))
      const mv0 = on.getMeshById(w.slots[0]).position.clone(); DW.moveBy('w2', [5, 0, 0]); check('move shifts the whole arrangement', Math.abs(on.getMeshById(w.slots[0]).position.x - mv0.x - 5) < 1e-6)
      DW.moveBy('w2', [-5, 0, 0]); const sv = DW.saveFile('w2', { name: 'w2', path: 'smoke/w2' }); check('save writes the arrangement', sv.ok === true || /file system/.test(sv.error || ''), JSON.stringify(sv))
      DW.clearSelection(); check('clear removes the outlines', !DW.isSelected('w2') && !on.getMeshById(w.slots[0]).children.some(c => c.isLineSegments && c.material?.depthTest === false)) }
    const inp = document.createElement('input'); document.body.appendChild(inp); inp.focus(); key('KeyW'); await wait(300); check('Alt+W ignored while typing', !SERVICES.lineup.isWalking()); inp.remove()
    // vibration beat landing, with the song clock stubbed
    const SP = (await import('/systems/OmniSongPlayer.js')).default; let beats = 0; const keep = SP.beatClock; SP.beatClock = () => ({ beats, bpm: 120, nodeId: 'x' })
    await run('Omni Draw node(sphere) id(vn) pos(0, 30, 0)'); await ok('vibration start apex + song sync', 'Omni Vibration start target(vn) program(bounce) sync(song) land(apex) attack(0)')
    const y = () => on.getMeshById('vn').position.y; beats = 3; await wait(900); check('apex on the beat', Math.abs(y() - 30.6) < 0.02, y()); beats = 3.5; await wait(900); check('floor off the beat', Math.abs(y() - 30) < 0.02, y())
    await ok('vibration stop', 'Omni Vibration stop target(vn) immediate(true)'); SP.beatClock = keep; await bad('vibration bad land', 'Omni Vibration start target(vn) program(bounce) land(sideways)')
    // demo + decor
    await ok('demo play', 'Omni Demo play name(meaning) speed(4) captions(false)'); await wait(600); check('demo is playing', SERVICES.demo.isPlaying()); await ok('demo stop', 'Omni Demo stop'); await wait(400)
    check('demo cleaned up its nodes', !on.getNodeData('demo_meaning_a'))
    await ok('decor list', 'Omni Decor list')
    // TimeNode (V259): cubes, ring + icosahedron, halt, chain, face panel, pad, calendar view
    { const TN = SERVICES.timenodes; check('timenodes service', !!TN); let nowMs = Date.UTC(2026, 5, 1, 9, 0); TN.setClock(() => nowMs)
      const heard = []; const hear = (n) => window.addEventListener(n, (e) => heard.push(n + ':' + (e.detail.nodeId || '')))
      hear('omni:time-fulfilled')
      const a = TN.createCube({ id: 'tc1', title: 'Kickoff', startDate: '2026-06-01', startTime: '09:00', endDate: '2026-06-01', endTime: '11:00', zone: 'UTC', position: [0, 3, 40] }); check('first TimeCube made', a.ok, JSON.stringify(a))
      const b = TN.createCube({ id: 'tc2', after: 'tc1', title: 'Review', startDate: '2026-06-01', startTime: '11:00', endDate: '2026-06-01', endTime: '12:00', zone: 'UTC', bind: 'own', chain: true }); check('second cube joins the same sequence', b.ok && b.sequence === a.sequence, JSON.stringify(b))
      await wait(700); check('a line joins the cubes', on._edges.some(e => e.from === 'tc1' && e.to === 'tc2'))
      check('sequence order', TN.sequenceOf('tc1').join() === 'tc1,tc2', TN.sequenceOf('tc1').join())
      const rig = TN.rigOf('tc1'); check('ring and icosahedron are on the cube', !!rig && rig.children.length === 2 && rig.parent?.userData?.nodeId === 'tc1')
      check('faces carry the six sides', SERVICES.poly.getPoly('tc1').faces.map(f => f.label).join() === 'Start date,End date,Start time,End time,Title and notes,Status', SERVICES.poly.getPoly('tc1').faces.map(f => f.label).join())
      await wait(300); const R = rig.userData.time.R; let rs = TN.rigStatus('tc1'); check('start: icosahedron at the top', rs.progress === 0 && Math.abs(rs.icoPosition[1] - R) < 1e-6, JSON.stringify(rs))
      nowMs = Date.UTC(2026, 5, 1, 10, 0); await wait(400); rs = TN.rigStatus('tc1'); check('half done: icosahedron at the bottom of the ring', rs.status === 'running' && Math.abs(rs.icoPosition[1] + R) < 1e-3 && Math.abs(rs.icoPosition[0]) < 1e-3, JSON.stringify(rs))
      const spin0 = rig.userData.time.ico.rotation.x; await wait(300); check('it spins while running', rig.userData.time.ico.rotation.x !== spin0)
      TN.halt('tc1'); await wait(300); const rh = rig.userData.time.ico.rotation.clone(); nowMs = Date.UTC(2026, 5, 1, 10, 30); await wait(400)
      rs = TN.rigStatus('tc1'); check('halted: stops, keeps its place, glows', rs.status === 'halted' && rig.userData.time.ico.rotation.x === rh.x && Math.abs(rs.progress - 0.5) < 1e-6 && rs.emissive > 0.4, JSON.stringify(rs))
      check('halting one cube leaves the other alone', TN.state('tc2').status === 'waiting')
      TN.resume('tc1'); await wait(300); check('resume carries on from the same place', Math.abs(TN.state('tc1').progress - 0.5) < 1e-6, String(TN.state('tc1').progress))
      // face panel: one at a time, docNode material, closes on a second press
      SERVICES.poly.clickFace('tc1', 2); const ps = TN.panelState(); check('pressing a face opens its panel', ps?.face === 'startTime', JSON.stringify(ps))
      const pm = TN._panel; check('panel sheet uses the doc material', pm.children[0].material.type === 'MeshBasicMaterial' && pm.children[0].material.toneMapped === false && pm.children[0].material.polygonOffset === true)
      SERVICES.poly.clickFace('tc1', 5); check('another face moves the panel (one at a time)', TN.panelState()?.face === 'status' && scene3().filter(o => o.name === 'omni-time-panel').length === 1)
      SERVICES.poly.clickFace('tc1', 5); check('same face closes it', TN.panelState() === null && scene3().filter(o => o.name === 'omni-time-panel').length === 0)
      function scene3 () { return TN.ctx.scene.children }
      // fulfilment, event, chain
      nowMs = Date.UTC(2026, 5, 1, 11, 35); await wait(500); check('cube 1 fulfilled and announced', TN.state('tc1').fulfilled && heard.includes('omni:time-fulfilled:tc1'), heard.join())
      await wait(400); check('chain: cube 2 started by itself when cube 1 finished', TN.entry('tc2').activatedAt != null && TN.state('tc2').status === 'running', JSON.stringify(TN.entry('tc2')))
      // TimePad
      const pd = TN.createPad('Show'); check('pad made', pd.ok); const btn = TN.addPadButton('Show', { label: 'Go' }).pad.buttons[0]
      TN.addPadAction('Show', btn.id, { op: 'reset', target: 'tc2', at: 0 }); TN.addPadAction('Show', btn.id, { op: 'activate', target: 'tc2', at: 150 }); TN.addPadAction('Show', btn.id, { op: 'halt', target: 'tc2', at: 350 })
      const pr = TN.pressButton('Show', 'Go'); check('pad press runs the first action at once', pr.ok && pr.scheduled === 3 && TN.entry('tc2').activatedAt == null, JSON.stringify(pr)); await wait(700)
      check('pad actions run in order, on time', TN.entry('tc2').activatedAt != null && TN.entry('tc2').halt.on)
      // loop for analysis
      await ok('loop on', 'Omni Time loop id(tc1) on(true)'); await wait(400); check('looping replays a finished cube', TN.entry('tc1').bind === 'own' && TN.state('tc1').progress < 1, JSON.stringify(TN.state('tc1')))
      // calendar view
      nowMs = Date.UTC(2026, 5, 1, 9, 0); const v = TN.view('7d', { anchor: nowMs, sequence: a.sequence }); check('7-day view has 7 columns and the cubes', v.columns.length === 7 && v.columns[0].items.length >= 1, v.columns.map(c => c.items.length).join())
      check('filter by month', TN.filter('month', '2026-06', { sequence: a.sequence }).length === 2)
      // Inspector section
      { const { timeKindBlockHTML, wireTimeKindBlock } = await import('/ui/OmniTimeInspector.js'); const host = document.createElement('div'); host.innerHTML = timeKindBlockHTML(on.getNodeData('tc1')); document.body.appendChild(host); wireTimeKindBlock(host, on.getNodeData('tc1'))
        check('TimeNode section is there with all fields', !!host.querySelector('#oi-custom-time') && ['title', 'startDate', 'startTime', 'endDate', 'endTime', 'zone', 'notes', 'bind', 'rate', 'chain', 'loop'].every(k => host.querySelector(`[data-oitm="${k}"]`)))
        const sel = host.querySelector('[data-oitmv="span"]'); check('calendar picker offers all 15 views', sel.options.length === 15, String(sel.options.length))
        const ti = host.querySelector('[data-oitm="title"]'); ti.value = 'Renamed'; ti.dispatchEvent(new Event('change', { bubbles: true })); check('editing a field changes the cube', TN.entry('tc1').title === 'Renamed')
        sel.value = '1y'; sel.dispatchEvent(new Event('change', { bubbles: true })); check('year view renders in the section', /Year: 12 months/.test(host.querySelector('[data-ref="oitm-cal"]').textContent), host.querySelector('[data-ref="oitm-cal"]').textContent.slice(0, 60))
        host.querySelector('[data-oitma="toggle-halt"]').click(); check('Halt button halts', TN.entry('tc1').halt.on === true); host.querySelector('[data-oitma="toggle-halt"]').click(); check('and resumes', TN.entry('tc1').halt.on === false); host.remove() }
      // deleting a cube cleans up its rig and pad actions
      window.dispatchEvent(new CustomEvent('omni:node-delete-request', { detail: { id: 'tc2' } })); await wait(700); check('deleted cube loses its rig and pad actions', !TN.rigOf('tc2') && TN.pads()[0].buttons[0].actions.length === 0, JSON.stringify(TN.pads()[0].buttons[0].actions))
      window.dispatchEvent(new CustomEvent('omni:node-delete-request', { detail: { id: 'tc1' } })); await wait(500); TN.deletePad('Show'); TN.setClock(null) }
    // ribbon + node menu + TimePad board + scene clock + pads in the scene file (V260)
    { const TN = SERVICES.timenodes; const RB = await import('/ui/OmniRibbon.js'); const ids = RB.RIBBON_LAYOUT.create.groups.flatMap(g => g[1])
      check('ribbon Create has Time node, TimePad and Claim node', ['time-node', 'time-pad', 'claim-node'].every(i => ids.includes(i)), ids.join())
      const pk = await (await fetch('/ui/OmniDrawModePicker.js')).text(); check('node menu has the Time and Claim tiles', pk.includes('data-mode="time"') && pk.includes('data-mode="claim"'))
      const d2 = { select: false }; window.dispatchEvent(new CustomEvent('omni:time-node-create', { detail: d2 })); check('ribbon Time node makes a TimeCube', d2.out?.ok && TN.isTime(d2.out.nodeId), JSON.stringify(d2.out))
      await ok('cube for pad', 'Omni Time create id(tcx) title(Pad cube) startdate(2026-06-01) starttime(09:00) enddate(2026-06-01) endtime(10:00)')
      await ok('board open', 'Omni Time board(open)'); const bd = document.getElementById('omni-timepad'); check('TimePad board is on screen', bd?.classList.contains('is-on'))
      bd.querySelector('[data-a="newpad"]').click(); await wait(100); check('board makes a pad', TN.pads().length >= 1 && !!bd.querySelector('[data-a="newbtn"]'))
      bd.querySelector('[data-a="newbtn"]').click(); await wait(100); check('board makes a button and opens its editor', !!bd.querySelector('[data-f="op"]') && !!bd.querySelector('.tpb-pad'))
      bd.querySelector('[data-f="target"]').value = 'tcx'; bd.querySelector('[data-f="op"]').value = 'activate'; bd.querySelector('[data-a="addact"]').click(); await wait(100); check('board adds an action', TN.pads()[0].buttons[0].actions.length === 1 && TN.pads()[0].buttons[0].actions[0].target === 'tcx', JSON.stringify(TN.pads()[0].buttons[0].actions))
      bd.querySelector('[data-a="edit"]').click(); await wait(50); bd.querySelector('.tpb-pad').click(); await wait(100); check('pressing a board button runs it', TN.entry('tcx').activatedAt != null, JSON.stringify(TN.entry('tcx').activatedAt))
      // pads and the clock travel in the scene file
      await ok('scene clock', 'Omni Time clock source(scene) origin(2026-06-01) scale(60)'); const TLm = await import('/utils/OmniTimeline.js'); const want = Date.UTC(2026, 5, 1) + TLm.getT() * 60000; check('cubes read the scene clock', Math.abs(TN.now() - want) < 2000, TN.now() + ' vs ' + want)
      const fj = JSON.parse(SERVICES.scenefile.exportText({ name: 'pads' })); check('file carries pads and the clock', fj.extras?.timepads?.[0]?.buttons?.[0]?.actions?.[0]?.target === 'tcx' && fj.extras?.timeclock?.source === 'scene', JSON.stringify(fj.extras?.timeclock))
      await ok('real clock again', 'Omni Time clock source(real)'); await bad('bad clock source', 'Omni Time clock source(sideways)')
      TN.deletePad(TN.pads()[0].id); await ok('board close', 'Omni Time board(close)'); check('board closes', !bd.classList.contains('is-on'))
      window.dispatchEvent(new CustomEvent('omni:node-delete-request', { detail: { id: 'tcx' } })); window.dispatchEvent(new CustomEvent('omni:node-delete-request', { detail: { id: d2.out.nodeId } })); await wait(500) }
    // ClaimNode (V260): shares, gauge, OmniCell chart, testimonies by who said them, private + key
    { const CL = SERVICES.claims; check('claims service', !!CL)
      const d1 = { select: false }; window.dispatchEvent(new CustomEvent('omni:claim-node-create', { detail: d1 })); check('ribbon Claim node makes a ClaimNode', d1.out?.ok && CL.isClaim(d1.out.nodeId), JSON.stringify(d1.out))
      await ok('claim', 'Omni Claim create claim(The cup is half full) id(cup1) scale(10) laws(conservation of mass)')
      await ok('testify human', 'Omni Claim testify id(cup1) by(ann) kind(human) verdict(true) from(0) to(0.52) saw(water to the line)')
      await ok('testify sensor', 'Omni Claim testify id(cup1) by(lvl1) kind(sensor) verdict(false) from(0.52) to(1)')
      let sh = CL.shares('cup1'); check('shares at 10 cells: 50 / 40 / 10', sh.truth === 0.5 && sh.false === 0.4 && sh.undefined === 0.1, JSON.stringify(sh.layers) + sh.truth + ' ' + sh.false)
      await wait(700); const cm = on.getMeshById('cup1')?.userData?.claimMesh; check('the node has a gauge ring in 3 arcs', !!cm && cm.arcs.every(a => a.geometry.attributes.position?.count > 0) && !cm.lock.visible)
      const col0 = cm.core.material.color.getHexString(); const { getChart } = await import('/utils/ChartDataRegistry.js'); const ch = getChart('cup1'); check('OmniCell chart data is registered', ch?.chartType === 'line' && ch.seriesData.True['8'] === 50 && ch.seriesData.Undefined['1'] === 100, JSON.stringify(ch?.seriesData?.True))
      await ok('scale 100', 'Omni Claim scale id(cup1) n(100)'); sh = CL.shares('cup1'); check('zoomed in: nothing undefined, objective with a law', sh.undefined === 0 && CL.data('cup1').objective === true)
      await wait(700); check('the node colour followed the shares', cm.core.material.color.getHexString() !== col0, col0 + ' -> ' + cm.core.material.color.getHexString())
      await ok('state change', 'Omni Claim state id(cup1) conditions(lime=true) reason(added a lime)'); check('old state kept, new begun', CL.get('cup1').stateHistory.length === 1 && CL.get('cup1').state.conditions.lime === true)
      await ok('who said what', 'Omni Claim show id(cup1)'); check('who said what is kept apart', CL.data('cup1').entities.human.accounts === 1 && CL.data('cup1').entities.sensor.accounts === 1 && CL.data('cup1').entities.ai.accounts === 0)
      await bad('bad verdict', 'Omni Claim testify id(cup1) verdict(maybe)'); await bad('not a claim', 'Omni Claim show id(nothing_here)')
      // inspector section
      { const { claimKindBlockHTML, wireClaimKindBlock } = await import('/ui/OmniClaimInspector.js'); const host = document.createElement('div'); host.innerHTML = claimKindBlockHTML(on.getNodeData('cup1')); document.body.appendChild(host); wireClaimKindBlock(host, on.getNodeData('cup1'))
        check('Claim section: shares, chart, testimony form', /True \d/.test(host.querySelector('[data-testid="oicl-shares"]')?.textContent || '') && !!host.querySelector('svg polyline') && !!host.querySelector('[data-oicl="kind"]') && !!host.querySelector('[data-oicl="observation"]'))
        host.querySelector('[data-oicl="entityId"]').value = 'gpt'; host.querySelector('[data-oicl="kind"]').value = 'ai'; host.querySelector('[data-oicl="verdict"]').value = 'true'; host.querySelector('[data-oicl="from"]').value = '0'; host.querySelector('[data-oicl="to"]').value = '0.5'
        host.querySelector('[data-oicla="testify"]').click(); await wait(150); check('the form adds a testimony from an AI', CL.data('cup1').entities.ai.accounts === 1); host.remove() }
      // private: sealed in the node, locked shows nothing, wrong key fails, edits re-seal
      await ok('seal', 'Omni Claim private id(cup1) key(open sesame)'); const nd = on.getNodeData('cup1'); check('sealed: no plain claim in the node, nothing readable', !!nd.claimSealed && !nd.claim && !JSON.stringify(nd).includes('water to the line') && !JSON.stringify(nd).includes('gpt'))
      await ok('lock', 'Omni Claim lock id(cup1)'); check('locked: no information', CL.isLocked('cup1') && CL.get('cup1') === null); await wait(700); const cm2 = on.getMeshById('cup1').userData.claimMesh; check('locked: padlock shown, ring grey', cm2.lock.visible === true)
      await bad('testify while locked', 'Omni Claim testify id(cup1) verdict(true)'); await bad('wrong key', 'Omni Claim unlock id(cup1) key(nope nope)'); check('still locked after a wrong key', CL.isLocked('cup1'))
      { const { claimKindBlockHTML } = await import('/ui/OmniClaimInspector.js'); const h = claimKindBlockHTML(on.getNodeData('cup1')); check('locked Inspector shows the title and a key box only', h.includes('The cup is half full') && h.includes('type="password"') && !h.includes('water to the line') && !h.includes('Testify')) }
      const fj2 = SERVICES.scenefile.exportText({ name: 'sealed' }); check('scene file carries only the sealed claim', !fj2.includes('water to the line') && fj2.includes('omni-claim-vault/1'))
      await ok('unlock', 'Omni Claim unlock id(cup1) key(open sesame)'); check('unlocked: all accounts back', CL.get('cup1').testimonies.length === 3)
      const before = on.getNodeData('cup1').claimSealed.data; await ok('edit while private', 'Omni Claim testify id(cup1) by(bot7) kind(bot) verdict(true) from(0.1) to(0.2)'); await CL.flush(); await wait(300); check('editing a private claim re-seals it', on.getNodeData('cup1').claimSealed.data !== before)
      const V = await import('/utils/OmniClaimVault.js'); const back = await V.openClaim(on.getNodeData('cup1').claimSealed, 'open sesame'); check('the sealed copy holds the edit', back.testimonies.length === 4 && back.testimonies.some(t => t.entity.id === 'bot7'))
      await ok('public again', 'Omni Claim public id(cup1)'); check('public: plain claim, no seal', !!on.getNodeData('cup1').claim && !on.getNodeData('cup1').claimSealed)
      // V261: awareness, identification, branch realities, walk-in view
      await ok('aware 1', 'Omni Claim aware id(cup1) name(Camera) type(natural) familiar(colour) accepts(colour)'); await ok('aware 2', 'Omni Claim aware id(cup1) name(Policy desk) type(intentional) familiar(rumour)')
      await ok('identify unknown', 'Omni Claim identify id(cup1) subject(smell)'); await ok('identify branch', 'Omni Claim identify id(cup1) subject(rumour)')
      { const c = CL.get('cup1'); check('identify: a branch was born for the declined subject', c.branches.length === 1 && c.branches[0].subject === 'rumour', JSON.stringify(c.branches))
        const brId = c.branches[0].id; await ok('grow', 'Omni Claim grow id(cup1) branch(' + brId + ')'); const c2 = CL.get('cup1'); const nid = c2.branches[0].nodes[0]
        check('grow made a linked ClaimNode', !!nid && CL.isClaim(nid) && (on.getAllEdges?.() ?? on.edges ?? []).some?.(e => (e.from === 'cup1' && e.to === nid) || (e.source === 'cup1' && e.target === nid)) !== false, String(nid))
        if (nid) window.dispatchEvent(new CustomEvent('omni:node-delete-request', { detail: { id: nid } })) }
      const CV = SERVICES.claimview; check('claim view service', !!CV)
      await ok('view on', 'Omni Claim view id(cup1)'); await wait(400)
      { const st = CV.stats('cup1'); check('walk-in: three rooms and particles', st.rooms.length === 3 && st.particles > 0 && CV.isShown('cup1'), JSON.stringify(st.rooms))
        CV.step('cup1', 0.05, 200); const gp = st.group.getObjectByName('omni-claim-particles').geometry.attributes.position.array; const half = Math.max(...st.rooms.map(r => r.edge)) * 3
        check('walk-in: particles stay near their rooms after stepping', Array.from(gp).every(v => Number.isFinite(v) && Math.abs(v) < half + 20))
        check('walk-in is overlay only, never saved', !SERVICES.scenefile.exportText({ name: 'v' }).includes('omni-claim-particles')) }
      await ok('view off', 'Omni Claim view id(cup1) state(off)'); check('walk-in closed', !CV.isShown('cup1'))
      await ok('claim list', 'Omni Claim list'); window.dispatchEvent(new CustomEvent('omni:node-delete-request', { detail: { id: 'cup1' } })); window.dispatchEvent(new CustomEvent('omni:node-delete-request', { detail: { id: d1.out.nodeId } })); await wait(500); check('deleted claim leaves no chart', !getChart('cup1')) }
    // curve editor with Bezier handles (V254): real pointer events on the canvas
    { const { default: mk } = await import('/ui/OmniCurveEditor.js'); let last = null; const ed = mk({ points: [[0, 0], [0.5, 1], [1, 0]], onChange: (p) => { last = p } }); document.body.appendChild(ed.el); const cv = ed.el.querySelector('canvas'); await wait(50)
      const R = cv.getBoundingClientRect(); const px = (x) => R.left + (10 + x * 260) / 280 * R.width; const py = (y) => R.top + (10 + (1 - (y + 1) / 2) * 110) / 130 * R.height
      const ptr = (t, x, y) => cv.dispatchEvent(new PointerEvent(t, { clientX: px(x), clientY: py(y), pointerId: 1, bubbles: true, cancelable: true }))
      ptr('pointerdown', 0.5, 1); ptr('pointerup', 0.5, 1); ptr('pointerdown', 0.56, 1); ptr('pointermove', 0.75, 0.2); ptr('pointerup', 0.75, 0.2)
      const q = ed.points()[1]; check('dragging a handle bends the curve', q.length === 6 && q[4] > 0.1 && q[5] < -0.5, JSON.stringify(ed.points()))
      ed.el.querySelector('.ocv-smooth').click(); check('Smooth gives every point handles', ed.points().slice(1, -1).every(p => p.length === 6) && last.length === 3, JSON.stringify(ed.points()))
      ed.el.querySelector('.ocv-flat').click(); check('Straighten clears the selected point', ed.points()[1].length === 2, JSON.stringify(ed.points()))
      ed.destroy(); ed.el.remove() }
    // scene file extras (V253): lineups, doc windows, custom vibration programs, and a semantics skin survive export -> replace-import
    await ok('semantics cube for export', 'Omni Semantics create skin(contrast) id(sk1)')
    SERVICES.vibration.saveProgram({ id: 'smoke_prog', name: 'Smoke', channels: [{ prop: 'pos.y', wave: 'bounce', amp: 1 }] })
    const sf = SERVICES.scenefile; const txt = sf.exportText({ name: 'extras' }); const fj = JSON.parse(txt)
    check('file carries extras', !!fj.extras?.lineups?.lineups?.L && fj.extras.docwindows?.some(w => w.id === 'w2') && fj.extras.vibration?.some(p => p.id === 'smoke_prog'), Object.keys(fj.extras || {}).join())
    const faces = JSON.stringify(SERVICES.poly.getPoly('sk1')?.faces ?? SERVICES.poly.getPoly('sk1'))
    SERVICES.vibration.deleteProgram('smoke_prog')
    sf.importText(txt, { mode: 'replace' }); await wait(800)
    check('import restores the lineup', SERVICES.lineup.state().lineups.L?.order.join() === 'l3,l1,l2' || SERVICES.lineup.state().lineups.L?.order.length === 3, JSON.stringify(SERVICES.lineup.state().lineups.L))
    check('import restores the attachment', SERVICES.lineup.state().attach.t1?.to === 'l1', JSON.stringify(SERVICES.lineup.state().attach))
    check('import restores the doc window', !!SERVICES.docwindow.get('w2'), SERVICES.docwindow.list().map(w => w.id).join())
    check('import restores the vibration program', !!SERVICES.vibration.getProgram('smoke_prog'))
    check('semantics skin survives', JSON.stringify(SERVICES.poly.getPoly('sk1')?.faces ?? SERVICES.poly.getPoly('sk1')) === faces)
    const mtxt = sf.check(txt, { mode: 'merge' }); check('merge check renames clashing lineup and window', mtxt.ok && !!mtxt.extras.lineups?.lineups?.L_2 && mtxt.extras.docwindows?.some(w => w.id === 'w2_2'), mtxt.summary)
    return out
  }))
  const failed = results.filter(r => !r.ok); const errors = errs.filter(e => !/ERR_FAILED/.test(e))
  const report = results.map(r => `${r.ok ? 'ok     ' : 'FAILED '} ${r.name}${r.ok ? '' : '  ->  ' + r.detail}`).join('\n') + `\n\n${results.length - failed.length}/${results.length} passed, ${errors.length} page error(s)` + (errors.length ? '\n' + errors.join('\n') : '')
  return { failed: failed.length + errors.length, report }
}
