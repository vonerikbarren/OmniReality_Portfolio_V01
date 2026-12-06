# Stacks and layers (V312)

A **stack** puts nodes one on top of another. The nodes can be of any kind (a Data pad, a Storefront, a plain node...). Each node keeps its own size, so the gap between layers is measured from the real edges.

## The quick way: Stack mode
1. Select a node.
2. Tap **Stack** on the ribbon (or `Omni Stack mode on`).
3. Create another node (any kind). It lands **on top of the selected node** and becomes the selected one, so you can keep adding.
4. Tap **Stack** again to turn it off. New nodes then go where you aim.

## The first layer is the base
The base stays where it is. Move the base and the whole stack follows. Layers are numbered from the bottom (1 = the base).

## The OmniLayerPanel
Tap **Layers** on the ribbon, or **Open OmniLayerPanel** in the **Layers** block at the bottom of any node's Inspector, or type `Omni Stack panel`. It is a movable panel (drag the title bar; it remembers where you put it).
- **Stacks:** each stack with its name, direction, gap and alignment, then its layers, **top first**.
  - Tap a layer to select that node.
  - Up / down arrows change the order. **Hide** / **Show** keeps the layer in the stack but does not draw it. The cross takes it out of the stack (it stays where it is).
  - **Flip** reverses the order. **Dissolve** releases every node where it stands. **Add selected on top** puts the node you have selected on the stack.
- **Time tunnel nodes:** every Time tunnel in the scene with its nodes (see the Time Tunnel page). Tap one to select it and open the timeline on it.

## Directions and gap
`dir` is up, down, forward, back, right or left. `gap` is the space between layers (0 to 50 units). `align(center)` lines layers up on the base's middle; `align(base)` keeps each layer's own sideways position.

## What cannot be stacked
Things that are world-sized or place themselves: a **Map**, a **Container**, a **Sky**, a **Time tunnel**, a Path. They are refused with a reason. Put things inside a Container instead.

## Commands
`Omni Stack create ids(a,b,c) [name(...)] [dir(up)] [gap(0.2)] [align(center)]`, `add`, `remove`, `move id(x) by(1)`, `flip`, `set`, `hide`, `show`, `dissolve`, `relayout`, `mode on|off`, `panel`, `info`, `list`.
Terminal names (vocabulary only): STACK-MAKE, STACK-ADD, STACK-REMOVE, STACK-FLIP, STACK-CHANGE, STACK-SHOW, LAYER-HIDE.

## Not yet
Stacks inside a Container cell grid, stacks of stacks, dragging a layer in the panel to reorder, and a layer lock.
