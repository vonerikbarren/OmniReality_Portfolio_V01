# Morph node

One body that changes between two solid shapes and a colour. Shapes: sphere, cube, octahedron, tetrahedron, icosahedron, dodecahedron, cylinder.

- **Make one:** press N and choose Morph, use the Create ribbon, or `Omni Morph create id(blob) from(sphere) to(icosahedron)`.
- **Glide:** `Omni Morph go id(blob) to(1) dur(1.2)` (to(0) = the first shape, to(1) = the second). It follows the clock, so a slow screen does not slow it.
- **By hand:** `Omni Morph set id(blob) progress(0.5)`, or the Progress slider in the Inspector. Other settings: from, to, ease (linear, in, out, inOut), size 0.2 to 20, colorFrom and colorTo (#rrggbb), detail 1 to 5.
- **Loop:** `Omni Morph start id(blob) loop(pingpong) period(4)` (pingpong goes there and back, repeat starts again); `Omni Morph stop id(blob)` holds it where it is.
- **From the effect library:** `Omni FX run fx(morph) target(blob) progress(1) dur(2)`, or `target(inView)` for every Morph node you can see.
- **Reduced motion:** a glide jumps straight to its end and loops stay still.
- **Edges:** the shapes are drawn on one shared grid of points, so sharp edges are a little rough; a higher detail (up to 5) is crisper and costs more.

Not built yet: a node turning into another kind of node (kind morph), and dissolve or tile modes.
