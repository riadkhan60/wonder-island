/**
 * The places round Skye's loop that she flies Milo through, over and under:
 * a pair of hoops, one high and one low, tied together by a puff of cloud; a
 * rainbow; and a cloud. Each is built in its own frame on the loop, facing
 * the way she flies (+z), its middle on the loop, so the drawing places it
 * as one piece. Each is also a handful of simple solids (the rims of the
 * hoops, the bands of a rainbow, the puffs of a cloud), which the tests use
 * to check that she and Milo never touch one, whichever way they go.
 */
import * as THREE from "three";
import { FLIGHT, isUp, type FlightState, type SkyKind, type Want } from "@/game/logic/eagleFlight";
import { SKY_SITES, SKY_TRACK } from "@/game/world/peaks/courses";
import { poseAt } from "@/game/world/track";
import { ball, merge, paintFaces, paintGradient, part, torus, type Vec3 } from "../../lib/geometry";
import { ROCK } from "./palette";
import { localPoint, type Place } from "./rides";

/** How big the places are, in metres. */
export const SKY_PLACE = {
  /** A hoop: the radius of the middle of its rim, and how thick the rim is. */
  ring: { radius: 2.33, tube: 0.13 },
  /**
   * A rainbow: how high the top of its outside edge is above the loop, how
   * far its outside edge is from the middle of its curve, how wide its seven
   * bands are together, and how thick it is along the way she flies.
   */
  rainbow: { top: 0.35, outer: 4, band: 0.7, depth: 0.3 },
} as const;

/** A ball of cloud. */
export interface Puff {
  centre: Vec3;
  radius: number;
}

/** The solids a place is made of, in its own frame. */
export interface PlaceSolids {
  /** Hoops, each upright across the way she flies. */
  rings: { centre: Vec3; radius: number; tube: number }[];
  /** Rainbows: the top half of a flat ring, upright across the way she flies, `depth` thick along it. */
  arches: { centre: Vec3; inner: number; outer: number; depth: number }[];
  puffs: Puff[];
}

/** The rainbow's colours, from the outside of its curve in. */
const RAINBOW = ["#ff4d4d", "#ff9a3d", "#ffd43b", "#4fc463", "#3f8ff2", "#5b5fd6", "#b27cff"] as const;
/** Stone, for an arch of rock: the same shape as a rainbow. */
const STONE = [ROCK.light, ROCK.dark, ROCK.light, ROCK.dark, ROCK.light, ROCK.dark, ROCK.light] as const;
/** The hoops' stripes, and the clouds, white on top and a touch of blue underneath. */
const HOOP = { stripe: "#ff5a6e", white: "#ffffff" } as const;
const CLOUD = { top: "#ffffff", bottom: "#dbe7f7" } as const;

/** A cloud's puffs: a flat bottom, a round top, and a long reach to either side. */
const CLOUD_PUFFS: readonly Puff[] = [
  { centre: [0, 0.4, 0], radius: 0.8 },
  { centre: [1.0, 0.2, 0.1], radius: 0.6 },
  { centre: [-1.0, 0.2, -0.1], radius: 0.6 },
  { centre: [1.8, 0.1, -0.1], radius: 0.5 },
  { centre: [-1.8, 0.1, 0.15], radius: 0.5 },
  { centre: [0.3, 0.15, 0.8], radius: 0.55 },
  { centre: [-0.35, 0.15, -0.8], radius: 0.55 },
];

/** The little cloud that ties a pair of hoops together, between them on the loop. */
const KNOT_PUFFS: readonly Puff[] = [
  { centre: [0, 0, 0], radius: 0.36 },
  { centre: [0.34, -0.04, 0.05], radius: 0.26 },
  { centre: [-0.34, -0.04, -0.05], radius: 0.26 },
];

/** Where a place is on the loop, and how it is turned: facing along the loop, tipped with its climb, upright across it. */
export function placeFrame(index: number): Place {
  const pose = poseAt(SKY_TRACK, SKY_SITES[index].at);
  return { x: pose.x, y: pose.y, z: pose.z, yaw: Math.atan2(pose.dirX, pose.dirZ), pitch: -Math.atan(pose.climb), roll: 0 };
}

/** The point, in a place's own frame, that she flies through going high (or over) or low (or under): straight above or below the loop. */
export function lanePoint(index: number, up: boolean): Vec3 {
  const frame = placeFrame(index);
  return localPoint(frame, { x: frame.x, y: frame.y + (up ? 1 : -1) * FLIGHT.lane, z: frame.z });
}

/** The way she would like to go at a place, in its own frame. */
export function wantedPoint(index: number, want: Want): Vec3 {
  return lanePoint(index, isUp(want));
}

/** The middle of a rainbow's curve, in its own frame: far enough down that the top of its outside edge is at `top`. */
function rainbowCentre(): Vec3 {
  return [0, SKY_PLACE.rainbow.top - SKY_PLACE.rainbow.outer, 0];
}

/** The puffs a rainbow stands on, one bunch at the foot of either end. */
function rainbowFeet(): Puff[] {
  const { outer, band } = SKY_PLACE.rainbow;
  const [, cy] = rainbowCentre();
  const middle = outer - band / 2;
  return [-1, 1].flatMap((side) => [
    { centre: [side * middle, cy, 0] as Vec3, radius: 0.6 },
    { centre: [side * (middle - 0.5), cy - 0.2, 0.2] as Vec3, radius: 0.45 },
    { centre: [side * (middle + 0.45), cy - 0.25, -0.15] as Vec3, radius: 0.45 },
  ]);
}

