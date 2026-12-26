# 1. Getting Started

Applies to: V327 · Status: the Enter, landing tour, ribbon tabs and saving sections were rechecked against the V317 code on 2026-12-16; the rest of this page is unchanged from V188 and is being rechecked page by page · Real devices: not verified.

[Guide index](README.md) · Next: [The Four Hands](02_The_Four_Hands.md)

A **Reality** is a 3D space you can fly through. OmniOS (this app) is made of Realities, and what you see first is one of them. You look around, click things, and build things called **nodes** (small objects you place in the space).

## Enter

1. Open the app. The opening screen is **light**: a white background, the word **Omni⟐Star** in black, a field of stars joined by faint lines, and a thin loading bar. A small **OmniOS** sits under the word. The version label (for example `OmniOS_sandbox_A00_V322`) is at the bottom right, and a **gear** at the bottom left changes how the opening looks. When loading finishes, an **Enter** button appears. Details: [Opening screen and the key ring](57_Opening_Screen_and_KeyRing.md).
2. Press **Enter**. The words and bar let go, the app asks the browser for fullscreen, and the camera starts to fall from very high above. Halfway down it **holds** while the **key ring** form slides in (Visitor name, a glyph, a string and a digit key). This is a showcase gate, not security: any complete entry opens it except digits that are all zeros, which shows the error on purpose. When it opens, the fall carries on to the landing.
3. To skip the form, open the site with `?gate=off` on the end of the address, or turn the key ring off in the gear. A copy of the app shown inside another page never asks. If your device is set to reduce motion, the opening shows one still frame and Enter works the same.
4. **Lobby (V325).** The fall now ends inside the OmniStarCorp lobby (see page 89) and the camera is yours at once, with no tour. With `?lobby=off` you land in the old empty space and get the tour described next. **Landing tour (only with the lobby off).** After the fall, the camera pulls back to a distance of 1000 from the middle and makes one slow lap around it, about 10 seconds in all, so you see the whole space. Drag, scroll, touch or press a move key and the tour stops at once, leaving the camera where it is. Press **C** (or the ribbon Home > **Landing** button) to return to the landing point. Add `?tour=off` to the address to skip the tour.
5. When you land, **no window opens by itself** (V322; before, the browser window, its Properties panel and the OmniKeys keyboard did). Press **B** for the browser window, or use the ribbon. To get the old behaviour back on one device, run `localStorage.setItem('omni:windows-on-landing', 'on')` in the console (all three), or `'omni:keys-on-landing'` set to `'on'` (keyboard only).

## Move the camera

| What | Mouse | Keyboard |
|---|---|---|
| Look around (orbit) | Drag with the left button | Arrow Left / Right (orbit), see [cheatsheet](10_Keyboard_and_Touch_Cheatsheet.md) |
| Zoom | Mouse wheel (or middle button) | |
| Pan | Drag with the right button | |
| Fly forward/back/sideways | | W A S D |
| Up / down | | R / F, or Arrow Up / Down |
| Back to the start view | | C |

Limits: you can zoom in to 1 unit from the middle point and out to 80 units. The camera glides to a stop (damped). The orbit point starts at the middle of the space, 2 units up. The TakeMeThere action in [Tunnels](05_Tunnels_and_Axes.md) can raise the 80 limit.

## Select a node

Click a node in the scene. The **Inspector** opens on the right ([Nodes and Inspector](03_Nodes_and_Inspector.md)). Click empty space to deselect.

## The screen at a glance

| Part | Where | What it is |
|---|---|---|
| Global bar | Top, 48px tall | Logo, your profile, Current State (space, time), the ⟐Notify bar, and 8 menus: Realities, Experiences, Perspectives, Times, Spaces, Objects, Windows, Assistance |
| Ribbon | Under the bar | Nine tabs: OmniStar, Home, Create, Tools, Sandbox, Inspector, Realities, Time & Value, Hands, each with groups of buttons ([Ribbon](07_Ribbon_Notify_and_Dock.md)) |
| userCompass | Under the logo, above the top-left hand's ☰ MENU | A small clear globe that spins slowly. Hover for its name, click it (or right-click) to open its settings. It hides itself when the window is too narrow for it (the ribbon then covers that strip). Options: [Settings and Admin](09_Settings_and_Admin.md) |
| Hands | Four screen corners | Four 2x2 button groups. ☰ opens a menu, ⚇ opens a pad, ⬢ opens tools ([Hands](02_The_Four_Hands.md)) |
| Dock | Bottom, 52px tall | Pinned icons ⚇ and ⚉, minimized panels, a panel tray button |
| OmniNotify box | Under your profile (V190) | Tells you what anything under your pointer is and what key it has |

## Saving

The app saves in your **browser** (localStorage), on this device only. There is no account or server (the key ring on the opening screen is a showcase gate, not an account). It saves on its own when you leave or hide the page. The ribbon has a **Save nodes** button (Realities tab, Save group) that saves right now.
To keep a scene as a file, or move it to another device, use **Export scene** and **Import scene** (Realities tab, Save group): [The scene file](33_Scene_File_omni_json.md) and [Scene file extras](45_Scene_File_Extras.md). The file can also carry the wallpaper cue track ([Cue track](86_CueTrack.md)).

| What is saved | Saved under (plain words) |
|---|---|
| Nodes and the lines between them | nodes, edges |
| Timeline | timeline |
| Hand settings, pad positions | hands settings, movement pad detach |
| Ribbon tab, hand visibility | ribbon, hands banner, bottom hands |
| Store and wallet | store, value, store settings |
| Admin settings, theme, panel opacity | admin settings |
| Opening screen look and key ring settings | omni:gate-v1 |

What does **not** survive a reload: which panels are open, the Primary Time seconds counter (it restarts), the camera position, and sandbox store state if you used Reset sandbox. Clearing browser data erases everything. See [Troubleshooting](11_Troubleshooting.md) for the exact key names and how to clear them.

## Where next

The guide index lists every page, from the four hands to the cue track. Open it from the ribbon OmniStar > **Docs** button, or search with **Q** (OmniStarLight).

Planned (not available yet): undo and redo, copy and paste. See [DeeperSettings build order](../dev/Roles/Developer/buildOrder_DeeperSettings_V01.md).
