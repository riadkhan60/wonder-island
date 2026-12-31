/**
 * The little islands of the sea as models: each has the shape and the colours
 * of the real one, a few of its trees and houses, and its landmark. Whatever
 * is not a landmark stays low enough to sleep under the cloud.
 *
 * One model for each island, in three finenesses, made in short steps. No
 * React in here.
 */
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { GUEST_WORLDS, type GuestWorld } from "@/game/chapter/cast";
import { CANOPY, HOME_ISLET, LAND, LANDMARKS, isletHeight, landAngle, isletShore, lidHeight, realPlace, type Islet } from "@/game/chapter/sea";
import { shorePlaces } from "@/game/chapter/seaCrowd";
import { TAU, smoothstep } from "@/game/core/math";
import { createRng, hashString, pick, randRange } from "@/game/core/rng";
import { CIRCUIT_TRACK } from "@/game/world/canyon/circuit";
import { INNER_LOOP } from "@/game/world/railway/tracks";
import { nearestOnTrack, poseAt, type Track } from "@/game/world/track";
import type { WorldId } from "@/game/world/types";
import { getWorld } from "@/game/world/worlds";
import { finish } from "../lib/background";
import { at, ball, box, cone, cylinder, dome, madeOf, merge, paint, paintFaces, part, rod, skin, turned } from "../lib/geometry";
import { simplified, welded } from "../lib/simplify";
import { AIRFIELD_LOOK } from "../worlds/airfield/look";
import { buildTree as airfieldTree } from "../worlds/airfield/growing";
import { LEAVES as AIRFIELD_LEAVES, PAINT as AIRFIELD_PAINT, PAVING } from "../worlds/airfield/palette";
import { BEACH_LOOK } from "../worlds/beach/look";
import { buildFanPalm, buildParasol, buildTallPalm } from "../worlds/beach/models";
import { FRONDS } from "../worlds/beach/palette";
import { buildMesa } from "../worlds/canyon/landmarks";
import { CANYON_LOOK } from "../worlds/canyon/look";
import { buildPricklyPear, buildSaguaro } from "../worlds/canyon/models";
import { CACTUS, ROAD } from "../worlds/canyon/palette";
import { CASTLE_LOOK } from "../worlds/castle/look";
import { buildTree as castleTree } from "../worlds/castle/models";
import { TREES as CASTLE_TREES, CLOTH } from "../worlds/castle/palette";
import { buildHouse as cityHouse } from "../worlds/city/buildings";
import { buildTree as cityTree } from "../worlds/city/growth";
import { CITY_LOOK } from "../worlds/city/look";
import { GROWTH } from "../worlds/city/palette";
import { FOREST_LOOK } from "../worlds/forest/look";
import { CANOPY as FOREST_LEAVES, HOUSE as FOREST_HOUSE } from "../worlds/forest/palette";
import { FUNFAIR_LOOK } from "../worlds/funfair/look";
import { buildTree as fairTree } from "../worlds/funfair/growing";
import { CREAM, LEAVES as FAIR_LEAVES, PAINT as FAIR } from "../worlds/funfair/palette";
import { GARDEN_LOOK } from "../worlds/garden/look";
import { buildFlowerHead } from "../worlds/garden/models";
import { FLOWER, PETALS } from "../worlds/garden/palette";
import { buildCottage } from "../worlds/harbour/landmarks";
import { HARBOUR_LOOK } from "../worlds/harbour/look";
import { buildTree as harbourTree } from "../worlds/harbour/models";
import { LEAVES as HARBOUR_LEAVES } from "../worlds/harbour/palette";
import { JUNGLE_LOOK } from "../worlds/jungle/look";
import { buildHut as jungleHut, buildTree as jungleTree } from "../worlds/jungle/models";
import { TREES as JUNGLE_TREES } from "../worlds/jungle/palette";
import { MEADOW_LOOK } from "../worlds/meadow/look";
import { buildBale, buildGiantPumpkin, buildMaple } from "../worlds/meadow/models";
import { MAPLES, PUMPKINS } from "../worlds/meadow/palette";
import { MOON_LOOK } from "../worlds/moon/look";
import { buildDish, buildSpire } from "../worlds/moon/models";
import { CRYSTALS, ROCK as MOON_ROCK } from "../worlds/moon/palette";
import { PEAKS_LOOK } from "../worlds/peaks/look";
import { buildChalet, buildFir, buildSpruce } from "../worlds/peaks/models";
import { NEEDLES } from "../worlds/peaks/palette";
import { buildSignalBox, buildWaterTower } from "../worlds/railway/landmarks";
import { RAILWAY_LOOK } from "../worlds/railway/look";
import { buildTree as railwayTree } from "../worlds/railway/models";
import { LEAVES as RAILWAY_LEAVES, TRACK as RAILS } from "../worlds/railway/palette";
import { buildGiantAnemone } from "../worlds/reef/landmarks";
import { REEF_LOOK } from "../worlds/reef/look";
import { buildCoral } from "../worlds/reef/models";
import { ANEMONE_TINTS, CORALS } from "../worlds/reef/palette";
import { SAVANNA_LOOK } from "../worlds/savanna/look";
import { buildHut as savannaHut, buildTree as savannaTree } from "../worlds/savanna/models";
import { TREES as SAVANNA_TREES } from "../worlds/savanna/palette";
import { SNOW_LOOK } from "../worlds/snow/look";
import { IGLOO, PINE } from "../worlds/snow/palette";
import { buildHouse as townHouse } from "../worlds/town/landmarks";
import { TOWN_LOOK } from "../worlds/town/look";
import { buildTree as townTree } from "../worlds/town/models";
import { LEAVES as TOWN_LEAVES } from "../worlds/town/palette";
import type { GroundSample, WorldLook } from "../worlds/types";
import { VALLEY_LOOK } from "../worlds/valley/look";
import { buildGiantFern, buildTree as valleyTree } from "../worlds/valley/models";
import { TREES as VALLEY_TREES } from "../worlds/valley/palette";
import { buildLandmark, buildPartyFlag, tinted } from "./isletLandmarks";

