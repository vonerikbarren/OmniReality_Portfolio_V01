# Time tunnel

A Time tunnel is one fast clock drawn as a tunnel you can see and fly through. The 24 hour cycle runs along its length; a white ring is the playhead. Slow-down and speed-up points sit in it as spheres (blue = slower, orange = faster). Skies you attach to it show the tunnel's time instead of their own.

- **Make one:** press N and choose Time tunnel, use the Create ribbon, or `Omni TimeTunnel create id(day) preset(10m) start(6) length(60) radius(4)`. It appears in front of you.
- **Day length, start, hold, loop, clock:** the same as a Sky: `preset(...)`, `real(seconds)`, `start(6)`, `hold(21)` / `hold(off)`, `loop(off)`, `drive(own|primary)`. Example: `Omni TimeTunnel set id(day) preset(5m)`.
- **Play, pause, seek:** `Omni TimeTunnel pause id(day)`, `play`, `seek id(day) hour(18)`. A loaded tunnel always starts playing from its start; play state is not saved.
- **Speed points:** `Omni TimeTunnel key id(day) hour(18) rate(0.5)` (rate 1 is normal, up to 16). Change one with `key id(day) key(<id>) rate(2)`, move it with `key id(day) key(<id>) hour(10)`, remove it with `unkey id(day) key(<id>)`.
- **Timeline panel:** Inspector > Open timeline, or `Omni TimeTunnel panel id(day)`. Click the ruler to seek, drag a sphere to move a point (snaps to 15 minutes by default), + Point adds one at the playhead, Delete removes the selected one, Fit / Zoom / pan change the view (the wheel zooms). Close it with the button or `Omni TimeTunnel panel close(on)`.
- **Skies:** `Omni TimeTunnel attach id(day) sky(dusk)` (or `Omni Sky set id(dusk) tunnel(day)`). Many skies can share one tunnel and stay in step. `Omni TimeTunnel detach sky(dusk)` gives the sky its own clock back. A sky that is held (`hold(...)`) stays held.
- **What time is it:** `Omni TimeTunnel now`.

Not built yet: riding the tunnel (the tunnel moves and you stay still), weather, and calendar units beyond hours.
