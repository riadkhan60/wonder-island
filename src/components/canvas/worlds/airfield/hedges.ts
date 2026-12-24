/**
 * The seven animals clipped out of hedges in the World Garden, one on each
 * continent. Each has the shape of a friend of the game, without what that
 * friend wears, and is planted in greens and blossoms instead of being
 * painted: every colour of the friend has a tone of leaves to go with it. No
 * React in here: only shapes.
 */
import * as THREE from "three";
import { createRng, randRange } from "@/game/core/rng";
import { HEDGE_ANIMALS } from "@/game/world/airfield/layout";
import type { HedgeAnimal } from "@/game/world/airfield/continents";
import { buildStork } from "../../characters/airfieldFriends";
import { buildPanda } from "../../characters/castleFriends";
import { buildGiraffe, buildKangaroo, buildLlama, buildPenguin, buildRaccoon, type FriendModel } from "../../characters/friendParts";
import { at, cylinder, faceted, merge, mirrored, paint, part, turned } from "../../lib/geometry";
import type { ColoursOf } from "../../lib/palette";
import { drum, type Drum } from "../../lib/solids";
import { HEDGE } from "./palette";

/** What a part of an animal is planted with; `null` for what is not part of the animal: a hat, a scarf, a bag. */
type Planting = keyof typeof HEDGE | null;

interface Clipping {
  /** The friend whose shape it has, in any colours. */
  build: (colours: Readonly<Record<string, string>>) => FriendModel;
  /** What each of the friend's parts is planted with. */
  tones: Readonly<Record<string, Planting>>;
  /** What the hedge needs besides, in the friend's own measure. */
  more?: () => THREE.BufferGeometry;
}
const clipping = <Colours>(build: (colours: Colours) => FriendModel, tones: { readonly [Part in keyof NonNullable<Colours>]: Planting }, more?: () => THREE.BufferGeometry) =>
  ({ build, tones, more }) as unknown as Clipping;

/** How each animal is clipped. */
export const CLIPPED: Readonly<Record<HedgeAnimal, Clipping>> = {
  raccoon: clipping(buildRaccoon, {
    fur: "leaf",
    shade: "leaf",
    light: "young",
    mask: "deep",
    ring: "deep",
    tailLight: "young",
    paw: "deep",
    nose: "berry",
    cheek: "pink",
    earInside: "pink",
    scarf: null,
    scarfDark: null,
  }),
  llama: clipping(buildLlama, {
    wool: "young",
    shade: "leaf",
    face: "white",
    muzzle: "white",
    ear: "leaf",
    earInside: "pink",
    nose: "berry",
    mouth: "berry",
    hoof: "deep",
    cheek: "pink",
    blanket: null,
    blanketStripe: null,
    blanketStripeTwo: null,
    tassel: null,
  }),
  stork: clipping(buildStork, {
    body: "white",
    shade: "white",
    feather: "deep",
    beak: "red",
    legs: "red",
    cheek: "pink",
    cap: null,
    capBand: null,
    visor: null,
    badge: null,
    bag: null,
    flap: null,
    strap: null,
    letter: null,
    seal: null,
  }),
  giraffe: clipping(buildGiraffe, {
    coat: "young",
    shade: "young",
    patch: "deep",
    muzzle: "white",
    mane: "deep",
    horn: "young",
    knob: "deep",
    hoof: "deep",
    nose: "berry",
    cheek: "pink",
    flower: null,
    flowerHeart: null,
  }),
  panda: clipping((colours: Omit<ColoursOf<"panda">, "books"> & { book: string }) => buildPanda({ ...colours, books: [colours.book] }), {
    white: "white",
    shade: "white",
    black: "deep",
    blackShade: "deep",
    eyeRim: "white",
    nose: "berry",
    mouth: "berry",
    cheek: "pink",
    apron: null,
    pocket: null,
    book: null,
    page: null,
    pencil: null,
    lead: null,
  }),
  kangaroo: clipping(
    buildKangaroo,
    {
      fur: "leaf",
      shade: "leaf",
      belly: "young",
      pouch: "young",
      pouchRim: "deep",
      tail: "leaf",
      foot: "deep",
      earInside: "pink",
      nose: "berry",
      mouth: "berry",
      cheek: "pink",
      visor: null,
      visorDark: null,
    },
    // A hedge cannot grow a head that only touches its shoulders: it has a neck.
    () => part(cylinder(0.17, 0.26, 0.44, 10), HEDGE.leaf, { p: [0, 1.2, 0.02] }),
  ),
  penguin: clipping(buildPenguin, { body: "deep", wing: "deep", belly: "white", beak: "orange", feet: "orange", cheek: "pink", hat: null, hatTrim: null }),
};

/** The round low hedge that each animal stands in: how wide it is within its place, how high, and how deep the animal's feet are in it. */
const FOOT = { within: 0.03, height: 0.3, sunk: 0.06, sides: 18 } as const;
/** How far a leaf stands out of line, in metres, and how much lighter or darker than its neighbours it may be. */
const LEAVES = { rough: 0.008, darkest: 0.84, lightest: 1.08 } as const;