type Geo = THREE.BufferGeometry;
type Vec3 = [number, number, number];

/** The look of the real islands. Not from the list of their views, which brings everything along that draws them. */
const LOOKS: Readonly<Record<WorldId, WorldLook>> = {
  forest: FOREST_LOOK,
  snow: SNOW_LOOK,
  beach: BEACH_LOOK,
  meadow: MEADOW_LOOK,
  valley: VALLEY_LOOK,
  savanna: SAVANNA_LOOK,
  jungle: JUNGLE_LOOK,
  moon: MOON_LOOK,
  reef: REEF_LOOK,
  peaks: PEAKS_LOOK,
  canyon: CANYON_LOOK,
  town: TOWN_LOOK,
  railway: RAILWAY_LOOK,
  harbour: HARBOUR_LOOK,
  garden: GARDEN_LOOK,
  city: CITY_LOOK,
  castle: CASTLE_LOOK,
  funfair: FUNFAIR_LOOK,
  airfield: AIRFIELD_LOOK,
};

// ---------------------------------------------------------------------------
// The race track and the rails
// ---------------------------------------------------------------------------

/** A way all round an island, that is laid over its ground: painted on, there would only be a patch of it here and there. */
interface Route {
  track: Track;
  /** Half as wide as it is on the little one. */
  half: number;
}
const ROUTES: Readonly<Partial<Record<WorldId, Route>>> = {
  canyon: { track: CIRCUIT_TRACK, half: 0.95 },
  railway: { track: INNER_LOOP, half: 0.62 },
};
/** So high over the ground it lies, or the two would flicker from afar. */
const LAID = 0.11;

/** Where on the little island a spot of the real one is. */
function smallPlace(islet: Islet, x: number, z: number): { x: number; z: number } {
  const angle = Math.atan2(z, x);
  const smaller = isletShore(islet, angle) / getWorld(islet.world).coastRadius(angle);
  return { x: x * smaller, z: z * smaller };
}

