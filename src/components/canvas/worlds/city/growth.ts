/**
 * What grows and lies about in Cogwheel City: trees kept as neatly as
 * everything here, clipped into balls and tiers, each in a copper collar;
 * bushes, grass and pebbles; and the inventors' odds and ends, spare cogs,
 * springs and barrels of bolts. And where each of them stands, for whatever
 * draws many at once. Nothing here knows about React.
 */
import * as THREE from "three";
import { gearRadius } from "@/game/logic/gears";
import { BUSH_SIZE, getScenery, PARTS_SIZE, TREE_SIZE, type BushInstance, type PartsKind, type PebbleInstance, type ScatterInstance, type TreeInstance, type TreeKind, type TuftInstance } from "@/game/world/city/scenery";
import { terrainHeight } from "@/game/world/city/terrain";
import { at, ball, box, cylinder, disc, extrude, faceted, leafy, madeOf, merge, paint, paintFaces, paintGradient, part, swayByHeight, type Triangle, tube, turned, twoSided } from "../../lib/geometry";
import { withSimpleShadow } from "../../lib/shadows";
import { settle } from "../../lib/settle";
import { cogOutline, cogReach } from "./cogs";
import type { Geo } from "./kit";
import { BRASS, COPPER, ENAMEL, GROWTH, STEEL, WOOD } from "./palette";

/** Leaves are painted in greys, from their shaded foot to their lit top, and each plant's own green comes on top of that. */
const [SHADE, LIGHT] = ["#a9a9a9", "#ffffff"];
/** How far a crown moves in the breeze. */
const CROWN_SWAY = 0.05;

/** A tree with its foot in a copper collar: one ball with a small one on top, or a poplar clipped in three tiers. */
export function buildTree(kind: TreeKind): Geo {
  const { trunk, reach, height } = TREE_SIZE[kind];
  const stem = (top: number) => [
    madeOf(part(cylinder(trunk * 0.62, trunk * 0.9, top + 0.3, 6, true), WOOD.dark, { p: [0, (top - 0.3) / 2, 0] }), "bark"),
    part(cylinder(trunk + 0.04, trunk + 0.12, 0.34, 6, true), COPPER.mid, { p: [0, 0.05, 0] }),
  ];
  if (kind === "round") {
    return merge([
      ...stem(1.7),
      madeOf(paintGradient(at(ball(reach - 0.08, 1), { p: [0, 2.6, 0], s: [1, 0.84, 1] }), SHADE, LIGHT, 1, CROWN_SWAY), "crown"),
      madeOf(paintGradient(at(ball(0.58, 1), { p: [0, height - 0.56, 0] }), "#cfcfcf", LIGHT, 1, CROWN_SWAY), "crown"),
    ]);
  }
  const tiers = [[0.3, 1.05], [reach * 0.93, 1.55], [reach, 2.3], [reach * 0.5, 3], [reach * 0.8, 3.35], [reach * 0.72, 4.15], [reach * 0.36, 4.7], [reach * 0.55, 5], [reach * 0.4, 5.7], [0, height]] as const;
  return merge([...stem(1.4), madeOf(paintGradient(turned(tiers, 8), SHADE, LIGHT, 1, CROWN_SWAY), "needle")]);
}

/** What casts a tree's shadow: a rougher tree of the same outline, for there are many trees and each is drawn once more for its shadow. */
export function buildTreeShadow(kind: TreeKind): Geo {
  const { trunk, reach, height } = TREE_SIZE[kind];
  const stem = cylinder(trunk * 0.8, trunk, 2, 3, true).translate(0, 0.8, 0);
  const crown =
    kind === "round"
      ? [at(ball((reach - 0.08) * 1.08, 0), { p: [0, 2.6, 0], s: [1, 0.84, 1] }), turned([[0, height - 1.2], [0.66, height - 0.5], [0, height + 0.06]], 4)]
      : [turned([[0, 0.96], [1.09, 1.49], [1.07, 2.75], [0.77, 3.91], [0.73, 4.89], [0, height + 0.08]], 5)];
  return merge([stem, ...crown].map((piece) => paint(piece, SHADE)));
}

