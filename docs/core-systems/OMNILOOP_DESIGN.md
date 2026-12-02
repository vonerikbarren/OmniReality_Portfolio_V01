# OmniLoop: design (draft 1, 2026-11-21)

Status: design only, nothing built. Named by the owner on 2026-11-21 (working name was OmniRoutine).

## 1. What it is
A portable data object that says "do this operation to many things, in this way, and this is what happens when something goes wrong." It is the batch idea made data: plain JSON that lives in the scene file and that any reality can read and run. The first use is saving people time in their own lives and work (routines, repeated fixes, tidying, reminders); it is also the teaching tool for stepping from one operation to many (single, then repeated, then batch).

## 2. Why data and not code
Nothing runs on its own, so a loop can be shared and imported safely and needs no sandbox for user code. The steps are Omni commands, the one language every node already speaks, so a loop works in any reality that has those commands. It selects by kind, shape (OmniConstant) or axis channel, not by node id, so it is portable between realities (see OMNICONSTANTS_DESIGN.md).

## 3. Shape (v1 sketch)
```json
{
  "v": 1, "id": "lp_weekly_tidy", "name": "Weekly tidy",
  "shape": "Cycle",
  "when": { "every": "7d" },
  "select": { "kind": "stickyNote", "where": "older than 30d", "limit": 50 },
  "do": ["Omni Warp out id({item})"],
  "preview": true,
  "onError": "ask",
  "caps": { "maxItems": 50 },
  "review": { "notify": true, "appeal": "Restore from the receipt" },
  "estimate": { "minutesSavedPerRun": 6 }
}
```
Fields: `when` (manual, every N, or on an event), `select` (kind / shape / axis plus a simple filter and a limit), `do` (Omni command templates with `{item}`), `preview` (dry run, default on), `onError` (skip, stop or ask), `caps` (hard limits per run), `review` (who is told, and the way out), `estimate` (for the time-saved readout).

## 4. Safety rules (built in, from the teaching and society discussion)
- Dry run first: a loop shows what it would change before it changes anything.
- Hard caps on items per run; a loop never runs unlimited.
- An error policy; the default for anything not clearly safe is ask.
- Every run leaves a receipt: what changed, how many, time saved. The receipt can reuse the LogicalExpression results card.
- A human way out: the appeal text and a restore path.
- No network, no money, no arbitrary code, and nothing that deletes without a receipt.
- Imported loops start with preview on and are never run automatically until the user turns that on.

## 5. How it fits what exists
- Commands: steps are Omni commands (systems/OmniLangCommands.js). A `Omni Loop run|preview|list|set` keyword would drive it.
- Rhythm and time: `when` maps to the Cycle and Clock constants and can use OmniRhythm for cadence.
- Storage: its own section in the `.omni.json` scene file, checked by a pure `OmniLoopModel.js` (sanitize, never throws, fuzzed by the existing tests).
- Node: a placeable LoopNode so loops can be seen and edited in space; also usable from the OmniIDE as text.
- Naming: OrbitTunnel's "loops" setting means laps and SongNode's "loop region" means a repeat in music; neither is an OmniLoop. Keep the capital-O name in the UI to avoid confusion.

## 6. Dependency: undo
A true undo needs the command bus in ROOT_IMPROVEMENTS.md item 1. Until then a first version offers preview, caps, error policy and the receipt, but not undo, and says so.

## 7. Stages
1. `OmniLoopModel.js` (pure): sanitize, selectors, command templating, caps, receipt; tests.
2. Runner system: preview and run with caps, error policy and receipt; `Omni Loop` commands.
3. Panel and LoopNode; teleprompt shows the preview and the receipt.
4. `when` scheduling (manual first, then cadence).
5. Undo, once the command bus exists.
6. Shareable loops (import and export with the scene file).

## 8. Stopping line
Declarative loops over Omni commands. Not: general scripting, external services, money, or anything that runs without the user's knowledge.

## 9. Open questions
1. Does a loop belong to a reality, to a user, or both?
2. Which command set is safe for loops in v1 (suggest read-only, move, warp, label)?
3. How is "older than 30d" or other filters written so it stays simple and safe?
4. Does the receipt live in the scene file, or only in a log?
