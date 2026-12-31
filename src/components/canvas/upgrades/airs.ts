/**
 * What the air of every island is like: how much haze lies over its ground in
 * the new look, how high it reaches and what colour it has. It is thickest
 * near the ground and thins out upwards, so that it lies in the hollows and
 * between the trees while their tops and the hills stand out of it. How thick
 * it may be at all follows from the game: whatever a child looks for stays
 * plain to see.
 */
import * as THREE from "three";
import type { WorldId } from "@/game/world/types";
import { hazeOf } from "../lib/haze";
import type { WorldLook } from "../worlds/types";

/** How far ahead of him Milo looks for things, in metres: on foot, and in a race. */
export const AHEAD = { foot: 30, race: 70 } as const;

/** The eye is so far behind him. */
export const BEHIND = 9;

/** Whatever is no further off than that keeps at least so much of its own colour. */
export const KEEPS = 0.85;

/** Nearer to the eye than this there is no haze, in metres: none on Milo, and none on what he stands before. */
export const BEGINS = { foot: 15, race: 36 } as const;

/** Everywhere there is ground: the islands, and the three places of the last chapter. */
export type AirPlace = WorldId | "sea" | "party" | "field";

/**
 * Where a colour of the air comes from: from the sky at the horizon or half
 * way up; or from one of the lights, which are lighter: that of the sun, that
 * which the sky sends down, and that which comes back from the ground.
 */
type Source = "horizon" | "middle" | "sun" | "skylight" | "groundlight";

/** A colour that lies between two others: so far from the first towards the second, from 0 to 1. */
export type Tint = readonly [from: Source, to: Source, share: number];

export interface Air {
  /** How much haze there is, of what may be at the most: from 0 to 1. */
  share: number;
  /** Up to this height, over the sea, it is as thick as it gets... */
  up: number;
  /** ...and from there on it thins out: so many metres further up a little over a third of it is left. */
  over: number;
  /** Its colour, away from the sun... */
  cool: Tint;
  /** ...and towards it, which only the full version has. */
  warm: Tint;
  /** How uneven it lies in the full version: 0 for one even veil, 1 for clearings in it with no haze at all. */
  wisps: number;
}

/** So high the haze reaches over ground that lies as low as almost everywhere, and thins out over one and a half times Milo's height. */
const LOW = { up: 3.5, over: 2.6 } as const;

export const AIRS: Readonly<Record<AirPlace, Air | null>> = {
  /** Early in the morning in the wood: mist between the trees, blue from the sky, and gold where the sun is in it. */
  forest: { share: 1, ...LOW, cool: ["skylight", "middle", 0.4], warm: ["sun", "horizon", 0.3], wisps: 0.8 },
  /** Frost: fine ice in the air, blue in the shade and rosy towards the sun. */
  snow: { share: 0.9, ...LOW, cool: ["skylight", "middle", 0.5], warm: ["horizon", "sun", 0.4], wisps: 0.7 },
  /** Sea air, thin and bright. */
  beach: { share: 0.85, ...LOW, cool: ["skylight", "middle", 0.3], warm: ["horizon", "sun", 0.4], wisps: 0.6 },
  /** An autumn afternoon: a veil of honey over the leaves. */
  meadow: { share: 0.95, ...LOW, cool: ["horizon", "skylight", 0.15], warm: ["sun", "groundlight", 0.3], wisps: 0.7 },
  /** Warm and damp round the springs, up to the first ledges of the hills. */
  valley: { share: 1, up: 4, over: 3.2, cool: ["skylight", "middle", 0.35], warm: ["horizon", "sun", 0.4], wisps: 0.8 },
  /** Heat over dry grass: dust, golden all round. */
  savanna: { share: 0.95, ...LOW, cool: ["horizon", "skylight", 0.35], warm: ["horizon", "groundlight", 0.3], wisps: 0.6 },
  /** The breath of the jungle: green and damp. */
  jungle: { share: 1, up: 4, over: 3.2, cool: ["skylight", "groundlight", 0.12], warm: ["horizon", "sun", 0.5], wisps: 0.8 },
  /** There is no air on the moon. */
  moon: null,
  /** Under water it is hazy all the way up, and one never sees far: the light from above hangs in it. */
  reef: { share: 1, up: 6, over: 8, cool: ["middle", "skylight", 0.45], warm: ["middle", "skylight", 0.8], wisps: 0.6 },
  /** Clear up on the mountain. What mist there is lies in the valley, and from the top one looks down on it. */
  peaks: { share: 1, up: 4, over: 3.6, cool: ["skylight", "middle", 0.4], warm: ["sun", "horizon", 0.1], wisps: 0.8 },
  /** Dust that the karts have left hanging: pale, and red gold where the sun is in it. */
  canyon: { share: 0.95, ...LOW, cool: ["horizon", "skylight", 0.2], warm: ["horizon", "groundlight", 0.5], wisps: 0.6 },
  /** A working morning with a little dust over the building sites. */
  town: { share: 0.85, ...LOW, cool: ["skylight", "middle", 0.35], warm: ["sun", "horizon", 0.2], wisps: 0.6 },
  /** Dew on the meadows between the tracks, and a last breath of steam. */
  railway: { share: 0.95, ...LOW, cool: ["skylight", "middle", 0.4], warm: ["sun", "horizon", 0.2], wisps: 0.7 },
  /** A sea mist that comes in over the quay. */
  harbour: { share: 1, up: 3.8, over: 3, cool: ["skylight", "middle", 0.4], warm: ["sun", "horizon", 0.2], wisps: 0.8 },
  /** Dew that rises between the giant flowers. */
  garden: { share: 1, up: 4, over: 3, cool: ["skylight", "middle", 0.4], warm: ["sun", "horizon", 0.4], wisps: 0.8 },
  /** Thin and warm: the streets are swept. */
  city: { share: 0.85, ...LOW, cool: ["skylight", "middle", 0.35], warm: ["horizon", "sun", 0.35], wisps: 0.6 },
  /** Late sun on old walls. */
  castle: { share: 0.95, ...LOW, cool: ["skylight", "middle", 0.3], warm: ["sun", "groundlight", 0.3], wisps: 0.7 },
  /** The evening, violet over the lawns, which lie a little higher here. */
  funfair: { share: 0.9, up: 4.4, over: 2.6, cool: ["skylight", "middle", 0.45], warm: ["horizon", "sun", 0.3], wisps: 0.7 },
  /** A bright morning, with a last breath of ground mist on the grass. */
  airfield: { share: 0.9, ...LOW, cool: ["skylight", "middle", 0.35], warm: ["sun", "horizon", 0.2], wisps: 0.7 },
  /** Sea air a long way down below the plane. */
  sea: { share: 1, up: 2, over: 5, cool: ["skylight", "middle", 0.4], warm: ["sun", "horizon", 0.2], wisps: 0.6 },
  /** The golden hour: the last of the sun hangs over the grass, and it is rosy on the other side. */
  party: { share: 0.8, ...LOW, cool: ["skylight", "middle", 0.35], warm: ["horizon", "sun", 0.35], wisps: 0.6 },
  /** As on the airfield, over one wide lawn. */
  field: { share: 0.9, ...LOW, cool: ["skylight", "middle", 0.35], warm: ["sun", "horizon", 0.2], wisps: 0.7 },
};

