# Meta node

A Meta node is a timeline whose content is other things: nodes, text and other Meta nodes. Keys on the timeline move nodes or the camera and can bring the Teleprompt out. Press Play and the scene performs; stop it and everything goes back.

- **Make one:** press N and choose Meta, use the Create ribbon, or `Omni Meta create id(tour) length(30)`. Its body is a small clapper board; the ring is grey when idle, green playing, amber paused.
- **Layers** (rows on the timeline): `Omni Meta layer id(tour) type(node) ref(ball) start(0) end(10)`. Types: `node` (a node you already have), `text` (`text(Welcome)`, shown as a caption while active), `meta` (another Meta node). `show(during)` makes a node visible only while its layer is active. Change one with `layerset`, remove one with `unlayer` (its keys go with it).
- **Keys:** `Omni Meta key id(tour) t(4) target(ball) pos(0,40,-60) ease(power2.inOut)` moves a layer's node; `target(camera) pos(x,y,z) look(x,y,z)` moves the camera. The ease is for the move into the key (the same names as the camera travel eases). Before its first key a target is left alone; after its last key it holds. Add `say(Look at the ball) edge(top)` and the Teleprompt comes out at that moment.
- **Play:** `Omni Meta play id(tour) [speed(2)]`, `pause`, `stop`, `seek t(12)`. The timeline panel (Inspector > Open timeline, or `Omni Meta panel id(tour)`) shows a row per layer, the keys and a playhead; click it to seek.
- **Camera:** camera keys take the camera, switch the controls off and show a Let go (Esc) button. Viewers can only watch and let go. If an orbit or tunnel ride already has the camera, camera keys wait their turn (they are skipped).
- **Put back:** with Put back on (the default), Stop returns moved or hidden nodes and the camera to where they were. Turn it off to leave things where the timeline ended them.
- **Inside a Meta node:** `Omni Meta layer id(tour) type(meta) ref(scene2) start(10) end(20) rate(2)` runs another Meta node inside this one on its own clock: it starts at the layer's start, runs at `rate` times speed, `offset(s)` shifts it, `loop(on)` repeats it. A Meta node cannot contain itself or anything that contains it, and nesting stops at 3 deep; the command tells you why when it refuses.
- **Limits:** 32 layers and 64 keys per node, up to 4 Meta nodes playing at once.
- **What time is it:** `Omni Meta now`.

Not built yet: the video layer (the MultiVideo node is still its own node), dragging layers and keys in the timeline (edit in the Inspector or with commands), the OmniVon keys (a key is a position for now), child timelines drawn inside the parent panel, and the time tunnel view.
