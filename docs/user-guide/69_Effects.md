# Effects (OmniFX)

A library of named effects that a command, a key, a loop or a timeline can ask for. Today it runs the nine Rhythm animations, the Warp and the Morph node; more are listed as planned.

- **See them:** `Omni FX list` (or `Omni FX list category(nodeMotion)`). Categories: nodeMotion, nodeAppearance, reality, camera. Planned entries say "planned" and refuse to run.
- **Run one:** `Omni FX run fx(pulse) target(myNode)`. Targets: a node id, `selected`, `inView` (nodes the camera can see), `scene` (all nodes), or `kind` with `kind(sound)`.
- **Tune it:** `amount(0..2)`, `attack`, `decay` for motion; `dur`, `tiles`, `spread`, `spin`, `swirl`, `stagger`, `particles` for warp; `seed(3)` (same seed, same result); `limit(10)` for the most nodes it reaches.
- **Your node is put back exactly** when a motion effect ends. Nothing is saved.
- **Safety:** one call reaches at most 64 nodes, at most 24 effects run at once, and a cost budget stops a big warp from freezing the page. What does not fit is dropped and the reply says why.
- **Reduced motion:** flashing and trembling are skipped; other motion is softened; warp swaps instantly.

For developers: `utils/OmniFXModel.js` (pure, tests/57), `systems/OmniFX.js` (`SERVICES.fx`), design in docs/core-systems/OMNIFX_AND_MORPH_DESIGN.md.
