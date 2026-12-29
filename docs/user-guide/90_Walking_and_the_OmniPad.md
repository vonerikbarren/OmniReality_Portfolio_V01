# Walking and the OmniPad (V326)

Applies to V328.

In the lobby, "Take me there" walks. It follows a path along the floor, turns with it, and at the end faces what you asked for. Nothing moves your camera unless you ask.

## What you see
- **Receptionist** at about ten o'clock, left of the aisle, with a lit desk.
- **Gates** straight ahead (three lanes with readers). They are closed until a badge opens them.
- **Elevators** behind the gates, under the sign.
- **Feed wall** on your right: five plain panels (they show nothing yet).
- A target marker is locked on the receptionist as soon as you land. On the pale room it is drawn dark so it stays sharp.

## How to go somewhere
1. Tap a target in the room (receptionist, a gate, an elevator, the feed wall). It locks and you walk there.
2. Or use the **OmniPad** (a box at the bottom right that slides up like a chat box, and slides back down when you are not using it): the big "Take me there" button goes to whatever is locked; the arrow opens the list (Reception, Gates, Elevators, Feed) and a Stop button.
3. Or type: `Omni Walk to target(reception)` (also gates, elevators, feed, gate0 to gate2, elevator0 to elevator2), `Omni Walk stop`, `Omni Walk where`.

## Stopping
Touch the screen, scroll, or press a move key and the walk stops where you are. With Reduce motion on, you arrive at once.

## Gates
You can walk up to the gates. Without a badge the elevators behind them are refused: "the gates are closed: a badge from Reception opens them". The badge arrives in a later build.

## Notes
- Dragging turns your head (the view pivots 10 units ahead of you after a walk).
- There is still no wall collision when you fly; the walking path itself is checked against the walls.
- Not tested on a phone yet.