/** What a place is made of, in its own frame. */
export function placeSolids(index: number): PlaceSolids {
  const kind: SkyKind = SKY_SITES[index].kind;
  const { radius, tube } = SKY_PLACE.ring;
  switch (kind) {
    case "hoops":
      return {
        rings: [true, false].map((up) => ({ centre: lanePoint(index, up), radius, tube })),
        arches: [],
        puffs: [...KNOT_PUFFS],
      };
    case "rainbow":
    case "arch": {
      const { outer, band, depth } = SKY_PLACE.rainbow;
      return { rings: [], arches: [{ centre: rainbowCentre(), inner: outer - band, outer, depth }], puffs: rainbowFeet() };
    }
    case "cloud":
      return { rings: [], arches: [], puffs: [...CLOUD_PUFFS] };
  }
}

/** How far a point (in a place's own frame) is from the nearest of its solids: below 0 inside one. */
export function distanceToSolids(solids: PlaceSolids, point: readonly number[]): number {
  const [x, y, z] = point;
  let nearest = Infinity;
  for (const { centre, radius, tube } of solids.rings) {
    const dx = x - centre[0];
    const dy = y - centre[1];
    const dz = z - centre[2];
    const across = Math.sqrt(dx * dx + dy * dy) - radius;
    nearest = Math.min(nearest, Math.sqrt(across * across + dz * dz) - tube);
  }
  for (const { centre, inner, outer, depth } of solids.arches) {
    const dx = x - centre[0];
    const dy = y - centre[1];
    const along = Math.max(0, Math.abs(z - centre[2]) - depth / 2);
    // Above the middle of its curve, how far out of the band; below it, only its two ends are there.
    const r = dy >= 0 ? Math.sqrt(dx * dx + dy * dy) : Math.abs(dx);
    const off = Math.max(inner - r, r - outer, 0);
    const out = dy >= 0 ? off : Math.sqrt(off * off + dy * dy);
    nearest = Math.min(nearest, Math.sqrt(out * out + along * along));
  }
  for (const { centre, radius } of solids.puffs) {
    const dx = x - centre[0];
    const dy = y - centre[1];
    const dz = z - centre[2];
    nearest = Math.min(nearest, Math.sqrt(dx * dx + dy * dy + dz * dz) - radius);
  }
  return nearest;
}

// ---------------------------------------------------------------------------
// Drawing
// ---------------------------------------------------------------------------

const puffGeometry = ({ centre, radius }: Puff) => ball(radius, 1).translate(centre[0], centre[1], centre[2]);

function cloudOf(puffs: readonly Puff[]): THREE.BufferGeometry {
  return paintGradient(merge(puffs.map((puff) => part(puffGeometry(puff), CLOUD.top))), CLOUD.bottom, CLOUD.top);
}

/** A hoop with red and white stripes round its rim. */
function hoop(centre: Vec3): THREE.BufferGeometry {
  const { radius, tube } = SKY_PLACE.ring;
  const stripes = 14;
  return paintFaces(torus(radius, tube, 42, 8).translate(centre[0], centre[1], centre[2]), (middle) => {
    const angle = Math.atan2(middle.y - centre[1], middle.x - centre[0]);
    return Math.floor(((angle + Math.PI) / (2 * Math.PI)) * stripes) % 2 === 0 ? HOOP.stripe : HOOP.white;
  });
}

/** A rainbow (or an arch of rock): seven round bands side by side, standing on a puff of cloud at each end. */
function rainbow(colors: readonly string[]): THREE.BufferGeometry {
  const { outer, band, depth } = SKY_PLACE.rainbow;
  const [cx, cy, cz] = rainbowCentre();
  const each = band / colors.length;
  const bands = colors.map((color, i) =>
    part(torus(outer - each * (i + 0.5), each / 2, 26, 6, Math.PI), color, { p: [cx, cy, cz], s: [1, 1, depth / each] }),
  );
  return merge([...bands, cloudOf(rainbowFeet())]);
}

/** Builds the place at `index`, in its own frame. */
export function buildSkyPlace(index: number): THREE.BufferGeometry {
  const solids = placeSolids(index);
  switch (SKY_SITES[index].kind) {
    case "hoops":
      return merge([...solids.rings.map(({ centre }) => hoop(centre)), cloudOf(solids.puffs)]);
    case "rainbow":
      return rainbow(RAINBOW);
    case "arch":
      return rainbow(STONE);
    case "cloud":
      return cloudOf(solids.puffs);
  }
}

/** The colours the place at `index` is painted in, for the sparkles it pops into as she flies through it. */
export function placeColours(index: number): readonly string[] {
  switch (SKY_SITES[index].kind) {
    case "hoops":
      return [HOOP.stripe, HOOP.white];
    case "rainbow":
      return RAINBOW;
    case "arch":
      return [ROCK.light, ROCK.dark, CLOUD.top];
    case "cloud":
      return [CLOUD.top, CLOUD.bottom];
  }
}

/** Whether the place at `index` is out in the sky: from takeoff, for as long as it waits to be flown through, until she heads home. */
export function placeShown(state: FlightState, index: number): boolean {
  return state.pending[index] && (state.phase === "takeoff" || state.phase === "loop");
}
