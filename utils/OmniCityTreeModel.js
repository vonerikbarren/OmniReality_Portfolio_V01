/**
 * utils/OmniCityTreeModel.js (V344) - the big tree in the middle of the square, pure.
 * A trunk, a canopy of leaf blobs, white nexus "roots" spreading across the ground of the square (they breathe like the tower trails) and a thin white
 * beam from the top up to the Life Reality in the OmniDataSky: the branches reach up toward the sky city. Nothing here touches three.js.
 */
import { makeRng } from './OmniAtriumModel.js'
import { curve } from './OmniTrailsModel.js'
import { structureById } from './OmniDataSkyModel.js'

export const TREE = Object.freeze({ trunkH: 26, trunkR0: 4.2, trunkR1: 2.4, solidR: 5.5, rootCount: 12, rootFrom: 4.6, rootTo: 62, rootY: 0.22, top: Object.freeze([0, 58, 0]) })

/** The leaf blobs of the canopy: [{ pos: [x,y,z], r, shade }] (shade 0..2 picks one of three greens). Same every time. */
export function canopy () {
  const rng = makeRng(90210), out = [{ pos: [0, 42, 0], r: 15, shade: 1 }]
  for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2 + rng() * 0.5, d = 9 + rng() * 9, y = 30 + rng() * 22; out.push({ pos: [Math.cos(a) * d, y, Math.sin(a) * d], r: 7 + rng() * 6, shade: Math.floor(rng() * 3) }) }
  return out
}
/** Big branches: [[from], [to]] pairs from the trunk top out into the canopy. */
export function branches () { const rng = makeRng(4242), out = []; for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2 + rng(); out.push([[0, 22, 0], [Math.cos(a) * 12, 34 + rng() * 6, Math.sin(a) * 12]]) } return out }
/** The roots: curved paths across the ground from the trunk out toward the edge of the square. [{ id, pts: [[x, y, z], ...] }] */
export function roots () {
  const out = []
  for (let i = 0; i < TREE.rootCount; i++) { const a = (i / TREE.rootCount) * Math.PI * 2, s = [Math.cos(a) * TREE.rootFrom, TREE.rootY, Math.sin(a) * TREE.rootFrom], e = [Math.cos(a) * TREE.rootTo, TREE.rootY, Math.sin(a) * TREE.rootTo]; out.push({ id: 'root' + i, pts: curve(s, e, i % 2 ? -1 : 1, 16) }) }
  return out
}
/** The beam from the top of the tree to the Life Reality: two points. */
export function beam () { return [TREE.top.slice(), structureById('lifetree').pos.slice()] }
/** Is a flat point inside the trunk (for keeping people out)? */
export const inTrunk = (x, z) => Number.isFinite(x) && Number.isFinite(z) && Math.hypot(x, z) < TREE.solidR
