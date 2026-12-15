/**
 * utils/OmniExtraKinds.js — the two OmniNode KINDS of V191, next to the V183 kinds in utils/OmniNodeKinds.js:
 *
 *   omniPath    an OmniPathNode: stands for one ordered PATH of nodes.   data = { nodeKind:'omniPath', pathId }
 *               (the members and the order live in utils/OmniPathModel.js; the node only carries the reference)
 *   floorPanel  a floorPanelNode: one Tetris-piece shaped SECTION of panels on the floor grid.
 *               data = { nodeKind:'floorPanel', pieceId, rot, mirror, gx, gz, ox, oz, cellSize, thickness, panelOpacity, cells:[{ x, z, media? }] }
 *               x, z are LOCAL cells; (gx, gz) is the floor cell of local (0, 0); media is a utils/FloorPanelMedia.js reference.
 *
 *   soundNode   (V194) a SoundNode: a speaker-bell whose parts react to the sound. data = { nodeKind:'soundNode', sound, soundParticles }; the settings live IN the node
 *               (models: utils/OmniSoundModel.js, OmniSoundParticleModel.js; geometry: utils/OmniSoundNodeMesh.js; runtime: systems/OmniSoundNodes.js).
 *
 * Like the V183 kinds these are ordinary OmniNode nodes (systems/OmniNode.js `_nodes`) that carry a kind marker in `data`, so selection, the
 * Inspector, grouping, delete, save / load and the Timeline need no change. systems/OmniNode.js calls extraCreateFields (create request) and
 * buildExtraMesh (create + restore); the mesh carries `userData.omniRelease` which utils/OmniNodeKinds.js releaseKindMesh runs on delete.
 *
 * A floor panel section is ONE merged geometry (one draw call however many cells), hit-testable by the node's normal raycast. Faces that carry a
 * picture / GIF / video are overlay planes added by systems/OmniFloorPanels.js (never here: this module has no textures, no DOM, no storage).
 *
 * USER-facing module: it must never import a Dev* module.
 */

import * as THREE from 'three'
import { isPieceId, PIECES, transformPiece, clampSize, LIMITS as PL } from './OmniFloorPieces.js'
import { sanitizeRef } from './FloorPanelMedia.js'
import * as Paths from './OmniPathModel.js'
import { FLOOR_GRID_UNIT, FLOOR_LEVEL } from './FloorNodeMakerSettings.js'
import * as Shells from './TerminalShells.js'   // V192: the TerminalShellTunnel model (the node carries only the shellId)
import { buildSoundNodeMesh, releaseSoundMesh } from './OmniSoundNodeMesh.js'   // V194: the SoundNode geometry (reacts to the sound each frame)
import { buildMusicNodeMesh, releaseMusicMesh } from './OmniMusicNodeMesh.js'   // V195: the MusicNode geometry (a drum-machine plate whose lit cells follow the step)
import { sanitizeMusic, defaultMusic } from './OmniMusicModel.js'               // V195: data.music (the step sequencer pattern, saved with the node)
import { buildSongNodeMesh, releaseSongMesh } from './OmniSongNodeMesh.js'        // V198: the SongNode geometry (a record disc whose rings are the lanes; the lit segment follows the song position)
import { sanitizeSong, defaultSong } from './OmniSongModel.js'
import { buildMixNodeMesh, releaseMixMesh } from './OmniMixNodeMesh.js'              // V201: the OmniMusicMixNode geometry (a small mixing desk)
import { buildDocNodeMesh, releaseDocMesh } from './OmniDocNodeMesh.js'            // V203: the DocNode geometry (a thin sheet showing one page of a document)
import { sanitizeDoc, defaultDoc } from './OmniDocModel.js'
import { buildPolyNodeMesh, releasePolyMesh } from './OmniPolyNodeMesh.js'          // V204: the PolyNode geometry (a solid / strip / ring whose every face has its own picture)
import { sanitizePoly, defaultPoly } from './OmniPolyModel.js'                    // V204: data.poly (shape + per-face data)                       // V203: data.doc (which document, which page, how big)
import { sanitizeNote, defaultNote } from './OmniNoteModel.js'                      // V213: data.note (the rich-text note, saved with the node)
import { sanitizeDeck, defaultDeck } from './OmniFlashcardModel.js'
import { sanitizeRhythm, defaultRhythm } from './OmniRhythmModel.js'                  // V270: data.rhythm (the beat source, saved with the node)
import { sanitizeEpistemics, visualOf as epiVisualOf } from './OmniEpistemicsModel.js'                  // V271: data.epistemics (layer + attributes, saved with the node)
import { sanitizeEdgeNode } from './OmniEdgeNodeModel.js'                                                   // V278: data.edgeNode
import { buildEdgeNodeMesh, releaseEdgeNodeMesh } from './OmniEdgeNodeMesh.js'
import { sanitizeSource } from './OmniSourceModel.js'   // V281: data.source
import { buildSourceNodeMesh, applySourceLook, releaseSourceMesh } from './OmniSourceNodeMesh.js'
import { sanitizeStoredVideo } from './OmniStoredVideoModel.js'                                           // V277: data.storedVideo
import { buildStoredVideoNodeMesh, applyStoredVideoLook, releaseStoredVideoMesh } from './OmniStoredVideoNodeMesh.js'
import { sanitizeMultiVideo } from './OmniMultiVideoModel.js'                                         // V286: data.multiVideo
import { buildMultiVideoMesh, releaseMultiVideoMesh } from './OmniMultiVideoMesh.js'
import { sanitizeMorph } from './OmniMorphModel.js'   // V295: data.morph
import { sanitizeLoop } from './OmniLoopModel.js'   // V296: data.loop
import { buildLoopMesh, releaseLoopMesh } from './OmniLoopNodeMesh.js'
import { sanitizeMetric, bodyFor } from './OmniMetricModel.js'   // V297: data.metric
import { buildMetricMesh, releaseMetricMesh } from './OmniMetricNodeMesh.js'
import { sanitizeTake } from './OmniPerformanceModel.js'   // V298: data.take
import { buildTakeMesh, releaseTakeMesh } from './OmniTakeNodeMesh.js'
import { sanitizeOrbit } from './OmniOrbitModel.js'   // V299: data.orbit
import { buildOrbitNodeMesh, releaseOrbitNodeMesh } from './OmniOrbitNodeMesh.js'
import { sanitizeSky } from './OmniSkyModel.js'   // V300: data.sky
import { buildSkyMesh, releaseSkyMesh } from './OmniSkyNodeMesh.js'
import { sanitizeTunnel } from './OmniTimeTunnelModel.js'   // V301: data.tunnel
import { buildTunnelMesh, releaseTunnelMesh } from './OmniTimeTunnelMesh.js'
import { sanitizeMeta } from './OmniMetaModel.js'   // V302: data.meta
import { buildMetaMesh, releaseMetaMesh } from './OmniMetaNodeMesh.js'
import { sanitizeField } from './OmniEpistemicsRunModel.js'   // V304: data.field
import { buildFieldMesh, releaseFieldMesh } from './OmniEpistemicsFieldMesh.js'
import { sanitizeMap } from './OmniMapModel.js'   // V305: data.map
import { buildMapMesh, releaseMapMesh } from './OmniMapNodeMesh.js'
import { sanitizeContainer } from './OmniContainerModel.js'   // V306: data.container
import { buildContainerMesh, releaseContainerMesh } from './OmniContainerMesh.js'
import { sanitizeFront } from './OmniStorefrontModel.js'   // V307: data.storefront
import { buildStorefrontMesh, releaseStorefrontMesh } from './OmniStorefrontMesh.js'
import { sanitizeDataset } from './OmniDataModel.js'   // V308: data.dataset
import { buildDataMesh, releaseDataMesh } from './OmniDataMesh.js'
import { buildMorphMesh, releaseMorphMesh } from './OmniMorphNodeMesh.js'
import { sanitizeStoredReality } from './OmniStoredRealityModel.js'                                        // V277: data.storedReality
import { buildStoredRealityNodeMesh, applyStoredRealityLook, releaseStoredRealityMesh } from './OmniStoredRealityNodeMesh.js'
import { buildEpistemicsNodeMesh, applyEpistemicsLook, releaseEpistemicsMesh } from './OmniEpistemicsNodeMesh.js'
import { buildRhythmNodeMesh, releaseRhythmMesh } from './OmniRhythmNodeMesh.js'     // V270: the RhythmNode geometry (a small drum with a ring of step blocks)                // V269: data.flash (the flashcards deck, saved with the node)
import { buildDimensionalNodeMesh, releaseDimensionalMesh } from './OmniDimensionalNodeMesh.js'   // V217
import { buildClaimNodeMesh, releaseClaimMesh } from './OmniClaimNodeMesh.js'               // V260: ClaimNode geometry
import { sanitizeClaim, newClaim } from './OmniClaimModel.js'
import { sanitizeTime } from './OmniTimeModel.js'                                  // V259: TimeNode (a polyNode with data.time)
import { sanitizeDimensional, defaultDimensional } from './OmniDimensionalModel.js'
import { buildVoxelNodeMesh, releaseVoxelMesh } from './OmniVoxelNodeMesh.js'    // V211: the OmniVoxelNode geometry (a diamond at a room's centre)
import { sanitizeMix, defaultMix } from './OmniMixModel.js'                         // V201: data.mix (the desk: strips, master, crossfader, automation)                    // V198: data.song (the arrangement, saved with the node)

