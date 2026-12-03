# Map (OmniMapNode)

A Map node is a whole landscape for a reality. It has a size (how large the reality is), a limit (what the edge does), areas on levels joined by glowing paths, and it can sit inside a parent map. The first look is "net home": a dark glass floor with a faint grid, raised glowing plates, neon paths that turn at right angles, pylons, gates and light packets that run along the paths.

## Make one
Ribbon button "Map", the draw-mode tile "Map", or `Omni Map create size(district) complexity(4) seed(21) limit(wall)`.
- **Size**: room (12 cells), block (24), district (40), city (64), region (96). One cell is 4 units.
- **Complexity** 1 to 5: more areas, more extra loops of paths, and more levels (a terrace is raised 3 units per level, up to 3).
- **Seed**: the same seed, size and complexity always make the same landscape. A new seed is a new landscape.
- **Limit**: wall (stops you at the edge, drawn as a tall frame), void (the edge drops away, red rim), wrap (the far edge joins the near one, cyan rim). The limit is shown and reported; it does not stop the camera yet. `Omni Map where` tells you whether you are inside it.

## Areas and routes
Kinds: hub (the centre), plaza, terminal, tower, garden, vault, gate (a way out). `Omni Map legend` lists them.
- `Omni Map area id(map) kind(tower) name(...) at(x,z) size(w,d) level(1)`, `areaset`, `unarea`.
- `Omni Map route id(map) from(a1) to(a2)` joins two areas; `unroute` removes one.
- `Omni Map link id(map) area(a1) type(node|map) ref(id)` makes an area lead to a scene node or another map. `type(none)` clears it.
- A map you edit is marked edited. `Omni Map generate` refuses to replace an edited map unless you add `force(on)`.

## Parents, embedding and the tree
`Omni Map embed id(child) in(parentMap) area(a2)` puts a map inside another and makes the parent area link to it. `in(none)` takes it out. A map can never be inside itself or inside something it contains, and maps nest at most 6 deep. `Omni Map tree` shows who is inside whom, with the number of areas and routes of each.

## Getting around
- `Omni Map path id(map) from(here) to(a5)` lights the quickest way (climbing a level costs extra).
- `Omni Map goto id(map) area(a3)` glides the camera there (Esc stops it). `Omni Map follow id(map) area(a2)` goes to whatever the area links to.
- `Omni Map panel id(map)` opens the mini 3D map: drag to turn and tilt, wheel to zoom, click an area to pick it. A white dot with a line shows where you are and which way you face. Buttons: Go there, Route from here, Follow link, Clear route. Under it is the tree of all maps; click one to open it.

## Not yet
The Mega Man Battle Network style is the first look only. Other styles, walking on the map as a character, forcing the limit on the camera, shrinking a child map into its parent area, and other kinds of landscape (caves, islands, orbiting rings) are still to come.