/** An arm (side -1 for the left, 1 for the right) at rest at the animal's side. */
function restingArm(model: FriendModel, side: number): THREE.BufferGeometry {
  const arm = (side < 0 ? model.arm.clone() : mirrored(model.arm)).rotateZ(side * model.armRest);
  return arm.translate(...(side < 0 ? model.rig.armLeft : model.rig.armRight));
}

/** A number from 0 to 1 that is the same for every corner at a place, and quite another a hair's breadth away. */
function chance(x: number, y: number, z: number, salt: number): number {
  const wave = Math.sin(Math.round(x * 500) * 12.9898 + Math.round(y * 500) * 78.233 + Math.round(z * 500) * 37.719 + salt * 11.13) * 43758.5453;
  return wave - Math.floor(wave);
}

/** Sets every corner of a clipped shape a little out of line, as leaves are, corners that meet always together. */
export function roughen(geometry: THREE.BufferGeometry): THREE.BufferGeometry {
  const positions = geometry.attributes.position;
  for (let i = 0; i < positions.count; i++) {
    const [x, y, z] = [positions.getX(i), positions.getY(i), positions.getZ(i)];
    const by = (salt: number) => (chance(x, y, z, salt) - 0.5) * 2 * LEAVES.rough;
    positions.setXYZ(i, x + by(1), Math.max(0, y + by(2)), z + by(3));
  }
  return geometry;
}

/** Gives every face of a painted, unjoined shape a shade of its own. */
export function dapple(geometry: THREE.BufferGeometry, seed: number): THREE.BufferGeometry {
  const rng = createRng(seed);
  const colours = geometry.attributes.color;
  for (let i = 0; i < colours.count; i += 3) {
    const light = randRange(rng, LEAVES.darkest, LEAVES.lightest);
    for (let k = i; k < i + 3; k++) colours.setXYZ(k, Math.min(1, colours.getX(k) * light), Math.min(1, colours.getY(k) * light), Math.min(1, colours.getZ(k) * light));
  }
  return geometry;
}

/** The colour that whatever the friend wears is built in, so that it can be left out: nothing else has it. */
const WORN = "#ff00ff";

/** The animal itself: the friend's shape in leaves and blossoms, without what the friend wears. */
function plant({ build, tones, more }: Clipping): { leaves: THREE.BufferGeometry; eyes: THREE.BufferGeometry } {
  const model = build(Object.fromEntries(Object.entries(tones).map(([name, tone]) => [name, tone === null ? WORN : HEDGE[tone]])));
  const eyes = model.eyes.clone().translate(...model.rig.eyes);
  const whole = merge([model.body, restingArm(model, -1), restingArm(model, 1), ...(more ? [more()] : [])]);
  const shape = whole.index ? whole.toNonIndexed() : whole;
  const worn = new THREE.Color(WORN);
  const { position, color, traits } = shape.attributes;
  const kept: number[] = [];
  for (let i = 0; i < position.count; i += 3) {
    if (color.getX(i) !== worn.r || color.getY(i) !== worn.g || color.getZ(i) !== worn.b) kept.push(i, i + 1, i + 2);
  }
  const leaves = new THREE.BufferGeometry();
  for (const [name, of] of Object.entries({ position, color, traits })) {
    const array = new Float32Array(kept.length * of.itemSize);
    kept.forEach((corner, i) => array.set((of.array as Float32Array).subarray(corner * of.itemSize, (corner + 1) * of.itemSize), i * of.itemSize));
    leaves.setAttribute(name, new THREE.BufferAttribute(array, of.itemSize));
  }
  return { leaves, eyes };
}

/** One of the seven, on a round low hedge at the origin, looking towards +z. */
export function buildHedge(animal: HedgeAnimal): THREE.BufferGeometry {
  const { radius, height } = HEDGE_ANIMALS.find((spec) => spec.animal === animal)!;
  const { leaves, eyes } = plant(CLIPPED[animal]);
  leaves.computeBoundingBox();
  const { min, max } = leaves.boundingBox!;
  const scale = (height - FOOT.height + FOOT.sunk) / max.y;
  // Its feet and its tail share the round foot evenly.
  const place = { p: [0, FOOT.height - FOOT.sunk, (-(min.z + max.z) / 2) * scale] as [number, number, number], s: scale };
  const wide = radius - FOOT.within;
  const foot = paint(turned([[wide, 0], [wide, FOOT.height * 0.6], [wide - 0.1, FOOT.height], [0, FOOT.height + 0.02]], FOOT.sides), HEDGE.deep);
  const seed = HEDGE_ANIMALS.findIndex((spec) => spec.animal === animal) + 1;
  const green = merge([at(leaves, place), foot.toNonIndexed()].map((shape) => faceted(roughen(shape))));
  return merge([dapple(green, seed), at(eyes, place)]);
}

/** All seven where they stand in the garden, in one piece. */
export function buildHedges(): THREE.BufferGeometry {
  return merge(HEDGE_ANIMALS.map(({ animal, x, y, z, yaw }) => at(buildHedge(animal), { p: [x, y, z], r: [0, yaw, 0] })));
}

/** What stops Milo at each of them: a drum as wide as its foot and as high as the animal. */
export function hedgeSolids(): Drum[] {
  return HEDGE_ANIMALS.map((spec) => drum(`hedge-${spec.animal}`, spec, spec.radius, spec.height));
}