export const KIND_PATH = 'omniPath'
export const KIND_FLOOR_PANEL = 'floorPanel'
export const KIND_TERMINAL_SHELL = 'terminalShell'   // V192: TerminalShellTunnel — data = { nodeKind:'terminalShell', shellId } (settings in utils/TerminalShells.js)
export const KIND_SOUND = 'soundNode'   // V194: SoundNode — data = { nodeKind:'soundNode', sound, soundParticles } (the sound settings live IN the node: utils/OmniSoundModel.js)
export const KIND_MUSIC = 'musicNode'   // V195: MusicNode — data = { nodeKind:'musicNode', music } (the step sequencer pattern lives IN the node: utils/OmniMusicModel.js)
export const KIND_SONG = 'songNode'     // V198: SongNode — data = { nodeKind:'songNode', song } (the arrangement lives IN the node: utils/OmniSongModel.js)
export const KIND_MIX = 'mixNode'       // V201: OmniMusicMixNode — data = { nodeKind:'mixNode', mix } (the mixing desk lives IN the node: utils/OmniMixModel.js)
export const KIND_DOC = 'docNode'       // V203: DocNode — data = { nodeKind:'docNode', doc } (which document and page lives IN the node: utils/OmniDocModel.js)
export const KIND_POLY = 'polyNode'     // V204: PolyNode — data = { nodeKind:'polyNode', poly } (shape and every face live IN the node: utils/OmniPolyModel.js)
export const KIND_VOXEL = 'voxelNode'   // V211: OmniVoxelNode — data = { nodeKind:'voxelNode', voxel:{ room:'x,y,z' } } (the centre of one voxel room; systems/OmniVoxelSpace.js keeps one per room)
export const KIND_NOTE = 'noteNode'     // V213: OmniNote — data = { nodeKind:'noteNode', note } (the rich text lives IN the node: utils/OmniNoteModel.js; drawn on the same thin sheet as the DocNode)
export const KIND_FLASH = 'flashNode'   // V269: Flashcards node — data = { nodeKind:'flashNode', flash } (the whole deck lives IN the node: utils/OmniFlashcardModel.js; drawn on the same thin sheet as the DocNode)
export const KIND_EPISTEMICS = 'epistemicsNode'   // V271: OmniEpistemicsNode — data = { nodeKind:'epistemicsNode', epistemics } (one node kind, a LAYER field: event, observation, memory, rumor, gossip, narrative, meta, documentary, absence, counterfactual)
export const KIND_EDGE = 'edgeNode'   // V278: EdgeNode — data = { nodeKind:'edgeNode', edgeNode } (how you travel between two nodes: line, tunnel, torus, orbit; utils/OmniEdgeNodeModel.js)
export const GEO_EDGE = 'EdgeNode'
export const KIND_SOURCE = 'sourceNode'   // V281: SourceNode — data = { nodeKind:'sourceNode', source } (one place a claim came from, kept once so many claims can cite it; utils/OmniSourceModel.js)
export const GEO_SOURCE = 'SourceNode'
export const KIND_STORED_VIDEO = 'storedVideoNode'   // V277: StoredVideoNode — data = { nodeKind:'storedVideoNode', storedVideo } (a library video on a flat plane with chroma-key settings; utils/OmniStoredVideoModel.js)
export const GEO_STORED_VIDEO = 'StoredVideoNode'
export const KIND_MULTI_VIDEO = 'multiVideoNode'   // V286: MultiVideoNode (the first OmniMetaNode) — data = { nodeKind:'multiVideoNode', multiVideo } (clips on a timeline, key coordinates, a text layer; utils/OmniMultiVideoModel.js)
export const GEO_MULTI_VIDEO = 'MultiVideoNode'
export const KIND_MORPH = 'morphNode'   // V295: MorphNode — data = { nodeKind:'morphNode', morph } (one body that changes between two solid shapes and a colour; utils/OmniMorphModel.js)
export const GEO_MORPH = 'MorphNode'
export const KIND_LOOP = 'loopNode'   // V296: LoopNode - data = { nodeKind:'loopNode', loop } (do safe steps to many nodes, with a preview and a receipt; utils/OmniLoopModel.js)
export const GEO_LOOP = 'LoopNode'
export const KIND_METRIC = 'metricNode'   // V297: MetricNode - data = { nodeKind:'metricNode', metric } (a live device reading shown as a cube or a bar; utils/OmniMetricModel.js, systems/OmniMonitor.js)
export const GEO_METRIC = 'MetricNode'
export const KIND_TAKE = 'takeNode'   // V298: TakeNode - data = { nodeKind:'takeNode', take } (a keymap and a recorded performance as timed key events; utils/OmniPerformanceModel.js, systems/OmniExpressionMode.js)
export const GEO_TAKE = 'TakeNode'
export const KIND_ORBIT = 'orbitNode'   // V299: OrbitNode - data = { nodeKind:'orbitNode', orbit } (a path of circular arcs the camera rides around a node, or a node rides around this one; utils/OmniOrbitModel.js, utils/OmniOrbitRideModel.js)
export const GEO_ORBIT = 'OrbitNode'
export const KIND_SKY = 'skyNode'   // V300: SkyboxNode - data = { nodeKind:'skyNode', sky } (a small sky with its own accelerated day and its own light; utils/OmniSkyModel.js, systems/OmniSkybox.js)
export const GEO_SKY = 'SkyNode'
export const KIND_TUNNEL = 'timeTunnelNode'   // V301: TimeTunnelNode - data = { nodeKind:'timeTunnelNode', tunnel } (one sim clock drawn as a tunnel with speed points; skies can show its time; utils/OmniTimeTunnelModel.js, systems/OmniTimeTunnel.js)
export const GEO_TUNNEL = 'TimeTunnelNode'
export const KIND_META = 'metaNode'   // V302: OmniMetaNode - data = { nodeKind:'metaNode', meta } (layers on a timeline: nodes, text, other Meta nodes; keys move nodes or the camera; utils/OmniMetaModel.js, systems/OmniMeta.js)
export const GEO_META = 'MetaNode'
export const KIND_MAP = 'mapNode'   // V305: OmniMapNode - data = { nodeKind:'mapNode', map } (a whole landscape: areas on levels, neon paths, a limit, a parent map; utils/OmniMapModel.js, systems/OmniMap.js)
export const GEO_MAP = 'MapNode'
export const KIND_CONTAINER = 'containerNode'   // V306: OmniContainer - data = { nodeKind:'containerNode', container } (a sandbox object made of voxel cells with smaller containers inside; utils/OmniContainerModel.js, systems/OmniContainers.js)
export const GEO_CONTAINER = 'ContainerNode'
export const KIND_STOREFRONT = 'storefrontNode'   // V307: OmniStorefront - data = { nodeKind:'storefrontNode', storefront } (a whole store as a small building; only references a store; utils/OmniStorefrontModel.js, systems/OmniStorefronts.js)
export const GEO_STOREFRONT = 'StorefrontNode'
export const KIND_DATA = 'dataNode'   // V308: OmniData - data = { nodeKind:'dataNode', dataset } (a small table of numbers and text shown as bars, points or a table; utils/OmniDataModel.js, systems/OmniDatasets.js)
export const GEO_DATA = 'DataNode'
export const KIND_EPI_FIELD = 'epistemicsField'   // V304: an Epistemics field - data = { nodeKind:'epistemicsField', field } (a sphere of influence: herd, emotional gravity, incentive, authority, identity; utils/OmniEpistemicsRunModel.js, systems/OmniEpistemicsRun.js)
export const GEO_EPI_FIELD = 'EpistemicsField'
export const KIND_STORED_REALITY = 'storedRealityNode'   // V277: StoredRealityNode — data = { nodeKind:'storedRealityNode', storedReality } (a whole course kept small in one voxel; expand to lay it out; utils/OmniStoredRealityModel.js)
export const GEO_STORED_REALITY = 'StoredRealityNode'
export const KIND_RHYTHM = 'rhythmNode'   // V270: RhythmNode — data = { nodeKind:'rhythmNode', rhythm } (a beat source; the beat animates any node bound to it: utils/OmniRhythmModel.js)
export const KIND_DIMENSIONAL = 'dimensionalNode'   // V217: a pocket tuned to one dimensional channel — data = { nodeKind:'dimensionalNode', dimensional:{ axiom, perspective, signature, mode } } (utils/OmniDimensionalModel.js)
export const GEO_DIMENSIONAL = 'DimensionalNode'
export const KIND_CLAIM = 'claimNode'   // V260: ClaimNode (DimensionalScripting) — data = { nodeKind:'claimNode', claim } (public) or { nodeKind, claimSealed } (private: utils/OmniClaimVault.js)
export const GEO_CLAIM = 'ClaimNode'
export const isClaimNodeData = (d) => !!d && d.nodeKind === KIND_CLAIM
export const EXTRA_KINDS = [KIND_PATH, KIND_FLOOR_PANEL, KIND_TERMINAL_SHELL, KIND_SOUND, KIND_MUSIC, KIND_SONG, KIND_MIX, KIND_DOC, KIND_POLY, KIND_VOXEL, KIND_NOTE, KIND_FLASH, KIND_RHYTHM, KIND_EPISTEMICS, KIND_EPI_FIELD, KIND_STORED_VIDEO, KIND_MULTI_VIDEO, KIND_MORPH, KIND_LOOP, KIND_METRIC, KIND_TAKE, KIND_ORBIT, KIND_SKY, KIND_TUNNEL, KIND_META, KIND_MAP, KIND_CONTAINER, KIND_STOREFRONT, KIND_DATA, KIND_STORED_REALITY, KIND_EDGE, KIND_SOURCE, KIND_DIMENSIONAL, KIND_CLAIM]
export const GEO_NOTE = 'NoteNode'
export const GEO_FLASH = 'FlashcardsNode'
export const GEO_RHYTHM = 'RhythmNode'
export const GEO_EPISTEMICS = 'EpistemicsNode'
export const GEO_VOXEL = 'VoxelNode'
export const sanitizeVoxel = (v) => { const room = typeof v?.room === 'string' && /^-?\d{1,4},-?\d{1,4},-?\d{1,4}$/.test(v.room) ? v.room : '0,0,0'; const point = typeof v?.point === 'string' && /^[A-Za-z0-9_]{1,40}$/.test(v.point) ? v.point : ''; return point ? { room, point } : { room } }   // V214: point = the id of one of your points (a point node)
export const GEO_PATH = 'OmniPathNode'
export const GEO_FLOOR_PANEL = 'FloorPanelNode'
export const GEO_TERMINAL_SHELL = 'TerminalShellTunnel'
export const GEO_SOUND = 'SoundNode'
export const GEO_MUSIC = 'MusicNode'
export const GEO_SONG = 'SongNode'
export const GEO_MIX = 'MixNode'
export const GEO_DOC = 'DocNode'
export const GEO_POLY = 'PolyNode'
export const PANEL_GAP = 0.04   // fraction of a cell left between neighbouring panels
export const MAX_PANELS_HARD = 1000

