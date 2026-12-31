# Your desk, the OmniDome and the floor manager (V334)

Applies to V334.

## Pods and your desk
Every floor of the tower has about 24 pods floating in the air: a seat with **four curved monitors** round it (slices of a cylinder; eight the same way later). They are scenery for now. Your own pod is on floor 3, marked with a gold ring. Pick **Your desk** on the pad (or `Omni Walk to target(mydesk)`) and you glide to the seat and sit. Until you sit, the dome does not exist around you.

## The OmniDome
Round your seat is a ring of OmniWindowWidgets. Each is a space (a saved scene) with a view. The first four are Omnimus, the Bomber's Notebook, the Feed and People.
- **Spin:** Dome tab on the pad, or `Omni Dome spin steps(1)` (-1 for left). The ring turns by whole columns.
- **Rows:** `Omni Dome build row(1)` adds a row above (-1 below), up to 3 each way, one at a time. New rows start empty and show faint ghost slots. `Omni Dome drop row(1)` removes the outer one.
- **Layers:** panes behind the front one. A slot address looks like `r+1.c2.l0` (row, column, layer). `Omni Dome panel slot(r+1.c0.l1) space(notebook)`.
- **Many spaces or one space:** `Omni Dome mode row(1) kind(one)` marks a row as one space seen from different views.
- **Columns:** `Omni Dome columns count(8)` (4 or 8).
- Your layout is saved on this device. `Omni Dome reset` goes back to the four. Forgetting yourself at reception also resets it. The back end will change where it is kept.

## Carry my dome
`Omni Dome carry state(on)` (or the Dome tab button) makes the monitors follow you wherever you fly in the tower, facing the way you were looking when you turned it on. Off: they wait at your desk, and flying away takes them off.

## The floor manager
A round figure beside your desk on floor 3. Glide to him (pad: Floor manager) and he talks on the Talk tab: how the monitors work, carrying your office, or take me to my desk.

Not yet: live spaces inside the panels (only labels now), drag to spin, the CEO's sphere lift (V335). Real devices: not verified.

## Panel sides and notes (V341)
Every dome panel now has a **side** that shows its contents: **Inside** (what you see from your seat, the default), **Outside** (what a person standing beside the dome would see), or **Both**. The inside picture is now flipped the right way, so text reads correctly.

A panel can also be a **note**: a small text panel you write yourself. On the pad's Dome tab, tap **New note panel** (the ring grows to eight columns if the first four are full), tap a panel in the PANELS list to pick it, choose **Inside / Outside / Both**, type a title and your note (up to 400 characters), and press **Save note**. Spin the dome to find it.

Commands: `Omni Dome note text(buy milk) title(Shopping) side(both)`, `Omni Dome note slot(r0.c4.l0) text(...)`, `Omni Dome face slot(r0.c4.l0) side(out)`.

The Dome tab also has a **Testing: give me LabAccess now** button that skips the tutorial (the same as `Omni Labs grant`), so you can try the OmniLabs trip straight away. If Take Me There to OmniLabs says it needs LabAccess, that is the tutorial not being finished yet.