/** Where the haze begins before the eye; how much further off that is which one looks for, both in metres; and how much haze there may be up to there: it lets through e to the power of minus that. */
export interface Reach {
  begins: number;
  ahead: number;
  most: number;
}

/**
 * How much haze there is, in parts of what there may be up to where one looks:
 * 0 where it begins, and 1 there. It is soon as thick as it gets before that,
 * so that there is something in the air between the trees as well; and what
 * lies behind it is lost in it more and more. The shaders have the same sum.
 */
export const growth = (share: number): number => (share <= 0 ? 0 : 1 - Math.exp(-3 * share) + Math.max(share - 1, 0));

/** Three parts of a colour, as shares of those of the horizon's haze. */
export type Shares = readonly [r: number, g: number, b: number];

/** The same in the numbers the shaders ask for. */
export interface AirNumbers {
  foot: Reach;
  race: Reach;
  /** Up to where it is as thick as it gets, and by how much it thins out with every metre from there on. */
  up: number;
  thins: number;
  /** Where the old haze begins, and where it hides everything: the end of the sea is behind it. */
  range: readonly [near: number, far: number];
  cool: Shares;
  warm: Shares;
  wisps: number;
}

type Look = Pick<WorldLook, "sky" | "light" | "fogRange">;

/** The haze that begins there and still leaves enough to see of what is so far ahead of Milo, behind what the old haze takes of it. */
function reach(begins: number, ahead: number, share: number, [near, far]: Look["fogRange"]): Reach {
  const away = ahead + BEHIND;
  const left = 1 - THREE.MathUtils.smoothstep(away, near, far);
  return { begins, ahead: away - begins, most: share * Math.max(0, Math.log(left / KEEPS)) };
}

/** A colour of the place as it is in the picture, where the horizon and all that lies before it have gone through the tone curve. */
function seen({ sky, light }: Look, source: Source): readonly number[] {
  const color = { horizon: sky.horizon, middle: sky.middle, sun: light.sun, skylight: light.skyBounce, groundlight: light.groundBounce }[source];
  const { r, g, b } = new THREE.Color(hazeOf(color)).getRGB({ r: 0, g: 0, b: 0 }, THREE.SRGBColorSpace);
  return [r, g, b];
}

function tinted(look: Look, [from, to, share]: Tint): Shares {
  const [one, other, horizon] = [seen(look, from), seen(look, to), seen(look, "horizon")];
  const [r, g, b] = horizon.map((part, i) => (one[i] + (other[i] - one[i]) * share) / part);
  return [r, g, b];
}

/** What the shaders are told about the air of a place. */
export function airOf(air: Air, look: Look): AirNumbers {
  return {
    foot: reach(BEGINS.foot, AHEAD.foot, air.share, look.fogRange),
    race: reach(BEGINS.race, AHEAD.race, air.share, look.fogRange),
    up: air.up,
    thins: 1 / air.over,
    range: look.fogRange,
    cool: tinted(look, air.cool),
    warm: tinted(look, air.warm),
    wisps: air.wisps,
  };
}