/** The race track with its red and white edges, or the rails on their sleepers. */
function buildRoute(islet: Islet, { track, half }: Route): Geo {
  const steps = Math.round(track.length / (islet.world === "canyon" ? 7.5 : 5.2));
  const middle = Array.from({ length: steps }, (_, i) => {
    const { x, z } = poseAt(track, (i / steps) * track.length);
    return smallPlace(islet, x, z);
  });
  /** The spot beside the middle line there: how far to its side, and how high over the ground. */
  const beside = (i: number, aside: number, lift: number): Vec3 => {
    const [before, here, after] = [middle[(i + steps - 1) % steps], middle[i % steps], middle[(i + 1) % steps]];
    const [dx, dz] = [after.x - before.x, after.z - before.z];
    const far = Math.hypot(dx, dz) || 1;
    const [x, z] = [here.x - (dz / far) * aside, here.z + (dx / far) * aside];
    return [x, isletHeight(islet, x, z) + lift, z];
  };
  /** A ribbon between two distances from the middle line. */
  const ribbon = (from: number, to: number, lift: number) => skin(Array.from({ length: steps + 1 }, (_, i) => [beside(i, to, lift), beside(i, from, lift)]));
  if (islet.world === "canyon") {
    const edge = half - 0.26;
    const kerb = (from: number, to: number) => {
      const strip = ribbon(from, to, LAID + 0.02);
      // Two triangles for every block, by turns red and white.
      let face = 0;
      return paintFaces(strip, () => (Math.floor(face++ / 2) % 2 === 0 ? ROAD.kerbRed : ROAD.kerbWhite));
    };
    return merge([paint(ribbon(-edge, 0, LAID), ROAD.tarmac), paint(ribbon(0, edge, LAID), ROAD.tarmac), kerb(-half, -edge), kerb(edge, half)]);
  }
  const rail = 0.3;
  const sleepers = Array.from({ length: steps }, (_, i) => {
    const [a, b, c, d] = [beside(i, -half * 0.8, LAID + 0.03), beside(i, half * 0.8, LAID + 0.03), beside(i + 1, half * 0.8, LAID + 0.03), beside(i + 1, -half * 0.8, LAID + 0.03)];
    const part = (from: Vec3, to: Vec3, t: number): Vec3 => [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t, from[2] + (to[2] - from[2]) * t];
    return paint(skin([[part(b, c, 0.3), part(a, d, 0.3)], [part(b, c, 0.62), part(a, d, 0.62)]]), RAILS.sleeper);
  });
  return merge([
    paint(ribbon(-half, 0, LAID), RAILS.ballast),
    paint(ribbon(0, half, LAID), RAILS.ballast),
    ...sleepers,
    ...[-1, 1].map((side) => paint(ribbon(side * rail - 0.05, side * rail + 0.05, LAID + 0.08), RAILS.rail)),
  ]);
}

// ---------------------------------------------------------------------------
// The ground
// ---------------------------------------------------------------------------

/** On from the shore the ground has a few more rings, out under the water, so many metres from it. */
const UNDER = [1.5, 5, 11, 21] as const;
const { rings: RINGS, sectors: SECTORS } = LAND;
/** The sand under the shallow water, and the bed far out. */
const WET = new THREE.Color("#f2e3bd");
/** The bed of the sea, all about them. */
export const BED = "#7fc4cf";
const BED_COLOR = new THREE.Color(BED);
/** Water inside an island begins so far under the level of the real sea. */
const LAKE = 0.05;

/** Which rings the ground is made of: all of them, or few from afar, but never without the shore. */
const FINE: readonly number[] = Array.from({ length: RINGS.length + UNDER.length }, (_, row) => row);
const ROUGH: readonly number[] = [2, 5, 8, 10, 12, 14, 16];

