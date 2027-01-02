# Trails, Z panels, scenes and music

Applies to: V343 · Status: all four work. The music player has no songs yet (they come from the owner); scenes are kept on this device only.

## The white trails on each floor
Every floor of the tower has a soft white path from each pod to a small ring round the centre, with a thin line rising from the end of each path up to its pod. They breathe slowly, and each floor pulses a little out of step with the others. They are the "skeleton" of the office. Turn them off or on with `Omni Trails set mode(off)` or `mode(on)`; the choice is kept.

## Z panels (the dome)
The panels of your OmniDome can be stacked one behind another. Those are the Z panels. Sit at your desk (the dome is active there), open the **Dome** tab and use:
- **Z panel: next** and **Z panel: back**: bring another panel of the stack in front of you to the front, one at a time.
- **New note behind**: adds a note panel one layer behind the one facing you (up to four layers).
Commands: `Omni Dome cycle dir(next|back)` and `Omni Dome behind text(...) title(...)`.

## Scenes
The workstation is a scene manager. A **scene** is a saved context of your Omnimus: which place it is in, your whole dome and, for Omnimus, where the camera was. The first scene is **omniDesktop**, the default Omnimus scene (the drop from the ceiling, with your four default panels). It is always there and cannot be removed; `Omni Scene reset` puts the original back.
On the Dome tab, under SCENES, tap a scene to go there, type a name and press **Save this as a scene** to keep the current one, or press **Del** beside a scene you made. You can keep 12 of your own.
Commands: `Omni Scene list`, `Omni Scene save name(...)`, `Omni Scene open name(...)`, `Omni Scene remove name(...)`, `Omni Scene reset`. (`Omni Scene export` and `import` are something else: they save the whole reality to a file.)

## Background music
A few songs play quietly behind everything, crossfading from one to the next, at **42%** to start. Browsers only allow sound after a tap, so it starts at your first tap or key press. Each song can be tied to places (for example one for the lobby and another for OmniCity) or play anywhere.
- Controls: the ID tab of the pad and the Options app of the phone have a volume slider, Mute, Pause or Play and Next song.
- Commands: `Omni Music where`, `volume level(0-100)`, `mute`, `next`, `pause`, `play`, `power state(on|off)`.
- For now there are no songs: the list is `assets/music/playlist.json` and the songs go in that folder (see `assets/music/README.txt`).

## Gone in V343
The dice roll is removed from the city (pad, phone and `Omni City roll`). Stepping North, West, East and South stays.
