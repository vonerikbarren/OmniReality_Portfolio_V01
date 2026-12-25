# Places: Back and Forward (V321)

Applies to V321.

The app remembers where you have stopped in the space, and the **Back** and **Forward** buttons fly you through those places, like a browser's history.

## How a place is recorded
- You do nothing. When the camera has stayed still for about a second, at least 6 units away from the last place (or looking at a spot at least 6 units away), that spot becomes a new place.
- It does not matter how you got there: Take Me There, a map or container goto, a store glide, walking, or orbiting. Only where you stop counts.
- Flying back to a saved place does not add a new one.
- A new stop after you have gone Back drops the places that were ahead, like a browser.
- The list holds the latest 60 places. It is kept for this visit only: a reload starts a new history. It is separate from the scene's undo (Ctrl+Z), which undoes edits to nodes.

## The buttons
Ribbon, **Home** tab, **Navigation** group (next to Landing): **Back** and **Forward**. A short notice says which place you went to ("Place 3 (3 of 5)"), or that there is nothing further back or ahead.
- The camera glides there (between about half a second and two seconds, longer for far places). **Esc** stops the glide.
- The look-at point comes back too, so you face the same way as when you stopped.

## Commands
- `Omni Places back` / `Omni Places forward`
- `Omni Places list` shows the places; `>` marks where you are.
- `Omni Places goto n(2)` flies to place number 2 (1 is the oldest).
- `Omni Places clear` forgets the history but keeps the place you are standing in.

## What it does not do yet
- It does not save the history in the scene file or between visits.
- It does not record places inside a fast flight, only where you come to rest.
- The labels are plain numbers ("Place 4"); naming places comes later.