/** An island's ground, painted like the real one's: rivers and lakes are only painted. */
export function buildIsletGround(islet: Islet, rough = false): Geo {
  const world = getWorld(islet.world);
  const look = LOOKS[islet.world];
  const rows = rough ? ROUGH : FINE;
  const count = 1 + rows.length * SECTORS;
  const places = new Float32Array(count * 3);
  /** The same corners on the real island, for how steep it is there. */
  const real = new Float32Array(count * 3);
  const put = (i: number, x: number, z: number) => {
    places.set([x, isletHeight(islet, x, z), z], i * 3);
    const there = realPlace(islet, x, z);
    real.set([there.x, world.terrainHeight(there.x, there.z), there.z], i * 3);
  };
  put(0, 0, 0);
  rows.forEach((row, r) => {
    for (let k = 0; k < SECTORS; k++) {
      const angle = landAngle(row, k);
      const shore = isletShore(islet, angle);
      const far = row < RINGS.length ? RINGS[row] * shore : shore + UNDER[row - RINGS.length];
      put(1 + r * SECTORS + k, Math.cos(angle) * far, Math.sin(angle) * far);
    }
  });
  const index: number[] = [];
  const corner = (r: number, k: number) => 1 + r * SECTORS + (k % SECTORS);
  for (let k = 0; k < SECTORS; k++) index.push(0, corner(0, k + 1), corner(0, k));
  for (let r = 0; r + 1 < rows.length; r++) {
    // A ring that is turned lies with its corners between those of the ring inside it.
    const between = rows[r] % 2 === 0 && rows[r + 1] % 2 === 1;
    for (let k = 0; k < SECTORS; k++) {
      const [a, b] = [corner(r, k), corner(r, k + 1)];
      const [c, d] = [corner(r + 1, k), corner(r + 1, k + 1)];
      if (between) index.push(a, b, c, b, d, c);
      else index.push(a, d, c, a, b, d);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setIndex(index);
  geometry.setAttribute("position", new THREE.BufferAttribute(real, 3));
  geometry.computeVertexNormals();
  const steep = Float32Array.from({ length: count }, (_, i) => 1 - geometry.attributes.normal.getY(i));

  const colors = new Float32Array(count * 3);
  const color = new THREE.Color();
  const lake = new THREE.Color(look.water.shallow);
  const sample: GroundSample = { x: 0, z: 0, height: 0, steepness: 0, shade: 0 };
  // The race track is laid over the ground: neither it nor the car park beside it may leave dark patches there.
  const bare = islet.world === "canyon" ? new THREE.Color(ROAD.tarmac) : null;
  const near = (a: THREE.Color, b: THREE.Color) => Math.hypot(a.r - b.r, a.g - b.g, a.b - b.b) < 0.14;
  for (let i = 0; i < count; i++) {
    [sample.x, sample.height, sample.z] = [real[i * 3], real[i * 3 + 1], real[i * 3 + 2]];
    sample.steepness = steep[i];
    look.paintGround(color, sample);
    if (bare && near(color, bare)) aside: for (const far of [6, 12, 20]) {
      for (let k = 0; k < 8; k++) {
        const [x, z] = [sample.x + Math.cos((k / 8) * TAU) * far, sample.z + Math.sin((k / 8) * TAU) * far];
        look.paintGround(color, { ...sample, x, z });
        if (!near(color, bare)) break aside;
      }
    }
    const row = rows[i === 0 ? 0 : Math.floor((i - 1) / SECTORS)];
    if (row >= RINGS.length - 1) color.copy(WET).lerp(BED_COLOR, smoothstep(0, UNDER[UNDER.length - 1], row < RINGS.length ? 0 : UNDER[row - RINGS.length]));
    else if (sample.height < world.config.seaLevel - LAKE && RINGS[row] < 0.9) color.copy(lake);
    color.toArray(colors, i * 3);
  }
  geometry.setAttribute("position", new THREE.BufferAttribute(places, 3));
  geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  geometry.setAttribute("traits", new THREE.BufferAttribute(new Float32Array(count * 2), 2));
  geometry.computeVertexNormals();
  return geometry;
}

// ---------------------------------------------------------------------------
// What stands on it
// ---------------------------------------------------------------------------

/** One kind of thing on an island: how many there are, how big they are at the least and at the most, and the colours they take in turn. */
interface Kind {
  make: () => Geo;
  many: number;
  size: readonly [least: number, most: number];
  tints?: readonly string[];
}

const IGLOO_OF_SNOW = (): Geo =>
  merge([
    part(dome(2, 14, 6), IGLOO.block, {}),
    part(cylinder(0.85, 0.85, 1.5, 10), IGLOO.blockShade, { p: [0, 0.35, 1.7], r: [Math.PI / 2, 0, 0] }),
    part(cylinder(0.6, 0.6, 1.56, 10), "#5f7fb0", { p: [0, 0.3, 1.72], r: [Math.PI / 2, 0, 0] }),
  ]);

/** A little round house with a red cap for a roof, as Milo's in the forest is. */
const MUSHROOM_HOUSE = (): Geo =>
  merge([
    part(cylinder(1.15, 1.35, 1.9, 12), "#fff3df", { p: [0, 0.95, 0] }),
    part(dome(2.1, 14, 5), FOREST_HOUSE.roof, { p: [0, 1.75, 0], s: [1, 0.8, 1] }),
    part(box(0.7, 1.15, 0.2), FOREST_HOUSE.door, { p: [0, 0.6, 1.28] }),
    ...[0.4, 2, 3.6, 5.1].map((turn) => part(ball(0.34, 1), "#ffffff", { p: [Math.sin(turn) * 1.45, 2.85, Math.cos(turn) * 1.45], s: [1, 0.5, 1] })),
  ]);

/** A small striped tent with a pennant. */
const STRIPED_TENT = (): Geo => {
  const sides = 12;
  const stripe = (middle: THREE.Vector3) => (Math.floor(((Math.atan2(middle.z, middle.x) + Math.PI) / TAU) * sides + 0.5) % 2 === 0 ? CREAM : FAIR.rose);
  return merge([
    paintFaces(turned([[2.0, 0], [2.1, 1.5], [2.35, 1.6], [1.0, 2.7], [0.05, 3.7]], sides), stripe),
    paint(rod([0, 3.6, 0], [0, 4.4, 0], 0.07, 4), CREAM),
    paint(at(cone(0.3, 0.9, 3), { p: [0.45, 4.2, 0], r: [0, 0, -Math.PI / 2] }), FAIR.sun),
  ]);
};

/** A flower that is no taller than a tree, for the giant one to look down on. */
const LITTLE_FLOWER = (kind: "daisy" | "cup") => (): Geo => merge([paint(rod([0, 0, 0], [0, 3.4, 0], 0.26, 6), FLOWER.stem), at(buildFlowerHead(kind), { p: [0, 3.6, 0.1], r: [0.5, 0, 0], s: 0.95 })]);

/** A banner on its pole. */
const BANNER = (): Geo => merge([paint(rod([0, 0, 0], [0, 4.6, 0], 0.12, 5), CLOTH.cream), madeOf(paint(at(box(1.3, 2.1, 0.08), { p: [0.72, 3.4, 0] }), "#ffffff", 1), "cloth")]);

const things = (make: () => Geo, many: number, least: number, most: number, tints?: readonly string[]): Kind => ({ make, many, size: [least, most], tints });

/** The trees of the snowy hills are a colder green than the mountain's. */
const FROSTED = [PINE.needle, PINE.tall, PINE.needleDark];

const GROWING: Readonly<Record<GuestWorld, readonly Kind[]>> = {
  forest: [things(MUSHROOM_HOUSE, 1, 0.95, 0.95), things(() => townTree("round"), 12, 0.55, 0.85, FOREST_LEAVES)],
  snow: [things(IGLOO_OF_SNOW, 2, 0.8, 1), things(() => buildFir(true), 7, 0.6, 0.95, FROSTED), things(() => buildSpruce(true), 4, 0.55, 0.68, FROSTED)],
  beach: [things(buildTallPalm, 5, 0.5, 0.62, FRONDS), things(buildFanPalm, 3, 0.7, 0.95, FRONDS), things(() => buildParasol(0), 2, 0.8, 0.95), things(() => buildParasol(1), 1, 0.9, 0.9)],
  meadow: [things(buildGiantPumpkin, 3, 0.7, 1.05, PUMPKINS), things(() => buildMaple("broad"), 5, 0.65, 0.9, MAPLES), things(() => buildMaple("tall"), 3, 0.6, 0.7, MAPLES), things(buildBale, 3, 0.7, 0.8)],
  valley: [things(() => valleyTree("palm"), 5, 0.5, 0.66, VALLEY_TREES), things(() => valleyTree("cycad"), 5, 0.7, 1.05, VALLEY_TREES), things(() => valleyTree("pine"), 3, 0.5, 0.6, VALLEY_TREES), things(buildGiantFern, 3, 0.8, 1.1)],
  savanna: [things(savannaHut, 2, 0.55, 0.7), things(() => savannaTree("acacia"), 7, 0.55, 0.72, SAVANNA_TREES), things(() => savannaTree("palm"), 3, 0.5, 0.6, SAVANNA_TREES)],
  jungle: [things(jungleHut, 1, 0.8, 0.8), things(() => jungleTree("canopy"), 5, 0.42, 0.52, JUNGLE_TREES), things(() => jungleTree("palm"), 5, 0.5, 0.65, JUNGLE_TREES), things(() => jungleTree("banana"), 4, 0.8, 1, JUNGLE_TREES)],
  moon: [things(buildDish, 1, 1.2, 1.2), things(() => buildSpire("crystal"), 7, 0.8, 1.4, CRYSTALS), things(() => buildSpire("rock"), 5, 0.6, 1, [MOON_ROCK.light, MOON_ROCK.dark])],
  reef: [things(buildGiantAnemone, 2, 0.9, 1.2, ANEMONE_TINTS), ...(["branch", "fan", "tube", "dome"] as const).map((kind) => things(() => buildCoral(kind), 4, 0.9, 1.5, CORALS))],
  peaks: [things(buildChalet, 1, 0.7, 0.7), things(() => buildSpruce(true), 5, 0.5, 0.66, NEEDLES.spruce), things(() => buildFir(false), 7, 0.55, 0.9, NEEDLES.fir)],
  canyon: [things(buildMesa, 3, 2, 3), things(() => buildSaguaro(2), 6, 0.6, 0.9, CACTUS.greens), things(buildPricklyPear, 4, 0.9, 1.2, CACTUS.greens)],
  town: [things(townHouse, 3, 0.8, 1), things(() => townTree("round"), 5, 0.55, 0.75, TOWN_LEAVES), things(() => townTree("tall"), 3, 0.5, 0.65, TOWN_LEAVES)],
  railway: [things(buildWaterTower, 1, 0.68, 0.68), things(buildSignalBox, 1, 0.7, 0.7), things(() => railwayTree("oak"), 5, 0.55, 0.78, RAILWAY_LEAVES), things(() => railwayTree("poplar"), 5, 0.5, 0.62, RAILWAY_LEAVES)],
  harbour: [things(() => buildCottage(0), 1, 0.85, 0.85), things(() => buildCottage(1), 1, 0.85, 0.85), things(() => buildCottage(2), 1, 0.85, 0.85), things(() => harbourTree("pine"), 5, 0.5, 0.68, HARBOUR_LEAVES), things(() => harbourTree("round"), 4, 0.65, 0.9, HARBOUR_LEAVES)],
  garden: [things(LITTLE_FLOWER("daisy"), 4, 0.6, 0.85, PETALS), things(LITTLE_FLOWER("cup"), 4, 0.6, 0.85, PETALS)],
  city: [things(() => cityHouse(0, 3, "flat"), 1, 0.9, 0.9), things(() => cityHouse(1, 3, "point"), 2, 0.75, 0.8), things(() => cityTree("round"), 5, 0.6, 0.8, GROWTH.leaves), things(() => cityTree("poplar"), 4, 0.45, 0.56, GROWTH.leaves)],
  castle: [things(() => castleTree("oak"), 4, 0.55, 0.7, CASTLE_TREES.oak), things(() => castleTree("poplar"), 4, 0.42, 0.52, CASTLE_TREES.poplar), things(BANNER, 5, 0.7, 0.8, [CLOTH.rose, CLOTH.gold, CLOTH.sky, CLOTH.plum])],
  funfair: [things(STRIPED_TENT, 3, 0.75, 0.88), things(() => fairTree("lime"), 4, 0.5, 0.68, FAIR_LEAVES.lime), things(() => fairTree("blossom"), 5, 0.7, 0.95, FAIR_LEAVES.blossom)],
};

/** The least room between two things, and round everybody who waits on the shore. */
const ROOM = { things: 0.35, friends: 0.8 } as const;
/** So far under the back of its cloud everything stays. */
const UNDER_CLOUD = 0.9;
/** Its things keep off the beach, and so far from the lakes and rivers. */
const INLAND = 0.86;
const DRY = 1.1;

/** Whether there is dry land all round a spot, as far as a thing reaches there, and neither track nor rails. */
function isFree(islet: Islet, x: number, z: number, wide: number): boolean {
  const { terrainHeight, config } = getWorld(islet.world);
  const route = ROUTES[islet.world];
  if (route) {
    const there = realPlace(islet, x, z);
    const larger = Math.hypot(there.x, there.z) / (Math.hypot(x, z) || 1);
    if (nearestOnTrack(route.track, there.x, there.z, (route.half + wide + 0.2) * larger)) return false;
  }
  return [0, 1, 2, 3, 4, 5, 6, 7].every((k) => {
    const [dx, dz] = [Math.cos((k / 8) * TAU), Math.sin((k / 8) * TAU)];
    return [wide * 0.5, wide * 0.5 + DRY].every((far) => {
      const there = realPlace(islet, x + dx * far, z + dz * far);
      return terrainHeight(there.x, there.z) > config.seaLevel;
    });
  });
}

interface Taken {
  x: number;
  z: number;
  reach: number;
}

/** How far a model reaches from its own middle, and how high it is. */
function measured(geometry: Geo): { reach: number; high: number } {
  const { position } = geometry.attributes;
  let [reach, high] = [0, 0];
  for (let i = 0; i < position.count; i++) {
    reach = Math.max(reach, Math.hypot(position.getX(i), position.getZ(i)));
    high = Math.max(high, position.getY(i));
  }
  return { reach, high };
}

/** How far a landmark reaches from its middle near the ground, where trees would stand in it. */
function footOf(world: GuestWorld, landmark: Geo): number {
  const { x, z } = LANDMARKS[world];
  const ground = isletHeight({ ...HOME_ISLET, world, radius: 18 }, x, z);
  const { position } = landmark.attributes;
  let foot = 0;
  for (let i = 0; i < position.count; i++) if (position.getY(i) < ground + CANOPY + 1) foot = Math.max(foot, Math.hypot(position.getX(i) - x, position.getZ(i) - z));
  return foot;
}

/** Everything on an island but its landmark, each thing in a place where there is room for it, by chance but always the same. */
function* scenery(islet: Islet & { world: GuestWorld }, landmark: Geo): Generator<void, Geo> {
  const { world } = islet;
  const rng = createRng(hashString(`islet ${world}`));
  const mark = LANDMARKS[world];
  const taken: Taken[] = [{ x: mark.x, z: mark.z, reach: footOf(world, landmark) }];
  for (const { x, z, who } of shorePlaces(world)) taken.push({ x: x - islet.x, z: z - islet.z, reach: who.kind === "guest" ? 0.6 : ROOM.friends });
  const route = ROUTES[world];
  const parts: Geo[] = route ? [buildRoute(islet, route)] : [];
  yield;
  for (const { make, many, size, tints } of GROWING[world]) {
    const model = make();
    if (!model.attributes.traits) throw new Error("A model without its traits cannot be merged.");
    const { reach, high } = measured(model);
    for (let n = 0; n < many; n++) {
      for (let turn = 0; turn < 90; turn++) {
        const s = randRange(rng, ...size);
        const wide = reach * s;
        const angle = rng() * TAU;
        const shore = isletShore(islet, angle) * INLAND - wide * 0.6;
        const far = Math.sqrt(rng()) * shore;
        const [x, z] = [Math.cos(angle) * far, Math.sin(angle) * far];
        if (taken.some((other) => Math.hypot(other.x - x, other.z - z) < other.reach + wide + ROOM.things)) continue;
        // On its lowest side it still stands in the ground, and nowhere is it on a wall.
        const around = [0, 1, 2, 3, 4, 5].map((k) => isletHeight(islet, x + Math.cos((k / 6) * TAU) * wide * 0.55, z + Math.sin((k / 6) * TAU) * wide * 0.55));
        const [low, top] = [Math.min(...around), Math.max(...around)];
        if (low < 0.35 || top - low > 0.75) continue;
        if (!isFree(islet, x, z, wide)) continue;
        if (low + high * s > Math.min(low + CANOPY, lidHeight(islet, far + wide * 0.8) - UNDER_CLOUD)) continue;
        taken.push({ x, z, reach: wide });
        const copy = at(model.clone(), { p: [x, low, z], r: [0, Math.atan2(-x, -z) + randRange(rng, -0.6, 0.6), 0], s });
        parts.push(tints ? tinted(copy, pick(rng, tints)) : copy);
        break;
      }
    }
    yield;
  }
  return merge(parts);
}

// ---------------------------------------------------------------------------
// The airfield, made small
// ---------------------------------------------------------------------------

/** How much smaller it is than the real one. */
const SMALLER = HOME_ISLET.radius / 98;

const HANGAR = (roof: string) => (): Geo =>
  merge([
    paint(at(cylinder(2.4, 2.4, 5, 16, true), { r: [Math.PI / 2, 0, 0], s: [1, 0.92, 1] }), roof),
    ...[-1, 1].flatMap((side) => [
      part(cylinder(2.38, 2.38, 0.12, 16), AIRFIELD_PAINT.cream, { p: [0, 0, side * 2.44], r: [Math.PI / 2, 0, 0], s: [1, 0.92, 1] }),
      part(box(2.4, 1.7, 0.2), AIRFIELD_PAINT.lining, { p: [0, 0.75, side * 2.5] }),
    ]),
  ]);

/** The airfield as she sees it when the great cloud has floated up: the runway, three hangars, the tower, and a heart on a pole. */
function* airfield(): Generator<void, Geo> {
  const at2 = (x: number, z: number) => [x * SMALLER, z * SMALLER] as const;
  const flat = isletHeight(HOME_ISLET, ...at2(0, -8));
  const parts: Geo[] = [];
  const slab = (x: number, z: number, halfX: number, halfZ: number, lift: number, color: string) => {
    const [mx, mz] = at2(x, z);
    parts.push(paint(at(box(halfX * 2 * SMALLER, 0.3, halfZ * 2 * SMALLER), { p: [mx, flat - 0.15 + lift, mz] }), color));
  };
  slab(0, -8, 56, 9, 0.06, PAVING.tarmac);
  for (const x of [-49, 49]) for (const dz of [-6, -3, 0, 3, 6]) slab(x, -8 + dz, 3.4, 0.9, 0.09, PAVING.line);
  for (let x = -36; x <= 36; x += 12) slab(x, -8, 3.2, 0.8, 0.09, PAVING.line);
  slab(0, 13, 26, 11, 0.05, PAVING.concrete[0]);
  yield;
  const stand = (model: Geo, x: number, z: number, yaw = 0, s = 1) => {
    const [mx, mz] = at2(x, z);
    parts.push(at(model, { p: [mx, isletHeight(HOME_ISLET, mx, mz), mz], r: [0, yaw, 0], s }));
  };
  stand(HANGAR(AIRFIELD_PAINT.red)(), -44, 17, Math.PI / 2);
  stand(HANGAR(AIRFIELD_PAINT.sky)(), 44, 17, Math.PI / 2);
  // The tower: a white shaft with a glass room on it.
  stand(
    merge([
      part(cylinder(0.8, 1.05, 4.6, 12), AIRFIELD_PAINT.cream, { p: [0, 2.3, 0] }),
      part(cylinder(1.5, 1.1, 1.1, 12), "#8fd0ee", { p: [0, 5.1, 0] }),
      part(cone(1.75, 1.0, 12), AIRFIELD_PAINT.red, { p: [0, 6.1, 0] }),
    ]),
    17,
    37,
    0,
    0.58,
  );
  stand(buildPartyFlag(3.9), -14, 40, Math.PI);
  yield;
  const rng = createRng(hashString("islet airfield"));
  const tree = townTree("round");
  const pine = airfieldTree("pine");
  const taken: Taken[] = [];
  for (let n = 0; n < 200 && taken.length < 22; n++) {
    const angle = rng() * TAU;
    const far = randRange(rng, 0.45, 0.84) * isletShore(HOME_ISLET, angle);
    const [x, z] = [Math.cos(angle) * far, Math.sin(angle) * far];
    const busy = Math.abs(z / SMALLER + 8) < 19 || (Math.abs(x / SMALLER) < 58 && z / SMALLER > 0 && z / SMALLER < 48);
    if (busy || !isFree(HOME_ISLET, x, z, 1) || taken.some((other) => Math.hypot(other.x - x, other.z - z) < 2.6)) continue;
    taken.push({ x, z, reach: 1 });
    const oak = rng() < 0.6;
    const s = randRange(rng, 0.42, 0.55);
    parts.push(tinted(at((oak ? tree : pine).clone(), { p: [x, isletHeight(HOME_ISLET, x, z), z], r: [0, rng() * TAU, 0], s }), pick(rng, oak ? AIRFIELD_LEAVES.oak : AIRFIELD_LEAVES.pine)));
  }
  yield;
  return merge(parts);
}

// ---------------------------------------------------------------------------
// All of it
// ---------------------------------------------------------------------------

const isGuest = (islet: Islet): islet is Islet & { world: GuestWorld } => (GUEST_WORLDS as readonly WorldId[]).includes(islet.world);

/** What stands on an island, but for its landmark. */
export const isletScenery = (islet: Islet): Geo => finish(isGuest(islet) ? scenery(islet, buildLandmark(islet.world)) : airfield());

/** How far off the trees and houses are in the three shapes of an island from the finest, in metres; its landmark, by which it is known, is off by less. */
export const ISLET_DETAIL = [0, 0.1, 0.25] as const;
const LANDMARK_DETAIL = [0, 0.05, 0.1] as const;
const ATTRIBUTES = ["position", "normal", "color"] as const;

/**
 * Trees and houses without how their corners are lit. The simplifier keeps the
 * light on every tree as it was if it knows about it, and for that almost all
 * of the triangles. From so far off only the outline counts, and the colours:
 * the simpler shape is lit anew. Not for thin sheets such as a sail, whose two
 * sides it would press together until nothing is left of them.
 */
function unlit(geometry: Geo): Geo {
  const bare = welded(geometry, ["position", "color"]);
  bare.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(bare.attributes.position.count * 3), 3));
  return bare;
}
function rougher(bare: Geo, error: number): Geo {
  const rough = simplified(bare, error);
  rough.computeVertexNormals();
  return rough;
}

