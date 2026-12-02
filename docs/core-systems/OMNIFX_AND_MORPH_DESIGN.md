# OmniFX library and OmniMorphNode (design, draft 1, 2026-11-30; library BUILT in V294)

## Why (owner, 2026-11-30)
In OmniExpression Mode a single key can trigger any function, so the keys need one catalog of effects for nodes, movement and realities. A node that morphs into another is the first new effect that needs it.

## OmniFX library (built in V294: utils/OmniFXModel.js, systems/OmniFX.js)
A registry of effects. Each entry: id, name, category (nodeMotion | nodeAppearance | reality | camera), params with limits, cost, calm policy (soft | instant | skip), allowed targets (node, nodes, kind, selected, inView, scene, camera), status (live | planned). Existing effects are wrapped, not rewritten. Rules: effects never write a node's saved transform; an idle effect costs nothing; hard caps (64 targets per call, 24 running, cost budget 120); deterministic by seed.

## OmniMorphNode (stage 1 BUILT in V295: look morph; utils/OmniMorphModel.js, utils/OmniMorphNodeMesh.js, systems/OmniMorph.js)
Built: seven convex solids on one shared icosphere grid (same vertex count, exact vertex blend), progress glide by the clock, ease, colour blend, loop (pingpong or repeat), `Omni Morph`, the Inspector block, picker and ribbon entries, and the `morph` effect in the library. Known limit: edges are slightly rough because the grid is not aligned to the solid's edges.
Progress 0..1 driven by a key, time, a beat or a timeline key.
- Stage 1, look morph (BUILT): blend shape and colour. Vertex morphing only works between meshes with the same vertex count; otherwise a dissolve or the Warp tile technique. Pure model: from, to, progress, ease, mode (blend | dissolve | tiles), seed.
- Stage 2, state morph: stored to expanded and similar state changes, same identity.
- Stage 3, kind morph: the node becomes another kind, keeping id and lines. Needs an undo step, a receipt and tests for every allowed kind pair.
Safety: calm variant (instant swap), a cap on morphs at once, never destroy the source until the morph is committed.

## Open questions
1. By "mode" did the owner mean a node kind (kind morph) or an OS mode?
2. Which categories next: reality effects and camera effects?
3. Is a morph reversible by the viewer in a take, or only played forward?
