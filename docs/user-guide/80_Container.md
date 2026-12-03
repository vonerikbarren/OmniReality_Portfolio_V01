# Container (OmniContainer)

A Container is a sandbox object made of voxel cells: a room, a hall, an apartment, a tower, a dome, a ring, a pavilion, a building inside a glass sphere, or a blank block you build in cell by cell. It has a Tron look: dark bodies, bright lines on every edge (cyan for the top container, orange for what is inside it, then magenta and green), amber doors and pale glass.

## Put one in the scene
Ribbon button "Containers" (or `Omni Container palette`) opens the sandbox palette. Click a tile and it is placed where you are aiming (the floor under the middle of the screen), snapped to the voxel lattice, and selected. The draw-mode tile "Container" makes a room. Or by command: `Omni Container create preset(tower) floors(8)`.
- `position(x,y,z)` puts it at a point. `on(mapId) area(a3)` stands it on a map area. `snap(off)` skips the snapping. `Omni Container place id(x)` moves it later; `snap id(x)` lines it up again.
- Click the glowing pad to select it (the voxels themselves are not clickable).

## Built from voxels
- A **cell** has a role: wall, floor, glass or door. An empty cell is open.
- The **voxel unit** says how many cells fit across one voxel room (20 units): 1, 2, 4 (default, 5 units per cell), 8 or 16. Cells line up with the voxel rooms, so `Omni Container rooms id(x)` tells you which rooms a container touches.
- **Enclosed** cells are empty cells sealed in on every side. That is the space the container defines. A door or a pane does not open it; a missing wall does.
- Edit: `cell id(x) at(2,1,0) role(door)`, `fill id(x) from(0,0,0) to(7,0,7) role(floor)` (role none clears), `door id(x) at(3,1,7) name(Lobby) type(map) ref(town)` makes a door lead to a node or map.

## Smaller containers inside
`Omni Container child id(x) preset(room) k(2) at(3,1,3)` puts a smaller container inside. **k** says how many times finer its cells are (1, 2, 4 or 8), so a desk can have cells a quarter the size of the room around it. It sits at a whole cell of its parent. Rules: it must fit inside the parent's bounds, it cannot sit in a wall or floor cell, and it cannot overlap a sibling. It reports whether it is enclosed ("inside") or only placed. `in(c1/c2)` goes deeper; containers nest three deep, 16 per container, and cells never get finer than 1/16 of a room. `move`, `unchild`, `tree`, `stats` do what they say. The "Orb house" preset is a building inside a glass sphere.

## Probe, and no physics
`Omni Container probe id(x)` says what is at the camera (or `at(x,y,z)`): a wall cell, an open cell (enclosed or not), or outside, and in which inner container. There is no physics: nothing falls, bounces or collides. The rules are occupancy rules. Walking into walls and collision for the camera can be built on probe later; a physics engine for moving things is a separate, optional step.

## Not yet
Clicking a single voxel to edit it, drag-to-build, other looks besides Tron, popping a smaller container out as its own node, and making a door actually move you through to what it leads to.

## Camera collision (V309)
Walls, glass and floors of a container now stop the camera; doors let it through. While you steer the camera yourself, a move that would go through a solid cell is cut short and you slide along the surface instead of sticking to it. If you are already inside a wall (say you built the container around yourself), you may move freely, so you can always get out. Flights the app makes for you (Map goto, Storefront look and leave, presentations) and jumps over 12 units are never blocked, so a tour is not stopped by a wall.

- On by default for every container. `Omni Container collide off` (or `on`) switches it; `radius(0.6)` sets how big the camera is (0.1 to 3 units, never more than almost half a cell).
- Per container: the Inspector tick "Solid", or `Omni Container solid id(x) off`. A container that is not solid never stops the camera.
- `Omni Container bump id(x) from(x,y,z) to(x,y,z)` tries a move without moving anything and says where you would stop and which sides were hit. `Omni Container collide` alone shows how many times the camera was stopped.
- Smaller containers inside are solid in their own finer cells.
- Only the camera is stopped. Nodes, other objects and the orbit target are not; no physics engine.

### The Collide button (V310)
The ribbon has a **Collide** button next to Containers. Tap it to turn camera collision off (you fly through walls) or on (walls, glass and floors stop you). The choice is remembered on this device. Same thing by command: `Omni Container collide off`.