/** The two runtimes register themselves here in init() so the Inspector block and the panels can reach them without importing systems/ (set to null in destroy()). */
export const SERVICES = { paths: null, panels: null, shells: null, sound: null, music: null, sequencer: null, song: null, mix: null, doc: null, poly: null, voxel: null, scan: null, note: null, vibration: null, avatar: null, axioms: null, dimensional: null, timenodes: null, timepad: null, timepadboard: null, claimview: null, tooltips: null, selectmode: null, sticky: null, transform: null, lines: null, flash: null, flashui: null, rhythm: null, rhythmui: null, epistemics: null, epirun: null, storedvideo: null, multivideo: null, multivideoui: null, teleprompt: null, logicalexpression: null, orbit: null, omnisense: null, warp: null, fx: null, morph: null, loop: null, monitor: null, expressionmode: null, orbitnode: null, skybox: null, timetunnel: null, meta: null, map: null, containers: null, storefronts: null, datasets: null, layers: null, drift: null, cores: null, cues: null, wallpaper: null, semchange: null, storedreality: null, profiler: null, edgenodes: null, sources: null, claims: null, spaces: null, fs: null, scenefile: null, demo: null, lineup: null, docwindow: null }

export const isExtraKind = (d) => !!d && (d.nodeKind === KIND_PATH || d.nodeKind === KIND_FLOOR_PANEL || d.nodeKind === KIND_TERMINAL_SHELL || d.nodeKind === KIND_SOUND || d.nodeKind === KIND_MUSIC || d.nodeKind === KIND_SONG || d.nodeKind === KIND_MIX || d.nodeKind === KIND_DOC || d.nodeKind === KIND_POLY || d.nodeKind === KIND_VOXEL || d.nodeKind === KIND_NOTE || d.nodeKind === KIND_FLASH || d.nodeKind === KIND_RHYTHM || d.nodeKind === KIND_EPISTEMICS || d.nodeKind === KIND_EPI_FIELD || d.nodeKind === KIND_STORED_VIDEO || d.nodeKind === KIND_MULTI_VIDEO || d.nodeKind === KIND_MORPH || d.nodeKind === KIND_LOOP || d.nodeKind === KIND_METRIC || d.nodeKind === KIND_TAKE || d.nodeKind === KIND_ORBIT || d.nodeKind === KIND_SKY || d.nodeKind === KIND_TUNNEL || d.nodeKind === KIND_META || d.nodeKind === KIND_MAP || d.nodeKind === KIND_CONTAINER || d.nodeKind === KIND_STOREFRONT || d.nodeKind === KIND_DATA || d.nodeKind === KIND_STORED_REALITY || d.nodeKind === KIND_EDGE || d.nodeKind === KIND_SOURCE || d.nodeKind === KIND_DIMENSIONAL || d.nodeKind === KIND_CLAIM)
export const isEpistemicsNodeData = (d) => !!d && d.nodeKind === KIND_EPISTEMICS
export const isRhythmNodeData = (d) => !!d && d.nodeKind === KIND_RHYTHM
export const isFlashNodeData = (d) => !!d && d.nodeKind === KIND_FLASH
export const isNoteNodeData = (d) => !!d && d.nodeKind === KIND_NOTE
export const isDimensionalNodeData = (d) => !!d && d.nodeKind === KIND_DIMENSIONAL
export const isVoxelNodeData = (d) => !!d && d.nodeKind === KIND_VOXEL
export const isMusicNodeData = (d) => !!d && d.nodeKind === KIND_MUSIC
export const isSongNodeData = (d) => !!d && d.nodeKind === KIND_SONG
export const isMixNodeData = (d) => !!d && d.nodeKind === KIND_MIX
export const isDocNodeData = (d) => !!d && d.nodeKind === KIND_DOC
export const isPolyNodeData = (d) => !!d && d.nodeKind === KIND_POLY
export const isTimeNodeData = (d) => !!d && d.nodeKind === KIND_POLY && !!d.time && typeof d.time === 'object'   // V259
export const isSoundNodeData = (d) => !!d && d.nodeKind === KIND_SOUND
export const isTerminalShellData = (d) => !!d && d.nodeKind === KIND_TERMINAL_SHELL
export const isFloorPanelData = (d) => !!d && d.nodeKind === KIND_FLOOR_PANEL
export const isPathData = (d) => !!d && d.nodeKind === KIND_PATH

