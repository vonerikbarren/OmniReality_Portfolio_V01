/** ui/OmniRemixModules.js (V226) — registers the Remix system and the Sandbox. */
import OmniSandbox from '../systems/OmniSandbox.js'
import OmniConstruction from '../systems/OmniConstruction.js'
import OmniSceneFile from '../systems/OmniSceneFile.js'
import OmniMeaningDemo from '../systems/OmniMeaningDemo.js'
import OmniLineup from '../systems/OmniLineup.js'
import OmniDocWindow from '../systems/OmniDocWindow.js'
import OmniTimeNodes from '../systems/OmniTimeNodes.js'
import OmniTimePadBoard from './OmniTimePadBoard.js'
import OmniClaimNodes from '../systems/OmniClaimNodes.js'
import OmniClaimReality from '../systems/OmniClaimReality.js'
import OmniSelectMode from '../systems/OmniSelectMode.js'
import OmniStickyNotes from '../systems/OmniStickyNotes.js'
import OmniTransformBar from '../systems/OmniTransformBar.js'
import OmniLineEffects from '../systems/OmniLineEffects.js'
import OmniFlashcards from '../systems/OmniFlashcards.js'
import OmniFlashUI from './OmniFlashUI.js'
import OmniEpistemics from '../systems/OmniEpistemics.js'   // V271
import OmniEdgeNodes from '../systems/OmniEdgeNodes.js'   // V278
import OmniOrbitTunnels from '../systems/OmniOrbitTunnels.js'   // V283
import OmniOrbitTunnelPanel from './OmniOrbitTunnelPanel.js'   // V283
import OmniTeleprompt from './OmniTeleprompt.js'   // V285
import OmniSources from '../systems/OmniSources.js'   // V281
import OmniProfiler from './OmniProfiler.js'   // V278
import OmniStoredVideo from '../systems/OmniStoredVideo.js'   // V277
import OmniMultiVideo from '../systems/OmniMultiVideo.js'   // V286
import OmniMultiVideoEditor from './OmniMultiVideoEditor.js'   // V286
import OmniLogicalExpression from '../systems/OmniLogicalExpression.js'   // V287
import OmniLogicalExpressionPanel from './OmniLogicalExpressionPanel.js'   // V287
import OmniSense from '../systems/OmniSense.js'   // V290
import OmniWarp from '../systems/OmniWarp.js'   // V293
import OmniFX from '../systems/OmniFX.js'   // V294
import OmniMorph from '../systems/OmniMorph.js'   // V295
import OmniLoop from '../systems/OmniLoop.js'   // V296
import OmniMonitor from '../systems/OmniMonitor.js'   // V297
import OmniExpressionMode from '../systems/OmniExpressionMode.js'   // V298
import OmniOrbitNode from '../systems/OmniOrbitNode.js'   // V299
import OmniSkybox from '../systems/OmniSkybox.js'   // V300
import OmniTimeTunnel from '../systems/OmniTimeTunnel.js'   // V301
import OmniMeta from '../systems/OmniMeta.js'   // V302
import OmniEpistemicsRun from '../systems/OmniEpistemicsRun.js'   // V304
import OmniMap from '../systems/OmniMap.js'   // V305
import OmniContainers from '../systems/OmniContainers.js'   // V306
import OmniStorefronts from '../systems/OmniStorefronts.js'   // V307
import OmniDatasets from '../systems/OmniDatasets.js'   // V308
import OmniLayers from '../systems/OmniLayers.js'   // V312
import OmniDrift from '../systems/OmniDrift.js'   // V314
import OmniCores from '../systems/OmniCores.js'   // V315
import OmniCues from '../systems/OmniCues.js'   // V316
import OmniPlaces from '../systems/OmniPlaces.js'   // V321
import OmniSemanticChange from '../systems/OmniSemanticChange.js'   // V303
import OmniSensePanel from './OmniSensePanel.js'   // V290
import OmniStoredReality from '../systems/OmniStoredReality.js'   // V277
import OmniRhythm from '../systems/OmniRhythm.js'
import OmniRhythmPanel from './OmniRhythmPanel.js'
import OmniSequenceBadges from '../systems/OmniSequenceBadges.js'
import OmniObjectPainter from '../systems/OmniObjectPainter.js'
import OmniPainterSounds from '../systems/OmniPainterSounds.js'
import OmniRemix from '../systems/OmniRemix.js'
export function addRemixModules (base, omniNode) { return { remix: base.addModule(new OmniRemix(base.context, omniNode)), sandbox: base.addModule(new OmniSandbox(base.context, omniNode)), construction: base.addModule(new OmniConstruction(base.context, omniNode)), scenefile: base.addModule(new OmniSceneFile(base.context, omniNode)), demo: base.addModule(new OmniMeaningDemo(base.context, omniNode)), lineup: base.addModule(new OmniLineup(base.context, omniNode)), docwindow: base.addModule(new OmniDocWindow(base.context, omniNode)), timenodes: base.addModule(new OmniTimeNodes(base.context, omniNode)), timepadboard: base.addModule(new OmniTimePadBoard(base.context, omniNode)), claims: base.addModule(new OmniClaimNodes(base.context, omniNode)), claimview: base.addModule(new OmniClaimReality(base.context, omniNode)), selectmode: base.addModule(new OmniSelectMode(base.context, omniNode)), sticky: base.addModule(new OmniStickyNotes(base.context, omniNode)), transform: base.addModule(new OmniTransformBar(base.context, omniNode)), lines: base.addModule(new OmniLineEffects(base.context, omniNode)), flash: base.addModule(new OmniFlashcards(base.context, omniNode)), flashui: base.addModule(new OmniFlashUI(base.context, omniNode)), epistemics: base.addModule(new OmniEpistemics(base.context, omniNode)), epirun: base.addModule(new OmniEpistemicsRun(base.context, omniNode)), edgenodes: base.addModule(new OmniEdgeNodes(base.context, omniNode)), sources: base.addModule(new OmniSources(base.context, omniNode)), orbittunnels: base.addModule(new OmniOrbitTunnels(base.context, omniNode)), orbitpanel: base.addModule(new OmniOrbitTunnelPanel(base.context, omniNode)), teleprompt: base.addModule(new OmniTeleprompt(base.context)), profiler: base.addModule(new OmniProfiler(base.context, omniNode)), storedvideo: base.addModule(new OmniStoredVideo(base.context, omniNode)), multivideo: base.addModule(new OmniMultiVideo(base.context, omniNode)), multivideoui: base.addModule(new OmniMultiVideoEditor(base.context)), logicalexpression: base.addModule(new OmniLogicalExpression(base.context, omniNode)), logicalexpressionui: base.addModule(new OmniLogicalExpressionPanel(base.context)), omnisense: base.addModule(new OmniSense(base.context, omniNode)), warp: base.addModule(new OmniWarp(base.context, omniNode)), fx: base.addModule(new OmniFX(base.context, omniNode)), morph: base.addModule(new OmniMorph(base.context, omniNode)), loop: base.addModule(new OmniLoop(base.context, omniNode)), monitor: base.addModule(new OmniMonitor(base.context, omniNode)), expressionmode: base.addModule(new OmniExpressionMode(base.context, omniNode)), orbitnode: base.addModule(new OmniOrbitNode(base.context, omniNode)), skybox: base.addModule(new OmniSkybox(base.context, omniNode)), timetunnel: base.addModule(new OmniTimeTunnel(base.context, omniNode)), meta: base.addModule(new OmniMeta(base.context, omniNode)), map: base.addModule(new OmniMap(base.context, omniNode)), containers: base.addModule(new OmniContainers(base.context, omniNode)), storefronts: base.addModule(new OmniStorefronts(base.context, omniNode)), datasets: base.addModule(new OmniDatasets(base.context, omniNode)), layers: base.addModule(new OmniLayers(base.context, omniNode)), drift: base.addModule(new OmniDrift(base.context, omniNode)), cores: base.addModule(new OmniCores(base.context, omniNode)), cues: base.addModule(new OmniCues(base.context, omniNode)), places: base.addModule(new OmniPlaces(base.context, omniNode)), semchange: base.addModule(new OmniSemanticChange(base.context, omniNode)), omnisensepanel: base.addModule(new OmniSensePanel(base.context)), storedreality: base.addModule(new OmniStoredReality(base.context, omniNode)),
 rhythm: base.addModule(new OmniRhythm(base.context, omniNode)), rhythmui: base.addModule(new OmniRhythmPanel(base.context, omniNode)), badges: base.addModule(new OmniSequenceBadges(base.context, omniNode)), objectpaint: base.addModule(new OmniObjectPainter(base.context, omniNode)), paintersound: base.addModule(new OmniPainterSounds(base.context, omniNode)) } }