/** A low clipped bush; with `flowers`, one dotted with blossom. */
export function buildBush(flowers: boolean): Geo {
  const { reach, height } = BUSH_SIZE;
  const [middle, high] = [height * 0.38, height * 0.62];
  const pieces = [madeOf(paintGradient(at(ball(reach - 0.05, 1), { p: [0, middle, 0], s: [1, high / (reach - 0.05), 1] }), SHADE, LIGHT, 1, 0.02), "crown"), madeOf(paintGradient(at(ball(0.4, 0), { p: [0.42, 0.24, 0.16] }), SHADE, LIGHT, 1, 0.02), "crown")];
  if (flowers) {
    for (let i = 0; i < 7; i++) {
      const angle = i * 2.4;
      const out = 0.12 + (i / 7) * 0.58;
      const up = middle + Math.sqrt(Math.max(0, 1 - (out / (reach - 0.05)) ** 2)) * high;
      pieces.push(part(box(0.15, 0.1, 0.15), GROWTH.flowers[i % 3], { p: [Math.cos(angle) * out, Math.min(up, height - 0.05), Math.sin(angle) * out], r: [Math.sin(angle) * out, angle, -Math.cos(angle) * out] }));
    }
  }
  return leafy(merge(pieces));
}

/** What casts a bush's shadow, with flowers or without. */
export function buildBushShadow(): Geo {
  const { reach, height } = BUSH_SIZE;
  return paint(at(ball(reach * 1.03, 0), { p: [0, height * 0.38, 0], s: [1, (height * 0.65) / reach, 1] }), SHADE);
}

export const buildPebble = (): Geo => madeOf(paint(faceted(ball(1, 0)), LIGHT, 1), "rock");

/** A tuft of grass. */
export function buildTuft(): Geo {
  const blades: Triangle[] = Array.from({ length: 6 }, (_, i) => {
    const angle = i * 2.2;
    const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
    const tall = 0.3 + (i % 3) * 0.09;
    return [
      [cos * 0.05 - sin * 0.045, 0, sin * 0.05 + cos * 0.045],
      [cos * 0.05 + sin * 0.045, 0, sin * 0.05 - cos * 0.045],
      [cos * 0.22, tall, sin * 0.22],
    ];
  });
  return swayByHeight(madeOf(paintGradient(twoSided(blades), "#c4c4c4", LIGHT, 1), "blade"), 0.1);
}

/** The model of each thing that is drawn many at once. The trees and bushes let a rougher shape cast their shadow; grass and pebbles cast none. */
export const buildGrowth = () => ({
  round: withSimpleShadow(buildTree("round"), buildTreeShadow("round")),
  poplar: withSimpleShadow(buildTree("poplar"), buildTreeShadow("poplar")),
  bush: withSimpleShadow(buildBush(false), buildBushShadow()),
  blossom: withSimpleShadow(buildBush(true), buildBushShadow()),
  pebble: buildPebble(),
  tuft: buildTuft(),
});

/** How tall each of the odds and ends is, for a scale of one. */
export const PARTS_TOP: Record<PartsKind, number> = { cogs: 1.4, spring: 1.45, barrel: 1.05 };

/** A plain cog of a few teeth, whole, with a hub: much simpler than those that turn, for there are many of them. */
function spareCog(teeth: number, tooth: number, face: string, side: string): Geo {
  const thick = 0.14;
  const hub = gearRadius(teeth, tooth) * 0.3;
  return merge([
    paintFaces(extrude(new THREE.Shape(cogOutline(teeth, tooth)), thick, 0), (p) => (Math.abs(p.z) > thick / 2 - 1e-3 ? face : side)),
    ...[-1, 1].map((out) => part(disc(hub, 8).rotateX((out * Math.PI) / 2), side, { p: [0, 0, out * (thick / 2 + 0.006)] })),
  ]);
}

