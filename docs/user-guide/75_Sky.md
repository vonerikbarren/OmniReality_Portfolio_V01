# Sky node

A Sky node is a small sky inside your reality that runs its own fast day: night, dawn, day, dusk. Step inside it to see the sun, the moon and the stars move; look at it from outside and it is a sky globe. Each sky shows its own time, so two skies side by side never blend.

- **Make one:** press N and choose Sky, use the Create ribbon, or `Omni Sky create id(dusk) preset(10m) start(17) size(25)`. It appears in front of you; `here(on)` centres it on you. The default radius is 25.
- **Day length:** presets 24h, 12h, 6h, 4h, 2h, 1h, 30m, 10m, 5m (how long a 24 hour day takes to play), or `real(seconds)`. Example: `Omni Sky set id(dusk) preset(5m)`.
- **Start and hold:** `start(6)` begins the day at 6 am. `hold(21)` freezes the sky at 9 pm; `hold(off)` lets it run again. `loop(off)` plays the day once and stops at midnight.
- **Slow down or speed up:** `Omni Sky key id(dusk) hour(18) rate(0.5)` runs the sky at half speed from 6 pm on (rate 1 is normal, up to 16). Remove a point with `Omni Sky unkey id(dusk) key(<id>)`. The Inspector lists them.
- **Light:** each sky has its own light. It fades in when you are inside and fades out when nobody is, and at most 4 sky lights are on at once (the ones you are inside, nearest first). `light(off)` turns it off; `level(2)` sets how strong.
- **Clicks:** while you are inside, clicks go through the sky to what is in it. From outside you can click it to select it.
- **Clock:** `drive(own)` (default) follows real time from when the sky was loaded and catches up if the page was hidden. `drive(primary)` follows Primary Time.
- **What time is it:** `Omni Sky now` lists every sky's time.
- **Stars:** `stars(0..400)`; the same seed gives the same stars.

Not built yet: weather, moon phases, a timeline panel for the speed points, the TimeTunnel link (a tunnel driving several skies), and calendar units beyond hours.
