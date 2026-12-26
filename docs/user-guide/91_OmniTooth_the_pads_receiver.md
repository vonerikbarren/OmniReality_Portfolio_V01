# OmniTooth: the pad's receiver (V327)

Applies to V327.

Anything in the lobby that you can connect to gives off a signal. The OmniPad listens. (OmniTooth is the working name; it may change.) The pad's edge and a small light show what it hears, and the colour is never the only clue.

| Edge | Shape | Meaning |
|---|---|---|
| Green | ring, slow pulse | in range, you can connect |
| Amber | diamond, quick pulse | in range, but it needs another badge |
| Blue | solid dot, steady | connected |
| Red | cross, fast pulse | refused |
| Grey | small dot | nothing in range |

Each change also plays a short sound and, on a phone, a short vibration. Turn the sound off with `Omni Tooth sound on(off)`. Reduce motion turns the pulse off.

## In the lobby
- At the door the receptionist is in range: the pad goes green. Press **Connect** (it names what it will connect to).
- Walk up to the gates with no badge: amber. Connecting is refused with the reason ("needs a Guest badge: ask Reception"), and the light turns red until you walk away.
- Elevators need a Member badge; the feed wall needs none.
- Walk out of range and a connection drops.
- If you lock a target (tap it, or Take me there), the pad reports on that one when it is in range; otherwise on the best news nearby.

## ID tab
The ID tab shows your badge and its six faces (Identity, Information, Space, Time, Power, Expression). A Guest badge lights Identity first. The receptionist hands out the real badge in a later build; until then use `Omni Tooth badge level(guest)` (or `none`, `member`) to try it.

## Commands
`Omni Tooth scan`, `Omni Tooth connect target(gate1)`, `Omni Tooth badge level(guest)`, `Omni Tooth sound on(off)`.

## Notes
- The pad measures distance once a second, not every frame.
- Not tested on a phone yet (vibration needs Android Chrome and a tap on the page first; sound needs a tap first).
