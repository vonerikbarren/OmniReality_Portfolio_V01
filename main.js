/**
 * main.js — ⟐mniReality entry point
 *
 * Boots the BaseScene, registers all modules across all six phases,
 * wires the UI shell, sound system, and camera controls.
 */

import { SERVICES } from './utils/OmniExtraKinds.js'   // V287
import OmniContext from './systems/OmniContext.js'   // V325: where you are in the ecosystem, and the URL that says so
import OmniLobby from './modules/OmniLobby.js'   // V325: the OmniStarCorp lobby, built from code
import { SPAWN as LOBBY_SPAWN, TARGETS as LOBBY_TARGETS, ROUTE_NODES, ROUTE_EDGES } from './utils/OmniLobbyModel.js'
import { makeGraph } from './utils/OmniRouteModel.js'
import OmniWalk from './systems/OmniWalk.js'   // V326: Take Me There, walking, in places that walk
import OmniTooth from './systems/OmniTooth.js'   // V327: the pad's receiver (OmniTooth, working name)
import { lobbyEmitters } from './utils/OmniToothModel.js'
import OmniReceptionist from './systems/OmniReceptionist.js'   // V328: the conversation, the Guest badge, the local profile
import { localStore, NOTEBOOK_KEY, FEED_KEY, JOURNEY_KEY, DOME_KEY, LABS_KEY, SCENES_KEY, MUSIC_KEY } from './systems/OmniProfileStore.js'
import OmniUpperFloor from './modules/OmniUpperFloor.js'   // V332: the floors above the lobby
import OmniLabAccess from './systems/OmniLabAccess.js'
import OmniDome from './systems/OmniDome.js'
import OmniDomeView from './modules/OmniDomeView.js'
import * as ManagerModel from './utils/OmniManagerModel.js'
import * as AttendantModel from './utils/OmniAttendantModel.js'
import OmniCity from './modules/OmniCity.js'
import OmniOffice from './modules/OmniOffice.js'
import OmniTrails from './modules/OmniTrails.js'
import OmniSummon from './systems/OmniSummon.js'
import OmniDataSky from './modules/OmniDataSky.js'
import OmniQuickActions from './systems/OmniQuickActions.js'
import OmniWorkspaces from './systems/OmniWorkspaces.js'
import OmniAccessBadges from './ui/OmniAccessBadges.js'
import OmniDesktop from './systems/OmniDesktop.js'
import OmniDesktopOrb from './modules/OmniDesktopOrb.js'
import OmniScenes from './systems/OmniScenes.js'
import OmniBgMusic from './systems/OmniBgMusic.js'
import OmniAtrium from './modules/OmniAtrium.js'   // V333: the tower above the lobby
import OmniFade from './systems/OmniFade.js'
import OmniCeo from './systems/OmniCeo.js'
import OmniJourney from './systems/OmniJourney.js'
import OmniFeed from './systems/OmniFeed.js'   // V331: the lobby feed
import OmniNotebook from './systems/OmniNotebook.js'   // V330: the Bomber's Notebook
import OmniPost from './systems/OmniPost.js'   // V329: the lobby's fog, vignette and finish
import OmniPad from './ui/OmniPad.js'
import OmniPhone from './ui/OmniPhone.js'
import OmniGlasses from './systems/OmniGlasses.js'   // V326: the OmniPad shell
import './utils/OmniTypingShield.js'   // V238: first import on purpose, so it is the first key listener on the window (typing areas keep every key)
import gsap              from 'gsap'
import * as THREE        from 'three'
import BaseScene         from './scene/BaseScene.js'

// ── Phase 2 — Root Space ──────────────────────────────────
import OrbitModule       from './modules/OrbitModule.js'
import RootSpace         from './modules/RootSpace.js'
import ParticleField     from './modules/ParticleField.js'
import PortalSpheres     from './modules/PortalSpheres.js'
import OmniPlatform      from './modules/OmniPlatform.js'
import OmniLandingRoom   from './modules/OmniLandingRoom.js'
import { decorOn } from './utils/OmniSceneDecor.js'   // V239: the old decoration shapes are off by default
import OmniPlayerGame    from './systems/OmniPlayerGame.js'
import AccountLoginPanel from './ui/AccountLoginPanel.js'
import AccountLoginCryptx from './modules/AccountLoginCryptx.js'
import AccountProfilePanel from './ui/AccountProfilePanel.js'
import AccountDashboardPanel from './ui/AccountDashboardPanel.js'
import OmniPlayerDashboard from './ui/OmniPlayerDashboard.js'
import OmniUserProfile   from './systems/OmniUserProfile.js'
import OmniUserPanel     from './ui/OmniUserPanel.js'
import NavMapPanel       from './ui/NavMapPanel.js'
import OmniNotifyPanel   from './ui/OmniNotifyPanel.js'
import OmniFloor         from './modules/OmniFloor.js'
import OmniFloorManager  from './modules/OmniFloorManager.js'
import FloorManagerPanel from './ui/FloorManagerPanel.js'
import OmniTargeting     from './modules/OmniTargeting.js'
import OmniTargetingSettingsPanel from './ui/OmniTargetingSettingsPanel.js'
import OmniTrackingNodes from './systems/OmniTrackingNodes.js'
import FloorSettingsPanel from './ui/FloorSettingsPanel.js'
import ToolTipSettingsPanel from './ui/ToolTipSettingsPanel.js'
import TerminalTunnel    from './modules/TerminalTunnel.js'
import VoidBoundary      from './modules/VoidBoundary.js'
import WallpaperSphere   from './modules/WallpaperSphere.js'
import UserSpaceSphere   from './modules/UserSpaceSphere.js'

// ── Phase 3 — UI Shell ────────────────────────────────────
import UI                from './ui/index.js'
import MovementPad       from './ui/MovementPad.js'
import OmniUserCompass   from './ui/OmniUserCompass.js'                      // V188: the userCompass globe (V190: its own draggable panel; class-B overlay, not a window)
import OmniReticle        from './ui/OmniReticle.js'                           // V190: the faint centre HUD reticle (class-B overlay, SVG, no WebGL)
import OmniDocsPanel      from './ui/OmniDocsPanel.js'                         // V190: the in-app user guide (class-A window)
import OmniStarLight      from './ui/OmniStarLight.js'                         // V190: Ctrl/Cmd+K search (class-B overlay)
import OmniDimensionalAxes from './systems/OmniDimensionalAxes.js'
import DimensionalAxesSettingsPanel from './ui/DimensionalAxesSettingsPanel.js'
import OmniAxinatorPanel from './ui/OmniAxinatorPanel.js'
import OmniHandsPanel from './ui/OmniHandsPanel.js'
import { getHandSetting } from './utils/OmniHandsSettings.js'

// ── Phase 4 — Core Systems ────────────────────────────────
import OmniNode          from './systems/OmniNode.js'
import OmniGrab          from './systems/OmniGrab.js'
import ToolTipMenu       from './ui/ToolTipMenu.js'
import OmniInspector     from './systems/OmniInspector.js'
import OmniPresenter     from './systems/OmniPresenter.js'
import OmniGallery       from './systems/OmniGallery.js'
import OmniPocket        from './systems/OmniPocket.js'
import NodeManager       from './systems/NodeManager.js'
import EventTestIndicators from './systems/EventTestIndicators.js'
import PocketCubes       from './systems/PocketCubes.js'

// ── Phase 5 — Data Layer ──────────────────────────────────
import NodeLoader        from './data/NodeLoader.js'

// ── Phase 6 — Portfolio ───────────────────────────────────
// Portfolio2D removed — the sphere-spawn approach (24 spheres × 4 zones
// each, with per-frame raycasting/billboarding in update()) was too
// expensive on FPS/memory. Rebuilding the ⟐Portfolio button flow from
// scratch with a different approach.
import Portfolio3D       from './modules/Portfolio3D.js'
import PortfolioXD       from './modules/PortfolioXD.js'

// ── Sound ─────────────────────────────────────────────────
import SoundManager      from './utils/SoundManager.js'
import MiniMap           from './ui/MiniMap.js'
import MiniMapSettingsPanel from './ui/MiniMapSettingsPanel.js'
import TreeView          from './ui/TreeView.js'
import RadialMenu from './ui/RadialMenu.js'
import OmniDraw          from './ui/OmniDraw.js'
import OmniDrawModePicker from './ui/OmniDrawModePicker.js'
import OmniDrawDynamic   from './ui/OmniDrawDynamic.js'
import OmniJsonifier     from './ui/OmniJsonifier.js'
import SectionCarousel   from './modules/SectionCarousel.js'
import OmniChat          from './ui/OmniChat.js'
import OmniKeyboardShortcutsPanel from './ui/OmniKeyboardShortcutsPanel.js'
import TerminalSettingsPanel from './ui/TerminalSettingsPanel.js'
import OmniLogEditorPanel from './ui/OmniLogEditorPanel.js'
import OmniRealityGridSelector from './systems/OmniRealityGridSelector.js'
import OmniRealityGridSelectorPanel from './ui/OmniRealityGridSelectorPanel.js'
import OmniMeter from './ui/OmniMeter.js'
import OmniOrbitRelease from './systems/OmniOrbitRelease.js'
import OmniSideTargeting from './systems/OmniSideTargeting.js'   // V207: Z / L / R targeting
import OmniTargetSidePanel from './ui/OmniTargetSidePanel.js'   // V227: the Left / Centre / Right switch that shows while something is targeted
import OmniRealityGridPointSelector from './systems/OmniRealityGridPointSelector.js'
import OmniRealityGridPointSelectorPanel from './ui/OmniRealityGridPointSelectorPanel.js'
import OmniPointing from './systems/OmniPointing.js'
import OmniBotProgram from './systems/OmniBotProgram.js'
import OmniProgramPanel from './ui/OmniProgramPanel.js'
import OmniCommandTerminalPanel from './ui/OmniCommandTerminalPanel.js'
import OmniEmotionParticles from './modules/OmniEmotionParticles.js'
import Dev_FPS_Exp_ListOfEmotions from './ui/Dev_FPS_Exp_ListOfEmotions.js'
import TestCallStackPanel from './ui/TestCallStackPanel.js'
import { registerOmniCommandTerminalCommands } from './systems/OmniCommandTerminalCommands.js'
import OmniTranslator from './ui/OmniTranslator.js'
import { getAllJsonifiers } from './utils/JsonifierRegistry.js'
import OmniCommunicationPanel from './ui/OmniCommunicationPanel.js'
import OmniCellPanel     from './ui/OmniCellPanel.js'
import OmniDrawCell      from './ui/OmniDrawCell.js'
import OmniDrawBehavior  from './ui/OmniDrawBehavior.js'
import OmniNodeBehavior  from './systems/OmniNodeBehavior.js'
import OmniHandAmmo      from './systems/OmniHandAmmo.js'
import OmniFlowFire      from './systems/OmniFlowFire.js'
import OmniPayloadPanel  from './ui/OmniPayloadPanel.js'
import AdminPanel        from './ui/AdminPanel.js'
import OmniExpression    from './ui/OmniExpression.js'
import OmniExpressionInspector from './ui/OmniExpressionInspector.js'
import OmniKeys          from './ui/OmniKeys.js'
import OmniKeysInspector from './ui/OmniKeysInspector.js'
import OmniQuickLauncher from './ui/OmniQuickLauncher.js'
import OmniKeyCryptxReveal from './ui/OmniKeyCryptxReveal.js'
import OmniSelector      from './ui/OmniSelector.js'
import OmniSelectorInspector from './ui/OmniSelectorInspector.js'
import OmniEdgeInspector from './ui/OmniEdgeInspector.js'
import OmniChronos from './ui/OmniChronos.js'
import ChronosFloorClock from './modules/ChronosFloorClock.js'
import OmniTimelinePlayer from './systems/OmniTimelinePlayer.js'
import CameraTravelSettingsPanel from './ui/CameraTravelSettingsPanel.js'
import OmniStructurePanel from './ui/OmniStructurePanel.js'
import ChronosRealityNode from './modules/ChronosRealityNode.js'
import StateTransitionParticles from './modules/StateTransitionParticles.js'
import OmniInternalPanel from './ui/OmniInternalPanel.js'
import OmniProgramEditorPanel from './ui/OmniProgramEditorPanel.js'
import PanelControl from './ui/PanelControl.js'
import OmniInspection from './ui/OmniInspection.js'
import OmniInspectionHUD from './ui/OmniInspectionHUD.js'
import IndexedPanel from './ui/IndexedPanel.js'
import ParticleSettingsPanel from './ui/ParticleSettingsPanel.js'
import WallpaperSettingsPanel from './ui/WallpaperSettingsPanel.js'
import OmniBrowser from './ui/OmniBrowser.js'
import OmniBrowserProperties from './ui/OmniBrowserProperties.js'
import OmniBrowserSpace from './modules/OmniBrowserSpace.js'
import OmniBrowserSpacePanel from './ui/OmniBrowserSpacePanel.js'
import OmniMixerPanel from './ui/OmniMixerPanel.js'
// V234: OrbiterVisual (the V1 placeholder for ⦿) is retired: ⦿ Orb-it now opens the hand's orb (ui/OrbNode.js)
import OmniExpressionVideoPlayer from './ui/OmniExpressionVideoPlayer.js'
import OmniExpressionator from './modules/OmniExpressionator.js'
import OmniExpressionatorPanel from './ui/OmniExpressionatorPanel.js'
import UserTimePanel from './ui/UserTimePanel.js'
import WindowInspectorTool from './ui/WindowInspectorTool.js'
import OmniStartHUD      from './ui/OmniStartHUD.js'
import * as ThemeManager from './ui/ThemeManager.js'
import InputMonitorPanel from './ui/InputMonitorPanel.js'
import CameraMovementOptionsPanel from './ui/CameraMovementOptionsPanel.js'
import OmniSystemCreatorPanel from './ui/OmniSystemCreatorPanel.js'
import ComingSoonPanel from './ui/ComingSoonPanel.js'
import OmniStoreScene from './systems/OmniStoreScene.js'
import OmniStoreNodes from './systems/OmniStoreNodes.js'                    // V183: StoreItemNode / OmniValueNode runtime (live refresh, pin, conversion labels)
import OmniPathNodes from './systems/OmniPathNodes.js'                      // V191: OmniPathNode runtime (path lines, link recording, genealogy build)
import OmniFloorPanels from './systems/OmniFloorPanels.js'                  // V191: floorPanelNode runtime (Tetris pieces on the floor grid, face media)
import OmniNodeOrderPanel from './ui/OmniNodeOrderPanel.js'                 // V191: ⟐OmniNodeOrder (class-A window)
import FloorNodeMakerSettingsPanel from './ui/FloorNodeMakerSettingsPanel.js'   // V191: ⟐FloorNodeMakerSettings (user settings, Admin slot 20)
import OmniExchangeRadial from './ui/OmniExchangeRadial.js'
import OmniWalletPanel from './ui/OmniWalletPanel.js'
import OmniValuePanel from './ui/OmniValuePanel.js'                      // V181: standalone OmniValue panel (component of OmniTalent)
import OmniStoreSettingsPanel from './ui/OmniStoreSettingsPanel.js'          // V177 user settings (Admin slot 19)
import DevOmniStoreSettingsPanel from './ui/DevOmniStoreSettingsPanel.js'    // V177 DEV ONLY (Developer slot 6)
import DevClaudeCheckPanel from './ui/DevClaudeCheckPanel.js'                // V184 DEV ONLY (Developer slot 7): what Claude wants checked + a way to answer back
import { openGateForm } from './ui/OmniGateForm.js'                    // V276: the OmniPassKeyRing form (glass panel, mid-fall)
import { loadGateSettings } from './utils/OmniGateSettings.js'          // V276
import DevBeatPanel from './ui/DevBeatPanel.js'   // V345 DEV ONLY (Developer slot 9): finds a song's BPM and first beat
import DevOmniStarIntroSettingsPanel from './ui/DevOmniStarIntroSettingsPanel.js'  // V190 DEV ONLY (Developer slot 8): boot / intro colours, texture, star + shooting-star settings



