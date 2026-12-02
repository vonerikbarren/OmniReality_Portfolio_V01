# Loop node

A Loop does the same safe thing to many nodes, with a preview first and a receipt after. A loop is plain data saved with the node, so you can read it, export it and share it.

- **Make one:** press N and choose Loop, use the Create ribbon, or `Omni Loop create id(tidy) name(Reset morphs)`. The ring is blue while preview is on, amber when it is live, red after a run that failed.
- **Pick the nodes:** `Omni Loop set id(tidy) kind(morphNode) where(older than 30d) max(50)`. Filters: `older than 30d`, `newer than 2h`, `label contains x`, `label starts with x`, `label is x`. Nodes are taken oldest first, never more than `max` (hard limit 200).
- **Add steps:** `Omni Loop step id(tidy) warp(out)`, `fx(pulse)`, or `morph(go) to(0)`. Or type them one per line in the Inspector. Only these commands can run in a loop: warp out, warp in, fx run, morph go, morph set, morph start, morph stop. Nothing that deletes, spends or reaches the network, and a step cannot chain a second command.
- **Preview:** `Omni Loop preview id(tidy)` lists the exact commands a run would send. Nothing runs.
- **Run:** `Omni Loop run id(tidy) confirm`. While Preview first is on, a run without `confirm` only previews. Turn it off with `Omni Loop set id(tidy) preview(off)` when you trust the loop.
- **On error:** skip keeps going; stop or ask stops at the first error and reports it.
- **Receipt:** every preview and run keeps a receipt (matched, ran, failed, capped, minutes saved) on the node. The last 10 are kept.
- **Share:** `Omni Loop export id(tidy)` prints JSON. A loop imported from outside always comes in with preview on and no schedule.

Not built yet: running on a schedule (the "every" setting is saved but does not fire), undo, and a library of shared loops.