/** Two spare cogs, one propped up against the other's back; a big copper spring standing up; or a barrel of bolts. `tint` picks their paint. */
export function buildParts(kind: PartsKind, tint: number): Geo {
  const reach = PARTS_SIZE[kind];
  const top = PARTS_TOP[kind];
  if (kind === "cogs") {
    const [face, side] = [[COPPER.light, COPPER.dark], [BRASS.mid, BRASS.dark], ["#49aea8", "#2f7f7d"]][tint % 3];
    const [other, otherSide] = [[STEEL.light, STEEL.dark], [COPPER.light, COPPER.dark], [BRASS.light, BRASS.dark]][tint % 3];
    const big = 0.084;
    const high = cogReach(9, big).tip;
    // The big one leans back a little; the small one lies on the grass before it.
    return merge([
      at(spareCog(9, big, face, side), { p: [-0.04, (top - 0.04) / 2, -0.42], r: [-0.3, 0, 0.1], s: (top - 0.04) / (2 * high * Math.cos(0.3) + 0.04) }),
      at(spareCog(6, 0.075, other, otherSide), { p: [0.06, 0.07, 0.36], r: [-Math.PI / 2, 0, 0] }),
    ]);
  }
  if (kind === "spring") {
    const turns = 3.5;
    const wire = 0.075;
    return merge([
      part(cylinder(reach - 0.02, reach, 0.12, 10), COPPER.deep, { p: [0, 0, 0] }),
      paint(tube(Array.from({ length: 24 }, (_, i) => ({ p: [Math.cos((i / 23) * turns * Math.PI * 2) * (reach - 0.14), 0.1 + (i / 23) * (top - 0.18), Math.sin((i / 23) * turns * Math.PI * 2) * (reach - 0.14)] as const, r: wire })), 4, 1), [COPPER.light, BRASS.mid, STEEL.mid][tint % 3]),
    ]);
  }
  const waist = reach - 0.02;
  return merge([
    paintFaces(turned([[waist * 0.86, -0.1], [waist, 0.3], [waist, 0.55], [waist * 0.88, 0.88]], 10), (p) => (Math.floor(((Math.atan2(p.z, p.x) / (Math.PI * 2) + 1) % 1) * 10) % 2 ? WOOD.mid : WOOD.light)),
    ...[0.2, 0.68].map((up) => part(cylinder(waist + 0.01, waist + 0.01, 0.08, 10, true), COPPER.dark, { p: [0, up, 0] })),
    part(disc(waist * 0.88, 10), COPPER.deep, { p: [0, 0.82, 0] }),
    // Bolts of brass and steel, heaped up to the brim.
    ...[0, 1, 2].map((i) => part(cylinder(0.13, 0.13, 0.12, 6), i === tint % 3 ? ENAMEL.red : i ? BRASS.mid : STEEL.light, { p: [Math.cos(i * 2.1) * 0.2, 0.92 + i * 0.03, Math.sin(i * 2.1) * 0.2], r: [0.35 - i * 0.2, i, 0.2] })),
  ]);
}

// ---------------------------------------------------------------------------
// Where each stands
// ---------------------------------------------------------------------------

const [leaves, greens, grasses] = [GROWTH.leaves, GROWTH.bushes, GROWTH.tufts].map((colours) => colours.map((hex) => new THREE.Color(hex)));
const [stoneLight, stoneDark] = [new THREE.Color(GROWTH.stone.light), new THREE.Color(GROWTH.stone.dark)];

/** All that is drawn many at once, by kind. */
export function groupScenery() {
  const { trees, bushes } = getScenery();
  return {
    round: trees.filter((tree) => tree.kind === "round"),
    poplars: trees.filter((tree) => tree.kind === "poplar"),
    plain: bushes.filter((bush) => !bush.flowers),
    flowering: bushes.filter((bush) => bush.flowers),
  };
}

function stand(item: ScatterInstance, object: THREE.Object3D): void {
  object.position.set(item.x, item.y, item.z);
  object.rotation.set(0, item.yaw, 0);
  object.scale.setScalar(item.scale);
}

export function placeTree(tree: TreeInstance, object: THREE.Object3D, color: THREE.Color): void {
  stand(tree, object);
  color.copy(leaves[tree.tint % leaves.length]);
}

export function placeBush(bush: BushInstance, object: THREE.Object3D, color: THREE.Color): void {
  stand(bush, object);
  color.copy(greens[bush.tint % greens.length]);
  settle(object, terrainHeight, 0.85 * bush.scale);
}

export function placePebble(pebble: PebbleInstance, object: THREE.Object3D, color: THREE.Color, index: number): void {
  stand(pebble, object);
  object.scale.y = pebble.scale * pebble.squash;
  color.copy(stoneLight).lerp(stoneDark, ((index * 53) % 11) / 10);
}

export function placeTuft(tuft: TuftInstance, object: THREE.Object3D, color: THREE.Color): void {
  stand(tuft, object);
  // Sunk a little, so that none of its blades begins in the air on a slope.
  object.position.y -= 0.05 * tuft.scale;
  color.copy(grasses[tuft.tint % grasses.length]);
}
