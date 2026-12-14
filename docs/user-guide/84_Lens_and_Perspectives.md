# Lens and Perspectives (V314)

A lens changes how the **OmniSense plane** looks without changing any room. Open it with the ribbon **Lens** button or `Omni Drift panel`.

## The lenses
| Lens | What each room shows |
|---|---|
| Off | The plane as it was |
| Truth | true (green), false (red), undefined (grey). Rooms you have not marked are dimmed |
| SWOT | S green, W amber, O blue, T red. The states are set by you; the lens only shows them |
| Perspective | One actor's own timeline: NOW gold, PAST blue, FUTURE dark, UNSEEN purple |

**Dim the rest** (button): on = rooms the lens says nothing about are darkened (sense feel); off = they stay as they are (glow only).

## Perspectives (the Majora's Mask idea)
1. Add actors (Link, Kafei, ...): `+ Actor`, or `Omni Drift actor name(Kafei)`.
2. Tap a room in OmniSense, choose who you are **Reading**, set the **hour** and add an event: `+ Event`, or `Omni Drift event actor(Kafei) room(1,0,0) hour(5) text(hides)`.
3. Choose **Reading** = Kafei and the hour slider: the room Kafei is in at that hour is NOW, rooms he has been in are PAST, rooms he has yet to reach are FUTURE.
4. Choose **seen by** = Link: any event of Kafei's where Link had no event in the same room within the window (1 hour by default) shows as UNSEEN. It really happened; Link does not know it. That is Kafei's true reality.

## The trail
Tap a room, then **Acquire**: it joins the trail with the lens and hour at that moment. A room with `requires(...)` is a gate and refuses until those rooms are acquired. **Undo** takes the last one off.

## Commands
`Omni Drift lens name(truth|swot|perspective|off) [dim(on|off)]`, `room [room(x,y,z)] [swot(S)] [truth(true)] [requires(x,y,z;x,y,z)] [learn(text)]`, `actor`, `unactor`, `event`, `unevent`, `view [actor] [observer] [hour] [window]`, `acquire`, `undo`, `trail`, `clear`, `reset`, `info`, `panel`.
Everything is saved in this browser (`omni:drift:v1`).

## Not built yet
Travelling the trail with the avatar, gates shown in the 3D view, diving into a room and surfacing, the guided ride, and showing the actor's path as a line on the plane.
