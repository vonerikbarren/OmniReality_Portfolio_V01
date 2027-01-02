# Workspaces, snapshots and access badges

Applies to: V346

## Workspaces
A workspace is a whole desktop: its set of scenes (place, dome and camera). You can have several. One is the primary (your main desktop). The scenes you see and save are always the ones in the workspace you are in.
- Three demo workspaces are built in (the desk, the tower, the city). They never change. If you save a scene while one is open it is put back.
- `Omni Workspace list`, `where`, `new name(work)`, `open name(work)`, `primary name(work)`, `remove name(work)`.
- Main always stays. The primary and the demos cannot be removed.

## Snapshots and merging (like git)
- `Omni Workspace snapshot name(label)` saves a point you can go back to. `Omni Workspace restore n(2)` goes back to it. A snapshot of now is taken first, so going back can be undone too.
- `Omni Workspace merge from(work) into(main)` only says what would happen. Add `confirm(yes)` to do it. Scenes with the same name: the one already there stays, the other comes in renamed (name-work).
- A merge cannot be split again. To undo it go back to the snapshot taken just before: the merged workspace comes back.
- Merging a demo copies it in and the demo stays. Main cannot be merged away; merge others into it.
- Everything has an id, so one workspace can point at another's scene as workspace/scene without merging.

## The Z panel buttons
The pad Dome tab has a WORKSPACES section: Layers (the panels stacked behind, as before), States (step through this workspace's snapshots) or Workspaces (step through the workspaces). `Omni Workspace zmode mode(states)` and `Omni Workspace z dir(next)` do the same.

## The Access tab on the Hands
Each of the four corner Hands has a small Access tab. Press it for a card listing your badges: the entry badge, OmniCity, the tower floors, LabAccess, OmniLabs and the lab tunnel, and which workspace you are in. It only shows what you hold; it never grants anything.
