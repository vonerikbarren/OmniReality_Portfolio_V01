# Cue track: things that happen at set moments of the wallpaper video (V316, panel and scene file V317)

The default Reality video wallpaper is the **master Expression**, and its video is a clock. The **cue track** says what happens at each moment of that video: a node appears, a node goes away, or a command runs. Loop the video and the Reality resets with it.

## The idea
- **The video is the clock.** Cue times are seconds of the video. The music and the cues read the same video, so they cannot drift apart.
- **Show cues hide first.** A node whose first cue is *show* starts hidden and appears at its moment. A node whose first cue is *hide* starts visible and goes away at its moment. Nodes no cue names are never touched.
- **Always right.** What is visible is worked out from the time, so looping, pausing, seeking and coming back to the page all show the right thing.
- **Reversible.** Turn the track off, clear it, or lose the video, and every node goes back exactly as it was before the cues touched it. A node a layer hides stays hidden.

## The Cues panel (V317): no typing needed
Ribbon **Cues** button (or `Omni Cue panel`). Drag it by the title bar like the others.
- **Clock row:** where the video (or the preview playhead) is, with the bar and beat when there is a bpm. **Preview on** gives you a playhead of your own that you can play, pause and scrub.
- **Show selected here / Hide selected here:** select a node, play the video, and tap at the moment you want. One tap adds the cue at the clock time. Tick **snap** to put it on the nearest beat (needs a bpm).
- **Custom add:** choose show / hide / run, type node ids (or tap **Use selected**) or a command, and a time (`42.5`, `0:42`, or `bar 12 beat 3`; empty = the clock time).
- **The list:** each cue has **-** and **+** (half a second), **Now** (move it to the clock time) and a remove button.
- **Grid:** bpm, first beat, beats a bar, **Set**, and **Tap** (tap along to the music).
- **Track on / OFF** and **Clear all** (tap twice).

## Commands
`Omni Cue add at(0:42) show(a,b)` : those nodes appear at 0:42.
`Omni Cue add at(1:05.5) hide(a)` : it goes away.
`Omni Cue add at(30) run(Omni Morph go id(a))` : runs one command when the clock crosses 30 s (and again every loop). A cue may only run a safe command: effects, morph, warp, lens, cores, stacks, node set or select, transform, semantics, orbit, rhythm, take. Delete, files and import are refused.
`at(...)` takes seconds (`42.5`), minutes (`0:42`) or a bar (`bar 12 beat 3`, needs a bpm). Add `snap(true)` to snap the time to the beat grid. `name(...)` adds a label.
`Omni Cue list` lists the cues in time order; `Omni Cue move id(c1) at(0:50)`; `Omni Cue remove id(c1)`; `Omni Cue clear confirm`.
`Omni Cue info` says where the clock is, the bpm, and which nodes are hidden right now. `Omni Cue enable on|off` turns the track on or off.

## The beat grid
The grid is only a snap and a display; **cues stay in seconds**, so a wrong bpm never breaks a cue.
`Omni Cue bpm value(120) offset(0.5) bars(4)` : 120 beats a minute, the first beat at 0.5 s, 4 beats a bar. `value(0)` turns the grid off.
`Omni Cue tap` : tap along to the music; after three taps the bpm is set. Taps more than 2 seconds apart start over; `Omni Cue tap reset` starts over now.
(Video files do not carry a tempo, so the bpm is entered or tapped by hand.)

## Testing with no video
`Omni Cue preview on duration(20)` gives the track a playhead of its own that loops. `Omni Cue play`, `pause`, `seek at(0:12)`. Seeking runs no commands. `Omni Cue preview off` goes back to the video.

## Where it is saved
- In this browser (`omni:cues:v1`), as you work.
- **In the scene file (V317):** saving a scene (`.omni.json`) now writes the cue track in its extras, and loading puts it back. Replace loads it as it is; merge adds its cues to the ones you have (clashing ids are renamed; a node renamed by the merge is followed; a cue for a node that is not in the file is dropped, with a note).
- `Omni Cue export` prints the track as JSON; `Omni Cue import text(...)` loads a small one.

## Not built yet
The Cues lane in the MultiVideo editor, camera-path cues and user-choice paths (offers in the dock), transform cues with their own picker (use `run(Omni Node set ...)` meanwhile), and cues for videos that are not the wallpaper.
