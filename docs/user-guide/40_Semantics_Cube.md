# 40 — The semantics cube (V243)

A six-face cube, one face per axiom: ◉ Identity, ⓘ Information, ▦ Space, ⧖ Time, ↯ Power, ❖ Expression. This is the SKIN of the OmniSemanticsVoxelNode; it is drawn by a PolyNode, so tap a face for its menu. Each face has the axiom's tag and fires `semantics:<axiom>` when clicked.

- `Omni Semantics create skin(default) id(sem1) pos(0, 5, 0)` — skins: default (symbol + name, axiom colours), plain (names only), contrast (black on white), blank (every face "not defined").
- `Omni Semantics face id(sem1) axiom(time) icon(⧖) label(Clock) [event(my:event)]` — axiom by name or 1-6.
- `Omni Semantics list`

Faces can also hold a picture or video from the library (page 41 covers lineups and attachments). To show meaning by CHANGE on a face's axiom, see page 78. See docs/architecture/OMNISEMANTICS_DESIGN.md.