// ─────────────────────────────────────────────────────────
// Everything runs inside an async IIFE so we can await Sound.load()
// ─────────────────────────────────────────────────────────

;(async () => {
  window.__omniBoot?.stage?.(1)   // V320: every file has arrived and been read (boot/OmniBootMeter.js)

  // ── Sound ─────────────────────────────────────────────────
  // Must be created and loaded BEFORE `new BaseScene(...)` — its
  // context object is frozen at construction time, so Sound has to be
  // passed in as a constructor argument to end up inside it. Anything
  // reading ctx.Sound afterward would silently get undefined otherwise.
  const Sound = new SoundManager(
    {
      sounds: {
        click: './assets/sounds/click.wav',
        open:  './assets/sounds/open.wav',
        close: './assets/sounds/close.wav',
      }
    }
  )
  await Sound.load()

  // ── Base scene ──────────────────────────────────────────
  const base = new BaseScene('#omni-canvas', Sound)

  // ── Phase 2 modules ─────────────────────────────────────
  // V325: the ecosystem context (and its URL). The lobby is the default landing; ?lobby=off or localStorage 'omni:lobby'='off' brings back the old empty landing (the lab).
  const omniContext = new OmniContext(); SERVICES.context = omniContext
  const lobbyLanding = omniContext.initialId() === 'lobby'
  const orbitMod = base.addModule(new OrbitModule(base.context))
  SERVICES.orbit = orbitMod   // V287: systems that move the camera themselves (LogicalExpression, MultiVideo keys) pause and restore the orbit controls through this
                   base.addModule(new RootSpace(base.context))
                   base.addModule(new ParticleField(base.context))
                   if (decorOn('portalSpheres')) base.addModule(new PortalSpheres(base.context))
                   base.addModule(new OmniPlatform(base.context))
                   const omniLobby = base.addModule(new OmniLobby(base.context, { visible: lobbyLanding })); SERVICES.lobby = omniLobby   // V325
                   SERVICES.tooth = base.addModule(new OmniTooth(base.context, { emitters: lobbyEmitters(LOBBY_TARGETS).filter(e => !(omniContext.guestOnly && (e.id.startsWith('elevator') || e.id === 'citydoor'))), active: () => ['lobby', 'workstation', 'ceo', 'omnicity'].includes(SERVICES.context?.get()?.id),
                     audio: () => { try { const C = window.AudioContext || window.webkitAudioContext; return C ? new C() : null } catch (_) { return null } },
                     vibrate: (p) => { try { navigator.vibrate && navigator.vibrate(p) } catch (_) { /* no vibration */ } } }))   // V327
                   window.addEventListener('omni:lobby-target', (e) => SERVICES.tooth && SERVICES.tooth.setLocked(e.detail && e.detail.id))
                   SERVICES.reception = base.addModule(new OmniReceptionist(base.context, { store: localStore(), now: () => Date.now(), tooth: () => SERVICES.tooth, lobby: () => SERVICES.lobby, face: () => SERVICES.lobby, ring: (o) => openGateForm(o) }))   // V328, V329 (the key ring)
                   SERVICES.fade = new OmniFade(window)   // V332
                   SERVICES.ceo = base.addModule(new OmniCeo(base.context, { name: () => SERVICES.reception?.get().name || '', met: () => !!SERVICES.journey?.has('ceo'), face: () => SERVICES.floor }))
                   SERVICES.journey = base.addModule(new OmniJourney(base.context, { store: localStore(undefined, JOURNEY_KEY), context: () => omniContext, fade: () => SERVICES.fade, level: () => SERVICES.tooth?.level || 0, floor: () => SERVICES.placeNow?.(), atrium: () => SERVICES.atrium, ceo: () => SERVICES.ceo }))
                   SERVICES.placeNow = () => (SERVICES.city?.visible ? SERVICES.city : SERVICES.atrium?.visible ? SERVICES.atrium : (SERVICES.floor?.visible && SERVICES.floor.id ? SERVICES.floor : SERVICES.lobby))   // V333: the module that draws the place you are in
                   SERVICES.labAccess = base.addModule(new OmniLabAccess(base.context, { store: localStore(undefined, LABS_KEY) }))
                   window.addEventListener('omni:disconnect-request', () => { const r = SERVICES.journey?.disconnect(); if (r && r.ok === false) window.dispatchEvent(new CustomEvent('omni:walk-refused', { detail: { error: r.error } })) })
                   SERVICES.dome = base.addModule(new OmniDome(base.context, { store: localStore(undefined, DOME_KEY) }))
                   SERVICES.domeView = base.addModule(new OmniDomeView(base.context))
                   SERVICES.bgmusic = base.addModule(new OmniBgMusic(base.context, { store: localStore(undefined, MUSIC_KEY), services: SERVICES }))
                   SERVICES.scenes = base.addModule(new OmniScenes(base.context, { store: localStore(undefined, SCENES_KEY), services: SERVICES }))
                   SERVICES.manager = base.addModule(new OmniCeo(base.context, { model: ManagerModel, place: 'workstation', event: 'omni:manager-action', name: () => SERVICES.reception?.get().name || '' }))
                   SERVICES.attendant = base.addModule(new OmniCeo(base.context, { model: AttendantModel, place: 'workstation', event: 'omni:attendant-action', name: () => SERVICES.reception?.get().name || '' }))
                   window.addEventListener('omni:manager-action', (e) => { const a = e.detail && e.detail.action; if (a === 'walk:desk') SERVICES.atrium?.go('mydesk'); else if (a === 'carry:on' || a === 'carry:off') SERVICES.dome?.setCarryOn(a === 'carry:on') })
                   SERVICES.city = base.addModule(new OmniCity(base.context))
                   SERVICES.office = base.addModule(new OmniOffice(base.context))
                   SERVICES.trails = base.addModule(new OmniTrails(base.context))
                   SERVICES.summon = base.addModule(new OmniSummon(base.context, { services: SERVICES }))
                   SERVICES.datasky = base.addModule(new OmniDataSky(base.context))
                   SERVICES.quick = base.addModule(new OmniQuickActions(base.context, { services: SERVICES }))
                   SERVICES.desktop = base.addModule(new OmniDesktop(base.context, { store: localStore(undefined, 'omni:orb-v1'), services: SERVICES }))   // V347: edit mode, undo, orb style
                   SERVICES.orb = base.addModule(new OmniDesktopOrb(base.context))   // V347: the desktop orb (the start menu)
                   SERVICES.access = base.addModule(new OmniAccessBadges(base.context, { services: SERVICES }))   // V346: the Access tab on every Hand
                   SERVICES.workspaces = base.addModule(new OmniWorkspaces(base.context, { store: localStore(undefined, 'omni:workspaces-v1'), services: SERVICES }))
                   SERVICES.glasses = base.addModule(new OmniGlasses(base.context))
                   SERVICES.atrium = base.addModule(new OmniAtrium(base.context, { next: (id) => SERVICES.journey?.next(id) }))
                   SERVICES.floor = base.addModule(new OmniUpperFloor(base.context, { next: (id) => SERVICES.journey?.next(id) }))
                   omniContext.gate = (id) => ((id === 'workstation' || id === 'ceo') && (SERVICES.tooth?.level || 0) < 2 ? 'The floors above need a Member badge: upgrade at Reception or on the ID tab' : id === 'omnicity' && (SERVICES.tooth?.level || 0) < 1 ? 'The street needs a Guest badge: get one from the receptionist' : true)
                   SERVICES.feed = base.addModule(new OmniFeed(base.context, { store: localStore(undefined, FEED_KEY), now: () => Date.now() }))   // V331
                   SERVICES.notebook = base.addModule(new OmniNotebook(base.context, { store: localStore(undefined, NOTEBOOK_KEY), now: () => Date.now(), reception: () => SERVICES.reception }))   // V330
                   SERVICES.post = base.addModule(new OmniPost(base.context, { base, active: () => ['lobby', 'workstation', 'ceo'].includes(SERVICES.context?.get()?.id) }))   // V329, V332 (the floors too)
                   SERVICES.walk = base.addModule(new OmniWalk(base.context, { graph: makeGraph(ROUTE_NODES, ROUTE_EDGES), targets: LOBBY_TARGETS, gatesOpen: () => (SERVICES.tooth ? SERVICES.tooth.level : 0) >= 1, orbit: () => SERVICES.orbit, element: base.context.renderer && base.context.renderer.domElement }))   // V326/V328: the Guest badge opens the gates for walking
                   const omniLandingRoom = decorOn('landingRoom') ? base.addModule(new OmniLandingRoom(base.context)) : { nodes: [], getNode: () => null }   // V239: no shapes; the NavMap just has no rooms to list
                   base.addModule(new NavMapPanel(base.context, omniLandingRoom, '⟐NavMap'))
                   base.addModule(new OmniNotifyPanel(base.context))
                   base.addModule(new OmniFloor(base.context))
                   const omniFloorManager = new OmniFloorManager(base.context)
                   base.addModule(omniFloorManager)
                   base.addModule(new FloorManagerPanel(omniFloorManager))
                   SERVICES.targeting = base.addModule(new OmniTargeting(base.context))   // V326: the lobby locks it onto the receptionist
                   base.addModule(new OmniTargetingSettingsPanel(base.context))
                   if (decorOn('trackingNodes')) base.addModule(new OmniTrackingNodes(base.context))
                   base.addModule(new FloorSettingsPanel(base.context))
                   base.addModule(new ToolTipSettingsPanel())
                   base.addModule(new TerminalTunnel(base.context))
                   base.addModule(new VoidBoundary(base.context))
                   base.addModule(new WallpaperSphere(base.context))
                   base.addModule(new UserSpaceSphere(base.context))

  // ── Phase 4 — Core systems ───────────────────────────────
  const nodeManager   = new NodeManager(base.context)
  const omniNode      = new OmniNode(base.context)
  const omniInspector = new OmniInspector(base.context)
  const omniPresenter = new OmniPresenter(base.context)
  const omniGallery   = new OmniGallery(base.context)
  const omniPocket    = new OmniPocket(base.context)
  const nodeLoader    = new NodeLoader(base.context)

  nodeManager.setOrbitModule(orbitMod)

  base.addModule(nodeManager)
  base.addModule(omniNode)
  const omniGrab = base.addModule(new OmniGrab(base.context, omniNode))
  const toolTipMenu = base.addModule(new ToolTipMenu(base.context, omniNode, omniGrab))
  base.addModule(omniInspector)
  base.addModule(omniPresenter)
  base.addModule(omniGallery)
  base.addModule(omniPocket)
  base.addModule(nodeLoader)
  base.addModule(new EventTestIndicators(base.context))
  base.addModule(new PocketCubes(base.context))

  // ── Phase 6 — Portfolio (deferred — spawn on nav-select) ─
  base.addModule(new Portfolio3D(base.context))
  base.addModule(new PortfolioXD(base.context))

  // ── Phase 3 — UI shell ───────────────────────────────────
  // V170: base.addModule() calls init() itself — the old manual `ui.init()` before it ran the whole shell twice
  // (two GlobalBars, Docks, Hands, Drawers, Panels, PanelTrays). Same for the pad / MiniMap / TreeView / RadialMenu below.
  const ui = new UI(base.context)
  base.addModule(ui)

  // ── Movement pad ─────────────────────────────────────────
  const movementPad = new MovementPad(base.context)
  base.addModule(movementPad)
  movementPad.setVisible('lh', false)
  movementPad.setVisible('rh', false)

  // ── V188 userCompass — the small clear spinning globe; V190: a small floating panel of its own, draggable, position remembered ──
  base.addModule(new OmniUserCompass(base.context))
  // ── V191 OmniDock_Realities (wireframe geometry strip above the Dock, its window + settings) and OmniState_StrictAlign (the ` key) ──
  const { addV191Modules } = await import('./ui/OmniV191Modules.js')
  addV191Modules(base, omniNode)
  // ── V192 TerminalShellTunnel nodes (several in-scene terminals; the Terminal button switches them all together) ──
  const { addTerminalModules } = await import('./ui/OmniTerminalModules.js')
  addTerminalModules(base, omniNode)
  // ── V219 Omni command language + virtual file system (OmniTerminal) ──
  const { default: OmniFileSystem } = await import('./systems/OmniFileSystem.js')
  base.addModule(new OmniFileSystem(base.context))

  // ── V192 TimeData ruler (vertical 00:00..24:00 ruler + week / month / year / decade lines; ⟐Times slot, Admin settings) ──
  const { addTimeDataRulerModules } = await import('./ui/OmniTimeDataRulerModules.js')
  addTimeDataRulerModules(base)
  // ── V194 OmniSound: audio listener from the camera, positional voices, auto-start rules, play / stop requests (engine: systems/OmniSoundEngine.js) ──
  const { default: OmniSoundScene } = await import('./systems/OmniSoundScene.js')
  base.addModule(new OmniSoundScene(base.context, omniNode))
  // ── V194 SoundNode kind + ⟐SoundNodeSettings + the Enable sound prompt (the audio engine / particles / viewers are added by their own blocks) ──
  const { addSoundModules } = await import('./ui/OmniSoundModules.js')
  addSoundModules(base, omniNode)
  // ── V194 sound particles (a THREE.Points cloud per sound node) + the ⟐SoundViewer and ⟐SoundParticleViewer windows ──
  const { addSoundVizModules } = await import('./ui/OmniSoundVizModules.js')
  await addSoundVizModules(base, omniNode)
  // ── V195 Expression INPUT: Cmd/Ctrl+K typing mode, live instrument (bus -> polyphonic notes), Web MIDI in, ⟐OmniExpressionTypingSettings ──
  const { addExpressionInputModules } = await import('./ui/OmniExpressionInputModules.js')
  addExpressionInputModules(base, omniNode)
  // ── V195 OmniExpression panel (keyboard, 4 quadrants when maximized, Split / Join), OmniBeatPad 4x4 and the quadrant contents keysL / keysR / mixer / beatpad ──
  const { addExpressionPanelModules } = await import('./ui/OmniExpressionPanelModules.js')
  await addExpressionPanelModules(base, omniNode)
  // ── V195 OmniDJ: quadrant content 'dj' (6 circles, grid organizer, decks) + the ⟐OmniDJ window ──
  const { addDJModules } = await import('./ui/OmniDJModules.js')
  addDJModules(base)
  // ── V195 MusicNode kind + step sequencer (transport, record) + the ⟐OmniSequencer window and the 'sequencer' quadrant content ──
  const { addMusicModules } = await import('./ui/OmniMusicModules.js')
  addMusicModules(base, omniNode)
  // ── V198 SongNode core: the song player (arrangement transport, lookahead scheduler, lane buses, master limiter, send FX) ──
  const { addSongCoreModules } = await import('./ui/OmniSongCoreModules.js')
  addSongCoreModules(base, omniNode)
  // ── V198 SongNode kind + the ⟐OmniSong timeline window and the 'song' quadrant content ──
  const { addSongModules } = await import('./ui/OmniSongModules.js')
  addSongModules(base, omniNode)
  // ── V201 OmniMusicMixNode kind + the ⟐OmniMix mixing desk window and the 'mix' quadrant content ──
  const { addMixModules } = await import('./ui/OmniMixModules.js')
  addMixModules(base, omniNode)
  const { addDocModules } = await import('./ui/OmniDocModules.js')   // V203: DocNode — documents inside the space
  addDocModules(base, omniNode)
  const { addPolyModules } = await import('./ui/OmniPolyModules.js')   // V204: PolyNode — multi-face solids, every face its own content
  addPolyModules(base, omniNode)
  const { addVoxelModules } = await import('./ui/OmniVoxelModules.js')   // V210: voxel rooms, points, lines and routes (the grid OmniSense stands on)
  addVoxelModules(base, omniNode, () => orbitMod.controls)   // V214: the avatar's follow camera moves the orbit target
  const { addScanModules } = await import('./ui/OmniScanModules.js')   // V212: OmniScan, what is in the middle circle
  addScanModules(base, omniNode)
  const { addVibrationModules } = await import('./ui/OmniVibrationModules.js')   // V216: OmniVibration, looped rhythmic motion for you and for nodes
  addVibrationModules(base, omniNode, () => orbitMod.controls)
  const { addIDEModules } = await import('./ui/OmniIDEModules.js')   // V222: OmniIDE, a place to work with .omni code in the space
  addIDEModules(base, omniNode)
  const { addAcquisitionerModules } = await import('./ui/OmniAcquisitionerModules.js')   // V223: OmniCommunication (Receive / Route) + the OmniNodeAcquisitioner panel
  addAcquisitionerModules(base, omniNode)
  const { addRemixModules } = await import('./ui/OmniRemixModules.js')   // V226: Omni Remix — random combinations on the nodes in the scene
  addRemixModules(base, omniNode)
  const { addDimensionsModules } = await import('./ui/OmniDimensionsModules.js')   // V217: axioms (OmniHand) + perspectives (ConsciousHand), dimensional nodes, spaces and planes
  addDimensionsModules(base, omniNode)
  const { default: OmniBoost } = await import('./systems/OmniBoost.js')   // V220: Boost (LH / RH) with layered effects
  base.addModule(new OmniBoost(base.context))
  const { default: OrbNode } = await import('./ui/OrbNode.js')   // V234: one OrbNode per hand, opened by the hand's ⦿ Orb-it cell (the V221 ◉ ORB button is gone)
  for (const h of ['lh', 'rh', 'conscious', 'omnihand']) base.addModule(new OrbNode(h))
  const { default: OmniNotifyOfHands } = await import('./ui/OmniNotifyOfHands.js')   // V235: each hand's own small circle notify panel
  for (const h of ['lh', 'rh', 'conscious', 'omnihand']) base.addModule(new OmniNotifyOfHands(h))
  const { default: OmniOrbNodes } = await import('./systems/OmniOrbNodes.js')   // V234: orbs summoned into the scene
  base.addModule(new OmniOrbNodes(base.context, omniNode))
  const { addNoteModules } = await import('./ui/OmniNoteModules.js')   // V213: OmniNote, the rich-text note node
  addNoteModules(base, omniNode)
  // ── V198 Audio library: import any sound file the browser can decode (IndexedDB, utils/OmniAudioAssets.js) + the ⟐OmniAudioLibrary window ──
  const { addAudioModules } = await import('./ui/OmniAudioModules.js')
  addAudioModules(base, omniNode)
  // ── V190 centre reticle (decoration, pointer-events:none), Docs window, OmniStarLight search ──
  base.addModule(new OmniReticle(base.context))
  base.addModule(new OmniDocsPanel())
  base.addModule(new OmniStarLight(base.context))

  // ── Dimensional axes (◬ Conscious Hand / ⟐ OmniHand) ─────
  // The two top hands' pads drive these instead of the camera.
  // V163 ⟐OmniHands settings panel — registered BEFORE the axes so it catches their
  // initial omni:dimension-state announcements for its position readout.
  base.addModule(new OmniHandsPanel())
  // V168: ⟐Payload (the RightHand's created ammo) — opened from the RH radial page ⟐1.
  base.addModule(new OmniPayloadPanel())
  const omniDimensionalAxes = base.addModule(new OmniDimensionalAxes(base.context))
  movementPad.setDimensionalAxes(omniDimensionalAxes)
  base.addModule(new DimensionalAxesSettingsPanel())
  // V160: the axes system owns one OmniAxinator ("main" channel, systems/
  // OmniAxinator.js); this panel reaches it through omni:axinator-* events, the
  // same bridge pattern as the settings panel above.
  base.addModule(new OmniAxinatorPanel())

  // V163 ⟐OmniHands "Show pad on start": opened once, after the axes system exists so a
  // top hand's tunnel follows its pad. Default false for all four (unchanged behaviour).
  ;['lh', 'rh', 'conscious', 'omnihand'].forEach(hand => {
    if (getHandSetting(hand, 'padOnStart')) {
      window.dispatchEvent(new CustomEvent('omni:pad-toggle', { detail: { hand, visible: true } }))
    }
  })

  // Input Monitor — real panel now, accessible from Admin Settings
  const inputMonitorPanel = new InputMonitorPanel(base.context, orbitMod, movementPad)
  base.addModule(inputMonitorPanel)

  // Camera Movement Options — real panel, accessible from Admin Settings
  const cameraMovementOptionsPanel = new CameraMovementOptionsPanel(base.context, orbitMod)
  base.addModule(cameraMovementOptionsPanel)

  // ── OmniSystem ────────────────────────────────────────────
  const omniExpressionator = new OmniExpressionator(base.context)
  base.addModule(omniExpressionator)

  const omniSystemCreatorPanel = new OmniSystemCreatorPanel(base.context, nodeLoader, omniExpressionator)
  base.addModule(omniSystemCreatorPanel)

  // ── OmniPlayer ────────────────────────────────────────────
  const omniPlayerGame = base.addModule(new OmniPlayerGame())
  const accountLoginCryptx = base.addModule(new AccountLoginCryptx(base.context))
  base.addModule(new AccountLoginPanel(accountLoginCryptx))
  base.addModule(new AccountProfilePanel(base.context, omniPlayerGame))
  base.addModule(new AccountDashboardPanel())
  base.addModule(new OmniPlayerDashboard(base.context, omniPlayerGame))
  omniPocket.setPlayerGame(omniPlayerGame)   // real inventory wiring, per "OmniPocket will be simply inventory for this"
  omniExpressionator.play('playerAura', { color: omniPlayerGame.getCurrentVisorColor() })   // small, always-in-front, reacts live to emotional-state events

  const omniUserProfile = base.addModule(new OmniUserProfile())
  base.addModule(new OmniUserPanel(base.context, omniUserProfile))

  const omniSystemAnimatorPanel = new ComingSoonPanel(base.context, {
    navItem: '⟐OmniSystemAnimator', title: '⟐OmniSystem Animator', winId: 'sysanimator',
    note: 'Whole-system animation — separate from any one node\'s own animate toggle in OmniSystemCreator. Designed, not built yet.',
  })
  base.addModule(omniSystemAnimatorPanel)

  const omniSystemDimensionalizerPanel = new ComingSoonPanel(base.context, {
    navItem: '⟐OmniSystemDimensionalizer', title: '⟐OmniSystem Dimensionalizer', winId: 'sysdimensionalizer',
  })
  base.addModule(omniSystemDimensionalizerPanel)

  const omniSystemSettingsPanel = new ComingSoonPanel(base.context, {
    navItem: '⟐OmniSystemSettings', title: '⟐OmniSystem Settings', winId: 'syssettings',
  })
  base.addModule(omniSystemSettingsPanel)

  // ── Orbit ↔ WASD handoff ─────────────────────────────────
  // Tracks every held direction key — only re-enables orbit
  // when ALL directions (including R/F) are fully released.
  const _heldDirections = new Set()

  // Whether a node-selected rotation pivot is currently active — while
  // true, _syncOrbitTarget below skips its own "4 units in front of
  // camera" reset, so releasing WASD after selecting something doesn't
  // silently snap the orbit target away from what was just selected.
  let _hasSelectedPivot = false
  window.addEventListener('omni:orbit-target-set', (e) => {
    _hasSelectedPivot = true
    orbitMod.controls.target.set(e.detail.x, e.detail.y, e.detail.z)
    orbitMod.controls.update()
  })
  // V160: OmniAxinator's TakeMeThere parks the camera ~500 units from a node but
  // OrbitControls.maxDistance is 80, so the next controls.update() would clamp it
  // back toward the target. The axinator announces the distance it needs.
  window.addEventListener('omni:orbit-max-distance-set', (e) => {
    const d = Number(e.detail?.distance)
    if (Number.isFinite(d) && d >= 80) orbitMod.controls.maxDistance = d
  })
  window.addEventListener('omni:node-deselected', () => {
    _hasSelectedPivot = false
    // Real fix: deselecting a node previously only cleared this flag
    // and left the actual pivot stale — pointing at wherever it was
    // last set, disconnected from wherever the camera has since
    // moved to (especially after Take Me There, which moves the
    // camera without ever touching this pivot itself). Immediately
    // recomputing here, rather than waiting for a WASD/RF release
    // that may never come, is the real fix for the reported snap to
    // a stale or seemingly random point on the next orbit drag.
    _syncOrbitTarget()
  })

  const _syncOrbitTarget = () => {
    if (_hasSelectedPivot) return
    const cam = base.camera
    const forward = new THREE.Vector3()
    cam.getWorldDirection(forward)
    orbitMod.controls.target.copy(
      cam.position.clone().add(forward.multiplyScalar(4))
    )
    orbitMod.controls.update()
  }

  // V190: systems/OmniOrbitRelease.js asks (click on empty space / Escape) to let go of the orbit target:
  // drop the locked pivot, restore OrbitControls' default reach, aim the pivot just ahead of the camera and
  // leave free-fly (WASD) exactly as it is before anything was targeted.
  window.addEventListener('omni:orbit-release-request', (e) => {
    _hasSelectedPivot = false
    if (orbitMod.controls) orbitMod.controls.maxDistance = 80   // OrbitModule's own default (the axinator may have raised it)
    _syncOrbitTarget()
    window.dispatchEvent(new CustomEvent('omni:orbit-released', { detail: { reason: e.detail?.reason ?? 'request' } }))
  })

  // after ui.init() inside the async IIFE
  const miniMap = new MiniMap(base.context)
  base.addModule(miniMap)
  base.addModule(new MiniMapSettingsPanel())

  const treeView = new TreeView(base.context)
  base.addModule(treeView)

  const radialMenu = new RadialMenu(base.context)
  base.addModule(radialMenu)

  const omniDraw = new OmniDraw(base.context)
  base.addModule(omniDraw)
  const omniDrawModePicker = base.addModule(new OmniDrawModePicker())
  base.addModule(new OmniDrawDynamic(base.context))
  const omniJsonifier = base.addModule(new OmniJsonifier(base.context, omniNode))
  base.addModule(new SectionCarousel(base.context, omniNode, { sectionId: 'about-me', navLabel: 'About-Me' }))
  base.addModule(new OmniChat(base.context))
  base.addModule(new OmniKeyboardShortcutsPanel())
  base.addModule(new TerminalSettingsPanel())
  base.addModule(new OmniLogEditorPanel(base.context))
  const omniRealityGridSelector = new OmniRealityGridSelector(base.context)
  base.addModule(omniRealityGridSelector)
  base.addModule(new OmniRealityGridSelectorPanel(omniRealityGridSelector))
  base.addModule(new OmniMeter(base.context))
  base.addModule(new OmniTargetSidePanel(base.context))   // V227
  base.addModule(new OmniSideTargeting(base.context))   // V207: L-Targeting (9 o'clock) / R-Targeting (3 o'clock) / Z (centre)
  base.addModule(new OmniOrbitRelease(base.context, orbitMod))   // V190: click empty space / Escape releases the orbit target
  const omniRealityGridPointSelector = new OmniRealityGridPointSelector(base.context)
  base.addModule(omniRealityGridPointSelector)
  base.addModule(new OmniRealityGridPointSelectorPanel(omniRealityGridPointSelector))
  // OmniMeter(External) / Admin15 — real, new system; not a mode on
  // either grid selector above (see systems/OmniPointing.js's own
  // header comment for why). Needs omniNode only to step aside when
  // the cursor is over a real node mesh, and to issue the real
  // omni:node-create-request "Highlight and Edit" fires.
  const omniPointing = new OmniPointing(base.context, omniNode)
  base.addModule(omniPointing)
  const omniBotProgram = new OmniBotProgram(base.context, omniNode)
  base.addModule(omniBotProgram)
  base.addModule(new OmniProgramPanel(omniBotProgram))
  base.addModule(new OmniCommandTerminalPanel(base.context, omniNode))
  registerOmniCommandTerminalCommands(omniGrab)
  const omniEmotionParticles = new OmniEmotionParticles(base.context)
  base.addModule(omniEmotionParticles)
  base.addModule(new Dev_FPS_Exp_ListOfEmotions(omniEmotionParticles))
  base.addModule(new TestCallStackPanel())
  // V170: the four Hands are built once by UI.init() (ui.hands) — a second set of four here duplicated them.
  const omniTranslator = new OmniTranslator()
  base.addModule(omniTranslator)
  toolTipMenu.setJsonifier(omniJsonifier)
  toolTipMenu.setOmniTranslator(omniTranslator)
  toolTipMenu.setOmniPocket(omniPocket)
  base.addModule(new OmniCommunicationPanel(base.context))
  base.addModule(new OmniCellPanel(base.context))
  base.addModule(new OmniDrawCell(base.context))
  // OmniDraw(BehaviorNode) — the behaviour engine is its own system (works for
  // nodes in BOTH registries: OmniNode's and NodeLoader's); added after OmniNode
  // so its omni:nodes-request is answered. The panel is the creation flow.
  const omniNodeBehavior = base.addModule(new OmniNodeBehavior(base.context))
  // V165: ⟐LogicalHand / ⟐CreativeHand "ammo" — their ✦ Activation fires node behaviours
  // (systems/OmniHandAmmo.js); it talks to the engine through the same omni:node-behavior-set
  // event the Inspector uses and reads current behaviours from the instance.
  const omniHandAmmo = base.addModule(new OmniHandAmmo(base.context))
  omniHandAmmo.setBehaviorEngine?.(omniNodeBehavior)
  // V168: the pads' CENTRE Fire button (flowchart elements / payload display). Target = the V165 resolver.
  const omniFlowFire = base.addModule(new OmniFlowFire(base.context))
  omniFlowFire.setTargetResolver?.(omniHandAmmo)
  base.addModule(new OmniDrawBehavior(base.context))

  const adminPanel = new AdminPanel(base.context)
  base.addModule(adminPanel)

  const particleSettingsPanel = new ParticleSettingsPanel(base.context)
  base.addModule(particleSettingsPanel)

  const wallpaperSettingsPanel = new WallpaperSettingsPanel(base.context)
  base.addModule(wallpaperSettingsPanel)

  const omniBrowserWindows = [1, 2, 3].map(windowId => {
    const instance = new OmniBrowser(base.context, { windowId })
    base.addModule(instance)
    return instance
  })
  const omniBrowserWindow1 = omniBrowserWindows[0]

  const omniBrowserProperties = new OmniBrowserProperties(base.context)
  base.addModule(omniBrowserProperties)

  // Phase 2 of OmniBrowser — see OMNIBROWSER.md. A performance test
  // cube, active from boot like WallpaperSphere/ParticleField, with
  // its own always-visible on-screen controls (iframe toggles + scale
  // slider) rather than a drawer-triggered panel.
  const omniBrowserSpace = new OmniBrowserSpace(base.context)
  base.addModule(omniBrowserSpace)

  const omniBrowserSpacePanel = new OmniBrowserSpacePanel(base.context)
  base.addModule(omniBrowserSpacePanel)

  const omniMixerPanel = new OmniMixerPanel(base.context)
  base.addModule(omniMixerPanel)

  const omniExpression = new OmniExpression(base.context)
  base.addModule(omniExpression)

  const omniExpressionVideoPlayer = new OmniExpressionVideoPlayer(base.context)
  base.addModule(omniExpressionVideoPlayer)

  const omniExpressionatorPanel = new OmniExpressionatorPanel(base.context, omniExpressionator)
  base.addModule(omniExpressionatorPanel)

  const userTimePanel = new UserTimePanel(base.context)
  base.addModule(userTimePanel)

  const windowInspectorTool = new WindowInspectorTool(base.context)
  base.addModule(windowInspectorTool)

  const omniExpressionInspector = new OmniExpressionInspector(base.context)
  base.addModule(omniExpressionInspector)

  const omniKeys = new OmniKeys(base.context)
  base.addModule(omniKeys)

  const omniKeysInspector = new OmniKeysInspector(base.context)
  base.addModule(omniKeysInspector)

  // CryptxMode presentation keyboard — a free-floating ⟐ launcher
  // (radial popup, "⟐Keyboard" entry) opens a genuinely separate,
  // right-edge pull-out keyboard, built for mouse-only control from a
  // TV/classroom presentation setup. See both files' own header
  // comments for the full design.
  base.addModule(new OmniQuickLauncher(base.context))
  base.addModule(new OmniKeyCryptxReveal(base.context))

  const omniSelector = new OmniSelector(base.context)
  base.addModule(omniSelector)

  const omniSelectorInspector = new OmniSelectorInspector(base.context)
  base.addModule(omniSelectorInspector)

  const omniEdgeInspector = new OmniEdgeInspector(base.context)
  base.addModule(omniEdgeInspector)

  const omniChronos = new OmniChronos(base.context)
  base.addModule(omniChronos)
  // V172: the OmniTime player — evaluates the timeline and answers the ribbon's Chronos buttons with the window closed.
  // Added AFTER OmniChronos (whose update() advances Primary Time) so each frame it sees the new playhead.
  base.addModule(new OmniTimelinePlayer(base.context))
  base.addModule(new ChronosFloorClock(base.context))
  base.addModule(new CameraTravelSettingsPanel())
  base.addModule(new OmniStructurePanel(base.context, omniJsonifier))
  base.addModule(new ChronosRealityNode(base.context))
  base.addModule(new StateTransitionParticles(base.context))

  const omniInternalPanel = new OmniInternalPanel(base.context)
  base.addModule(omniInternalPanel)

  base.addModule(new OmniProgramEditorPanel(base.context, omniNode))

  const panelControl = new PanelControl(base.context)
  base.addModule(panelControl)

  const omniInspection = new OmniInspection(base.context)
  base.addModule(omniInspection)

  const omniInspectionHUD = new OmniInspectionHUD(base.context)
  base.addModule(omniInspectionHUD)

  // ── V176 ⟐OmniStore / ⟐OmniValue (SANDBOX): shelf in the scene, radial exchange panel, wallet ──
  // Each is added exactly once (BaseScene.addModule calls init(); the modules also ignore a second init()).
  // Data lives in utils/OmniValueModel.js + utils/OmniStoreModel.js (no init; lazy-loaded from localStorage).
  base.addModule(new OmniStoreScene(base.context))
  base.addModule(new OmniStoreNodes(base.context, omniNode))   // V183: nodes that REPRESENT a store product / value type (ordinary OmniNode nodes with data.nodeKind)
  // V191: OmniPathNode + floorPanelNode (ordinary OmniNode nodes with data.nodeKind) and the two panels that edit them
  const omniPathNodes = base.addModule(new OmniPathNodes(base.context, omniNode))
  const omniFloorPanels = base.addModule(new OmniFloorPanels(base.context, omniNode))
  base.addModule(new OmniNodeOrderPanel(omniPathNodes))
  base.addModule(new FloorNodeMakerSettingsPanel(omniFloorPanels))
  base.addModule(new OmniExchangeRadial())
  base.addModule(new OmniWalletPanel())
  base.addModule(new OmniValuePanel())
  // V177: the convention is <System>Settings (user, Admin) vs Dev<System>Settings (developer + Claude, ⟐Developer group). The user
  // panel does not import the dev panel; each is added once (BaseScene.addModule calls init()).
  base.addModule(new OmniStoreSettingsPanel())
  base.addModule(new DevOmniStoreSettingsPanel())
  base.addModule(new DevClaudeCheckPanel())   // V184: DEV ONLY; added once (addModule calls init()); no ribbon / dock button
  base.addModule(new DevBeatPanel())   // V345: DEV ONLY; added once; Developer slot 9
  base.addModule(new DevOmniStarIntroSettingsPanel())   // V190: DEV ONLY; added once; Developer slot 8

  // ── Spaces: real save-a-coordinate / teleport-there system ──
  // An empty slot saves the current camera position there; a saved
  // slot teleports back to it. Deliberately position-only for now
  // (no rotation/orientation saved) — simplest version that's still
  // genuinely useful; can grow into full domains/sub-realities later,
  // per the containerization notes.
  const SPACES_STORE_KEY = 'omni:spaces:coordinates'
  const loadSpacesData = () => {
    try { return JSON.parse(localStorage.getItem(SPACES_STORE_KEY) ?? '{}') } catch (_) { return {} }
  }
  const saveSpacesData = (data) => {
    try { localStorage.setItem(SPACES_STORE_KEY, JSON.stringify(data)) } catch (_) {}
  }
  let spacesPanelRef = null

  const spacesConfig = {
    id: 'spaces', navLabel: '⟐Spaces', title: '⟐Spaces', prefix: 'Space', iconLabel: '⟐S',
    getSlotLabel: (i) => {
      const data = loadSpacesData()
      const padded = String(i).padStart(2, '0')
      return data[i] ? `Space${padded} ⌖` : `Space${padded}`
    },
    getSlotAction: (i) => () => {
      const data = loadSpacesData()
      if (data[i]) {
        const coord = data[i]
        gsap.to(base.camera.position, { x: coord.x, y: coord.y, z: coord.z, duration: 0.6, ease: 'power2.inOut' })
      } else {
        data[i] = { x: base.camera.position.x, y: base.camera.position.y, z: base.camera.position.z }
        saveSpacesData(data)
        spacesPanelRef?.refresh()
      }
    },
  }

  // ── Indexed panels — one per non-Omni drawer section ─────
  const indexedPanelConfigs = [
    {
      // Real access-level gating ("based on the admin access type")
      // is NOT built here — confirmed directly that no general
      // access-type/role system exists anywhere in this project yet
      // (only CryptX's own, separate, unrelated "tier" concept for
      // password patterns). This is a real, honest gap, not a
      // faked/stubbed check — every dev tool slot is visible to
      // anyone who can open this panel until that real system exists.
      id: 'developer', navLabel: '⟐Developer', title: '⟐Developer', prefix: 'Dev', iconLabel: '⟐D',
      specialSlots: {
        // Real, honest placeholder — confirmed directly that
        // OmniCommandTerminal has no real, openable panel anywhere
        // yet (only its own command-language design doc and the
        // separate TerminalTunnel visual). Labeled, not wired, so
        // this doesn't pretend a working tool sits behind it.
        1: { label: 'OmniCommandTerminal', onClick: () => window.dispatchEvent(new CustomEvent('omni:nav-select', { detail: { item: '⟐OmniCommandTerminal' } })) },
        2: { label: 'OmniProgram', onClick: () => window.dispatchEvent(new CustomEvent('omni:nav-select', { detail: { item: '⟐OmniProgram' } })) },
        3: { label: 'OmniInputMonitor', onClick: () => window.dispatchEvent(new CustomEvent('omni:nav-select', { detail: { item: '⟐OmniInputMonitor' } })) },
        4: { label: 'Dev_FPS_Exp_ListOfEmotions', onClick: () => window.dispatchEvent(new CustomEvent('omni:nav-select', { detail: { item: '⟐Dev_FPS_Exp_ListOfEmotions' } })) },
        5: { label: 'TestCallStack', onClick: () => window.dispatchEvent(new CustomEvent('omni:nav-select', { detail: { item: '⟐TestCallStack' } })) },
        // V177: DEV ONLY (store type records, catalog JSON import/export, perf knobs, notes for Claude, dump state).
        6: { label: 'DevOmniStoreSettings', onClick: () => window.dispatchEvent(new CustomEvent('omni:nav-select', { detail: { item: '⟐DevOmniStoreSettings' } })) },
        // V184: DEV ONLY (the checklist for this version, what Claude is looking for, a message box and a copyable report).
        7: { label: 'DevClaudeCheck', onClick: () => window.dispatchEvent(new CustomEvent('omni:nav-select', { detail: { item: '⟐DevClaudeCheck' } })) },
        // V190: DEV ONLY (intro / boot screen: background colour + texture, star colour + opacity, shooting-star colour, Preview intro).
        8: { label: 'DevOmniStarIntroSettings', onClick: () => window.dispatchEvent(new CustomEvent('omni:nav-select', { detail: { item: '⟐DevOmniStarIntroSettings' } })) },
        // V345: DEV ONLY (find a song's tempo and first beat, copy the playlist line).
        9: { label: 'DevBeat', onClick: () => window.dispatchEvent(new CustomEvent('omni:nav-select', { detail: { item: '⟐DevBeat' } })) },
      },
    },
    {
      id: 'admin', navLabel: '⟐Admin', title: '⟐Admin', prefix: 'Admin', iconLabel: '⟐A',
      specialSlots: {
        1: { label: 'OmniAdminSettings', onClick: () => window.dispatchEvent(new CustomEvent('omni:nav-select', { detail: { item: '⟐mniAdminSettings' } })) },
        2: { label: 'OmniParticleSettings', onClick: () => window.dispatchEvent(new CustomEvent('omni:nav-select', { detail: { item: '⟐OmniParticleSettings' } })) },
        3: { label: 'OmniWallpaperSettings', onClick: () => window.dispatchEvent(new CustomEvent('omni:nav-select', { detail: { item: '⟐OmniWallpaperSettings' } })) },
        4: { label: 'MiniMapSettings', onClick: () => window.dispatchEvent(new CustomEvent('omni:nav-select', { detail: { item: '⟐MiniMapSettings' } })) },
        5: { label: 'OmniCameraMovementOptions', onClick: () => window.dispatchEvent(new CustomEvent('omni:nav-select', { detail: { item: '⟐CameraMovementOptions' } })) },
        6: { label: 'UserTime', onClick: () => window.dispatchEvent(new CustomEvent('omni:nav-select', { detail: { item: '⟐UserTime' } })) },
        7: { label: 'WindowInspector', onClick: () => window.dispatchEvent(new CustomEvent('omni:nav-select', { detail: { item: '⟐WindowInspector' } })) },
        8: { label: 'FloorSettings', onClick: () => window.dispatchEvent(new CustomEvent('omni:nav-select', { detail: { item: '⟐FloorSettings' } })) },
        9: { label: 'ToolTipSettings', onClick: () => window.dispatchEvent(new CustomEvent('omni:nav-select', { detail: { item: '⟐ToolTipSettings' } })) },
        10: {
          label: '⟳ Reset All JSON Data', onClick: () => {
            // Real, missing action, confirmed absent before this —
            // the only prior way to clear a large or problematic
            // tree was manually trashing the root by hand. Clears
            // every real, currently-active Jsonifier instance at
            // once, not just whichever one happens to be open.
            if (!window.confirm('Reset every JSON structure across every section? This cannot be undone.')) return
            getAllJsonifiers().forEach(j => j.clear())
          },
        },
        11: { label: 'TerminalSettings', onClick: () => window.dispatchEvent(new CustomEvent('omni:nav-select', { detail: { item: '⟐TerminalSettings' } })) },
        12: { label: 'OmniRealityGridSelector', onClick: () => window.dispatchEvent(new CustomEvent('omni:nav-select', { detail: { item: '⟐OmniRealityGridSelector' } })) },
        // Label-only rename, per direct request — same OmniMeter onClick
        // target, unchanged (ui/OmniMeter.js itself is untouched).
        13: { label: 'OmniMeter(Internal)', onClick: () => window.dispatchEvent(new CustomEvent('omni:nav-select', { detail: { item: '⟐OmniMeter' } })) },
        14: { label: 'OmniRealityGridPointSelector', onClick: () => window.dispatchEvent(new CustomEvent('omni:nav-select', { detail: { item: '⟐OmniRealityGridPointSelector' } })) },
        // OmniMeter(External) — the real, new OmniPointing/OmniStemming
        // system (systems/OmniPointing.js), not a label-only change.
        // onClick toggles it active/inactive; there's no separate
        // draggable window for this one — the whole feature IS the
        // floor-hover overlay, so "opening" it means switching it on.
        15: { label: 'OmniMeter(External)', onClick: () => window.dispatchEvent(new CustomEvent('omni:nav-select', { detail: { item: '⟐OmniMeterExternal' } })) },
        // FloorManager — moved from slot 15 to slot 16 to make room for
        // OmniMeter(External) above. Same onClick/label, just renumbered.
        16: { label: 'FloorManager', onClick: () => window.dispatchEvent(new CustomEvent('omni:nav-select', { detail: { item: '⟐FloorManager' } })) },
        17: { label: 'DimensionalAxesSettings', onClick: () => window.dispatchEvent(new CustomEvent('omni:nav-select', { detail: { item: '⟐DimensionalAxesSettings' } })) },
        18: { label: 'OmniAxinator', onClick: () => window.dispatchEvent(new CustomEvent('omni:nav-select', { detail: { item: '⟐OmniAxinator' } })) },
        // V177: the USER's store look (colours, backdrop, presets). Its dev twin is ⟐Developer slot 6.
        19: { label: 'OmniStoreSettings', onClick: () => window.dispatchEvent(new CustomEvent('omni:nav-select', { detail: { item: '⟐OmniStoreSettings' } })) },
        // V191: the USER's floor panel maker (Tetris pieces, blueprint grid, media). No Dev twin yet.
        20: { label: 'FloorNodeMakerSettings', onClick: () => window.dispatchEvent(new CustomEvent('omni:nav-select', { detail: { item: '⟐FloorNodeMakerSettings' } })) },
      }
    },
    { id: 'experiences',     navLabel: '⟐Experiences',     title: '⟐Experiences',     prefix: 'Experience',     iconLabel: '⟐E' },
    { id: 'realities',       navLabel: '⟐Realities',       title: '⟐Realities',       prefix: 'Reality',        iconLabel: '⟐R' },
    { id: 'times',           navLabel: '⟐Times',           title: '⟐Times',           prefix: 'Time',           iconLabel: '⟐T' },
    spacesConfig,
    { id: 'governance',      navLabel: '⟐Governance',      title: '⟐Governance',      prefix: 'Governance',     iconLabel: '⟐G' },
    { id: 'intelligence',    navLabel: '⟐Intelligence',    title: '⟐Intelligence',    prefix: 'Intelligence',   iconLabel: '⟐I' },
    { id: 'infrastructures', navLabel: '⟐Infrastructures', title: '⟐Infrastructures', prefix: 'Infrastructure', iconLabel: '⟐N' },
    { id: 'objects',         navLabel: '⟐Objects',         title: '⟐Objects',         prefix: 'Object',         iconLabel: '⟐O' },
    {
      id: 'omnibrowser-wrapper', navLabel: '⟐OmniBrowser', title: '⟐OmniBrowser', prefix: 'Browser', iconLabel: '⟐B',
      specialSlots: {
        1: { label: 'Browser Window', onClick: () => window.dispatchEvent(new CustomEvent('omni:nav-select', { detail: { item: '⟐OmniBrowserWindow' } })) },
        2: { label: 'Browser Properties', onClick: () => window.dispatchEvent(new CustomEvent('omni:nav-select', { detail: { item: '⟐OmniBrowserProperties' } })) },
        3: { label: 'OmniBrowserSpace Settings', onClick: () => window.dispatchEvent(new CustomEvent('omni:nav-select', { detail: { item: '⟐OmniBrowserSpaceSettings' } })) },
      }
    },
    {
      id: 'omniexpression-wrapper', navLabel: '⟐OmniExpression', title: '⟐OmniExpression', prefix: 'Expression', iconLabel: '⟐X',
      specialSlots: {
        1: { label: 'Presenter', onClick: () => window.dispatchEvent(new CustomEvent('omni:nav-select', { detail: { item: '⟐OmniExpressionPresenter' } })) },
        2: { label: 'UserPresenterVideoSettings', onClick: () => window.dispatchEvent(new CustomEvent('omni:nav-select', { detail: { item: '⟐UserPresenterVideoSettings' } })) },
        3: { label: 'OmniExpressionator', onClick: () => window.dispatchEvent(new CustomEvent('omni:nav-select', { detail: { item: '⟐OmniExpressionator' } })) },
      }
    },
    {
      id: 'omnitargeting-wrapper', navLabel: '⟐OmniTargeting', title: '⟐OmniTargeting', prefix: 'Targeting', iconLabel: '⟐Z',
      specialSlots: {
        1: { label: 'OmniTargetingSettings', onClick: () => window.dispatchEvent(new CustomEvent('omni:nav-select', { detail: { item: '⟐OmniTargetingSettings' } })) },
      }
    },
    {
      id: 'omnisense-wrapper', navLabel: '⟐OmniSense', title: '⟐OmniSense', prefix: 'Sense', iconLabel: '⟐S',
      specialSlots: {
        // Category/sub panel for now, per the request — OmniSense's
        // own real interface (the voxel/Excel-scale authoring tool)
        // is designed separately. This slot is the zoom-out experience
        // itself: the floor becoming the wall-map, reversing the
        // original entry.
        1: { label: 'Zoom Out — View Reality Map', onClick: () => window.dispatchEvent(new CustomEvent('omni:omnisense-zoom-out-request')) },
      }
    },
  ]
  indexedPanelConfigs.forEach(cfg => {
    const instance = new IndexedPanel(base.context, cfg)
    base.addModule(instance)
    if (cfg.id === 'spaces') spacesPanelRef = instance
  })

  // ── Right-drawer (NavMenu) leaf panels ───────────────────
  // Rule: if a node has no subpage beneath it, it gets its own panel.
  // A parent WITH children (Account, About, Portfolio, SocialNetworks,
  // OmniChannels) does not get one itself — only its leaf children do.
  // 8 slots each, per explicit request (vs. 20 on the left). Wider
  // than the standard IndexedPanel width, since these may eventually
  // hold mini-webpage-like content — see NAV_PANELS_DESIGN.md for what
  // that evolution actually looks like; this pass is the panels
  // themselves, not that.
  const NAV_PANEL_WIDTH = '440px'
  const navPanelConfigs = [
    // Top-level leaves
    { id: 'nav-home',     navLabel: '⟐Home',     title: 'Home',     prefix: 'Home' },
    { id: 'nav-work',     navLabel: '⟐Work',     title: 'Work',     prefix: 'Work' },
    { id: 'nav-products', navLabel: '⟐Products', title: 'Products', prefix: 'Product' },
    { id: 'nav-services', navLabel: '⟐Services', title: 'Services', prefix: 'Service' },
    { id: 'nav-resources',navLabel: '⟐Resources',title: 'Resources',prefix: 'Resource' },
    { id: 'nav-contact',  navLabel: '⟐Contact',  title: 'Contact',  prefix: 'Contact' },
    // Account children — now real, dedicated panels (AccountLoginPanel,
    // AccountProfilePanel, AccountDashboardPanel), not the generic
    // placeholder treatment every other leaf still gets here.
    // About children
    // 'nav-about-me' removed — now a real SectionCarousel instance, not the generic placeholder.
    { id: 'nav-about-thevision',    navLabel: 'About-TheVision',    title: 'About-TheVision',    prefix: 'Vision' },
    { id: 'nav-about-thesupporters',navLabel: 'About-TheSupporters',title: 'About-TheSupporters',prefix: 'Supporter' },
    // Portfolio children
    { id: 'nav-2d-projects', navLabel: '2D-Projects', title: '2D-Projects', prefix: '2DProject' },
    { id: 'nav-3d-projects', navLabel: '3D-Projects', title: '3D-Projects', prefix: '3DProject' },
    { id: 'nav-xd-projects', navLabel: 'XD-Projects', title: 'XD-Projects', prefix: 'XDProject' },
    // SocialNetworks children
    { id: 'nav-linktree',     navLabel: 'LinkTree',     title: 'LinkTree',     prefix: 'Link' },
    { id: 'nav-communities',  navLabel: 'Communities',  title: 'Communities', prefix: 'Community' },
    { id: 'nav-collaborators',navLabel: 'Collaborators',title: 'Collaborators',prefix: 'Collaborator' },
    // OmniChannels children
    { id: 'nav-omnifeeds-updates',      navLabel: 'OmniFeeds: Updates',      title: 'OmniFeeds: Updates',      prefix: 'Update' },
    { id: 'nav-omnifeeds-logs',         navLabel: 'OmniFeeds: Logs',         title: 'OmniFeeds: Logs',         prefix: 'Log' },
    { id: 'nav-omnifeeds-drops',        navLabel: 'OmniFeeds: Drops',        title: 'OmniFeeds: Drops',        prefix: 'Drop' },
    { id: 'nav-omnifeeds-perspectives', navLabel: 'OmniFeeds: Perspectives', title: 'OmniFeeds: Perspectives', prefix: 'Perspective' },
    { id: 'nav-omnifeeds-experiments',  navLabel: 'OmniFeeds: Experiments',  title: 'OmniFeeds: Experiments',  prefix: 'Experiment' },
    { id: 'nav-omnifeeds-media',        navLabel: 'OmniFeeds: Media',        title: 'OmniFeeds: Media',        prefix: 'Media' },
  ]
  navPanelConfigs.forEach(cfg => {
    base.addModule(new IndexedPanel(base.context, { ...cfg, count: 8, width: NAV_PANEL_WIDTH }))
  })

  const omniStartHUD = new OmniStartHUD(base.context)
  base.addModule(omniStartHUD)
  omniStartHUD.setOmniPocket(omniPocket)
  omniStartHUD.setOmniNode(omniNode)
  omniStartHUD.setOmniRealityGridSelector(omniRealityGridSelector)

  ThemeManager.initTheme()

  window.addEventListener('omni:movement', (e) => {
    const key = `${e.detail.hand}-${e.detail.direction}`
    if (e.detail.active) {
      _heldDirections.add(key)
      orbitMod.disable()
    } else {
      _heldDirections.delete(key)
      if (_heldDirections.size === 0) {
        _syncOrbitTarget()
        orbitMod.enable()
      }
    }
  })

  // ── Real fix — force a final save before the page can actually go
  // away, closing the race where a debounced change (e.g. OmniInspector's
  // own 200ms rotation/scale-slider debounce) never reaches
  // OmniNode._save() at all because the tab closed/refreshed/hid first.
  window.addEventListener('beforeunload', () => {
    window.dispatchEvent(new CustomEvent('omni:force-save'))
  })
  window.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      window.dispatchEvent(new CustomEvent('omni:force-save'))
    }
  })

  // ── R / F — vertical movement (Y axis) ───────────────────
  // V271: R / F are the RH pad's Rise / Fall keys (ui/MovementPad.js maps KeyR / KeyF to rh up / down), so they move at the pad's speed:
  // the hand's Speed slider x the Admin altitude step. This block used to ALSO move the camera at a fixed 20 units/s, which is why the
  // keys ignored the speed setting (and ran at double rate). The pad's own omni:movement event already pauses and resumes OrbitControls.

  // ── Sound is created earlier now, before BaseScene, so it can be
  // included in the frozen context object — see above.


  // Single delegated listener on the UI shell — fires on every click
  // except drawer items, EXCEPT when something more specific (a
  // panel's own open/close/minimize button, or anything else that
  // calls Sound.play itself) already played a sound for this exact
  // click — direct/target handlers always run before this ancestor
  // listener sees the event, so playedThisTick reflects that
  // correctly without needing to enumerate every button by name.
  document.getElementById('omni-ui')?.addEventListener('click', (e) => {
    let el = e.target
    while (el && el.id !== 'omni-ui') {
      if (
        el.classList.contains('omni-drawer__item') ||
        el.classList.contains('omni-drawer')
      ) return
      el = el.parentElement
    }
    if (Sound.playedThisTick) return
    Sound.play('click')
  })

  // ── Keyboard shortcuts ────────────────────────────────────
  window.addEventListener('keydown', (e) => {
    const active = document.activeElement
    const isTyping = active && (
      active.tagName === 'INPUT' ||
      active.tagName === 'TEXTAREA' ||
      active.isContentEditable
    )
    if (isTyping) return
    if (e.key === '`' || e.key === 'F1') {
      window.dispatchEvent(new CustomEvent('omni:terminal-invoke'))
    }
    if (e.key === 'Escape') {
      window.dispatchEvent(new CustomEvent('omni:terminal-dismiss'))
    }
  })

  // V262: the landing point (entry animation ends here; C / the ribbon Landing button return here). Camera looks straight down -Z, no rotation.
  const LANDING = { x: 0, y: 2.5, z: -20 }
  // ── 'c' — return to landing point coordinates ─────────────
  // Matches the exact resting pose playEntryAnimation() ends on: position
  // (0, 2.5, -20) (V262), levelled off looking down -Z.
  function returnToLanding () {
    const cam = base.camera
    orbitMod.disable()
    gsap.to(cam.position, {
      x: LANDING.x, y: LANDING.y, z: LANDING.z,
      duration: 1.2,
      ease: 'power2.inOut',
      onUpdate: () => cam.lookAt(LANDING.x, LANDING.y, LANDING.z - 1),
      onComplete: () => {
        cam.lookAt(LANDING.x, LANDING.y, LANDING.z - 1)
        // Explicit reset, not left to _syncOrbitTarget() — that either
        // skips entirely once a node has ever been selected, or
        // otherwise just recomputes a point in front of wherever the
        // camera ends up facing, never actually the literal origin.
        _hasSelectedPivot = false
        orbitMod.controls.target.set(0, 0, 0)
        orbitMod.controls.update()
        orbitMod.enable()
      }
    })
  }

  // V169: the ribbon's Landing button — same function the 'c' key runs.
  window.addEventListener('omni:return-to-landing', () => returnToLanding())

  window.addEventListener('keydown', (e) => {
    if (e.code !== 'KeyC' || e.repeat) return
    const active = document.activeElement
    const isTyping = active && (
      active.tagName === 'INPUT' ||
      active.tagName === 'TEXTAREA' ||
      active.isContentEditable
    )
    if (isTyping) return
    returnToLanding()
  })

  // ── 'o' / 'O' — User Space sphere quick toggles ───────────
  //   o  → toggle visibility
  //   O  → toggle spin
  window.addEventListener('keydown', (e) => {
    if ((e.key !== 'o' && e.key !== 'O') || e.repeat) return
    const active = document.activeElement
    const isTyping = active && (
      active.tagName === 'INPUT' ||
      active.tagName === 'TEXTAREA' ||
      active.isContentEditable
    )
    if (isTyping) return

    if (e.key === 'o') {
      window.dispatchEvent(new CustomEvent('omni:userspace-toggle-visible'))
    } else {
      window.dispatchEvent(new CustomEvent('omni:userspace-toggle-spin'))
    }
  })

  // ── '0' / '9' — toggle the domain grid sphere's visibility ─
  window.addEventListener('keydown', (e) => {
    if ((e.key !== '0' && e.key !== '9') || e.repeat) return
    // V158: Numpad9 is Conscious Hand's Υ-down key (ui/MovementPad.js). The
    // domain-grid toggle is for the top-row digits; without this guard the
    // numpad key fired both (e.key is '9' for either).
    if (e.code.startsWith('Numpad')) return
    const active = document.activeElement
    const isTyping = active && (
      active.tagName === 'INPUT' ||
      active.tagName === 'TEXTAREA' ||
      active.isContentEditable
    )
    if (isTyping) return
    window.dispatchEvent(new CustomEvent('omni:domaingrid-toggle-visible'))
  })

  // ── 'b' — toggle OmniBrowser (window 1) ───────────────────
  // Opens sliding in from the left, same entrance as the boot sequence.
  window.addEventListener('keydown', (e) => {
    if (e.key !== 'b' || e.repeat) return
    const active = document.activeElement
    const isTyping = active && (
      active.tagName === 'INPUT' ||
      active.tagName === 'TEXTAREA' ||
      active.isContentEditable
    )
    if (isTyping) return
    if (omniBrowserWindow1._isOpen) omniBrowserWindow1.close()
    else omniBrowserWindow1.openFromSide()
  })

  // ── 'p' — open/close ⟐p OmniPresenter ──────────────────────
  // Real gap found while walking through the Sequence Node feature:
  // OmniPresenter listens for omni:system-toggle {system:'omnipresenter'}
  // (documented in its own header) but nothing anywhere actually
  // dispatched it — there was no live way to open the panel at all
  // short of calling omniPresenter.open() directly. 'p' was unbound;
  // matches the exact pattern 'n' already uses for OmniDraw/OmniNode.
  window.addEventListener('keydown', (e) => {
    if (e.key !== 'p' || e.repeat) return
    const active = document.activeElement
    const isTyping = active && (
      active.tagName === 'INPUT' ||
      active.tagName === 'TEXTAREA' ||
      active.isContentEditable
    )
    if (isTyping) return
    window.dispatchEvent(new CustomEvent('omni:system-toggle', { detail: { system: 'omnipresenter' } }))
  })

  // ── 'g' — open/close ⟐g OmniGallery ────────────────────────
  // Same pattern as 'p' above for OmniPresenter — matches the project's
  // existing per-system-toggle keyboard convention exactly.
  window.addEventListener('keydown', (e) => {
    if (e.key !== 'g' || e.repeat) return
    const active = document.activeElement
    const isTyping = active && (
      active.tagName === 'INPUT' ||
      active.tagName === 'TEXTAREA' ||
      active.isContentEditable
    )
    if (isTyping) return
    window.dispatchEvent(new CustomEvent('omni:system-toggle', { detail: { system: 'omnigallery' } }))
  })

  // ── 'n' — open the OmniDraw mode picker (Static or Dynamic) ──
  window.addEventListener('keydown', (e) => {
    if (e.key !== 'n' || e.repeat) return
    const active = document.activeElement
    const isTyping = active && (
      active.tagName === 'INPUT' ||
      active.tagName === 'TEXTAREA' ||
      active.isContentEditable
    )
    if (isTyping) return
    if (omniDrawModePicker._isOpen) omniDrawModePicker.close()
    else omniDrawModePicker.open()
  })

  // ── 't' — toggle OmniTranslator ────────────────────────────
  window.addEventListener('keydown', (e) => {
    if (e.key !== 't' || e.repeat) return
    const active = document.activeElement
    const isInteractive = active && (
      active.tagName === 'INPUT' ||
      active.tagName === 'TEXTAREA' ||
      active.isContentEditable ||
      active.tagName === 'BUTTON' ||
      active.getAttribute?.('role') === 'button' ||
      (typeof active.tabIndex === 'number' && active.tabIndex >= 0 && active !== document.body)
    )
    if (isInteractive) return
    window.dispatchEvent(new CustomEvent('omni:translator-toggle'))
  })

  // ── 'k' — toggle OmniMixer ─────────────────────────────────
  // Moved off 'm' per direct request — 'm' now toggles the mini map,
  // Zelda BotW/TotK-style. Real, honest reassignment, not a silent
  // conflict: OmniMixer keeps a real, working hotkey, just on 'k'.
  window.addEventListener('keydown', (e) => {
    if (e.key !== 'k' || e.repeat) return
    const active = document.activeElement
    const isTyping = active && (
      active.tagName === 'INPUT' ||
      active.tagName === 'TEXTAREA' ||
      active.isContentEditable
    )
    if (isTyping) return
    if (omniMixerPanel._isOpen) omniMixerPanel.close()
    else omniMixerPanel.open()
  })

  // ── 'm' — toggle the mini map (Zelda BotW/TotK-style) ───────
  window.addEventListener('keydown', (e) => {
    if (e.key !== 'm' || e.repeat) return
    const active = document.activeElement
    const isTyping = active && (
      active.tagName === 'INPUT' ||
      active.tagName === 'TEXTAREA' ||
      active.isContentEditable
    )
    if (isTyping) return
    miniMap.toggle()
  })

  // Live show/hide from ui/MiniMapSettingsPanel.js's own toggle — distinct
  // from the "Visible on Start" setting, which only affects next launch.
  // MiniMap.js is a main.js-scoped singleton with no event listeners of
  // its own for this, so main.js is where the event has to be picked up,
  // same as the 'm' key above calls the same real setVisible().
  window.addEventListener('omni:minimap-visibility-set', (e) => {
    miniMap.setVisible(!!e.detail?.visible)
  })

  // V169: the ribbon's MiniMap button — same real toggle() the 'm' key calls (MiniMap announces the
  // new state with omni:minimap-toggle, which the ribbon uses for its pressed state).
  window.addEventListener('omni:minimap-toggle-request', () => miniMap.toggle())

  // ── 'F2' — refresh the page ─────────────────────────────────
  window.addEventListener('keydown', (e) => {
    if (e.key !== 'F2' || e.repeat) return
    const active = document.activeElement
    const isTyping = active && (
      active.tagName === 'INPUT' ||
      active.tagName === 'TEXTAREA' ||
      active.isContentEditable
    )
    if (isTyping) return
    e.preventDefault()
    location.reload()
  })

  // ── 'F4' — toggle fullscreen ───────────────────────────────
  window.addEventListener('keydown', (e) => {
    if (e.key !== 'F4' || e.repeat) return
    const active = document.activeElement
    const isTyping = active && (
      active.tagName === 'INPUT' ||
      active.tagName === 'TEXTAREA' ||
      active.isContentEditable
    )
    if (isTyping) return
    if (document.fullscreenElement) {
      document.exitFullscreen()
    } else {
      document.documentElement.requestFullscreen().catch(() => {})
    }
  })

  // ── 'Escape' — exit fullscreen ─────────────────────────────
  // Browsers auto-exit fullscreen on a genuine, trusted Escape
  // keypress already — this call is what actually makes it work when
  // Escape is pressed via OmniKeys' Command mode instead, since a
  // synthetic KeyboardEvent doesn't trigger that native browser
  // behavior. Harmless no-op for a real physical Escape, which the
  // browser was already going to handle on its own.
  window.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return
    const active = document.activeElement
    const isTyping = active && (
      active.tagName === 'INPUT' ||
      active.tagName === 'TEXTAREA' ||
      active.isContentEditable
    )
    if (isTyping) return
    if (document.fullscreenElement) document.exitFullscreen()
  })

  // ── '(' / ')' — wallpaper sphere spin direction ───────────
  //   (  → counter-clockwise
  //   )  → clockwise
  window.addEventListener('keydown', (e) => {
    if ((e.key !== '(' && e.key !== ')') || e.repeat) return
    const active = document.activeElement
    const isTyping = active && (
      active.tagName === 'INPUT' ||
      active.tagName === 'TEXTAREA' ||
      active.isContentEditable
    )
    if (isTyping) return
    window.dispatchEvent(new CustomEvent('omni:wallpaper-spin-direction', {
      detail: { direction: e.key === '(' ? -1 : 1 }
    }))
  })

  // ── 'Enter' — toggle OmniStartHUD ─────────────────────────
  // Several existing elements (drawer items, radial slots, panel icons)
  // already handle Enter themselves when focused, to activate via
  // keyboard — this must not also fire OCUI in those cases. tabIndex >= 0
  // catches any keyboard-focusable custom element broadly, not just the
  // standard form controls.
  window.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' || e.repeat) return
    const active = document.activeElement
    const isInteractive = active && (
      active.tagName === 'INPUT' ||
      active.tagName === 'TEXTAREA' ||
      active.isContentEditable ||
      active.tagName === 'BUTTON' ||
      active.getAttribute?.('role') === 'button' ||
      (typeof active.tabIndex === 'number' && active.tabIndex >= 0 && active !== document.body)
    )
    if (isInteractive) return
    window.dispatchEvent(new CustomEvent('omni:osh-toggle'))
  })

  // Real fix, found on further investigation after direct correction
  // — a genuinely redundant 'c' handler was removed from here. A
  // real, already-existing, far more sophisticated returnToLanding()
  // function (above, matching the exact real resting pose, handling
  // orbit disable/enable and pivot reset correctly) already does
  // exactly this. This is the second missed pre-existing binding
  // found this pass (see the 'n' note above) — both confirm the same
  // real lesson: check thoroughly for an existing handler before
  // adding a new one, not just a quick, incomplete grep.

  // Real fix — a redundant, colliding 'n' binding was removed from
  // here. 'n' already, correctly opened the OmniDraw mode picker
  // (see below), which now includes Chat as a real option — a
  // second, direct 'n' toggle was firing alongside it on every
  // keypress, unnecessary and a real bug, not a feature.

  // ── Key commands — hand menus ─────────────────────────────
  // Clicking the real hand-cell button (rather than dispatching events
  // ourselves) means every existing behavior — active-state tracking,
  // click sound, the omni:hamburger / omni:radial-toggle payloads —
  // stays exactly as it is for a mouse click. No logic duplicated here.
  //
  //   Shift (left)  → ⟐LH Tool menu   (.omni-hand--bl radial button)
  //   Shift (right) → ⟐RH Tool menu   (.omni-hand--br radial button)
  //   1 / Numpad1   → ⟐mniHand menu   (.omni-hand--tl hamburger button — top-left)
  //   2 / Numpad2   → ⟐ConsciousHand menu (.omni-hand--tr hamburger button — top-right)
  //   3 / Numpad3   → ⟐mniHand Tool menu       (.omni-hand--tl radial button)
  //   4 / Numpad4   → ⟐ConsciousHand Tool menu (.omni-hand--tr radial button)
  const HAND_KEY_BINDINGS = [
    { codes: ['ShiftLeft'],              selector: '.omni-hand--bl .hand-cell--radial'    },
    { codes: ['ShiftRight'],             selector: '.omni-hand--br .hand-cell--radial'    },
    { codes: ['Digit1', 'Numpad1'],      selector: '.omni-hand--tl .hand-cell--hamburger' },
    { codes: ['Digit2', 'Numpad2'],      selector: '.omni-hand--tr .hand-cell--hamburger' },
    { codes: ['Digit3', 'Numpad3'],      selector: '.omni-hand--tl .hand-cell--radial'    },
    { codes: ['Digit4', 'Numpad4'],      selector: '.omni-hand--tr .hand-cell--radial'    },
  ]

  window.addEventListener('keydown', (e) => {
    if (e.repeat) return   // don't re-trigger while a key is held

    // Don't hijack Shift/1/2 while the person is typing in a text field
    // (e.g. the Object Panel's text inputs, node label editing, etc).
    const active = document.activeElement
    const isTyping = active && (
      active.tagName === 'INPUT' ||
      active.tagName === 'TEXTAREA' ||
      active.isContentEditable
    )
    if (isTyping) return

    const binding = HAND_KEY_BINDINGS.find(b => b.codes.includes(e.code))
    if (!binding) return

    const btn = document.querySelector(binding.selector)
    if (btn && !btn.disabled) btn.click()
  })

  // ── Portal activation log ─────────────────────────────────
  window.addEventListener('omni:portal-activated', (e) => {
    console.log(`⟐ Portal activated → ${e.detail.label} (${e.detail.id})`)
  })

  // ── Camera entry animation ────────────────────────────────
  const CAM_ENTRY = {
    startY:   80,
    endY:     LANDING.y,
    duration: 2.6,
    ease:     'power2.inOut',
  }

  // V276: the OmniPassKeyRing gate. Enter starts the fall from TWICE the old height (y 2000); at the old start height (y 1000) the fall holds, the form
  // slides in, and when it accepts the entry the fall carries on exactly as before. Embedded copies (an OmniBrowser inside an OmniBrowser) never ask,
  // and ?gate=off skips it. The opening screen (#omni-boot) stays up as a veil the whole time and fades out as the real fall resumes.
  const GATE_START_Y = 2000, GATE_HOLD_Y = 1000
  function shouldUseGate() {
    try {
      if (window.self !== window.top) return false
      if (/(^|[?&])gate=off(&|$)/.test(window.location.search)) return false
      // V329: the key ring now lives at the reception (the ID tab and the receptionist): the opening is Enter only, unless the old form is asked for
      if (lobbyLanding && !/(^|[?&])form=on(&|$)/.test(window.location.search) && window.localStorage.getItem('omni:gate-form') !== 'on') return false
      return loadGateSettings().gate !== false
    } catch (_) { return false }
  }
  // streaks on the opening screen react to how fast the camera drops (window.__omniGate.fallSpeed is read by boot/OmniStarBoot.js)
  function trackFall(cam) {
    const G = (window.__omniGate = window.__omniGate || {})
    let prevY = cam.position.y, prevT = performance.now()
    return () => {
      const t = performance.now(), dt = Math.max(1, t - prevT)
      const v = Math.abs(prevY - cam.position.y) / dt * 1000
      prevY = cam.position.y; prevT = t
      G.fallSpeed = Math.max(0.15, Math.min(5, v / 260))
    }
  }

  // V313: the landing tour. When the fall ends the camera pulls back 1000 units from the origin (on the side it landed), then makes ONE full
  // lap around the origin (all under 10 s), always looking at the origin, rising and dipping a little like a rollercoaster. The user can take
  // over at any time (drag, wheel, touch, or a move key) and the camera then stays exactly where it is. Off with ?tour=off or reduced motion.
  const LANDING_TOUR = { back: 1000, height: 120, wave: 40, pullSeconds: 1.8, lapSeconds: 8, controlsReach: 1200 }
  function shouldUseTour() {
    try {
      if (window.self !== window.top) return false
      if (/(^|[?&])tour=off(&|$)/.test(window.location.search)) return false
      if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false
      if (omniContext.get() && omniContext.get().id === 'lobby') return false   // V325: the fall lands inside the lobby; there is no 1000-unit pull-back to do
      return true
    } catch (_) { return false }
  }
  let _tourTl = null
  function stopLandingTour () {
    if (!_tourTl) return
    const tl = _tourTl; _tourTl = null
    tl.kill()
    if (orbitMod.controls) { orbitMod.controls.maxDistance = Math.max(orbitMod.controls.maxDistance, LANDING_TOUR.controlsReach); orbitMod.controls.target.set(0, 0, 0) }
    window.dispatchEvent(new CustomEvent('omni:orbit-enable', { detail: {} }))
    orbitMod.enable()
    ;(window.__omniGate = window.__omniGate || {}).tour = 'skipped'
    window.dispatchEvent(new CustomEvent('omni:landing-tour-done', { detail: {} }))
  }
  window.addEventListener('omni:landing-tour-skip', () => stopLandingTour())
  function playLandingTour () {
    const G = (window.__omniGate = window.__omniGate || {})
    if (!shouldUseTour()) { G.tour = 'off'; if (omniContext.get() && omniContext.get().id === 'lobby' && orbitMod.controls) orbitMod.controls.target.set(...LOBBY_SPAWN.orbitTarget); orbitMod.enable(); return }
    G.tour = 'running'; G.tourStats = { maxR: 0, turn: 0, ms: 0 }
    const t0 = performance.now(); let prevA = null
    const track = () => { const q = cam.position, st = G.tourStats; st.maxR = Math.max(st.maxR, Math.hypot(q.x, q.z)); st.ms = Math.round(performance.now() - t0); const a = Math.atan2(q.x, q.z); if (prevA !== null) { let d = a - prevA; if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; st.turn += d } prevA = a }
    const cam = base.camera, T = LANDING_TOUR
    const sx = cam.position.x, sy = cam.position.y, sz = cam.position.z
    let a0 = Math.atan2(sx, sz); if (Math.hypot(sx, sz) < 1e-6) a0 = Math.PI   // the angle the camera landed at, seen from the origin
    const r0 = Math.hypot(sx, sz)
    const look = { x: sx, y: sy, z: sz - 1 }                                   // starts on the landing view, ends on the origin
    const at = (a, r, y) => cam.position.set(Math.sin(a) * r, y, Math.cos(a) * r)
    orbitMod.disable()
    window.dispatchEvent(new CustomEvent('omni:orbit-disable', { detail: {} }))
    const kill = () => stopLandingTour()
    const stopKeys = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyQ', 'KeyE', 'KeyR', 'KeyF', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Escape', 'KeyC'])
    const onKey = (e) => { if (stopKeys.has(e.code)) kill() }
    const el = base.renderer?.domElement
    const cleanup = () => { window.removeEventListener('keydown', onKey); window.removeEventListener('wheel', kill); if (el) { el.removeEventListener('pointerdown', kill); el.removeEventListener('touchstart', kill) } }
    window.addEventListener('keydown', onKey); window.addEventListener('wheel', kill, { passive: true })
    if (el) { el.addEventListener('pointerdown', kill); el.addEventListener('touchstart', kill, { passive: true }) }
    const lap = { p: 0 }
    const tl = gsap.timeline({ onComplete: () => { _tourTl = null; cleanup(); stopLandingTourFinish() } })
    const stopLandingTourFinish = () => {
      if (orbitMod.controls) { orbitMod.controls.maxDistance = T.controlsReach; orbitMod.controls.target.set(0, 0, 0) }
      cam.lookAt(0, 0, 0)
      G.tour = 'done'
      window.dispatchEvent(new CustomEvent('omni:orbit-enable', { detail: {} }))
      orbitMod.enable()
      window.dispatchEvent(new CustomEvent('omni:landing-tour-done', { detail: {} }))
    }
    // Part 1: pull straight back to 1000 from the origin, rising, turning to face the origin
    const pull = { p: 0 }
    tl.to(pull, { p: 1, duration: T.pullSeconds, ease: 'power2.inOut', onUpdate: () => {
      const r = r0 + (T.back - r0) * pull.p
      at(a0, r, sy + (T.height - sy) * pull.p)
      look.x = sx * (1 - pull.p); look.y = sy * (1 - pull.p); look.z = (sz - 1) * (1 - pull.p)
      cam.lookAt(look.x, look.y, look.z); track()
    } })
    // Part 2: one full lap around the origin
    tl.to(lap, { p: 1, duration: T.lapSeconds, ease: 'sine.inOut', onUpdate: () => {
      at(a0 + lap.p * Math.PI * 2, T.back, T.height + Math.sin(lap.p * Math.PI * 2) * T.wave)
      cam.lookAt(0, 0, 0); track()
    } })
    _tourTl = tl
    const origKill = tl.kill.bind(tl); tl.kill = () => { cleanup(); return origKill() }
  }

  function playEntryAnimation() {
    const cam = base.camera
    const gateOn = shouldUseGate()
    const G = (window.__omniGate = window.__omniGate || {})

    cam.position.set(0, gateOn ? GATE_START_Y : GATE_HOLD_Y, 0.001)
    cam.lookAt(0, 0, 0)

    if (!gateOn) {
      // The actual "user first descends into the scene" moment —
      // matches CAM_ENTRY phase 1's own duration below by default.
      omniExpressionator.play('entrance', {})

      // Dismiss boot screen immediately — reveal the scene
      // so the user actually sees the fall happen
      dismissBoot()
    }

    const tl = gsap.timeline({
      paused: gateOn,
      onComplete: () => {
        G.fallSpeed = 0
        playLandingTour()   // V313: pull back 1000, one lap around the origin, then the user has the camera (was: orbitMod.enable())
        // The actual "landed" moment — for anything that needs to know
        // exactly when arrival completes (UserTimePanel's session timer).
        window.dispatchEvent(new CustomEvent('omni:user-landed', { detail: { at: Date.now() } }))
        // V322: NOTHING opens by itself when the user lands (before: the OmniBrowser window, its Properties panel and the OmniKeys keyboard).
        // The windows are one tap away (B opens the browser window; the ribbon and drawer open the rest). To get the old behaviour back on this device:
        //   localStorage.setItem('omni:windows-on-landing', 'on')   -> browser window 1 + Properties + OmniKeys
        //   localStorage.setItem('omni:keys-on-landing', 'on')      -> OmniKeys only
        // (A copy of the app shown inside another page never opens a browser window: that would nest itself without end.)
        const optIn = (k) => { try { return localStorage.getItem(k) === 'on' } catch (_) { return false } }
        const isEmbedded = window.self !== window.top
        const allWindows = optIn('omni:windows-on-landing')
        if (!isEmbedded && allWindows) { omniBrowserWindow1.openFromSide(); omniBrowserProperties.openFromSide() }
        if (!isEmbedded && (allWindows || optIn('omni:keys-on-landing')) && !omniKeys._isOpen) omniKeys.open()
      }
    })

    // Phase 1 — fast fall, looking down
    const fall1 = trackFall(cam)
    tl.to(cam.position, {
      y:        22,
      z:        LANDING.z,
      duration: 4.6,
      ease:     'power2.in',
      onUpdate: () => {
        const lookY = cam.position.y - 40
        cam.lookAt(LANDING.x, lookY, cam.position.z)
        fall1()
      }
    })

    // Phase 2 — slow final approach, straighten up
    tl.to(cam.position, {
      y:        LANDING.y,
      duration: 2.2,
      ease:     'power3.out',
      onUpdate: () => {
        const t     = 1 - (cam.position.y - LANDING.y) / 20
        const lookY = gsap.utils.interpolate(-18, LANDING.y, t)
        cam.lookAt(LANDING.x, lookY, LANDING.z - 1)
      }
    })

    if (!gateOn) return

    // Before the hold: the new first half of the fall (y 2000 -> 1000), slowing into the hold.
    G.phase = 'falling'
    const fall0 = trackFall(cam)
    const pre = gsap.timeline({
      onComplete: () => {
        G.phase = 'hold'; G.fallSpeed = 0.18     // the camera floats; the streaks drift slowly
        const form = openGateForm({ title: 'Omni\u27D0StarOS' })
        form.promise.then(() => {
          G.phase = 'descending'
          omniExpressionator.play('entrance', {})
          dismissBoot()                            // the veil fades while the real fall resumes
          tl.play()
        })
      }
    })
    pre.to(cam.position, {
      y:        GATE_HOLD_Y,
      duration: 3.2,
      ease:     'power2.out',
      onUpdate: () => {
        cam.lookAt(LANDING.x, cam.position.y - 40, cam.position.z)
        fall0()
      }
    })
  }

  // ── OmniSense zoom-out — the reverse of playEntryAnimation, exactly ──────
  // Rises from wherever the camera currently is back to the exact
  // original entry state (y=1000, looking straight down at the origin) —
  // the floor becoming the wall-map as the user retreats. Same two-phase
  // structure as entry, mirrored: slow rise first, fast rise after,
  // rather than fast-fall-then-slow-approach.
  function playOmniSenseZoomOut () {
    const cam = base.camera
    orbitMod.disable()   // matches entry's own control state during the transition

    omniExpressionator.play('entrance', { reverse: true, duration: 6.8 })   // matches this function's own total duration below

    const tl = gsap.timeline({
      onComplete: () => {
        cam.lookAt(0, 0, 0)   // exact original entry starting look — the reverse is genuinely complete, not just close
        window.dispatchEvent(new CustomEvent('omni:omnisense-zoom-out-complete'))
      }
    })

    // Phase 1 — mirrors entry's Phase 2 (slow final approach), reversed:
    // slow initial rise, straightening away from the close-up look.
    tl.to(cam.position, {
      y:        22,
      x:        0,
      z:        0,
      duration: 2.2,
      ease:     'power3.in',
      onUpdate: () => {
        const t     = (cam.position.y - 2) / 20
        const lookY = gsap.utils.interpolate(2, -18, Math.min(1, Math.max(0, t)))
        cam.lookAt(0, lookY, -1)
      }
    })

    // Phase 2 — mirrors entry's Phase 1 (fast fall), reversed: fast rise,
    // ending exactly at entry's own starting position.
    tl.to(cam.position, {
      y:        1000,
      duration: 4.6,
      ease:     'power2.out',
      onUpdate: () => {
        const lookY = cam.position.y - 40
        cam.lookAt(0, lookY, 0)
      }
    })
  }
  window.addEventListener('omni:omnisense-zoom-out-request', playOmniSenseZoomOut)

  // ── Boot screen dismissal ─────────────────────────────────
  function dismissBoot() {
    const boot = document.getElementById('omni-boot')
    if (!boot) return
    const bar = document.getElementById('boot-progress-bar')
    if (bar) {
      bar.classList.add('is-complete')
      bar.style.width = '100%'
    }
    boot.classList.add('fade-out')
    boot.addEventListener('transitionend', () => boot.remove(), { once: true })
  }

  // ── Start ─────────────────────────────────────────────────
  window.__omniBoot?.stage?.(2)   // V320: the modules are registered
  base.start()
  // V325: tell everyone where we start, and move the camera when the user (not the landing) goes to the lobby later
  omniContext.start()
  if (omniContext.guestOnly) {   // V329: a client site shows the lobby only: the builder chrome stays hidden
    const st = document.createElement('style'); st.textContent = '#omni-ribbon, #omni-global-bar, #omni-dock, .omni-hand { display: none !important; }'; document.head.appendChild(st)
    document.documentElement.classList.add('omni-guest-only')
  }
  new OmniPad().mount()   // V326: shown only in the lobby
  SERVICES.phone = new OmniPhone(); SERVICES.phone.mount()   // V340: shown only in OmniCity, instead of the pad
  window.addEventListener('omni:context-changed', (e) => {
    const d = e.detail
    if (!d || d.id !== 'lobby' || d.source === 'landing') return
    const cam = base.camera; orbitMod.disable()
    cam.position.set(...LOBBY_SPAWN.pos); cam.lookAt(...LOBBY_SPAWN.look)
    if (orbitMod.controls) orbitMod.controls.target.set(...LOBBY_SPAWN.orbitTarget)
    orbitMod.enable()
  })
  window.__omniBoot?.stage?.(3)   // V320: the scene has started, Enter is ready

  // Previously playEntryAnimation() fired automatically the instant
  // this script finished loading — meaning the entrance sequence
  // (including the light-speed particle effect) had no guarantee of
  // running inside fullscreen at all, since fullscreen can only ever
  // be triggered by a genuine, direct user gesture. A visible Enter
  // button both satisfies that requirement reliably and makes the
  // fullscreen transition expected rather than a silent side effect
  // of wherever the user happened to click first.
  const bootBar = document.getElementById('boot-progress-bar')
  const enterBtn = document.getElementById('boot-enter-btn')
  if (bootBar) { bootBar.classList.add('is-complete'); bootBar.style.width = '100%' }
  if (enterBtn) {
    enterBtn.classList.add('is-ready')
    enterBtn.addEventListener('click', () => {
      document.documentElement.requestFullscreen().catch(() => {})
      playEntryAnimation()
    }, { once: true })
  } else {
    // No button in the DOM for some reason — still let the app start
    playEntryAnimation()
  }

})()