# ROOT_IMPROVEMENTS: what to change at the foundation (draft 1, 2026-11-21)

Status: proposal only, nothing built. Written to be a reference for a branch (suggested name: `root-improvements`) that is implemented step by step. Source: a code review of build V293 plus the owner's question "if you had to root this OS and rebuild it with everything we have, how would you change it?"

## 1. Baseline measured on V293 (2026-11-21)
- About 163,000 lines of app code in roughly 570 files: systems 40.4k (92 files), ui 74.6k (227), utils 30.5k (210), modules 8.8k (27), data 8.2k (13).
- Largest files: systems/OmniInspector.js 6,169 lines, systems/OmniNode.js 4,166, ui/MovementPad.js 2,263, systems/OmniPresenter.js 2,138, systems/OmniPocket.js 1,777.
- 588 distinct custom event names; about 470 uses of the SERVICES registry; about 470 uses of `innerHTML`; about 80 versioned saved-settings keys in localStorage.
- No package.json, no bundler, no types or lint; libraries load from a CDN import map; one browser smoke file holds about 720 checks and a few are timing sensitive.

## 2. Keep (do not rewrite)
- The pure-model habit: a tested `*Model.js` that never touches the page, then a thin system that draws it (hostile-input sanitizers, fuzzed by tests/02).
- The module contract (constructor, init, update(delta), destroy, onResize), the Omni command language, the `.omni.json` scene file, deterministic plans (Warp, LogicalExpression), and the docs and BuildLog discipline.

## 3. Changes, in order of payoff
Each has a "done when" so a branch can be reviewed.

1. **Command bus as the only way to change the scene.** Today buttons, the IDE, keys and nodes change state their own ways (events plus the SERVICES registry). Make Omni commands the single mutation path. Done when: every create, edit and delete in the UI goes through a command, and undo and redo work from one place.
2. **Node kind manifest (plugin per kind).** Adding a kind takes about eight edits in different files (constants, create fields, mesh build and release, the registry entry, the Inspector block in two places, the picker, a ribbon button, the commands). One manifest per kind should generate all of it, and the Inspector builds from the fields the kind declares. Done when: a new kind is one file plus its model and tests, and OmniInspector.js and OmniNode.js are split below 1,500 lines each.
3. **One panel and component layer.** Every floating panel re-implements drag, close and styling, and `innerHTML` is used about 470 times. Make one panel primitive and a small escaped, declarative render layer. Done when: new panels use it and `innerHTML` with user data is gone.
4. **One storage layer.** Replace the scattered keys with one versioned, quota-aware store with migrations; scene file stays the main format, settings live apart. Done when: a quota failure is shown to the user (not silent) and every key has a migration.
5. **Shared material and shader library.** The invisible MultiVideo and StoredVideo planes (V292) came from custom shaders skipping the log depth chunks. All custom shaders should be built through one helper that includes them. Done when: no raw ShaderMaterial is created outside the library (a test checks).
6. **Tooling and tests.** Add package.json, a bundler, lint, and types or JSDoc; vendor the CDN libraries locally (as MIGRATION_PLAN.md says); split the big smoke file per module with an injected clock; add screenshot checks (unit tests could not catch the invisible planes). Done when: a clean checkout builds and tests with one command and the flaky timing checks are gone.
7. **Meaning as a first-class layer.** Each node declares its OmniConstant and axiom channels (see OMNICONSTANTS_DESIGN.md, OMNISEMANTICS_DESIGN.md) and OmniSense draws it from that. Done when: a node's look in OmniSense comes from its declared channels, not custom code.
8. **Live data and safe user code from the start.** A data-source abstraction for metric streams (OmniMonitor, venues, presence) and a real sandbox (worker or iframe) before the IDE runs user code ("voxel param in code"). Done when: a metric source can be plugged in without a new system and user code cannot reach the page or storage directly.

## 4. How to do it (strangler, not rewrite)
A full rewrite of about 160k working lines would take months and ship nothing new. Proposed branch steps, each leaving the app working and the tests green:
1. Add tooling (item 6, bundler and lint only) with no behaviour change.
2. Build the node-kind manifest and move ONE existing kind over (suggest MultiVideo, it is recent and well tested); then the rest one at a time.
3. Introduce the command bus under the existing Omni commands; route new UI through it first.
4. Add the storage layer; migrate keys module by module.
5. Introduce the panel primitive; move new panels first, old ones when touched.
6. Split OmniInspector and OmniNode once the manifest drives them.
7. Material library, then the meaning layer, then live data and the sandbox.
The natural moment is the planned migration to clean repos (MIGRATION_PLAN.md, MIGRATION_DECISIONS_2026-11-06.md).

## 5. Risks
- Second-system effect: scope creep while rebuilding. Mitigation: one item per branch step, tests green each time.
- Behaviour changes hidden in the move. Mitigation: keep the browser smoke and add screenshot checks first (item 6).
- The migration to new repos and this work compete for time. Decide which comes first.

## 6. Not in scope
Visual redesign, new features, WebGPU, a hardware OS (see OMNI_REVENUE_SYSTEMS.md for the wedge choice; none of this changes the product direction).

## 7. Open questions for the owner
1. Is this a separate branch of the current repo, or the first work in the new repos?
2. Which kind moves first as the pilot (suggest MultiVideo)?
3. TypeScript, or JSDoc types on plain JavaScript?
4. Bundler choice (suggest Vite) and whether libraries are vendored or installed from npm.
