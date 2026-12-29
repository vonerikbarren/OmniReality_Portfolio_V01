# OmniFeed: the lobby feed (DESIGN plus what V331 built)

Applies to V331. Part of the ecosystem plan (see OMNIECOSYSTEM_DESIGN.md, section 7: "Feed on the right").

## What it is
A feed, not a bulletin board: a list of cards the visitor reads in order. Two views of one list: an ambient wall of plane panels on the right glass wall of the lobby, and the readable Feed tab on the OmniPad. The wall shows WALL_SLOTS (5) cards at a time and only those are drawn (five small canvases of 264 x 240, repainted when the window moves). The list can be any length.

## Built (V331)
- `utils/OmniFeedModel.js` pure rules: starter cards, your own cards (cleaned, capped at 30, newest first), window and scroll maths, text wrapping, export and import. Built-in ids start with `s-` and can never be imported or removed.
- `systems/OmniFeed.js` (SERVICES.feed): the list, the wall's start, the selected card; event `omni:feed-changed { total, start, window, selected, list }`; saved under `omni:feed-v1`; wiped by `omni:forgotten`.
- `modules/OmniLobby.js`: five `PlaneGeometry` panels in front of the frames, repainted on the event; water disc and 180 drops (`Points`, positions moved on the CPU each frame; rest in low mode).
- Pad Feed tab, `Omni Feed show | scroll | post | remove`.

## Rules
- Cards are plain text. Nothing a visitor types becomes markup: the model strips angle brackets and control characters, the wall paints text on a canvas, and the pad uses textContent.
- Local first behind one list: a live source is another way to fill the same list, tagged with its own kind. External cards must go through the same cleaner and the same caps.
- Anti-engagement (ecosystem section 1): the feed is short, has no counts, no likes, no infinite scroll and no unread badges.

## Open
1. Live sources and who may post to a shared feed (backend, January).
2. Tap-on-panel (select a card by tapping the wall) is not built; the pad list does it.
3. Export and import of your cards exists in the model but has no pad button yet.
4. Panels for other levels (a Corp's own announcements) reuse the same model with a different list.