/** An island about its own middle, the height of the sea at nothing: its three shapes, the finest first. Without a simplifier they are all the same one. */
export function* isletSteps(islet: Islet, simpler: boolean): Generator<void, Geo[]> {
  const [ground, roughGround] = [false, true].map((rough) => {
    const made = buildIsletGround(islet, rough);
    made.deleteAttribute("traits");
    return made;
  });
  yield;
  const landmark = isGuest(islet) ? buildLandmark(islet.world) : null;
  yield;
  const things = isGuest(islet) ? yield* scenery(islet, landmark!) : yield* airfield();
  yield;
  const mark = landmark && welded(landmark, ATTRIBUTES);
  const trees = welded(things, ATTRIBUTES);
  yield;
  const together = (...parts: (Geo | null)[]): Geo => {
    const whole = mergeGeometries(parts.filter((one) => one !== null));
    whole.computeBoundingBox();
    whole.computeBoundingSphere();
    return whole;
  };
  const levels = [together(ground, mark, trees)];
  yield;
  if (!simpler) return [levels[0], levels[0], levels[0]];
  const bare = unlit(things);
  yield;
  for (const k of [1, 2] as const) {
    levels.push(together(k === 1 ? ground : roughGround, mark && simplified(mark, LANDMARK_DETAIL[k]), rougher(bare, ISLET_DETAIL[k])));
    yield;
  }
  return levels;
}