const clip = (s, n) => { const t = String(s ?? ''); return t.length > n ? t.slice(0, n - 1) + '…' : t }
const num = (v) => typeof v === 'number' && Number.isFinite(v)

// ── Floor panel data ──────────────────────────────────────────────────────────

/** Panel Y for a given thickness: just above the floor plane (it sits at FLOOR_LEVEL) so the panel never z-fights with it. */
export const panelY = (thickness) => FLOOR_LEVEL + 0.02 + thickness / 2
/** World position of local cell (0,0)'s centre for a placement. */
export const panelOrigin = (gx, gz, cellSize, thickness, ox = 0, oz = 0) => [(gx + 0.5) * cellSize + ox, panelY(thickness), (gz + 0.5) * cellSize + oz]

/**
 * Validate the floor-panel fields of a create request / stored node into clean ones. Returns null when it cannot be a floorPanel.
 * `cells` wins over pieceId/rot/mirror when valid; otherwise the cells come from the piece.
 */
export function sanitizeFloorPanel (d) {
  if (!d || typeof d !== 'object') return null
  const pieceId = isPieceId(d.pieceId) ? d.pieceId : null
  const rot = ((Math.round(+d.rot || 0) % 4) + 4) % 4
  const mirror = d.mirror === true
  let cells = []
  if (Array.isArray(d.cells)) {
    const seen = new Set()
    for (const c of d.cells.slice(0, PL.cellsPerPiece)) {
      if (!c || typeof c !== 'object' || !Number.isInteger(c.x) || !Number.isInteger(c.z) || Math.abs(c.x) > 64 || Math.abs(c.z) > 64) { cells = []; break }
      const k = c.x + ',' + c.z
      if (seen.has(k)) { cells = []; break }
      seen.add(k)
      const media = c.media ? sanitizeRef(c.media) : null
      cells.push({ x: c.x, z: c.z, ...(media ? { media } : {}) })
    }
  }
  if (!cells.length && pieceId) cells = transformPiece(pieceId, rot, mirror).map(([x, z]) => ({ x, z }))
  if (!cells.length) return null
  const gx = Number(d.gx); const gz = Number(d.gz)
  if (!Number.isInteger(gx) || !Number.isInteger(gz) || Math.abs(gx) > PL.grid || Math.abs(gz) > PL.grid) return null
  const cellSize = clampSize(d.cellSize, FLOOR_GRID_UNIT)
  const thickness = num(d.thickness) ? Math.min(2, Math.max(0.02, d.thickness)) : 0.2
  const panelOpacity = num(d.panelOpacity) ? Math.min(1, Math.max(0.1, d.panelOpacity)) : 0.9
  // ox, oz: a free (snap off) offset inside the cell, in world units; 0 when snapped
  const ox = num(d.ox) ? Math.min(cellSize / 2, Math.max(-cellSize / 2, d.ox)) : 0
  const oz = num(d.oz) ? Math.min(cellSize / 2, Math.max(-cellSize / 2, d.oz)) : 0
  return { nodeKind: KIND_FLOOR_PANEL, pieceId: pieceId ?? 'mono', rot, mirror, gx, gz, ox, oz, cellSize, thickness, panelOpacity, cells }
}

/** Short signature of everything that shapes the merged geometry (a change means a rebuild). */
export const panelSig = (d) => `${d.cellSize}|${d.thickness}|${d.cells.map(c => c.x + ',' + c.z).join(';')}`

