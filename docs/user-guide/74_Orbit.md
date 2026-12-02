# Orbit node

An Orbit node is a path made of circular arcs. Either the camera rides it around a node (an outside view of a reality, like a satellite you grab), or a node rides it around the Orbit node (like an electron).

- **Make one:** press N and choose Orbit, use the Create ribbon, or `Omni OrbitNode create id(sky) mode(camera) target(myReality) radius(8)`.
- **Camera mode:** `Omni OrbitNode start id(sky)`. You glide onto the path and circle the node, always facing it. You cannot move while riding, you can only look: drag to turn your view (it stays inside a cone so you never lose the reality). Press **Esc** or the **Let go** button to glide back to exactly where you were. If you leave the node empty it circles the Orbit node itself.
- **Node mode:** set `target(nodeId)` to the node that rides, then start. Its saved position never changes; when the ride ends it goes back.
- **Arcs:** each arc is part of a circle in a plane: xy (a clock face in front of you), xz (flat, seen from above), yz (a clock face from the side). Write the start and end like a clock: 12 is up, 3 is right, 6 is down, 9 is left (or use degrees). `Omni OrbitNode arc id(sky) plane(xy) from(12) to(6) seconds(8)`, then another `from(3) to(9)` follows it. Options: dir(cw|ccw), repeat(1 to 16), bounce(on), and ease in the Inspector. `Omni OrbitNode set id(sky) preset(three-rings)` loads a ready-made path (circle, twelve-six-three-nine, three-rings).
- **Settings:** radius, tilt (x y z degrees), turns (how many times the whole path repeats, 0 = forever), look(on|off).
- **Speed and pause:** `Omni OrbitNode start id(sky) speed(2)`, `Omni OrbitNode pause id(sky)`, `Omni OrbitNode stop` (lets go of every ride).
- **Limits:** one camera ride at a time, not while the camera is riding a tunnel, and at most 8 node rides at once. A node can only be on one orbit.
- **Calm:** with reduced motion the glides on and off are skipped.

Not built yet: a timeline panel to edit arcs by dragging, banking and spirals, and orbiting while the Orbit node's own node moves.
