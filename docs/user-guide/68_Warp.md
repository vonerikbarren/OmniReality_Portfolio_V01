# Warp

An object in the scene can break into small tiles and glowing particles that drift apart and fade, and come back the same way backwards. Web page panels (menus, the Inspector) do not use it.

- **Leave:** `Omni Warp out id(myNode)`
- **Arrive:** `Omni Warp in id(myNode)`
- **Make it yours:** `Omni Warp set tiles(300) dur(2) glow(#ffd36b) seed(12)`. Tiles 8 to 2000, size, spread, spin, swirl, stagger, particles 0 to 1000, glow colour, and a seed (same seed, same warp).
- **New nodes warp in on their own:** `Omni Warp set auto(on)` (off by default).
- If your device asks for reduced motion, there are no tiles: the object just appears or goes.

The tiles start on the object's own surface, so the break-up begins from its shape.