/** Fields to merge into a new node's data for a create request, or null for an ordinary node. { geometry, label, data }. */
export function extraCreateFields (spec) {
  if (!spec || typeof spec !== 'object') return null
  if (spec.nodeKind === KIND_PATH) {
    if (!Paths.isId(spec.pathId)) return null
    const p = Paths.getPath(spec.pathId)
    return { geometry: GEO_PATH, label: clip(p?.name || 'Path', 40), data: { nodeKind: KIND_PATH, pathId: spec.pathId } }
  }
  if (spec.nodeKind === KIND_TERMINAL_SHELL) {
    if (!Shells.isShellId(spec.shellId)) return null
    return { geometry: GEO_TERMINAL_SHELL, label: clip(Shells.getShell(spec.shellId)?.name || 'TerminalShellTunnel', 40), data: { nodeKind: KIND_TERMINAL_SHELL, shellId: spec.shellId } }
  }
  if (spec.nodeKind === KIND_SOUND) {
    // the settings travel WITH the node (a plain-object copy; the creator sanitizes them with utils/OmniSoundModel.js / OmniSoundParticleModel.js)
    const plain = (o) => { try { return o && typeof o === 'object' && !Array.isArray(o) ? JSON.parse(JSON.stringify(o)) : null } catch (_) { return null } }
    const sound = plain(spec.sound); const sp = plain(spec.soundParticles)
    return { geometry: GEO_SOUND, label: clip(spec.label || 'Sound node', 40), data: { nodeKind: KIND_SOUND, ...(sound ? { sound } : {}), ...(sp ? { soundParticles: sp } : {}) } }
  }
  if (spec.nodeKind === KIND_MUSIC) {
    // the pattern travels WITH the node (a sanitized copy; a missing / hostile one becomes the default pattern)
    return { geometry: GEO_MUSIC, label: clip(spec.label || 'Music node', 40), data: { nodeKind: KIND_MUSIC, music: spec.music && typeof spec.music === 'object' ? sanitizeMusic(spec.music) : defaultMusic() } }
  }
  if (spec.nodeKind === KIND_SONG) {
    // the arrangement travels WITH the node (a sanitized copy; a missing / hostile one becomes the default song)
    return { geometry: GEO_SONG, label: clip(spec.label || 'Song node', 40), data: { nodeKind: KIND_SONG, song: spec.song && typeof spec.song === 'object' ? sanitizeSong(spec.song) : defaultSong() } }
  }
  if (spec.nodeKind === KIND_MIX) {
    // the desk travels WITH the node (a sanitized copy; a missing / hostile one becomes the default mix)
    return { geometry: GEO_MIX, label: clip(spec.label || 'Mix node', 40), data: { nodeKind: KIND_MIX, mix: spec.mix && typeof spec.mix === 'object' ? sanitizeMix(spec.mix) : defaultMix() } }
  }
  if (spec.nodeKind === KIND_NOTE) {
    return { geometry: GEO_NOTE, label: clip(spec.label || 'Note', 40), data: { nodeKind: KIND_NOTE, note: spec.note && typeof spec.note === 'object' ? sanitizeNote(spec.note) : defaultNote() } }
  }
  if (spec.nodeKind === KIND_EPISTEMICS) {
    const ep = sanitizeEpistemics(spec.epistemics)
    return { geometry: GEO_EPISTEMICS, label: clip(spec.label || ep.text || 'Epistemics', 40), data: { nodeKind: KIND_EPISTEMICS, epistemics: ep } }
  }
  if (spec.nodeKind === KIND_EDGE) {
    return { geometry: GEO_EDGE, label: clip(spec.label || 'Edge node', 40), data: { nodeKind: KIND_EDGE, edgeNode: sanitizeEdgeNode(spec.edgeNode) } }
  }
  if (spec.nodeKind === KIND_SOURCE) {
    const sc = sanitizeSource(spec.source)
    return { geometry: GEO_SOURCE, label: clip(spec.label || sc.title || 'Source', 40), data: { nodeKind: KIND_SOURCE, source: sc } }
  }
  if (spec.nodeKind === KIND_STORED_VIDEO) {
    return { geometry: GEO_STORED_VIDEO, label: clip(spec.label || 'Stored video', 40), data: { nodeKind: KIND_STORED_VIDEO, storedVideo: sanitizeStoredVideo(spec.storedVideo) } }
  }
  if (spec.nodeKind === KIND_MULTI_VIDEO) {
    return { geometry: GEO_MULTI_VIDEO, label: clip(spec.label || 'MultiVideo', 40), data: { nodeKind: KIND_MULTI_VIDEO, multiVideo: sanitizeMultiVideo(spec.multiVideo) } }
  }
  if (spec.nodeKind === KIND_EPI_FIELD) {
    const f = sanitizeField(spec.field)
    return { geometry: GEO_EPI_FIELD, label: clip(spec.label || f.label, 40), data: { nodeKind: KIND_EPI_FIELD, field: f } }
  }
  if (spec.nodeKind === KIND_CONTAINER) {
    const ct = sanitizeContainer(spec.container)
    return { geometry: GEO_CONTAINER, label: clip(spec.label || ct.name, 40), data: { nodeKind: KIND_CONTAINER, container: ct } }
  }
  if (spec.nodeKind === KIND_DATA) {
    const ds = sanitizeDataset(spec.dataset)
    return { geometry: GEO_DATA, label: clip(spec.label || ds.name || 'Data', 60), data: { nodeKind: KIND_DATA, dataset: ds } }
  }
  if (spec.nodeKind === KIND_STOREFRONT) {
    const sf = sanitizeFront(spec.storefront)
    return { geometry: GEO_STOREFRONT, label: clip(spec.label || sf.name || 'Store', 40), data: { nodeKind: KIND_STOREFRONT, storefront: sf } }
  }
  if (spec.nodeKind === KIND_MAP) {
    const mp = sanitizeMap(spec.map)
    return { geometry: GEO_MAP, label: clip(spec.label || mp.name, 40), data: { nodeKind: KIND_MAP, map: mp } }
  }
  if (spec.nodeKind === KIND_META) {
    return { geometry: GEO_META, label: clip(spec.label || 'Meta', 40), data: { nodeKind: KIND_META, meta: sanitizeMeta(spec.meta) } }
  }
  if (spec.nodeKind === KIND_TUNNEL) {
    return { geometry: GEO_TUNNEL, label: clip(spec.label || 'Time tunnel', 40), data: { nodeKind: KIND_TUNNEL, tunnel: sanitizeTunnel(spec.tunnel) } }
  }
  if (spec.nodeKind === KIND_SKY) {
    return { geometry: GEO_SKY, label: clip(spec.label || 'Sky', 40), data: { nodeKind: KIND_SKY, sky: sanitizeSky(spec.sky) } }
  }
  if (spec.nodeKind === KIND_ORBIT) {
    return { geometry: GEO_ORBIT, label: clip(spec.label || 'Orbit', 40), data: { nodeKind: KIND_ORBIT, orbit: sanitizeOrbit(spec.orbit) } }
  }
  if (spec.nodeKind === KIND_TAKE) {
    return { geometry: GEO_TAKE, label: clip(spec.label || 'Take', 40), data: { nodeKind: KIND_TAKE, take: sanitizeTake({ ...spec.take, id: spec.id }) } }
  }
  if (spec.nodeKind === KIND_METRIC) {
    return { geometry: GEO_METRIC, label: clip(spec.label || 'Metric', 40), data: { nodeKind: KIND_METRIC, metric: sanitizeMetric(spec.metric) } }
  }
  if (spec.nodeKind === KIND_LOOP) {
    return { geometry: GEO_LOOP, label: clip(spec.label || 'Loop', 40), data: { nodeKind: KIND_LOOP, loop: sanitizeLoop({ ...spec.loop, id: spec.id }) } }
  }
  if (spec.nodeKind === KIND_MORPH) {
    return { geometry: GEO_MORPH, label: clip(spec.label || 'Morph', 40), data: { nodeKind: KIND_MORPH, morph: sanitizeMorph(spec.morph) } }
  }
  if (spec.nodeKind === KIND_STORED_REALITY) {
    return { geometry: GEO_STORED_REALITY, label: clip(spec.label || 'Stored reality', 40), data: { nodeKind: KIND_STORED_REALITY, storedReality: sanitizeStoredReality(spec.storedReality) } }
  }
  if (spec.nodeKind === KIND_RHYTHM) {
    return { geometry: GEO_RHYTHM, label: clip(spec.label || 'Rhythm', 40), data: { nodeKind: KIND_RHYTHM, rhythm: spec.rhythm && typeof spec.rhythm === 'object' ? sanitizeRhythm(spec.rhythm) : defaultRhythm() } }
  }
  if (spec.nodeKind === KIND_FLASH) {
    return { geometry: GEO_FLASH, label: clip(spec.label || 'Flashcards', 40), data: { nodeKind: KIND_FLASH, flash: spec.flash && typeof spec.flash === 'object' ? sanitizeDeck(spec.flash) : defaultDeck() } }
  }
  if (spec.nodeKind === KIND_DIMENSIONAL) {
    return { geometry: GEO_DIMENSIONAL, label: clip(spec.label || 'Dimensional node', 40), data: { nodeKind: KIND_DIMENSIONAL, dimensional: spec.dimensional && typeof spec.dimensional === 'object' ? sanitizeDimensional(spec.dimensional) : defaultDimensional() } }
  }
  if (spec.nodeKind === KIND_CLAIM) {
    const sealed = spec.claimSealed && typeof spec.claimSealed === 'object' && spec.claimSealed.format === 'omni-claim-vault/1' ? { claimSealed: spec.claimSealed } : null
    const claim = sealed ? null : (spec.claim && typeof spec.claim === 'object' ? sanitizeClaim(spec.claim) : newClaim({ claim: clip(spec.title || 'A claim', 300) }))
    return { geometry: GEO_CLAIM, label: clip(spec.label || claim?.claim || spec.claimSealed?.claim || 'Claim', 40), data: { nodeKind: KIND_CLAIM, ...(sealed ?? { claim }) } }
  }
  if (spec.nodeKind === KIND_VOXEL) {
    return { geometry: GEO_VOXEL, label: clip(spec.label || 'Voxel node', 40), data: { nodeKind: KIND_VOXEL, voxel: sanitizeVoxel(spec.voxel) } }
  }
  if (spec.nodeKind === KIND_POLY) {
    return { geometry: GEO_POLY, label: clip(spec.label || 'Poly node', 40), data: { nodeKind: KIND_POLY, poly: spec.poly && typeof spec.poly === 'object' ? sanitizePoly(spec.poly) : defaultPoly(), ...(spec.time && typeof spec.time === 'object' ? { time: sanitizeTime(spec.time) } : {}) } }   // V259: a TimeCube is a polyNode that also carries data.time
  }
  if (spec.nodeKind === KIND_DOC) {
    // which document and page travel WITH the node (a sanitized copy; a missing / hostile one becomes an empty sheet)
    return { geometry: GEO_DOC, label: clip(spec.label || 'Doc node', 40), data: { nodeKind: KIND_DOC, doc: spec.doc && typeof spec.doc === 'object' ? sanitizeDoc(spec.doc) : defaultDoc() } }
  }
  if (spec.nodeKind === KIND_FLOOR_PANEL) {
    const fp = sanitizeFloorPanel(spec)
    if (!fp) return null
    const piece = PIECES[fp.pieceId]
    return { geometry: GEO_FLOOR_PANEL, label: clip(`Floor ${piece?.name ?? 'panel'} ${fp.gx},${fp.gz}`, 40), data: fp }
  }
  return null
}

