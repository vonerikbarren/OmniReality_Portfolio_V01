# Storefront (OmniStorefront)

A Storefront is one of your stores standing in the scene as a small building, in the Battle Network and Tron look: dark slabs, bright edges in the store's colour, a glowing sign with the store's name and item count, and an amber door. It only points at a store. The products, prices and wallet stay in the store itself. Walking in opens that store.

## Put one in the scene
Ribbon button "Storefront" (or the Storefront tile in the node picker, or `Omni Storefront create`) puts a front for your active store where you are aiming. `store(id)` picks another store (`Omni Storefront stores` lists them). Four styles: **kiosk** (a small stall), **shop** (walls, glass, door, awning), **arcade** (two pillars and a glowing portal), **tower** (stacked glowing tiers). The style and colour follow the store type unless you choose them: `style(tower) accent(#ff3cf0)`.

## Walk in and leave
Inspector "Walk in" or `Omni Storefront open id(x)` makes that store the active one and opens it. "Leave" or `Omni Storefront leave` closes it and glides you back to where you stood. "Look at it" (`look`) flies to the street in front of it without opening it. Esc stops a glide. A front marked **closed** shows a red CLOSED sign and will not open. If its store was deleted the sign says "store missing".

## Place it anywhere
- `position(x,y,z)` puts it at a point.
- `on(mapId) area(a3)` stands it on a map area.
- `in(containerId) cell(x,y,z)` stands it in an empty cell of a container. It shrinks to fit the cell (`fit(off)` keeps its size) and tells you if there is nothing under the cell. A wall, floor, glass or door cell is refused.
- `Omni Storefront place id(x)` moves it later; with nothing else it goes where you aim.

## A mall
`Omni Storefront mall shape(ring)` makes a front for each of your stores that has none, around a spot (`shape(row|grid)`, `spacing(14)`, `position(x,y,z)` or `on(map) area(a1)`). They get a group name (mall1, mall2 ...); `Omni Storefront unmall group(mall1)` takes the set away. Only one store is ever loaded, so a mall is cheap. Each front has three levels of detail by distance: full, a simple block, or a beacon; far ones hide. They share a draw-call budget (default 160): `Omni Storefront budget` shows how many are full, simple or beacons, `budget calls(300)` changes it. The budget is a guess until it is measured on your phone.

## Not yet
Several stores in one front, buying from the street without walking in, doors that move you, per-front hours, a front on a nested container cell, and real-device measurement of the mall budget.
