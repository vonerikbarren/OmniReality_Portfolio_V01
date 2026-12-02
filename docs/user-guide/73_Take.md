# Take node and Expression Mode

Expression Mode lets the keyboard drive effects on the nodes you can see, like playing an instrument. A Take node keeps a keymap and a recording of what you played. The recording is key presses with times, not video, so a visitor replays it in the live scene and keeps control of their own camera.

- **Make one:** press N and choose Take, use the Create ribbon, or `Omni Take create id(opening) name(Opening)`. It starts with a home-row keymap: A pulse, S bounce, D squash, F wobble, G sway, H breathe, J kick, K flash, L shake, Q warp out, W warp in.
- **Change the keys:** `Omni Take key id(opening) key(KeyZ) fx(bounce) target(inView)` (target can be inView, selected, scene or a node id; `when(up)` fires on release). `Omni Take unkey id(opening) key(KeyZ)`. The Inspector lists the keys too. Key names are the browser's key codes: KeyA, Digit1, Space, ArrowUp.
- **Play live:** `Omni Expression perform id(opening)` (or the Perform button). While it is on, other hotkeys are held back and a small bar shows. Ctrl, Cmd and Alt combinations still work, and typing in a text field is never taken. Esc always leaves.
- **Record:** `Omni Expression record id(opening)` (or the Record button). Esc finishes and saves it in the node. Only keys that do something are kept (up to 30 a second, 5000 a take, 10 minutes). The disc turns red while it records and green while it plays.
- **Replay:** `Omni Take play id(opening) speed(1)`. The bar has a take picker, Pause, a scrub bar, speed (0.25x to 4x), Calm and Stop. Esc stops too. Replays match the performance because every effect uses the take's own clock and seed.
- **Calm:** reduced motion, or the Calm box, turns off flashing and shaking.
- **Other commands:** `Omni Take pause [resume(on)]`, `seek to(12)` (seconds), `speed to(2)`, `stop`, `list`.

Not built yet: recording the camera as a director track, sound, timing windows (hit and miss), video export, MIDI, and holding a key to control an amount.