// ── Geometry ──────────────────────────────────────────────────────────────────

/** One merged BufferGeometry of boxes, one per cell, centred on local cell (0,0). Pure THREE, no DOM. */
export function buildPanelGeometry (cells, cellSize, thickness) {
  const sx = cellSize * (1 - PANEL_GAP) / 2; const sy = thickness / 2
  const pos = []; const nor = []; const uv = []; const idx = []
  const faces = [
    { n: [0, 1, 0], v: [[-1, 1, 1], [1, 1, 1], [1, 1, -1], [-1, 1, -1]] },
    { n: [0, -1, 0], v: [[-1, -1, -1], [1, -1, -1], [1, -1, 1], [-1, -1, 1]] },
    { n: [0, 0, 1], v: [[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]] },
    { n: [0, 0, -1], v: [[1, -1, -1], [-1, -1, -1], [-1, 1, -1], [1, 1, -1]] },
    { n: [1, 0, 0], v: [[1, -1, 1], [1, -1, -1], [1, 1, -1], [1, 1, 1]] },
    { n: [-1, 0, 0], v: [[-1, -1, -1], [-1, -1, 1], [-1, 1, 1], [-1, 1, -1]] },
  ]
  const uvs = [[0, 0], [1, 0], [1, 1], [0, 1]]
  for (const c of cells) {
    const cx = c.x * cellSize; const cz = c.z * cellSize
    for (const f of faces) {
      const base = pos.length / 3
      f.v.forEach((v, i) => { pos.push(cx + v[0] * sx, v[1] * sy, cz + v[2] * sx); nor.push(...f.n); uv.push(...uvs[i]) })
      idx.push(base, base + 1, base + 2, base, base + 2, base + 3)
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  g.setIndex(idx)
  g.computeBoundingSphere(); g.computeBoundingBox()
  return g
}

let SHARED_MARKER = null
const markerGeometry = () => (SHARED_MARKER ??= new THREE.OctahedronGeometry(0.45, 0))

let SHARED_TERMINAL = null
const terminalMarkerGeometry = () => (SHARED_TERMINAL ??= new THREE.CylinderGeometry(0.4, 0.4, 0.9, 16, 1, true))

const LIVE = new Set()
export const liveFloorPanelMeshes = () => [...LIVE].filter(m => m.userData?.extraKind?.kind === KIND_FLOOR_PANEL)
export const liveExtraMeshes = () => [...LIVE]

/** The Three mesh for an extra-kind node. Never throws: a broken floorPanel gets a tiny placeholder box. */
export function buildExtraMesh (data, color) {
  const col = color ?? 0xffffff
  if (data.nodeKind === KIND_PATH) {
    const mesh = new THREE.Mesh(markerGeometry(), new THREE.MeshStandardMaterial({ color: col, roughness: 0.4, metalness: 0.2, emissive: 0x111111 }))
    mesh.userData.extraKind = { kind: KIND_PATH, data }
    mesh.userData.omniRelease = releaseExtraMesh
    LIVE.add(mesh)
    return mesh
  }
  if (data.nodeKind === KIND_TERMINAL_SHELL) {
    // a small open tube (a tunnel seen from outside) in the shell's colour; the big tunnel itself is drawn by modules/TerminalShellTunnel.js
    const mesh = new THREE.Mesh(terminalMarkerGeometry(), new THREE.MeshStandardMaterial({ color: col, roughness: 0.4, metalness: 0.3, emissive: 0x112211, side: THREE.DoubleSide }))
    mesh.userData.extraKind = { kind: KIND_TERMINAL_SHELL, data }
    mesh.userData.omniRelease = releaseExtraMesh
    LIVE.add(mesh)
    return mesh
  }
  if (data.nodeKind === KIND_SOUND) {
    const mesh = buildSoundNodeMesh(col)
    mesh.userData.extraKind = { kind: KIND_SOUND, data }
    mesh.userData.omniRelease = releaseExtraMesh
    LIVE.add(mesh)
    return mesh
  }
  if (data.nodeKind === KIND_MUSIC) {
    const mesh = buildMusicNodeMesh(col)
    mesh.userData.extraKind = { kind: KIND_MUSIC, data }
    mesh.userData.omniRelease = releaseExtraMesh
    LIVE.add(mesh)
    return mesh
  }
  if (data.nodeKind === KIND_SONG) {
    const mesh = buildSongNodeMesh(col)
    mesh.userData.extraKind = { kind: KIND_SONG, data }
    mesh.userData.omniRelease = releaseExtraMesh
    LIVE.add(mesh)
    return mesh
  }
  if (data.nodeKind === KIND_MIX) {
    const mesh = buildMixNodeMesh(col)
    mesh.userData.extraKind = { kind: KIND_MIX, data }
    mesh.userData.omniRelease = releaseExtraMesh
    LIVE.add(mesh)
    return mesh
  }
  if (data.nodeKind === KIND_NOTE) {
    if (!data.note || typeof data.note !== 'object') data.note = defaultNote()
    const nt = sanitizeNote(data.note)
    const mesh = buildDocNodeMesh(col, { width: nt.width, aspect: nt.aspect, paper: nt.paper })
    mesh.userData.extraKind = { kind: KIND_NOTE, data }
    mesh.userData.omniRelease = releaseExtraMesh
    LIVE.add(mesh)
    return mesh
  }
  if (data.nodeKind === KIND_EDGE) {
    data.edgeNode = sanitizeEdgeNode(data.edgeNode)
    const mesh = buildEdgeNodeMesh(data.edgeNode.color)
    mesh.userData.extraKind = { kind: KIND_EDGE, data }
    mesh.userData.omniRelease = releaseExtraMesh
    LIVE.add(mesh)
    return mesh
  }
  if (data.nodeKind === KIND_SOURCE) {
    data.source = sanitizeSource(data.source)
    const mesh = buildSourceNodeMesh()
    applySourceLook(mesh, data.source)
    mesh.userData.extraKind = { kind: KIND_SOURCE, data }
    mesh.userData.omniRelease = releaseExtraMesh
    LIVE.add(mesh)
    return mesh
  }
  if (data.nodeKind === KIND_STORED_VIDEO) {
    data.storedVideo = sanitizeStoredVideo(data.storedVideo)
    const mesh = buildStoredVideoNodeMesh(data.storedVideo.width)
    applyStoredVideoLook(mesh, data.storedVideo)
    mesh.userData.extraKind = { kind: KIND_STORED_VIDEO, data }
    mesh.userData.omniRelease = releaseExtraMesh
    LIVE.add(mesh)
    return mesh
  }
  if (data.nodeKind === KIND_EPI_FIELD) {
    data.field = sanitizeField(data.field)
    const mesh = buildFieldMesh(data.field.kind, data.field.radius, data.field.strength)
    mesh.userData.extraKind = { kind: KIND_EPI_FIELD, data }
    mesh.userData.omniRelease = releaseExtraMesh
    LIVE.add(mesh)
    return mesh
  }
  if (data.nodeKind === KIND_CONTAINER) {
    data.container = sanitizeContainer(data.container)
    const mesh = buildContainerMesh(data.container)
    mesh.userData.extraKind = { kind: KIND_CONTAINER, data }
    mesh.userData.omniRelease = releaseExtraMesh
    LIVE.add(mesh)
    return mesh
  }
  if (data.nodeKind === KIND_DATA) {
    data.dataset = sanitizeDataset(data.dataset)
    const mesh = buildDataMesh(data.dataset)
    mesh.userData.extraKind = { kind: KIND_DATA, data }
    mesh.userData.omniRelease = releaseExtraMesh
    LIVE.add(mesh)
    return mesh
  }
  if (data.nodeKind === KIND_STOREFRONT) {
    data.storefront = sanitizeFront(data.storefront)
    const mesh = buildStorefrontMesh(data.storefront, SERVICES.storefronts?.storeInfo?.(data.storefront.storeId) ?? null)
    mesh.userData.extraKind = { kind: KIND_STOREFRONT, data }
    mesh.userData.omniRelease = releaseExtraMesh
    LIVE.add(mesh)
    return mesh
  }
  if (data.nodeKind === KIND_MAP) {
    data.map = sanitizeMap(data.map)
    const mesh = buildMapMesh(data.map)
    mesh.userData.extraKind = { kind: KIND_MAP, data }
    mesh.userData.omniRelease = releaseExtraMesh
    LIVE.add(mesh)
    return mesh
  }
  if (data.nodeKind === KIND_META) {
    data.meta = sanitizeMeta(data.meta)
    const mesh = buildMetaMesh()
    mesh.userData.extraKind = { kind: KIND_META, data }
    mesh.userData.omniRelease = releaseExtraMesh
    LIVE.add(mesh)
    return mesh
  }
  if (data.nodeKind === KIND_TUNNEL) {
    data.tunnel = sanitizeTunnel(data.tunnel)
    const mesh = buildTunnelMesh(data.tunnel.length, data.tunnel.radius)
    mesh.userData.extraKind = { kind: KIND_TUNNEL, data }
    mesh.userData.omniRelease = releaseExtraMesh
    LIVE.add(mesh)
    return mesh
  }
  if (data.nodeKind === KIND_SKY) {
    data.sky = sanitizeSky(data.sky)
    const mesh = buildSkyMesh(data.sky.size)
    mesh.userData.extraKind = { kind: KIND_SKY, data }
    mesh.userData.omniRelease = releaseExtraMesh
    LIVE.add(mesh)
    return mesh
  }
  if (data.nodeKind === KIND_ORBIT) {
    data.orbit = sanitizeOrbit(data.orbit)
    const mesh = buildOrbitNodeMesh('idle')
    mesh.userData.extraKind = { kind: KIND_ORBIT, data }
    mesh.userData.omniRelease = releaseExtraMesh
    LIVE.add(mesh)
    return mesh
  }
  if (data.nodeKind === KIND_TAKE) {
    data.take = sanitizeTake(data.take)
    const mesh = buildTakeMesh(data.take.events.length ? 'idle' : 'empty')
    mesh.userData.extraKind = { kind: KIND_TAKE, data }
    mesh.userData.omniRelease = releaseExtraMesh
    LIVE.add(mesh)
    return mesh
  }
  if (data.nodeKind === KIND_METRIC) {
    data.metric = sanitizeMetric(data.metric)
    const mesh = buildMetricMesh(bodyFor(null, data.metric), data.metric.shape)
    mesh.userData.extraKind = { kind: KIND_METRIC, data }
    mesh.userData.omniRelease = releaseExtraMesh
    LIVE.add(mesh)
    return mesh
  }
  if (data.nodeKind === KIND_LOOP) {
    data.loop = sanitizeLoop(data.loop)
    const mesh = buildLoopMesh(data.loop)
    mesh.userData.extraKind = { kind: KIND_LOOP, data }
    mesh.userData.omniRelease = releaseExtraMesh
    LIVE.add(mesh)
    return mesh
  }
  if (data.nodeKind === KIND_MORPH) {
    data.morph = sanitizeMorph(data.morph)
    const mesh = buildMorphMesh(data.morph)
    mesh.userData.extraKind = { kind: KIND_MORPH, data }
    mesh.userData.omniRelease = releaseExtraMesh
    LIVE.add(mesh)
    return mesh
  }
  if (data.nodeKind === KIND_MULTI_VIDEO) {
    data.multiVideo = sanitizeMultiVideo(data.multiVideo)
    const mesh = buildMultiVideoMesh(data.multiVideo)
    mesh.userData.extraKind = { kind: KIND_MULTI_VIDEO, data }
    mesh.userData.omniRelease = releaseExtraMesh
    LIVE.add(mesh)
    return mesh
  }
  if (data.nodeKind === KIND_STORED_REALITY) {
    data.storedReality = sanitizeStoredReality(data.storedReality)
    const mesh = buildStoredRealityNodeMesh()
    applyStoredRealityLook(mesh, data.storedReality)
    mesh.userData.extraKind = { kind: KIND_STORED_REALITY, data }
    mesh.userData.omniRelease = releaseExtraMesh
    LIVE.add(mesh)
    return mesh
  }
  if (data.nodeKind === KIND_EPISTEMICS) {
    data.epistemics = sanitizeEpistemics(data.epistemics)
    const look = epiVisualOf(data.epistemics)
    const mesh = buildEpistemicsNodeMesh(look.color)
    applyEpistemicsLook(mesh, look)
    mesh.userData.extraKind = { kind: KIND_EPISTEMICS, data }
    mesh.userData.omniRelease = releaseExtraMesh
    LIVE.add(mesh)
    return mesh
  }
  if (data.nodeKind === KIND_RHYTHM) {
    if (!data.rhythm || typeof data.rhythm !== 'object') data.rhythm = defaultRhythm()
    const mesh = buildRhythmNodeMesh(col)
    mesh.userData.extraKind = { kind: KIND_RHYTHM, data }
    mesh.userData.omniRelease = releaseExtraMesh
    LIVE.add(mesh)
    return mesh
  }
  if (data.nodeKind === KIND_FLASH) {
    if (!data.flash || typeof data.flash !== 'object') data.flash = defaultDeck()
    const dk = sanitizeDeck(data.flash)
    const mesh = buildDocNodeMesh(col, { width: dk.width, aspect: 0.625, paper: dk.paper })
    mesh.userData.extraKind = { kind: KIND_FLASH, data }
    mesh.userData.omniRelease = releaseExtraMesh
    LIVE.add(mesh)
    return mesh
  }
  if (data.nodeKind === KIND_DIMENSIONAL) {
    data.dimensional = sanitizeDimensional(data.dimensional)
    const mesh = buildDimensionalNodeMesh(col, data.dimensional)
    mesh.userData.extraKind = { kind: KIND_DIMENSIONAL, data }
    mesh.userData.omniRelease = releaseExtraMesh
    LIVE.add(mesh)
    return mesh
  }
  if (data.nodeKind === KIND_VOXEL) {
    data.voxel = sanitizeVoxel(data.voxel)
    const mesh = buildVoxelNodeMesh(col, !!data.voxel.point)
    mesh.userData.extraKind = { kind: KIND_VOXEL, data }
    mesh.userData.omniRelease = releaseExtraMesh
    LIVE.add(mesh)
    return mesh
  }
  if (data.nodeKind === KIND_CLAIM) {
    const mesh = buildClaimNodeMesh(col)
    mesh.userData.extraKind = { kind: KIND_CLAIM, data }
    mesh.userData.omniRelease = releaseExtraMesh
    LIVE.add(mesh)
    return mesh
  }
  if (data.nodeKind === KIND_POLY) {
    if (!data.poly || typeof data.poly !== 'object') data.poly = defaultPoly()
    const mesh = buildPolyNodeMesh(col, sanitizePoly(data.poly))
    mesh.userData.extraKind = { kind: KIND_POLY, data }
    mesh.userData.omniRelease = releaseExtraMesh
    LIVE.add(mesh)
    return mesh
  }
  if (data.nodeKind === KIND_DOC) {
    if (!data.doc || typeof data.doc !== 'object') data.doc = defaultDoc()
    const mesh = buildDocNodeMesh(col, sanitizeDoc(data.doc))
    mesh.userData.extraKind = { kind: KIND_DOC, data }
    mesh.userData.omniRelease = releaseExtraMesh
    LIVE.add(mesh)
    return mesh
  }
  const fp = sanitizeFloorPanel(data)
  let geo
  if (fp) {
    // fill missing fields on the stored data object itself (it is the node's data), keep what was there
    for (const k of ['pieceId', 'rot', 'mirror', 'gx', 'gz', 'ox', 'oz', 'cellSize', 'thickness', 'panelOpacity', 'cells']) data[k] = fp[k]
    geo = buildPanelGeometry(fp.cells, fp.cellSize, fp.thickness)
  } else {
    geo = new THREE.BoxGeometry(1, 0.2, 1)
  }
  const op = fp?.panelOpacity ?? 0.9
  const mat = new THREE.MeshStandardMaterial({ color: col, roughness: 0.55, metalness: 0.1, transparent: op < 1, opacity: op })
  const mesh = new THREE.Mesh(geo, mat)
  mesh.userData.extraKind = { kind: KIND_FLOOR_PANEL, data, sig: fp ? panelSig(fp) : 'bad', broken: !fp }
  mesh.userData.omniRelease = releaseExtraMesh
  LIVE.add(mesh)
  return mesh
}

/** Rebuild the merged geometry when the cells / size / thickness of the node's data changed. Returns true when it did. */
export function refreshFloorPanelMesh (mesh) {
  const ek = mesh?.userData?.extraKind
  if (!ek || ek.kind !== KIND_FLOOR_PANEL || !ek.data) return false
  const fp = sanitizeFloorPanel(ek.data)
  if (!fp) return false
  const sig = panelSig(fp)
  const op = fp.panelOpacity
  if (mesh.material) { mesh.material.opacity = op; mesh.material.transparent = op < 1 }
  if (sig === ek.sig) return false
  const old = mesh.geometry
  mesh.geometry = buildPanelGeometry(fp.cells, fp.cellSize, fp.thickness)
  old?.dispose?.()
  ek.sig = sig; ek.broken = false
  return true
}

/** Run by utils/OmniNodeKinds.js releaseKindMesh when the node is deleted / the scene is cleared. Idempotent. */
export function releaseExtraMesh (mesh) {
  const ek = mesh?.userData?.extraKind
  if (!ek) return
  try { window.dispatchEvent(new CustomEvent('omni:extra-mesh-released', { detail: { mesh, kind: ek.kind, id: mesh.userData.nodeId } })) } catch (_) { /* no window */ }
  if (ek.kind === KIND_SOUND) releaseSoundMesh(mesh)
  if (ek.kind === KIND_MUSIC) releaseMusicMesh(mesh)
  if (ek.kind === KIND_RHYTHM) releaseRhythmMesh(mesh)
  if (ek.kind === KIND_EPISTEMICS) releaseEpistemicsMesh(mesh)
  if (ek.kind === KIND_EDGE) releaseEdgeNodeMesh(mesh)
  if (ek.kind === KIND_SOURCE) releaseSourceMesh(mesh)
  if (ek.kind === KIND_STORED_VIDEO) releaseStoredVideoMesh(mesh)
  if (ek.kind === KIND_MULTI_VIDEO) releaseMultiVideoMesh(mesh)
  if (ek.kind === KIND_MORPH) releaseMorphMesh(mesh)
  if (ek.kind === KIND_LOOP) releaseLoopMesh(mesh)
  if (ek.kind === KIND_METRIC) releaseMetricMesh(mesh)
  if (ek.kind === KIND_TAKE) releaseTakeMesh(mesh)
  if (ek.kind === KIND_ORBIT) releaseOrbitNodeMesh(mesh)
  if (ek.kind === KIND_SKY) releaseSkyMesh(mesh)
  if (ek.kind === KIND_TUNNEL) releaseTunnelMesh(mesh)
  if (ek.kind === KIND_META) releaseMetaMesh(mesh)
  if (ek.kind === KIND_MAP) releaseMapMesh(mesh)
  if (ek.kind === KIND_CONTAINER) releaseContainerMesh(mesh)
  if (ek.kind === KIND_STOREFRONT) releaseStorefrontMesh(mesh)
  if (ek.kind === KIND_DATA) releaseDataMesh(mesh)
  if (ek.kind === KIND_EPI_FIELD) releaseFieldMesh(mesh)
  if (ek.kind === KIND_STORED_REALITY) releaseStoredRealityMesh(mesh)
  if (ek.kind === KIND_SONG) releaseSongMesh(mesh)
  if (ek.kind === KIND_MIX) releaseMixMesh(mesh)
  if (ek.kind === KIND_DOC || ek.kind === KIND_NOTE || ek.kind === KIND_FLASH) releaseDocMesh(mesh)
  if (ek.kind === KIND_POLY) releasePolyMesh(mesh)
  if (ek.kind === KIND_CLAIM) releaseClaimMesh(mesh)
  if (ek.kind === KIND_VOXEL) releaseVoxelMesh(mesh)
  if (ek.kind === KIND_DIMENSIONAL) releaseDimensionalMesh(mesh)
  LIVE.delete(mesh)
  delete mesh.userData.extraKind
  delete mesh.userData.omniRelease
}

export function extraStats () {
  const panels = liveFloorPanelMeshes()
  return { paths: [...LIVE].filter(m => m.userData?.extraKind?.kind === KIND_PATH).length, sections: panels.length, panels: panels.reduce((n, m) => n + (m.userData.extraKind.data?.cells?.length ?? 0), 0) }
}
