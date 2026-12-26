# The lobby and the address (V325)

Applies to V325.

The fall now lands you in the **OmniStarCorp lobby**, a room built entirely from code. The web address of the page always says where you are, so you can bookmark it, go back to it, or turn it into a QR code later.

## What you see
A wide pale room: a mirrored-looking floor with lines of light across it, two rows of columns with gold feet and tops, glass walls, a reception desk straight ahead with a small figure behind it, three elevators in the far wall under an OmniStar Corp sign, and benches along the sides. The roof is open down the middle (only ribs at the sides) because you fall in through it.

This first version is a shell: you can look around and move as usual. The receptionist, the elevators and the pad tabs come in the next builds.

## The address
The part of the address after the `#` is the chain of places:

`#/verse/home/omnicity/omnistarcorp/lobby`

- **OmniVerse** > **Home planet** > **OmniCity** > **OmniStarCorp** > **Lobby**. Only the lobby and **Omnimus** (the workspace, today's app) can be stood in so far. A link to a level that is not built lands in the nearest place that is.
- `#/verse/home/omnicity/omnistarcorp/omnimus` lands you in Omnimus without the lobby (the old empty landing).
- An address that is not a real route (a typo, a made-up place) is ignored and you land in the lobby. Only lowercase letters, digits and dashes are accepted.

## Commands
- `Omni Context where` says where you are, with the address in two forms.
- `Omni Context go to(lobby)` or `to(omnimus)`. An address also works: `Omni Context go to(#/verse/home/omnicity/omnistarcorp/lobby)`. Going to the lobby puts you at the door.
- `Omni Context list` shows the whole tree and which places are built.

## Turning the lobby off
- Add `?lobby=off` to the page address, or run `localStorage.setItem('omni:lobby', 'off')` in the console, to land in the old empty space (Omnimus) and keep the landing tour.
- A copy of the app shown inside another page (the OmniBrowser) never uses the lobby.
- With the lobby on there is no landing tour (the 1000-unit pull-back); you stop at the lobby door and the camera is yours.

## Notes
- The lobby has no collision yet: you can fly through the desk and walls. It is a view, not a floor plan you walk.
- Not tested on a phone yet. The room is about a dozen draw calls, so it should be light, but the Fold7 is the real test.
