# OmniExpression Mode (mode of expression) - status in V298

The full design (idea, vocabulary, model, determinism, safety, stages 0-7, open questions) is in the Project doc `claude/OMNIEXPRESSION_MODE_DESIGN.md` (draft 1, 2026-11-30). This file records what V298 built and the choices made.

Core idea kept: **a take is key events with times plus a seed, never pixels.** A replay drives the live scene again, so the viewer's camera stays free and one Reality can hold many takes.

## Built in V298 (stages 0 to 3)
- Stage 0: `utils/OmniPerformanceModel.js` (pure, tests/65): sanitizePerformance, sanitizeTake, compact, quantize, eventsBetween, fireCalls, appendEvent, stepClock.
- Stage 1: live mode. `Omni Expression perform [id(take)]`: the keyboard sets off OmniFX effects (a keymap; home-row default) on the nodes in view, a selected node, the scene or one node. Esc exits.
- Stage 2: record and replay. `Omni Expression record`, Esc saves the take in its TakeNode. `Omni Take play`. The same event gets the same effect seed on replay (smoke checks the calls match).
- Stage 3: TakeNode with viewer controls (take picker, play/pause, scrub, speed 0.25 to 4, calm, stop). The viewer's camera is never touched.

## Choices made for the open questions (change them if you disagree)
1. A key is a hit (fires on key down). A layer can instead fire on key up (`when(up)`). Hold-as-control is not built.
2. The first keymap is the home row (A S D F G H J K L = effects, Q W = warp out and in). Expression typing is not touched.
3. The first take records inputs only. No camera track (stage 4).
4. Takes live inside the TakeNode, so they save with the scene.
5. The take sits beside the SequenceNode; nothing is wired to it yet.
6. Viewers watch only.
7. Names kept: Expression Mode is the performance layer.

## Safety
Effects go through OmniFX, so its caps (64 targets per call, 24 running) and the calm rules apply (no flash or shake with reduced motion or the Calm switch). Recording keeps at most 30 events per second and 5000 per take, 10 minutes. Keys with no effect are swallowed in the mode but not recorded. Ctrl, Cmd and Alt combinations pass through. Typing in a field is never captured.

## Not built (later)
Stage 4 director camera track; stage 5 sound events and audio-clock sync; stage 6 timing windows (hit and miss); stage 7 video export, MIDI, presets, SequenceNode placement. Also: a visible hold-to-control key, velocity from MIDI (all keys play at full velocity now), and the performer's keymap editor panel beyond the Inspector list.
