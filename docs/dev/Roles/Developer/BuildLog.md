## 2026-11-09 — V284: Claude Check updated (V280-V283), version label
- ClaudeCheckAsk.json (version V284, new asks), TestingChecklist.json (categories V280 to V283), data/ClaudeCheckData.js regenerated. No app code changed besides the version label.
- Note: the log and checklist had no entries for V210-V279.

## 2026-11-09 — V283: OrbitTunnels, black reticle, travel delay, white orbs
- OrbitTunnels: `utils/OmniOrbitTunnelModel.js` (pure), `utils/OmniOrbitTunnelMesh.js`, `systems/OmniOrbitTunnels.js`, `ui/OmniOrbitTunnelPanel.js`; two default rings at radius 8440 (black wireframe), panel + ribbon button, orbitTraversal corkscrew ride, loops and hand-over, particles, image/video, commands `Omni OrbitTunnel ...`, prefs in 'omni:orbittunnels:v1'. Tests 41, smoke block.
- Reticle default black with white shadow (`shadowRgb`); Take Me There start delay (`CameraTravelSettings.delay`, test 42); hand orbs white by default, White/Black presets, dark ink on light panels, charge spin and energy motes (`utils/OmniOrbModel.js`, test 43).
- Camera fix: leaving a ride keeps the orbit target 4 units ahead (no jump).

## 2026-11-07 — V282: LH and RH tunnel buttons
- TUNL satellite on the LH/RH pads, ribbon Λ / Ψ, `Omni Tunnel toggle`; test 40.

## 2026-11-06 — V281: SourceNode
- `utils/OmniSourceModel.js`, `systems/OmniSources.js`, source nodes with Cites lines; 21 shared MBTA sources; test 39.

## 2026-11-05 — V280: MBTA course in a StoredRealityNode
- `data/OmniMbtaCourse.js`, `OmniStoredReality.buildExample`; test 38.

## 2026-10-26 — V209: hand speed 0.01x to 50x
- Range was 1..25 (V166). Now 0.01..50: `OmniHandsSettings.LIMITS.speed`, `OmniHandSpeed` (MIN/MAX, log slider mapping, relative snap, repeat ceiling 5 s), `HandSpeedPanel` (log slider, exact number box, presets 0.05/0.25/1/5/50), `OmniHandsPanel` (same mapping), Axinator step ceiling 10 s.
- Walking, altitude, ascend/descend and all orbit (yaw/pitch) already multiply by the eased hand speed, so they all get the range.
- Test v209_hand_speed (31). The old v165/v166 hand tests expect 1..10 / 1..25 and are stale.

## 2026-10-25 — V208: world currencies in the store
- `utils/OmniCurrencies.js`: 36 world + 3 simulated digital currencies as value types joined to USD (sim) by exact-inverse edge pairs (a hub: no gaining loops); enable/disable (off while held), setRate, format. Rates are starter values, not live.
- `ui/OmniStoreMoneyUI.js`: a Money tab in OmniStoreSettings (search, main 10, all off, per-row switch and rate box).
- Tests v208_currencies (32), v208_money_ui (17). Guide page 08 section.

## 2026-10-15 — V207: Z / L / R Targeting
- New `utils/OmniSideTargeting.js` + `systems/OmniSideTargeting.js`: while a target is held, `camera.setViewOffset` slides the view so the target sits left (L, 9 o'clock) or right (R, 3 o'clock); Z = centre. One mode at a time; saved. Release = existing OmniOrbitRelease (empty-space click / Escape); panel clicks do not release.
- Targeting settings panel: new 'Targeting mode' group (Mode, Side distance). Event `omni:targeting-mode-set`, out `omni:targeting-mode-changed`.
- Test v207_side_targeting (27). Guide page 22.

## 2026-10-15 — V206: DocNode page up/down, two-page spread, zoom %; direct node grab turned off
- DocNode: Page up/down buttons + keys, One/Two pages, Zoom 100–400 with pan; Inspector too. Model/mesh/runtime spread-aware.
- OmniGrab: pressing a node no longer grabs it (so targets on a node can be clicked); menu Grab/Send to hand unchanged; event `omni:grab-drag-set {enabled}` re-enables.
- Test v206_spread (51). Sweep same as V205 (v195d 'note editor: delete' is an existing flaky test).

# Build Log

## 2026-10-15 — V205: Theme presets in Admin settings (a wallpaper + rgba panel colours in one click)

Requested: a new section in the Admin settings called theme, under the border / panel / text section: "just a wallpaper + rgba() combo so we dont have to go into the settings for wallpaper then manually changing the panel colors."
- **Where:** a new group **Theme presets** directly under the existing **Theme** group (that group already has the panel theme list and the Background / Border / Accent boxes, so the new one has a different name instead of two groups both called Theme).
- **`utils/OmniThemePresets.js` (new, pure):** a preset = wallpaper (`image` = default picture, `slot` = one of the 20 saved wallpaper slots, `color` = plain colour, plus alpha) + nine panel colours (bg, border, headerBg, text, textDim, textMuted, accent, inputBg, inputBorder). Seven shipped (Midnight, Daylight, Ember, Ocean, Forest, Violet, High contrast). Every colour is validated (rgb, rgba, #hex only, so a hostile string never reaches a CSS variable); sanitize is idempotent and `__proto__` safe; your own themes in `omni:admin:themePresets` (max 24, add / rename / replace / delete, corrupt storage = empty); `captureCurrent` builds a preset from the wallpaper settings and the colours now in use (a video wallpaper or a blob picture is not captured, a colour is used instead).
- **`ui/AdminPanel.js`:** the list with swatches, click to apply (panel colours through `ThemeManager.setCustomTheme`, so they persist and the Theme group above shows them; wallpaper through the event below), **Save current as theme** with a name, and Rename / Replace / Delete on your own. `ui/ThemeManager.js` `getAppliedTokens()`.
- **`ui/WallpaperSettingsPanel.js`:** listens for `omni:wallpaper-preset-apply { patch }` and commits it like any change of its own (saved state, the sphere, the slot highlight, colour and alpha boxes, video off), so the panel and the wallpaper never disagree.
- **Also:** StarLight site `themepresets`, guide page 09 row, checklist V205 (7 checks), 2 questions.
- **Real Chromium:** the section sits under Theme, seven cards with swatches, clicking Ember re-coloured the whole interface and the wallpaper and saved both (checked in localStorage).
- **Tests:** v205_theme_presets 77 (validation, hostile input, presets, capture, storage, cap, the Admin group, apply, save, replace, delete, the wallpaper panel). Earlier suites compared against V204.
- **Not verified:** a phone; panels built with fixed colours do not follow a theme (they were never wired to the theme variables).

## 2026-10-15 — V204: PolyNode, solids / planes / strips / rings whose every face holds its own colour, picture, text, document or sound

Requested (from a Copilot packet, then answered): name **OmniPolyNode**; a face must be able to hold **an image, a texture, a document, a sound**; faces **double sided**; a **tooltip** on a face click to choose what to do; **same-shape solids first**; ignore OmniDynamixMechanix. Design: `docs/architecture/OMNIPOLYNODE_DESIGN.md` (also in the Project as `claude/OMNIPOLYNODE_DESIGN.md`).
- **`utils/OmniPolyGeom.js` (new, pure):** cube, tetra, octa, dodeca, icosa (from vertices + face normals, edges exact), plane, strip (regular polygons of 3 to 12 sides hinged edge to edge, folded by an angle), ring (squares folded to close); outward normals, Euler V-E+F=2, per-face texture frame whose up follows the world up (a top face uses -z).
- **`utils/OmniPolyModel.js` (new, pure):** `data.poly` (shape params + one face entry per shape face: colour, label, tags, hole, event, content none / pattern / text / image / doc / sound), sanitize (idempotent, hostile and `__proto__` safe, caps), immutable ops (setShape keeps face data by position, setFace, setContent, setTags, turnFace, removeFace, addFace, applyToTag, applyAll), `facesByTag`, `allTags`, `menuOptions` (the tooltip: only options that fit what the face holds), `contentKey`, `hasContent`.
- **`utils/OmniPolyNodeMesh.js` (new):** ONE merged non-indexed mesh, ONE `MeshStandardMaterial` (selection and colour work as for any node), vertex colours per face, **front fan + reversed back fan with mirrored u** (double sided, no z-fight, text reads from behind), triangle -> face map, ONE atlas canvas / texture for all faces (a texture is re-created only when its size changes, dropped and the canvas shrunk to 1x1 when not drawn).
- **`utils/OmniPolyFaceDraw.js` (new):** a face cell: pattern (checker, stripes, dots, grid, gradient), wrapped text, fitted image / page, speaker glyph, label, loading / error messages; clipped to its cell.
- **`systems/OmniPolyNodes.js` (new):** `omni:poly-node-create` (starter cube with drawn faces), level of detail every 0.25 s (near + in view + visible + budget -> atlas cell 64 .. 1024 sized to the face on screen, capped to the max texture; `planAtlasBudget` 24 M pixels / 8 M on phones, nearest first; nothing drawn when no face has content), image / document faces through `OmniDocRaster` and `OmniDocAssets` (failed source retried after 10 s), tap picking (<= 6 px, <= 500 ms) -> `omni:poly-face-click` with options, `act()` for select / settings / play / prev / next / fire / tag / hide, sound faces (`omni:sound-play-request` for a sound node, `AudioAssets.playClip` for a library clip), `omni:poly-face-set`, `omni:poly-face-action`, the store (undo / redo / strokes / persistence like the doc).
- **UI:** `ui/OmniPolyTooltip.js` (the menu at the tap point; Escape, tap elsewhere, arrows, Enter), `OmniPolyView.js` + `OmniPolyPanel.js` (⟐OmniPoly, quadrant content `poly`: shape, edge, sides / faces / fold, face buttons, label, colour, tags, event, hole, content with pickers and import), `OmniPolyInspector.js`, `OmniPolyModules.js`; ribbon **Create > Poly node** and **Poly faces**, OmniDraw tile **Poly**, StarLight sites `polynode` and `omnipoly`, `main.js`; kind plumbing in `utils/OmniExtraKinds.js` (`KIND_POLY`, `GEO_POLY`, `SERVICES.poly`, spec + mesh + release branches) and `ui/OmniExtraKindInspector.js`.
- **Found while building:** choosing *image / document / sound* before choosing a file snapped the type back to *nothing* (sanitize dropped it), so the picker disappeared: the type is now kept and `hasContent` says whether anything is drawn. Face pictures were rotated at random (the frame pointed at vertex 0): now upright. The first Chromium screenshot was taken before the redraw after a source loaded (test timing, not a bug).
- **Real Chromium (headless, software GL):** a starter cube with an imported PNG on one face, a guide page on another, text, a sound glyph and patterns: the atlas was drawn at 512 px cells (1536 x 1024 texture), the guide index page and the speaker glyph are readable on the faces, a pointer tap on the node opened the menu with Select / Open face settings / Next page / Remove. The poly code created no WebGL context (the +2 contexts come from the older Inspector 3D preview, known issue).
- **Tests:** v204_poly_geom 65, v204_poly_model 54, v204_polynode 96 (mesh, face drawing, runtime, level of detail, sources, picking, tooltip, every option, store, view, Inspector, import, delete), v204_check_ui, v204_guide. All v194-v203 suites compared against V203: identical result sets.
- **Not verified:** a real phone GPU (the 1024 cap and 8 M budget are estimates), any sound (none heard), the menu on a real finger, many poly nodes at once on a device.
- **Not built (still open):** solids mixing shapes, prisms / pyramids, fold animation, gestures other than the tap, faces as child nodes; from before: page turning inside the space for doc nodes, export the mix as audio, pattern strips, an automation lane editor, jog wheels, the V199 orbit / tunnel / skybox nodes.

## 2026-10-15 — V203: DocNode, documents (PDF, markdown, text, image, guide pages) on a sheet inside the space

Requested: "a docNode ... specifically for displaying documents. This includes pdfs ... please do not use css3D unless we must. And even then ... make it so that it doesnt EAT GPU ... let me know whats the best approach." Design and the reasoning: `docs/architecture/OMNIDOCNODE_DESIGN.md` (also in the Project as `claude/OMNIDOCNODE_DESIGN.md`).
- **Approach:** a 2D canvas drawn once and uploaded as a `CanvasTexture` on a thin sheet. No CSS3D, no iframe, no new WebGL context. PDFs via pdf.js (`pdfjs-dist@4.10.38`, loaded on first use from jsdelivr as an ES module; the worker starts from a Blob URL); text documents via our own layout engine.
- **`utils/OmniDocModel.js` (new, pure):** `data.doc`, immutable ops (setSource, setPage, turn, setPages, setWidth, setSides, setQuality, setPaper, setFrame), `rasterWidthFor` (texture width from distance / size / fov / viewport / dpr / quality / max texture, power-of-two steps, hysteresis) and `planBudget` (global pixel budget, farthest sheets shrink first). Hostile-input safe, idempotent, `__proto__` safe.
- **`utils/OmniDocLayout.js` (new, pure):** markdown blocks and plain text to pages of draw ops at a fixed logical size; `measure` injected; word wrap, split of over-long words, headings, lists, tables, quotes, code, rules, link colour; caps (400 pages, 400k characters); `drawOps` paints a page at any width.
- **`utils/OmniDocAssets.js` (new):** the document library in IndexedDB `omni-doc-assets-v1` (memory fallback), 50 MB per file, 250 MB, 60 documents; the bytes decide the type; event `omni:doc-assets-changed`.
- **`systems/OmniDocRaster.js` (new):** open / render / text for guide, markdown, text, image and pdf; one render queue; stale jobs skipped or cancelled; 12 open documents (LRU).
- **`utils/OmniDocNodeMesh.js` (new):** a thin root box (so selection, colour, move and StrictAlign work as for any node) with two raycast-off planes for the page on unlit materials. A texture is re-created only when its size changes and dropped (canvas shrunk to 1x1) when the sheet is not drawn.
- **`systems/OmniDocNodes.js` (new):** `omni:doc-node-create` (a new sheet faces the camera with its top edge up, also when looking straight down; starts on the Guide index), the store (undo / redo / strokes / persistence like the mix), `turn` / `goto` / `omni:doc-turn`, `attachFile`, `renderPreview`, `getPageText`, and the level-of-detail pass every 0.25 s: hidden / off screen / beyond 300 units / no document = nothing drawn; otherwise `rasterWidthFor` capped at 2048 (1024 on phones), `planBudget` 24 M pixels (8 M on phones); a page is redrawn only when (document, page, size step) changes; a failed source or page is retried only after 10 s.
- **UI:** `ui/OmniDocView.js` + `OmniDocPanel.js` (⟐OmniDoc, quadrant content `doc`): node list, document list (guide pages + your documents), import (button or drop), library Rename / Remove, page box, preview, selectable text + Copy text, width, sides, quality, paper, frame, title. Inspector block `ui/OmniDocInspector.js`. Ribbon **Create > Doc node** and **Documents**, OmniDraw tile **Doc**, StarLight sites `docnode` and `omnidoc`, `ui/OmniDocModules.js` + `main.js`.
- **Kind plumbing:** `utils/OmniExtraKinds.js` (`KIND_DOC`, `GEO_DOC`, `SERVICES.doc`, spec + mesh + release branches); `ui/OmniExtraKindInspector.js`.
- **Bugs found by the tests while building:** a node's spawn animation scales it up from 0, and a zero-scale sheet correctly asks for 0 pixels (the tests finish the animation first); a render cancelled because the sheet went far left `pending` set so the sheet was never drawn again (fixed with a render token); a source that failed to open was retried every pass (now 10 s back-off); the first hysteresis rule could never trigger because power-of-two steps are at most half the previous one (now keeps the bigger texture until the need is under 35 % of it).
- **Real Chromium (headless, generated 3-page PDF imported into the library):** pdf.js loaded and opened it (3 pages), the page text extracted, the page was drawn in the 3D scene with crisp text and shapes at 2048 px, the texture was dropped when the sheet left the view, markdown and guide-page sheets drew too (1024 px), the ⟐OmniDoc window listed 23 documents and showed the text. The doc code created no WebGL context (the count went up by 2 because selecting a node makes the older Inspector 3D preview open some; recorded as a known issue).
- **Tests:** v203_doc_model 47 (model, GPU maths, layout), v203_doc_assets 43 (library with a fake IndexedDB and the memory fallback), v203_docnode 58 (node, store, level of detail, budget, stale render, failures, Inspector, panel view), v203_check_ui, v203_guide. Older suites (all of v194-v202) compared against V202: identical failure sets; the V202 check-UI and guide suites moved aside because their expectations are V202 data (their V203 versions pass).
- **Not verified:** a real phone GPU (the 1024 cap and the 8 M budget are estimates), large or scanned PDFs, PDFs with unusual fonts, many sheets at once on a device, the panel on a phone.
- **Not built (still open):** page turning / scrolling / link clicking inside the space, a continuous scroll mode, .docx / .pptx, cached page bitmaps; and from before: export the mix as audio, pattern strips, an automation lane editor, jog wheels, the V199 orbit / tunnel / skybox nodes.

## 2026-10-15 — V202: DJ decks in the mix node (cue, hot cues, loops, beat grid, tap tempo, pitch, key lock), Command button in the Kryptx keyboard

Requested: the Command TAB inside OmniKeys (V201 had put the palette there, but the default Kryptx view has no tab row, so it was two clicks away) and "the DJ direction next". Design: `docs/architecture/OMNIMUSICMIX_DESIGN.md` section 7.
- **OmniKeys:** the Kryptx header has a **Command** button: it switches to the QWERTY view with the Command tab active and the shortcut palette showing.
- **Audio strips are decks.** One native looping `AudioBufferSourceNode` per strip (was: copies scheduled 0.6 s ahead). Loop points, the pitch fader and the tempo sync change LIVE on that source, with no gap and no restart. The playhead is tracked on the audio clock (`track = { p, t, rate, region }`).
- **New strip fields (clip seconds):** `cue`, `hot[4]`, `loopIn / loopOut / loopOn`, `beat1` (first beat), `pitch` (-1..1 = -8..+8 %), `keyLock`. A V201 mix loads with defaults.
- **`utils/OmniDeckMath.js` (new, pure):** beat length, snap to beat / division, loop from beats, halve / double / shift a loop, `loopRegion`, tap tempo (median of intervals, a 2 s pause starts over, folds into 40..240), `deckRate` (sync x pitch), `advance` (playhead with loop wrap), `peaksOf`.
- **`utils/OmniTimeStretch.js` (new, pure):** WSOLA time stretch (75 % overlap, similarity search on a down-sampled mono mix, one frame position for all channels). Tempo changes, pitch stays: a 220 / 440 / 1000 Hz sine at 0.75..1.5 keeps its pitch within 1 %, the length is exact, drum hits are never dropped (but soften up to about 6 dB above rate 1.1: known). Runs in slices (`stretchAsync`) so the page stays responsive.
- **Key lock in the engine:** the strip starts at once at the right tempo (pitch-shifted); after the pitch fader has held still 0.35 s a stretched copy is made in the background and swapped in at the same clip position. A clip over 10 minutes is not stretched (warning). The stretched copy is kept only while key lock needs it.
- **Engine API:** `getDeck(stripId)`, `jump`, `pauseDeck`, `resumeDeck`. Service (`SERVICES.mix`): `deck(nodeId, stripId, action, arg)` with cue, setcue, hot, hotclear, loop, looptoggle, half, double, back, fwd, play, pause, grid, tap, mastertempo, pitch, pitchreset, keylock; `getDeck`, `jumpDeck`, `getDeckPeaks`.
- **UI (⟐OmniMix):** each audio strip gets a deck block: waveform (library peaks) with playhead, loop region, cue and hot cue marks (click = jump); CUE / set / pause / play / tap / grid; 4 hot cues (shift-click clears); loop 1/2, 1, 2, 4, 8 beats, on / off, half, double, move; pitch slider; key lock, pitch 0, "-> mix" (the mix tempo becomes this strip's heard tempo); tempo readout.
- **Fixed (a V201 bug found in real Chromium):** the audio clip picker of a mix strip was always empty. `AudioAssets.list()` is async (IndexedDB) and V201 read it as if it returned an array. The service now keeps a copy (`_refreshAudio`, refreshed on `omni:audio-assets-changed`) and views re-render on `omni:mix-sources-changed`.
- **Real Chromium (headless, real AudioContext, generated 6 s click-track WAV imported into the library):** deck block rendered (24 buttons, waveform drawn), play, playhead, loop 4 beats (playhead wrapped inside 1-3 s), key lock reached 'on' at rate 1.08, jump, no console errors apart from the Howler CDN script that the local harness does not serve. Nothing was heard.
- **Tests:** v202_mixengine 69 (replaces v201_mixengine: the audio source model changed), v202_deck 79, v202_decknode 50, v202_check_ui 27. Older suites compared against V201: identical failure sets (the v200 check-UI suite fails differently only because its expectations are V200 data).
- **Not verified:** nothing heard. Key lock quality (drums, bass, long clips), the deck block on a phone, the real waveform drawing, the loop click at the loop point, and the stretch time of a 3-minute clip on a phone are all untested on real devices.
- **Guide in the app:** the Keyboard and Touch page was already one of the in-app Docs pages, but the bundle `data/OmniDocsData.js` was stale (it lacked page 19 Mix nodes and the V201 / V202 cheatsheet text; regenerated with `node tools/build-docs-data.mjs`, now 20 pages). New **Guide** buttons open that page directly (`omni:docs-open { page: '10-keyboard-and-touch-cheatsheet' }`): in the Keyboard Shortcuts panel and as a **?** in both OmniKeys views. Test: `v202_guide_test.mjs` (12).
- **Not built (still open):** export the mix as audio, pattern strips, an automation lane editor, jog wheels inside the mix, two songs at once, the V199 orbit / tunnel / skybox nodes.

## 2026-10-15 — V201: shortcuts in OmniKeys Command + terminal (one table), song lane routing, OmniMusicMixNode

Requested: "all shortcuts for keyboard in OmniKey/command" and the OmniMusicMixNode ("a higher functioning DJ mix mode and / or all three mix modes"). Design: `docs/architecture/OMNIMUSICMIX_DESIGN.md` (also in the Project as `claude/OMNIMUSICMIX_DESIGN.md`).
- **One shortcut table:** `utils/OmniShortcutTable.js` (30 entries, each with the real KeyboardEvent specs `fire`, plus Tab / Backspace / Delete / Home / End / PageUp / PageDown). The Keyboard Shortcuts panel now reads it (the array moved out of `ui/OmniKeyboardShortcutsPanel.js`; its Edit button still edits descriptions).
- **OmniKeys Command mode:** a palette under the mode note (`#ok-shortcuts`) fires any entry as a real keydown + keyup. The key grid itself is unchanged. The default view is still KryptxKeyboard; Command mode is in the QWERTY view.
- **Terminal:** `key <combo>` (q, ctrl+k, pagedown, numpad7 ...) and `shortcut [words]` in `systems/OmniCommandTerminalCommands.js`.
- **Engine routing:** `SoundEngine.setRouter(fn, key)` / `rerouteVoices()` send each voice to a mixer bus input (several owners by key, first answer wins, foreign / failing = master). Default voice cap 8 -> 16 (`SOUND_LIMITS.defaultVoices`, `OmniSoundSettings`, `OmniSoundScene`, Admin text).
- **Song player:** pattern lanes now have buses (pan, filter, sends, volume above the pattern level) when the engine supports routing; old behaviour (velocity scale) otherwise. A song with more instruments than the cap raises it (max 32) and restores it on stop. `SongPlayer.setOutput(fn)` lets the mix take a song's output.
- **OmniMusicMixNode:** `utils/OmniMixModel.js` (pure: strips, master, crossfader same maths as OmniDJ, automation lanes, DJ moves as automation, tempo sync, hostile-input safe), `systems/OmniMixEngine.js` (bus graph, sound / audio / song sources, automation at 50 ms), `systems/OmniMixNodes.js` (kind runtime, store, undo, record), `utils/OmniMixNodeMesh.js` (desk), `ui/OmniMixView.js` + `OmniMixPanel.js` + `OmniMixModules.js` (⟐OmniMix), `ui/OmniMixInspector.js`; entries in the ribbon (Create > Mix node, Tools > Mixer), the OmniDraw menu (Mix tile), OmniStarLight, main.js.
- **Fixed on the way:** OmniStarLight had two sites with id `omnimixer` (the test "site ids unique" had been failing since V195); the sound mixer is now `soundmixer`.
- **Tests:** v201_shortcuts 60, v201_route 28, v201_mixmodel 68, v201_mixengine 33, v201_mixnode 62. Older suites compared against V200: identical except the intended default voice cap (v194b_settings expectations updated to 16) and the shortcut list test now reads the table file.
- **Not verified:** nothing heard; the audio graph ran only against a mock context; no real GPU, phone or touch; the desk mesh was not looked at; the 980 px mixer window at small sizes.
- **Test note:** the earlier batch runner counted crashed tests as passes (a test that died before printing FAIL). The V201 comparison counts exit codes.

## 2026-10-15 — V200: OmniHand / ConsciousHand tool menus out of the corner; Claude Check grouped by version

- **Tool menus (`ui/RadialMenu.js` `_positionMenu`):** the two top hands' radial tool menus (OmniHand top-left, ConsciousHand top-right) had no shift, so they hung in the corner. They now get the same shift as LH / RH: 200 px inward and, because they hang from the top, 250 px DOWN (LH / RH go up). The same taper for narrow windows (full shift from 500 px wide, none at 380 px and below, so phones are unchanged) and a clamp so the ring (OUTER_R + TOOL_R + 8) never goes below the dock on a short window. 48 checks in jsdom (1280x720, 1440x900, 1920x1080, 1024x600, 800x500, 360x640, 430x800: inward by more than 20 px, mirror images, ring inside the window, LH unchanged, phone unchanged). **Not looked at by eye:** with all four tool menus open at once the top and bottom menus overlap (same x, about 220 px apart in y at 720 px high); asked in Claude Check.
- **Claude Check by version:** `utils/DevClaudeCheckData.js` gives every check and ask a `version` (explicit field, else from the `VNNN` in the category name / the `vNNN-` id prefix, else the data version) and exports `versionOfText`, `compareVersions`, `groupByVersion`; limits raised (asks 40 -> 120, checks 400 -> 600). `ui/DevClaudeCheckPanel.js` shows version groups, newest first, the current version open and older ones closed, with the categories inside each version and the questions in their own version groups (counts in each title; device filter, Hide done, answers, marks, progress unchanged). `tools/build-claude-check.mjs` writes the version into the data.
- **Bug found and fixed:** V199's `ClaudeCheckAsk.json` replaced the V191-V198 questions with the four new ones. V200 restores all 40 (46 questions in total with the V199 and V200 ones). The protocol now says to keep every open question.
- **Data:** `node tools/build-claude-check.mjs --version V200 --date 2026-10-15 --categories "V200,V199,V198,V197,V196,V195,V194,V193,V192,V191,V190,V189,V188"`: 270 checks in 20 categories (13 versions), 46 questions, 14 known issues.
- **Tests:** `v200_radial_test.mjs` (48), `v200_check_ui_test.mjs` (27: helpers, validated data, groups, counts, open state kept on re-render, filter, hide done, answers). The older Claude Check and radial suites fail the same checks on V198 and V200 (known baseline, identical sets).

## 2026-10-15 — V199: sim clock model + orbit model (pure), design for OmniOrbitNode / TimeTunnelNode / SkyboxNode

Design and two pure models only; no UI, no node kinds, no wiring (nothing in the app calls them yet). Design: `docs/architecture/OMNITIMEORBIT_DESIGN.md` (also in the Project as `claude/OMNITIMEORBIT_DESIGN.md`).
- **`utils/OmniSimClockModel.js`:** one cycle ("a day") played faster or slower than real time. Presets 24h/12h/6h/4h/2h/1h/30m/10m/5m, loop or run-once, start phase, `drive` own|primary, speed-change keys (step rates 0.05-16, exact `realAtPhase` / `phaseAtReal` inverses), `stateAt` -> phase, hours, hourOfDay, dayFraction, rate, loops, done. Immutable edit ops. Sits beside Primary Time and the V172 timeline, does not replace them.
- **`utils/OmniOrbitModel.js`:** a motion path of arcs in the xy / xz / yz planes in clock notation (12 = 0, 3 = 90, 6 = 180, 9 = 270): from / to / dir / seconds / ease / repeat / bounce / lead (glide from the previous arc) / radiusScale; orbit centre, radius, tilt, iterations (0 = forever), mode camera|node, target, freeLook, lockMove. `poseAt(orbit, t)` is pure; it does not decide who moves. Presets: circle, 12-6 then 3-9, three rings. Immutable edit ops.
- **Tests:** `v199_models_test.mjs` 120 checks (inverses, monotonic phase, loop / run-once, radius invariant on every plane with tilt, continuity into and out of a glide, bounce, iterations, hostile input, idempotent sanitize, 2-million entry list in under 300 ms).
- **Not verified:** nothing visual or audible exists yet; no real-device testing applies.
- **Decisions recorded:** each skybox keeps its own time; skies are small contexts inside the wallpaper; double sided with its own ambient light that fades out when nobody is inside; riders cannot move while riding but can look; the tunnel moves and the viewer stands still (benefits: precision and recycling, not raw GPU speed).

## 2026-10-13 — V198: OmniSongNode (timeline arrangement + mixer), Audio library, piano roll, Song tile in the OmniDraw menu

Four parallel parts from V197 (contract `docs/architecture/OMNISONG_CONTRACT.md`, design `OMNISONGNODE_DESIGN.md`), merged with git merge-file (main.js, ribbon, README: additive blocks kept).
- **Song core (agent 1):** `utils/OmniSongModel.js` (pure: lanes, clips, sections, tempo map with exact bar<->seconds inverse, automation, markers, loop, 30+ immutable edit ops, hostile-input safe) and `systems/OmniSongPlayer.js` (multi-pattern + audio-clip playback, lookahead scheduler on the engine clock, tempo map, loop, seek, lane buses + send FX + master limiter for audio lanes, levels, one song at a time, stops on node delete). Limit: pattern lanes get volume / mute / solo as velocity only (pan, filter, sends need an engine routing change).
- **Song node + UI (agent 2):** `songNode` kind (record-disc mesh), Inspector section, `⟐OmniSong` timeline editor (ruler, sections, tempo track, lanes with mixer headers + meters, clips drag / resize / split / duplicate, clip library, automation view, master strip, undo / redo, phone layout), quadrant content 'song', ribbon Create 'Song node' + Tools 'Song editor', StarLight sites, OmniDraw tile 'Song' (14 tiles).
- **Audio assets (agent 3):** `utils/OmniAudioAssets.js` (IndexedDB `omni-audio-assets-v1`, import any file `decodeAudioData` accepts, caps 40 MB per file / 300 MB total, peaks, `playClip`, memory fallback), `⟐OmniAudioLibrary` window (import, drag and drop, waveform, preview, rename, delete with usage count), `openAudioPicker`. Chromium proved WAV, MP3, OGG, FLAC import; AAC / M4A not decodable in the test Chromium.
- **Piano roll (agent 4):** `ui/OmniPianoRoll.js` + `utils/OmniPianoRollMath.js` (paint / move / resize / select / velocity lane / scale snap), Grid | Roll toggle per track, note gate cap raised to the pattern length (V195 data unchanged), `omni:music-node-duplicate` (Make unique), 64 music-node cap.
- **Integration (lead):** real Chromium on the merged tree: music nodes created, a generated WAV imported through the real AudioAssets, a song node created with 2 pattern lanes + 1 audio lane, played through the real SongPlayer and engine: audio lane level 0.26 and master 0.32 (the audio clip plays through its lane bus), stop silences, node delete stops playback, panels open, only the known howler CDN console error. The page runs at about 1 fps on software GL, so timing numbers are not meaningful.
- **Tests:** v198a 218, v198b 355, v198c 135, v198d 268 checks pass in their parts; older suites compared against V197 (identical except intended: draw picker 14 tiles, gate cap 16).
- **Not verified:** nothing heard; AAC / M4A; real phones / touch; huge songs; the merged panel with real data at small window sizes (timeline opens ~393 px tall at 720 px).

## 2026-10-13 — V197: Path node, Terminal node and Floor panels in the OmniDraw menu

- `ui/OmniDrawModePicker.js`: three more tiles (Path ⤳, Terminal ›_, Floor panels ▦) that do what the ribbon Create buttons do (`omni:path-create-request` + open ⟐OmniNodeOrder; `omni:terminal-shell-create-request`; open ⟐FloorNodeMakerSettings). The picker now has 13 tiles.
- **Tests:** `v197_test` 10/10 (all new tiles, events, panels, existing modes unchanged). jsdom only; layout of 13 tiles not seen in a browser.

## 2026-10-13 — V196: Sound and Music in the OmniDraw menu

- **Root cause:** SoundNode (V194) and MusicNode (V195) were only added to Home > Create in the ribbon; the OmniDraw mode picker (`ui/OmniDrawModePicker.js`) is a separate list and had no entry. Two tiles added (Sound ♪, Music ♫): they send the same `omni:sound-node-create` / `omni:music-node-create {select:true}` events as the ribbon and then open ⟐SoundNodeSettings / ⟐OmniSequencer.
- **Tests:** `v196_test` 7/7 (tiles, events, panels, existing modes unchanged). The old V183 check "picker has 8 modes" is now 10 by design. Not run in a browser.
- **Also missing from the picker (not added):** Path node, Terminal node, Floor panels (ribbon only).

## 2026-10-13 — V195: Expression typing (Cmd/Ctrl+K) + Web MIDI + polyphonic note API, OmniExpression panel with quadrants, BeatPad 4x4, OmniDJ (6 circles + grid organizer), MusicNode step sequencer, Q opens StarLight, new opening

Four parallel parts from V194 (shared `utils/OmniInputBus.js` and `utils/OmniQuadrantRegistry.js` written first, contract `docs/architecture/OMNIEXPRESSION_CONTRACT.md`), merged with git merge-file (main.js, ribbon, StarLight sites, README: additive blocks kept together).
- **Input (agent 1):** Cmd/Ctrl+K toggles Expression typing; the key map is a data table by `event.code` (LH black w e r t y, white a s d f g + z x c v; RH black u i o p [, white j k l ; ' + m , . /), Space sustain, B/N octave with scope (both / left / right / last), Left Shift + arrows = mod wheel, Right Shift + arrows = pitch bend + a second axis (spring back), Enter = transport request, Cmd/Ctrl+Enter = record request. Capture layer swallows all other keys while on (WASD proven not to move the camera; three window-capture listeners got a one-line guard). `OmniLiveInstrument` plays bus notes through the new polyphonic SoundEngine API (`noteOn/noteOff/allNotesOff/playNote/now/setPitchBend/setModulation`, polyphony 16 per instrument). `OmniMidiIn`: Web MIDI (device list, hot-plug, channel->hand, bend, mod CC1, sustain CC64, expression CC11), permission asked only when enabled. `OmniExpressionTypingSettings` (Admin slot 23, `omni:expression-typing-v1`). Q (bare) opens OmniStarLight, Cmd/Ctrl+K no longer does; movement Q / E bindings wiped.
- **Panels (agent 2):** OmniExpression window looks like just the keyboard; maximized it becomes four quadrants (Start HUD look) each with a header dropdown over the quadrant registry (`omni:expression-panel-v1`); Split / Join into LH and RH windows; multi-touch pointer keys with velocity; OmniBeatPad strictly 4x4 (`omni:beatpad-v1`, kits, choke groups, bind to sound nodes); mixer quadrant is a labelled placeholder; OmniMixer renamed OmniMusicPlayer in all visible names (ids, files and storage keys kept; both nav names open it).
- **DJ (agent 3):** reusable grid organizer (`omni:dj-layout-v1`, drag / resize / stack / snap / edit mode, tick + vibrate click feel), OmniDJ with exactly six circles, per-channel volume / 3-band EQ / cue / mute / A-T-B and crossfader, six real decks on the OmniMusicPlayer library (Web Audio chain per deck). Proven with an AnalyserNode on a generated WAV.
- **MusicNode (agent 4):** `musicNode` kind (instanced plate mesh), step sequencer (lookahead scheduler, swing, count-in, metronome, live and step record with quantize, undo take), OmniSequencer window + 'sequencer' quadrant content, Inspector section, user guide 16.
- **Opening (lead):** title Omni⟐StarOS, "developed by OmniStar Industries", "Founder: Von'Erik Barren-Tucker" (also in `<title>`, meta description and schema.org JSON-LD for search engines), many more shooting stars from the top-left to 5 o'clock.
- **Tests:** v195a 592, v195b 243, v195c 290, v195d 410 checks pass in their parts; older suites compared against V194 (only intentional contract changes differ: StarLight Q, E/Q hints, Sound group button count). Merged tree: node --check clean, no zero-byte files, real Chromium integration: all six quadrant contents registered, Ctrl+K then J gave a live polyphonic note (midi 60), music node created, sequencer emitted steps, OmniDJ / BeatPad / OmniExpression / sequencer windows open, only the known howler CDN console error.
- **Not verified:** nothing heard; no real MIDI hardware; no phone / touch; no real GPU; DJ scrubbing is position jumping, not scratching; the 4-agent merge was integration-tested in one browser session only.

## 2026-10-13 — V194: SoundNode (dimensional sound), sound on every node, frequency-driven particles, SoundViewer + SoundParticleViewer

Three parallel parts from V193, merged (git merge-file; main.js, OmniRibbon, StarLightSites additive blocks kept together; no real conflicts besides main.js markers).
- **Model + engine (`utils/OmniSoundModel.js`, `systems/OmniSoundEngine.js`, `systems/OmniSoundScene.js`):** 202 settings in 14 groups (source, pitch, dynamics pppp..ffff, ADSR, sustained, vibrato / tremolo, loop and iterative play, crescendo, filter, FX, spatial, triggers, analysis, meta), 15 presets. Web Audio graph per node with lookahead scheduler, voice cap with stealing, getAnalysis (7 bands, peak Hz, spectrum, waveform), a deterministic fake engine when no AudioContext, autoplay unlock queue. Scene module: listener from camera, positional voices, auto-start rules, play / stop / toggle events, stop on node delete. OmniMixer publishes `window.__omniMixerAudio` so `getAnalysis('mixer')` works.
- **Node + UI (`systems/OmniSoundNodes.js`, `utils/OmniSoundNodeMesh.js`, `ui/OmniSoundPanel.js`, `OmniSoundFields.js`, `OmniSoundInspector.js`, `OmniSoundAdminBlock.js`, `OmniSoundUnlockPrompt.js`, `utils/OmniSoundSettings.js`):** soundNode kind (bell mesh that reacts to level / bands), Inspector Sound section for ANY node (13th section), ⟐SoundNodeSettings window generated from both schemas (search, presets, per-section reset, copy / paste JSON, Audition), Admin sound settings (`omni:sound-settings-v1`), Enable sound prompt, ribbon buttons, user guide page 12.
- **Particles + viewers (`utils/OmniSoundParticleModel.js`, `systems/OmniSoundParticles.js`, `ui/OmniSoundViewerPanel.js`, `ui/OmniSoundParticleViewerPanel.js`):** 63 particle settings, 14 formations, particle COUNT (0..4000 per node, 20000 global, nearest wins), band-to-motion mapping; ⟐SoundViewer (spectrum, line, scope, spectrogram, band meters, peak, freeze, zoom) and ⟐SoundParticleViewer (formation preview, live edit); ribbon group Sound. No new WebGL context.
- **Integration (lead):** real-browser Chromium run on the merged tree: engine peak 440 Hz, 202+63 = 265 rows in the panel, 5 quick controls in the Inspector, 600 particles drawn while playing, delete stops the voice and removes the cloud, only the known howler CDN console error.
- **Tests:** model 394, fake engine 106, mock-AudioContext engine 114, scene 34, settings 48, particle model 135, viz math 22, registration 16 all pass on the merged tree. The stub-based suites (v194b nodes / ui, v194c system / viewers) were written against test doubles and are superseded by the real-browser integration run; v194c nodev 22/26 only because of the jsdom harness package resolution.
- **Not verified:** nothing was heard (no speakers): tone quality, clicks, loudness, spatial audio; real GPU frame rate for particles; phone / touch / iOS unlock; Safari / Firefox; samples from the real IndexedDB path.

## 2026-10-13 — V193: RH word directions, Refresh and Reset HUD buttons

- **RH payload direction:** `utils/OmniPayloads.js` `DIRECTIONS` = up, down, left, right, forward, backward (sanitize falls back to up); `utils/FlowWordPlayer.js` pure `wordMotion()` (left / right drift sideways; forward scales 0.55 -> 1.9, backward 1.5 -> 0.45, both with a small lift); `ui/OmniPayloadPanel.js` select offers all six.
- **Ribbon (Home > Assistance):** Refresh (reloads the page) and Reset HUD next to Fullscreen. Reset HUD: `WindowManager.resetWindowSizes()`, new event `omni:hud-reset` (OmniNotifyBox re-docks), userCompass `resetPos`, `omni:layout-changed`, an OmniNotify note; no data touched.
- **Tests:** `v193_test` 33/33 (directions, wordMotion, panel, buttons, reset events, listener removal). No browser run for this small build; `node --check` sweep clean.
- **Not built:** SoundNode (discussion only).

## 2026-10-13 — V192: orbit around target + continuous vertical orbit, StrictAlign checkmarks, RH fire-after-delete, CryptX keyboard, Terminal theming + TerminalShellTunnel nodes, TimeData ruler

Four parallel parts from V191, merged with git merge-file (one main.js conflict: both added blocks kept).
- **Orbit / pads:** root cause of the RH orbit: `ui/MovementPad.js` rotated about the world origin and looked at (0, camY, 0). It now orbits the vertical axis through the current target (omni:orbit-target-set; else a point 4 units ahead at gesture start). Vertical orbit is a continuous 360 loop (`utils/OrbitMath.js`: rotate position and up about the camera's right axis through the target; on release the view rolls upright over about 0.55 s so OrbitControls keeps working). LH pad gets ORB-U / ORB-D (keys U / V; grid ORB-U FWD ASC / STR-L Fire STR-R / ORB-D BCK DSC). Ammo chips and settings circles lifted above the Realities row (`_applyDockClearance`, follows --omni-dock-stack-h). No button literally named Bind / Pulse was found.
- **StrictAlign v2:** every node kind, absolute rounded sets (no drift), X / Y / Z single-focus checkboxes, arrow buttons with hold-repeat (one undo per hold), a step field with 0.01 / 0.1 / 1 / 10 chips, click another node to switch target; `omni:strictalign-v1` extended.
- **RH fire after delete:** root cause: anchors, words, pending shots, tracers, selection and tooltip info kept referencing the deleted node. Deleted ids are tombstoned in OmniFlowFire / OmniHandAmmo, everything for that node removed, OmniNotifyHub forgets it, firing falls back to selected / nearest / ahead. 11 regression checks fail on V191.
- **CryptX keyboard:** root cause: `.ocx-panel` lacked `pointer-events:auto` under `#omni-ui` (same as the V190 compass). Arrows now on a bottom bar, drag grip on the left edge, position / open state persisted (`omni:cryptx-keyboard:pos-v1`).
- **Terminal:** scene tunnels, DOM panel and OmniChat Terminal tab follow the OmniOS theme live (pure palette helper); settings: where you type (Scene / DOM / Both with one shared session), follow theme vs custom colours, orientation (yaw / pitch / roll, billboard, presets); TerminalShellTunnel nodes (up to 12) with an Inspector section; the Terminal button, F1 in the DOM input, StarLight and the Inspector toggle all tunnels together using the hand-tunnel mechanism.
- **TimeData ruler:** nothing drawn existed, so new: vertical ruler 00:00 (top) to 24:00, baseline at the user's 00:00:00 (date + time, Now, Session start), time-consumed fill + moving marker once a second, hour pulse, week / month / year / decade lines with zoom (buttons, chips, wheel, pinch), week start ISO / Monday / Sunday; `utils/TimeRulerMath.js` (tested under 7 time zones incl. DST), `omni:timedata-ruler-v1`, Times drawer slot 1, Admin slot 21, ribbon button.
- **Tests (merged V192):** v192a 40+79; v192b 63+35+74; v192c 6+61+96+40+106; v192d 120+110+15+101 (the one failing check is the obsolete main.js-contiguity assertion); V191 / V190 suites re-run, only the V191 StrictAlign suite differs (superseded by v192b). Real Chromium: app boots with the new ribbon buttons and dock row, no new console errors.
- **Not verified:** real GPU, phone, touch, feel of the orbit, see DeveloperQueue 82.

## 2026-10-12 — V191: pad circles + vertical buttons + ◬, hand tool options, OmniPathNode / OmniNodeOrderPanel, floorPanelNode + FloorNodeMakerSettings, OmniDock_Realities, OmniState_StrictAlign, wallpaper Rectangle, NavMap close, Perspectives

Built as four parallel parts from V190 (git merge-file; one trivial doc conflict).
- **Pads/hands:** option buttons are circles with clear gaps (46 px desktop / 38 px phone; chips 56 / 52); LH and RH ascend / descend buttons (E / Q); RH vertical orbit ORB-U / ORB-D (Y / H, clamped 85 degrees); Conscious Hand symbol Δ -> ◬ everywhere (UI, data, docs); OmniHand and ConsciousHand tool options on their pads via a chip and `ui/HandToolsPanel.js` (10 options, axis access kept); the round ⟐ launcher gained OmniKeys and OmniDraw.
- **Nodes:** nothing like OmniPathNode existed. New OmniPathNode (LINK and GENEALOGY modes, `omni:paths:v1`, caps) + OmniNodeOrderPanel (reorder, jump, rename; Inspector + Home > Create buttons). New floorPanelNode: 11 Tetris-style pieces with rotate/mirror, merged mesh per piece, per-cell picture / GIF / video faces (new IndexedDB `omni-wallpapers-floorpanel-media`, at most 4 animated at once). New FloorNodeMakerSettings (Admin slot 20): 12x12 blueprint grid (6-24), Piece / Face tools, Place in scene, scene grid overlay + ghost.
- **Realities dock + StrictAlign:** OmniDock_Realities, a scrollable row above the Dock with 20 wireframe SVG shapes + count badges, quickTip with the count (tap once on touch), click opens a live RealitiesInShape window, settings (size, opacity, per-shape colour / opacity, hide empty; `omni:dock-realities-v1`); the userCompass defaults to its left end; X meter moved above the row via `--omni-dock-stack-h`. OmniState_StrictAlign: the ` key, one axis at a time, drag / nudge / typed exact value, other axes locked, works for all node kinds and multi-selection (`utils/StrictAlign.js`, `omni:strictalign-v1`).
- **Wallpaper / misc:** wallpaper shape Rectangle (16:9 front/back walls, square left/right, widescreen top/bottom, fit, aspect lock, Hold still; `utils/WallpaperRect.js`); a shape change while a video plays now keeps the video; NavMap got a close button (and opens fully on a phone); Perspectives entry after Experiences with the text glyph ◉ (`utils/OmniGlyphs.js`; Planned notice).
- **Tests (all pass on merged V191):** v191a 137; v191b 58+121+60+77+119+18; v191c 62+41+81+96 (+ merge-only nodev checks: main.js block contiguity and notes file, expected after merge); v191d 48+75+17; v190 suites re-run 142+193+13+27+50+48+55+32. Real Chromium (software GL): app boots with the dock row, new ribbon buttons, no new console errors.
- **Not verified:** real GPU, phone, touch; see DeveloperQueue 81.

## 2026-10-12 — V190: OmniStar tab (Docs, OmniStarLight), compass panel, notify under profile, hands dividers, reticle, floor 20 slots, bottom X meter + session clock, orbit release, boot star + shooting stars + dev intro settings

Built as two parallel parts from V189 and merged (only main.js changed in both; git merge-file, no conflicts).
- **Part A (UI):** OmniNotify box default dock = profile column (ribbon starts x 332, was 490). userCompass is now its own draggable class-B panel (`omni:user-compass-pos-v1`; alignment option removed; no longer hidden on narrow screens). New first ribbon tab OmniStar: Docs (class-A window; `data/OmniDocsData.js` generated by `tools/build-docs-data.mjs`; safe DOM markdown in `utils/OmniDocsMarkdown.js`; search, TOC, PageUp/PageDown) and OmniStarLight (Ctrl/Cmd+K spotlight dropping to just above the middle; `utils/OmniStarLightIndex.js` pure ranking, `utils/OmniStarLightSites.js` registry of 59 sites with Available/Unavailable; clicking an available site shows its OmniNotify info and opens it). Hands tab: a divider and colour cap per hand. Centre reticle: SVG rings at opacity 0.15 (`ui/OmniReticle.js`, `utils/OmniReticleSettings.js`, `omni:reticle-v1`, Admin > UI Settings).
- **Part B (scene):** floor texture slots 5 -> 20 (old saves keep slots; lazy load of the active slot only). X meter root cause: it sat behind the 48 px bar; now just above the measured Dock top. Left-edge session clock in OmniMeter (`utils/OmniSessionClock.js`; 24 h now, start, elapsed, bar against a goal, default 2 h, in the meter gear popover; start kept in sessionStorage). Orbit release (`utils/OrbitRelease.js`, `systems/OmniOrbitRelease.js`): click on empty canvas or Esc releases the pivot (drag, long press, UI, node, target, right click ignored; Admin switch); OmniNode now ignores a click that followed a >6 px drag. Boot: landed star about 1.3x the glyph (`CONFIG.STAR_EM`), faint down-left shooting stars after landing, Developer slot 8 `DevOmniStarIntroSettings` (background colour + texture + opacity, star/field/shooting colours, Preview intro, `?bootintro=off`; `omni:dev-intro-v1`).
- **Fix of my own error:** V189's `utils/DevOmniStoreData.js` was written empty by my version-string edit; restored from V188 (+ label) in V189 (zip re-issued) and V190.
- **Docs:** `OMNIALPHABET_INDEX_V01.md` (worksheet), OMNICITY_DESIGN.md section 0 (OmniNet first, OmniCity as a node in it), user guide pages 01/07/09/10/README, design docs for boot, compass, ribbon, window chrome.
- **Tests:** v190a 142+193+13, v190b 27+50+48+55+32+7 (all pass on the merged V190); older suites per part matched V189. Real Chromium (software GL): app boots with no new console errors; boot screenshot, ribbon, notify, compass, reticle checked.
- **Not verified:** real GPU, phone, touch; HelpNode not built; see DeveloperQueue 80.

## 2026-10-12 — V189: Omni⟐City step 1, the reality-address model (no UI change)

- **What:** new pure module `utils/OmniAddress.js` (no DOM, storage or imports). Canonical ASCII form `0mni:C0/B1/S1#4@chronos(1980s,1984)@state(wrecked)`: typed segments (type letter + ordinal, core first and only first, ordinal 0 reserved for the core), optional drawer `#0-7` (8 fixed drawers), perspective layer stack `@product(params)`. API: `parse` (strict, never throws, returns `{ok,address}|{ok:false,error,at}`), `validate`, `serialize`, `origin`, `parent`, `child`, `withDrawer`, `withPerspective`, `withoutPerspective`, `location`, `sameLocation`, `equals`, `isAncestor`, `compareLocation`, `formatDisplay` (`Omni⟐City_Omni⟐StarHQ_MainLobby`, drawer and `◉` perspectives appended). Addresses are frozen copies; caps: 512 chars, depth 32, ordinal 1e9, 8 perspectives, 8 params of 32 chars.
- **Placeholders:** type letters C / B / S and the eye `◉` live in `TYPES` / `EYE` only (open question 2).
- **Docs:** `docs/architecture/OMNICITY_DESIGN.md` (draft 2; records the decision that OmniHand picks the product and ConsciousHand uses all dimensions of that one item; sole user = sole confirmer for now); TestingChecklist category `OmniAddress (V189)`; ClaudeCheckAsk V189; DeveloperQueue item 79; dump label `OmniOS V189`.
- **Tests:** `v189_address_test.mjs` 95 ok / 0 fail (round trips, 40+ rejection cases with exact error codes, hostile objects, immutability, prototype pollution, tree helpers, ordering, display, 20 000-case fuzz).
- **Not built / not verified:** nothing uses the module yet; no browser run (pure module, app unchanged).

## 2026-10-11 — V188: userCompass (a clear spinning globe under the logo); camera idea documented only

- **What (Part 1):** a small transparent wireframe sphere (6 meridians x 5 parallels, equator brighter, 23 degree axial tilt, front lines bright / back lines dim, about 14 s per turn) in the strip directly under the Global Bar's logo cell and above the top-left hand's MENU cell. Drawn on a plain 2D canvas (zero WebGL contexts: 5 in V187, 5 in V188), hidpi capped at 2, no own rAF (it rides `update(delta)` from the shared ticker, capped near 30 fps, idle when still / hidden / off). New: `ui/OmniUserCompass.js` (`OmniUserCompass`, DOM id `omni-user-compass`, registered once in `main.js` with `addModule`), `utils/OmniUserCompassSettings.js`, `utils/OmniSphereGrid.js` (pure projection + heading math), `docs/architecture/USER_COMPASS_DESIGN.md`.
- **Slot:** `utils/OmniLayout.js` got `computeCompassSlot` (pure) and the variables `--omni-compass-slot-top / -w / -h / -on` (also re-written on window resize). The slot is the ribbon's height (97 px open, 29 folded) under the bar, as wide as the top-left hand (103 px; 83 at 460 px or narrower). The compass follows the variables, so the ribbon folding moves / shrinks it (44 -> 25 px) and hiding the hands banner does not move it. **It hides itself (documented, never overlaps) when the ribbon starts at x=0**: windows narrower than about 1010 px, tablet, phone landscape (844), phone portrait (390), a floated notify box; and when the strip is under 24 px. Measured rectangles per viewport are in the design doc.
- **Options:** show, align left / center / right (inside the slot), size 32 / 44 / 56, spin off / slow 28 s / normal 14 s / fast 7 s, mode spin / heading, colour white / cyan / accent (theme), opacity 30-100, reset. Storage `omni:user-compass-v1` (`{v:1, changed keys only}`, validated, v0 migration, hostile storage safe); events `omni:user-compass-set {patch | reset}` and `omni:user-compass-changed {settings}`. Reduced motion: default spin off. Heading mode IS built: it follows the camera yaw read from `camera.quaternion` (looking straight down it uses the up vector, so the default top-down view still turns it); verified with real orbit drags.
- **Admin:** Admin > UI Settings got a userCompass section (switch, 3-way alignment, selects, opacity slider, Reset). It applies at once through the set event (no staged Save). `ui/AdminPanel.js` also handles the new `omni:admin-open {section, focus}`: a click or right-click on the globe (or Enter / Space on its button) opens Admin and scrolls to the section. Hover tip through `data-omni-tip` / `-key` / `-desc`; a real `<button aria-label="userCompass">` with a focus ring; only the round button takes pointer events (the rest of the slot is click-through).
- **Window chrome:** the compass is class B (not a window): no handles, no maximize; `WINDOW_CHROME_DESIGN.md` class B list (now 19 groups) and the coverage script exclusion list name it.
- **Part 2 (docs only):** `docs/omniproducts/OMNICAMERA_IDEA.md` (the camera idea, feasibility, design advice, settings, icons, scope, 7 open questions, build plan, test plan, acceptance checklist), `docs/dev/Roles/Developer/buildOrder_Ideas_V01.md` (ideas parked for later, camera first; copy at `/home/claude/work2/buildOrder_Ideas_V01.md`), DeveloperQueue items 77 and 78, `docs/README.md` entries. The camera is NOT built.
- **Docs / data:** user guide pages 1 (screen map row) and 9 (userCompass options) bumped to V188; TestingChecklist category `userCompass (V188)` (18 items); `ClaudeCheckAsk.json` for V188 (7 new asks first, V187's 9 kept, 10 known issues) and `data/ClaudeCheckData.js` regenerated with `node tools/build-claude-check.mjs --version V188 --date 2026-10-11 --categories "V174,...,V187,userCompass (V188)"`: 168 checks, 15 categories, 16 asks (MISSING: V174, V175 as before). App string `OmniOS V187` -> `OmniOS V188` in `utils/DevOmniStoreData.js`.
- **Tests (jsdom):** new `v188_compass_test` 134 ok, `v188_admin_test` 24 ok, `v188_compass_nodev_test` 9 ok (0 fail): settings validation / clamping / migration / hostile storage, projection math (line counts, depth ordering, heading), slot geometry, DOM + events + drawing (clearRect + strokes only, no fill), reduced motion, destroy, no Dev import, Admin controls. The 35 V187 suites retargeted to V188 (`run188.sh`): 2,854 ok, 32 fail, identical to V187 per suite (known failures unchanged: v165 3, v166 10, v169 10, v170 3, hands 1, integ 2, axinator 1, behavior_integ 2); v187_chrome 116 / v187_hands 23 pass. Retargeted-copy edits only: the dump `app` string and the V187 version constants in `v184_model_test` / `v184_ui_test`. `node --check` on all 234 `.js` / `.mjs`: 0 failures.
- **Real Chromium (software GL):** screenshots read at 1280x720, 1100x700, 1920x1080, 768x1024, 844x390, 390x844 with 4x crops, every alignment, size, colour, opacity, show off, hands banner hidden, ribbon folded, heading drags, focus ring, hover tip, hidpi (dsf 2: 88 px canvas, crisp); the DOM check found the compass button inside the slot and intersecting no other chrome in all 33 measured states at 1280, 1100 and 1920 wide; click and right-click open Admin at the section; settings persist across a reload; Reset clears storage. Cost: in-app p50 0.3 - 0.4 ms, p95 1.4 - 4.6 ms (noisy: the software-GL scene shares two cores); isolated in a blank page 0.1 ms p50 / 0.2 ms p95 (0.08 - 0.10 ms per update, 3000 draws, also at dsf 2). Window coverage: see the table in the final report (desktop, forced, phone runs of `cov188.mjs`).
- **Not built:** a numeric bearing / N-E-S-W letters, a visible compass on narrow windows and phones (the ribbon covers the strip; options in DeveloperQueue 77), a wider slot, dragging it, another click action, the camera. **Not verified:** real GPU, a real phone, touch, the true feel of the spin and the line weight.

## 2026-10-11 — V187: Omni⟐Star shooting star, resize + maximize for every panel window, summon buttons for all four hands

- **Boot (Part 1):** the title is real text `Omni⟐Star` (aria-label "Omni Star OmniOS", tab title still `OmniOS`, subtitle `OmniOS`). The star is centred behind the ⟐ (⟐ in front, star dimmed to 0.7 and a dark rim on the glyph for legibility; final tip radius about 1.6 - 2.2x the glyph height). Entrance: a shooting star with a tapered tail flies in from the top right on a curve, spins, and lands in about 1.5 s; then the unchanged V186 sequence (pop to 5 points, urchin morph, spin, breathing). Glyph centre measured from the rendered text, re-measured on resize and `document.fonts.ready`. Black cover removed; words fade in over 600 ms. Design: `docs/architecture/OMNISTAR_BOOT_DESIGN.md`. Files: `boot/OmniStarBoot.js`, `index.html`.
- **Windows (Part 2):** new `utils/OmniWindowChrome.js` (`enhanceWindow`, idempotent, returns a disposer): 8 resize handles, a maximize button (⛶ / ❐) plus title-bar double-click, exact restore, free-area limits (below ribbon + top hands, above the dock), phone bottom sheets resize by the top edge, sizes remembered in `omni:window-rects-v1` (validated, capped at 100, never maximized), Reset window sizes in Admin > UI Settings. `ui/WindowManager.js` applies it to every `register()`; 11 panels that never registered call `enhanceWindow` directly. Fixes on the way: `watchPanelOpacity` listener leak, `MAX_WINDOWS` 50 -> 200, OmniChronos / OmniExchange re-apply the remembered size after their own open sizing, a centred modal wider than a phone is pulled into view, the maximize button no longer overlaps absolutely positioned close buttons, the OmniLog editor got a title bar. Design, inventory (79 class-A panels, 18 class-B groups, 6 class-C decisions) and the coverage table: `docs/architecture/WINDOW_CHROME_DESIGN.md`.
- **Hands (Part 3):** the V174 ⚉ dock icon (bottom hands LH / RH) was verified in Chromium and kept. New: a per-hand summon for all four hands (ribbon Hands tab > Summon: LH, RH, OH, CH; OmniHands panel rows; events `omni:hand-visible-set` / `omni:hand-visible-state`; keys `omni:hand-<id>-v1`, falling back to the old pair keys), and a half-filled "mixed" state (`aria-pressed="mixed"`) on the ⚇ / ⚉ icons and ribbon pair buttons when only one hand of a pair is shown, also at load. Hiding a hand never closes its pad or tunnel. Gesture summon not built. Files: `utils/OmniHandBanner.js`, `ui/Dock.js`, `ui/OmniRibbon.js`, `ui/OmniHandsPanel.js`.
- **Tests (jsdom):** the 14 V186 suites retargeted to V187: 800 ok, 0 fail, identical to V186 per suite. Hands / WindowManager / V181 / G181 sets (`r181_*`, `v181_*`, `g181_*` data and nodev): same ok / fail counts as before, known baseline failures unchanged (v165 3, v166 10, v169 10, v170 3, hands 1, integ 2, axinator 1, behavior_integ 2). New: `v187_chrome_test` 116 ok (hostile storage, rect math, clamps, idempotence, disposer, maximize / restore exact, persistence, phone sheet, regrow, WindowManager integration, listener leak) and `v187_hands_test` 23 ok (per-hand model, pair / mixed, events, persistence, legacy keys, hostile values, Dock). Retargeted-copy edits only: the dump `app` string, the V186 constants in `v184_model_test` / `v184_ui_test`, and one `g181_v178_ui_test` assertion that encoded the opacity-watcher leak. `node --check` passes on all 231 .js / .mjs files.
- **Real Chromium (software GL, 3D draw calls off for the 79-panel run):** window coverage 79 of 79 class-A panels pass on desktop (77 opened through the app + 2 forced), 77 of 77 on a 390x844 phone; resize, maximize (within 2 px of the expected area), exact restore, header double-click and size persistence after reload (two cells re-checked directly after fixes, marked in the table). Screenshots read: 4 maximized panels at 1280x720 and 4 at 390x844, boot flight and final frames, dock and ribbon for the hands. Boot: script per frame p95 0.7 ms desktop / 0.6 ms phone (V186 target 0.5; not tuned), no horizontal overflow, Enter works, `requestFullscreen` is called inside the click, console errors only the known harness `net::ERR_FAILED`.
- **Not verified:** real GPU, a real phone, touch, true feel; the Admin / FloorManager / Inspector phone screenshots (script limitation, panels pass the coverage test); the state-only panels (OmniNode, OmniPocket, inspectors, Account) by a real click path; OmniChronos remembered height on a phone (own fit, may differ by a few px).

## 2026-10-10 — V186: OmniStar boot final mark = drawn SVG sea-urchin orb

- **What:** the boot logo's final shape is no longer the 12-pointed star but a spiky orb: a white round core with 16 thin tapered spikes (our own generic mark, drawn as SVG, no font glyph, no game art). Landing, 4->5 snap, roll, spin (10 s per turn), star field, constellation lines, attract, converge, reduced motion, aria, fullscreen-in-click and `main.js` are unchanged. Design, geometry and config table: `docs/architecture/OMNISTAR_BOOT_DESIGN.md`.
- **Config:** one `CONFIG` object at the top of the shape section of `boot/OmniStarBoot.js` (`FINAL_MARK`, `SPIKES` 16, `CORE_R` 0.42, `TIP_LONG` 1.0, `TIP_SHORT` 0.82, `JITTER` fixed table mirrored left-right, `BASE_W` 0.17, `MIN_BASE_UNITS` 4, `FIT` 1.1, `BREATH_AMP` 0.06, `BREATH_MS` 3200, `SAMPLES_*`). Long tips = 2.0 x core radius, short = 1.64 x; tip radius 55 units (old star 50) so the mark is about 1.3 x the wordmark cap height. Chosen BASE_W 0.17 (the brief's 0.28 looked like a starburst; 0.17 reads as needles and still clears the 1 px floor).
- **Morph:** 400 polar samples (divisible by 80, so 4-, 5-star and all 16 spikes land exactly on samples); two-stage lerp (star rounds into the core disc, then the spikes sprout) because a plain lerp looked ragged at 25-50%. After the morph the single path is swapped, in the same frame, for a layered form (core circle + spikes group), and the spikes breathe (+-6%, 3.2 s sine) as a Web Animation scale on the spikes group only (trace: `compositeFailed: 0`). Path vs layered render differ only in edge anti-aliasing (about 0.7% of pixels, max 35/255 at 4x scale).
- **Fallback:** `CONFIG.FINAL_MARK = 'star12'` or `?bootmark=star12` in the URL restores the V185 12-point star (M = 120 path, no layers); only `urchin` / `star12` accepted. Reduced motion: static urchin, no spin, no breathing.
- **Changed files:** `boot/OmniStarBoot.js`, `index.html` (`.boot-star circle` fill), `utils/DevOmniStoreData.js` (dump `app` `OmniOS V186`), the design doc, user guide page 1 (spiky mark; header V186), `TestingChecklist.json` (category `OmniStar boot mark (V186)`), `ClaudeCheckAsk.json` + regenerated `data/ClaudeCheckData.js` (126 checks, 11 categories, 10 asks), DeveloperQueue item 73.
- **Tests (jsdom):** same 14 suites as V185 retargeted to V186: 800 ok, 0 fail, identical to the V185 results per suite. Retargeted-copy edits only: the dump `app` string `OmniOS V185` -> `OmniOS V186` (`v182_dev_test`, `v183_nodes_test`, `v184_ui_test`) and the V185 version constants in `v184_model_test` / `v184_ui_test` (version checks, category list gets V186, carry-over fixtures V184 -> V185). `node --check` passes on all 230 .js / .mjs files.
- **Real Chromium (software GL):** screenshots at landing, 12 / 25 / 37 / 50 / 62 / 75 / 100% of the morph, final (3 s) and steady (6 s) at 1280x720 and 390x844, a 4x zoom of the final mark, reduced motion, `?bootmark=star12`, hover and click; boot script per frame p50 0.2 ms / p95 0.4 ms (390 px 0.1 / 0.4), `pathFor` 0.08 ms per call; full app enters (click Enter, boot removed, `requestFullscreen` inside the click dispatch), console errors only the known harness `net::ERR_FAILED`.
- **Not verified:** real GPU, a real phone, touch, the true feel; whether the breathing is composited on a real GPU (the trace says it is eligible).

## 2026-10-10 — V185: OmniStar boot screen (branding + animated logo)

- **Branding:** company = OmniStar, product = OmniOS ("OmniReality was always a placeholder"). Boot title `⟐mniReality` -> wordmark `OmniStar` with a small `OmniOS` subtitle; tab `<title>` `OmniOS`; Global Bar logo tooltip `⟐OmniOS` (the ⟐ glyph stays); Dev dump `app` `OmniOS V185`; user guide README and page 1 say OmniOS (README names OmniStar once as the company). NOT renamed: code identifiers, `OmniRealityGrid*`, files, `omni:*` keys, events, the concept words Reality / Realities, and the `OmniReality` layer name in OmniBrowserSpace (it is a layer of the space hierarchy, not the product).
- **Boot animation:** `boot/OmniStarBoot.js` (classic script, no module graph) + CSS in `index.html`. A 4-pointed star rolls in from the left (rotation = distance / radius, ease-out cubic, 1.5 s), lands after the word, snaps to 5 points (250 ms, small pop), morphs to 12 points over 700 ms while spinning up, then turns once per 10 s. The word is revealed behind the star's trailing edge by a black cover that slides with it. Roll, pop and spin are Web Animations (translate / rotate / scale), so they keep playing while main.js blocks the main thread; the morph is one `starPoints()`-based polar profile (120 samples) lerped per sample. A 2D-canvas star field (80 stars, 40 under 700 px) fades in at landing: slow drift, twinkle, at most 8 (4 on phones) faint thin constellation lines. Pointer move anywhere pulls stars gently toward the logo star (0.15), hovering / focusing / touching Enter more (0.5, max pull 40% of the distance); Enter click converges them and fades in 500 ms. `main.js` is UNCHANGED (fullscreen request, playEntryAnimation, dismissBoot as before; the boot script's own click listener only records a time stamp). Reduced motion: final state at once (static 12-point star, 40 static stars, no loop). Design, timeline and rules: `docs/architecture/OMNISTAR_BOOT_DESIGN.md`.
- **Also changed:** the JSZip `<script>` in `index.html` got `defer` (it blocked parsing of `<body>`, so the boot screen could not paint until the CDN answered; deferred scripts still run before modules, `window.JSZip` is set before main.js evaluates). `#omni-boot` gets `overflow: hidden`.
- **Tests (jsdom):** see the run results in the V185 reply; the only retargeted-copy edits are tests that hard-code the dump `app` string `OmniReality V184` -> `OmniOS V185`.
- **Real Chromium (software GL):** screenshots at 0.3 / 1.0 / 1.8 / 2.6 / 6 s, hover, 150 ms after click, at 1280x720 and 390x844, plus reduced motion; rAF script cost per frame p50 0.2 ms / p95 0.4 ms (desktop) and 0.1 / 0.3 ms (390px); full app still enters, `requestFullscreen` called inside the click dispatch, boot removed, loop stopped, no new console errors (the two `ERR_FAILED` are the harness aborting howler and a video).
- **Not built:** per-device star count tuning, sound, a skip button. **Not verified:** real GPU, a real phone, touch, the true feel of the animation.

## 2026-10-10 — V184: Claude Check, a DEV-ONLY checklist and feedback panel

- **What:** a panel in the ⟐Developer drawer (slot 7, item `⟐DevClaudeCheck`; no ribbon / dock button) where Claude puts what to check each iteration (checklist items, the failed / skipped ones carried from earlier versions, "what I'm looking for" questions, known issues) and where the developer marks Pass / Fail / Skip with notes, answers, writes a message and copies ONE compact JSON report (`omni-claude-report/1`) to paste back. Design, schemas, carry-over rule and limits: `docs/omniproducts/CLAUDE_CHECK_DESIGN.md`.
- **New files:** `ui/DevClaudeCheckPanel.js` (panel on `OmniSettingsPanelBase`, text only via textContent), `utils/DevClaudeCheckData.js` (pure validation / state / carry-over / report), `data/ClaudeCheckData.js` (GENERATED), `tools/build-claude-check.mjs` (generator: TestingChecklist.json categories + `ClaudeCheckAsk.json` -> data file; stable ids `slug(category).slug(feature)` with duplicate detection; derived priority and device), `docs/dev/Roles/Developer/ClaudeCheckAsk.json` (hand-written V184 content), `docs/dev/Roles/Developer/ITERATION_PROTOCOL.md` (standing per-iteration steps including the new Claude Check step).
- **Generated for V184:** 108 checks from 9 TestingChecklist categories (V176, V177, V178, V179, V180 user guide, V181, V182, V183, and the new `Claude Check (V184)`), 7 asks, 9 known issues. MISSING (no checklist category exists): V174, V175. Priority high on 29 items (V182 / V183 categories and "regress" / "persist"); devices: 14 phone, 3 touch, 2 gpu, rest any.
- **Carry-over:** fail / skip results of an older stored version are listed above the new checks with a "from V183" tag; passes drop; newest version with a result for an id decides; history capped to 3 versions; state capped at about 200 KB (`omni:claude-check-v1`).
- **App state:** the Dump comes from `DevOmniStoreSettingsPanel` through a new event `omni:dev-dump-get` (one 5th window listener there; no Dev-to-Dev import); a minimal own dump is the fallback.
- **Changed:** `main.js` (import, one `addModule`, drawer slot 7); `utils/DevOmniStoreData.js` dump `app` string V183 -> V184; `ui/DevOmniStoreSettingsPanel.js` (dump event); user guide page 9 (pointer only, header bumped) and the maintenance guide (rule 10).
- **Tests (jsdom):** new `v184_model_test` (54 ok), `v184_ui_test` (48 ok), `v184_nodev_test` (18 ok), 0 fail; V176-V183 suites retargeted to V184 match their V183 results exactly (`t/run184.out`), known failures unchanged (v165 3, v166 10, v169 10, v170 3, hands 1, integ 2, axinator 1, behavior_integ 2). Retargeted copies edited only for: the dump `app` string (`v182_dev_test`, `v183_nodes_test`) and the Dev store panel's window-listener count 4 -> 5 (`g181_v177_ui_test`). `node --check` passes on all 229 .js / .mjs files.
- **Real Chromium (software GL), 1280x720 and 390x844:** opened through the real drawer path (Developer > slot 7); 3 passes, 2 fails with notes, 1 skip, 2 answers and a message entered; Copy report read back from the real clipboard (permission granted): 6,572 bytes without state, 9,366 bytes with the real Dump (stateSource devstore-dump); reload kept marks, answers, message; a simulated version bump showed "Carried over (3)" above the checks with "from V183" tags and the old notes; no horizontal scroll (458/458 body at desktop, 388/388 at 390px); hostile `<b>` / `<script>` text in a note and the message stayed text; no console or page errors.
- **Not built:** answer export / import file, a paste-back importer, a node form, automatic generation, ribbon / dock button. **Not verified:** real GPU, a real phone, touch.

## 2026-10-09 — V183: StoreItemNode and OmniValueNode as OmniNode types (BuildOrder item 7)

- **Registry decision (b):** ordinary OmniNode nodes with `data.nodeKind` (`storeItem` / `omniValue`) + reference fields, `data.geometry` marker `StoreItemNode` / `OmniValueNode`. Inspector, Timeline, NodeBehavior, grouping, duplicate and save work through `mesh.userData.nodeId` and the created / restored events, unchanged. Rejected: (a) the store scene's pooled shelf meshes (pooled, unlit, not persistent; they never become nodes) and (c) the NodeLoader formation registry (no kind persistence, no Inspector path). Evidence and shapes in `docs/omniproducts/OMNISTORE_NODES_DESIGN.md`.
- **New:** `utils/OmniNodeKinds.js` (pure descriptions, `pairInfo`, ref-counted capped texture cache, live mesh registry), `systems/OmniStoreNodes.js` (pin request, rAF-coalesced refresh, edge rate labels, dev test nodes), `ui/OmniNodeKindInspector.js` (block inside Appearance; still 12 strip sections). `OmniStoreModel.peekStore` (read without creating a store).
- **Behaviour:** reference-only saves (~0.9 KB per node); live name / price / stock / emoji / balance; missing state (grey, "Missing product / store / value type", never throws, never creates a store); duplicate = another reference; delete never deletes the product or type; 2 shared pinned geometries and shared capped textures. Conversion = a real edge between two value nodes; its label and the Edge Inspector show the model rate both ways, "no direct rate", and arbitrage warnings; the rate is never stored.
- **Entry points:** Exchange "Pin to my space" (own row, fits at 390px), Wallet row pin, OmniTalent "Pin this value type", ⟐N picker entries Store item / Value type with the normal place click (no 9th OmniDraw slot, no 13th Inspector section). On a phone the Inspector opens Appearance for these nodes. Pins drop 6 units ahead without a floor clamp (the store camera sits below y=0.5).
- **Dev:** `DevOmniStoreSettings` readout + Create 50 / Remove test nodes only; no user module imports a Dev file (static test).
- **Tests:** new `v183_nodes_test` (152 ok, 0 fail) and `v183_nodev_test` (14 ok, 0 fail). V176-V182 suites retargeted to V183 match their V182 results exactly (`t/run183.out`): known failures unchanged (v165 3, v166 10, v169 10, v170 3, hands 1, integ 2, axinator 1, behavior_integ 2); the only changed test is `v182_dev_test` (dump `app` string `OmniReality V182` -> `V183`). `node --check` on all 224 .js files passes (re-run after the last edits).
- **Real Chromium (software GL), 1280x720 and 390x844:** pin from the exchange puts the node centred in front of the camera with its emoji; real click opens the Inspector block; a catalog price/stock edit changes the node label and the open block; deleting the product greys the node (888888, Missing product); wallet + OmniTalent pins make two value nodes, an edge shows `3 Bells -> 1 Credits / 1 Credits -> 3 Bells`; reload restores 3 nodes and the label; 50 test nodes add 46 scene textures and 0 geometries (53 cached glyph/label textures, 107 references), removal returns to the starting 14 textures. Found and fixed: a pin was clamped to y>=0.5 (off-screen at 390px because the store camera sits at y=-8); every node creation loaded the Inspector and leaked a preview WebGL context, so 50 nodes made the browser drop the main canvas (now quiet creates are skipped and the preview context is released; 5 contexts throughout). On a phone the Inspector now opens Appearance for these nodes.
- **Not built:** executing a conversion from a node, buying in place, a rate chart on the edge, an Inspector / ribbon Create button. Not verified: real GPU, phone, touch.

## 2026-10-09 — V182: store types as data and several stores (BuildOrder item 6)

- **Types:** `utils/OmniStoreTypes.js` (pure, user-safe): schema `omni-store-type/1`, `validateType` (untrusted-input safe), built-ins `produce` (identical to the V181 store), `bakery` (island, 20 products), `electronics` (aisle, 21 products), `blank`; dev extras via `registerType`; `accepts` / `acceptedForms`.
- **Model:** `utils/OmniStoreModel.js`: stores keyed by id, per-identity `active` (persisted in `omni:store-v1`, version stays 1, old files load as one produce store), `createStore`, `createStoreFromType` (idempotent by ownerId, writes layout / theme / backdrop, own free anchor), `listStores`, `setActiveStore`, `renameStore`, `deleteStore`; caps 12 per identity / 16 in all / 3 MB; undo scoped by `storeId`; wallet global, lists per store; accepted forms enforced in plan / buy / sell / checkout.
- **Scene:** `systems/OmniStoreScene.js` `_storeSwitched()` rebuilds pooled slots and furniture in place and flies the camera; HUD store chip + menu.
- **UI:** Stores tab (`ui/OmniStoreStoresUI.js`), catalog / AI prompt on the active store, Exchange spokes follow accepted forms; dev panel type editor and store list; Dump state with stores / active / anchors.
- **Tests:** v182 suites (types, model, forms, scene, ui, dev, nodev) pass; V176-V181 suites match their baselines except the two adjusted for legitimate changes (V178 hostile snapshot now uses the active store's owner; V176 `acceptForms` returns the original array when all forms are taken).
- **Real Chromium (software GL):** 3 stores at anchors [0,3,-40], [150,3,-40], [0,3,110]; 20 switches via the HUD chip leave meshes 115, slots 24, textures 16, GPU geometries 64 and textures 23 unchanged; reload keeps the active store; deleting the active store falls back and hides the chip; 390px has no horizontal scroll. 2 console errors `net::ERR_FAILED` (same resource-load error as V181).
- **Not built:** mall hub, doors, several stores at once, StoreItemNode / OmniValueNode, real payments. Not verified: real GPU, phone, touch.

## 2026-10-09 — V181: store location, all emojis, D3 views, OmniTalent panel, arbitrage guard (BuildOrder item 5)

- **Store location:** setting `anchor [x,y,z]` (default 0,3,-40; x/z +-500, y -200..300, NaN rejected, migrated, reset). `OmniStoreScene.setAnchor` / `placeAtCamera` move the live store, re-aim flights, translate the camera and orbit target when viewing. Look tab > Location (X/Y/Z, Reset, Place at my camera). Dev dump has the anchor.
- **All emojis:** `data/OmniEmojiData.js` (1,914 fully-qualified emoji, no skin tones, 122,700 bytes, from emojibase-data 17.0.0 via `tools/build-emoji-data.mjs`); `ui/OmniEmojiPicker.js` (search, 9 groups, recents `omni:store-emoji-recent-v1`, max 24); demo store `utils/OmniEmojiCatalog.js` loaded from the Catalog tab through the normal validator / import / undo. Limits: products 500 -> 3000, emoji 16 -> 32; meshes stay bounded by paging (1,930 products = 121 meshes in Chromium).
- **D3 views:** `utils/OmniValueViews.js` + `ui/OmniValueCharts.js`; exchange switcher Radial wheel / Sunburst / Treemap / Sankey, forms at level 0 and the quote in `#exchange-chart-slot` at levels 1-2; importmap pins d3@7.9.0 and d3-sankey@0.12.3.
- **OmniTalent panel:** `ui/OmniValuePanel.js` (standalone; OmniTalent is docs only), ribbon Realities > Value > Talent, drawer ⟐OmniTalent.
- **Arbitrage guard:** `findArbitrageLoops`, `arbitrageForPath`, `quote().arbitrage`, block `arbitrage-loop`; warnings in the exchange, OmniTalent and Dev panels. Seeded rates: no loop.
- **Tests:** new `v181_anchor_test` (41), `v181_emoji_test` (71), `v181_value_test` (52), `v181_ui_test` (42); V177/V178 suites updated for the new caps (3000 products, 32 emoji, 5 dev sections, All emojis button); older suites unchanged with only their known failures. Real Chromium 1280x720 and 390x844 checked (see DeveloperQueue 62-66).
- **Docs:** `OMNISTORE_V181_DESIGN.md`, user guide chapter 8, README mismatch 8 fixed.

## 2026-10-09 — V179: swappable store layouts: shelf / ring / aisle / island (BuildOrder item 4)

- **New pure module `utils/OmniStoreLayouts.js`** (distinct from `utils/OmniStoreLayout.js`): registry `{id,name,short,icon,description,build(ctx)}` returning `{slots[{x,y,z,ry,rx,scale}], furniture[{kind plank|pillar|floor|table|wall|rail}], camera{pose(sizeCtx),stops|null}, bounds, perPageMax}`. Unknown id falls back to shelf; count is clamped to 60. Shared `fitDistance` / `shiftFor` camera maths (shelf equals V178's flyToShelf maths). `computeBounds`, `layoutStats`, `slotNormal`.
- **Layouts:** shelf (unchanged), ring (tiers of 30, phone 12, faces the centre, outside pose or inside pose at the centre, Enter toggle), aisle (pairs of bays of up to 6, phone 4, products tilted toward the entrance, stops entrance + bay 1..P, buttons not arrow keys), island (tiered table, columns ceil(sqrt(1.5n)) 3..10, phone 5, rows rise and tilt).
- **Scene (`systems/OmniStoreScene.js`):** in-place rebuild with pooled slot meshes and pooled furniture meshes (plank, plane, box, cylinder, annulus), 9 shared geometries, shared materials (floor = plank colour x0.72), `flyToLayout` (free viewport, orbit-target semantics, 80-unit rule; `flyToShelf` kept as alias), `setLayout` / `previewLayoutSet` / `clearPreview`, selector rings oriented along the slot normal, furniture occludes picking in non-shelf layouts, furniture trimmed to the shelf baseline on close, stats gain layout/furniture mesh counts. HUD third row: layout chip (cycles), stop prev/next, Enter/Exit; the recentre button resets view and stop.
- **Settings:** `layout` per store in `omni:store-settings-v1` (version stays 1, missing or unknown -> shelf, presets and Reset look keep it). User Look tab has a 4-card radiogroup (icon, name, description, live). Dev panel: record layout select (all 4), Preview layout / End preview (temporary, not persisted, only while open, does not switch the active store), per-layout readout, layouts in Dump state.
- **Docs:** new `docs/omniproducts/OMNISTORE_LAYOUTS_DESIGN.md`; OMNISTORE_SETTINGS_DESIGN.md and OMNISTORE_DESIGN.md updated; BuildOrder item 4 DONE; DeveloperQueue item 60; TestingChecklist category added.
- **Found and fixed:** preview set while closed leaked into the next open (now needs open); picking a layout in the user panel did not end a preview (look handler now clears it); island columns off by one at 60 (ceil with epsilon); stale aisle stop after the page size shrank (clamped and flown); ring bounds over-estimated by sqrt2 (circles use r); aisle uprights occluded products (moved behind them); test pick checks wrongly flagged legitimate occlusion.
- **Verification:** `node --check` on every .js; new `v179_test` ALL OK (182+ checks); snapshot of 96 shelf scenarios V178 vs V179 byte-identical; V170-V178 suites retargeted at V179 with FAIL counts equal to the V178 baselines (known pre-existing failures unchanged); two V177 UI assertions that were obsolete (read-only layout row, "not built" options) rewritten. Real Chromium (Playwright, software GL) at 1280x720 and 390x844: all four layouts via selector and chip, hover and select, paging with a 40-product catalog, 60 per page (no clipping, dome encloses), close/reopen and reload keep the layout.
- **Meshes (visible, half discs, jsdom):** at 24: shelf 53, ring 50, aisle 62, island 55; at 60: shelf 131, ring 123, aisle 140, island 130. Worst case all discs at 60: 193 / 185 / 202 / 191. Geometries stay at 9.
- **Not verified:** real GPU, real phone, real touch (software GL only; the frame rate is meaningless); the visual quality of ring-inside at phone size (products large on a small ring); arrow-key navigation (deliberately unbound).

## 2026-10-09 — V178: user-facing catalog import + AI template + manual product editing (BuildOrder item 3)

- **Catalog tab in `OmniStoreSettings`** (`ui/OmniStoreCatalogUI.js`, mounted lazily by `ui/OmniStoreSettingsPanel.js`, which now has tabs Look | Catalog and the wide 460 px panel): a four-step accordion with check marks. 1 Describe your store (textarea, count chips 10 / 25 / 50 / 100, category hint, payment-form checkboxes from the real payable value types; Copy AI prompt, Copy blank template, Download template .json; a "Show the prompt" viewer as the clipboard fallback). 2 Paste the AI's answer (textarea or .json file, auto-check). 3 Check (preview table with emoji, name, category, shape, accepted forms + grades, stock, status; counts; plain-language per-row messages; Copy fix-it prompt). 4 Import (Merge: same id OR same name updates; Replace: inline confirm with counts; success summary; Undo last import). The user panel and the new UI import nothing from a Dev module (a test greps the imports and loads the panel with the dev modules blocked).
- **`utils/OmniStoreCatalogSchema.js` (still pure):** `extractJson(text)` (fences, prose around, bare array wrapped, single product wrapped, BOM; never repairs: curly quotes, trailing commas with line number, comments and cut-off text are reported), `buildAiPrompt` options object (description, count, categoryHint, acceptedTypes, blank; the V177 call is unchanged in meaning; value types over 12 are grouped by quality scale so the length stays bounded: 3.3 k characters with the 8 payable types), `buildExample` / `buildTemplate`, `buildFixPrompt` (every error + only the offending products + allowed types, asks for the full corrected JSON, capped at 12 rows), `plainMessage`, `validateProduct` (one product through the same validator). Row `notes[]` for harmless facts (a generated id no longer makes a row "warn"). `category` is now free text <= 24 characters (it was fruit / vegetable only, which made a bakery's "bread" a warning); `vegetable` keeps its green tile tint, everything else the fruit tint; a missing category becomes "other".
- **`utils/OmniStoreModel.js`:** `addProduct`, `updateProduct`, `removeProduct` (also drops its window / wish / cart items), `removeAllProducts`, `duplicateProduct`, all validated by `validateProduct` + `sanitizeProduct`, event `omni:store-changed` (`product-add` / `-update` / `-remove` / `-remove-all`); `importProducts` option `matchBy:'id+name'` and `previewImport()`; `rememberUndo` / `getUndo` / `undoLast` / `clearUndo` with a persisted last snapshot in localStorage `omni:store-undo-v1` (<= 1,000,000 characters; images dropped first, then memory-only; the stored copy is removed on a quota error so a reload can never undo to an older import). A store whose product list was emptied on purpose is no longer re-seeded on reload (only a missing / unusable list is).
- **Manual editing UI:** product list (search, 20 per page, Edit / Copy / Del with inline confirm), + Add product, Export catalog (download + clipboard), Delete all products (inline confirm). Edit form: name, emoji + 24 quick-picks, category, section checkboxes, shape, image / video links with the "shown on the shelf" selector (a kind is selectable only once its link exists, the `setActiveMedia` rule), accepted forms rows (type, amount, grade of that type; add / remove), stock, note; live validation with the same validator, Save disabled while there is an error.
- **Found in Chromium and fixed:** the 42vh phone sheet was too short for the flow and the first 72vh version hid the whole shelf; the Catalog tab is now a 56vh sheet and "Show in store" minimises the sheet on a phone. A generated id made every id-less row "warn" (9 ready became 0 ready); fixed with `notes[]`.
- **Changed on purpose:** the V177 data test asserted that category "meat" is a warning that becomes "fruit"; it is now accepted as free text (assertion updated). The dev "Copy AI prompt" wording changed slightly (same content, value types listed by id / name / unit / qualities; no tier).
- Verified: `node --check` on all 212 .js; new jsdom suites `v178_data_test` (extractJson 23 cases, prompt contents / length / example validity, fix-it prompt, model CRUD / caps / list cleanup / persistence, undo in memory / after reload / quota / over-cap / hostile snapshot), `v178_ui_test` (4-step flow, clipboard, preview rows and counts, merge / replace / name matching / undo / reload undo, manual add / edit / duplicate / delete / delete all / pages / search / export, shelf follows, listener balance) and `v178_nodev_test`; V170-V177 suites retargeted (same known failures as V177: v165, v166, v169, v170 counts, integ, axinator, hands readout, behavior_integ); real Chromium via Playwright at 1280x720 and 390x844 with a realistic fenced AI reply (12 bakery products, 2 deliberate mistakes, a trailing-comma reply, a corrected bare array), merge, replace with confirm, undo, reload + undo, manual add / edit / duplicate / delete, export, delete all, real clipboard (permission granted) and real downloads, screenshots looked at.
- Not verified: the system clipboard / file download in a normal (non-headless) browser, real AI output variety (only a hand-written realistic reply was used), a real phone or touch, real GPU. On a phone the sheet still covers the bottom hands (like the other sheets). An empty store shows an empty shelf wall with no hint in the scene (the panel says it). `WindowManager.watchPanelOpacity` leaks one `omni:admin-settings-saved` listener per panel destroy (pre-existing, not touched).

## 2026-10-09 — V177: OmniStoreSettings (user) + DevOmniStoreSettings (dev only)

- **Convention (decided today):** `<System>Settings` = for the USER (Admin area); `Dev<System>Settings` = for the DEVELOPER and Claude (testing, handing over information, trying things). A user-facing setting never depends on the dev panel. Written up in the new `docs/omniproducts/OMNISTORE_SETTINGS_DESIGN.md`; `ui/OmniSettingsPanelBase.js` is the neutral shared shell (single-init guard, WindowManager, drag, phone bottom sheet) both panels extend.
- **User side:** `utils/OmniStoreSettings.js` (no DOM, `omni:store-settings-v1`, per store id: name, colours hover / selected / shelfRim / shelfBack / shelfPlank / backdrop-override, backdrop none | solid | gradient + opacity; 4 built-in presets Market Wood (= the V176 look), Fresh Green, Night Market, Clean White + the user's own; events `omni:store-settings-changed`, input `omni:store-settings-set`). `ui/OmniStoreSettingsPanel.js` in Admin slot 19 (`main.js` specialSlots) and ribbon Realities > Value > "Store Settings": colour pickers + hex fields, backdrop controls, presets (save / delete), Reset to default (keeps the name), Open store, read-only "Layout: Shelf wall (more layouts coming)". Edits are debounced 60 ms into one patch.
- **Scene:** `systems/OmniStoreScene.js` no longer hard-codes colours: the five shared materials are recoloured in place (no shelf rebuild; hover / selected apply to the shelf selector rings and the HUD chip accents; SANDBOX badge colour is fixed). Backdrop = one inward sphere (R 120) under the shelf group, disposed on close / mode none. Store name shows in the HUD title. The shelf is re-framed around an open settings panel (event `omni:store-panel-changed`; on phones the HUD steps aside like it does for the exchange sheet).
- **Dev side:** `ui/DevOmniStoreSettingsPanel.js` in the existing ⟐Developer drawer group slot 6 (no new menu needed) and ribbon "Dev Store" (DEV in the tooltip name, "DEV ONLY." in the description); red DEV ONLY badge + banner. Sections: a) store type records (`utils/DevOmniStoreData.js`, `omni:dev-store-v1`; record #1 = produce stand; `layout` is data only, only `shelf` exists), b) catalog JSON export / validate / import merge | replace with a preview before applying and one-step undo, "Copy AI prompt + schema" (prototype), c) items per page 6..60 (the scene respects it; slot and plank pools grow on demand, default 24 unchanged), grant sandbox value, reset ledger / store (two clicks), live readout (products, meshes, textures, videos, draw calls via `renderer.info`, fps measured from the scene's own `update(delta)`: GlobalBar's fps is private to the bar, there is no feed), Dump state (compact JSON copy), d) Notes for Claude.
- **Schema:** `utils/OmniStoreCatalogSchema.js` (pure) `omni-store-catalog/1`: untrusted input, strings only, no `<` `>`, length / count caps (errors, not silent cuts), numbers clamped, unknown value types / quality grades are errors (never invented), image http(s) / `data:image` <= 512 KB (<= 1.5 MB per catalog), video http(s) only, `javascript:` / `file:` / relative / SVG data rejected, output rebuilt field by field (prototype-pollution keys go nowhere). Export -> validate -> replace import -> export is identical (tested).
- `utils/OmniStoreModel.js`: `importProducts` (merge keeps reviews / stats / lifecycle of existing products), `snapshotCatalog` / `restoreCatalog`, `resetStore`; products cap 200 -> 500, name cap 60 -> 80, optional product `note`.
- Found in Chromium and fixed: (1) a depth-less backdrop drawn first was painted over by the app's wallpaper sphere (`WallpaperSphere`, renderOrder -2, depthWrite false) so nothing showed; the dome is now renderOrder -1.5 and writes depth while opaque; (2) first panel placement ran under the dock and covered the left end of the shelf (panel now clamped above the dock and the shelf is framed beside it); (3) the "Reset" / "Open store" buttons sat below the fold (moved to the top of the panel); (4) on phones the HUD plus a 50vh sheet left about 85 px for the shelf (HUD steps aside, sheet 42vh, shelf kept below the top hands).
- Verified: `node --check` on all 211 .js; new jsdom suites `v177_data_test` (settings, dev data, schema, round trip, 40+ invalid-input cases, merge / replace / undo), `v177_ui_test` (scene colours live and without rebuild, backdrop create / dispose / close, per page, stats, both panels, listener balance, destroy) and `v177_nodev_test` (user panel runs with the dev modules blocked); V170-V176 suites re-run at V177 with only the known failures (v169's "every ribbon button exercised" now also lists the two new ribbon buttons); real Chromium (software GL) at 1280x720 and 390x844 (33 checks each, no page errors): store open, settings open, colours / backdrop / presets / name changed with screenshots, hover and selected rings with the new colours, dev export / validate / replace import (3 products with emoji on the shelf) / undo, an invalid catalog (errors shown, nothing applied), items per page 8 and 60, Dump state, `elementFromPoint` on the panel buttons, no overlap with ribbon / dock / hands (desktop).
- Not verified: a real GPU or phone (fps in the readout was 1 on software GL), touch input, the system clipboard from the buttons in a normal (non-headless) browser, the download file, the camera leaving the dome (the app clamps the camera near the origin, max about 80 from the store anchor, so the dome always encloses it; the "hide when far" defence is jsdom-tested only), the ☰ hand-menu path to the ⟐Admin / ⟐Developer panels (the slots were clicked in the open indexed panels in Chromium: Admin 19 and Developer 6 both open their panel), the exact look of a translucent backdrop on a bright wallpaper.

## 2026-10-08 — V176: OmniValue + OmniStore + exchange radial (sandbox only)

- New `utils/OmniValueModel.js` (no DOM, `omni:value-v1`): value types with tiers, graded quality scales and channels; pairwise conversion edges (no global currency); `quote()` finds paths up to 3 edges, applies quality weighting and fees (rounded UP to the type step) and STATES the per-type remainder; per-identity accounts, ledger and transaction log; `declaredIntent` hook (Desire, forward only). Events `omni:value-changed`, `omni:value-trade`. All value is fake; no payments, no network.
- New `utils/OmniStoreModel.js` (`omni:store-v1`): per-identity store (4 identity sections + 3 media lenses), 16 fruit/veg products, one list model (window / wish / cart), compare, checkout, `buyNow` / `sellNow`, `toHierarchy()` / `toFlows()` for V177.
- New `systems/OmniStoreScene.js`: 24-slot pooled shelf of cubes and double-sided discs (emoji / image / video textures, ref-counted, video cap 4); hover, click, pagination; opens on `omni:store-open` / `omni:store-close`; products are not OmniNodes. `utils/OmniStoreLayout.js` keeps the HUD, panel and camera framing clear of the hands.
- New `ui/OmniExchangeRadial.js` (product centre, exchange-form spokes, buy / sell, 3 descend levels, list tab with compare, `#exchange-chart-slot`, draggable panel, bottom sheet at <= 700px) and `ui/OmniWalletPanel.js`. Drawer entries ⟐OmniStore / ⟐OmniValue, ribbon Realities "Value" group, modules added once in `main.js`.
- Found in Chromium: the first exchange panel overlapped the right hands and scrolled the wheel away (fixed: hand-aware placement, one action row); a full-height phone sheet hid the shelf (sheet now 66vh and the HUD steps aside while it is open).
- Not checked: real GPU, video textures on real devices, touch input. On 390x844 the fourth spoke needs a scroll inside the sheet.
- Docs: `omniproducts/OMNIVALUE_DESIGN.md`, `OMNISTORE_DESIGN.md`, new `OMNIVALUE_STORE_EXCHANGE_BUILD.md`.

## 2026-10-08 — V175: tunnels less transparent, icosahedron nodes more transparent

- `data/OmniAxinatorData.js`: `HAND_TUNNEL_OPACITY_SCALE` 0.7 -> 1.2 (tunnel body 0.07 -> 0.12, grid 0.434 -> 0.744) and `HAND_NODE_OPACITY_SCALE` 0.63 -> 0.3 (node fill 0.0504 -> 0.024, edge 0.4095 -> 0.195, dark outline 0.315 -> 0.15). The node scale is no longer derived from the tunnel scale. No engine change; both are multipliers read by `systems/OmniAxinator.js`.
- Node labels, hover/pulse glow and the root core are unchanged (only base opacities scale). Not checked by eye: feel on a white vs black wallpaper; if the nodes are too faint or the tunnels too strong, these two constants are the only knobs.


## 2026-10-07 — V174: summon button for the bottom hands (LH / RH)

- The ⟐Hands dock icon (V169) shows/hides the top hands. Added the same for the bottom pair: a second pinned dock icon ⚉ "⟐Hands (LH / RH)", a ribbon Hands-tab button, and a "Show bottom hands (LH / RH)" row in the ⟐OmniHands panel. Events `omni:hands-bottom-set` / `omni:hands-bottom-state`; `utils/OmniHandBanner.js` adds class `omni-hands-bottom-off`; stored in `omni:hands-bottom-v1`; default shown. Hiding never closes a pad.
- `ui/Dock.js`: the left wing was a fixed 64px, which left a second pinned icon underneath `#dock-tray` (found in Chromium: not topmost). It now grows to fit (min 64px / 40px on phones).
- Checked in real Chromium at 1280x720: both dock icons are topmost, clicking hides/shows bl+br independently of tl+tr, no new page errors. Not checked: phone width, the ribbon button and settings row clicked in the browser, pad state while bottom hands are hidden.


## 2026-10-07 — V173: top hands shown again by default

- V171 hid the top ⟐OmniHand / ⟐ConsciousHand matrices by default; the person then reported both hands missing. `utils/OmniHandBanner.js` default is shown again; storage key bumped to `omni:hands-banner-v3` so a V171/V172 hidden state does not persist. The ⟐Hands dock icon, ribbon Hands tab and ⟐OmniHands panel still toggle it.
- Open question: what exactly sat in the "top middle" the person wanted removed (nothing hand-related is in the top middle in a fresh boot); not changed.


## 2026-10-07 — V172: OmniChronos player, Premiere-style sequencer, node "Time" property

The playhead IS Primary Time: playing or scrubbing the timeline moves `utils/PrimaryTime.js`, which `modules/ChronosFloorClock.js` and `modules/ChronosRealityNode.js` already read every frame (verified: neither caches or keeps its own timer, so neither was changed).

- `utils/OmniTimeline.js` (new, no DOM): the project timeline store — tracks, clips (start / duration / inPoint / loop / label / colour), keyframes (clip-source time, 5 ease modes), markers, work area, zoom, snap. Persisted in `omni:timeline-v1` (versioned, sanitised on load, capped, debounced save). Events `omni:timeline-changed {kind}` and `omni:timeline-playhead {t}`. Also snapping math, split / duplicate / trim helpers, keyframe interpolation, timecode (HH:MM:SS:FF at 30 fps) and the transport (`seek`, `step`, play, speed, scrub pause / resume).
- `utils/PrimaryTime.js`: `play()` / `pause()` / `setSpeed()` now announce `omni:primarytime-state {playing, speed}` when the value really changes (backward compatible; nothing else listens).
- `systems/OmniTimelinePlayer.js` (new module, added in `main.js` right after OmniChronos): evaluates the timeline every frame against the real scene. Handles `omni:timeline-play-set / -step / -seek / -add-selected / -marker-add`, so the ribbon works with the Chronos window closed. A node with a clip on an audible track is shown only while the playhead is inside it; keyframes write straight to the node's mesh. Nodes without clips are never touched; muted / non-soloed tracks, a deleted clip, a disabled timeline or `destroy()` restore the node's pre-timeline visibility, position, scale, rotation, opacity and colour. Work-area out / loop handled while playing.
- `ui/OmniTimelineView.js` (new): the Premiere-style timeline. Canvas ruler (ticks adapt frames → seconds → minutes → hours), red playhead moved by `transform` only, markers, work-area bar, track headers (rename on double-click, M / S / L, ▸ keyframe sub-lanes), clips as coloured blocks (drag, edge trim, snapping, locked tracks refuse edits), diamonds on the sub-lanes (drag, right-click for ease / delete), context menu, ctrl+wheel / buttons / pinch zoom, culled to the visible range.
- `ui/OmniChronos.js`: now a larger, resizable, maximisable window. Desktop: EDITOR tab (Program Monitor + project / selected-clip strip on top, timeline below) and SETTINGS; phones (<= 700 px): PLAYER | TIMELINE | SETTINGS. The four old toggles moved to SETTINGS and keep their staged 💾 save and the `omni:chronos-toggle / -axis-set / -transparency-set` events. Keys (Space, ←/→, Shift+←/→, Home/End, I/O, M, C, Delete, +/-) are taken ONLY while the pointer is over the window or focus is inside it (capture listener + `stopImmediatePropagation`, so `m`, `c` etc. do not also hit main.js). CSS classes renamed `oc-*` → `chr-*` (OmniChat also defines `.oc-tab` / `.oc-header`).
- `utils/OmniInspectorSections.js` + `systems/OmniInspector.js`: new section `time` (◔, after Behavior; 12 sections): On timeline switch, Track (or New track), Start / Duration (+ timecode), Loop, property + "◇ At playhead", the clip's keyframes (value edit, delete, jump), Reveal on timeline. Two-way through `omni:timeline-changed`. Strip and ribbon Inspector tab pick it up from the shared list.
- `ui/OmniRibbon.js` Realities tab: new Chronos group (Chronos, Play with pressed state, Step ◀, Step ▶, To start, Add node, Marker). Key hints are "—" because the shortcuts only exist while the Chronos window is hovered (the ribbon honesty rule).
- Keyframe properties (applied to the mesh, so identical for OmniNode and NodeLoader nodes): position x / y / z, uniform scale, rotation Y (degrees), opacity, colour. Not supported: rotation X / Z, non-uniform scale, anything per-material.
- Tests: jsdom `v172_test.mjs` (204 checks, all pass); real Chromium `v172_real.mjs` at 1280x720 and 390x844; earlier suites re-run against V172 (differences listed in DeveloperQueue item 56).

---

## 2026-10-07 — V171: hands banner hidden by default

- `utils/OmniHandBanner.js`: default is now hidden on every screen size (V169/V170 showed it on desktop). Storage key bumped to `omni:hands-banner-v2` so an older stored choice cannot keep it visible. The ⟐Hands dock icon, the ribbon Hands tab and the ⟐OmniHands panel still bring it back, and the choice persists.
- Not run in a browser: change is a default value and key name only; `node --check` passed.


A chronological record of what's actually been built and shipped,
version by version — kept "just in case," separate from
`DeveloperQueue.md` (which is forward-looking, not historical). If
something breaks, this is where to check what changed and when.

Version numbers match the delivered zip filenames
(`OmniReality_Portfolio_V##.zip`). Entries only cover what's directly
confirmed from this build session — earlier history lives in the
project's own prior transcripts, not repeated here.

---

### V05
Baseline for this log. Included the 8 OmniSystem formations, the
particle engine (OmniExpressionator) with entrance/galaxy presets,
camera movement options, UserTimePanel, WindowInspectorTool, and the
initial OmniBrowserSpace layer system (5 layers: Object/Class/Domain/
Realm/Reality, gated by a single Room Scale toggle).

### V06
OmniBrowserSpace layer system rebuilt: expanded to the full 9-layer
list (Point → OmniReality), each layer given its own independent
visibility toggle (replacing the single Room Scale gate), Point given
a distinct solid-marker treatment instead of a wireframe. Two real
bugs found and fixed in the same pass: Object's visibility could be
silently overridden by texture-slot logic, and `_saveAll()` was
missing `roomScale`/`objectVisible`/`layers` entirely, risking silent
data loss on any shape change.

### V07
`docs/dev/Roles/Developer/DeveloperQueue.md` created — the first version
of the official forward-looking task queue.

### V08
Documentation pass: `HAND_TOGGLE_CONTROL_DESIGN.md` (the four hands
as toggle control surfaces), `OMNISENSE_DESIGN.md` (first real home
for OmniSense, pre-dating its later concrete definition), and
`SYSTEM_ACCESS_OVERVIEW_DESIGN.md` (permission/access overview,
distinguished directly from OmniComplexity).

### V09
Documentation pass: OmniBrand, the 4-tier Reality-grab ladder,
OmniPlayer identification badges (plus the Logic-style complexity-
level interface pattern), and the TopLeftDrawer parity gap identified
in the queue.

### V10
`OmniPlatform.js` (the landing rings + ripple effect) made
configurable — ring count and ripple distance, previously hardcoded,
now live-adjustable and persisted. `OmniFloor.js` built as a new,
separate ground-plane module. `FloorSettingsPanel.js` added as Admin
slot 8.

### V11
`OmniFloor.js` rebuilt for real scale: sized to the actual scene
boundary (3000 units, matching `VoidBoundary.js`'s outer cube) instead
of an arbitrary small default, using a tiled, camera-windowed
approach merged into a single draw call for genuine low GPU cost.
`OmniTargeting.js` built — Zelda-style Z-Targeting, four inward-
pointing markers on the existing selection system, full shape/color/
texture customization, a CSS2D-style tooltip.

### V12
OmniKryptx keyboard view built inside `ui/OmniKeys.js` — a linearized
take on the OmniCryptexLab idea (vertical header strip, sections of
vertical sliders extending rightward). Made the keyboard's default
view. The pre-existing, previously-unwired "View" special key wired
up for the first time, to toggle between this and the normal QWERTY
view.

### V13
Documentation-only: `OMNISENSE_GLYPH_SYSTEM_DESIGN.md` — OmniGlyph/
OmniGlyphics, the internal-vs-external legend fork resolution,
Stationary Realities, tunnels-as-realities, the floor-becomes-wall
map concept, OmniScroll, and the founding lore.

### V14
The OmniSense zoom-out experience built: a literal reverse of
`playEntryAnimation()` (camera rises back to the exact original entry
position), paired with a new `reverse` mode on the entrance particle
preset (particles recede and fade in, rather than approach and fade
out). Wired to a new `omnisense-wrapper` panel entry (category/sub
panel, one slot for now). A real, separate bug found and fixed in the
same pass: `OmniTargeting` had been added to the panel-wrapper system
in V11 but never to `Drawer.js`'s own item list, making it genuinely
unreachable from the Left Drawer since it was built.

---

### V21
`modules/OmniCryptx.js` built — the core, tier-agnostic ring engine
underneath Admin/Standard/CustomOmniCryptx: nested rings sharing one
axis, radius growing with depth, innermost ring spinning fastest.
Clicking a ring's marker drills in — generates a new, smaller ring
stack centered on that marker's real world position, one fewer ring
type, recursively, only ever built the moment it's needed. Verified
directly, 22 checks, including the recursive drill-in itself and
correct cleanup through a full parent/child/grandchild chain.

### V22
Real bug fix, not a new feature: OmniKryptx's sections
(`ui/OmniKeys.js`) had been built as blank, generic 0–100 sliders
with no real meaning — a genuine misunderstanding, since they were
always meant to be the actual cryptex ring types, the same ones
`modules/OmniCryptx.js` uses for its 3D rings. Fixed by extracting a
shared `data/OmniCryptxTypes.js` module — both surfaces now read
from one real source of truth, confirmed directly (both render the
identical color for the identical type, not two coincidentally-
matching copies), and each of a section's slots now uses the right
widget for its real type (a range slider for Number, a text field
for a typed password, never a slider wearing a mismatched label).

### V23
OmniNotify's first real code — previously discussed in depth but
entirely undocumented-as-code until now. `ui/OmniAddressBar.js` built
as a genuinely reusable breadcrumb component (10 slots, ⟐ placeholder,
any panel can mount one). Integrated into `GlobalBar.js`'s own,
already-reserved top space for the main notification trigger —
deliberately not a new floating top-right element, since that would
have collided with ConsciousHand's existing corner. `ui/OmniNotifyPanel.js`
built as the real drop-down mechanic (open/close/outside-click), still
an honest empty shell with no real notification content yet. Each of
the four hands (`ui/Hand.js`) now mounts its own small address bar,
sliding in from whichever side that specific hand actually occupies —
confirmed directly, all four are distinct instances, not one shared
bar. 18 checks, all passing.

### V24
Tier 1 of the Reality-grab ladder made real:
`systems/OmniGrab.js` — grab any real node mesh (reusing OmniNode's
own registry via a new public `getAllMeshes()`, not a second,
parallel list), jitter continuously while held, drag toward any of
the four hands, and only a genuinely OPEN hand (its own hamburger
menu active, exposed via a new `dataset.handOpen` attribute on
`ui/Hand.js`) is a valid drop target — closed hands are excluded
entirely, not just declined. Dropping into an open hand condenses the
reality down and dispatches a real event carrying which hand and
which mesh; "structural aspects of that hand manifest on the reality"
is explicitly left for later, per the request — this system only
provides the real hook. Dropping outside any open hand triggers a
genuine snap-back release. One real bug caught and fixed in the same
pass: jitter originally used wall-clock `performance.now()` instead
of accumulating the passed `delta`, meaning frames landing in the
same millisecond — a real, common occurrence, not a rare edge case —
would have jittered identically; fixed to accumulate its own internal
clock like every other module in this project. 20 checks, all
passing.

### V25
The hardcoded Cross-formation landing room made real:
`modules/OmniLandingRoom.js` reuses the actual, existing Cross
positions (`crossDefs()`, now exported from
`ui/OmniSystemCreatorPanel.js` rather than duplicated) for its 7
nodes, each with a distinct, specified or randomly-assigned geometry
(Down=Box/"gridbox", Center=Sphere, Up=Octahedron, Back=Torus, the
rest random from a real, safe geometry pool) and a genuinely semi-
transparent panel. `ui/NavMapPanel.js` built as a real, reusable
fast-travel panel — "every Navbar will have one" — snapping the
camera to any node on click. This is also OmniNotify's first real
content: clicking a node now pushes an actual, correctly-worded
travel notice through the real `OmniNotifyPanel` (rebuilt from its
prior empty-shell state to genuinely hold and render a notification
history), confirmed end-to-end, not just dispatched into the void.
Also added `⟐NavMap` to `Drawer.js`'s real item list immediately —
directly applying the lesson from the OmniTargeting bug caught two
versions ago. 19 checks, all passing.

### V26
The OmniPlayer gaming interface — a large, multi-system build in one
pass. `data/OmniPlayerRealities.js`: 30 Core Realities x 5 Aspects
each (150 total), reusing the same "30" already meaningful elsewhere
in this project. `systems/OmniPlayerGame.js`: real collection logic,
truth-exposure on completing a reality, a 5-state emotional system
(Neutral/Curious/Focused/Alert/Triumphant), and real persistence.
`OmniPocket.js` extended with a genuine 4th tab ("Aspects") as real
inventory, per the explicit request, rather than a separate inventory
UI. `OmniExpressionator.js` gained a new `playerAura` preset — small,
camera-relative, continuous, reacting live to a real, generic
emotional-state event any OmniProduct can dispatch. Exposing a truth
pushes a real notification through the already-built OmniNotify
system. `ui/OmniPlayerDashboard.js`: 5 tabs, with Status and Visors
carrying real data and Boundaries/Languages/Skills left as honest,
clearly-labeled placeholders rather than invented content. 22 checks,
all passing, including the full real chain from a single collected
Aspect through to a real notification appearing in OmniNotifyPanel.

### V27
OmniUser built — the non-gamer counterpart to OmniPlayer, per the
explicit distinction given. `data/OmniUserWellness.js`: the 14
Dimensions of Wellness (Life through International), each a real
0–100 rating defaulting to a neutral 50, not 0. `systems/OmniUserProfile.js`:
real profile fields plus wellness state, with real persistence and
clamping (a value outside 0–100 is genuinely clamped, not silently
accepted). `ui/OmniUserPanel.js`: a real, separate panel — not a
Dashboard tab — toggled from a new button in `OmniPlayerDashboard`'s
own header, keeping the stated audience distinction real
structurally. Also made the Dashboard's Skills tab real: a genuine,
persisted "Number of Life Skills" count on `OmniPlayerGame`, replacing
what had been an honest placeholder, per the explicit request that
this be shown even with no fuller design given for what constitutes
a skill. One real bug caught and fixed in the same pass — an early,
nonsensical fallback chain in `getLifeSkillsCount()` — fixed before
it shipped. 18 checks, all passing, including the full end-to-end
connection from the real Dashboard button to the real, separate
OmniUserPanel opening.

### V29
OmniTargeting's orbit fixed to rotate on the Z-axis, per the tester
log's corrected command — markers moved to the XY plane and the
continuous spin now applies to `rotation.z`, not `.y`. Verified the
inward-pointing property genuinely still holds after rotation, not
just at rest (caught a real measurement bug of my own along the
way — checking a child's local quaternion doesn't account for a
rotating parent group; fixed to use the marker's world quaternion).
`utils/CameraTravel.js` extracted from `OmniInspector.js`'s own
`_goToObject()` — both it and the new `ToolTipMenu` now share one
real implementation instead of two. `OmniGrab.js` gained a public
`grabMesh()`, letting a button trigger the exact same grab as a
raycasted mousedown. `ui/ToolTipMenu.js` built: a real header above
every node (synced live against OmniNode's actual mesh registry, not
a fixed list), each with a QuickActionMenu offering Take Me There and
Grab — the latter a genuine mobile-friendly path into OmniGrab that
doesn't depend on the press-and-drag gesture at all. 18 checks, all
passing, including confirming OmniInspector's own button still works
correctly through the newly-shared utility.

### V35
OmniDraw split into Static/Dynamic, and the first real use of Desire/
PrimaryForce. `ui/OmniDrawModePicker.js` — `⟐OmniDraw` now opens a
real mode choice instead of one panel directly; the click itself
declares Desire (via the new, deliberately minimal
`utils/DesirePrimaryForce.js`), routing to `⟐OmniDrawStatic` or
`⟐OmniDrawDynamic`. `OmniDraw.js` updated to listen for its own
specific label rather than the bare one, which now belongs to the
picker; the `n` key updated to match. `ui/OmniDrawDynamic.js` built:
a string splits into a real word array and displays one word at a
time, in order, looping, shifting like a notification — reusing
Static's own real placement mechanism for its anchor rather than a
second one, and confirming PrimaryForce on real success. Rotation
styles, the command panel, and FilterMorphing capture are explicitly
deferred, matching the agreed scope. 15 checks, all passing — one
real environmental limitation hit and worked around correctly along
the way (Static's own WebGL-dependent preview setup can't run
headless; verified the label-routing fix by a signal that happens
before that unrelated, pre-existing crash point, not by pretending it
doesn't exist).

### V36
OmniJsonifier built — JSON tree construction for OmniDraw(Dynamic),
live and manual per branch, confirmed scope ("so we don't break
anything"): toggle a branch open, its direct children spawn as real
3D nodes with a genuine `parentId` (Dynamic's own flat ticker still
correctly sends `null` — a tree node never should, and now doesn't).
Close a branch and its children despawn via the already-real
`omni:node-delete-request`, recursively force-collapsing any nested
branch left open underneath rather than orphaning it. Multi-word
string leaves get a real `WordTicker` attached; single-value leaves
don't — extracted `WordTicker` into its own shared file first, since
it's confirmed a genuine, reusable "form," not specific to plain-
string Dynamic; both consumers now share one real implementation.
Also: `WindowManager`'s cascade start position moved from 24px to
170px, clearing OmniHand's own real top-left footprint instead of
spawning new panels on top of it. 17 checks, all passing, including
the trickiest one — a nested open branch correctly force-collapsing
when its parent closes, with no orphaned nodes left behind.

### V37
Real bug caught and fixed while tracing OmniJsonifier's own step-by-
step behavior, before testing hit it: `_loadJson()` never despawned
the previous tree before building a new one, meaning loading a
second JSON string would have left the first tree's nodes — and any
branch a user had opened — orphaned in the scene. Fixed by calling
the already-real `_collapseRecursive()` on the outgoing tree first,
which already handles despawning both a node's open children and the
node itself. 5 checks, all passing, confirming the previous tree's
root is genuinely removed and the new tree starts clean.

### V38
A real, global fix, not scoped to OmniJsonifier alone: `OmniNode.js`
only ever stored a node's real label in its own private internal
map, never on the mesh itself — `mesh.userData` only ever carried
`nodeId`. This is exactly why `ToolTipMenu`'s floating headers showed
the generic "⟐ Node" placeholder for every normal node, including
every one of OmniJsonifier's own JSON-key-labeled nodes. Fixed at the
actual source — `mesh.userData.label` is now set in both real
node-creation paths (fresh creation and restore-from-storage) — so
any system holding only a mesh reference (`ToolTipMenu`, and
whatever else later) can now read a node's real name directly,
globally, not just OmniNode's own internal bookkeeping.
`ToolTipMenu` updated to check this real field first, with the
existing special-object fallbacks (landing room panels, cryptex
rings — neither of which go through normal node creation) kept
intact underneath it. 5 checks, all passing, including a direct
regression check confirming those fallbacks still work correctly.

### V40
OmniCommunicationPanel built — the real, second inspector for
OmniDraw(Dynamic)'s tickers, confirmed name. Font added as a genuine
per-node property first (`OmniDraw.js`'s own field schema, flowing
through the same shared node-creation path label already uses).
`WordTicker.js` substantially extended with a real control surface
it never had — play/pause, manual step forward/backward, a real
Reverse that flips auto-play's own direction (a signed +1/-1 value,
not a named state, confirmed to future-proof clockwise/counter-
clockwise circular arrangements later), jump-to-index, speed,
style, and per-word editing. `utils/WordTickerRegistry.js` built so
the panel can find any ticker by real node id, regardless of which
panel created it. One real UX fix caught and corrected during the
build itself: the panel no longer force-opens for every node
selection — only genuine ticker nodes, with an honest empty state
otherwise. Live word-highlight sync, click-to-edit words, a working
speed slider, Save with visible confirmation, and genuine periodic
autosave verified to not fire early. 24 checks, all passing on the
first run.

### V41
OmniJsonifier folded into OmniDraw's own mode picker as a real third
mode — its standalone Drawer entry removed, its listener moved to a
new `⟐OmniDrawJsonifier` label, matching exactly how Static itself
works. The existing voxel/stationary-reality concept renamed from
"OmniCell" to **OmniRealityCell** throughout every doc that
referenced it, freeing the name for a genuinely new, upcoming fourth
mode — `OmniDraw(OmniCell)`, a numerical/D3 node — not yet built,
real open questions still being resolved first. 4 checks, all
passing, confirming the new three-button picker and Jsonifier's
correct label migration.

### V42
OmniCell built. D3 added to the project's real importmap alongside
three/gsap. `OmniJsonifier.js` extended with real chart-eligibility
detection — both the single-series shape (all children plain
numbers) and multi-series shape (children themselves all-numeric
branches) — giving eligible nodes a distinct geometry/color and a 📊
tree-list icon, registering their real data into the new
`utils/ChartDataRegistry.js` on spawn. `ui/OmniCellPanel.js` built as
its own dedicated panel, separate from OmniInspector, matching
OmniCommunicationPanel's real retargeting model including its same
UX fix (never force-opens for an unrelated node). Real, working D3
bar and line charts, per-series toggle chips reusing Jsonifier's own
toggle mechanism for a different meaning, a real empty-state message
when every series is hidden. A real architectural note surfaced
directly rather than silently decided: OmniCell doesn't get its own
mode-picker button — it's discovered through Jsonifier's own tree,
not a separate input flow. 17 checks, all passing, using the exact
sales-by-product example from the design conversation. One real bug
caught in the test itself, not the code, while verifying: D3's own
axis rendering produces `path.domain` elements, which an
overly-broad selector was also counting as data lines — fixed the
selector, confirmed the underlying chart was correct all along.

### V43
OmniCell corrected to a real, fourth, standalone mode — reversing
the previous build's own call, per explicit, direct feedback: it
matches the project's real 4-hand architecture in count, and its
D3-specific settings deserve their own dedicated entry rather than
living only inside Jsonifier's general tree explorer. Extracted the
shared chart-eligibility detection into `utils/ChartEligibility.js`
first, so `ui/OmniJsonifier.js`'s own tree-walker and the new
`ui/OmniDrawCell.js` — a real, direct creation panel, name + JSON
straight to a chart node, no tree needed — share one real
implementation rather than two independently-maintained copies. Mode
picker now has all four real buttons. Both paths genuinely coexist:
Jsonifier still auto-detects chart-eligible branches on its own;
OmniCell is now also directly reachable. 14 checks, all passing,
including a real regression check confirming Jsonifier's own
detection still works correctly after being refactored onto the
shared utility, and real validation checks confirming invalid JSON
and non-chart-shaped JSON both correctly create nothing.

### V49
Two real, reported bugs fixed. **The mode-picker flicker on mobile**:
found precisely — tapping OmniKeys' virtual 'n' key fires a real
click that synchronously dispatches a synthetic keydown, opening the
picker, but that same original click keeps bubbling to `document`
afterward, where the "click outside closes it" listener sees a click
from an unrelated button and immediately closes what just opened, all
in one tick. Physical keyboard presses never hit this — no click
event rides along with a real keydown. Fixed with the same
ignore-next-click guard pattern already proven elsewhere in this
codebase (`OmniKeys.js` itself). Verified by reproducing the literal
bug scenario directly, and confirming a genuinely later, real outside
click still correctly closes the menu.

**Texture not surviving a page refresh**: a real, two-part gap, not
one. `OmniInspector.js`'s `loadNode()` only ever runs on an active
user click (`omni:node-selected`) — never automatically when nodes
are restored from storage on load. Separately, `loadNode()` itself
never re-applied the saved texture URL to the mesh's material map at
all, even when it did run — only wireframe/material-type/
materialProps were being reapplied. Fixed both: extracted a real,
reusable `_reapplyExtToMesh()`, added the missing texture
re-application to it, and wired a new `omni:node-restored` event so
this now runs silently for every node coming back from storage, not
only ones a user re-selects. Verified end-to-end: a real save, a
simulated real refresh (fresh OmniNode/OmniInspector instances,
restoring from the same real storage), confirming re-application ran
with no click at all. One real bug caught in the test itself along
the way, not the fix: the storage format was assumed as `[id, data]`
pairs but is actually a plain array of node objects — confirmed the
real format directly via a debug script rather than continuing to
guess, then corrected the test.

### V50
The last two pieces of OmniChronos's originally-planned build order.
`modules/ChronosRealityNode.js` — the real, large node traveling
through the Master Tunnel as Primary Time plays, deliberately kept
outside OmniNode's normal registry, the same way RootSpace's own
tunnel meshes are. Its Y-position loops once per real day across the
tunnel's actual floor-to-ceiling span, verified at time zero, at the
real midpoint, and correctly wrapping after a full day rather than
climbing past the ceiling. Real video-texture support confirmed: a
genuine, muted `<video>` element with its own native loop disabled,
its playback position kept in direct, tested correlation with
Primary Time's own value rather than left to its native clock.
`utils/PerspectiveTime.js` — the real `perspectiveTime(object,
TimeData)` mechanism and the X-axis's stable per-perspective slots,
confirmed to share the exact same day-cycle Y-mapping the traveling
node itself uses, tested directly rather than assumed. 13 checks, all
passing on the first run — 41 total across the full OmniChronos build.

### V52
Real bug fixed: the Master Clock's own creation was auto-selecting
itself at app startup, which pinned OrbitControls' orbit pivot to it
permanently (`MovementPad.js` re-centers orbiting on whatever gets
selected) and force-opened the Inspector (`OmniInspector.js` opens on
any selection) — neither correct for a structural, non-user node.
Fixed with a real, optional `skipAutoSelect` flag on
`omni:node-create-request`, respected only when explicitly set.
`ChronosFloorClock.js` now sets it; every normal node's behavior is
unaffected. 6 checks, all passing, including a direct regression
check confirming ordinary node creation still auto-selects exactly
as before.

### V53
Three new real chart types added to OmniCellPanel — Pie, Radar, Area
— alongside the existing Bar/Line. `_drawChart` restructured so
Pie/Radar (genuinely non-Cartesian, no shared axes with the others)
get their own dedicated setup rather than being forced through
Bar/Line's scales. Pie deliberately shows only the first visible
series' own breakdown by label, colored per-label; Radar renders
every visible series as its own closed polygon across shared labeled
axes, colored per-series — the real target for OmniUser's own 14
wellness dimensions, flagged back in the original SWOT. Area reuses
Line's own scales as its natural filled sibling. 7 checks, all
passing, including confirming cycling through all five types in
sequence leaves no leftover elements behind.

### V54
Real bug fixed: "the nodes don't go to the hands" — traced to a
genuinely fiddly two-step requirement (a hand's own hamburger menu
had to be opened separately, then a grabbed object dragged precisely
onto its small screen rect). Replaced with a real, direct alternative:
`OmniGrab.sendToHand(mesh, handId)` condenses a mesh into a named
hand immediately, no dragging, no pre-opening required.
`ToolTipMenu`'s Grab button now opens a real 4-option hand picker.
A second, real gap found while building this: placed nodes had their
original position/scale cleared to `null` the instant they were
placed, making release genuinely impossible. Fixed with a persistent
`_placedNodes` map and a real `releaseFromHand()`; the menu now shows
Release for a currently-placed node. One bug caught and fixed during
the build itself: replacing the menu's own innerHTML mid-click
detached the clicked button before its event finished bubbling,
reproducing the exact flicker already fixed once in
`OmniDrawModePicker` — applied the same proven guard. 12 checks, all
passing.

### V55
State-transition particles built — confirmed and corrected from an
earlier, wrong assumption (continuous emotion display) to what was
actually asked for: assisting state changes specifically.
`utils/StepMarker.js` built fresh — real px/py/pz movement tracking,
no prior version found anywhere to reuse. `modules/
StateTransitionParticles.js`: a continuous trail where spawn rate
and per-particle life both scale with StepMarker's own real speed
(faster real movement -> genuinely longer streaks, one real system
across the whole speed range rather than separate fast/slow modes),
and a one-shot teleport burst reusing the exact real
`omni:orbit-disable`/`omni:orbit-enable` pair every camera travel in
this project already dispatches — captures the real start position,
animates a real cluster of particles toward the real destination,
then genuinely settles them at rest rather than letting them vanish
or drift. Kept genuinely small per explicit request, noticeable
through additive glow rather than size. 10 checks, all passing.

### V56
Three real pieces. **Tree-access + data-panel children**:
`OmniNode.js` gained a real, public `getChildrenOf(parentId)`.
`ToolTipMenu.js`'s quick menu now shows a real "Show/Hide Children
(N)" option, only when a node genuinely has children, toggling their
real visibility — the exact mechanic Jsonifier already proved,
generalized to any node. Found that OmniInspector already had a full
genealogy tree explorer, but clicking a row only expanded/collapsed
it — it never actually loaded that child's own data. Added a real,
separately-clickable label (the arrow keeps its own expand/collapse)
dispatching a new `omni:node-select-by-id` event, reusing
`_selectNode`'s already-complete behavior rather than a second,
parallel selection path.

**Minimize redesign**: confirmed the "app icon" look already existed
in `PanelIcon.js` as an unused second variant alongside the circular
orb — every single panel in the project (29 occurrences, not just
recent builds) was requesting `variant: 'orb'`. Bulk-changed all of
them to a new, explicit `'app'` value rather than removing the field
outright, avoiding any risk to varying surrounding syntax across 28
files. Drag-to-dock already worked identically for both variants, so
no separate fix was needed there — confirmed directly instead of
assumed.

**Color picker**: confirmed already built, exactly as suspected —
`OmniCommunicationPanel.js`'s own `#ocp-color` input already controls
a Dynamic ticker's tooltip-label color.

11 checks, all passing.

### V59
Real bug fixed: freshly-created nodes with an explicit color (every
Jsonifier branch/leaf/chart node, every OmniCell node) came out pure
white and visually oversized until a full page reload. Traced
precisely: `_createNode`'s own color computation only ever checked
`data.color` for `DimensionalText` geometry — everything else always
used the primitive-type default (white, for `objective`), silently
discarding whatever explicit color was actually provided. The
restore-from-storage path already had the correct logic
(`data.color ?? primitive-default`) — this exact bug class was
already found and fixed once before, but only for restore, never for
fresh creation, which is why a reload always "fixed" it. Matched
`_createNode` to the already-correct restore logic. The reported
"super big" look was investigated directly rather than assumed
fixed by association — scale-application code is identical between
both paths, so this is very likely the same white-color bug's visual
side effect (bright white reads as larger against a dark background)
rather than an independent issue. 5 checks, all passing, including a
direct regression check isolating `_createNode`'s own fallback logic
from the separate defaulting the create-request event handler
already does upstream.

### V61
The Structure panel and quick-menu option (Part 1+2 of the previous
message) were rebuilt after discovering they hadn't actually been
saved — a checkpoint had been packaged partway through that work,
before these pieces existed, and the container reset before a later
version was ever packaged. Confirmed by checking the actual
checkpoint file directly rather than assuming. Rebuilt: `utils/
TreeLayout.js` (the real, shared positioning logic — the original
circular 'tree' formation plus three real linear alternatives), the
`omni:node-position-set` event, `OmniJsonifier.js`'s `setLayoutMode`,
`ui/OmniStructurePanel.js`, and `ToolTipMenu`'s "📐 Structure" option.
`utils/CameraTravelSettings.js` and its panel (built the same prior
turn) were confirmed already present and correct — only the
Structure panel side needed redoing. Re-ran the full test suite
before packaging this time, all 8 checks passing, rather than
trusting the prior turn's report.

### V62
Real bug fixed: Jsonifier's own tree had never been persisted
anywhere — purely in-memory, gone completely on any page refresh,
confirmed by directly testing the exact reported scenario rather
than trusting a prior (incorrect) claim that reopening the panel
alone would restore it. Fixed with real persistence keyed by each
node's own stable path, not its random, regenerating `nodeId` —
saves raw JSON, every open path, and non-default layout modes on
every real state change, restoring all of it on init in real
parent-before-child order. 10 checks, all passing, including a
direct simulation of an actual refresh: a fully independent second
instance correctly rebuilding open state two levels deep plus a
saved layout mode, not just confirming data was written to storage.

### V63
ToolTipSettings built — confirmed no such panel existed before this.
Real Admin sub-panel, slot 9, matching the exact `specialSlots`
pattern every other numbered Admin item already uses. Controls the
real global default for every tooltip header's background, border,
and font color — confirmed directly as the default applied to all
tooltips, not per-node customization, which stays a real, separate,
future feature. `ToolTipMenu.js`'s own header CSS converted from
hardcoded values to real `var(--x, fallback)` custom properties,
matching the exact theming pattern already used throughout this
project — nothing changed visually until a setting is actually
adjusted. Applies live, and immediately on boot from whatever was
saved last session, before the panel itself is ever opened. 9
checks, all passing, including confirming the real CSS custom
properties are genuinely written to `:root`, not just saved and
never actually applied.

### V64
Per-node tooltip override built — confirmed directly: genuinely
independent of ToolTipSettings' own global default, not a snapshot
taken at edit time. `utils/ToolTipNodeOverrides.js` persists by each
node's own real, stable id. Applies as real inline style on the
specific header element, letting the browser's own CSS cascade do
the actual work (inline naturally beats the `:root`-level default)
rather than adding special-case override-checking logic elsewhere.
Reachable from the quick menu's new "🎨 Edit Tooltip" option, with a
real Reset option that only shows once an override actually exists.
Extracted `utils/ColorUtils.js` during the build itself, after
noticing the hex-to-rgba conversion was about to be duplicated a
second time rather than shared. 10 checks, all passing, including
the literal, exact ask — a node's own override surviving a real
change to the global default, not just two settings existing
side by side untested against each other.

### V65
Structure panel access expanded, and two new shapes added. Traced
and fixed a real gap: clicking a row inside Jsonifier's own list
view never dispatched `omni:node-selected` — only a node's header in
the 3D scene did. Fixed with a new, real `OmniNode.getMeshById()`
lookup (a direct accessor, avoiding a linear scan of
`getAllMeshes()` on every click) wired into `OmniJsonifier` via a
new constructor parameter, so a row click now dispatches a genuine
event carrying a real mesh — safe for every other listener that
expects one, not a synthetic stand-in that could have broken
OmniInspector or others silently. Jsonifier's own toolbar also
gained a direct "📐 Structure" button for the root node. `utils/
TreeLayout.js` gained 'sphere' (a real Fibonacci-sphere distribution)
and 'spiral' (a real, expanding descending helix) — six real modes
total now. 12 checks, all passing.

### V66
Real bug fixed: stale orbit pivot after Take Me There or node
deselection, reported as "clicking outside defaults to some sort of
center focus that's either the previously targeted item or a random
point in space." Traced precisely: `_syncOrbitTarget()` — the actual
function that recomputes the camera's orbit pivot — only ever ran on
WASD/R/F key release. Two real gaps: node deselection only cleared
an internal flag without ever recomputing anything, and `goToObject`
moved the camera without ever updating the pivot at all, leaving it
stale at wherever it was set before the travel — exactly matching
the reported "Take Me There is a good example of why this fails."
Fixed both: deselection now immediately recomputes; `goToObject` now
dispatches the same, already-proven `omni:orbit-target-set` event
WASD-rotate-around already uses, before re-enabling orbit. 4 checks,
all passing, including confirming the real dispatched position
matches the actual object traveled to, not a stale or arbitrary
point, and that ordering relative to orbit re-enabling is correct.

### V67
Show Value quick-menu option built — real, for genuine Jsonifier
leaves only, confirmed directly as the right scope since a branch's
own children already represent its value spatially. Kept as an
inline quick-menu sub-view rather than a new panel or Inspector's
own still-unbuilt data tab, so this stays small and shippable
independent of a much larger, not-yet-scoped task. `ToolTipMenu`
gained a real `jsonifier` reference via a new setter method — a
constructor parameter wasn't possible since `OmniJsonifier` isn't
created until later in main.js's own real module order. Shows the
real type and value, with genuine HTML escaping. 11 checks, all
passing; two were my own test's bugs (a stale mesh reference and a
forgotten branch-toggle after loading second JSON, not the real
code), caught and fixed before trusting the final result.

### V68
Full review pass requested after reports of Structure opening
Inspector instead, plus the OS eventually crashing. Two real,
distinct bugs found and fixed, not one. (1) The exact reported bug:
`omni:node-selected` has 8 real listeners project-wide; all three of
Structure's own trigger points were mistakenly built to dispatch
this shared event, unavoidably firing every listener — including
Inspector's own always-opens-on-selection behavior — every time
Structure opened. Fixed with a new, dedicated `omni:structure-focus`
event Structure alone listens for. (2) Found during the review, not
directly reported: Jsonifier's own node spawning never passed
`skipAutoSelect`, so toggling one branch with several children (or
restoring several open branches on refresh) cascaded the full,
real 8-listener chain once per node, all at once — a genuine,
plausible contributor to the reported instability. Fixed with
`skipAutoSelect: true` on Jsonifier's own spawns specifically, not
applied elsewhere, since OmniCell/Static/Dynamic's one-action-one-
node pattern makes auto-select correct there. 9 checks, all passing.

### V69
Two real pieces built. Inspector flipped from right-docked to
left-docked, matching every other panel — confirmed it was a
genuinely different design (full-height sidebar, not a small
floating window like the rest), so this meant changing position,
border side/radius, and the resize handle's own position and math
together, not just one CSS line; verified the resize interaction
itself genuinely grows correctly in the new direction. Root's own
fall-from-sky spawn built for OmniJsonifier — confirmed root-only, a
real landing platform (one flat circle, trivial on memory) spawns on
landing, disposed cleanly on every fresh load rather than
accumulating. 9 checks, all passing, including confirming a real
non-root child gets no fall treatment.

### V70
Real, pre-existing bug fixed: reported as toggle doing nothing on a
root node, Structure's button not working either. Traced to a
genuine catch-22, not a recent regression — whether Show
Children/Structure even appeared in the quick menu depended on
OmniNode's registry, which can only see already-spawned children,
but Jsonifier deliberately defers spawning until toggled open. A
fresh root's own children could never be spawned yet, so the button
meant to spawn them for the first time could never appear the first
time. Fixed by routing a genuine Jsonifier node through its own
logical tree data instead, and having the toggle button's own click
handler call `jsonifier._toggleBranch()` directly rather than
flipping `mesh.visible` on children that might not exist yet.
Non-Jsonifier nodes unaffected, still using the original check. 9
checks, all passing, including the exact reported scenario end to
end.

### V71
Animated life-timeline idea documented, not built, per direction.
Account panel layer built — confirmed `⟐Account`'s three children
already existed in the Drawer but only ever opened the generic
placeholder every other leaf gets; no real, dedicated panel existed.
Built `utils/OmniIdentity.js` (real, local, persisted identities —
honestly stated as a local profile switcher, not real
authentication, since no backend exists), `AccountLoginPanel.js`,
`AccountProfilePanel.js` (reuses OmniPlayerGame's exact real data
source, not a second one), and `AccountDashboardPanel.js` (real
active identity as reality owner, visitor/signup data honestly
labeled example, matching OmniPlayerDashboard's own established
placeholder convention). Removed the three now-redundant generic
panel-list entries to avoid a duplicate-open conflict. 20 checks,
all passing.

### V72
Real design doc written for the full Account spatial vision
(Profiles carousel, Login/Cryptx, Dashboard sphere) — 8 recommended
over 10 for the carousel, reasoning grounded in RadialMenu's own
proven 5-per-page precedent and clean 45° spacing. Login/OmniCryptx
prototyped for real: `modules/AccountLoginCryptx.js` spawns a real,
screen-docked cylinder (repositioned every frame relative to the
camera — the real mechanism a HUD element needs) plus a real,
working OmniCryptx ring instance beside it, only while the Login
panel is open. Real drill-down selections track as the user's
actual login pattern, shown live in the panel. Confirmed everything
despawns cleanly on close — no lingering scene objects. 11 checks,
all passing.

### V73
Radial Area chart added as a real, sixth chart type — checked the
actual referenced Observable example first (`d3.areaRadial`/
`d3.scaleRadial`) rather than guessing at the technique. Genuinely
distinct from Radar: real d3 radial area generator with a closed
curve filling from center, not a manual straight-edged polygon.
Confirmed and tested that chart type was already real, live-editable
via the existing dropdown before this — the new type just slots into
that same, already-working mechanism. 7 checks, all passing,
including confirming the live-edit flow is genuinely bidirectional.

### V74
Real, shared node spacing built — confirmed the core, definite ask
(equidistant distance between nodes, editable). Every layout mode's
own spacing was a hardcoded constant before this, confirmed directly
in the code. `utils/StructureSpacingSettings.js` is the real,
persisted, shared value; `TreeLayout.js`'s six modes all scale
proportionally off it now, using each mode's own original ratio to
the previous default. New `reapplySpacing()` walks the whole tree,
not just one node's children. Real slider added to the Structure
panel. 10 checks, all passing. OmniChronos connection and the
Structure/Jsonifier panel-consolidation idea (with maximize, and
eventual HUD/OmniVisor evolution) both documented as real, separate
next conversations rather than built this pass, given their own
real scope and risk.

### V75
Real bug fixed: trashing a Jsonifier root orphaned every descendant
mesh in the scene. Traced to OmniNode's own trash handler, which
deliberately re-parents a deleted node's children rather than
deleting them — correct, intentional behavior for a regular node,
confirmed directly in its own existing comment, but wrong for a JSON
tree specifically. Fixed with a new listener in `OmniJsonifier.js`
on the same real delete event, cascading only the matched node's own
children (never itself, avoiding re-entrancy) via the already-proven
`_collapseRecursive`. Root deletion also clears Jsonifier's own
state and saved persistence; non-root branch deletion cascades just
that subtree, correctly removed from its real parent's children. 9
checks, all passing, including the critical regression confirming
regular, non-Jsonifier nodes are completely unaffected.

### V76
Real bug fixed: connecting cylinders left stale after a layout mode
change. Traced to `_buildEdgeLine`'s own real geometry — a
cylinder's length/orientation is baked into it at creation, not just
its transform, so moving a node via `omni:node-position-set` never
touched any edge connected to it. Fixed with a new
`_rebuildEdgesFor(nodeId)` in `OmniNode.js`, wired into that same,
one real event every layout mode already uses to move nodes —
disposes the old geometry/material for real and builds a genuinely
new cylinder at the current positions. Fixed at the shared event, so
it covers every mode (Tree, both Linear axes, Sphere, Spiral) at
once, not per-mode patches. 9 checks, all passing, specifically
covering Sphere and Spiral as asked, with a real, verified dispose()
spy rather than an assumed check.

### V77
OmniTargeting and the landing platform, both fixed with precise
detail. Tetrahedron orientation fixed at the geometry level — a real
rotation baked in so one actual vertex sits on local -Z, meaning
`lookAt` alone now genuinely aims an apex at the target, unlike the
old `lookAt` + guessed rotation which never reliably aligned
anything (`TetrahedronGeometry`'s own vertices don't sit on any
clean axis by default). Markers shrunk to 0.2. Black base + white
emissive highlight (the real technique for the effect being
described), 50% opacity, both Y and Z rotation restored in update().
Landing platform: confirmed the root's own real radius (~0.18)
against the old, too-small 0.05 offset — now 0.22, clearing it with
a deliberate gap so the node genuinely sits on top. Real wireframe
material, white, with an honest note on wireframeLinewidth's real
browser-support limitation rather than silently dropping it. 10
checks, all passing, including a direct, precise verification of the
geometry-level vertex alignment itself.

### V78
Three threads. Mac grey-scene bug: found a real, plausible cause —
WallpaperSphere's own default color (#445566) is exactly the flat
grey reported, and its texture-load failure path was genuinely
silent (zero logging on an empty IndexedDB record). Safari's own,
documented IndexedDB blob-storage history plus both wallpaper and
floor sharing the same texture-storage utility is a coherent
explanation for why plain-color nodes keep working while textured
surfaces don't. Added real, specific diagnostic logging rather than
guessing further; honestly noted this is a strong hypothesis from
reading the code, not a confirmed fix without real Mac console
output. zFold frame drops: found one real, concrete contributor —
ToolTipMenu.update() rescans every mesh and recomputes a full
screen projection per node, every frame, unconditionally. Honestly
noted that full mobile profiling isn't possible from here; real next
step is the browser's own profiler on the actual device. OmniTargeting
redesigned properly: two genuinely independent 4-marker rings (8
total), not one set rotating on two axes — `_groupY` and `_groupZ`
spin on only their own real axis each. Found and fixed a real,
secondary orphaned-sub-group bug while rebuilding this. 11 checks,
all passing.

### V79
Presenter panels clarified as OmniExpression's avatar + three
backing circles, distinct from the unrelated systems/OmniPresenter.js.
Traced the "too spread out in corners" complaint to the real, direct
cause: the old radius progression (1.3/1.6/1.9) made the outer
circle nearly double the avatar's own size — confirmed the group
already correctly billboards toward the camera (no depth-alignment
bug), so this was a size issue, not a positioning one. Tightened to
1.12/1.22/1.32. Found and fixed a real colorSpace bug on all three
texture-loading paths (avatar video, avatar image, backing-circle
image) — none set texture.colorSpace, so three.js treated them as
linear instead of sRGB, washing them out under this project's own
ACES tone mapping — a concrete match for "looks white." Confirmed
alternating rotation was already built and enabled by default,
correcting a stale note in the design doc claiming otherwise. 9
checks, all passing. One editing mistake caught and fixed during
this pass — a str_replace accidentally deleted the doc's own
"Status" header; found by checking the file's actual tail rather
than assuming the edit landed cleanly.

### V80
Real root cause of the Mac grey-scene/crash bug found, from actual
console output this time — a completely different, more precise
diagnosis than the earlier wallpaper/IndexedDB hypothesis.
`renderTransmissionPass` in the real stack trace is a specific
three.js internal feature triggered only by MeshPhysicalMaterial's
`transmission` property, with a real, documented history of
WebGL-implementation compatibility problems. Found three separate
modules (PortfolioXD.js, PortalSpheres.js, Portfolio3D.js) hardcoding
non-zero transmission unconditionally — not opt-in, active for every
user the moment any of them render — plus a fourth, opt-in source in
OmniInspector.js's own material-editing slider. Removed transmission
from all three hardcoded sources, kept every other intentional
material property (iridescence, metalness, emissive), raised opacity
slightly on each to preserve the real, intended glass-like look.
Added a direct, honest warning to the Inspector's own slider label.
Verified via precise source inspection: transmission fully absent
from all three files, new opacity values in place, nothing else
disturbed.

### V81
Real billboarding bug fixed in OmniExpression's Presenter — reported
as the avatar looking correct dead-center but tilting/skewing off to
a side or corner. Traced precisely: the group's own rotation copied
the camera's quaternion directly — "face the same direction as the
camera," which only equals "face toward the camera" when the avatar
sits directly ahead. Off-center, those two things split apart.
Fixed with a real, true billboard (`lookAt(camera.position)`
instead of a quaternion copy), keeping the avatar's plane genuinely
perpendicular to the real camera-to-avatar line everywhere, not just
centered. 3 checks, all passing — including catching and correcting
my own test's wrong sign assumption about three.js's real lookAt
convention on a plain Object3D (points +Z at the target, not -Z, an
easy thing to misremember from how cameras specifically work), and
confirming via direct, empirical geometry that the old approach
genuinely lacked the billboard property off-center while the new one
has it everywhere. Same doc-editing mistake as last pass repeated
and caught again — a str_replace briefly deleted the "Status"
header a second time; checked the file's actual tail and fixed it
immediately rather than assuming the edit was clean.

### V82
SectionCarousel built — the real, reusable "nav-page build tool"
template, proven on About Me first per direction. One shared class
per nav page, OmniDraw's own four modes confirmed as "objective
nodes," OmniSystem's own real Ring formula (pulled directly from
OmniSystemCreatorPanel.js, verified against its own documented
worked example) added as a new, real `omnisystem-ring` mode in
TreeLayout.js and set as the default shape for a fresh section root.
Real per-identity content: OmniJsonifier gained an optional storage
namespace, a live `setStorageNamespace()`, a configurable nav-select
label, and a configurable default root layout mode — all
backward-compatible. A real, subtle interaction bug found during
full end-to-end testing (not caught by isolated unit tests):
`setStorageNamespace()`'s own internal despawn was triggering the
V75 cascade-delete fix's "the root was deleted, wipe storage" branch,
since both react to the same real delete event and that fix couldn't
tell an internal namespace switch apart from a genuine trash-click.
Fixed by clearing the tree reference before despawning, not after.
7 checks, all passing, covering the complete real flow. Redone this
pass after confirming the prior turn's checkpoint predated most of
this work — verified precisely via direct file inspection rather
than assumed, learning from two earlier repeats of the same mistake
this session.

### V83
Real, urgent bug fixed: nodes spawned at the wrong (larger) size,
only correcting after a reload. Traced precisely: `_createNode`'s
own entry animation was hardcoded to always animate scale to
`(1,1,1)`, silently overwriting the real, correct scale that had
just been set from `data.scale` moments earlier — any node with a
custom, non-default scale (Jsonifier's smaller nodes, OmniSystem's
half-size nodes) popped in at full size regardless. Confirmed the
restore-on-reload path never shared this bug at all, which is
exactly why reloading fixed it. Now animates to the node's own real,
intended scale. 5 checks, all passing.

### V84
Real, missing reset functionality built — confirmed genuinely
absent, not broken: no "reset"/"clear" action existed anywhere in
Admin at all, which is why a large, problematic JSON tree had to be
trashed by hand. New `clear()` on OmniJsonifier (same real logic the
root-delete cascade already proved correct, exposed directly) plus
a real Admin slot 10 that clears every registered instance at once,
with a genuine confirm dialog first since it's destructive. Rebuilt
`utils/JsonifierRegistry.js` along the way — needed for this
feature regardless, and also the mechanism the still-pending Q3
work depends on. 5 checks, all passing.

Honest note: the Registry/Q3 work from the previous turn never
actually got packaged — that turn hit its own tool-call limit before
finishing, and the next message moved to a different topic rather
than confirming to continue, so this turn started from the last
real, packaged version, before that work existed. Rebuilt the
registry here since this feature needed it either way; Q3 itself
remains not yet re-applied.

### V89
OmniChat built — the real, first piece of the live-realities layer.
`ui/OmniChat.js`. Dockable bottom-right panel, detachable, genie
return-to-dock targeting `#omni-dock`'s own real, live position on
close. Full Unicode text field. A real, important find made before
building: `modules/TerminalTunnel.js` already existed as a
partially-built 3D terminal visual, with its own real input system
explicitly left as "Phase 4" — wired OmniChat's new Terminal tab to
dispatch the same real `omni:terminal-invoke`/`omni:terminal-dismiss`
events that system already listens for, rather than building a
second, disconnected terminal. Dummy communication reality preview:
one geometry looping through four real forms (open set, not fixed),
combining animation, transformation, and mutation by default, plus
basic play/pause as the first real piece of TheOmniStatePanelControls.
Honest about the morph mechanism — cross-fade/scale between discrete
shapes, not true vertex morphing, logged as real future work. Applied
the exact lesson learned fixing OmniStartHUD's own preview diamond
from the start this time: `_setupPreview()` built with its own
try/catch guard from day one, not retrofitted after a crash. Toggled
via a new 'c' keybinding, matching the established Enter-for-OSH
pattern; a real Dock icon trigger is a reasonable, un-investigated
follow-up. 17 checks, all passing, including direct confirmation that
the genie animation's computed target exactly matches the dock's own
real position, and that the terminal-tab integration genuinely fires
the existing system's real events, not just new, parallel ones.

### V92
OmniChat wired into the Left Drawer — reachable as
⟐OmniSense → ⟐Sense02, the first real child that group has ever
had (checked directly: it previously listed no children at all,
matching the real gap noted in Developer Queue item 15). Added the
same, already-established nav-select listener pattern every other
reachable panel already uses — no new mechanism invented. The
existing 'c' keybinding continues working unchanged alongside it. 4
checks, all passing, confirming both paths open it correctly, an
unrelated nav-select doesn't, and there's no regression between them.

### V93
Corrected OmniChat's own nav placement per direct feedback — the
previous pass's ⟐OmniSense → ⟐Sense02 placement was rejected as the
wrong spot. Removed cleanly (OmniSense reverted to childless, its
listener removed from OmniChat.js) rather than left alongside a new
one. Added the real, requested placement instead: a genuine fifth
option (Chat) in OmniDraw's own mode picker
(`ui/OmniDrawModePicker.js`), alongside Static/Dynamic/Jsonifier/
OmniCell, reachable via the exact same real pattern each of those
already uses (`⟐OmniDrawChat`). Also added a new 'n' keybinding,
alongside the existing 'c', per direct request. 4 checks, all
passing, including direct confirmation that the rejected Sense02
label now genuinely does nothing — a clean removal, not a dead
listener left behind.

### V94
Two real key-collision bugs found and fixed, both from the same root
cause: incomplete checks for existing bindings before adding new
ones. 'n' was already, correctly bound to opening the OmniDraw mode
picker before a redundant, second 'n' toggle for OmniChat was added
last pass — removed the duplicate; the mode picker's own real Chat
option already covers this. 'c' was already, correctly bound to a
sophisticated `returnToLanding()` function (exact resting pose,
proper orbit disable/enable and pivot reset) — a redundant, inferior
replacement was removed entirely, restoring the original, better
function untouched. Real keyboard shortcuts panel built
(`ui/OmniKeyboardShortcutsPanel.js`), listing every real, current
shortcut compiled directly from main.js's own handlers. Reachable
from the Assistance menu via a new, real global-item mechanism added
to WindowManager.js (`registerGlobalItem`), merging into every
context's own menu regardless of which panel is frontmost, rather
than needing to register per-panel. Edit action genuinely gated on
Admin being the real frontmost window (WindowManager's own
getFrontmost(), not a guess), plus an OmniCryptx password prompt —
honestly accepting only blank for now, since the real OmniCryptx
system isn't built yet. 8 checks, all passing.

### V95
Real tooltip/panel z-index bug fixed. Traced to `#omni-ui` (every
real UI panel's shared container) creating its own stacking context
via `position: fixed` + `z-index: 10` together — this caps every
panel inside it, including OmniChat's own internal z-index:95, at
that one outer number. ToolTipMenu's headers bypass `#omni-ui`
entirely and append straight to `document.body` at z-index 40/41, so
they were beating every real panel inside `#omni-ui` regardless of
that panel's own, much higher number. Surveyed every z-index value
and every direct-body-child in the project before picking a fix —
raised `#omni-ui` to 55, clearing ToolTipMenu (40/41) and
OmniAimReticle (50), while staying under the real, intentional
modal-style overlays (OmniDrawModePicker at 65, GridPanel at 80).
Also redid the Q3 selection-driven JSON tree browser in
OmniStartHUD.js and its own defensive preview-setup fix — both
confirmed lost in the same earlier incident where a turn's work
never got packaged before the conversation moved to a new topic.
Rebuilt from the same, already-proven design; 9 checks, all passing
on the first run, confirming the redone work matches the original.

### V96
Real, definitive fix for the persisting OmniChat interaction bug —
my earlier z-index fix (V95) addressed a real but different issue
(stacking against direct-body-children like ToolTipMenu) and didn't
touch this one, since OmniChat and Hand share the same parent
stacking context (#omni-ui) regardless of that fix. The actual root
cause: #omni-ui deliberately sets `pointer-events: none` so the 3D
scene stays clickable through empty space, which means every real,
interactive panel inside it must explicitly set its own
`pointer-events: auto` — OmniChat's own CSS never did this anywhere,
so every click, keystroke, and drag was being silently swallowed
before ever reaching it, regardless of z-index. Fixed directly.
Checked the other two recently-built panels (OmniKeyboardShortcuts,
OmniDrawModePicker) for the same bug class — both are direct
children of `body`, not `#omni-ui`, so genuinely unaffected.

Also moved OmniChat off the bottom-right Hand's own real footprint
entirely, per direct preference — confirmed as a genuine, direct
overlap (both anchored to the same corner; Hand's own real 2×2 cell
grid is ~102px wide). Right offset changed from 24px to 130px,
clearing that footprint with real margin, landing it over the
(centered) minimap's own area instead, as preferred. 5 checks, all
passing, including a caught-and-fixed bug in my own test — an
extraction regex that was accidentally matching my own comment text
instead of the real, active CSS declaration.

### V97
Three real, separate items built. (1) Clock milliseconds — a new,
real row in GlobalBar updating every frame, since ms need continuous
updating unlike the existing 1Hz HH:MM:SS tick. (2) TerminalSettings
— a real, new panel (`ui/TerminalSettingsPanel.js`,
`utils/TerminalSettings.js`), matching ToolTipSettings' exact,
proven pattern, controlling the terminal's accent color and
background opacity. Wired into both real consumers — OmniChat's
Terminal tab via CSS variables, and TerminalTunnel's own 3D visual
directly (a Three.js material color and Canvas 2D drawing calls
can't read CSS variables at all, so these needed a direct settings
read instead) — plus a real, live change event so the 3D panel
re-colors immediately if a setting changes while it's visible, not
just on its next unrelated redraw. Reachable from Admin as slot 11.
7 checks, all passing. (3) The pocket/quick-menu relocate-realities
idea, noted but correctly not yet documented or built — the person's
own instruction was to document it *after* OmniTranslator, not now.

### V98
OmniTranslator's real, visual shell built (`ui/OmniTranslator.js`) —
the same proven "shell first" approach OmniStartHUD used, given this
was already confirmed as several genuine subsystems with two real,
still-open questions (Right/Left pairing, the node-typing mechanism)
rather than one buildable panel. Four real vault containers, each
correctly positioned and carrying the confirmed
"SystemsOfSpacialSystems" double-border-plus-glow identity and its
own correct label, with an honest empty state rather than fake
content. Toggled via a new 't' keybinding and reachable from the
Left Drawer, matching OmniChat's own dual-path pattern. 13 checks,
all passing. Node typing/labeling, drag-to-extract, and
cross-reality linking deliberately not attempted — real, separate,
still-undesigned work, left for a real follow-up pass.

### V99
The real message-shooting mechanic built in OmniChat. A new toolbar
(font/size/alignment/Form 1–6) in the Chat tab, between header and
content. Sending a message launches it forward along the camera's
own real, fixed direction, traveling the confirmed 2000-unit
distance before real disposal. Forms 1–5: real, square planes
(confirmed as visual-consistency, not performance — a plane's
triangle count doesn't depend on aspect ratio). Form 6: real cubes,
the confirmed lowest-cost material, which genuinely dismantle
partway through flight — actually disposing the 3D mesh and
continuing as a real DOM element reusing ToolTipMenu's own
established look and its own world-to-screen projection math.
Visible fade/flicker/jitter during the final stretch before
disposal, per direct request. Also fixed a real early-return bug in
update() that would have silently stopped this whole mechanic if the
decorative preview ever failed to initialize — the two are
independent systems and needed to be treated that way. A real bug in
my own word-splitting algorithm was caught by direct testing (could
leave later pieces empty depending on word lengths) and fixed with a
guaranteed-correct approach. 17 checks, all passing.

### V100
OmniChat's JSON tab built — OmniChat(Text, JSON, Terminal) as
confirmed. Two real findings checked directly before building:
wallpaper has no actual multi-profile system, just one single saved
configuration under one key, so `utils/JsonChatMessageOptions.js`
matches that real pattern; and OmniDraw's own Transform schema
already has the exact px/py/pz/rx/ry/rz/sx/sy/sz fields and ranges
referenced, reused directly. Real, meaningful behavioral difference
from text: a JSON tree travels from a chosen origin
(user/left/right/ceiling/ground/instant-at-the-point) to its real,
explicit destination and genuinely settles there, remaining in the
scene, rather than being disposed like a transient text message.
Reused Form 1-6 and the Form 6 cube-to-tooltip dismantle exactly as
already proven. Real JSON validation with an honest error for
invalid input. 17 checks, all passing, including a real regression
check confirming text messages are completely unaffected.

### V101
OmniTranslator's real content logic resolved and built, closing both
open questions from its own shell pass. Pairing: independent pools,
not strict Right/Left linking. Node typing: found and reused a real,
already-proven, lower-risk pattern instead of building new
drag-detection — OmniGrab's own `sendToHand` already solved
"menu-driven placement, no dragging" for hands; the exact same real
approach now applies to all four vaults via a new vault picker in
ToolTipMenu's quick menu and `OmniTranslator.addToVault()`. A node's
own real, existing label is its identity — no separate
type-classification system, honestly, since nothing real needs one
yet. `utils/OmniTranslatorVaults.js` persists real, independent lists
per side; vaults now render real entries in place of the empty state,
removable with a click. 9 checks, all passing, including direct,
end-to-end confirmation that the two pools stay genuinely independent
through the full real flow.

### V102
OmniTargeting's third and final ring added — X axis, completing all
three (Y and Z already existed). Low-risk extension: `_buildRing()`
was already generic and reusable regardless of which group it's
parented to, so the X ring is built, rotated, and disposed the exact
same way as the other two, just on its own axis and its own,
distinct speed so all three stay visually distinguishable. Updated
stale comments that referenced "two rings"/"8 markers" to the real,
current "three rings"/"12 markers." 10 checks, all passing.

### V103
Real fix — OmniTranslator's Right/Left vaults were directly
overlapping the Hand corner menus, confirmed precisely: both
anchored to the same screen edges, with the vaults' own tall
vertical span and near-edge positioning covering both the top and
bottom corner menus on each side, not just one. Shrunk and pulled
in from the edge on both sides to genuinely clear all four corners'
real, computed footprint. Caught and fixed a real arithmetic mistake
of my own during testing — an initial fix still fell 8px short of
actually clearing the corner width, found by checking exact numbers
rather than trusting the estimate. 6 checks, all passing, verifying
the real, computed clearance on all four corners.

Also confirmed directly, no build needed: any OmniDraw-created
element (Static/Dynamic/Jsonifier/OmniCell) already works with
OmniTranslator's vaults right now — all four modes dispatch through
the same real node-creation path that already sets the fields
addToVault needs, and the quick menu's "Add to Translator" option is
unconditional, not gated to specific node types.

### V104
Real, genuine miscommunication resolved — "the clock" was never
GlobalBar's own time display (V97's ms row there), it was
`modules/ChronosFloorClock.js`, a real, dedicated module never
checked at the time: a live 3D label floating above the MasterClock
node positioned beneath the floor at Y=-102. Its own update loop only
refreshed once a real second — milliseconds would have just sat
frozen between refreshes even if shown. Now updates every frame;
`formatSeconds()` itself stays untouched (shared with
ui/OmniChronos.js, which depends on its current, ms-free output) —
ms is computed directly from PrimaryTime's own real, continuously-
accumulating fractional value and appended to the label separately.
Chart registration correctly kept its own original once-a-second
cadence, confirmed unaffected. A real floating-point precision bug
was caught by direct testing (Math.floor reading one ms low due to
IEEE 754 representation error) and fixed with Math.round. 4 checks,
all passing.

### V105
Real fix for TerminalTunnel's own center panel. Found the precise
target first — "the inSpace panel" refers to the same real concept
`ui/PanelControl.js` already names ("in-space panels": planes living
inside the 3D scene, not screen overlays), applied here to the
terminal's own canvas-texture panel. Its position was set once,
statically, at build time ("eye level, center of tunnel") and never
actually tracked the camera afterward. Now recomputes every frame:
'center' mode (the real, current default) tracks the camera's real Y
while holding X/Z at the cylinder's own center, per direct request
("limited to the center for now"). A new, real 'circumference' mode
also added and wired into TerminalCommandSettings — follows the
camera's real angular position around the cylinder's outer edge
rather than sitting at a fixed spot that could end up out of view.
10 checks, all passing, including live confirmation that moving the
camera genuinely moves the panel with it in both modes, not a
one-time snapshot.

### V106
OmniLog built — the real, seventh OmniDraw mode, confirmed and named
directly. Real, automatic pagination (`utils/OmniLogPagination.js`)
— parses the editor's own constrained rich-text (bold/italic/
headers/lists) into real blocks, measures real text width with an
actual 2D canvas context, and splits into pages once a page's real,
measured line-height budget is exceeded. `modules/
OmniLogPagesPanel.js` — genuinely separate, real 3D page planes
positioned in sequence (confirmed directly over one panel with
internally-scrolling text), parented under one real, transformable
group using OmniDraw's own exact px/py/pz/rx/ry/rz/sx/sy/sz schema.
Scroll navigation reuses goToObject() directly — the same real
camera travel every other "take me there" interaction already uses
— and only activates when the entry's own node is genuinely
selected, confirmed via the same real selection-event pattern used
elsewhere. `ui/OmniLogEditorPanel.js` reuses OmniChat's JSON tab as
its real structural basis, with a real `contenteditable` region, a
small formatting toolbar, and real starting templates. 17 checks,
all passing on the first full run, covering block parsing,
automatic pagination at both short and long lengths, real page
sequencing, scroll clamping, selection-gated wheel navigation, and
the full real editor-to-3D-pages submit flow.

### V107
Completed OmniLog's real fixes and additions, all real and tested.
Typing bug fixed — two keybindings (terminal invoke/dismiss on
backtick/Escape, and the separate fullscreen-exit Escape handler)
genuinely had no typing guard at all, unlike every other shortcut in
the file, confirmed by directly checking every real handler rather
than assuming. Universal Edit quick-menu action added to every node
— dispatches the real omni:node-selected event the Inspector already
auto-opens on, via a new, real getNodeData() getter matching
getMeshById's own pattern. OmniLog re-editing built on top of a new
registry (the pages panel only held rendered output, not editable
source) — resubmitting a re-edited entry now genuinely updates it in
place rather than creating a duplicate; caught and fixed a real
mistake of my own along the way, an invented event that didn't
actually exist, replaced with the real, confirmed
omni:node-position-set. Real RGBA color added and genuinely applied
to page rendering, not just decorative. Real Lorem Ipsum generation
added under a new OmniLogPageOptions area, specifically to prove out
multipage pagination on demand; caught a real bug before it shipped
— the button shared a class with the formatting toolbar and would
have been wired into execCommand(undefined, ...), fixed with a
direct exclusion. Real number fields added alongside every transform
slider, two-way synced. 12 checks, all passing on the first full
run. OmniPocket logged as the real next priority, future notes only
per direct instruction — noted honestly that it already exists as a
real, substantial system, not a concept to design from scratch.

### V108
OmniPocket added to the Left Drawer, confirmed as "the top left
corner menu, all the OmniProducts." Real PocketThis⟐ quick-menu
action built — reuses OmniPocket's own, proven extraction logic
directly via two new, real public methods (pocketThis, reinstateNode,
getExtracted), rather than a second, parallel implementation. Q2 of
OmniStartHUD rebuilt into a real, live pocket manager: real title
header on hover, real native drag-to-reorder with a persisted order,
type-aware preview per item (a real JSON tree via the existing
Jsonifier registry, raw data, or the full string for a dynamic node),
and a real TakeOutOfPocket action, all re-rendering live on any real
change to the pocket, not just on open. 12 checks, all passing.

Two real TODO items logged per direct request: the pending
OmniProduct index (the person's own list, not yet built), and the
coordinate grid/altitude ruler idea for navigation, with a real,
direct opinion given on naming — OmniSpaceExplorer as its own real
product, distinct from OmniPlayer, which grants access to it rather
than being it.

### V109
OmniRealityGridSelector built — a real Admin staging tool
(`systems/OmniRealityGridSelector.js`, `ui/
OmniRealityGridSelectorPanel.js`). Raycasts against a real,
mathematical plane at the floor's own real Y level rather than its
mesh directly (the floor is a group, not one exposed mesh — a plane
intersection is also the standard, more robust real technique for a
flat surface regardless). Cell size confirmed to match the floor's
own real, existing grid exactly (20 units, from its own
TILE_SIZE/TILE_DIVISIONS), so highlights land precisely on real grid
lines, not a guessed size. Real, multi-cell selection, saved as
named spatial contexts (localStorage, matching the established
pattern) — load restores both the real cell list and its real
highlight meshes. White highlight with a yellow outline, exactly as
requested. Added to both a new Admin slot and the Left Drawer,
confirmed as "the top left corner menu, all the OmniProducts." 16
checks, all passing on the first full run.

Floor/wallpaper auto-contrast (the minor, "on the side" request) not
yet built this pass — real complexity worth flagging honestly: the
wallpaper is a real photo texture, not a simple color value, so "is
it white" would need genuine pixel sampling, not a one-line check.
Real, planned approach: sample the wallpaper's own current texture
onto an offscreen canvas and read its real average brightness,
reusing the same conceptual goal as Hand.js's own mix-blend-mode
contrast trick (which itself can't apply to a 3D mesh's material
color directly, only real DOM/CSS rendering).

### V110
Real fix — OmniRealityGridSelector was wired into both the Left
Drawer as a standalone top-level entry and Admin's own slot 12;
confirmed directly it should live only nested inside Admin
(TopLeftMenu/Admin/SubMenuPanel, Admin12), not also as a separate
drawer item. Removed the standalone drawer entry; the Admin slot's
own trigger dispatches the same real nav-select label independently,
so the one remaining path needed no changes itself. 2 checks, both
passing, confirming the panel still opens correctly through that
one, now-correct path.

### V111
⟐Developer added to the real drawer, directly above ⟐Admin, with its
own real sub-menu — same exact real mechanism Admin itself already
uses (IndexedPanel + specialSlots), confirmed by reading Admin's own
config rather than assuming. Correction along the way: initially
believed Admin lived in a separate, right-side drawer system —
checked directly and found it's genuinely the same, single drawer,
just a later section of the same list; corrected before building
Developer in the wrong place. 2 checks, both passing.

Access-level gating ("based on the admin access type") intentionally
not built — confirmed directly that no general access-type/role
system exists anywhere yet, logged as its own real, honest queue
item rather than faked. Every Developer slot is open to anyone who
can reach the panel until that real system exists.

### V112
OmniVerticalMeter, quadrant maximize, and Q4's real minimap all
completed and wired live. OmniVerticalMeter: real Admin item, live
altitude readout on a fixed screen-edge scale, updating every frame.
Quadrant maximize: any of the four StartHUD quadrants can now fill
the whole, already-bounded HUD container (never the full browser
viewport, so the rest of the real UI stays reachable) and restore.
Q4: the real, first buildable piece of OmniSense's own already-
documented "floor becomes a map" concept, flattened to 2D — draws
real node positions, the real landing point, and every staged
OmniRealityGridSelector context as an actual region, fit to whatever
content genuinely exists rather than the floor's full, mostly-empty
extent. Click-to-fast-travel reverses the same real coordinate
mapping used to draw it. Staged contexts also now get a real,
subdivided wireframe boundary directly in the 3D scene, not just on
the minimap, so the same area reads consistently in both places, per
direct "both" request.

Real bug caught by the test suite itself, not by inspection: a prior
edit had silently dropped the entire loadContext method from
OmniRealityGridSelector — syntax validation alone passed because the
file was still valid JS, it just no longer did what it claimed to.
Only caught once a real test tried to call it. Restored with the
real, intended boundary-creation behavior intact. 11 checks, all
passing after that fix.

### V113
Two real bugs fixed. OmniTranslator's left/right vaults were landing
near screen center (their top/bottom values were arbitrary leftovers
from an earlier, horizontal-only overlap fix) — recomputed from
Hand.js's own real geometry constants and repositioned into the real
gap directly between the top and bottom Hands on each side. Q3 (and
Q2's own JSON preview) text was invisible because the reused
OmniJsonifier text classes rely on CSS variables scoped to that
panel's own root — undefined outside it, silently falling back to
the browser default instead of white. Fixed with an explicit
override in both real reuse sites.

Real theme system built: utils/OmniThemes.js defines three themes
(black-metallic, white-glowy-metallic, grey-metallic), chosen before
JSON submission per direct request, with color gradually shifting by
depth (black/white both drift toward grey; grey drifts outward by
depth parity — a stated, direct assumption on the one genuinely
ambiguous case). Classification (truth/neutral/false) is read
directly from a reserved _classification key in the user's own JSON,
inherited down the tree, and drives a real, persistent highlight
mesh — reusing the exact same "backface, slightly larger duplicate"
technique already proven for genealogy outlines. Real material
overrides (metalness/roughness/emissive) now flow through
_buildMesh.

A real bug caught mid-build: OmniNode's own omni:node-create-request
handler builds its object field-by-field from e.detail rather than
spreading it, so the new material/classification fields were
silently discarded there even though _createNode and _buildMesh both
correctly supported them — caught by the test actually creating a
node and checking its real material, not by inspection. Fixed by
adding the fields to that explicit list.

Also worth recording: the vault and text-color fixes went missing
from the working tree between this session's two turns and had to be
reapplied from scratch — cause not fully diagnosed, but every other
real change from every earlier turn was spot-checked and confirmed
genuinely intact, so this appears to have been isolated to those two
specific edits rather than a broader loss.

16 checks, all passing after both real fixes above.

### V116
OmniRealityGridPointSelector built — real sibling to
OmniRealityGridSelector (`systems/OmniRealityGridPointSelector.js`,
`ui/OmniRealityGridPointSelectorPanel.js`). Same real floor-plane
raycast, snapped to the nearest vertex (round) instead of the
nearest cell (floor). Local subdivision — a selected cell's own
anchor points can be densified (2x/4x/8x) without touching the
floor's own global 20-unit grid at all, confirmed by keeping the
subdivision map keyed per-cell rather than as a global setting.
Vertical walls grow from one real, chosen edge of an already-
selected cell (north/south/east/west), rotated in real 90° steps
rather than freely, at the same real cell size. Nexus labels — a
real canvas-texture sprite per point showing both its real world
position and its real grid-cell index, billboarding to the camera
for free via THREE.Sprite. Added to Admin's own slot 14, matching
the same, already-corrected Admin-only pattern (no separate drawer
entry). One real test bug caught and fixed along the way —
WireframeGeometry doesn't carry the same .parameters object as its
source PlaneGeometry, so the height check needed the real, computed
bounding box instead. 18 checks, all passing.

### V117
Checked before building anything: the requested keyboard-shortcuts
panel in a top "Assistance" menu already exists, fully built, fully
wired, and genuinely open to every user type — no gating found on
either the panel or the menu itself. Confirmed the real name too:
the bar itself is GlobalBar (`ui/GlobalBar.js`), with Assistance as
one of its own eight real top-level categories.

Two real, genuine problems found and fixed while verifying it,
rather than left alone: the shortcuts list itself had gone stale —
missing 't' for OmniTranslator entirely, added since this panel was
last touched. And, more importantly, the real r/f vertical-movement
handler was found to have zero typing guard at all — missed by the
earlier, session-wide typing-guard audit because it compares
e.code ('KeyR'/'KeyF') rather than e.key, a different style than
every handler that audit actually checked. Same real bug class as
the earlier backtick/Escape fix: typing the letters r or f in any
real text field was disabling orbit controls and moving the camera
vertically mid-type. Fixed with the same, already-proven guard
pattern used elsewhere in the file.

### V121
OmniBotProgram built — the real entity behind OmniNavi
(`systems/OmniBotProgram.js`, `ui/OmniProgramPanel.js`). Spawned
through the exact same omni:node-create-request pipeline every
other node uses (real fix needed along the way: base.context is
frozen and has no omniNode reference, so OmniNode had to be passed
in as a real, separate constructor argument, matching Jsonifier's
own established pattern, rather than assumed to live on context).
All four confirmed physical parts real: cube head with an embedded
CanvasTexture panel (the same real technique already proven twice
elsewhere), sphere body, stateCommunicator as its own separate
object above the head with a real, simple dot-eye face. Basic tier
gets a real, continuous idle loop (bob + spin); Intelligent tier
intentionally left with no defined behavior, per direct instruction
to leave it open-ended. Wired into the Developer menu's Dev02 slot
and the Left Drawer's ⟐OmniNavi entry, both real, dual paths into
the same real panel — Dev01 left as a genuinely honest, labeled
placeholder since OmniCommandTerminal has no real panel to wire to
yet. 19 checks, all passing — one real test-assertion bug caught
and fixed along the way (miscounted the real stateCommunicator's own
children: 3, not 2 — the sphere itself plus two eyes).

OmniTranslator's own real message-thread work (Messages as a
notification type, addressor sub-grouping, promotion into a
bookmarkable Jsonifier structure) deliberately deferred — a real,
separate, substantial build on its own, not started this pass.

### V122
OmniCommandTerminal built for Dev01 — Part 2 of its own design doc
(the command language), not Part 1 (tunnel visual) or Part 3
(OmniSense-level symbol vocabulary), both real, deliberately
separate, unstarted work. Real ⟐ grammar parser
(`utils/CommandParser.js`), a shared command registry matching the
same real pattern already proven this session
(`utils/CommandRegistry.js`), and the real seven-command starting
set already hinted at in TerminalTunnel.js's own placeholder text
(`systems/OmniCommandTerminalCommands.js`) — help, ls, cd, create,
inspect, present, pocket — each a real translation of typed text
into the exact same event a button click already triggers (ls reads
OmniNode's own registry, cd reuses goToObject, create dispatches
omni:node-create-request, inspect/present reuse omni:node-selected/
omni:structure-focus, pocket calls OmniGrab's own real sendToHand).
The doc's own three open questions each given a real, stated
default rather than left blocking: help stays flat, cd maintains a
real persistent context (shell-cwd shape), failed commands get a
real visible error echo. One real mistake caught and fixed while
building — pocket's own handler initially tried importing
sendToHand as a standalone export; it's a real instance method on
the OmniGrab class, fixed by calling it on the real, passed-in
instance instead. 18 checks, all passing.

Separately: OmniInputMonitor ("buttonReader") moved from Admin's
slot 4 to the Developer menu's slot 3, per direct request — the
panel itself listens for the same real nav-select label regardless
of which menu dispatches it, so no changes were needed to
InputMonitorPanel.js itself, only to which button triggers it.

### V126
OmniEmotionParticles built — a real, continuous, camera-attached
particle system reflecting the user's current emotional/UX state,
confirmed as a genuinely different job from StateTransitionParticles
(that one's own header explicitly says it assists state changes,
not a continuous mood display — checked directly before building
this as its own, separate module rather than extending that one).
Config-driven from a new `data/OmniEmotionStates.js`: 9 states named
directly (Normal Walking, Dash, Scared, Mad, Sad, Happy, Peace,
Chaos, Thinking/Passive), 4 more proposed per direct invitation
("any other you feel like would be necessary") — Confused, Excited,
Focused, and Alert (the last one system-level rather than strictly
emotional, but the same real particle mechanism genuinely fits
error/failure feedback). Normal Walking and Dash both genuinely
scale off StepMarker's own real speed, the same real signal
StateTransitionParticles' own Trail already uses — standing still
produces few/no particles, real movement produces real ones. Seven
real, distinct motion types implemented (drift, scatter, pulse,
sink, bounce, orbit, chaos, converge, flash) so each state reads
differently, not just differently colored. Real, smooth crossfade on
state change rather than a hard cut. Reuses the exact same proven
techniques as StateTransitionParticles (pooled BufferGeometry,
additive-blended glow texture) rather than a second, parallel
particle approach.

Dev_FPS_Exp_ListOfEmotions built alongside it — real Dev04 panel,
one button per state for live testing, named exactly as given.

14 checks, all passing — two real test bugs caught and fixed along
the way: dash needed the same movement-state exclusion as
normalWalking in the "must spawn particles" check (both are
correctly speed-driven, not always-on), and a real, positive check
was added confirming movement genuinely does produce particles for
those two states, rather than just excluding them silently.

### V127
Two real fixes and one real activation. ChronosRealityNode's default
white disc — confirmed as "the white bottom thing in the cylinder,"
the large reality-node traveling through RootSpace's own tunnel —
was opaque white (0.9) before any real texture was ever set. Now
starts fully invisible and only becomes visible once setTexture
actually gives it something real to show, matching the project's own
established honest-empty-state discipline. OmniHand made active —
confirmed directly it was never imported anywhere in main.js despite
being fully built; all four real hands (omnihand/conscious/lh/rh)
now instantiated. The "3 pages per hand, increase to 10" and
"OmniDraw as first item" requests were not acted on — checked
directly and no paging concept exists anywhere in Hand.js at all;
flagged rather than guessed at, since building a wrong paging system
would be real, avoidable rework. 6 checks, all passing.

docs/dev/Roles/Developer/TestingChecklist.json created — a real,
comprehensive, structured testing checklist covering every feature
built this session, grounded directly in BuildLog.md rather than
memory, with a real howToReach/whatToCheck pair per item rather than
a vague "does it work" list.

OmniChronos's own design doc updated with the requested JSON
timeline idea — confirmed no such concept exists yet (OmniChronos
currently only controls enabled/Z-axis/transparency/time format);
documented with a real, natural hook already in place
(ChronosRealityNode's Y-position already maps directly onto
PrimaryTime), not yet built.

### V141
⟐OmniSelect Group/Ungroup/Merge/Duplicate and a real edge-style system
built, from a detailed multi-round scoping conversation. Groups are
REAL nodes (`isGroupNode: true`) whose mesh is the actual Object3D
parent of every member mesh (via `.attach()`, reusing the exact same
reparenting mechanism the Domain/Space container system already
used) — not a display-only list. Selecting a group, or any one of its
members, highlights the whole set at once (emissive + a backface
outline mesh, a direct structural mirror of the existing Ξ genealogy-
highlight technique, using its own distinct color/scale so the two
never look identical).

New in `systems/OmniNode.js`: `_createGroup`, `_ungroupMembersOnly`,
`_ungroupNode`, `_mergeGroups`, `_duplicateGroup`, `_highlightGroup`,
`_clearGroupHighlight`. Ungroup releases members back to their real
pre-group home (a domain/space, or the top-level scene — tracked via
a new `preGroupSpaceId` field) rather than losing that information.
Merge dissolves every source group down to its real leaf members
first, then re-groups the union into one new flat group — deliberately
flattening rather than nesting empty group-of-group shells. Deleting
a group node now reparents its members back out first, so they can
never be silently hidden along with the group's own mesh (three.js
removes a mesh's entire child subtree when it's removed from the
scene — this was caught and fixed before it ever shipped, not after).
A real zero-scale `.attach()` hazard was caught the same way:
`_createNode()`'s own materialize animation sets the mesh to scale
(0,0,0) before a deferred tween grows it, and attaching a child to a
zero-scale parent is a singular transform that would corrupt every
member's local transform — `_createGroup` kills that tween and sets
the real target scale synchronously before attaching anything.

UI: `ui/OmniSelector.js`'s Inspector request now carries `groupedIds`
(not just display labels) and the volume's own `geometry`.
`ui/OmniSelectorInspector.js` gets a "⟐ Group These" button (shown
once 2+ nodes are inside the volume), reusing the volume's own
geometry/color/wireframe for the resulting group shell.
`systems/OmniInspector.js`'s per-node-type custom-options registry
(previously MasterClock-only) now also renders a GroupNode section:
member list, Ungroup, Duplicate Group, and a Merge-with-another-group
dropdown.

Edge styling: edges stay real tapered cylinder meshes, per this
file's own existing cross-browser-consistency rationale (native
WebGL line width is unreliable — most browsers ignore `linewidth`
entirely) — but every edge now carries a real, persisted style
(`localStorage['omni:edge:styles']`, keyed by `from__to`): kind
(cylinder / a genuinely thin cylinder called "line" / double),
per-edge color, thickness, dashed on/off, and an optional highlight
halo + color. 'double' and 'dashed' are built via manual
`BufferGeometry` merging rather than `THREE.Group` or multiple
objects, specifically so every edge kind still resolves to exactly
one `Mesh`/one geometry — required to avoid breaking the three
existing call sites that rebuild edges in place
(`_rebuildEdgesFor`, the node-move handler, and the storage-restore
loader) and all assume exactly that shape. Clicking an edge directly
in SELECT mode (when no node is hit) now opens the new
`ui/OmniEdgeInspector.js` panel; a "✎" button was also added to each
row of ⟐OmniNode's own existing edge list for direct discoverability
without needing to aim a click at a thin mesh in 3D. The panel writes
through `omni:edge-style-set`, following the same "external panel
writes through the owner module" pattern already used for MiniMap/
Floor settings.

Honest gap carried forward, not fixed this pass: the original,
separately-agreed "true per-shape containment" for ⟐OmniSelect
(a real per-geometry math test for Sphere/Octahedron/etc., replacing
today's identical AABB-only test regardless of which shape is
picked) was explicitly agreed to but not built — the conversation
pivoted to Group/Edge instead once the actual, more detailed request
took shape. Still open, not forgotten.

### V142
"Essence Data" — the first Omni Claim node type — built as a new
pickable entry in ⟐OmniNode's existing geometry picker grid (added to
`GEOMETRY_DEFS`/`GEO_LABELS`/`GEO_ICONS`, same as any other shape; the
grid auto-generates from those keys, so no separate UI was needed).
Placing one seeds it as `isEssenceNode: true` with a Domain (the
declared perspective/story a claim is made from), a default set of 5
evidence questions ("What is this claiming?", "What would make this
false?", etc, freely extendable), and an evidence array that starts
all-`null` — Undefined, by design, until real evidence exists.

Deliberately NOT an objective truth-verification system — there's no
attempt here to adjudicate universal fact, and that's an intentional,
discussed scope boundary, not a shortcut. What's real: each evidence
entry is a question answered with a stance (Supports Truth / Supports
False / Neutral), and the node's own state — Truth / False / Undefined
— is COMPUTED from a tally of those stances (`_computeEssenceState`),
never hand-set. A tie stays Undefined rather than guessing a side.

The node's own geometry (a subdivided icosahedron) grows small evidence
"studs" over its surface — one per question, spread evenly via a
fibonacci-sphere distribution regardless of how many questions a Domain
ends up with. Filled and colored by stance when a question's answered,
dim and hollow when it's not — so an incomplete claim is visibly
incomplete on the shape itself, not just buried in a panel. A
persistent state-color halo (the exact same backface-duplicate
technique as the existing truth/false classification highlight)
reads the claim's resolved state at a glance; it's a real separate
mesh rather than an emissive tint specifically because emissive is
already owned by node selection (`_selectNode` resets it to black on
deselect) — a halo survives selection changes cleanly, emissive
wouldn't have.

`systems/OmniInspector.js` gets a new "◈ Omni Claim" section (same
per-node-type custom-options registry the GroupNode section already
uses): Domain name/story fields, one row per evidence question with
an answer field and a stance dropdown, a computed (read-only) state
badge, and an "+ Add" control for appending custom questions beyond
the default 5. Edits flow through a new `omni:essence-evidence-set`
event, same "external panel writes through the owner module" pattern
as edges and groups — the Inspector never computes or sets state
itself, only ever submits raw evidence.

Real gaps, flagged rather than built around: there is no live/external
evidence feed (a real review API, a real supply-chain integration) —
evidence is only ever user-entered for now, appendable over time but
not automatically sourced. And there is no cross-referencing between
a claim's Domain and other Omni products/perspectives yet — the
Domain is a freeform name+story today, not yet a structured link into
the rest of the system. Both were discussed as genuinely open, bigger
pieces ("I'm probably in the middle of building that," re: an actual
verification protocol) rather than promised for this pass.

### V143
Four real, separate changes, plus one Developer Queue addition
(item 44, event-triggered wallpaper — documented, not built, see
DeveloperQueue.md).

**Duplicate + Delete on every node type** (`ui/ToolTipMenu.js`): real
gap closed — neither button existed anywhere before this, for any node
type (not a gating bug, a genuine absence). "⧉ Duplicate" and "🗑
Delete" now sit in the same quick menu every node already gets.
Delete reuses the existing `omni:node-delete-request` event Inspector's
own delete already dispatches. Duplicate is new:
`systems/OmniNode.js`'s `_duplicateNode(id)` clones a node's data with
a small world-space position offset so the copy never stacks exactly
on the original; a group node defers to the existing `_duplicateGroup`
instead (it needs its members cloned too, not just its shell); Essence
Data's domain/questions/evidence are deep-copied, not shared by
reference, so editing the copy can't silently edit the original.

**Right-click context menu on 3D nodes** (Developer Queue item 5,
now resolved): `systems/OmniNode.js`'s `_bindRaycast()` gets a real
`contextmenu` listener alongside its existing click/mousemove ones —
same raycast, same `_selectableMeshes()` hit-test the ordinary click
already uses — dispatching `omni:node-contextmenu-request { id, x, y }`
on a hit. `ui/ToolTipMenu.js` listens for it and opens its own
existing quick menu (the same one now carrying Duplicate/Delete)
pinned to the cursor position instead of the node's own floating
header — one real menu system serving both trigger paths, not a
second, competing one.

**Dash speed 2x → 3x** (`ui/MovementPad.js`, `ui/CameraMovementOptionsPanel.js`):
`_dashMultiplier` default raised from 2 to 3, plus both of its stored/
saved-settings fallback defaults (`?? 2` → `?? 3`, `|| 2` → `|| 3`) so
a fresh install and the Admin panel's own fallback agree with the new
default rather than silently disagreeing with it.

**Dash button z-index matched to the LH Menu** (`ui/MovementPad.js`):
was `z-index: 55` (rendering above the hand matrix it docks beside);
now `z-index: 40`, matching `ui/Hand.js`'s `.omni-hand` container
exactly, so the dash button and the LH hand it sits next to now share
the same stacking plane.

### V144
MiniMap position options — real gap closed: the settings panel only
ever offered the 4 corner combinations (Top Left/Top Right/Bottom
Left/Bottom Right); a genuine ask for plain standalone Top/Bottom/
Left/Right edge-center anchors, distinct from the corners, had no way
to be satisfied. `ui/MiniMap.js`'s `_applyCorner()` now handles 8
positions total — the original 4 corners plus 4 edge-centers (each
horizontally or vertically centered via `left/top: 50%` +
`translate(-50%)`, cleared the same way the corner cases already
were). `ui/MiniMapSettingsPanel.js`'s position grid lists all 8; field
label changed from "Corner" to "Position" since it's no longer
corner-only. `utils/MiniMapSettings.js`'s stale comment (only 4 values
listed) corrected — no actual validation logic existed to update,
just a comment describing fewer options than were real.

OmniNode had no way to open — real gap found and closed. Its panel
(`systems/OmniNode.js`, holding the "+ Add Node" geometry picker,
Essence Data included) only ever listened for
`omni:system-toggle { system: 'omninode' }`. Audited the whole
codebase for anything that dispatches that event with `omninode` and
found nothing: no menu entry, no keybind, no working portal. A "⟐N"
portal sphere exists in `modules/PortalSpheres.js` / mirrored in
`ui/OmniMapPortals.js` (so it shows on the MiniMap), but its click
handler only plays an expand/shrink animation — the code's own
comment says "Phase 5 will intercept here for actual traversal," i.e.
it was stubbed and never finished. So there was genuinely no way to
open OmniNode from the running UI.

Fixed for now the direct way: `ui/OmniDrawModePicker.js` (opened by
'n' or clicking ⟐OmniDraw) gets a 7th button, "OmniNode — the real
node registry, Essence Data and every other type." Unlike the other
six modes (which all dispatch `omni:nav-select` with a label),
`_choose('omninode')` dispatches the real
`omni:system-toggle { system: 'omninode' }` event directly, since
OmniNode doesn't listen for nav-select at all. This is a stopgap
placement, not a structural fix — OmniNode is a full node-type
registry, not one more "draw mode" alongside Static/Dynamic/
Jsonifier/etc., and it still doesn't touch the unfinished ⟐N portal
sphere. Both are worth a real decision later.

### V145
Hand radial menus — apps moved from page 1 to page 2, all four hands.
`ui/RadialMenu.js`'s `TOOLS` table had every hand's 10-item app list
sitting on `⟐1`, with `⟐2`/`⟐3` both null — per direct request, swapped:
`⟐1` is now null (blank) and the real lists live on `⟐2`, for
omnihand, conscious, lh, and rh alike.

Real wrinkle caught and fixed, not just a data swap: page availability
was hardcoded (`available = (page === '⟐1')`), so page 1 was the only
clickable page and the other two were locked (red "locked" flash on
click, no switch) — moving the data alone would have made the apps
permanently unreachable. Flipped the lock to page 2 instead (now the
real, usable page) and changed each hand's default `page` state from
`'⟐1'` to `'⟐2'` so the menu opens where the content actually is.
`_buildOuterRing`'s initial tool render (previously hardcoded to read
`TOOLS[handId]['⟐1']`) updated to read `'⟐2'` to match.

This lines up with an existing note in `docs/planning/BACKLOG.md`:
page 1 is planned as a future search + Metroid-Prime-style scan
feature, page 3 as an OmniKeyboard launcher — neither built yet, both
still correctly empty/locked after this change, now for the right
reason (reserved for a specific planned feature, not just unfinished).

### V146
Sequence Node — the first real piece of "a presentation in 3D, every
slide a node, every transition a drawn connection" (direct request).
Scope deliberately kept to the single-chain Presentation tier tonight;
nesting/branching/Expression are documented, not built (see
`docs/architecture/SEQUENCE_NODE.md`).

What's new, concretely:
- `systems/OmniNode.js` — `isSequenceNode` + `cameraMode` ('focus' |
  'free') added to node data. Any existing geometry can become a
  Sequence Node via a new Inspector toggle; nothing about placement or
  geometry changed.
- Drawing an edge between two Sequence Nodes in ⟐N's existing PATH
  mode is how "it changes to" gets set — reused rather than building a
  second picker. That edge renders in a dedicated amber/dashed style
  (`SEQUENCE_EDGE_STYLE`) so a presentation path reads as itself on
  sight. `_connectNodes` now enforces "only one, for now": drawing a
  new outgoing sequence edge from a Sequence Node replaces its old
  target instead of branching.
- Turning the toggle on for the first time sets `wireframe: true` once
  (never re-forced after) — the "wireframe for the initial build" look
  — and that now correctly survives a page reload (it previously
  wasn't in the node-restore path at all for ordinary nodes; fixed in
  the same pass).
- A new `omni:sequence-updated` event carries just the Sequence-Node
  edge chain, kept deliberately separate from the existing generic
  `omni:path-step` so an unrelated edge drawn anywhere else in the
  scene can never be mistaken for part of a presentation.
- `systems/OmniPresenter.js` — `_loadSequenceChain()` walks that chain
  the same way `_loadPathSequence()` already walked PATH-mode edges
  (found, not built new — the algorithm already existed). Bootstraps
  from storage at startup too, so a saved Sequence Node chain is live
  the moment the page loads, not only after the next edit.
- Per-node camera mode is respected on arrival: Focus (the default
  once a node becomes a Sequence Node) keeps orbit suspended — the
  scripted "presenter talking to camera" framing for tutorials; Free
  hands orbit back immediately. Every node that was never a Sequence
  Node keeps today's existing behavior (orbit always returns),
  unchanged.

Inspector section follows the same per-type pattern Essence Data set
in V142 (`_customOptionsHTML`/`_wireCustomOptions`), generalized
slightly so it can show up for ordinary nodes too, not just one
special type.

**Same-day follow-up** — Sequence Node is now also in `ui/OmniDraw.js`'s
own schema (the dat.GUI-style `SCHEMA` array every container object is
built from), not just the post-creation Inspector. A new "Sequence"
group — `isSequenceNode` toggle + `cameraMode` select — right after
Core, and `_exportToScene()` now carries both through to
`omni:node-create-request`. `systems/OmniNode.js`'s `_onCreateRequest`
reads them with the same defaults as everywhere else
(`isSequenceNode ?? false`, `cameraMode ?? 'focus'`), and `_createNode`
applies the same one-time wireframe default when a node is born already
flagged, not only when toggled on afterward. Nothing else in SCHEMA
needed touching — `_data`, `_persist`/`_loadPersisted`, and row
rendering are all already fully generic over whatever's in the array.

**Next-morning follow-up** — two small, real fixes:

1. **OmniDraw's wireframe/alpha/material-type gap, actually fixed now.**
   `_exportToScene()` now includes `wireframe`/`alpha`/`material` in its
   `omni:node-create-request` payload; `_onCreateRequest` passes them to
   `_createNode`; a new shared `_applyAppearanceFlags(mesh, data)` applies
   wireframe/transparency/material-type-swap to the real mesh, called from
   both `_createNode` (fresh) and `_load` (restore) so the two can't drift
   — the exact bug class already found twice before in this file
   (rotation/scale, domain double-sided material) for the same restore
   path. Sequence Node's own wireframe default now runs through this same
   shared helper instead of its own separate inline patch.

2. **MiniMap Visible toggle, in Map Settings.** `ui/MiniMapSettingsPanel.js`
   had "Visible on Start" (next-launch only) and the 'm' key (live, but
   not in any panel) — no live on/off *in the settings panel itself*. Added
   a "MiniMap Visible" row above it; dispatches `omni:minimap-visibility-set`,
   picked up in `main.js` (the only place holding the real `MiniMap`
   instance) which calls its existing `setVisible()`. The checkbox also
   listens to `omni:minimap-toggle` (already broadcast on every real
   change) so it stays honest if visibility changes some other way — the
   'm' key, or this same control — while the panel's open.

**Same-day, third pass** — OmniPanelTray, the new universal minimize
destination (full design discussion + this build in `docs/architecture/
OMNIPANELTRAY.md`). Replaces `ui/PanelIcon.js`'s free-floating orb +
Dock's old center-tray pipeline — confirmed first that all 40+ panels
already dispatch the identical `omni:panel-minimized` event, so this
could be a single-consumer swap rather than a per-panel migration.

- New `ui/OmniPanelTray.js`: Flat form (1–3 rows, row 1 always on),
  Expand/Collapse, Filter/Sort/Search header toolbar, drag-and-drop +
  context menu (Maximize/Close/Move) per tab, orientation (bottom/top/
  left/right — same idea as relocating VS Code's terminal panel).
- `ui/Dock.js` gets a small ▲ toggle in its right wing — the one place
  the Tray opens/closes from, regardless of its own orientation.
- `ui/PanelIcon.js`'s `omni:panel-minimized` listener is disabled (not
  deleted) — see its own header note.
- **Real bug found and fixed**: `ui/WindowManager.js`'s new
  `restorePanel(id)`. Checked how many panels actually listen for
  `omni:panel-restore` (the old orb's restore event) — only 5 of 40+
  that dispatch `omni:panel-minimized`. Most standalone panels had no
  way back after minimizing through the old orb at all. `restorePanel()`
  fixes this for every panel at once by working directly off
  WindowManager's own registry, not the spotty per-panel contract.
- File-cabinet (grouped, Z-depth) form and the full style pass (cyber
  tab shape, edge-fade quick-settings cluster) are deferred by direct
  agreement — see `OMNIPANELTRAY.md` for exactly what and why.

**Same-day, fourth pass** — documentation only, no code:
`docs/architecture/SOUND_DESIGN_ARCHITECTURE.md` written, prompted by
two commercial sound packs ("Boom" mechanical + modern UI) being
brought in and the real stated stakes ("this isn't a toy ... next-gen
software for communicating way more efficiently"). Confirmed first
what exists today: a flat 3-ID sound namespace (`click`/`open`/
`close`) hardcoded in `main.js`, a thin Howler.js wrapper
(`utils/SoundManager.js`) with only global volume/mute, no manifest,
no settings panel. That shape doesn't survive what's coming, so the
doc lays out the target architecture before any file gets touched:
four classes (Ambience/Field, Earcons, Event SFX/Stingers, Entity
Signatures — the last an emergent composite of the other two, not its
own sound set), a `semantic`/`decorative` role tag cutting across all
four, and a hard, non-stylistic complexity ceiling specifically for
the Earcons class, grounded in real earcon/accessibility research (a
few dozen distinct sounds is the real limit humans can reliably parse
under pressure) — direct consequence of accessibility now being an
explicit design pillar, not an afterthought, since a rigorous enough
system means someone could navigate by sound alone. Also records the
borrowed-trope idea (reverse/static/pitch-bend sounds given one fixed
permanent meaning each), the open question of whether Earcons should
map onto The 32, and the performance direction for whenever this is
actually built (manifest-driven, theme-swappable, lazy-loaded,
variation pools, per-category volume) so those constraints don't have
to be re-derived later. Explicitly design-stage only — no manifest, no
SoundManager changes, no file reorganization yet.

### V147
Four real pieces, all for one stated use case — presenting on a
classroom TV through a Logitech MX Ergo as the only input device in
reach. Full design in `docs/architecture/CRYPTXMODE_AND_PRESENTATION_
CONTROLS.md`.

- **Orbit right-click-drag panning**: `modules/OrbitModule.js`'s
  `enablePan` flipped on. **Real bug caught in the same pass**:
  `systems/OmniNode.js`'s canvas `contextmenu` listener fires on
  mouse-up regardless of drag distance, so a right-drag pan ending
  over a node would also pop that node's quick menu. Fixed with a
  drag-distance guard (tracks the real right-button-down point,
  skips opening the menu if the release moved more than ~6px).
- **Detachable LH/RH movement pads**: `ui/MovementPad.js` — a 3-button
  satellite cluster (Release / Dash, moved in from its old standalone
  spot / an inert TBD slot) on each movable pad's own rim, LH at
  3–6 o'clock, RH mirrored at 6–9 o'clock. Release detaches the whole
  group (cross + satellites, one shared GSAP offset) into a
  draggable floating panel; pressing it again snaps it back. Position
  persists per-browser across reload, resets for a different user/
  machine (plain localStorage, as requested) — OmniCustomLayout is the
  real cross-everything answer, noted for later.
- **⟐ Quick Launcher**: new `ui/OmniQuickLauncher.js` — a draggable ⟐
  icon anywhere on screen; clicking (not dragging) it opens a small
  radial popup, built fresh rather than extending `ui/RadialMenu.js`
  (that file is hardcoded to 4 corner-anchored hand menus, not an
  arbitrary dragged point). One entry today, ⟐Keyboard, in a plain
  array so a second tool later is one entry, not a refactor. Found
  along the way: `RadialMenu.js` already reserves a page for "the
  planned OmniKeyboard launcher," unbuilt — not used here (this is a
  different, 5th menu), but worth knowing it was anticipated once.
- **CryptxMode**: new `ui/OmniKeyCryptxReveal.js` — a genuinely new
  keyboard, not a third view of `OmniKeys.js`'s existing QWERTY/
  OmniKryptx toggle, confirmed directly ("completely new and different
  idea... from scratch"). Docks at the right edge, starts collapsed to
  a meta header, each reveal press exposes one more vertical column
  (Control first — Space/Backspace/Enter are the highest-frequency
  presentation actions — then the letter rows, then digits, then
  symbols), each column scrolling independently if taller than the
  panel. Typing reuses `OmniKeys.js`'s own exported `classifyChar()`/
  `computeCode()` so committed characters dispatch the identical
  synthetic-`KeyboardEvent` shape OmniKeys already uses. Lowercase
  only in this pass — a stated scope decision, not an oversight.
  MX Ergo's native back/forward buttons are mode-scoped: R/F height
  control (reusing MovementPad's existing keydown path untouched)
  when CryptxMode is closed, reveal/retract a column when it's open;
  scroll wheel moves the column selection, left click commits, right
  click retracts, middle click closes. Documented, known limitation:
  some browser/OS combinations intercept those buttons as real page
  navigation before JS sees them outside fullscreen — worth confirming
  live on the actual classroom setup.

### V148
Real bug fixed, found while walking the user through how Sequence
Node/OmniPresenter actually works end-to-end: `systems/OmniPresenter.js`
listens for `omni:system-toggle { system: 'omnipresenter' }` (its own
documented open mechanism), but nothing anywhere in the app ever
dispatched it — no button, no menu entry, no keybind. The only way to
open the panel at all was calling `omniPresenter.open()` directly.
Fixed with a `main.js` keybind on `p` (unbound, confirmed via the
compiled shortcuts list), dispatching that exact event — same pattern
`n` already uses for OmniDraw/OmniNode. Added to
`ui/OmniKeyboardShortcutsPanel.js`'s own compiled list too.

### V149 — "bug squashing mode"

Two real, confirmed regressions from V147's own new features, both
caught by direct inspection rather than guessed at, plus three new
builds.

**Bugs fixed:**
- `ui/OmniQuickLauncher.js` — the `.oql-launcher` element never set
  `pointer-events: auto`. `#omni-ui` (its shell parent, per
  `index.html`'s real, non-fallback CSS) sets `pointer-events: none`
  on itself so the canvas stays interactive through the UI layer;
  every interactive child has to explicitly opt back in — the
  established pattern everywhere else (`RadialMenu.js`'s
  `.radial-item`, `MovementPad.js`'s `.omni-pad-sat`). This one never
  did, so it silently never received a single click. Confirmed by
  reading `index.html` line 56 directly, not assumed. Fixed by adding
  the declaration. Also relocated its default (first-boot, no saved
  position yet) spawn point from top-center to the exact center of
  the bottom Dock — "kind of like apple's hold-home-button on their
  legacy phones," per direct request.
- `ui/MovementPad.js` — two issues on the satellite cluster (Release/
  Dash/TBD):
  1. `.omni-pad-sat` had `z-index: 40`, one below `.omni-pad`'s own
     `z-index: 41`. Each satellite sits just outside the pad's
     circular edge by design, but a square button's own corner
     nearest the pad genuinely dips a few px inside the pad's
     bounding circle at the diagonal (Dash) position — confirmed by
     working through the real `_buildSatGeom` geometry by hand, not
     assumed. With the pad stacked above there, that corner silently
     ate clicks. Fixed by moving satellites to `z-index: 42`, strictly
     above the pad.
  2. `_setDetached()` only ever set `aria-pressed` on the Release
     button (screen-reader-only, invisible on screen) and never
     toggled the same `.is-active` glow class `toggleDash()` already
     applies to itself. The pad's own `is-detached` box-shadow bump is
     subtle enough that clicking Release genuinely looked like
     nothing happened. Fixed by toggling `.is-active` on the Release
     button too, matching Dash's existing, working feedback.

**Built:**
- `ui/OmniKeys.js` — added a `KryptxKeyboard` entry to OmniKeys' own
  top menu/header row (`#ok-modes`, first in the lineup), as a second,
  independent opener for CryptxMode that doesn't depend on the ⟐ Quick
  Launcher. Dispatches the same `omni:cryptx-keyboard-toggle` event
  the launcher's own Keyboard tool uses. Deliberately not a real
  `data-mode` button — it doesn't touch `this._mode` or the QWERTY
  grid, just opens the separate Kryptx panel.
- `ui/OmniMeter.js` — new file, replaces `ui/OmniVerticalMeter.js` as
  the thing `main.js` instantiates (that old file is left in the repo
  untouched; its track/tick/marker math is what this one reuses for
  the Vertical/Y indicator). Two new siblings join it: a Horizontal/X
  track along the top of the screen, and a Depth/Z line running from
  the top edge down to screen-center. All three consolidate under one
  ⚙ settings popover — per-axis show/hide checkboxes, plus a toggle
  between Horizontal/Vertical/Depth and plain X/Y/Z labels (either
  naming was fine per direct request). Range is ±525 on every axis —
  half of `WallpaperSphere.js`'s own `BASE_SIZE` (1050) — centered on
  each axis's own real rest value (Y on `CENTER_Y`, X/Z on world
  origin), per direct request: "as large as the wallpaper is. Actually
  half that. So the user doesnt feel like that have an infinite
  boundary."
- `systems/OmniTrackingNodes.js` — new file. Two scene nodes moving on
  a continuous Lissajous-style path (X oscillates at twice Z's
  frequency — "two iterations for the x and one for the z" — plus an
  independent Y bob, "the Y is actually good too"), each trailing a
  short-lived pool of fading/shrinking ghost meshes as a motion-trail
  afterimage. Clicking a node locks the camera onto it — a real
  follow-cam that keeps whatever relative angle the user approached
  from and lerps toward it every frame — suspending `OrbitControls`
  via the app's own existing `omni:orbit-disable`/`omni:orbit-enable`
  event pair (same mechanism `CameraTravel.js`/`OmniPocket.js` already
  use), and reporting the lock through the same `omni:node-selected`
  event every other selection path dispatches — so the existing
  Z-Targeting reticle (`modules/OmniTargeting.js`) shows up around the
  locked node automatically, no second targeting system built.
  Clicking the locked node again, or clicking empty space, releases
  it back to free orbit — direct reference to Zelda's own Z-targeting
  feel.

### V150 — real movement pads for OmniHand/ConsciousHand

Direct request: "create movement pads for the conscioushand and
OmniHand and adjust the tool context with each hand to mirror the lh
and rh." Previously both were `PAD_CONFIGS` entries with
`movable: false, keyboard: null` — a visible but fully inert "TBD"
cross with no listeners attached at all (`_buildDirBtn`'s own
`isTBD = !cfg.movable` gate skips wiring entirely). Each hand already
had its own real ⚇ pad-toggle button in `ui/Hand.js` though
(`topRow` includes `'pad'` for all four hands, not just LH/RH), so
toggling it previously just revealed an empty, non-functional cross.

**`ui/MovementPad.js`:**
- OmniHand (top-left) now mirrors LH (bottom-left)'s translate-move
  semantics; ConsciousHand (top-right) mirrors RH (bottom-right)'s
  altitude+orbit NAV semantics — same functional pairing the corners
  already visually suggest. `_applyLHMovement`/`_applyRHMovement`
  generalized into `_applyTranslateMovement(cam, delta, handId)` /
  `_applyNavMovement(cam, delta, handId)`, called for both hands in
  each pair rather than duplicating the logic. Dash stays an
  LH-exclusive modifier (only applied when `handId === 'lh'`) — OmniHand's
  own Dash satellite slot is inert, same as RH's always was.
- New keyboard bindings, chosen to avoid every already-bound key
  (checked against `OmniKeyboardShortcutsPanel.js`'s compiled list and
  `main.js`'s `HAND_KEY_BINDINGS`, which already claims Numpad1-4 for
  the hand-menu shortcuts): OmniHand uses the numpad's operator row
  (`/` `*` `-` `+` → up/down/left/right); ConsciousHand uses Numpad7/9
  (up/down only — mirrors RH's own R/F, which also only binds
  up/down, never left/right).
- Satellite clusters (Release/Dash/reserved) now build for all four
  movable hands, not just LH/RH — `_buildAllSatelliteClusters`,
  `_persistDetachState`/`_restoreDetachState` generalized from a
  hardcoded `['lh','rh']` to `Object.keys(PAD_CONFIGS).filter(id =>
  movable)`. Release is wired for all four (full detach/re-dock
  parity); Dash stays visually present but inert on every hand except
  LH, matching the pre-existing RH behavior.
- Satellite rim geometry (`_buildSatGeom`) generalized to support
  top-anchored pads, not just bottom-anchored ones — LH/RH's cluster
  leans inward-and-down toward the bottom-center gap near the Dock;
  OmniHand/ConsciousHand's leans inward-and-up toward the top-center
  gap instead (the straight-down 180° reserved slot becomes
  straight-up 0°, Dash's diagonal flips from 135°/225° to 45°/315°).
  Release stays nearest screen-center either way (90°/270°).

**`ui/Hand.js`:** `padFunction` labels for OmniHand/ConsciousHand
updated from the old placeholder text ("Switch axiomatic app" /
"Switch axiomatic spatial function") to describe what their ⚇ button
actually opens now.

**`ui/RadialMenu.js`:** "adjust the tool context... to mirror the lh
and rh" — OmniHand's own `⟐2` radial tool list now mirrors LH's
(Translate3D/Rotate3D/Scale3D/OrbitControl/...); ConsciousHand's
mirrors RH's (ColorShift/MaterialMorph/ShapeBlend/...). Each hand's
own `abbr`/`color` identity is untouched — only the tool content
mirrors, same pairing as the pads themselves. Confirmed via direct
inspection that tool selection here (`omni:tool-select`/`omni:tool-
deselect`) isn't consumed anywhere else yet, so this is a
self-contained content change.

### V151 — radial/pad stacking fix + satellites tied to pad visibility

Direct feedback after testing V150's new OmniHand/ConsciousHand pads.

**Real bug fixed — `ui/RadialMenu.js`:** "the tool menu for both
consciousHand and OmniHand cannot be seen if the pad is out." Root
cause: `MovementPad.js`'s own `_handleRadialToggle` deliberately bumps
a hand's pad to `z-index: 60` while that hand's own radial Tool menu
is open, so the pad stays clickable through it — but `.omni-radial`'s
own z-index was only `55`, so the pad's boost put it ABOVE the radial
popup instead, hiding it outright rather than just making it
awkward to reach. This exact bug applied equally to every hand, LH/RH
included, but OmniHand/ConsciousHand's pads used to sit at
`opacity: 0` permanently (`movable: false`, TBD), so the overlap was
never visibly real until V150 gave them genuine, visible pads. Fixed
by raising `.omni-radial` to `z-index: 65`, above the boosted pad on
every hand, not just the two that happened to surface it.

**Built — `ui/MovementPad.js`:** "put it so that the 3 buttons for
both hands come out when the movement pads come out." The satellite
cluster (Release/Dash/reserved) used to be independent top-level
elements with no opacity tie to their own pad at all — permanently at
full opacity from the moment they were built in `init()`, regardless
of whether the pad itself was ever toggled visible. New
`_animateSatellitesIn(handId)`/`_animateSatellitesOut(handId)`,
called from the pad's own existing `_animateIn`/`_animateOut`, fade
each satellite in/out in lockstep with its pad — same timing/easing,
Release and Dash settling at full opacity, the reserved slot at its
usual dimmed 0.30. `.omni-pad-sat`'s own CSS now defaults to
`opacity: 0` at rest, matching `.omni-pad` itself, so a satellite
cluster is never visible while its pad is collapsed. This also
directly addresses the separate "the 3 buttons for the LeftHand...
are gone" report — LH's satellites were always built and positioned
correctly (confirmed by hand-computing `_buildSatGeom`'s own numbers,
unchanged from before V150), so whatever made them read as "gone" in
that particular test, tying their visibility deterministically to the
pad's own open/closed state — rather than leaving them floating
independently, with no clear signal for when they should be visible —
removes the ambiguity either way.

### V152 — OmniPresenter background spinners

Direct request: three supplied gear images as a layered, rotating
backdrop inside the ⟐p OmniPresenter panel, applied back-to-front in
this order — Gear (white), Gear (Gold), Gear (solarSystem). Assets
saved to `assets/images/gear-white.svg`, `gear-gold.svg`,
`gear-solarsystem.png`, following the same `./assets/images/...`
reference convention `modules/WallpaperSphere.js` already uses for its
own default wallpaper.

**`systems/OmniPresenter.js`:**
- New `.op-bg-spinners` layer — three `<img>` elements with no
  per-image `z-index`, so plain DOM order *is* paint order: white
  first (furthest back), gold second, solarSystem last (nearest the
  real content) — exactly the requested ordering. Each spins via one
  shared `@keyframes op-gear-spin`, at a different size/speed/
  direction/opacity so the three read as layered depth rather than one
  flat spinning image (white: 420px, 100s, forward, 0.10 opacity; gold:
  300px, 55s, reverse, 0.18; solarSystem: 320px, 75s, forward, 0.24).
- Real fix made along the way: the old `.op-panel` carried its own
  background directly (`--op-bg`, 0.93 opacity) — a child element can
  never paint behind its own parent's background, so simply adding the
  spinners as a child wouldn't have made them visible at all; the
  panel's own background would always sit behind everything, including
  the new layer. Moved that background onto a new `.op-content`
  wrapper around all the existing panel markup instead, placed above
  `.op-bg-spinners` in the same stacking context, and eased its
  opacity from 0.93 to 0.84 so the spinners actually read through it
  rather than being almost entirely blotted out. `.op-panel` itself is
  now transparent — purely a positioning/blur/border shell.
- No IDs or classes on any existing control changed — `.op-content` is
  a pure wrapper, so every existing `querySelector` binding in
  `_bindPanelControls` keeps working unchanged.

### V153 — OmniGallery: default texture gallery for nodes

Direct request: a new default gallery panel, OmniGallery, for textures
that can be put on node meshes — a ToBeSorted bucket first, then
SystemAssets with geometry-type folders underneath, selectable from
any inspector.

**New file `systems/OmniGallery.js`:**
- Built exactly to OmniPresenter's own architectural pattern: a
  floating panel constructed from a template string into a DOM node
  under `#omni-ui`, its own scoped `<style id="omni-gallery-styles">`
  injected once, slide in/out via GSAP, module contract
  (`constructor`/`init`/`update`/`destroy`). Anchored bottom-*left*
  (mirrored from OmniPresenter's bottom-right slot) so the two panels'
  default positions never overlap.
- Opens/closes via `omni:system-toggle { system: 'omnigallery' }` —
  same convention every other panel in this codebase uses — and via a
  second, dedicated `omni:gallery-toggle` event that optionally carries
  `{ select: true }` to open the panel in "pick a texture" mode (used
  by the Inspector's new Gallery button, below). `openForSelect()` is
  also exposed directly on the instance.
- Folder tree, in the literal order asked for: `ToBeSorted` (empty,
  built and rendered even though nothing is in it yet — a real,
  navigable, currently-empty bucket for future/uncategorized assets)
  then `SystemAssets → Geometries`. The Geometries folder list is
  built from `GEOMETRY_DEFS`/`GEO_LABELS`, imported straight from
  `systems/OmniNode.js` — the actual live registry of geometry types a
  node can be swapped to in this app (20 types: Box, Sphere, Cylinder,
  Cone, Torus, TorusKnot, Octahedron, Tetrahedron, Icosahedron,
  Dodecahedron, Plane, Circle, Ring, Capsule, Lathe, Tube, Extrude,
  Shape, Edges, Wireframe) — not an invented list. `EssenceData` is
  left out, matching `OmniInspector.js`'s own `GEO_TYPES` list, since
  it's OmniNode's special internal type rather than a plain geometry
  swap target.
- Left-pane tree (expand/collapse, persisted to
  `localStorage['omni:gallery:ui']`) + right-pane responsive grid of
  swatch thumbnails for whichever folder is active. Clicking a swatch
  dispatches `omni:gallery-texture-select { path, label }` on
  `window` — the path is the same `./assets/images/<file>` relative
  form `modules/WallpaperSphere.js`'s `DEFAULT_IMG_URL` already uses —
  and, if the gallery was opened in select mode, closes the panel
  immediately after, like a native file picker's "choose" action.
- Keyboard shortcut: `g` (free — checked `HAND_KEY_BINDINGS` and every
  other `e.key ===` keydown handler in `main.js` plus
  `ui/OmniKeyboardShortcutsPanel.js`'s `SHORTCUTS` array first; nothing
  else claims it). Wired in `main.js` the same way `'p'` opens
  OmniPresenter — a plain `keydown` listener dispatching
  `omni:system-toggle`. Added to `SHORTCUTS` in
  `ui/OmniKeyboardShortcutsPanel.js` too.

**New assets — `assets/images/` (13 files, all SVG, all actually read
before naming — none kept their meaningless export names):**
- `gallery-tex-lotus-emblem.svg` — a lotus-flower line emblem.
- `gallery-tex-panel-square-a/b/c.svg` — three large (4941×4941)
  rounded-square UI-panel frame variants.
- `gallery-tex-panel-nested-square-a/b/c.svg` — three nested/
  concentric rounded-square panel variants (1930×1929).
- `gallery-tex-connector-bar.svg` — the thin horizontal pill/connector
  bar shape.
- `gallery-tex-blueprint-grid-corner.svg` — a grid-of-dots blueprint
  pattern with L-bracket corner marks (ex-"Asset_10").
- `gallery-tex-technical-corner-frame.svg` — a technical corner-frame
  line pattern with dash/bracket details (ex-"Asset_11").
- `gallery-tex-schematic-burst-emblem.svg` — a symmetric mirrored-
  quadrant schematic burst emblem (ex-"Asset_12").
- `gallery-tex-quadrant-schematic-pattern.svg` — a symmetric mirrored-
  quadrant schematic line pattern (ex-"Asset_13").
- `gallery-tex-dashed-rule-pair.svg` — the faint (`opacity:.36`)
  dashed/segmented top-and-bottom rule pair (ex-"Asset_18").

All 13 are registered inside **both** the Plane and the Box geometry
folders, per the literal ask ("Inside the plane and box geometries
folders... please add these"). Judgment call: none of the 13 looked
clearly unsuited to either shape (they're all flat decorative/UI
textures, not something shape-specific like a 6-face skybox cross),
so nothing was excluded from either folder — documented here rather
than silently deviating.

**`systems/OmniInspector.js` — "choose from gallery" wiring:**
- Added a `⟐g Gallery` button into the existing Texture slot's URL
  row (`#oi-tex-gallery`, styled with the same `.oi-slot-apply` class
  the existing Apply button already uses — no new CSS needed).
  Clicking it dispatches `omni:gallery-toggle { select: true }`.
- One new class-level listener for `omni:gallery-texture-select`,
  registered once in `init()` — the same pattern this file already
  uses for `_onForceSaveFlush` (see that handler's own comment): the
  texture slot's `body`/`ext` closures live inside `_wireAppearance()`,
  which re-runs on every node selection, so registering the listener
  there directly would pile up one per node ever inspected. Instead,
  `_wireAppearance()` now stashes the current node's texture-slot
  `body`/`ext` onto `this._texSlotBody`/`this._texSlotExt`, and the one
  class-level listener reads those and calls the existing
  `_applyTextureUrl()` — the exact same code path the Apply button and
  file-drop already use, so a gallery pick goes through
  `THREE.TextureLoader`, sets `material.map`, flips `needsUpdate`, and
  persists via `_saveExt()` exactly like any other texture source. The
  listener no-ops if no mesh is currently selected, so a stray pick
  with nothing selected can't throw.
- `main.js`: imports `OmniGallery`, instantiates it alongside
  `omniPresenter`/`omniPocket`/etc., and registers it via
  `base.addModule(omniGallery)` — identical wiring to every other
  system in that block.

No existing IDs, IPC event names, or control bindings were touched —
OmniGallery is fully additive, and the Inspector change only adds one
new button + one new listener alongside the untouched existing
texture-slot code.

### V154 — theme centralization, MiniMap off by default, Kryptx nudge, minimize-to-tab restore fix

Four direct asks in one pass. Dated 2026-10-04.

**1. "Theme everything" — the blue accent and shared panel colors**

Investigated before building anything, and found two separate real
things already in the codebase, not one gap:

- A *complete* theme system already exists and is already running:
  `ui/ThemeManager.js` loads `data/themes.json` (`dark` / `light` +
  a saved `custom` set) and applies it by setting
  `--omni-theme-bg/-border/-header-bg/-text/-text-dim/-text-muted/
  -accent/-input-bg/-input-border` on `document.documentElement`.
  Roughly 50 panels (every `*SettingsPanel`, the Account* panels,
  `OmniKeys.js`, `OmniDraw.js`, `AdminPanel.js`, and more) already
  define their own local CSS vars as
  `--xx-bg: var(--omni-theme-bg, <their own original literal>)`, so
  they already pick up a theme switch. `main.js` already calls
  `ThemeManager.initTheme()` on startup, and `ui/AdminPanel.js`
  already has a working theme picker + custom-color editor. None of
  this needed building — confirmed it's real and wired, and left it
  untouched.
- The actual gap: the specific blue — `#7fd8ff` / `rgba(127, 216,
  255, …)`, which is also `data/themes.json`'s `dark.accent` — is
  *also* hardcoded directly as a raw literal, independent of the
  `--omni-theme-accent` hook above, in a dozen-plus files' hover/
  active-state glows. Those don't derive from `--omni-theme-accent`,
  so switching to the `light` theme via AdminPanel wouldn't re-color
  them — a real, if minor, theme-consistency gap.

**Fix — `ui/OmniTheme.js` (new file):** defines `:root { --omni-color-
accent-blue: #7fd8ff; --omni-color-accent-blue-rgb: 127, 216, 255; }`
via the same injected-`<style>`-by-id convention every other module in
this app already uses. Wired into `ui/index.js`'s `init()` as the very
first step (`injectOmniTheme()`, before any panel's own
`injectStyles()`).

**Files edited to reference the token instead of repeating the
literal** (every value reproduced exactly — same resolved color, same
alpha per call site, confirmed visually-equivalent): `ui/
AccountDashboardPanel.js`, `ui/AccountLoginPanel.js`, `ui/
AccountProfilePanel.js`, `ui/MiniMapSettingsPanel.js`, `ui/
OmniCommunicationPanel.js`, `ui/OmniDraw.js`, `ui/OmniDrawDynamic.js`,
`ui/OmniJsonifier.js`, `ui/OmniKeys.js`, `ui/OmniPanelTray.js`, `ui/
OmniStructurePanel.js`, `ui/CameraTravelSettingsPanel.js`, `ui/
ToolTipSettingsPanel.js`, `ui/OmniUserPanel.js`, `systems/
OmniInspector.js`. `#7fd8ff` → `var(--omni-color-accent-blue)`;
`rgba(127, 216, 255, X)` → `rgba(var(--omni-color-accent-blue-rgb), X)`.

**Caught myself before shipping it:** an initial pass also rewrote
three occurrences that looked like the same literal but weren't CSS at
all — `ui/OmniDrawDynamic.js` (a `color` field in an `omni:node-create-
request` detail, consumed as a `THREE.Color` string), `systems/
OmniPlayerGame.js` (`EMOTIONAL_STATES.curious.color`, consumed by
`mat.color.set(...)` in `modules/OmniExpressionator.js`), and `ui/
OmniCellPanel.js` (`SERIES_COLORS`, a chart-series palette, not panel
chrome). A `var(--omni-color-accent-blue)` string means nothing to
`THREE.Color` or a canvas/D3 color parser — all three were reverted
back to the literal `#7fd8ff` before this was done. Left alone on
purpose, documented in `ui/OmniTheme.js`'s own header so it isn't
"fixed" again by accident later.

**Deliberately not done:** fully closing the light/dark gap for those
dozen-plus literal glows (making them read `--omni-theme-accent`
instead) — CSS can't split a theme's `accent` hex back into separate
R/G/B channels for a translucent `rgba(…, 0.16)` wash without
`color-mix()`, which would be a second, larger pass across the same
files. Also deliberately left `--omni-theme-bg/-border/-text/etc.`
alone — already live and working via ThemeManager, nothing to add.

**2. MiniMap off by default**

`utils/MiniMapSettings.js` — `DEFAULTS.startVisible` flipped from
`true` to `false` (one line, comment explains how to flip it back).
This is the real flag `ui/MiniMap.js` reads at `init()` to decide its
initial `_visible` state (`this._visible = this._settings.
startVisible`). Everything else — the 'm' key toggle, and the live
`omni:minimap-visibility-set` listener in `main.js` that `ui/
MiniMapSettingsPanel.js`'s own toggle fires — is untouched, so the
MiniMap can still be turned on/off live without a reload. **To turn it
back on by default:** flip that one line back to `true`, or open the
MiniMap settings panel (Admin) and toggle "Visible on Start."

**3. KryptxKeyboard — arrow buttons to move it out**

Found: "Kryptx" in this app is `ui/OmniKeyCryptxReveal.js`
("CryptxMode," opened via `omni:cryptx-keyboard-toggle" from `ui/
OmniKeys.js`'s "KryptxKeyboard" button) — a separate docked panel,
`position: fixed; right: 0`, not a mode of `ui/OmniKeys.js` itself.

Added two header buttons, `◂` (out) and `▸` (in), using the exact
offset-on-top-of-docked-position pattern `ui/MovementPad.js` already
uses for its own detach mechanic (`gsap.set(el, { x, y })` layered
over the CSS-docked position, never touching the docked CSS properties
themselves):
- `_offsetX`, nudged by `NUDGE_STEP` (48px) per click, applied as
  `gsap.set(this._el, { x: -this._offsetX })` on top of `right: 0`.
- Bounded to `[0, _maxOffset()]`, where `_maxOffset()` is computed from
  the *current* panel width (`HEADER_W + revealedCount * COL_W`) and
  `window.innerWidth`, re-clamped every time columns are revealed/
  retracted (so revealing a column can't push an already-maximal
  offset off-screen) — same "can't move it off-screen" requirement
  MovementPad's own detach bounds satisfy.
- `◂`/`▸` disable themselves at the bounds (mirrors MovementPad's own
  disabled-state convention).
- Persisted to `localStorage` (`omni:cryptx-keyboard:offset`), same as
  MovementPad's own detach offset — survives reopening the panel and
  page reloads.

**4. Minimize-to-tab — real bug found and fixed, not just explained**

The feature: minimizing any panel (its header's `_`/`–` control) sends
it to `ui/OmniPanelTray.js`, a real tray of tabs toggled open/closed by
the small `▲` arrow in the Dock's right wing. Clicking a tab is
supposed to restore (maximize) that panel and remove its tab.

Read the full chain end to end rather than guessing. Every panel that
minimizes dispatches the same `omni:panel-minimized` event (confirmed:
43 files). `OmniPanelTray._maximizeTab(id)` calls `WindowManager.
restorePanel(id)` then unconditionally removes the tab. Read `ui/
WindowManager.js`'s `restorePanel`:

```js
export function restorePanel (id) {
  const entry = registry.get(id)
  if (!entry) return false                                   // ← bug
  entry.el.style.visibility = 'visible'
  bringToFront(id)
  window.dispatchEvent(new CustomEvent('omni:panel-restore', { detail: { id } }))
  return true
}
```

Its own header comment claims it "still dispatches `omni:panel-
restore`... for the handful of panels that do listen" even when not
registered — but the code returns `false` **before** reaching that
dispatch for any unregistered id, so that promise was never actually
kept. Cross-checked which of the 43 minimizing panels are registered
with `WindowManager.register(...)` (the ~45-panel `IndexedPanel.js`-
based majority all are) versus which only listen for `omni:panel-
restore` directly: `ui/Panel.js` (the lh/rh base panels) does listen
for it — so its tab was silently un-restorable too, the early return
skipped the dispatch it needed. `systems/OmniNode.js`, `systems/
OmniPocket.js`, `systems/OmniPresenter.js` dispatch a *different*,
unconsumed event (`omni:panel-restore-handler`, only ever read by
`systems/EventTestIndicators.js` for a debug flash — nothing stores or
calls the handler it carries) and never import `WindowManager` at
all — a second, deeper, pre-existing gap: those three panels were
**completely unreachable** once minimized, by any route, confirmed
by `grep`.

**Fixed:**
- `ui/WindowManager.js` — `restorePanel(id)` now dispatches `omni:
  panel-restore` unconditionally; the registry-based visibility/
  z-index branch only runs when the id *is* registered. Fixes `ui/
  Panel.js`'s lh/rh tabs for real.
- `systems/OmniNode.js`, `systems/OmniPocket.js`, `systems/
  OmniPresenter.js` — each now imports `WindowManager` and calls
  `WindowManager.register(id, el, label)` right after its panel
  element is built (`'omninode'`, `'omnipocket'`, `'omnipresenter'` —
  the exact same ids they already use in their `omni:panel-minimized`
  dispatch), so `restorePanel` can actually find and unhide them. This
  is the standard, already-established registration call every
  `IndexedPanel.js`-based panel makes; these three just never made it.

Re-verified after the fix: every one of the 43 panels that dispatches
`omni:panel-minimized` is now either `WindowManager`-registered or
listens for `omni:panel-restore` directly (checked by diff, zero
remaining gaps) — a tab in the tray now actually brings its panel back
for all of them, not just the ones that happened to implement the
other half of the contract.

**Real, correct usage** (answering "I don't see this working"): click
a panel's `_` (or `–`) header button to minimize it — nothing appears
to happen in the corner, because the destination is the Dock's small
**`▲` arrow** in its far-right wing, not anywhere near the panel
itself. Click that arrow to open the tray (it rotates 180° while open)
and the minimized panel appears as a tab inside it. Click the tab to
restore the panel; right-click (or long-press) a tab for Maximize /
Close / Move. That `▲` arrow is the one, fixed, always-reachable place
the tray opens from regardless of which edge the tray itself is
docked to — genuinely easy to miss since nothing else in the UI points
at it.

**Verification this pass:** `node --check` on all 171 `.js` files in
the repo — zero failures.

### V155 — MiniMap migration fix, Admin slot changes, OmniPointing/OmniStemming (OmniMeter(External))

Dated 2026-10-04.

**1. `utils/MiniMapSettings.js` — the real root-caused minimap bug**

Already root-caused coming into this pass: `DEFAULTS.startVisible` was
flipped to `false` in V154, but `loadSettings()` did
`{ ...DEFAULTS, ...JSON.parse(raw) }` — a saved blob already in this
user's browser (from before the default changed) always overrode the
new default, forever, no matter what the code said. Fixed with a
one-time migration: added `STORE_VERSION = 2` and a `MIGRATIONS` list.
`loadSettings()` now reads any saved blob's own `_v` (missing = `0`),
and if it's older than `STORE_VERSION`, runs the matching migration(s)
— here, forcing `startVisible` back to the new code default while
leaving `corner`/`showPortals` exactly as the user had them — then
immediately re-persists with the bumped `_v` so this runs exactly
once. After that, the user's own future toggling of "Visible on
Start" is respected normally, in either direction. Verified by reading
the fixed load path end to end (`utils/MiniMapSettings.js`).

**2. Admin panel slot changes (main.js, `admin`'s `specialSlots`)**

- Slot 15 `FloorManager` → slot 16 `FloorManager` (same onClick/label,
  renumbered to make room for slot 15 below).
- Slot 13's label: `OmniMeter` → `OmniMeter(Internal)`. Same onClick
  target — `ui/OmniMeter.js` itself is completely untouched, this is a
  label-only rename.
- Slot 15: new, real `OmniMeter(External)` — not a label change. See
  below.

**3. OmniMeter(External) — OmniPointing / OmniStemming, a real, new system**

Built `systems/OmniPointing.js` and registered it in `main.js` right
after `omniRealityGridPointSelector`. Per direct confirmation this is
its **own** system, not a mode on `systems/OmniRealityGridSelector.js`
/ `systems/OmniRealityGridPointSelector.js` — it only reuses their
real `GRID_SPACING = 20` / `FLOOR_Y = -0.08` constants (neither module
exports them, so they're duplicated here on purpose, documented).

Grid basis is procedural per direct confirmation: no persistent point
objects exist in the scene. Every hover raycasts the cursor onto the
floor plane and snaps to the nearest grid intersection by spacing
math; nothing becomes a real object until "Highlight and Edit" is
actually clicked.

What's real and working:
- **Hover tooltip** — shows the snapped `(x, y, z)`, reusing
  `var(--ttm-bg/-color/-border)` (the same CSS vars
  `utils/ToolTipSettings.js` already drives) for visual parity with
  every other tooltip in the project. Shows a saved title first line
  if that exact coordinate has one.
- **Neighbor fade-by-distance** — a real, lightweight DOM-overlay
  effect: small screen-projected dot elements (pooled/reused, not
  recreated every frame) around the hovered point, opacity falling
  off linearly to 0 at `FADE_MAX_DIST = GRID_SPACING * 2.5` (chosen,
  documented constant). Chosen over spawning real Three.js geometry
  per candidate point since the whole effect is cursor-anchored and
  transient — documented in the file's own header comment.
- **Click → real subContextMenu** (`.omp-quickmenu`, its own CSS
  deliberately modeled on `ui/ToolTipMenu.js`'s `.ttm-quickmenu`/
  `.ttm-action-btn`, kept as a separate copy so OmniPointing never
  depends on ToolTipMenu's init order): **TakeMeThere** (real camera
  tween, same `gsap.to(camera.position, {...})` pattern as the Spaces
  feature / `utils/CameraTravel.js`, adapted for a bare coordinate
  since there's no mesh to tween toward here), **Title** (real
  `window.prompt`, persisted to `localStorage` keyed by exact
  coordinate, shown on future hovers of that same point), **Pocket**
  (real, honest, `disabled` stub — matches this codebase's own
  established "labeled, not wired" convention, same as Developer →
  OmniCommandTerminal in `main.js`), **STEM** (real, not a stub — see
  below), **Highlight and Edit** (real — see below).
- **OmniStemming** — toggled by the **`KeyJ`** shortcut (checked
  against every binding in `main.js`'s keydown handlers and
  `HAND_KEY_BINDINGS`, and every entry in
  `ui/OmniKeyboardShortcutsPanel.js`'s `SHORTCUTS` list first; `j` was
  unclaimed by either — added a `SHORTCUTS` entry for it), only while
  OmniMeter(External) itself is active. While on, hovering follows a
  vertical "stem" through the snapped `(x, z)` column: the mouse's
  screen position is raycast against a vertical plane containing that
  stem's own axis and facing the camera (not the floor plane),
  clamped to `[FLOOR_Y, FLOOR_Y + STEM_HEIGHT]`, giving the exact
  `(x, y, z)` along it. A faint preview dashed line follows the hover;
  clicking "activates" that exact point as the real, persisted,
  highlighted **ActiveStemming** line (only one at a time — a
  documented scope choice, matching the user's own description of it
  as a single highlighted state) and opens the same subContextMenu,
  mirrored: STEM becomes "Deactivate STEM," and Highlight and Edit
  drops the locationNode at the exact clicked point along the stem
  rather than at floor level.
- **Vertical dashed stem** — a real dashed line, `STEM_HEIGHT = 14`
  world units, rising only from the point (not also descending — a
  documented call; the user's own wording named "rising" explicitly
  and left descending undecided). Built via real geometric dashing
  (stacked short cylinder segments with real gaps) — grepped for
  "Dashed" first per instruction, and that search found
  `systems/OmniNode.js`'s own `_buildDashedCylinderGeometry`
  (segmented-cylinder dashing) as the *only* prior dashed-line
  technique in this project; `THREE.LineDashedMaterial` is never used
  here, so OmniPointing's own `_buildDashedVerticalLine` follows that
  existing convention instead of introducing a second one.
- **Highlight and Edit → real `locationNode`** — dispatches the real
  `omni:node-create-request` event `systems/OmniNode.js` already
  listens for, with `geometry: 'SphereGeometry'`, `scale: 0.22`,
  `color: '#ffe14d'` (yellow), and `isLocationNode: true` +
  `pointingCoordinate: {x,y,z}`. This is a real, fully registered
  OmniNode — selectable, deletable, draggable, same as any other node.
  Carries its own sonar-ping ring effect: three looping,
  expanding-and-fading rings (`RingGeometry`, lying flat), added as
  independent scene objects at the node's world position (not as
  children of the tiny node mesh itself — its own `0.22` scale would
  otherwise shrink the rings down to near-nothing too), re-attached on
  both fresh creation (`omni:node-created`) and page-reload restore
  (`omni:node-restored`, so it survives a reload).

**Honest note, stated plainly**: no "sonar" effect, and no single,
reusable "the 0,0,0 point's own marker" object, exist anywhere in this
codebase — grepped for "sonar"/"Sonar" project-wide, zero matches, and
confirmed no origin-specific persistent marker exists either. The
sonar-ping effect built here is therefore a **new, original effect**
inspired by the user's own description (smaller than
`modules/PortalSpheres.js`'s own orbital-ring radius, the closest real
analogue found), not a scaled-down copy of a pre-existing one.

**Real bug found and fixed in the same pass**: `systems/OmniNode.js`'s
`omni:node-create-request` handler (`_onCreateRequest`) rebuilds a
fixed object literal field-by-field rather than spreading the
incoming event detail — so without an explicit line for them,
`isLocationNode`/`pointingCoordinate` would have been silently
dropped on every node OmniPointing creates this way, and
`OmniInspector.js`'s new Location section would never have triggered
for a single one of them. Fixed by adding
`isLocationNode: d.isLocationNode ?? false, pointingCoordinate:
d.pointingCoordinate ?? null,` to that object literal — every other
node type simply carries `isLocationNode: false` and is otherwise
unaffected.

**4. `systems/OmniInspector.js` — real `locationNode` inspector support**

Added a new "Location (OmniPointing)" section (`_locationHTML`/
`_wireLocation`), rendered only when `data.isLocationNode` is true,
following the exact same section-scaffold pattern (HTML fn + wire fn,
`_sectionHTML`, `_sectionOpen`) every other section in this file
already uses. Per the user's own spec ("at minimum its title/label,
color, and coordinate") — title and color are already fully editable
via the existing, generic Identity → Label and Appearance → color/XYZ
controls (OmniInspector's fields are generic across every node type,
not per-type), so this section doesn't duplicate those controls; it
surfaces them together as one honest, read-only combined readout
specific to a location node (type badge, title, color swatch,
coordinate), with a note pointing back to where each is actually
edited.

**5. `docs/dev/Roles/Developer/KeyN-NodeTypeRegistry.md` — new**

The user's own requested running registry of every real node type,
per direct request ("Add to the 'KeyN' list of nodes — this is also a
way for me to keep track of all node types"). Enumerates every real
entry in `systems/OmniNode.js`'s `GEOMETRY_DEFS`/`GEO_LABELS` plus the
new `isLocationNode` flagged type, each with a one-line description,
and documents the convention that any future new node type gets
appended there too.

**Verification this pass:** `node --check` on every `.js` file in the
repo copy — zero failures.

### V156 — 2026-10-04

**Real bug fixed — per-node Auto-Rotate toggle in the Inspector did
nothing, for any node that wasn't created through `systems/OmniNode.js`
itself.**

Reported bug: `systems/OmniInspector.js`'s Automation section
(`_automationHTML`/`_wireAutomation`) — toggling Auto-Rotate (or an
axis, or dragging a Speed slider) on a selected node visibly flips the
switch but the node never spins.

Traced the full dispatch → listener → per-frame-apply chain in
`systems/OmniNode.js` first (the Inspector's `dispatch()` →
`window:omni:node-rotation-automation-set` → `OmniNode._onRotationAutomationSet`
→ `Object.assign(entry.data, patch)` → `OmniNode.update(delta)`'s
`mesh.rotation.x/y/z += speed * delta` loop) and confirmed every link
in it is internally correct: field names match exactly
(`autoRotation`/`autoRotationAxisX/Y/Z`/`autoRotationSpeedX/Y/Z`), the
Inspector's `data` is the live `entry.data` object by reference (not a
clone), and nothing else in the repo reassigns `mesh.rotation.x/y/z`
(or `.set(...)`/`.copy(...)`) on a per-frame basis that could stomp it
back. So this part, exactly as already suspected before this pass, was
not the bug.

**Actual root cause: a second, completely separate node registry.**
`data/NodeLoader.js` ("⟐mniReality Data Layer") keeps its own
`Map<id, LoaderEntry>` (`this._registry`) for every node hydrated via
`loadFromURL()`/`loadNode()` — and `ui/OmniSystemCreatorPanel.js`'s
"Create System" button (Cross/Ring/Sphere/galaxy formations) creates
every one of its nodes through exactly that path
(`this.nodeLoader.loadNode(data)`, line ~757), never through
`OmniNode`'s own `omni:node-create-request`. A loader-owned node's
mesh is visually identical to an OmniNode-owned one and fires the same
`omni:node-created` event, so `OmniInspector` happily auto-opens and
renders the *exact same* Automation section for it — the Inspector
never checks which registry actually owns the node.

But the only code that ever *acts* on
`omni:node-rotation-automation-set`, and the only code that ever
applies the rotation increment per frame, lives in
`systems/OmniNode.js`, scoped strictly to `this._nodes` (its own Map).
For a loader-owned id, `OmniNode._onRotationAutomationSet` does
`this._nodes.get(id)` → `undefined` → `if (!entry) return` — the patch
is silently dropped, every time — and even if it weren't,
`OmniNode.update()`'s rotation loop only ever iterates `this._nodes`,
so a loader-owned mesh would never be spun regardless. Net result: the
toggle visually flips, nothing is ever persisted, and nothing ever
spins — a total, silent no-op, exactly matching the report.

This exact registry split had already caused one other confirmed bug
before this pass (see `data/NodeLoader.js`'s own `_onSceneClear`
comment: "Clear Scene... previously only reached OmniNode's own node
storage — NodeLoader's separate registry, which is exactly what
OmniSystemCreator's Cross/Ring/Sphere nodes are created through, was
never touched at all"), confirming this is a real, recurring class of
bug in this codebase, not a one-off.

**Fix — `data/NodeLoader.js`:** gave this registry its own, independent
copy of the same mechanism, rather than trying to merge the two
registries (a much bigger change than this bug needs):
- `update(delta)` now also loops `this._registry.values()` and applies
  the identical `lookAtMode` / `autoRotation` /
  `autoRotationAxis{X,Y,Z}` / `autoRotationSpeed{X,Y,Z}` logic
  `OmniNode.update()` already uses, scoped to loader-owned, `'loaded'`
  entries only.
- New `_onRotationAutomationSet` listener (added/removed in
  `_bindEvents()`/`destroy()`) resolves the id against
  `this._registry` instead of `OmniNode`'s Map, merges the patch into
  `entry.data`, and persists it.
- New `_updateStoredNode(id, patch)` — `_writeToStorage()` only ever
  writes a node once, at ingest ("idempotent — skips if id already
  present"), so it couldn't be reused for a later live edit without
  breaking that ingest-time guarantee. `_updateStoredNode` merges a
  patch into the already-stored record in `'omni:loader:nodes'` so a
  loader-owned node's Auto-Rotate setting actually survives a reload.

Not touched, and not the bug: `modules/OrbitModule.js` /
`ui/CameraMovementOptionsPanel.js`'s camera `autoRotate` (OrbitControls)
— confirmed unrelated, separate feature, left exactly as-is.

**Verification this pass:** read the corrected path end-to-end for
both registries (Inspector dispatch → each registry's own listener →
each registry's own per-frame apply loop). `node --check` on every
`.js` file in the repo copy — zero failures.

### V157 — 2026-10-04 — Group step for the Program feature (middle zone toward the full IDE)

**Ask:** add a Group step type to the existing Program feature (the
per-node move/rotate/scale/communicate/notify step sequence) whose
body is itself an ordered sub-sequence of steps, including further
nested Groups, wired into both consumers — `systems/OmniInspector.js`'s
quick "▶ Program" editor and `ui/OmniProgramEditorPanel.js`'s full
editor — with Save/Run continuing to work unchanged. Explicitly scoped
as a deliberate middle step toward the far-future
`Plan_FullOmniSense_IDE_` system described in
`docs/omniproducts/OMNISENSE_ALPHABET_AXIOMS_DESIGN.md` — not that
system; that doc was not touched.

**`systems/OmniProgramCommands.js` (the shared module — most of the
real work lives here, by design, since both panels already share it):**
- New `group` entry in `PROGRAM_COMMANDS` — label "Group", one generic
  field (`label`, default `"Group"`) reusing the existing generic
  field-rendering path rather than special-casing it.
- `defaultStep('group')` now also sets `steps: []` (a group's real
  content, outside the generic field list).
- `stepRowHTML(step, idx, path, depth)` — extended, not replaced. Two
  new optional params: `path` (dotted-index address, e.g. `"0.2.1"`),
  defaulting to `String(idx)` so every pre-existing top-level call
  site (`stepRowHTML(s, i)`) keeps working byte-for-byte unchanged;
  `depth` (nesting level, default `0`), used only to decide whether
  the dropdown still offers "Group" (see depth cap below). All
  `data-idx="${idx}"` attributes on the command `<select>`, the field
  `<input>`s and the delete `<button>` became `data-path="${path}"` —
  a flat numeric index can no longer address a step once nesting
  exists. A Group row additionally renders a collapse/expand toggle
  and a new `groupBodyHTML()` section: the group's own `steps` array,
  rendered by **`stepRowHTML()` calling itself again** on each child
  at `depth + 1` — one real rendering implementation for every row,
  flat or nested, in both panels — plus a scoped "+ Add Step" button
  (`.op-step-add-nested`, `data-group-path`).
- New exported `resolveStepPath(steps, path)` — walks a dotted-index
  path down through nested `step.steps` arrays and returns
  `{ arr, index }`: the real containing array plus the step's index in
  it, so a caller can read/replace/splice it in place without caring
  how deep it is. Both panels' wiring code now goes through this
  instead of a flat `steps[idx]`.
- `runProgram()` — the old inline per-step `forEach` became two new
  internal helpers, `appendStepToTimeline()` (one step) and
  `appendStepsToTimeline()` (a list), so a `group` step can call
  `appendStepsToTimeline()` again on its own `.steps` at `depth + 1`.
  A group's children land on the exact same `gsap.timeline()` as
  everything else — not a nested sub-timeline — so they run in order,
  one after another, inheriting the program's existing timing
  semantics (and the existing Auto-Persist / `repeat: 'infinite'`
  behavior, which operates on the timeline as a whole) with zero new
  special-casing. This also directly answers point 4 of the ask: a
  nested move/rotate/scale step still writes back on Auto-Persist
  exactly like a top-level one, because by the time Auto-Persist's
  `tl.call(...)`/`onRepeat` fires, the group's steps were never a
  separate thing to begin with — they're just more entries already on
  the same timeline.
- **Depth cap — `MAX_GROUP_DEPTH = 5`, a documented call, not a hard
  design requirement.** `stepRowHTML()`'s recursion into a group's
  children and `runProgram()`'s recursion into a group's children both
  recurse once per nesting level with no other bound, so an unbounded
  depth (hand-edited JSON, or a corrupted/cyclic localStorage blob)
  could blow the call stack or build a pathologically large timeline.
  5 levels is far past anything buildable by hand through this UI in
  practice, so the cap is invisible in normal use: `stepRowHTML` simply
  stops offering "Group" in the dropdown once a row is already at
  depth 5, and `runProgram` independently refuses to recurse past
  depth 5 even if a step somehow arrived deeper than that already —
  defense in both the editor and the runner, not just one of them.

**`systems/OmniInspector.js`:**
- Quick Program editor's `_wireProgram()` rewritten to address steps
  by path via `resolveStepPath()` (handles any depth, not just
  top-level) for the command dropdown, field inputs, and delete
  button; added a collapse-toggle listener (`.op-step-collapse`,
  toggles `step.collapsed`) and a nested add-step listener
  (`.op-step-add-nested`, pushes `defaultStep('move')` into the
  addressed group's `.steps`).
- New "+ Add Group" button next to "+ Add Step"
  (`#oi-program-add-group`), pushes `defaultStep('group')`.
- New CSS for `.op-step--group` / `.op-step-collapse` / `.op-group-body`
  / `.op-group-steps` / `.op-step-add-nested`, matching this file's
  existing convention of each consumer keeping its own copy of the
  shared Program visual language.
- **Real pre-existing bug found and fixed in the same pass** (not
  strictly part of the ask, but directly on the implementation path
  for "Save/Run must keep working with nested shape"): `_onProgramSet`
  — the handler for the full Editor Panel's cross-panel Save — replaced
  `#oi-program-steps`' innerHTML with freshly rendered rows but never
  re-attached any listeners to them, for *any* step shape, flat or
  nested; a save from the full editor while the quick editor was open
  would render correct-looking rows that silently did nothing on
  click/input until the whole section was torn down and rebuilt.
  Fixed by exposing `_wireProgram`'s internal `wireStepRows` closure as
  `this._programRewireSteps`, called from `_onProgramSet` right after
  it rewrites the container's innerHTML.

**`ui/OmniProgramEditorPanel.js`:** identical treatment — `_wireBody()`'s
`wireStepRows` now uses `resolveStepPath()` against `this._staged.steps`
for the same four listeners, plus the new collapse and nested-add
listeners; new "+ Add Group" button (`#ope-add-group`); same new CSS
block added to this file's own `STYLES` copy. `_save()`/`init()`
untouched — they already pass `program`/`steps` through opaquely
(`structuredClone`, array length/map checks only), so nested groups
round-trip through the existing `omni:node-program-set` save path and
`localStorage` (`STORE_PREFIX` + nodeId) with no changes needed there;
confirmed by reading `_saveExt()`/`_loadExt()` and every `program.steps`
consumer in `OmniInspector.js` — all of them are shape-agnostic
(`.length`, `.map((s,i) => stepRowHTML(s,i))`), none assume a flat leaf
step.

**Judgment calls made, documented here per the no-mid-task-questions
instruction:**
- Group is a step *type*, selectable from the exact same command
  dropdown as move/rotate/scale/communicate/notify (switching a row's
  dropdown to "Group" converts it in place via `defaultStep('group')`,
  same as switching to any other command) — not a separate button that
  wraps an existing selection, since no existing "wrap selected steps"
  interaction exists to reuse and inventing one would be a bigger,
  un-asked-for UI concept.
- Default group label: `"Group"`, editable via the same generic text
  field mechanism every other command's fields already use.
- Collapse/expand is per-group state stored on the step itself
  (`step.collapsed`), persisted like any other field — so a group's
  expanded/collapsed state survives a save/reload rather than always
  starting expanded.
- Nesting depth cap: 5 levels, defensive only — see
  `MAX_GROUP_DEPTH` above.

**Verification this pass:** manually traced add → nest 2-3 steps
(move + notify) inside a Group → save → run, through both panels'
code paths and the shared `runProgram()`/`stepRowHTML()` recursion, by
reading the full call chain (not run in a browser from this pass).
`node --check` on every `.js` file in the repo copy (172 files) — zero
failures.

### V158 — 2026-10-04 — Δ / ⟐ dimensional axes; OmniHand and Conscious Hand stop moving the camera

**Ask:** the top two hands no longer move the camera. Each owns a pair of
dimensional axes (primary + relative Υ), drawn as grid tunnels strung
with massive container nodes, driven by the pad and mapped keys, with
smooth tweened state that persists. Full design is recorded in
`docs/architecture/HAND_TOGGLE_CONTROL_DESIGN.md` ("Design confirmed
2026-10-04 (dimensional axes)").

**Investigated first (real code, not assumed):**
- `ui/MovementPad.js`: `update()` ran `_applyTranslateMovement` for
  `lh` and `omnihand`, `_applyNavMovement` for `rh` and `conscious`; pads
  are press-and-hold via `_setPressed`, which also dispatches
  `omni:movement`. `main.js` consumes that event to `orbitMod.disable()`
  and re-sync the orbit target, which is pure camera business.
- Top-down orientation: `ui/MiniMap.js` draws world (x, z) at canvas
  (cx + x, cy + z) with north at the top, so 12 o'clock = −Z and 3 o'clock
  = +X (also the three.js default). Used as-is.
- Grid technique: `modules/OmniFloor.js` builds `THREE.LineSegments` with a
  `LineBasicMaterial` (transparent, no fills). Reused for the tunnels.
- Camera: `scene/BaseScene.js` near 0.01, far 100000, `logarithmicDepthBuffer`
  on, no fog. `OrbitModule` target (0, 2, 0), `maxDistance` 80.
  `VoidBoundary` sphere 1000, cube 3000. Drove the size choices below.
- Raycasts: every existing one (`OmniNode`, `OmniPointing`, `OmniGrab`,
  `ToolTipMenu`, `PocketCubes`...) uses an explicit mesh list or
  `intersectPlane`; the only scene traversals (`OmniPocket`,
  `OmniPresenter`) filter on `userData.nodeId`. Nothing scene-wide would hit
  the new meshes; `raycast = () => {}` is set anyway as a guard.
- Settings convention: `ui/MiniMapSettingsPanel.js` (an Admin slot opens a
  small panel via `omni:nav-select`; a live toggle dispatches an event the
  real module listens for). Followed.
- OmniProducts: real list = `ui/Drawer.js` `LEFT_ITEMS`; real tier
  definition = `docs/architecture/NAMING_TIER_SYSTEM_DESIGN.md` (4 tiers).
- Tooltip/HUD: `utils/ToolTipSettings.js` writes `--ttm-bg/--ttm-border/
  --ttm-color` onto `:root`; the readout reuses those variables.

**New `data/OmniDimensionalAxesData.js`** (data-file convention, like
`data/OmniPlayerRealities.js`): symbols, `CLOCK`, and the four datasets
(perspectives, scale degrees, products, tiers). Editable without touching
logic. Header says what is real and what is placeholder.

**New `systems/OmniDimensionalAxes.js`** (module contract). Builds both
tunnels (faint `CylinderGeometry` body + grid lines), massive nodes
(icosahedron for Conscious, octahedron for OmniHand; translucent fill +
edge lines + name sprite), a travelling marker (ring spanning the tunnel +
orb), and a Υ column (grid cylinder, a tick ring and name label per degree
or tier, a travelling octahedron). State per hand is `{p, r}` integer
indices, clamped, tweened with gsap into `anim.{p,r}`, rendered from
`update()`. Active node = nearest node to the animated position, eased
glow. Readout plate at top centre. Public: `step`, `goTo`, `getState`,
`setVisible`, `isVisible`, `reset`. Events: `omni:dimension-state` (phases
`init` / `travel` / `settle`), `omni:dimension-axes-visible`; consumes
`omni:dimension-axes-visible-set`, `omni:dimension-axes-reset`.

**`ui/MovementPad.js` (omnihand / conscious only):**
- `update()` no longer calls the camera paths for those two hands. The
  `_applyTranslateMovement` / `_applyNavMovement` bodies are untouched
  (only their doc comments changed); only `lh` and `rh` call them, so
  LH/RH behavior is unchanged. Verified by reading: the `lh`/`rh`
  `PAD_CONFIGS` entries, `_mapKey` W/A/S/D/R/F/Arrow cases, satellite
  Dash handling and `update()`'s `lh`/`rh` calls are identical.
- `PAD_CONFIGS`: new `dimensional: true`, labels `Δ◂ Δ▸ Υ▲ Υ▼` (Conscious)
  and `⟐◂ ⟐▸ Υ▲ Υ▼` (OmniHand), `modeLabel` `Δ AXIS` / `⟐ AXIS`,
  `centerLabel` `Δ` / `⟐`. Symbols imported from the axes module.
- `_setPressed` routes dimensional hands to `_handleDimensionPress` and
  returns before dispatching `omni:movement`. Judgment call: no
  `omni:movement` for these pads, otherwise every press would disable
  OrbitControls and re-sync its target for a camera that is not moving.
  Press = one step immediately, holding repeats every `HOLD_REPEAT_MS`
  (450 ms, shorter than a tween, so repeats chain smoothly). A silent
  release (pad hidden mid-hold) still clears its timer. Added a window
  `blur` release so a held key cannot keep repeating after focus is lost.
- New `setDimensionalAxes(axes)`; until called the buttons do nothing.
- Show/hide, satellites, release/detach persistence, z-index fix: untouched.

**Real bug found and fixed:** `main.js` toggles the domain grid sphere on
`e.key === '0' | '9'`. Numpad9 also yields `e.key === '9'`, and since V150
Numpad9 was Conscious Hand's down key, so it fired both. Added a
`e.code.startsWith('Numpad')` guard to that handler (one line). This is the
only behavior change in `main.js` beyond wiring. Consequence worth knowing:
Numpad0/Numpad9 no longer toggle the grid sphere.

**Keyboard (judgment call):** OmniHand keeps `/` `*` `-` `+` as up/down/
left/right (the keys that already existed). Conscious Hand keeps Numpad7/9
as up/down; it had no left/right, which it now needs, so Numpad5/6 were
added. Numpad0 was avoided because of the `e.key` bug above.

**`ui/Hand.js`:** `padFunction` strings for both hands rewritten (and the
stale comments above them).

**`ui/OmniKeyboardShortcutsPanel.js`:** the panel had no Numpad entries at
all (so there were none to edit); added four, one per key pair.

**New `ui/DimensionalAxesSettingsPanel.js` + `main.js`:** Admin slot 17
(`DimensionalAxesSettings`), modeled on `MiniMapSettingsPanel`. Holds the
visibility toggle (live via `omni:dimension-axes-visible-set`, kept in sync
by `omni:dimension-axes-visible`) and a Reset button. `main.js` imports,
registers the axes module right after `movementPad`, and calls
`movementPad.setDimensionalAxes(...)`.

**Docs:** HAND_TOGGLE design section + Status rewritten; `docs/README.md`
blurb updated; DeveloperQueue item 46.

**Judgment calls (all of them):**
- *Positions are node indices.* "Position along the axis" = which node, so
  `primaryPosition` and `primaryIndex` carry the same integer. The marker
  itself moves continuously between nodes.
- *Pad step model.* Press steps one node/tier, hold repeats. A continuous
  "hold to slide" model was rejected: state needs discrete, nameable values.
- *Sizes.* Node spacing 160, node radius 64, tunnel radius 44, step 14 for Υ.
  Tunnel radius is just above OmniLandingRoom (~38), so the tunnel encloses
  the landing area; node radius is below half the spacing so neighbours do
  not overlap. Default extent ~784 units (inside the 1000 sphere).
- *Even node counts* (8 and 10) so the origin sits between two nodes rather
  than inside a massive node on both axes at once.
- *Tunnels centred on y = 0*, literal "through the world origin"; half of
  each is under the floor grid.
- *Start position:* first node past the origin on the + side (idx 4 / idx 5),
  Υ at 0, so the marker starts near the camera.
- *Υ direction:* pad Up always moves the marker visibly up. Conscious index 0
  (Human) is the top, so Up goes toward larger scale; OmniHand Tier 1 is the
  bottom, so Up goes to a higher tier.
- *Left/right:* right = toward the `pos` clock hour (2 and 4 o'clock),
  left = toward 8 and 10.
- *60° X, not square.* 2-8 and 10-4 cross at 60°. Used the clock numbers as
  written (the user said perpendicular, but also gave the numbers; the
  numbers are the more specific instruction). Swap `CLOCK` to 1.5/7.5 and
  10.5/4.5 for a square X.
- *OmniProducts list = 10, not all 18 drawer entries:* standalone products
  with a design doc in `docs/omniproducts/`, plus OmniVision (named in the
  tier doc beside OmniVisor). Excluded names are listed in the data file.
- *Tier labels:* the generic 4-tier ladder from the naming doc; per-product
  tiers are not modeled (OmniNavi's own doc says 3).
- *Upsilon (Υ)* for the relative axes, per the instruction; one constant
  (`REL_AXIS_SYMBOL`) to swap.
- *OmniHand stagger:* (1) product nodes between old and new position flash
  in travel order; (2) tier ticks flash outward from the new tier. Conscious
  Hand has none. Implemented as gsap `stagger` on plain `pulse` fields.
- *Visibility off* hides the scene objects and readout but the pad keeps
  stepping and saving; it does not disable the pads.
- *Colors:* violet (Conscious) and orange (OmniHand), chosen to read on the
  white scene background as well as dark themes.
- *Readout:* one two-row plate, top centre, styled with the global tooltip
  CSS variables; hover title shows the placeholder "view" text.
- *Direct method calls* (not an event) from pad to system; events are the
  outbound interface.

**What is real vs placeholder:** real = geometry, navigation, tweening,
state, persistence, events, toggle, pad/keys. Placeholder = Conscious
perspectives and scale degrees, all node contents (the containers are empty
labeled shapes), per-product tiers.

**Verification:** `node --check` on every `.js` file in the repo copy,
zero failures. Beyond syntax, ran the real `OmniDimensionalAxes.js` and
`MovementPad.js` (unmodified except the gsap import path) under jsdom with
real three@0.165 and gsap@3.12.5: pad buttons and all eight mapped keys
step the correct axis/direction; both clamp at the ends; hold repeats and
stops on release; `anim.p` passes through intermediate values and settles
exactly on target; 2 o'clock and 4 o'clock end points land at the expected
world coordinates; camera position and quaternion unchanged after presses
and `update()`; no `omni:movement` from axis pads; recursive raycast
through the root hits nothing; state persisted and restored across a fresh
instance; toggle hides scene + readout, persists, default ON.
**Not verified:** nothing was rendered in a real browser/WebGL, so how the
tunnels, labels and glow actually look (and the readout position on a
phone) has not been seen. Canvas label sprites were stubbed in jsdom.

## Status

Maintained going forward — add an entry here for each delivered
version. Entries should stay short and factual: what changed, and any
real bugs caught and fixed in the same pass, since those are exactly
the kind of thing worth being able to trace back to later.


## V180 — docs only: user guide (2026-10-09)

- New `docs/user-guide/` (README + pages 00-11): getting started, hands, nodes and Inspector, firing, tunnels, Chronos, ribbon/OmniNotify/dock, OmniStore/OmniValue, settings/admin, keyboard and touch cheatsheet, troubleshooting.
- Written from the code, not older docs; 12 doc/code mismatches recorded in the guide index.
- `docs/README.md` links the guide. Build-order files moved to `docs/dev/Roles/Developer/` (`buildOrder_OmniStore_V01.md`, `buildOrder_DeeperSettings_V01.md`); old `BuildOrder.md` removed and links fixed.
- No .js changed.

Verified: diff against V179 shows only docs/ changes; node --check on every .js; cited labels grepped in code. Not verified: any real device.

## V159 — Dimensional axes: 5x size, half-size labels, start at 11/2, white tunnels (2026-10-05)

User feedback on V158 ("way too small, 5x; labels 1/2 the size; both start from 11 and 2 respectively; both tunnels white").

`systems/OmniDimensionalAxes.js`
- New `GEO_SCALE = 5` applied to NODE_SPACING, NODE_RADIUS, TUNNEL_RADIUS, TUNNEL_END_PAD, GRID_RING_STEP, REL_STEP, REL_COLUMN_RADIUS, REL_COLUMN_PAD, and the marker/orb/halo/tick tube sizes and label offsets.
- Labels are NOT scaled: `LABEL_WIDTH_NODE = 56/2`, `LABEL_WIDTH_LEVEL = 30/2` (half of V158's absolute sizes), so after the 5x they read much smaller relative to the geometry, as asked.
- Tunnels are one-sided: they start at the world origin and run toward the hand's hour. `_axisPoint` is now `NODE_RADIUS + p * NODE_SPACING` (first node's near surface touches the origin); the tunnel cylinder is translated to span 0..len; grid lines/rings start at 0. Default state is the first node (`p: 0`).
- `TUNNEL_COLOR = 0xffffff` for the tunnel body and grid; nodes, markers, ticks keep the hand colour.
- `STORE_KEY` -> `omni:dimension-axes-v2` so V158's saved mid-tunnel positions are not reused.

`data/OmniDimensionalAxesData.js`: `CLOCK` is now `{conscious:{pos:2}, omnihand:{pos:11}}` (90 degrees apart, matching the hands' corners; V158's 60-degree crossing is gone).

Judgment calls: (1) "11 and 2 respectively" read as OmniHand=11, Conscious=2 (each keeps its earlier side and matches its screen corner); swap in `CLOCK` if reversed. (2) "start from" read as one-sided from the origin. (3) Far nodes now sit up to ~8000 units out, beyond VoidBoundary's 1000/3000 shells (wireframes, no occlusion) and inside camera.far 100000 with a logarithmic depth buffer. (4) Scene background is white, so white tunnels rely on the wallpaper backdrop.

Comments in `ui/MovementPad.js` and the design doc updated to match. No logic changes to the pad.


## V160 — OmniAxinator component, pad-driven tunnels, restyle, top-hand pad sync (2026-10-05)

User feedback on V159 (sizes are good; tunnels grey; nodes black/white-silver; labels too small; tunnels should appear with the pads; add an OmniAxinator component with X/Y/Z/diagonal tunnels, node menu and a settings panel; top-hand pad buttons not working).

New `systems/OmniAxinator.js` (reusable, tunnel-building code moved out of OmniDimensionalAxes): registry of tunnel defs (`{id, group, title, symbol, color, direction, twoSided, nodes, levels?, rootIndex, rootText, padHand, ...}`), lazy build on first show, V159 geometry constants unchanged (GEO_SCALE 5, spacing 800, node radius 320, tunnel radius 220). Visibility rule `shown = manual OR (followPads AND padOpen[padHand])`, persisted under `omni:axinator-v1` (versioned). Show/hide animates the tunnel itself (grow along its direction + opacity, staggered node pop; reverse faster; tweens killed and end state forced so rapid toggles are safe). Stepping (`step/goTo/getState`, travel/settle `omni:dimension-state`, OmniHand stagger) is ported unchanged. Picking: invisible pick sphere per node (the only raycastable objects; all visible meshes stay inert), pointermove (50ms throttle) hover tooltip + click node menu (title line above Root tooltip line, TakeMeThere, Root), closes on Escape/outside click, ignores drags. TakeMeThere uses the OmniPointing event bracket (`omni:orbit-disable` / `omni:orbit-target-set` / `omni:orbit-enable`) and stands 1.6 x node radius away; because OrbitControls.maxDistance is 80 it also dispatches `omni:orbit-max-distance-set` (new listener in main.js).
Restyle: `TUNNEL_COLOR = 0x9a9a9a` (one constant), body/grid opacity 0.10/0.62; node shells silver (fill 0xbfbfbf, edges 0xc8c8c8) plus a dark 0x111111 second outline; hand colour only on marker, relative column, ticks, label borders and the root crown ring. Labels: bold white text on a near-opaque dark plate with a thick coloured border plus thin white outer line; world size recomputed each frame from camera distance (8% of viewport width for node labels, 5.5% for Υ labels, clamped 8..900), `depthTest:false`.

`systems/OmniDimensionalAxes.js` is now the thin adapter: builds one main OmniAxinator (7 tunnels), keeps `step/goTo/getState/setVisible/isVisible/reset`, events, `omni:dimension-axes-v2` persistence, readout HUD (now shown only while a hand tunnel is visible) and adds `getAxinator()`. The old master visibility flag now means "tunnels follow the pads".

`data/OmniAxinatorData.js` (new): default tunnel defs, root texts (Conscious and OmniHand, verbatim), group list, TODO placeholder nodes for X/Y/Z (5 nodes) and the 2<->8 / 11<->5 diagonals (3 nodes). `ui/OmniAxinatorPanel.js` (new, Admin slot 18 `⟐OmniAxinator`, minimize id `axinatorpanel`): master toggle, grouped checkboxes with swatch/symbol/title and a "pad" badge, Show all / Hide all, note. `ui/DimensionalAxesSettingsPanel.js`: label and note updated; fixed it reading the stale key `omni:dimension-axes` (system stores `-v2`).

Top-hand pad bug: see "Pad bug" in docs/architecture/HAND_TOGGLE_CONTROL_DESIGN.md (V160). Headless jsdom run of the real `ui/Hand.js` + `ui/MovementPad.js` could NOT reproduce a dead ⚇ in the click/state logic (opacity/pointer-events/flags all change for omnihand and conscious, buttons step the axes). Real defect found by reading the CSS: `.omni-hand` z-index 40 was below the MiniMap (42, 154px box at top:60/right:16, pointer-events:auto) which overlaps ConsciousHand's ⚇ cell when the minimap is shown, and below pad satellites (42). Hand z-index raised to 43. Also made the state single-sourced: `ui/MovementPad.js` setVisible now dispatches `omni:pad-state {hand, visible}`; `ui/Hand.js` follows it (and the axinator uses it), so Hand._padActive cannot drift from the real pad.

`main.js`: imports/adds OmniAxinatorPanel, Admin slot 18, `omni:orbit-max-distance-set` listener.

Verified headlessly (node 22 + jsdom 30 + three 0.165 + gsap 3.12, canvas 2D stubbed): 7 tunnels register, nothing built until shown, pad-toggle / pads-global / pad-state rule, follow-pads and manual pin combinations, rapid toggling end states, show/hide end states, node positions (V159 spacing, two-sided centring), only pick spheres raycast, hover/menu/Escape/drag-ignore, TakeMeThere end distance and events, label apparent width 0.080, stepping/persistence/reset, standalone second axinator, panel rows/groups/toggles. **Not verified:** nothing has been rendered in a real browser/WebGL, so how the grey tunnel, silver nodes, 8% labels, grow animation and the 7-tunnel frame cost actually look and feel has not been seen; the real cause of the user's dead top-hand ⚇ is not confirmed (the MiniMap overlap only explains it when the minimap is shown).


### V161 — 2026-10-05
Vertical (Υ) axis contexts spread further apart: `REL_STEP` in
`systems/OmniAxinator.js` 14·GEO_SCALE (70) → 32·GEO_SCALE (160). The
column height, tick positions, label positions and marker travel all derive
from `REL_STEP`, so nothing else changed. Column radius, node sizes and
tunnel sizes untouched. Not seen rendered.

### V162 — 2026-10-05
OmniAxinator TakeMeThere fix. `travelToNode` in `systems/OmniAxinator.js`
used to park the camera 512 units outside the node on the origin side; for
the first nodes that lands ~190 units from the origin looking at a grey
wireframe (reported as "takes me to a random location near 0,0,0"). Headless
run with the real OrbitControls confirmed the travel itself reached its old
destination, so the defect was the destination. Now it flies INTO the node:
ends 40 units before the node centre (+6 up) looking along the tunnel, orbit
pivot 4 units ahead. For steppable hand tunnels it also calls `goTo` so the
marker/readout/pad match. No longer raises OrbitControls.maxDistance (the
`omni:orbit-max-distance-set` listener in main.js stays, unused). Not seen
rendered.

### V163 — 2026-10-05
New OmniProduct **⟐OmniHands**: one settings panel for the four hands, reached from a new ⟐mniMenu sub-menu (`ui/Drawer.js` LEFT_ITEMS, right after ⟐OmniNavi): ⟐LogicalHand (`lh`, bottom-left), ⟐CreativeHand (`rh`, bottom-right), ⟐ConsciousHand (`conscious`, top-right), ⟐OmniHand (`omnihand`, top-left). Ids and storage keys are unchanged; the product names are display only.

New files: `ui/OmniHandsPanel.js` (draggable panel, WindowManager id `omnihands`, 4-button hand switcher, per-hand view, minimize/restore), `utils/OmniHandsSettings.js` (store `omni:hands-settings-v1`, `_v`, per-hand `{...DEFAULTS, ...saved}` merge + clamping, event `omni:hands-settings-changed {hand,key,value}`), `docs/omniproducts/OMNIHANDS_DESIGN.md`.

Wired settings (defaults equal the V162 constants exactly):
- ConsciousHand / OmniHand: `travelDuration` (was `TRAVEL_DURATION` 0.55), `relDuration` (`REL_DURATION` 0.45) and OmniHand `stagger` are read at use time in `systems/OmniAxinator.js` (`_travelDur/_relDur/_staggerOn`, hand tunnels only); `holdRepeatMs` (`HOLD_REPEAT_MS` 450) is read per press in `ui/MovementPad.js`; `clockHour` (`CLOCK` 2 / 11) is read at tunnel registration and applied live by the new `OmniAxinator.setTunnelDirection(id, direction)` (disposes and rebuilds the tunnel in place, keeps its shown state). The tunnel pin, "tunnels follow the pads" (labelled shared) and Reset marker reuse the existing events; `omni:dimension-axes-reset` now takes an optional `{hand}` (`OmniDimensionalAxes.reset(hand?)`).
- LogicalHand / CreativeHand: px/py/pz + dash multiplier, and altitude-up/-down + vertical/horizontal orbit speed, edit the SAME `omni:admin:settings` store as ⟐CameraMovementOptions (same read-merge-write, same `omni:admin-settings-saved` event, so MovementPad updates live and both panels agree).
- All four: "Show pad on start" (`padOnStart`, applied in `main.js` via `omni:pad-toggle` after the axes exist), pad docked/detached readout and Re-dock (`MovementPad` now emits `omni:pad-detach-state {hand,detached}` and listens for `omni:pad-redock {hand}`), Reset hand settings.
- `ui/Hand.js`: added a `productName` per hand, used only in the hand's aria-label and badge tooltip. HAND_CONFIGS `name`/`role` strings unchanged.

Not built (stated in each hand view): ⦿ Orbiter (DeveloperQueue item 38), radial tool lists, key rebinding, data lists.

Verified headlessly (node + jsdom + three + gsap, canvas stubbed): drawer renders ⟐OmniHands with its 4 children after ⟐OmniNavi; each child click dispatches the right `omni:nav-select` and opens the panel on the right hand; switcher; WindowManager registration, minimize event, restore; tween durations (0.55 default, custom values used, x2 multi-step cap kept, per-hand independence), stagger on/off, hold-repeat interval (450 default = 2 steps in 560 ms, 120 ms = 5), tunnel pin/unpin/follow, live clock re-aim (rebuilt, still shown, old group removed) and load-time clock; MovementPad reads dash/px/orbit changes live; admin store keys preserved; reset (lh restores 1/1/1 + dash 3, global-speed flag untouched); persistence round trip, corrupt/out-of-range storage sanitised; detach/re-dock readout. **Not verified:** nothing was seen in a real browser (panel layout/theming, drawer sub-menu look, the rebuilt tunnel's appearance, padOnStart at real boot, `main.js` ordering run end-to-end).

### V164 — 2026-10-05
Three requests: OmniDraw option list as a grid, a new **BehaviorNode** OmniDraw mode with animated NodeBehaviors, and more opaque hand tunnels. Not seen rendered.

**OmniDraw grid.** The OmniDraw option list is the mode picker (`ui/OmniDrawModePicker.js`, a one-row flex strip of 7 buttons). It is now a responsive CSS grid (`.odmp-grid`, `repeat(auto-fill, minmax(118px,1fr))`, 92px under 520px wide, scrolls inside the card, max 82vh) of glyph + short-label tiles with the old sub-text as the tooltip. Every old mode keeps its `data-mode`, class `.odmp-btn`, order and dispatched event; the last chosen tile shows `.is-active` / `aria-pressed`. New 8th tile **BehaviorNode** -> `omni:nav-select { item: '⟐OmniDrawBehavior' }`. (No groups existed, so no group headers.)

**BehaviorNode.** New `data/NodeBehaviorPackage.json` (Copilot's package verbatim + Leader and Follower marked `source:"user"`; `behavior_count` is 34, not 32 — the pasted list already held 32 behaviours although its header said 30). New `ui/OmniDrawBehavior.js` (`⟐OmniDraw(BehaviorNode)` panel: grid grouped by the 5 classes with full-width headers, tooltip = summary, "≈" on Tier B, generated parameter form, targets by dropdown or "Pick in scene" via `omni:node-selected`, **Create NodeBehavior** -> `omni:node-create-request` with `isBehaviorNode` + `behavior`), `ui/OmniNodeBehaviorForm.js` (shared generated form, also used by the Inspector). Inspector (`systems/OmniInspector.js`) has a new **Behavior** section for any node: type, enabled, params, targets, Remove. Registered in `main.js` after OmniNode.

**Engine.** New `systems/OmniNodeBehavior.js` (own system; `BEHAVIOR_TABLE` row = defaults + schema + update). Tier A really moves/turns/scales nodes: Orbit Drift Anchor Align Traverse Oscillate Attract Repel Follow Follower Leader Mirror Bind Delay Pulse Sync Schedule Cascade Coalesce Diffuse Compete Cooperate Adapt Emerge. Tier B (Transform Amplify Dampen Filter Encode Decode Store Release Gate Mediate) is a **bead metaphor** along tethers — no signal layer exists, nothing is computed, and the UI/docs say so. Safety: 64 running / 256 beads / 12 000 line segments, paused on hidden tab, grabbed/hidden/`userData.behaviorLocked` nodes never moved, first-claim-wins per node per frame, a throwing behaviour is stopped. Master toggle `omni:node-behavior-master-set`, per node `omni:node-behavior-set`.

**Both registries.** The engine reads neither registry; it follows `omni:node-created/-restored/-deleted/-nodes-updated` plus a scene scan, and persists through the existing `omni:node-rotation-automation-set` (OmniNode `_save`, NodeLoader `_updateStoredNode`). Supporting edits: `systems/OmniNode.js` — `omni:node-create-request` carries `isBehaviorNode`/`behavior`, `_duplicateNode` deep-copies `behavior`, `_save` writes `mesh.userData.restPosition` (the engine's rest pose) instead of the animated position so reload resumes cleanly; `data/NodeLoader.js` — also answers `omni:nodes-request` (it hydrates restored nodes before later systems exist; found by test: a loader node's saved behavior was not resumed on reload until this).

**Hand tunnels.** `opacityScale: 1.3` on the `conscious` and `omnihand` defs (`data/OmniAxinatorData.js`), applied through `tunnelBodyOpacity/GridOpacity(def)` in `systems/OmniAxinator.js` (clamped to 1): body 0.10 -> 0.13, grid 0.62 -> 0.806. X/Y/Z, clock diagonals, nodes, markers, labels untouched. **Interpretation:** "lower the transparency by 30%" read literally = 30% LESS transparent. If more see-through was meant, set both `opacityScale` to 0.7.

Docs: `docs/omniproducts/OMNI_NODE_BEHAVIOR_DESIGN.md`, `docs/README.md` entry.

Verified headlessly (node + jsdom + three + gsap, canvas stubbed; harness in the session scratchpad, not shipped): picker grid keeps all 7 old modes/events + new tile; panel renders 5 class headers, 34 tiles, Leader/Follower under Relational; create flow makes an OmniNode node with the config, it orbits at the set radius, saved position is the rest position, reload resumes (engine created before or after OmniNode); Inspector section edits/enables/removes and persists; NodeLoader node with `data.behavior` runs, edits persist in the loader store and resume on reload; every one of the 34 behaviours runs 600 frames without exception/NaN and on removal restores transforms and leaves no rest records, beads, emissive tint or scene group; numbers: Orbit radius error 1e-15, Attract 8 -> 0.79, Repel 1 -> 15.0 (bound 15, speed <= 5), Follow settles 2.500, Oscillate bounded by amplitude, Anchor 7.00,1.00,0.00, Align 1.29 rad -> 4e-8, Delay error 2e-8 s-shifted, Sync order 0.66 -> 0.985, Coalesce spread 4.2 -> 0, Cooperate scales equal, Adapt mean error 0.24 vs 0.78 fixed, Pulse 6/10 s, Cascade order h,a,b,c, Mediate ~1/s, Gate/Filter/Store/Release behave as described; 64 cap holds, 6 refused, freed slot starts a waiter; tunnel body/grid 0.13/0.806 on the two hand tunnels and 0.10/0.62 on the other five.

Not verified: anything visual (ring/bead/line look on white vs black, outline legibility, marker size), real WebGL rendering, GSAP entry timing vs the 1 s warm-up, real mouse "Pick in scene", OmniGrab interplay, phone layout of the new grids, performance with many behaviours.

### V165 — 2026-10-05
The satellite buttons on each movable pad's rim go from three (Release / Dash / inert "undefined") to **four, on all four hands**: 1 `release` (unchanged), 2 `speed`, 3 `activate`, 4 `settings`. Nothing was seen in a real browser.

**Geometry** (`ui/MovementPad.js` `_SAT_ROLES`, `_SAT_ANGLES`, `_buildSatGeom`). Same rim radius R = padHalf + 4 + satHalf and same button size (40 px desktop / 34 px mobile). Angles, clockwise from 12 o'clock: LH 90/120/150/180, RH 270/240/210/180, OmniHand 90/60/30/0, Conscious 270/300/330/0 (release/speed/activate/settings). A 30 deg step puts neighbours 69 px (desktop) / 57 px (mobile) apart. 180/0 is the slot V150 already used, so no button reaches further past an edge than before. `SAT_LAYOUT` is exported so the geometry can be asserted. The "undefined" CSS class, its `0.30` opacity branch and the Dash role are gone. Satellites and the new ammo chip are part of `_groupEls()`, so they animate in/out with the pad and move with a released pad.

**Button 2 - Speed (replaces Dash).** `toggleDash`, `_dashActive`, `_dashMultiplier`, `_readDashMultiplierFromStorage` and the `dashMultiplier` read in the admin handler are removed. The button toggles `ui/HandSpeedPanel.js`: a popover (not a WindowManager window) with title `⟐<Hand> Speed`, a range slider 1.0-10.0 step 0.1 (every `input` event is applied, no debounce), a `×3.4` readout, preset chips 1/2/3/5/10, Reset to x1, header drag, close x, Escape, viewport clamping, z-index 62. Value stored per hand as `speed` in `utils/OmniHandsSettings.js` (`omni:hands-settings-v1`; fields are merged over DEFAULTS on load, so no `_v` bump), announced with the existing `omni:hands-settings-changed {hand,key:'speed',value}`. The button shows `×N`, and is `is-active` / `aria-pressed` while speed > 1. The ⟐OmniHands panel has the same slider on every hand view, bound to the same store value; its Dash row is removed (the legacy field in ⟐CameraMovementOptions is relabelled "legacy, not applied").
- Smoothing: `utils/OmniHandSpeed.js` keeps an EASED value per hand, `eff += (target - eff) * (1 - exp(-dt / 0.15))` (first-order, frame-rate independent, no overshoot, snaps within 0.002). `MovementPad.update()` calls `stepSpeeds(delta)` every frame. Systems read `getEffectiveSpeed(hand)`, never the raw slider.
- LogicalHand: `_applyTranslateMovement` speed = `MOVE_SPEED * adminMultiplier * effSpeed('lh') * delta`. CreativeHand: `_applyNavMovement` altitude (R/F) and orbit/yaw both get `* effSpeed('rh')`. OmniKeys center-pad pitch/yaw steps (`_rotateAroundPivot`) are NOT scaled (they were not in the request).
- ConsciousHand / OmniHand: `OmniAxinator._travelDur/_relDur` = stored duration / `effSpeed(def.padHand)` (non-hand tunnels: /1). Hold-to-repeat is now a chained `setTimeout` (so each repeat re-reads the eased speed) with interval `max(60 ms, holdRepeatMs / effSpeed)`.
- **Composition order (document of record):** LH translate = 20 u/s x [Global-speed override if on, else avg(px,py,pz)] x hand speed (eased). RH altitude/orbit = 20 u/s resp. 0.8 rad/s x [Global override if on, else that direction's step] x hand speed (eased). Axes: stored duration (or hold-repeat) / hand speed. Speed is a single factor applied once; the Global override replaces only the admin step factor, exactly as before, and speed multiplies on top. At 1x every formula reduces to the V164 value.
- **Dash migration decision:** the stored `omni:admin:settings.dashMultiplier` is NOT carried into speed. Dash was an off-by-default toggle whose stored value meant "how fast when I dash"; seeding the baseline from it would make LH permanently fast for anyone who ever tuned it. Speed starts at 1x for everyone. The legacy value stays in storage untouched.

**Button 3 - Activation.** The pad dispatches `omni:hand-activate {hand}` for all four hands.
- ConsciousHand / OmniHand (`◎`): `OmniAxinator` listens and calls the new `activateTunnel(id)`. **Final precedence (highest first): OFF override > pin (`manual`) > pad-follow.** `shown = !off && (manual || (followPads && padOpen))`. Pressing while visible sets `off` (and clears the pin); pressing while hidden clears `off` and sets the pin (explicit ON); both use the existing animated grow/hide. `off` is session-only and lapses when that hand's pad is next opened or closed (announced), when Activation is pressed again, or when the tunnel is pinned from a panel checkbox. If Activation is never pressed nothing changed: the pad still shows/hides the tunnel by itself. `omni:axinator-tunnel-visible` now carries `off`; the OmniAxinator panel checkbox and the OmniHands "Pin" checkbox are driven by the same events and stay in sync; the OmniHands readout says "(hidden by Activation ...)". Button is lit (`aria-pressed`) while the tunnel is visible.
- LogicalHand / CreativeHand (`✦`): node BEHAVIOURS are the AMMO. New `systems/OmniHandAmmo.js` (wired in `main.js` right after `OmniNodeBehavior`; reads current behaviours from the engine instance, writes through the engine's own `omni:node-behavior-set` event). Each hand has a magazine (`magazine`), a current `ammo`, `maxActive` (default 8), `anchorMode`, `anchorCount` in the hands store. Fire: target = selected node (`omni:node-selected`), else the node nearest the screen-centre ray (within 25 deg), else feedback `no-target` (red pulse + tooltip, nothing changes). OmniTargeting / OmniAimReticle expose no aim query (the reticle only decorates the selection), so "node under the reticle" is the selection. The behaviour is attached with `source: 'hand:lh' | 'hand:rh'` (`normalizeBehavior` now passes an optional `source` through; user-authored behaviours have none). Same ammo at the same target while it is the hand's own = un-fire. A node holds one behaviour, so a target with a user-authored behaviour is never overwritten (`blocked` pulse); another hand's / another ammo's hand-fired behaviour is replaced. Past `maxActive` that hand's oldest is released. Hand-sourced behaviours found after a reload (`omni:nodes-updated` / selection) are adopted so Release all and the cap see them. Two-node behaviours (needs `target`/`targets`) are attached TO the target and paired with the nearest other node (1 for `target`, `anchorCount`=3 for `targets`; `anchorMode` 'none' = no pair). The engine resolves partners by node id only, so the camera/player cannot be a pair. Tracer: one short-lived `THREE.Line` from the hand's screen corner to the target, class colour, tweened and disposed (max 8). Ammo chip beside the button (64x16, directly below it) shows the current ammo; click = next, Shift+click = previous, and `[` / `]` cycle the last-touched lower hand (both keys were free: grep showed only a display-name table in OmniKeys). Events: `omni:hand-ammo-cycle`, `omni:hand-ammo-release-all {hand}`, `omni:hand-ammo-state`, `omni:hand-ammo-feedback`.
- **Default magazines (a PROPOSAL, not a decided taxonomy; fully editable per hand in ⟐OmniHands):** LogicalHand = Mechanic minus {Drift, Oscillate} + Relational minus {Mirror} + all 10 Transformational = 20 behaviours (default ammo Orbit). CreativeHand = Temporal + Emergent + {Drift, Oscillate, Mirror} = 14 (default ammo Pulse). Disjoint and together all 34. The OmniHands LH/RH view has the class-grouped checkbox grid (Load all / Clear / Reset to default), the current-ammo list, max fired, pair mode/count and a Release all button with the live held count.

**Button 4 - HandSettings (`⚙`).** Dispatches `omni:nav-select` with `⟐LogicalHand` / `⟐CreativeHand` / `⟐ConsciousHand` / `⟐OmniHand` (checked against `NAV_TO_HAND` in `ui/OmniHandsPanel.js`). `OmniHandsPanel` now announces `omni:hands-panel-state {open, hand}` on open/close/minimize/tab change and closes on `omni:hands-panel-close`; pressing ⚙ while the panel is open on that hand closes it, on another hand switches it. The button is lit while its hand's view is open.

Other: `ui/Hand.js` and `ui/MovementPad.js` header comments updated (no Hand.js tooltip mentioned Dash/reserved). No Input Monitor reference to the satellites existed.

Verified headlessly (node + jsdom + three + gsap, canvas stubbed; harness in the session scratchpad, not shipped; 175 assertions): 4 satellites on all four pads with ids/aria/tooltips; pairwise centre distance >= 56.6 px (40/34 px buttons) and everything inside the viewport at 1280x720, 1024x600, 390x844, 360x640 for all four corners, chip clear of satellites, every button exactly R from its pad centre; in/out animation and group move on detach; speed panel (clamp 1-10, per-input events, presets, reset, Escape, close, toggle, viewport clamp and header drag clamp, flips beside right-hand buttons, closes with its pad); smoothing (monotonic, 63 % at 0.15 s, no overshoot); LH translate 20 u/s at 1x and exactly 4x at 4x; admin step 2 x speed 4 = 8x; Global override 3 x speed 4 = 12x; RH altitude and orbit scale; tween duration / speed for both axis hands; hold-repeat 450/5 = 90 ms, clamp to 60 ms, 1x unchanged; persistence/reload; V164-shaped store loads with speed 1x; legacy dash not applied; tunnel Activation (ON pin, OFF override, clear on pad open/close, pad-follow default, checkbox and panel sync); ammo fire/un-fire/replace/blocked/no-target/centre-ray/max/release-all/adoption/take-over, chip + `[` `]` cycling, magazine edit persistence; ⚙ nav-select per hand, panel open on the right hand, toggle, lit state. The V163 `hands_test.mjs` still passes with its dash assertions removed. The V160 `axinator_test` TakeMeThere failures are identical in V164 (pre-existing).

Not verified: anything visual (button glyph rendering of » ◎ ✦ ⚙, chip/popover look, tracer look, the "×N" sub-label fit in a 34 px button), real touch/drag of the popover, real WebGL, real selection flow through ToolTipMenu/OmniPointing, performance with 8 hand-fired behaviours, real rendering of pad geometry against the dock/hand cells (only coordinates were checked).

### V166 — 2026-10-06
Speed 10x -> 25x; four full-length hand tunnels meeting at 0,0,0 (new LogicalHand and CreativeHand tunnels, explicit origin root nodes); hand tunnels made see-through (this resolves the V164 ambiguity the other way); Υ levels 8 / 10 at double spacing; and the movement-pad Speed button fixed after a real-Chromium hit test found why it was dead. Checked headlessly (node + jsdom) AND in real Chromium (Playwright, software WebGL, flat white / black backgrounds, no photo wallpaper, no real GPU, no touch).

**1. Speed 25x.** `MAX_SPEED` (`utils/OmniHandSpeed.js`) and `LIMITS.speed.max` (`utils/OmniHandsSettings.js`) are 25; slider max / "×25" label / presets `[1, 2, 5, 10, 25]` in `ui/HandSpeedPanel.js` and the OmniHands slider follow the same constants. A stored value above 10 loads as is (17 -> 17), above 25 clamps. `OmniAxinator._travelDur/_relDur` floor at `MIN_STEP_S = 0.04` (0.55 / 25 = 0.022 and 0.45 / 25 = 0.018 would be instant); hold-repeat floor stays 60 ms (450 / 25 = 18 -> 60).

**2. Transparency (resolves V164).** V164 applied `opacityScale 1.3` (more opaque) to the two hand tunnels; the clarified request is the opposite. Now `HAND_TUNNEL_OPACITY_SCALE = 0.7` (`data/OmniAxinatorData.js`) on all four hand tunnels: body 0.10 -> 0.070, grid 0.62 -> 0.434. `HAND_NODE_OPACITY_SCALE = 0.7 x 0.9 = 0.63` (new `def.nodeOpacityScale`): shell fill 0.08 -> 0.0504, silver edge 0.65 -> 0.4095, dark outline 0.50 -> 0.315, and the root crown ring 0.9 -> 0.567. The glow / pulse / hover additions (+0.14 / +0.35 / +0.4) are NOT scaled, so the active node still reads (0.19 fill / 0.76 edge). X / Y / Z are untouched (0.10 / 0.62 / node 0.08 0.65 0.5, asserted). `def.contrastLines`: a second `LineSegments`, 0x111111, 35 % of the coloured grid opacity (0.152), `renderOrder -1`, of only the LIGHT grid segments (Rec.709 luma >= 0.6): all 4104 segments of the white OmniHand tunnel, 488 of 1416 on CreativeHand (the green ones); none on the violet / green / xyz tunnels.

**3. Colours and two new tunnels.** `def.tunnelColor` / `def.tunnelColors` (array -> per-vertex colours). ConsciousHand violet 0x8a5cff (its tunnel was grey with a violet marker before; the brief said "keeps its colour"), OmniHand white 0xffffff + contrastLines (marker / orb / label border stay orange 0xff8a1f), LogicalHand `lh` green 0x2ecc71, CreativeHand `rh`: grid cycles R 0xff3b3b, G 0x35e07a, B 0x3f7bff (longitudes by index, rings along the length), neutral 0xe8e8e8 body, gradient swatch (`def.swatch`) in the axinator panel, gradient label border (white accent colour). Directions (my decision, you gave none): LogicalHand 7↔1, CreativeHand 4↔10 via `CLOCK.lh/rh`; nodes are on the 7 / 4 o'clock side. View only (not steppable): no marker, no Υ column; `omni:hand-activate` is now answered only by steppable tunnels (the ✦ button of lh / rh fires ammo and must not toggle a tunnel). Nodes (placeholders, TODO): root `⟐LogicalHand` + Mechanic / Relational / Transformational; root `⟐CreativeHand` + Temporal / Emergent / Expressive ("Expressive" is not one of the five behaviour classes in `OmniNodeBehavior.js`). Visibility: same rule (explicit OFF > pin > pad-follow, animated grow); `padHand` lh / rh. Removed the `d2_8` / `d11_5` tunnels and the "Clock diagonals" group; a saved pin for them is ignored and dropped at the next save. Panels: the Hand tunnels group lists four tunnels (rows now in registry order), the OmniHands lh / rh views got a "Tunnel (view only)" group with pin + status, Reset hand unpins all four.

**4. Full length, two-sided, meeting at the origin.** `def.twoSided + def.originRoot`: cylinder + grid -len..+len (len = farthest node + 320 + 120; OmniHand 8440, Conscious 6840, lh / rh 2840), DoubleSide, no raycast. `OmniAxinator._sOf` returns `p x NODE_SPACING` for these (X / Y / Z unchanged). Node 0 is an explicit ROOT at 0,0,0 named `⟐ConsciousHand` / `⟐OmniHand` / `⟐LogicalHand` / `⟐CreativeHand` (`rootIndex 0`, crown ring + "⟐ ROOT" label; `nodeText()` avoids the doubled ⟐ with OmniHand's prefix), followed by the existing products / perspectives with their old ids. Concentric root shells, radii 320 Conscious / 280 OmniHand / 240 lh / 200 rh (`ORIGIN_ROOT_RADII`, all < 800 - 320); one shared small white core + dark ring at the origin (`_ensureOriginCore`, fades with the most-grown tunnel); root labels stack upward by rank among the shown origin tunnels, one label height each (`_rootRank`, base = largest root radius + 50). Picking: each node's pick sphere uses its own radius; from outside only the largest root is hit. Marker default is p = 0 = the origin; `_detail` / `omni:dimension-state` counts are now 11 x 8 (OmniHand) and 9 x 10 (Conscious); readout shows `1/11` and `1/9`. TakeMeThere: ordinary nodes arrive 40 units before the centre (as V162); an origin root arrives 160 units back along the tunnel (inside the 200 shell, off the shared centre), looking outward. Saved axis state: store key `omni:dimension-axes-v3`; a v2 record is migrated once (`migrateV2`, p + 1, r unchanged, flag kept), the v2 key is left untouched; `DimensionalAxesSettingsPanel` reads v3 then v2.
- Proved headlessly: node 0 centre == (0,0,0) for all four; node i on the axis at exactly i x 800 (offset off-axis < 1e-6); symmetric extents; 11↔5 and 2↔8 axes solve to t = s = 0 in the XZ plane, perpendicular, line distance 0; root radii distinct; pairwise over every node pair of different hand tunnels (roots excluded): no centre inside another shell, minimum centre distance 800.0, no shell overlap (the node rays are 330 / 60 / 120 / 210 degrees).

**5. Υ nodes 8 / 10, double spread.** `OMNIHAND_TIERS` exactly 8 (the 4 real tiers + `Tier 5`..`Tier 8` placeholders), `CONSCIOUS_SCALE_DEGREES` exactly 10 (5 real + `Scale 6`..`Scale 10`), `OMNIHAND_MAX_TIERS` / `CONSCIOUS_MAX_SCALES` (sliced in the data) and `def.maxLevels` (sliced again in `_register`, so stepping, goTo, UI and readout cannot exceed them). `REL_STEP` 160 -> 320 (now exported), `REL_COLUMN_PAD` 40 -> 80, column radius unchanged; the two columns share the origin so Conscious gets `relRadiusScale 1.25` and its level labels go to the left (`relLabelSide -1`). Asserted: tick gaps 320, columns centred on the marker, steps clamp at r = 7 / 9.

**6. The Speed button (found, not guessed).** Real Chromium, all four pads open, `elementsFromPoint` at every satellite centre, 6 viewports. Causes found: (a) CLOSED radial menus (`ui/RadialMenu.js`, 420 px boxes) kept `.radial-item` children at `pointer-events:auto` / scale 1 / opacity 1 inside an opacity-0, pointer-events-none container, so invisible discs sat on top of the satellites: V165 result `omnihand.speed` and `conscious.speed` blocked by `div.radial-item.radial-tool` at 768 px, `lh.speed` / `rh.speed` (and settings) at 390 px. Fix: `.omni-radial { visibility:hidden }`, `_show` sets visible, `_hide` completion sets hidden. (b) The speed popover opened but ignored mouse input: it lives in `#omni-ui` (pointer-events:none) and had no `pointer-events:auto`, so `elementFromPoint` on its slider / chips returned the canvas (a click test timed out on "canvas intercepts pointer events"). Fix: `pointer-events:auto`. (c) Satellites and ammo chips were `pointer-events:auto` at rest and tied the MiniMap at z 42, so the minimap (later in DOM) covered ConsciousHand ⚙ at every desktop size and ◎ / ⚙ on phones: now `pointer-events:none` until their pad opens (inline auto/none as before) and z 47. (d) Phones: the two pads' inward arcs overlapped each other's Release / Speed (`omnihand.speed` under `conscious.speed` at 390 px): own mobile arcs (`_SAT_ANGLES_MOBILE`, fanned toward the screen's vertical middle, chip above ✦). Hypotheses ruled out: hand wrapper / cells (z 43) did not cover any satellite centre; `_animateSatellitesIn/Out` pointer-events handling is correct; a transformed hit area is not different from the visual. NOT fixed by design: WindowManager panels (z 200+): the Inspector, which auto-opened over x 202-542 in the headless run, still covers the left pads' ⏏ and » buttons (queue 51.7).
- After the fix: all 16 satellites are the topmost element at their centre at 1280x720, 1920x1080, 1024x768, 768x1024, 390x844 and 360x740 (Inspector hidden); `:hover` applies (background rgba(8,8,12,.2) -> rgba(255,255,255,.13)) on all four Speed buttons; popover opens on click (right pads open leftwards), slider drag with the real mouse sets ×23.4, the 25× chip sets 25, a second press closes it, stored value 25 / 23.4 persisted.

**Verified:** `node --check` on every .js (see below); v166 harness (`v166_test.mjs`, 135 assertions: 25x clamp / persisted 17 / floor at 0.04 s, opacities, colours, per-vertex colours, contrast, four tunnels / directions / extents, origin math, pairwise shells, 8 / 10 levels / REL_STEP / clamps / counts, readout, v2 -> v3 migration and corrupt data, stale pins, LH / RH pad / pin / pads-global / hand-activate separation, axinator panel rows / swatch / pin, OmniHands lh / rh / conscious views, label stacking and core, TakeMeThere root / far / lh node, satellite and chip overlap across ALL four hands at 1280x720, 1024x768, 390x844, 360x740, CSS rules); the V165 harness adapted to V166 (175), hands (67), axinator (56) and integ (13) all pass; the three V165 speed-limit assertions were changed from 10 to 25 and the V160-era TakeMeThere failures noted in V165 no longer occur. Screenshots: top-down and axis-down views of all four tunnels on white and black, close-ups of the nested roots, popover, all four pad corners; they show the tunnels faint but findable on both backgrounds, grey shells legible, the four root crowns concentric, labels legible; the white tunnel on white is the faintest (its dark guide lines carry it).

**Not verified:** real GPU rendering / frame rate with all four tunnels (about 4100 + 1400 + ... line segments each, plus labels; software GL only), a photographic wallpaper, touch input, real phone browsers (emulated viewports only), the 4-root nested look from every angle, how the opacities feel to you (only judged by eye on flat backgrounds), ⟐OmniHands / axinator panel visual layout (only DOM-checked), OmniAxinatorPanel row order in a running app (checked in jsdom), mobile popover placement (jsdom clamp test only), 360x640 (pads overlap each other there, see queue 51.9).

### V167 — 2026-10-06
Scopic-states relabel (no behaviour change). The four hands are now named for
their scope: OmniHand = MetaStates, ConsciousHand = VisualStates, LeftHand =
Process, RightHand = Object (`role` strings in `ui/Hand.js`,
`ui/OmniHandsPanel.js` HAND_META, `ui/Panel.js` titles, `ui/GridPanel.js`
comment). Radial menu page 2 (`ui/RadialMenu.js` TOOLS) rewritten to that
structure: OmniHand — SelectMetaState, StageAtOrigin, LayerMetaState,
SoloMetaState, PinAnchor, CompareMetaStates, MetaStateLaws, SaveMetaState,
MetaStateInfo, ReturnToDefault; ConsciousHand — SelectVisualState,
SwapSourceProduct, ScaleDegree, BlendVisualStates, FilterByState,
RevealHidden, LensSettings, SaveVisualState, VisualStateInfo,
ReturnToDefault; LeftHand — Translate3D, Rotate3D, Scale3D, SetValue,
StepValue, Orbit, AttractRepel, FollowAnchor, Oscillate, Quantize;
RightHand — DrawObject, NodeType, ColorShift, MaterialMorph, TextureWeave,
ShapeBlend, SymbolStamp, Jsonify, BehaviorNode, ObjectInfo. The names are
placeholders (nothing behind them; same `omni:tool-select` event). New
`docs/architecture/SCOPIC_STATES_DESIGN.md` records the whole model; time-axis
note appended to `OMNICHRONOS_DESIGN.md`. `node --check` passes on every .js;
not seen rendered (longer labels wrap through `splitName`, ellipsis at
`TOOL_R*2-2` px).


### V168 — 2026-10-06
Centre **Fire** button on the LeftHand / RightHand pads; first real use of the scopic-state split
(LH = Process shoots flowchart elements, RH = Object displays payloads). Design: `docs/omniproducts/OMNI_FLOW_FIRE_DESIGN.md`.

Built:
- `ui/MovementPad.js`: round centre button `omni-pad-fire-lh/rh` (lh/rh only) -> `omni:hand-fire`; ready/empty/pressed/fired/nope states, ammo label.
- `ui/RadialMenu.js`: LH page ⟐1 = flowchart element kinds (radio, sets `elementKind`); RH page ⟐1 = DataTypes / Color / Texture / Material (opens the payload panel); RH page ⟐2 lost ColorShift / MaterialMorph / TextureWeave (gained Geometry, Glyph, Label placeholders).
- `utils/OmniPayloads.js` (library, store `omni:payloads-v1`), `utils/FlowWordPlayer.js` (word tooltips), `ui/OmniPayloadPanel.js` (⟐Payload panel), `systems/OmniFlowFire.js` (tracer, element / display nodes, chain, replay, caps, master toggle).
- `ui/OmniHandsPanel.js` Fire group on lh / rh; `utils/OmniHandsSettings.js` new keys (lh `elementKind` / `chainEnabled` / `fireDistance` / `maxAlive`; rh `fireDistance` / `maxAlive` / `defaultWordDelayMs`; no `_v` bump).
- `systems/OmniNode.js`: create-request now carries `flowElement` and skips the "selection is the default parent" rule for flow elements.
- `systems/OmniHandAmmo.js`: `omni:node-deselected` clears the stored selection (V165 never did); `resolveTarget(skip)` so fired elements are not picked by the centre ray.
- `systems/OmniGallery.js`: exports `GALLERY_ASSETS`. `main.js`: wiring.

Seen in the screenshots and adjusted: words start 24 px above the anchor so they clear the node's own label (not re-looked at after the change); the chain step went 1.7 -> 2.2 units because Decision diamonds (1.7 wide) touched neighbours (not re-looked at after the change).

Fixed along the way: RadialMenu ran its init twice (guard added) and used stale click names (now `slot.dataset.tool`); payload panel was taller than a 720px viewport (own placement top 96 / right 240, max-height viewport minus top and dock; WindowManager's cascade had put it at y 196), opened underneath other panels (open now brings it to front as a real user action), and a queued preview could replay after close (timer cleared, preview() ignores a closed panel).

Verified: node + jsdom suite (194 checks, scratchpad harness) and real Chromium (Playwright, software WebGL at ~1 fps; the app's gsap lagSmoothing(500,33) had to be turned off in the harness): centre-button hit tests on desktop and 390x844 (incl. a touch tap), real clicks, radial slot lists, DataTypes opening the panel, payload creation at 300 ms, RH / LH fire with a node selected (flow-fired targetId = the selected node, 3-chain linked) and with nothing selected (centre-ray / HUD point), words rising and cleaned up from the DOM. See the final report of the session for what was NOT verified (real hardware, touch, photo wallpaper).
Not built: array / object payloads, per-word panels, incoming mode, flowchart execution, Fire on OmniHand / ConsciousHand. RH Activation still fires V164 behaviours (queue item 53).


## V169 — Ribbon toolbar, OmniNotify hub, one Hands dock icon, shared layout offset (2026-10-07)

Built on V168 (V168 untouched).

- **OmniRibbon** (`ui/OmniRibbon.js`): Excel-Home style toolbar under the global bar, the "File replacement" for realities. Tabs Home (dashboard icon), Inspector, Realities, Hands; 66 buttons, each with `data-omni-tip` (name / key / description); keys only where a real binding exists. Collapse chevron; tab + collapsed persisted in `omni:ribbon-v1`. Phone (<=700px): tabs only, tap a tab to drop the body as an overlay.
- **Inspector tab**: one button per section (Identity, Location, Hierarchy, Domain, Appearance, Automation, Behavior, Program, Media, Data, Create New). Dim (not hidden) until a node is loaded; Location is dim when not applicable. Opens the inspector if closed and expands/scrolls via the existing accordion (`OmniInspector.openSection`, events `omni:inspector-section-open`, `omni:inspector-state`, `omni:inspector-state-request`).
- **OmniNotify hub + box** (`utils/OmniNotifyHub.js`, `ui/OmniNotifyBox.js`): delegated capture listeners for `data-omni-tip[-key|-desc|-source]`; 120 ms hover intent, ~1.2 s revert, focus, touch long-press. API `OmniNotifyHub.setInfo`, event `omni:notify-info`. Box is draggable and resizable (`omni:notify-box-v1`), clamped to the viewport, docked under Current State by default (ribbon fills the rest; if moved, ribbon goes full width; double-click header re-docks). Mobile: collapsed header with current name inline, no resize. The existing Notify feed and address bar are kept (`omni:notify-push`, `omni:notify-panel-toggle`).
- **Hands banner -> one dock icon**: new `utils/OmniHandBanner.js` (`omni:hands-banner-set` / `-state`, `omni:hands-banner-v1`). One pinned dock icon (⟐Hands) toggles both top hands; a "Show hands banner" row added to `ui/OmniHandsPanel.js`. Default shown on desktop, hidden at <=700px; the choice is persisted either way. Pads, tunnels, `omni:pad-toggle` unchanged.
- **Shared layout offset** (`utils/OmniLayout.js`): CSS vars `--omni-bar-h`, `--omni-ribbon-h`, `--omni-top-offset`, `--omni-hands-banner-h`, `--omni-top-stack`, `--omni-ribbon-left`; event `omni:layout-changed`. Ribbon 97px docked, 29px collapsed, 37px phone.
- Consumers moved onto the vars: OmniInspector, Hand (top hands), MovementPad (top pads, satellites, chips), RadialMenu, OmniPanelTray, Drawer, OmniNode panels, OmniNotifyPanel, MiniMap, WindowManager cascade, AccountDashboardPanel, OmniSystemCreatorPanel, OmniKeys, OmniVerticalMeter, OmniMeter, OmniMixerPanel, OmniDimensionalAxes, OmniPlayerDashboard. Stale 36px bar-height constants corrected to 48.
- main.js: new listeners `omni:minimap-toggle-request`, `omni:return-to-landing` (ribbon buttons need them).
- Guards: `ui/index.js` ran UI.init twice (pre-existing); ribbon and notify box have `_dup` guards. The duplicate GlobalBar / Dock the double init still creates is NOT fixed.
- Not bound: Ctrl/Cmd+F1 (F1 is already the terminal).

Intentionally left: a user-dragged minimap and dragged floating panels keep their saved px positions.

Verified: node + jsdom suite (188+ checks, scratchpad) and real Chromium via Playwright (software GL). See the session's final report for what was not verified.


## V170 — One UI.init, condensed Inspector with a section icon strip (2026-10-07)

**Double init (root cause and fix).** `main.js` called `ui.init()` by hand and then `base.addModule(ui)`, which calls `init()` itself (`scene/BaseScene.js addModule`). The same pattern existed for `movementPad`, `miniMap`, `treeView` and `radialMenu`. On top of that `main.js` built a second set of four `Hand` modules next to the four `UI.init` already creates (`ui.hands`), so with the double init each hand existed three times (same `#omni-hand-*` ids). Measured in Chromium on V169: 2 `#omni-global-bar`, 2 `#omni-dock`, 3 of each Hand, 2 drawers, 2 panels, 2 panel trays, 2 MiniMaps, ~50 duplicate ids.
- `main.js`: removed the manual `init()` calls (ui, movementPad, miniMap, treeView, radialMenu; `addModule` runs them once) and the extra `new Hand(...)` x4. Nothing else referenced those instances (no `ui.hands/ui.bar/...` use outside `ui/index.js`).
- `ui/index.js`: `init()` is re-entrant-safe (`_initStarted`, reset in `destroy()`); the ribbon is created unconditionally again. `ui/MiniMap.js`: `init()` returns if already built. The V169 `_dup` guards in `OmniRibbon` / `OmniNotifyBox` stay as defence only.
- After: 1 of every UI module and no duplicate ids in real Chromium; one `omni:nav-select` = one UI handler call; one `omni:pad-toggle` = one `omni:pad-state`.

**Inspector condensed** (`systems/OmniInspector.js`, new `utils/OmniInspectorSections.js`).
- One shared section list (`id, label, glyph, desc, onlyFor`), used by both the Inspector strip and the ribbon's Inspector tab (`OmniRibbon.INSPECTOR_SECTIONS` re-exports it).
- Icon strip under the header: 11 buttons, `data-omni-tip` (name + description for OmniNotify), dim when a section does not apply (no node; Location on a non-location node), lit when open. No "non-default content" dot (skipped).
- `activateSection(id)` is the single entry for strip taps and the ribbon buttons (the ribbon now sends `omni:inspector-section-open {section, toggle:true}`; without `toggle` the event still only opens, as in V169). Header buttons inside the panel use the same `_toggleSection`. Phones (<=700px, `PHONE_MAX`): one section at a time, tapping the open one closes it. Desktop: independent sections as before. Scroll-to-section is manual on the body (not `scrollIntoView`).
- Panel is content-sized (`height:auto`) with a cap: desktop = free height below the panel's real top (`--oi-cap-h`, set on open / drag / snap / resize; was a fixed full height that ran under the Dock once cascaded), phone = `min(45vh, cap)`, scrolling inside. No section open -> `data-collapsed="true"` -> header + strip + node badge only. Preview canvas is 48px on phones.
- Defaults: desktop keeps Identity / Location / Appearance; phone starts with none. Last choice per device in `localStorage 'omni:inspector-open-v1'` (`{d:{...}, m:id}`); crossing the 700px breakpoint collapses to the most recently opened section.
- Phone placement: WindowManager's cascade left the 340px panel at x=202 (half off a 390px screen, pre-existing). On a phone it is docked at left 0 under the bar+ribbon on open; on any screen it is clamped inside the viewport.
- Resize handle now sets `max-height` (not a fixed `height`), so the panel still collapses to the thin bar. Maximize keeps its old 90vh ceiling. Drag, close/minimize/attach/save/maximize, drawer/grid integration unchanged. `omni:layout-changed` not needed: only the ribbon and notify box listen to it and neither depends on the Inspector's footprint.

Verified: node --check on every .js, jsdom suite `v170_test` (single instances, listener counts, strip, exclusivity, persistence, ribbon/strip same function), V165-V169 and earlier suites re-run (only the known pre-existing failures), real Chromium at 390x844 and 1280x720 (screenshots). See DeveloperQueue item 55 for what was not verified.

## V285 — OmniTeleprompt, OmniVon + multi-video models (foundation)
- NEW OmniTeleprompt: a panel that comes out of the bottom (or left, or top) of the screen with information. Ribbon button, Esc closes, gear sets edge/size/text/opacity/scroll/auto-hide/dark. Events omni:teleprompt-show|hide|toggle|set; commands `Omni Teleprompt show|hide|set`. Settings in this browser ('omni:teleprompt-v1'). Later a timeline key in the OmniMetaNode will send omni:teleprompt-show.
- NEW (not wired yet): utils/OmniVonModel.js, utils/OmniMultiVideoModel.js, design claude/OMNIVON_DESIGN.md. Tests 44, 45, 46.

## V286 — MultiVideoNode (the first OmniMetaNode)
- NEW MultiVideoNode: clips on a timeline (cut, fade, dip, wipe, slide), per-clip trim, speed, volume, opacity, fade in/out and chroma key; key coordinates (time, position, optional look-at, GSAP ease into it; move the node, the camera or both); a thin text layer in front of the node (cardinal or spherical motion). Non-destructive: it plays live, nothing is exported.
- Editor: own floating panel (Clips, Key coordinates, Text, Node tabs; click the strip to scrub), opened from the Inspector or `Omni MultiVideo edit`. Ribbon button; commands `Omni MultiVideo create|clip|key|text|play|edit`.
- One node plays at a time; only clips on screen have a <video>; Stop puts the node back; orbit controls pause while camera keys run.
- Smoke: the R-key climb test now waits for the eased pad speed to settle (it measured too early and was flaky); the playing-time check polls.
- Not yet: teleprompt key on the timeline, other nodes as layers, the nesting / liveTime wiring, the time tunnel view.

## V287 — LogicalExpression and animation classes
- NEW animation classes (utils/OmniAnimationModel.js): a named, reusable bundle of keys for one segment A to B (progress, lateral, lift, fov, shake, flash). Built in: hyperlapse, teleport steps, laser streak, settle.
- NEW user LogicalExpression (utils/OmniLogicalExpressionModel.js): a personal movement signature (tempo, intensity, teleport share, hops, reach, vibration, colour, sound), planned ahead and deterministic, always ending with the user placed in the scene, facing the way they were. Can be chosen or derived from what they built (Omni LogicalExpression derive).
- Player (systems/OmniLogicalExpression.js): plays after the fall (omni:user-landed; not with ?gate=off) and as a success reward from any tool (event omni:logical-expression-play, Omni LogicalExpression play, OmniIDE). Cues go out as omni:logical-expression-cue for the sound system. Space then two clicks on Skip skips it. Calm version for reduced motion (system setting or the panel switch). Results card at the end.
- Panel: ribbon button; sliders, sound, calm, play-after-fall, Preview opening / success, Derive from my work, Reset.
- Not yet: the OmniVibration sub-class as its own layer (shake is built into the classes for now), the sound files, achievements that trigger it automatically, using animation classes from MultiVideo keys.
- Smoke: the fall must land before the other checks (a slow headless run still has the fall moving the camera, which made the R-key and tooltip checks flaky); the opening expression is checked in the real flow.
- FIX (V287 rebuild): the LogicalExpression and MultiVideo camera keys never reached the orbit controls (they were read from a place that does not hold them), so the controls kept pulling the camera and the pivot was left 10 units in front of the camera. Both now pause the real controls through SERVICES.orbit and put the pivot back exactly where it was.

## V288 — MultiVideo in the N-key picker
- The N picker (OmniDrawModePicker) now lists MultiVideo (next to Stored video) and creates the node; V286 only had the ribbon button and the Omni command.
- Includes the V287 orbit-controls fix.

## V289 — OrbitTunnel target areas and the spin switch
- Target area (panel, both tunnels): Off / 01 right in front of me (heading held) / 02 the core 0,0,0 / 03 an object (follows it) / 04 a connection tunnel (EdgeNode), looking forward. A target that cannot be found falls back to looking along the ring.
- Spin the camera round the wall (per tunnel): off = level horizon and no roll.
- `Omni OrbitTunnel look mode(...) target(...)`, `Omni OrbitTunnel set key(spin) value(off)`; "Use the selected node as the target" button.
- Pure `aimFor` in utils/OmniOrbitTunnelModel.js; tests/50; smoke block.

## V290 — OmniSense, basic layout
- The voxel rooms are the containers on a 3D plane: one tile per room, each carrying an OmniVon (a room always has the Room term and its name; the user adds more terms).
- Three views: top down (straight above, plane fits the screen), isometric, wide orbit. The orbit controls stay on after the camera arrives, so the user can look around.
- Click a tile to select the room; its equation comes up on the OmniTeleprompt. The panel edits the equation; the place always stays the room's.
- Pure `utils/OmniSenseModel.js` (tests/51), `systems/OmniSense.js` (SERVICES.omnisense), `ui/OmniSensePanel.js`, ribbon button, `Omni Sense open|close|view|von`; tests/52; smoke block. Saved in 'omni:omnisense:v1'.

## V291 — OmniSense: the top face of a voxel room
- Each room has a top: its primary definition, read from above in OmniSense. Whatever the user picks: auto (the room symbol), a symbol, vector image, image, GIF, video, or plain.
- Pure `utils/OmniVoxelTopModel.js` (sanitizeTop, cleanSrc drops script/file links, kindOfSource, drawPlan, playing); tests/53. Drawn as a plane on each block in systems/OmniSense.js; videos and GIFs only play near the camera or for the picked room.
- Panel: Top section with preview, kind, link or path, symbol, fit, choose file (small pictures are kept in the browser; big files and videos only until reload). `Omni Sense top room(...) kind(...) src(...)`.
- Not yet: the other faces, items placed from code in the OmniIDE.

## V292 — MultiVideo and StoredVideo planes were invisible (log depth buffer)
- Cause: the renderer uses `logarithmicDepthBuffer` (scene/BaseScene.js). The custom shaders of the MultiVideo plane and the StoredVideo plane did not write depth that way, so the plane failed the depth test and was never drawn (a plain MeshBasic plane at the same place was fine).
- Fix: the `logdepthbuf_*` chunks in both shaders (utils/OmniMultiVideoMesh.js, utils/OmniStoredVideoNodeMesh.js); the MultiVideo plane and text also draw after the wallpaper (renderOrder 10 / 11). tests/54 guards it.
- Found by looking in a real browser: the placeholder panel (dark blue-grey) now shows.

## V293 — Warp: in-scene objects break into tiles and glowing particles
- `utils/OmniWarpModel.js` (pure, deterministic by seed; tests/55): options (tiles, size, spread, spin, swirl, stagger, dur, particles, glow, seed), tilePlan / particlePlan / tileState / particleState / phaseAt.
- `systems/OmniWarp.js` (SERVICES.warp): samples the object's surface (MeshSurfaceSampler) so the tiles start on its shape; an InstancedMesh of tiles plus additive Points; 'out' = leaves, 'in' = the same backwards; reduced motion (or calm) = no tiles. Event `omni:warp-done`. Saved 'omni:warp:v1'.
- `Omni Warp out|in id(...)`, `Omni Warp set ... auto(on|off)`. Auto (new nodes warp in) is OFF by default until tried; tests/56 and a smoke block.
- Only in-scene objects; DOM panels are exempt by design.

## V294 — housekeeping
- Removed a stray duplicate `inst.frustumCulled = false` line in systems/OmniWarp.js (harmless).
- docs/core-systems now carries OMNICONSTANTS_DESIGN.md, ROOT_IMPROVEMENTS.md and OMNILOOP_DESIGN.md (design only, nothing built).
- Z-Targeting: the glow halo texture is 128 px (was 64) with a tighter falloff so it stays sharper when scaled up. This is a guess at the blur the owner saw (not reproduced); the owner is to say which part looked blurry and on which device.
- Version label A00_V294 (index.html, tests/33, smoke).

## V294 — OmniFX library
- `utils/OmniFXModel.js` (pure; tests/57): a registry of effects (id, category, params with limits, cost, calm policy). LIVE: the nine Rhythm animations and Warp out / in. PLANNED (listed, refuse to run): dissolve, colourShift, morph, sky, fog, lightPulse, particleBurst, cameraNudge, fovPulse, teleportStep. `sanitizeCall`, `targetsFor` (sorted, capped at 64, deterministic), `planBatch` (cost budget 120, max 24 running, drops with reasons), `calmCall`, `seedFor`, `durationOf`, `costOf`.
- `systems/OmniFX.js` (`SERVICES.fx`): `run(call|[calls])`, `list`, `get`, `world`, `active`, `stopAll`. Rhythm animations go through the new `SERVICES.rhythm.oneShot(target, anim, opts)` (one animation, no rhythm node, node restored exactly). Warp goes through `SERVICES.warp.play`.
- `Omni FX list|run` commands; tests/58 (wiring); smoke block (list, run pulse, node back exactly, planned effect refused, missing node runs nothing, world).
- Next: OmniMorphNode (look morph) as an `morph` entry; reality and camera effects.

## V295 — MorphNode (look morph)
- `utils/OmniMorphModel.js` (pure; tests/59): sanitizeMorph, SHAPES (sphere, cube, octahedron, tetrahedron, icosahedron, dodecahedron, cylinder), easeValue, progressAt (loops), tweenAt (by the clock), mixColor, shapePoint (ray from the centre to the surface, exact circumradius per solid), unitDirs (icosphere detail 1..5), buildMorphArrays / blendInto (same vertex count for every shape).
- `utils/OmniMorphNodeMesh.js`: one indexed mesh, standard material; geometry rebuilt only when the shapes or detail change. `systems/OmniMorph.js` (SERVICES.morph): create, get, set, go, start, stop, shown, list, flush; reduced motion = jump / no loop.
- Wired: KIND_MORPH 'morphNode' / GEO_MORPH in OmniExtraKinds, scan model name, Inspector block (ui/OmniMorphInspector.js), picker tile and ribbon button, `Omni Morph create|set|go|start|stop|list`, `morph` is LIVE in the effect library. tests/60 (wiring), smoke block, guide page 70.
- Found in the smoke: a glide that stepped by frame time ran slower than the clock on a slow frame rate; now it follows the clock.
- Checked by screenshot in headless Chromium: all seven shapes render and blend. Edges are a little rough (grid not aligned to edges). Not built: kind morph, dissolve and tile modes.
- Smoke: the FX run-pulse check was timing-sensitive; it now checks right after the run and uses a longer decay. The cross-origin video texture console error appears now and then (MultiVideo test fixture) and was there before the morph.

## V296 — LoopNode
- `utils/OmniLoopModel.js` (pure; tests/61): sanitizeLoop, SAFE_STEPS whitelist (warp, fx run, morph; no deletes), cleanStep (rejects chaining and shell characters), renderStep (plain ids only), parseWhere and parseEvery, selectItems (deterministic, capped at 200), planRun, makeReceipt, importLoop (preview forced on, schedule dropped), aliasStep, nextDue, loopState.
- `utils/OmniLoopNodeMesh.js` (torus, colour by state), `systems/OmniLoop.js` (SERVICES.loop: create, get, set, addStep, clearSteps, preview, run, receipts, exportJson, importJson). A run sends the planned commands through runOmniLine; preview never runs; a run without confirm while preview is on only previews; one run at a time per loop.
- Wired: KIND_LOOP 'loopNode' / GEO_LOOP in OmniExtraKinds, scan model name, Inspector block (ui/OmniLoopInspector.js), picker tile and ribbon button, `Omni Loop create|set|step|preview|run|list|export`, tests/62, smoke block, guide page 71.
- Not built: scheduling (when.mode every is saved, nothing fires it), undo (needs the command bus), shared-loop library, the teleprompt display.
- Open: does a loop belong to a reality, a user, or both. v1 keeps it on the node, so it belongs to the reality.
- Smoke: 775/775 on the rerun; the first run had one flake in an existing check ("comes back EXACTLY"), not repeated.

## V297 — MetricNode and the first slice of OmniMonitor
- `utils/OmniMetricModel.js` (pure; tests/63): METRICS registry (fps, frameMs, heapMB, nodes, drawCalls, triangles, battery, netDown, cores, deviceMemory) with direction of good and warn/bad thresholds, sanitizeMetric, normalize, levelOf, smoothStep, pushSample (capped history), summarize, formatValue, bodyFor (cube or bar), envKeysFor, describeMetric. A reading the device cannot give is null and reads "not available".
- `utils/OmniMetricNodeMesh.js` (box; cube grows evenly, bar grows from its base, eased by the clock), `systems/OmniMonitor.js` (SERVICES.monitor: env, read, history, summary, create, get, set, value, list, hud). Sampler every 0.5 s from frame deltas, renderer.info, performance.memory, getBattery and navigator.connection. HUD is built with DOM nodes, no innerHTML. No network, no storage.
- Wired: KIND_METRIC 'metricNode' / GEO_METRIC, scan model name, Inspector block (ui/OmniMetricInspector.js), picker tile and ribbon button, `Omni Metric create|set|list`, `Omni Monitor read|hud`, tests/64, smoke block, guide page 72. Per-frame work only touches a cached list of Metric nodes.
- Smoke: 790/791, 0 page errors on the last run. The Rhythm check "comes back EXACTLY" (32 vs 32) fails here on V296 as well as V297, so it is not from this change. It passed once on V296 earlier today. It needs a look (the check polls 6 s for the beat to end).
- Not built: outside data sources, alerts, history charts, component rooms.

## V298 — TakeNode and Expression Mode (stages 0-3)
- `utils/OmniPerformanceModel.js` (pure; tests/65): sanitizeLayer, sanitizePerformance (keymap of OmniFX calls per key, 4 per key, 40 total), sanitizeTake (events + seed, 5000 events, 10 min), compact (sort, de-dupe, 30 per second cap), quantize, eventsBetween (exclusive start, inclusive end), fireCalls (deterministic seed per event index; velocity scales amount), appendEvent, stepClock, describe and format helpers. No wall clock, no randomness (test checks).
- `systems/OmniExpressionMode.js` (SERVICES.expressionmode): perform, record, stopRecord, play, pause, resume, seek, setSpeed, setCalm, stop, exit; create, get, set, addKey, removeKey, list. Capture-phase key listener (Esc exits; Ctrl/Cmd/Alt and typing in fields pass through; keys with no effect are held back but not recorded); playback follows the delta clock; panel built from DOM nodes. `utils/OmniTakeNodeMesh.js` (disc; colour by state).
- Wired: KIND_TAKE 'takeNode' / GEO_TAKE, scan model name, Inspector block (ui/OmniTakeInspector.js), picker tile and ribbon button, `Omni Take create|key|unkey|play|pause|seek|speed|stop|list`, `Omni Expression perform|record|exit`, tests/66, smoke block, guide page 73, design status doc.
- Smoke (823 checks): records two key presses, replays at 4x and checks the effect calls and seeds match the live ones exactly, pause holds the clock, Esc exits record and replay, hotkeys are held back only while in the mode. The smoke caught that unmapped keys were being recorded; they are now not kept.
- The Rhythm check "comes back EXACTLY" is timing-sensitive: it failed on runs of V296, V297 and V298 and passed on others. Its message now prints the scale and active targets so the cause shows next time it fails.
- Not built: director camera track, sound, timing windows, video export, MIDI, hold-to-control, SequenceNode placement.

## V299 — OrbitNode
- `utils/OmniOrbitRideModel.js` (pure; tests/67): the ride phases (in, ride, out), stepRide (frame-rate independent, capped delta, pause, speed, Calm skips the glides, finite orbits end), requestExit, riderPoint, clampLook, describeOrbit. The path maths is the existing `utils/OmniOrbitModel.js` (V199).
- `utils/OmniOrbitNodeMesh.js` (ring body), `systems/OmniOrbitNode.js` (SERVICES.orbitnode: create, get, set, preset, addArc, removeArc, list, start, stop, pause, resume, setSpeed, state, riding). Camera mode: the camera rides around the attached node (or this node), faces the centre, controls off via omni:orbit-disable, drag-look inside an 80 degree cone, Let go button and Esc, hands control back with omni:orbit-enable. Node mode: the target rides, its saved position is never changed. Rides use the frame delta, never the wall clock.
- Wired: KIND_ORBIT 'orbitNode' / GEO_ORBIT, scan model name, Inspector block (ui/OmniOrbitInspector.js), picker tile and ribbon button, `Omni OrbitNode create|set|arc|start|stop|pause|list` (keyword OrbitNode, since OrbitTunnel exists), tests/68, smoke block (22 checks), guide page 74.
- Found in the smoke: a plain Object3D.lookAt points +Z at the target, so the camera faced away; a THREE.Camera is used for the aim now.
- Found the cause of the flaky Rhythm check "comes back EXACTLY": the smoke read the node's baseline scale (1.00388) before its arrival animation had settled. The smoke now waits for the scale to stop changing. Not a product bug.
- Not built: timeline panel for arcs, banking and spirals, the TimeTunnel and Skybox links, orbiting a moving attached node smoothly across scene changes.

## V303 — Semantic change (the verb of OmniSemantics)
- Found while starting "OmniSemanticsVoxelNode": the skin itself was already built in V243-V257 (six axiom faces on a PolyNode cube, image and video faces, lineups, attachments, voxel-room reskin, the skin travels in the scene file). What the design still listed as missing was the CHANGE (section 5), the legend and the reading test (section 8). That is what V303 builds. No new node kind.
- `utils/OmniSemanticChangeModel.js` (pure; tests/75): sanitizeChange (null for anything not one of the six axes), cuesAt (every direction of every axiom has at least two cues; tested), progressAt (arrive, rest, return, done; hold), durationOf, describeChange, legend, and the reading test (seeded makeRounds, scoreAnswers by axis with the 70% flag, confusions, mergeScores for several people, summarize).
- `systems/OmniSemanticChange.js` (SERVICES.semchange: apply, clear, clearAll, active, cues, legend, openLegend, quizStart, quizReplay, quizAnswer, quizResults, quizStop): draws the cues with ordinary scene parts (scale, emissive light, colour, spin, orbiting marker, distance plus a line, wire detail, edge lines, fade, grey, outline and halo meshes, wobble, flicker) and puts every value and every added part back exactly. No shaders. Max 12 at once. A semantics cube refuses a change on an undefined face. Live only.
- `ui/OmniSemanticPanels.js` (the legend panel and the reading-test panel, from DOM nodes).
- Commands: `Omni Semantics change|clear|legend|quiz` (the Semantics keyword already had create|face|list). Tests/76, smoke block, guide page 78 (and the stale "not built yet" line on page 40 was corrected).
- Choices (change if you disagree): up/down mean more/less on the axis; Information and Identity use different cues up and down (so each direction still has two); a change returns by itself unless hold(on); the Space anchor is where the camera was when the change started; the quiz scores the axis (direction is reported separately); results add across people while the page is open.
- Not built: the skeleton "motion" extras beyond V244, the OmniVon read of a room (needs the OmniVon core), a saved change, per-skin cue overrides.

## V302 — OmniMetaNode
- `utils/OmniMetaModel.js` (pure; tests/73): sanitizeMeta / Layer / Key (hostile-input safe, idempotent), pure edits (addLayer, setLayer, removeLayer, addKey, removeKey), nesting (depthBelow, checkChild: no self, no loop, depth cap 3), the clock (stepClock, childTime with offset / rate / loop), planAt (what is active, children descended at their own local time, cycles marked and not followed, capped at 64 items), trackAt / posesAt (keys ease INTO each key; outer metas win clashes), sayDue (Teleprompt keys, wrap-aware), textAt. Easing is the MultiVideo model's (the GSAP names).
- `utils/OmniMetaNodeMesh.js` (clapper board and a state ring; no shaders; keepMaterial), `systems/OmniMeta.js` (SERVICES.meta: create, get, set, addLayer, setLayer, removeLayer, addKey, removeKey, play, pause, stop, seek, now, plan, runs, list, openPanel, closePanel), `ui/OmniMetaPanel.js` (timeline from DOM nodes: a row per layer, key dots, playhead, click to seek), `ui/OmniMetaInspector.js`.
- Runtime: a run is live and never saved. It moves node positions, hides `show(during)` nodes, shows text layers as a caption, fires `omni:teleprompt-show` for say keys, and takes the camera through the same orbit hand-off as the OrbitNode (Let go button, Esc). Stop restores everything when `restore` is on. At most 4 runs at once; one holds the camera.
- Wired: KIND_META 'metaNode' / GEO_META, scan model name, ribbon, picker tile, `Omni Meta create|set|layer|layerset|unlayer|key|unkey|play|pause|stop|seek|now|panel|list`, tests/74, smoke block, guide page 77.
- Choices (change if you disagree): keys are positions (x,y,z) for now, not whole OmniVons; a key's ease is for the move into it; child clock = (parent time - layer start) x rate + offset, clamped (or looped); a finished child holds its last pose; camera keys are skipped while another ride has the camera; Stop restores the camera too (turn Put back off to keep the end pose).
- Not built: the video layer (MultiVideoNode stays its own node), dragging in the panel, OmniVon keys, child rows in the panel, the time tunnel view, other nodes as presets of the Meta node.

## V301 — TimeTunnelNode
- `utils/OmniTimeTunnelModel.js` (pure; tests/71): sanitizeTunnel (wraps the V199 sim clock), play state with injected `now` (newPlay, elapsedOf, pausePlay, resumePlay, seekPlay), timeOf, elapsedForHour (seek by bisection, works with speed points), markers, and the timeline maths (zoom, pan, pixel and hour conversion, snap, ruler ticks, marker hit test).
- `utils/OmniTimeTunnelMesh.js` (open wireframe tube on the X axis, one sphere per speed point, playhead ring; no shaders; keepMaterial), `systems/OmniTimeTunnel.js` (SERVICES.timetunnel: create, get, set, setClock, addKey, moveKey, setKeyRate, removeKey, play, pause, seek, hold, now, attach, detach, skies, list, openPanel, closePanel), `ui/OmniTimeTunnelPanel.js` (timeline from DOM nodes: ruler, draggable points, playhead, zoom/pan/fit, snap), `ui/OmniTimeTunnelInspector.js`.
- Skies: `sky.tunnel` (additive field in sanitizeSky, id or ''). A sky with a live tunnel shows the tunnel's time (unless held); `Omni Sky set tunnel(id|none)` validates the id.
- Wired: KIND_TUNNEL 'timeTunnelNode' / GEO_TUNNEL, scan model name, ribbon button, picker tile, `Omni TimeTunnel create|set|key|unkey|play|pause|seek|attach|detach|now|panel|list`, tests/72, smoke block, guide page 76.
- Choices (change if you disagree): play state is live, not saved (a loaded tunnel plays from its start); a held sky ignores its tunnel; seeking on a Primary Time tunnel is refused.
- Not built: riding the tunnel (camera hand-off), weather, calendar units.

## V300 — SkyboxNode
- `utils/OmniSkyModel.js` (pure; tests/69): sanitizeSky (wraps the V199 sim clock), timeOf (clock or hold), skyAt (palette by sun height, sun and moon position, daylight, star alpha, light colour and level), starsFor (seeded), isInside, lightTarget, stepFade, lightBudget (at most 4 lit, nearest first), formatHour, describeSky.
- `utils/OmniSkyNodeMesh.js` (double-sided sphere painted from a 256x128 canvas, no shaders; its own PointLight kept in the scene with intensity 0 = off so lights never recompile shaders; raycast lets clicks through from inside), `systems/OmniSkybox.js` (SERVICES.skybox: create, get, set, setClock, addKey, removeKey, hold, now, inside, list). Each sky has its own clock (own real time or Primary Time), repaints at 4 Hz only when within 8 radii of the camera.
- Wired: KIND_SKY 'skyNode' / GEO_SKY, scan model name, Inspector block (ui/OmniSkyInspector.js), picker tile and ribbon button, `Omni Sky create|set|key|unkey|now|list`, tests/70, smoke block (24 checks, including a pixel check that noon is bright blue and midnight is dark), guide page 75.
- Fixed in OmniInspector._reapplyExtToMesh: selecting a node swapped any node's material for the saved material type (default MeshStandardMaterial), which made the sky single-sided and lit. A mesh can now set `userData.keepMaterial = true` to keep its own material. Found by the smoke (side 0 vs 2).
- Choices (change if you disagree): "a scale of 25" = radius 25 world units (the default size, adjustable); "double sided" = seen from outside and inside; rate 0 (a true hold) is not a rate, use hold(hour) instead; each sky keeps its own clock by default.
- Not built: weather, moon phases, speed-point timeline panel, TimeTunnel driving skies, calendar units.

## V304 — Epistemics run and fields
- Found while starting "OmniEpistemicsNode": the node, the layers, the transforms, the forces and the equations were already built (V271). What was missing was running the model forward (E3) and sphere fields (E4). That is what V304 builds.
- `utils/OmniEpistemicsRunModel.js` (pure): sanitizeRun/sanitizeField, falloff, pressureAt (fields combine by gap-closing), contextFor, chanceFor, planStep (seeded, deterministic, capped), canContinue, strongest, summaryOf (<= 300 chars, says it is model output). Test 77.
- `systems/OmniEpistemicsRun.js` (SERVICES.epirun): createField/getField/setField/fields/pressure, startRun/step/play/pause/stop/undo/state/summary/members. Spawns through SERVICES.epistemics.derive, pulses SERVICES.lines, ends with ONE Documentary, one run at a time, 60 nodes max, undo removes only what the run made. Nodes named from the seed so the same seed gives the same run.
- New node kind `epistemicsField` (KIND_EPI_FIELD): core + see-through sphere + wire (neither clickable), colour by kind. Inspector block, ribbon button "Story field", draw-mode tile, scan name. Commands `Omni Epistemics run|field|pressure`. Test 78. Guide 56 updated.
- Not built: cube containers, the tunnel lens.

## V305 — OmniMapNode
- A whole landscape as one node (`nodeKind 'mapNode'`, KIND_MAP): size, limit, complexity, seed, areas on levels, right-angle neon routes, a parent map. First look "net home" (inspired by the Battle Network home pages; original geometry, no copied art).
- `utils/OmniMapModel.js` (pure): sanitizeMap/Area/Route/Link (hostile-safe, idempotent), generateLayout/makeMap (seeded, deterministic, every area reachable from the hub, no overlaps), findRoute (Dijkstra, levels cost extra), whereAt, applyLimit (wall/void/wrap), editing ops, checkParent (no self, no loop, depth 6), buildTree, complexityOf, projectPoint/fitScale/pickArea for the mini map. Test 79.
- `utils/OmniMapNodeMesh.js`: one slab you can click; plates, tops, props, ribbons and light packets are instanced and not clickable; no shaders.
- `systems/OmniMap.js` (SERVICES.map): create/set/generate (edited maps need force)/area+route edits/linkArea/setParent/tree/route/where/goTo (wall-clock glide, Esc stops)/follow/openPanel. `ui/OmniMapPanel.js`: mini 3D map on a 2D canvas (turn, tilt, zoom, pick, you-are-here, lit route) plus the tree of maps. `ui/OmniMapInspector.js`, ribbon "Map", draw-mode tile, scan name. Commands `Omni Map create|set|generate|area|areaset|unarea|route|unroute|link|embed|path|where|goto|follow|tree|panel|list|legend`. Test 80, guide 79.
- Not built: other styles, walking, forcing the limit on the camera, shrinking a child into its parent's area. Next in the queue: OmniContainers, then Store nodes (placed in maps), DataNode.

## V306 — OmniContainer
- `nodeKind 'containerNode'` (KIND_CONTAINER): a sandbox object made of voxel cells (wall, floor, glass, door), by voxel unit (1, 2, 4, 8, 16 per room, so it lines up with the voxel rooms), with smaller containers inside it (k = 1, 2, 4, 8 times finer, whole-cell offset, 3 deep, 16 each, 6000 cells in the whole tree).
- `utils/OmniContainerModel.js` (pure): sanitizeContainer (recursive, one cell budget), 9 presets (room, hall, apartment, tower, dome, ring, pavilion, orbHouse = a house inside a sphere, blank), setCell/fillBox/setDoor/setBasics, enclosedOf (flood fill; doors and panes seal), statsOf/treeOf, addChild/moveChild/removeChild/renameChild/editInside with checkFit (bounds, parent cells, siblings across different k), probe (walks into the finest container), snapPosition, roomsOf, featureEdges (corner edges and role changes only). Test 81.
- `utils/OmniContainerMesh.js`: Tron look; one clickable pad, instanced voxel bodies per role and level, feature-edge lines per role, no shaders. `systems/OmniContainers.js` (SERVICES.containers): create (aim point, map area via SERVICES.map.areaSurface, or position; snaps), set, applyPreset (edited needs force), cell/fill/door (links checked)/children, probe, snap, place, rooms, stats, tree, palette. `ui/OmniContainerPalette.js` (sandbox tiles), `ui/OmniContainerInspector.js`, ribbon "Containers", draw-mode tile, scan name, `Omni Container create|set|preset|cell|fill|door|child|move|unchild|stats|tree|probe|snap|place|rooms|palette|list|presets`. Test 82, guide 80.
- No physics engine (decided with the owner's question "should we add physics?": occupancy rules and probe first; camera collision can be built on probe; a dynamics engine stays optional and later). OmniMap gained `areaSurface`.
- Not built: editing one voxel by clicking, other looks, popping a child out as a node, doors that move you.

## V307 — OmniStorefront
- `nodeKind 'storefrontNode'` (KIND_STOREFRONT): a whole store as a small building. data.storefront = { storeId, name, style kiosk|shop|arcade|tower, accent, facing 0..3, scale, sign, showCount, closed, mall }. It only references a store (OmniStoreModel is read; the only write is setActiveStore), so a mall of fronts loads nothing but one store.
- `utils/OmniStorefrontModel.js` (pure): sanitizeFront (hostile-safe, idempotent), setFront, accentFor/styleForType (type -> colour and style), signText/describeFront, footprint/fitScale, cellPoint/cellCheck (a container cell: inside, empty, supported), layoutMall (ring faces the middle, row, grid, 64 max), lodAt/chooseLods (nearest first inside a draw-call budget; full 16, simple 4, beacon 1).
- `utils/OmniStorefrontMesh.js`: Tron look, all edges one LineSegments, canvas sign, three LOD groups, only the pad is clickable, no shaders. `systems/OmniStorefronts.js` (SERVICES.storefronts): create (aim, point, map area, container cell with fit), set, open (setActiveStore + omni:store-open, remembers where you stood), leave (omni:store-close + glide back), approach, place, mall/unmall (groups), setBudget/mallStats/refresh (LOD and sign refresh twice a second), storeInfo/stores/info/list. Inspector block, ribbon button, picker tile, commands `Omni Storefront create|set|open|leave|look|place|stores|mall|unmall|budget|info|list|styles`.
- Tests 83 (model) and 84 (wiring); smoke block V307; guide page 81.
- Mall perf budget: a guess (160 draw calls) until measured on the owner's device. Not built: doors that move you, buying from the street, per-front hours, fronts on nested container cells.

## V308 — OmniData
- `nodeKind 'dataNode'` (KIND_DATA): data.dataset = { name, note, columns:[{name,type number|text}], rows, sourceId, view:{mode bars|points|table, x, y, shown} }. The "DataNode for datasets a source can point at" from the SourceNode notes.
- `utils/OmniDataModel.js` (pure): sanitizeDataset (hostile-safe, idempotent, 2000 rows / 24 columns / 200 chars), parseCsv (quotes, comma / semicolon / tab / bar, header, type finding, warnings), toCsv (formula-safe), addColumn/removeColumn/renameColumn/addRow/removeRow/setCell/appendCsv (immutable), columnStats, correlation (Pearson, plain-language strength, never "cause"), parseWhere/query/groupBy, chartData, SAMPLES.
- `utils/OmniDataMesh.js`: Tron look; bars and points are ONE InstancedMesh with per-instance colour, plus one LineSegments; table mode is a canvas sheet; only the pad is clickable; no shaders. `systems/OmniDatasets.js` (SERVICES.datasets): create (sample, csv, columns/rows; point, map area, container cell or aim), set, importCsv (replace / append), exportCsv, edits, stats, query, group, correlate, linkSource (source node + "cites" line), place. Inspector block (paste, file, preview, stats, export), ribbon button, picker tile, commands `Omni Data create|set|import|export|cell|row|unrow|col|uncol|rename|stats|query|group|correlate|source|place|info|list|samples`.
- Tests 85 (model) and 86 (wiring, plus a check that every changed file parses as a module); smoke block V308; guide page 82.
- Not built: several y columns, a line chart, live links to Epistemics / Monitor, select-by-click on a bar, in-scene cell editing.

## V309 — Camera collision on containers
- `utils/OmniContainerModel.js`: `solid` field on a container (default true, survives edits and presets-by-spread), `makeCollider(container)` -> { solid(point), blocked(point, r), move(from, to, r), bounds, cellSize } in the container's own space. Walls, floors and glass block, doors do not, smaller containers are checked in their own finer cells (recursive, one Set of keys per level). move() steps (never more than a quarter cell), tries x, then z, then y per step so you slide; a start inside something solid is free (you can leave); radius capped at 0.45 cell; deterministic, hostile-input safe.
- `systems/OmniContainers.js`: update() runs after the orbit controls; compares the camera with where it was last frame, skips glides (omni:orbit-disable ... omni:orbit-enable), jumps over 12 units, and containers farther than 14 units; converts to the container's local space (scale aware), asks the cached collider, and pushes the camera back. API: collision, setCollision(on, radius), setSolid(id, on), bump(id, from, to, radius). Colliders are cached per container object (a WeakMap), so an edit rebuilds only what changed.
- Commands `Omni Container collide|solid|bump`; Inspector tick "Solid"; tests 87 (model, wiring); smoke block V309 (real camera into a wall, along it, through the door, flight not blocked, off, radius, not solid); guide page 80 updated.
- Not built: collision for nodes or the movement pad's own rider, stepping up onto floors, a collision sound or flash, a limit for maps (wall / void / wrap) using the same hook.

## V310 — Collision switch
- NEW ribbon button "Collide" (Containers area): turns camera collision on or off in one tap and shows a notice. Event `omni:collision-toggle` (`{on:true|false}` optional). The choice and the camera size are remembered in this browser ('omni:collision-v1', utils/OmniCollisionSettings.js; a blocked or bad stored value gives the defaults: on, 0.6). Event `omni:collision-changed` tells panels the state.
- `Omni Container collide on|off radius(..)` now also saves. Tests 88; smoke covers toggle, save, load and bad stored value.

## V311 — Camera shake and turning-upward fix (collision)
- Reported on the phone: the camera shook and kept turning upward. Cause (reproduced in headless Chromium): holding ORB-U / ORB-D (the pad's vertical orbit) inside a room swung the camera around a far pivot into a wall or ceiling. Collision pinned the POSITION, but the pad kept turning the view and rolling `camera.up` every frame, so the view spun while the position was pushed back and forth.
- Fix: when collision moves the camera it now also puts back last frame's view direction and roll (`systems/OmniContainers.js`). A pinned camera holds still; releasing the button or turning the other way moves it again. Orbit-drag and WASD are unchanged.
- Smoke: holds ORB-U (key Y) in a room and checks the view turns under 3 degrees while pinned and, after letting go, the roll settles level. Test 88 guards the source.
- Not changed: with collision OFF the orbit still sweeps through walls (as before).

## V312 — Stacks and layers, OmniLayerPanel, Time tunnel nodes
- NEW stacks (layers) of nodes of any stackable kind: `utils/OmniLayerModel.js` (pure: order, gap, direction, alignment, layout from measured boxes), `systems/OmniLayers.js` (SERVICES.layers; saved in each member's `data.layer`; the base moves, the stack follows; hide per layer), `Omni Stack create|add|remove|move|flip|set|hide|show|dissolve|relayout|mode|panel|info|list`. World-sized kinds (Map, Container, Sky, Time tunnel, Path, terminal, field) are refused with a reason.
- NEW Stack mode (ribbon "Stack"): a node you create lands on top of the selected node and becomes the selected one. Ribbon "Layers" opens the panel.
- NEW OmniLayerPanel (`ui/OmniLayerPanel.js`): movable panel listing stacks (top first; select, move, hide, take out, flip, dissolve) and the nodes of every Time tunnel. The Inspector shows a small Layers block for every node (open the panel, start a stack, take out, stack mode).
- NEW `ui/OmniPanelDrag.js`: shared drag helper (mouse, touch, pen; stays on screen; remembered in 'omni:panel-pos-v1').
- CHANGED Time tunnel: points are NODES with a type (speed, marker, link, stop). Speed nodes stay the clock's rate keys; the others live in `tunnel.nodes`. A link node moves the named scene node to that spot; a stop pauses the clock when the playhead passes it. The timeline panel says "+ Node", has a type list, an editor for the selected node (type, hour, speed, label, tie-to with "Use selected"), and is now movable. Spheres are coloured by type; the selected node is yellow. `Omni TimeTunnel node|unnode|nodes|pick` added; `key` / `unkey` kept. `describeTunnel` now says "N nodes".
- Tests 89 (layer model), 90 (tunnel nodes, panel drag, wiring); smoke covers a stack of three kinds, moving the base, hide, order, direction, stack mode, the panel and its drag, every node type, link, stop, the panel retype, and the movable timeline.
- Not built: 3D tap on a tunnel node sphere, a node that runs a command, stacks inside container cells.


## V313 — The landing tour (2026-12-06)
- After the fall lands, the camera pulls back 1000 units from the origin (on the side it landed, rising to 120, turning to face the origin), then makes one full lap around the origin while looking at it, with a gentle rise and dip. Pull 1.8 s plus lap 8 s: under 10 s in all.
- The user can take over at any time (drag, wheel, touch, or a move key) and keeps the camera where it is; otherwise control is handed over at the end of the lap with the orbit pivot at the origin and reach raised to 1200.
- Off with `?tour=off`, or when the device asks for reduced motion. `omni:landing-tour-skip` ends it from code; `omni:landing-tour-done` fires when it ends. `window.__omniGate.tour` is running / done / skipped / off.
- Settings are one object in main.js: `LANDING_TOUR` (back, height, wave, pullSeconds, lapSeconds, controlsReach).
- Collision treats the tour as an app-made flight (orbit-disable), so rooms never block it.
- Test 91 (source checks), smoke checks for ran/finished, 1000 out, one lap, control handed over.

## V314 — OmniDrift D1 + D2: lenses over OmniSense (2026-12-07)
- `utils/OmniDriftModel.js` (pure): lenses (truth, swot, perspective), actors and timed events, observer window (UNSEEN), trail with gates, hostile-safe sanitizer. Test 92 (9 tests), test 93 (wiring).
- `systems/OmniDrift.js` (service, saved 'omni:drift:v1'), `ui/OmniDriftPanel.js` (movable Lens panel), ribbon Lens button, `Omni Drift ...` commands.
- `systems/OmniSense.js`: tiles take their colour from the lens (`_tileColor`) and `recolor()` updates them without a rebuild on `omni:drift-changed`.
- Design: Project doc `OMNIDRIFT_CROSS_ANALYSIS.md`. Still to build: D3 drifter and ribbon trail, D4 gates and node types in 3D, D5 dive and surface, D6 guided ride.

## V317 - Cues panel, OrbitTunnels on/off, cues in the scene file (2026-12-14)
Fine-tuning batch on top of V316.
- **Cues panel** (`ui/OmniCuesPanel.js`, ribbon Cues button, `Omni Cue panel`): clock row with preview playhead and scrub, "Show / Hide selected here" at the clock time, custom add, list with nudge / move to clock / remove, bpm grid with tap tempo, track on/off, clear (tap twice). Movable, createElement only. The runtime gained `togglePanel()` and `selectedId()`.
- **OrbitTunnels on/off:** `setAllVisible` / `anyVisible` in `systems/OmniOrbitTunnels.js`, event `omni:orbit-tunnels-visible`, ribbon button `orbit-tunnels-visible`, `Omni OrbitTunnel show|hide [tunnel(...)]`. Ribbon is now 154 buttons.
- **Scene file:** `extras.cues` (`utils/OmniSceneExtras.js`: build / read / describe); `remapTargets` follows merge renames and drops cues for nodes not in the file; `mergeTracks` adds cues with fresh ids; `SERVICES.cues.loadTrack(track, mode)`; `OmniSceneFile` snapshot and import.
- **Tests:** `tests/98_cue_panel_scene.test.mjs` (8). Smoke block (before V316's): tunnels hide / show / ribbon toggle, panel open, no clock refusal, Show selected here, nudge, typed cue, unsafe command refused, grid, tap, scene file round trip, merge, clear twice, drag, close.
- **Lesson:** the file-writing tool turned `\u2715` escapes into real characters in `OmniCuesPanel.js`; the emoji test caught it. Check for non-ASCII after writing UI files.

## V316 - Cue track of the master Expression (2026-12-14)
The default Reality video wallpaper is now a clock for a cue track: show / hide cues for nodes and command cues, in seconds of the video, with a bpm grid that only snaps and displays.
- **Model:** `utils/OmniCueModel.js` (pure). State is derived from time (`visibilityAt`), so loop, pause and seek are always right; a node whose first cue is show starts hidden; command cues fire once as the clock crosses them (`commandsBetween`, `stepKind`: forward / wrap / seek, a seek fires nothing). A command can only be one of 23 `SAFE_COMMANDS`; one line only. Beat grid: `snapToBeat`, `secondsToBar`, `barToSeconds`, `parseWhen` (seconds, m:ss, bar N beat M).
- **Runtime:** `systems/OmniCues.js`: clock = the wallpaper video (`SERVICES.wallpaper.videoState()`, new in `modules/WallpaperSphere.js`) or a preview playhead of its own. Nodes a cue names are remembered with how they were and put back exactly (track off, cleared, clock gone); a layer-hidden node stays hidden. Saved in `omni:cues:v1`. Tap tempo reuses `tapTempo` from `utils/OmniDeckMath.js`.
- **Commands:** `Omni Cue add|remove|move|clear|list|info|enable|bpm|tap|preview|play|pause|seek|export|import` (newest block, above OmniCore). `clear` needs `confirm`.
- **Tests:** `tests/96_cue_model.test.mjs` (13), `tests/97_cue_wiring.test.mjs` (8; loads the runtime in plain Node with the 3D-object module replaced by a stub, through a loader hook). Smoke block added (before V315): nodes appear and vanish by preview and by a real video wallpaper, command cue fires and a jump does not, bar/beat times, refusals, off / on, export / import, save.
- **Not built:** Cues lane in the MultiVideo editor, panel, camera-path cues, user-choice paths, scene-file slot. Doc: `docs/user-guide/86_CueTrack.md`.

## V315 — OmniCore C1 + C2: a cube for every ribbon button (2026-12-13)
- `utils/OmniCoreModel.js` (pure): the form table (11 forms, 7 drawable by Morph today, meanings given by the owner), settings, cores from the ribbon list, scope, layouts (grid, line, ring). Test 94 (7 tests), test 95 (wiring).
- `systems/OmniCores.js`: cubes in front of the camera, symbol in the middle or on every face, label below, grow-in, tap to press, lit state follows the ribbon. A cube never calls its button: it asks the ribbon through `omni:ribbon-press`; the ribbon answers `omni:ribbon-list` with its items (`OmniRibbon.itemList()`).
- Ribbon **Cores** button, `Omni Core show|hide|set|press|list|forms|info`, settings saved in 'omni:cores:v1'.
- Next: C3 new forms in Morph (torus, cone, star(n), vector with sub-vectors), C4 layout views of a whole ribbon, C5 spatial twins for panels.

## V318 - In-app guide brought up to date (2026-12-16)
- Found by the owner while walking the ribbon on the S23: Getting Started still said V188. Checking showed a bigger gap: `data/OmniDocsData.js` held 23 pages (up to page 22) while `docs/user-guide` held 88, so pages 23 to 87 could not be read in the app or found by OmniStarLight. `node tools/build-docs-data.mjs --check` had been reporting STALE and no test caught it.
- `01_Getting_Started.md` rewritten for the opening: light screen, gear, Enter, fall, key-ring hold, `?gate=off`, landing tour (`?tour=off`, C returns), what opens on landing, nine ribbon tabs, saving with Export/Import scene and `omni:gate-v1`. The camera, screen and hands tables are unchanged from V188 and the page says so.
- `README.md` index now lists pages 23 to 87 (65 rows, written from each page's first sentence); the 60-second tour and the phone table updated; `07_Ribbon_Notify_and_Dock.md` now says nine tabs.
- `data/OmniDocsData.js` regenerated (88 pages, 357 KB, was 175 KB).
- New `tests/99_docs_current.test.mjs` (4): bundled data matches the pages, every page is in the index, Getting Started and the index are within 3 builds of the current version, Getting Started names the real opening.
- Still to do page by page (the ribbon walk-through): pages 02 to 22 date from V191 to V207; pages 23 to 87 mostly lack an Applies to line. Iteration rule: run `node tools/build-docs-data.mjs` in every build that touches a guide page (test 99 now fails if forgotten).

## V319 - Doc windows: "a window named winN exists" fixed (2026-12-16)
- Reported on the S23 (Inspector message after choosing a page shape): `a window named win0 exists` style error. Cause: `OmniDocWindow.create` named a new window `'win' + (windows + 1)`, so once a window in the middle was removed (its sheets deleted, or `forget`), the count pointed at a name that was still taken.
- Fix: `freeWindowId(taken)` in `utils/OmniDocWindowModel.js` (first free `winN`); `create` uses it and first calls `_prune()`, which drops windows whose sheets are no longer in the scene (so stale saved windows no longer block names or count toward the limit of 16). The error for an explicit name now says how to free it (`Omni Doc unwindow name(...)`).
- Tests: `tests/100_docwindow_names.test.mjs` (4); smoke: two checks (free name after a middle window is removed; a window whose sheet was deleted is dropped).
- Not changed: the panel re-render while a dropdown is focused, and facing the camera to a new arrangement (offered, waiting for the owner).

## V320 - Percentage meter on the opening screen's loading bar (2026-12-19)
- Owner request: a percentage on the load bar of the refresh (opening) screen. The old bar was a fake: a 14 second CSS trickle to 90 percent, then a snap to 100 when main.js finished.
- `boot/OmniBootMeter.js` (classic script, before main.js): shows the percentage under the bar (`#boot-percent`) and sets the bar width from it. 0 to 85 percent = JavaScript files that have arrived (performance resource entries) out of the number the previous visit needed (localStorage `omni:boot-modules:v1`, estimate 250 on the first visit; a silly stored value is ignored); 92 = `main.js` running (stage 1); 97 = modules registered, just before `base.start()` (stage 2); 100 = scene started and Enter ready (stage 3, which also stores the file count). It only goes up and never moves on a timer. The track has `role="progressbar"` and `aria-valuenow`.
- Measured in headless Chromium at phone size: 74 percent after 1.1 s as the 249 files arrived, 92 at 4.3 s, then 100 when the scene started. In that environment (software rendering) the scene start took about 45 s, so the number sat at 92 for that time; on a phone with a GPU it should be short. Stage 2 is not seen separately because stage 2, `base.start()` and stage 3 run in one task; yielding to paint between them is a possible later change.
- The gear's Preview opening screen also shows 100 percent.
- Tests: `tests/101_boot_meter.test.mjs` (10), runs the real script against fakes (rises with files, caps at 85, ignores non-JS, stages, only goes up, no timer, wiring in index.html and main.js). Guide page 57 and the bundled Docs data updated.

## V321 - Places tracker with Back and Forward (2026-12-23)
- First build of the pillars-before-beta order (claude/PILLARS_BEFORE_BETA.md, P3). Design: claude/OMNIEVENT_DESIGN.md, section "Feeds and the tracker".
- `utils/OmniPlacesModel.js` (pure): a place is a camera pose { pos, target, label, t }; recorded when the camera has been still for 0.8 s and is at least 6 units (position or look-at point) from the current place; Back / Forward / goto like a browser (a new arrival drops the places ahead); capped at 60; sanitizers refuse NaN, Infinity, huge numbers and bad shapes; a settle detector that fires once per rest and clamps a stalled frame's time step.
- `systems/OmniPlaces.js` (SERVICES.places): looks at the camera about ten times a second (no per-place events from other systems, so every way of moving is covered); Back, Forward and goto glide the camera with the orbit controls held off (the same pattern as the OmniSense views); Esc stops the glide; arriving at a saved place adds nothing. Session only, no storage.
- Ribbon: Back and Forward in Home > Navigation. Commands: `Omni Places back | forward | goto n() | list | clear`.
- Tests: `tests/102_places_model.test.mjs` (17), `tests/103_places_wiring.test.mjs` (5), a smoke block (record, three stops, Back, Forward, no new place on arrival, ribbon event, goto, bad goto refused, drop ahead, clear).
- Guide page 88 added; page 07 mentions the buttons; bundled Docs data regenerated.
- Not done: saving the history in the scene file, naming places, a places panel. Not verified on a real phone or on Safari.
- Safari: the Playwright WebKit browser could not be installed in the build workspace (cdn.playwright.dev and playwright.download.prss.microsoft.com are blocked there), so the tests still run in Chromium only.

## V322 - Pad opens its own hand only, no windows on landing, white-theme wallpaper (2026-12-24)
- Bottom-left (LH) pad: `padIsGlobalToggle` removed from the `lh` config in `ui/Hand.js`, so the pad button sends `omni:pad-toggle` for its own pad only (before: `omni:pads-global`, which showed or hid the LH and RH pads together). The ribbon Hands > Pads > LH + RH button still toggles both.
- Landing: the OmniBrowser window, its Properties panel and the OmniKeys keyboard no longer open by themselves. Opt back in per device with `localStorage 'omni:windows-on-landing' = 'on'` (all three) or `'omni:keys-on-landing' = 'on'` (keyboard only). Embedded copies still never open a browser window.
- Opening screen: the light look shows `assets/images/cyberRoomWhite.jpg` (1500x750, 199 KB) with `background-size: cover` behind the logo until Enter; `boot/OmniStarBoot.js` adds `.boot-dark` for dark looks, which drops it.
- Tests: `tests/104_landing_and_pad.test.mjs` (4). Guide pages 01, 26, 57 and the README known-issues line updated; Docs data regenerated.
- Not verified on a real phone. The image is 2:1 and is cropped by `cover` on tall or very wide screens.

## V323 - Drawn parallax backdrops for the opening, one per space (2026-12-25)
- `utils/OmniBackdropModel.js` (pure): a recipe of 14 numbers for each of the 12 spaces (tint, glow, bands, horizon, reflection, rungs, spread, round, rung brightness, specks, speed, parallax depth); `mixRecipes` / `recipeForPlan` blend two during a zoom; `parallaxOffset` (far layers barely move, near layers most, capped at 12 percent of the width); `idleSway`; `rungState`; `speckSeed` (no randomness); `checkRecipe` (tint at least 224 per channel, bands at most 0.22, so the black wordmark always reads).
- `boot/OmniStarBoot.js`: a small canvas (`#boot-backdrop`, at most about 480 px wide, scaled up smoothly, drawn every other frame) drawn from `drawSpaces` with the current plan; pointer gives the parallax, idle sway when still, one still frame under Reduce motion, dropped for dark looks. Loaded with its own `import()` so a failure cannot affect the spaces. `index.html`: CSS for the canvas; the V322 JPG wallpaper and `assets/images/cyberRoomWhite.jpg` removed.
- Tests: `tests/105_backdrop_model.test.mjs` (14), `tests/104` updated. Checked by screenshots at 390 x 844 and 1280 x 800 for planck, atomic, tissue, terrestrial and galactic (Chromium only).
- Not done: phone-tilt parallax (needs a permission prompt on iPhone), the node-built world version, per-space tuning by eye on the Fold7, Safari.

## V324 - Backdrop stronger (2026-12-26)
- The V323 backdrop read as too faint on the Fold7. Floor and ceiling bands are about 1.8 times stronger (limit 0.36, was 0.22), the glow a little stronger, specks about twice as visible, and each rung now has a soft grey shadow line under its white line so it shows on a pale page. The legibility test still holds (the darkest the bands can make the page stays above 175 of 255).
- Tests: `tests/105` thresholds updated. Unit tests and phone and desktop screenshots only; the browser smoke was not re-run for this data-and-colour change.

## V325 - Context tree, URL address and a lobby built from code (2026-12-26)
- Design: `claude/OMNIECOSYSTEM_DESIGN.md` (places, actors, tools, apps; Corp as a type; the descent; one app with levels as contexts; badge and one login at the elevator; lobby; OmniPad tabs; trust model; build order).
- `utils/OmniContextModel.js` (pure): the tree OmniVerse > Home planet > OmniCity > OmniStarCorp > Lobby / Omnimus (`built` flags: only Lobby and Omnimus), `makeRegistry` (unique slug ids, one root, no loops, depth 8, no upside-down kinds, names cleaned), `parseHash` / `formatHash` (hostile input refused whole), `resolve` (deepest built place of a real chain), `landingFor`, `addressOf` (real OmniAddress text, e.g. 0mni:C0/B1/B1/B1/S1), `describe`.
- `systems/OmniContext.js` (SERVICES.context, made in main.js before the modules): keeps location.hash in step, `omni:context-changed`, `go`, `list`; lobby off with `?lobby=off`, localStorage `omni:lobby`='off', or when embedded; a nonsense or empty address typed during the session is ignored.
- `utils/OmniLobbyModel.js` (pure): 68 primitive parts (floor with light rungs, back wall, 3 elevators, sign, glass side walls, 8 columns, ceiling ribs with light strips, reception desk, receptionist figure, benches), SPAWN (0, 2.5, -20) looking toward -Z, FALL_CORRIDOR kept clear (the camera falls through the open roof), `blockingFall` / `insideAtSpawn` / `checkLayout`.
- `modules/OmniLobby.js`: merges the parts per material (a dozen meshes plus one merged edge-line object), canvas sign, no raycast, visible only in the lobby.
- `main.js`: the fall lands in the lobby (the landing tour is skipped there; orbit target 10 units ahead); going to the lobby later puts the camera at the door.
- Commands: `Omni Context where | go to() | list`. Guide page 89, README, page 01.
- Tests: `tests/106_context_model.test.mjs` (16), smoke block (context and lobby).
- Not done (next builds): collision, receptionist and dialogue, OmniPad tabs, elevator, badge, the Enter-tap-then-click-through that can select the clock node when the gate is off.

## V326 - lobby layout v2, Take Me There walking, OmniPad shell (2026-12-26)
- `utils/OmniLobbyModel.js`: layout v2 (89 parts): receptionist at 10 o'clock, badge gates straight ahead, elevators behind, feed wall of five panels on the right; `TARGETS`, `PAD_DESTINATIONS`, `ROUTE_NODES/EDGES`, `BODY`, `blockedNodes/blockedEdges` (the walking map is checked against the walls).
- `utils/OmniRouteModel.js` (pure): graph, Dijkstra shortest path (gate edges closed without a badge), Catmull-Rom smoothing, duration and ease.
- `systems/OmniWalk.js` (SERVICES.walk): walks the camera along the plan at eye height, turns to face the target, stops on touch/wheel/key, Reduce motion = instant; events `omni:walk-start/done/refused`.
- `modules/OmniLobby.js`: invisible target spheres, tap (under 6 px and 450 ms) = lock + walk, auto-lock on the receptionist on landing/arrival (`omni:lobby-target`).
- `modules/OmniTargeting.js`: light-background mode (normal blending, dark markers; the old additive blending vanished on white), public `lockOn(mesh,label)` / `release()`, `SERVICES.targeting`.
- `ui/OmniPad.js`: right-edge panel in the lobby only: Take me there button, destinations, Stop, status line.
- Commands `Omni Walk to target() | stop | where`. Guide page 90. Tests `tests/107_walk_route.test.mjs` (8) and a smoke block.
- Not done (next): OmniTooth (V327), receptionist dialogue and Guest badge (V328), gates open with a badge, collision, device test on the Fold7/S23.

## V327 - OmniTooth, the pad's receiver; ID tab shell (2026-12-26)
- `utils/OmniToothModel.js` (pure): emitters (type = one of six axioms, pos, range, needs), states far/green/amber/blue/red, `LOOKS` (colour, shape, pulse, tones, buzz per state), `scan`, `headline`, `whyNot`, `lobbyEmitters` (receptionist, gates, elevators, feed).
- `systems/OmniTooth.js` (SERVICES.tooth): scans once a second while in the lobby, `connect/disconnect/setLevel/setLocked`, announces `omni:tooth-changed/-connected/-refused`, sound (WebAudio, off via `omni:tooth-sound`=off) and vibration only on a change.
- `ui/OmniPad.js`: edge colour + light shape + pulse (off with Reduce motion), Connect button, Go and ID tabs (badge level, six faces).
- Commands `Omni Tooth scan | connect target() | badge level() | sound on()`. Guide page 91. Tests `tests/108_tooth.test.mjs` (7) and a smoke block.
- Merge note: an OmniJackIn port is one more emitter kind (the port is the connector, OmniTooth is discovery). Not done: the real badge (V328), gates acting on the level (V329).

## V328 - the receptionist, the Guest badge, the local profile; the pad slides up (2026-12-26)
- `ui/OmniPad.js` rewritten as a chat-box: bottom right above the right-hand pad, one bar when closed (signal light + words), body slides up with Go / Talk / ID tabs, opens itself when needed, retracts after 12 s quiet and while walking, no sliding with Reduce motion. ID tab: badge cube (CSS 3D, six faces), face list, Export / Import / Forget me.
- `utils/OmniProfileModel.js` (profile, name cleaning, import capped at Guest), `utils/OmniDialogueModel.js` (the scripted tree, `checkTree`), `utils/OmniFaceModel.js` (blink/mouth frames, safe video addresses): all pure.
- `systems/OmniProfileStore.js` (one interface: local / memory; a server store later), `systems/OmniReceptionist.js` (SERVICES.reception: conversation, issue badge, forget, export/import, starts on arrival or OmniTooth connect, sets the OmniTooth level).
- `modules/OmniLobby.js`: the head is a circle mesh facing the camera (drawn face, speaking animation, `setFaceVideo` / `clearFaceVideo`); the rings start on the gates for a visitor with a badge. The head sphere part is gone from the layout.
- main.js: the Guest badge opens the gates for walking. Commands `Omni Reception talk | say | badge | forget | face video()`. Guide page 92. Tests `tests/109_receptionist.test.mjs` (9) and a smoke block.
- Not done: gate reader and collision, elevators by badge (V329); the glyph form moves to reception (V329); an in-world badge cube; her real face video.

## V329 - walls and gates, the Member key ring, the lobby finish, client sites (2026-12-28)
- Receptionist: cylinder and head sphere removed; one large circle (`FIGURE`, radius 1.65) behind the desk, drawn full-length stand-in, still `setFaceVideo` for a full-body picture or video.
- `utils/OmniLobbyModel.js`: `constrain(prev, next, {gatesOpen})` (room bounds, columns, the gate line: closed = stop, open = the three lanes only, fly over above 3.8), `GATE`, `COLUMN_XZ`, `insideRoom`. `modules/OmniLobby.js` applies it each frame (the orbit pivot moves with you), gate beams are separate objects (amber + translucent barrier closed, green open), tooth/walk refusals put the target back on the receptionist.
- Member badge: `issueMember`, dialogue nodes `member` (offers the key ring), `upgraded`, `backMember`, actions `ring` and `walk:elevators`; `OmniReceptionist.openRing()` opens `ui/OmniGateForm.js` (`floating` option, `ogf-float` class) and an accepted entry makes a Member badge (showcase, not security). ID tab: Member key ring button; connecting to an elevator says the ride comes next build.
- Opening is Enter only when the lobby is the landing (`shouldUseGate` false unless `?form=on` or `omni:gate-form`=on). `tests/browser/run.mjs` now opens `?form=on` so the old form stays covered (override with `OMNI_QUERY`).
- Post-processing: `utils/OmniPostModel.js`, `systems/OmniPost.js` (SERVICES.post; off/low/on; fog; composer with 4x MSAA target, vignette + S-curve + saturation + dither shader, OutputPass; tone mapping paused while it renders; auto step-down under 28 fps; off under automation; never in XR), `BaseScene._render` calls `postRender()` first. Commands `Omni Post set mode() | where`.
- Fix: `systems/OmniInspector.js` ignores node-created events while `#omni-boot` exists (the Inspector no longer opened over the lobby for the master clock).
- Client sites: `utils/OmniSiteModel.js`, `tools/make-site.mjs` (vendor/ copy of three + used addons, gsap, d3, jszip; rewritten index.html; `window.__OMNI_SITE`; `_headers`, `site.json`, `DEPLOY.txt`), guest-only: `OmniContext.guestOnly` refuses Omnimus, builder chrome hidden, elevators silent. Guide pages 93 and 94. Tests `tests/110_gates_post_site.test.mjs` (7) and a smoke block.
- Known: howler and pdf.js still load lazily from a CDN; guest-only hides the builder, it does not remove its code; the drawn figure is a stand-in.

## V330 - the Bomber's Notebook and Contacts (2026-12-29)
- `utils/OmniNotebookModel.js` (pure: notes, contacts, log, limits 40/24/60, normalize, import/export, `stamp`), `systems/OmniNotebook.js` (SERVICES.notebook; log fills from `omni:badge-changed`, `omni:walk-done`, `omni:tooth-connected`; `call(id)`; wiped by `omni:forgotten`), store key `omni:notebook-v1` (`localStore(storage, key)`).
- `ui/OmniPad.js`: tabs Notes and People (pad 288px wide), built with textContent only.
- `Omni Notebook note|contact|call|show|remove`; `OmniReceptionist.forgetAll` emits `omni:forgotten`.
- Known: no notebook file export in the UI yet (model has it); other contacts have no live line.

## V331 - the feed wall, the Feed tab and the fountain (2026-12-29)
- `utils/OmniFeedModel.js`, `systems/OmniFeed.js` (SERVICES.feed, key `omni:feed-v1`), design in `docs/dev/OMNIFEED_DESIGN.md`.
- Lobby: five canvas-card panels on the feed wall (`_addFeedWall`, `_paintFeed`); fountain (basin parts in `OmniLobbyModel`, `FOUNTAIN`, `constrain` blocks below 3.4, water disc + 180 drops, rests in post mode low).
- Pad: Feed tab (tabs now a 3 x 2 grid), connect-to-feed opens it, pin to notebook, post and delete your own cards. `Omni Feed show|scroll|post|remove`. Forget me wipes your cards.
- Known: no tap-on-panel, no export button for cards, local list only.

## V332 - the way up: workstation floor, CEO's office, Omnimus (2026-12-29)
- Contexts `workstation` and `ceo` (kind room, after Omnimus so its address is unchanged); `OmniContext.gate` refuses floors without a Member badge; hash links to a floor land in the lobby.
- `utils/OmniFloorsModel.js` (floor specs, route maps, desk/wall collision `constrainFloor`, emitters, `nextTarget`), `utils/OmniCeoModel.js` (the CEO's tree; words are a draft for the owner), `modules/OmniUpperFloor.js` (draws one floor at a time, CEO circle with `setFaceImage`/`setFaceVideo`; NOT `OmniFloor.js`, which is the old ground grid), `systems/OmniFade.js`, `systems/OmniCeo.js`, `systems/OmniJourney.js` (steps in `omni:journey-v1`, ride = fade + `context.go`, skip for returning Members).
- `OmniWalk.setPlace/resetPlace`, `OmniTooth.setEmitters/resetEmitters`; pad destinations rebuild per place, Skip button, CEO routed through the Talk tab (`view.speaker`).
- `Omni Journey where|ride|skip|reset`, `Omni Ceo face`.
- Fix: the client-site import map used bare vendor/ paths (browsers refuse them: the site never booted); now ./vendor/, found by running a generated site in a browser with the CDN blocked.
- Known: the long guided tour is not built; the workstation is a demo room (no real systems yet); the CEO words and figure are stand-ins; Omnimus has no door back to the floors.

## V333 - the tower and the thought particles (2026-12-30)
- `utils/OmniAtriumModel.js` (pure: floors, targets, collision, glide planner, seeded particle cloud and spark planner), `modules/OmniAtrium.js` (SERVICES.atrium: cylinder, numbered floors, spine, particles + sparks, 3D glide), `SERVICES.placeNow()`.
- The `workstation` context is now the tower; `OmniUpperFloor` ignores it (CEO office unchanged). Journey ids: floor3 -> ceotop -> ride to the CEO. `Omni Atrium where|sparks`.
- Known: pods, curved monitors, dome, manager and carry-with-camera are V334; the CEO sphere elevator is V335.

## V334 - pods, your desk, the OmniDome, the manager (2026-12-30)
- `utils/OmniPodsModel.js`, `modules/OmniPods.js` (instanced curved monitors, 24 pods x 5 floors), `utils/OmniDomeModel.js` + `systems/OmniDome.js` (slot model, saved under omni:dome-v1) + `modules/OmniDomeView.js`, `utils/OmniManagerModel.js` (talked through OmniCeo with a model option), pad Dome tab, `Omni Dome ...` commands, atrium targets mydesk and manager.
- Known: panels are labels (no live spaces yet), no drag to spin, "one space, many views" is stored but not drawn differently, the CEO sphere is V335.

## V335 - the CEO sphere spatial elevator (2026-12-30)
- `OmniAtrium._callSphere/_stepSeq/leaveSphere`: call (sphere comes to your floor), walk in, rise to the top, no fade; `SPHERE`, `sphereDockY`, `sphereSeconds` in the model. The CEO talks in the sphere (journey arrive ceotop opens him); his Omnimus choice rides straight to Omnimus; Back steps out to floor 3.
- Known: the old rectangular CEO office is no longer on the way; the sphere does not go home by itself; the figures are stand-ins; Omnimus still has no door back.

## V336 - OmniLabs, LabAccess, Disconnect (2026-12-30)
- `utils/OmniLabsModel.js` (corridor numbers, 30 rooms, constrain, flight seconds), `utils/OmniLabAccessModel.js` + `systems/OmniLabAccess.js` (tutorial steps -> Guest, saved under omni:labaccess-v1), Atrium: the Labs sphere at the floor 3 door, `_toLabs/_fromLabs/_beginFlight/_endFlight`, the corridor drawn at z 2000 in the same context, the pad switches lists by area ('omni:atrium-area'), spheres move only from the pad.
- Ribbon OmniStar > Disconnect, `Journey.disconnect`, `Atrium.land`. Manager gets the OmniLabs question. `Omni Labs where|grant|reset`.
- Known: labs are closed doors; no OmniHand skills yet; the lab credential is local only; the corridor has no particles or content.

## V337 - the longer ride, the ride talkers, the city door (2026-12-30)
- Labs flight 12 s with speed streaks (`_startStreaks`); `OmniAttendantModel` and CEO ride nodes; `OmniCeo.open(node)`; the lobby gets `cityWall/cityDoor/citySign`, a `citydoor` target, a route node and a pad button (left out on guest-only sites); arriving emits `omni:city-door` (the street is V338).
- Known: the door goes nowhere yet; the attendant is a stand-in figure-less voice (no picture).
- Client-site check (2026-12-30): a site made from this build, run with the CDN blocked, boots to the lobby, guest-only, no tower/labs/city door in the scene, Omnimus and the floors refused; the pad no longer lists the lift or the city door there and `Omni Walk to` refuses them. Only the optional howler sound CDN request fails.

## V338 (2026-12-30): OmniCity shell
- New `utils/OmniCityModel.js` (pure: layout, seeded buildings, road segments, bridges, merged mesh data, targets, `constrain`, `planGlide`) and `modules/OmniCity.js` (`SERVICES.city`, context `omnicity`): square, OmniStarCorp (west, door east face), OmniServices (north), reserved east/south plots, two rivers with bridges, lamps, dusk sky.
- Wiring: `FLOORS.omnicity` (`city:true`, emitter range 480), context `omnicity` built, guest-only sites refuse it, Guest badge gate, lobby `citydoor` rides in, `corpdoor` rides back, `Omni City where`. The temporary "being built" message and `omni:city-door` use are gone.
- Orbit pivot is kept 20 units ahead of the camera (the controls pull the camera back when the pivot is far).
- Tests: `117_city`, updated 106 and 113; smoke block V338 replaces the V337 door check.

## V339 (2026-12-30): OmniCityGroundPanels and the board game
- New `utils/OmniPanelsModel.js` (pure): about 8,500 seeded tiles on a 7-unit lattice along the road lines and in the square; types empty/info/shop/door/event/story/view; `neighbor`, `nearest`, `rollPath`, `diceFrom`, `landing`, `panelY`.
- `modules/OmniCity.js`: instanced tiles and gems, step/roll hops (0.28 s each), landing events `omni:panel-landed` / `omni:city-roll`, visited and sparks saved at `omni:city-v1`; Take Me There targets now carry a `panel` and land on it. Landing on the OmniStarCorp door tile rides you to the lobby (the Journey special case is gone).
- Pad: step buttons and dice on the Go tab in the city. Commands `Omni City step|roll|forget`, `where` shows panel and sparks.
- Tests: `118_panels`; smoke V339 block (37 checks).

## V340 (2026-12-30): OmniPhone and OmniGlasses
- New `utils/OmniPhoneModel.js` (pure: apps, map maths, `mapPick`, `glassPanels`, `glassTargets`, distance and sparks words), `ui/OmniPhone.js` (apps Moves/Places/Map/Sparks/Glasses; shown only in OmniCity; the pad is put away there but keeps running hidden), `systems/OmniGlasses.js` (`SERVICES.glasses`, see-through canvas over the picture drawn every second frame, saved at `omni:glasses-v1`).
- Commands `Omni Phone open|close`, `Omni Glasses set|where`. Tests: `119_phone`; smoke V340 block (42 checks).
- Known: the glasses are 2D labels, not depth-tested (they can show through buildings).

## V341 (2026-12-30): feedback round after V340 testing
- Dome: panels carry `kind` (space or note), `face` (in, out, both) and note `text` (400 max); `OmniDomeView` draws a panel once per side (inside = BackSide with the texture flipped, which fixes mirrored inside text; outside = FrontSide); `SERVICES.dome` `setFace`, `setNote`, `addNote` (grows to 8 columns when the row is full); pad Dome tab editor; `Omni Dome note|face`. A Testing button grants LabAccess.
- OmniLabs: the code path was re-read; with LabAccess the trip works and without it the pad says it needs LabAccess. Not reproduced; asked the owner what the pad said.
- Day and night: new pure `utils/OmniCityTimeModel.js` (NOT `OmniSkyModel.js`, which is the landing sky); sky colours, sun and moon, shade, lamps by hour; real clock or held mode, saved at `omni:citytime-v1`. Window picture is one shared canvas redrawn for the hour; `_relight()` flips about a fifth of the windows every 30 to 60 s.
- Roads and the square are now rows of 6.7-unit squares (asphalt and cement, instanced); lane dashes, the gold rim and ring are gone. Ground panels: only types other than `empty` glow (empties went from 40% to 84% of the board); mode special/all/off saved at `omni:panelmode-v1`; phone gets an Options app (six apps).
- Tests: `120_city_time_dome`; smoke V341 block (20 checks). Known: time changes step every 2 s, which is smooth enough at sunrise; the pocket is only a note.

## V342 (2026-12-30): feed boards, the OmniSchool, people in the tower
- Feed: four boards (guide, news, voices, local) with title bands; `OmniFeedModel.framesOf` gives one card per board plus a call-to-action card; `OmniFeed` has `setChannel`, per-board scroll and `setRemote(channel, cards)` as the hook for the future server (cleaned, at most 40 per board). Only voices and news take posts (news is a testing stand-in for the founder).
- OmniSchool: the east plot is now the OmniEducationCenter (`CITY.east` 100x100x60, target `school` replaces `eastplot`, door panel 133,0, solid in `constrain`).
- Office: pure `utils/OmniOfficeModel.js` (15 people, 3 per floor: dome sitters, floor walkers, floor travelers; five meeting spheres) and `modules/OmniOffice.js` (sprites, tags, bubbles, spheres; `SERVICES.office`). Take Me There `meet` goes to the sphere on the floor you are on; `omni:meeting` tells the pad who is there.
- Tests: `121_office_feed_school`; smoke V342 block (29 checks). Headless only; not checked on a phone.

## V343 (2026-01-01): trails, Z panels, scenes, background music, no dice
- Dice removed: `OmniCity.roll`, `Omni City roll`, `diceFrom`/`rollPath` in the panels model, the pad and phone buttons. Stepping stays. The game tiles are still there; they become gateways to the OmniDataSky in V344.
- Trails: pure `utils/OmniTrailsModel.js` (ring, curved paths from the pod positions, ribbons, breathing) and `modules/OmniTrails.js` (`SERVICES.trails`, additive white ribbons per floor, saved on/off at `omni:trails-v1`).
- Z panels: `OmniDomeModel.stackOf/cycleStack/cycleFront/firstFreeBehind`, `OmniDome.cycle/addBehind/load`, pad buttons (live only when sitting), `Omni Dome cycle|behind`. Z = the layers behind the front pane.
- Scenes: pure `utils/OmniScenesModel.js` (omniDesktop built in, 12 own scenes, save/remove/reset/choose) and `systems/OmniScenes.js` (`SERVICES.scenes`, key `omni:scenes-v1`, store limit 120000 chars; services passed in so it tests without three). A scene holds context id, dome, and camera pose (Omnimus only). Pad: SCENES section on the Dome tab (`.pad-sceneopen`, because `.pad-scene` is the ID tab figure).
- Music: pure `utils/OmniBgMusicModel.js`, `systems/OmniBgMusic.js` (`SERVICES.bgmusic`, two-voice crossfade, starts on first gesture, per-song places and gain, key `omni:bgmusic-v1`), `ui/OmniMusicControls.js` (pad ID tab, phone Options), `assets/music/playlist.json` (empty) and a README. `Omni Music ...` commands.
- Tests: `122_trails`, `123_dome_zcycle`, `124_scenes`, `125_bgmusic`; smoke V343 block (69 checks). Headless only; real sound is not checked (no songs yet).

## V344 - node summon, big tree, OmniDataSky, gateways
- Summon: pure `utils/OmniSummonModel.js` + `systems/OmniSummon.js` (`SERVICES.summon`, key `omni:summon-v1`). Three phases (wire, stream, materialise) with additive line/points/ring only, no custom shader; cost unmeasured. Queue 8 active / 40 waiting. `Omni Summon set|where|demo`, pad NODE SUMMON row. `summon(obj,{id,seconds,onDone})`.
- Tree: `utils/OmniCityTreeModel.js`, built in `OmniCity.enter`; trunk is a collision box in `OmniCityModel.constrain`.
- OmniDataSky: `utils/OmniDataSkyModel.js` (domains, 9 structures, links) and `modules/OmniDataSky.js` (`SERVICES.datasky`, built lazily, structures summoned within 260 units).
- Gateways: panel type `gate` replaces shop/event/story; `OmniCity.goUp/goDown`, `Omni City up|down`, phone Go up / Back down buttons. Sky targets `sky-<id>` are in Places (phone Places now lists 17).
- Tests: `126_summon_model`, `127_tree_sky`, `118`/`119` updated; smoke V344 block. Headless only; no real sound, no real phone.

## V345 - lab tunnel, quick menu tools, Retire, DevBeat
- Lab tunnel: pure `utils/OmniLabTunnelModel.js` (x=70 road, rings z 84-390, mouth and gate stands, `planThrough`, `refusal`); built in `OmniCity.enter` (`city-labtunnel`: instanced rings, breathing lines, gold gate, two signs); targets `labtunnel` and `labgate` (phone Places now 19); `OmniCity.goLabs/_enterLabs` (context go workstation, then `OmniAtrium.arriveLabs`), `Omni City lab`, event `omni:labs-tunnel`.
- Quick menu: `utils/OmniQuickModel.js`, `systems/OmniQuickActions.js` (`SERVICES.quick`): Hands toggle (class `omni-hands-off` on the page, key `omni:hands-hidden-v1`), Sticky (in front of the camera or on the selected node), Retire (saves scene lastSession, goes to workstation, `OmniAtrium.leaveLabsNow` then `go('mydesk')`). Commands `Omni Hands show|hide`, `Omni Retire now`. Launcher has 6 tools.
- DevBeat: pure `utils/DevBeatModel.js` (onset curve, tempo scan 70-200, half/double, first beat) + `ui/DevBeatPanel.js` (Developer slot 9). Exact on synthetic clicks; real music not tried yet.
- Tests: `128_lab_tunnel`, `129_dev_beat`; smoke V345 block (37 checks). Headless only.

## V346 - workspaces, snapshots, merge, Z modes, Access tab
- `utils/OmniWorkspacesModel.js` (pure): spaces hold a scenes state; main + 3 demos (`demo-desk|tower|city`); snapshots (20 max, numbered, the merged-away space is stored inside the snapshot); `plan/merge` (needs confirm===true; same scene id -> target wins, other renamed `<id>-<from>`; a demo is copied; main cannot be merged away); `restore` (snapshots 'before going back' first); `resolve('ws/scene')`; Z modes layers|states|workspaces with `zChoices/zStep`.
- `systems/OmniWorkspaces.js` (`SERVICES.workspaces`, key `omni:workspaces-v1`): the current workspace's scenes are loaded into `SERVICES.scenes` (`exportState/loadState` added); scenes-changed writes back; a demo reverts the change. `zStep(dir)` drives the pad Z buttons.
- Commands `Omni Workspace list|where|new|open|primary|remove|snapshot|restore|merge|zmode|z`. Pad Dome tab: WORKSPACES section (`.pad-zmode`, `.pad-ws-*`).
- Access: pure `utils/OmniAccessModel.js`, `ui/OmniAccessBadges.js` (`SERVICES.access`): an Access tab (`.hand-access-tab`) on each `.omni-hand`, card `.hand-access-card` with six badges.
- Tests: `130_workspaces`, `131_access`; smoke V346 block (48 checks). Headless only.

## V347 - desktop orb, edit mode, undo
- Pure `utils/OmniDesktopModel.js`: orb style (6 colours, size .2-.9), `orbSpot`, the eight-item `MENU`, `LOCKED`/`EDITABLE` lists, history (`record/undo/redo`, 50 steps), `moveOrSwap` on dome panels.
- `systems/OmniDesktop.js` (`SERVICES.desktop`, key `omni:orb-v1` for the style): records every `omni:dome-changed` (also scene opens), undo/redo put the dome back through `dome.load` without recording; move and orb style need edit mode. Commands `Omni Desktop where|rules|edit|undo|redo|move|menu|menuclose|orbstyle` (the `Omni Orb` keyword already belongs to the hands' orbs).
- `modules/OmniDesktopOrb.js` (`SERVICES.orb`) draws the orb while sitting (`omni:dome-sit`), follows where the camera looks until the ring opens, taps are handled in the capture phase and marked `e.omniClaimed`; `OmniAtrium._onUp` skips claimed taps (before this, a tap on the orb also triggered Take Me There and stood you up). `ui/OmniOrbMenu.js` is the ring of page buttons.
- Programs and Internet are announcements only (V348).
- Tests: `132_desktop`, smoke V347 block (51 checks). Headless only. Note: two older smoke checks pass unconditionally (`dome: anchored...`, `voxel nodes... skipped`): not from this build.
