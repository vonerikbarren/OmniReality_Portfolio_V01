# Gates, walls, the key ring and the lobby finish (V329)

Applies to V329.

## Walls and gates
The lobby now has walls you cannot fly through: the room's edges and the columns stop you. The gates stop you too.
- **No badge:** the gates are closed. An amber barrier hangs in each lane and the beam is amber. You can walk up to them but not through.
- **Guest badge:** the barriers drop and the beams turn green. You can pass through the three lanes only; the glass and pillars between the lanes still stop you. You can still fly high over everything.
- Tapping something you are not allowed to reach (a gate you cannot pass, an elevator without the right badge) puts the target back on the receptionist.

## The elevators and the Member badge
The elevators need a **Member badge**. The receptionist offers it ("What about Member badges?" then "Open the key ring"), or press **Member key ring** on the ID tab. The key ring is the glyph, string and digits form; it now lives here instead of in the opening, which is Enter only. This is a **showcase**: any complete entry works (digits all zeros are denied to show the error), nothing real is checked, so do not use a real password. A Member badge is saved on this device like the Guest one. With it the elevators go green; walking to one (or pressing Connect) rides it up: see page 97. (A file you import can only give a Guest badge.)

## Her body
The receptionist is now one large circle standing behind her desk (the cylinder body is gone). It shows a drawn full-length figure until a full-body picture or video is attached with `Omni Reception face video(assets/her.mp4)`; the circle always turns to face you.

## The finish
The lobby has a gentle finish: far walls fade a little (fog), the corners darken a touch, the pale greys get a soft curve, and a hair of noise stops banding on phone screens. `Omni Post set mode(on)` is the full finish, `low` is fog only (nearly free), `off` is plain. It is saved on this device. It starts on, steps itself down if the frame rate stays under about 28 fps, and is never used in VR. `Omni Post where` says what it is doing.

## The opening
The opening is Enter only now: no form between the fall and the lobby. The old form can still be asked for with `?form=on` in the address (or `localStorage omni:gate-form` = on).

## Fixed
The Inspector no longer pops open over the lobby on landing (it was opening for the master clock the system makes while the opening screen is up).

## Commands
`Omni Post set mode(on|low|off)`, `Omni Post where`.

## Notes
- Not tested on a phone yet; the finish uses a render target, so check the frame rate on the Fold7 and S23 (`Omni Post set mode(low)` if it is slow).
