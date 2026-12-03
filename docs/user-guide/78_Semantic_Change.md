# Showing meaning by change

The semantics cube (page 40) says WHICH axiom you mean by which face points at you. A semantic change says WHAT is happening on that axiom: something gets bigger, faster, warmer, nearer. Every change is shown with two cues at once, so it is never read from colour or size alone.

- **Make a change:** `Omni Semantics change id(ball) axiom(power) dir(up)`. It arrives over about 2 seconds, rests, then goes back as it was. `hold(on)` keeps it changed until `Omni Semantics clear id(ball)` (or `Omni Semantics clear` for all). `rate(0.25..4)` is how fast it arrives, `scale(0.25..2)` how much. `dir(hold)` is the control: nothing changes.
- **What each axis does:**
  - Power: up = bigger and brighter, down = smaller and dimmer.
  - Time: up = spins faster and a small marker orbits faster, down = slower.
  - Expression: up = warmer colour and a pulse, down = cooler and a pulse.
  - Space: up = nearer and a line shows where it was, down = further.
  - Information: up = detail lines appear and the edges glow, down = it fades and greys.
  - Identity: up = a firm outline with a halo, down = a wobbling, flickering outline.
  `Omni Semantics legend` lists them, `legend show(on)` opens a small panel with the same.
- **Any node works.** On a semantics cube, a face that is not defined yet refuses the change ("a change there would mean nothing"); define it first with `Omni Semantics face`. Up to 12 nodes change at once. Changes are live only: they are not saved and nothing stays changed after a reload.
- **Do strangers read it? (the reading test):** `Omni Semantics quiz start rounds(12) seed(1)`. A plain cube changes with no captions; the person taps which axis it was (and up or down if they like). Replay shows the change again. At the end you see agreement per axis; an axis under 70% needs a better channel or a legend. The same seed gives the same rounds. Start it again for the next person: the panel adds everyone's answers together (`Omni Semantics quiz results`). `quiz stop` closes it and removes the test cube.

Where it stands: the cues are a first draft to be tested with real people, as the design says; change the channels if the results ask for it.
