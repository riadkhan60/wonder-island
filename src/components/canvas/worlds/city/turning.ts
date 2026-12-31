/**
 * Everything that turns in Cogwheel City, and each thing turns the next. The
 * water turns the wheel in the canal, the wheel the gears over the rooftops,
 * the last gear a belt, the belt a copper drum, and the drum the two moving
 * pavements; the wind turns the head of the Tower of Mirrors and the big flat
 * gear in the park. It is all drawn in one go, as one batch: each thing has a
 * shape and a rule for how it stands after so many seconds.
 */
import * as THREE from "three";
import type { QualityTier } from "@/game/config/quality";
import { GREAT_GEARS, GREAT_TOOTH, greatGearAngle } from "@/game/world/city/greatGears";
import { ENGINE, HELPERS, MOVERS, PARK_GEAR, TOWER, WIND_ENGINE } from "@/game/world/city/layout";
import { GEAR_TRAIN_Z, PARK_GEAR_SITE, WHEEL_SITE } from "@/game/world/city/sites";
import type { Point2 } from "@/game/world/types";
import { ball, box, cylinder, dome, extrude, merge, paint, paintFaces, part, rod, sheet, torus, turned, withoutMarks, type Vec3 } from "../../lib/geometry";
import { SIZES } from "./buildings";
import { buildCog, cogOutline, type CogLook } from "./cogs";
import { buildHelper, helperAt } from "./helpers";
import { type Geo, moved } from "./kit";
import { BRASS, COPPER, ENAMEL, STEEL, WOOD } from "./palette";
import { DRUM } from "./street";

const TAU = Math.PI * 2;
const TO_SOUTH: Vec3 = [Math.PI / 2, 0, 0];
const around = (count: number, from = 0) => Array.from({ length: count }, (_, i) => from + (i * TAU) / count);

// ---------------------------------------------------------------------------
// The train: from the water to the moving pavement
// ---------------------------------------------------------------------------

/** The colours of the great gears. Two that touch are never alike, and each has one painted tooth to follow. The first, on the shaft of the water wheel, is brass. */
const LOOKS: readonly CogLook[] = [
  { face: BRASS.mid, side: BRASS.dark, hub: COPPER.mid, spokes: 0 },
  { face: COPPER.light, side: COPPER.dark, hub: BRASS.mid, mark: ENAMEL.cream, spokes: 5 },
  { face: "#49aea8", side: "#2f7f7d", hub: BRASS.light, mark: ENAMEL.yellow, spokes: 4 },
  { face: BRASS.mid, side: BRASS.dark, hub: COPPER.mid, mark: ENAMEL.red, spokes: 6 },
  { face: STEEL.light, side: STEEL.dark, hub: COPPER.mid, mark: ENAMEL.red, spokes: 4 },
  { face: COPPER.light, side: COPPER.dark, hub: BRASS.light, mark: ENAMEL.cream, spokes: 5 },
  { face: "#e8705c", side: "#a9402f", hub: BRASS.light, mark: ENAMEL.yellow, spokes: 0 },
  { face: BRASS.mid, side: BRASS.dark, hub: COPPER.mid, mark: ENAMEL.teal, spokes: 6 },
];

/** The belt from a pulley on the last gear down to the copper drum: where it runs, how far it is all the way round, and how fast it goes. Both wheels turn just as fast as it runs. */
export const DRIVE = (() => {
  const last = GREAT_GEARS[GREAT_GEARS.length - 1];
  const pulley = { x: last.x, y: last.y, radius: 1.7 };
  const drum = { x: ENGINE.x, y: ENGINE.y + DRUM.up, radius: DRUM.radius };
  const speed = pulley.radius * last.spin;
  const [dx, dy] = [drum.x - pulley.x, drum.y - pulley.y];
  const apart = Math.hypot(dx, dy);
  const towards = Math.atan2(dy, dx);
  // Where the straight runs leave each wheel, to either side of the line from one middle to the other.
  const side = Math.acos((pulley.radius - drum.radius) / apart);
  const straight = Math.sqrt(apart ** 2 - (pulley.radius - drum.radius) ** 2);
  const [round, under] = [pulley.radius * (TAU - 2 * side), drum.radius * 2 * side];
  return { z: GEAR_TRAIN_Z + 0.65, pulley, drum: { ...drum, spin: speed / drum.radius }, speed, towards, side, straight, round, under, length: round + under + straight * 2 };
})();

/** A place on the belt, `along` metres round it, seen from the south; `out` is the angle that points away from it. */
export function beltAt(along: number): { x: number; y: number; out: number } {
  const { pulley, drum, towards, side, straight, round, under, length } = DRIVE;
  const s = ((along % length) + length) % length;
  const on = (wheel: { x: number; y: number; radius: number }, out: number) => ({ x: wheel.x + Math.cos(out) * wheel.radius, y: wheel.y + Math.sin(out) * wheel.radius, out });
  const run = (from: { x: number; y: number }, to: { x: number; y: number }, share: number, out: number) => ({ x: from.x + (to.x - from.x) * share, y: from.y + (to.y - from.y) * share, out });
  // Round the far side of the pulley, down, round the far side of the drum, and up again.
  if (s < round) return on(pulley, towards + side + s / pulley.radius);
  if (s < round + straight) return run(on(pulley, towards - side), on(drum, towards - side), (s - round) / straight, towards - side);
  if (s < round + straight + under) return on(drum, towards - side + (s - round - straight) / drum.radius);
  return run(on(drum, towards + side), on(pulley, towards + side), (s - round - straight - under) / straight, towards + side);
}

/** The water wheel, its shaft, and the first of the gears on the far end of that: its middle is that of the wheel. */
function buildWaterWheel(): Geo {
  const { radius, halfWidth } = WHEEL_SITE;
  const rim = (outer: number, inner: number) => {
    const shape = new THREE.Shape().absarc(0, 0, outer, 0, TAU, false);
    shape.holes = [new THREE.Path().absarc(0, 0, inner, 0, TAU, true)];
    return extrude(shape, 0.14, 0, 12);
  };
  const reach = halfWidth - 0.1;
  const [south, north] = [GEAR_TRAIN_Z - WHEEL_SITE.z, -halfWidth - 0.55];
  return merge([
    ...[-1, 1].flatMap((side) => [
      part(rim(radius, radius - 0.42), WOOD.dark, { p: [0, 0, side * reach] }),
      part(rim(radius - 0.06, radius - 0.2), COPPER.mid, { p: [0, 0, side * (reach + 0.05)] }),
      ...around(8).map((a) => part(box(radius - 0.55, 0.16, 0.12), WOOD.mid, { p: [(Math.cos(a) * (radius - 0.1)) / 2, (Math.sin(a) * (radius - 0.1)) / 2, side * reach], r: [0, 0, a] })),
      part(cylinder(0.62, 0.62, 0.22, 12), COPPER.dark, { p: [0, 0, side * reach], r: TO_SOUTH }),
    ]),
    // The boards the water pushes, one of them red to follow with the eyes.
    ...around(12).map((a, i) => part(box(0.82, 0.09, reach * 2 - 0.1), i === 0 ? ENAMEL.red : i % 3 === 0 ? ENAMEL.yellow : WOOD.light, { p: [Math.cos(a) * (radius - 0.46), Math.sin(a) * (radius - 0.46), 0], r: [0, 0, a + 0.35] })),
    part(cylinder(0.17, 0.17, south - north, 8), COPPER.mid, { p: [0, 0, (south + north) / 2], r: TO_SOUTH }),
    moved([buildCog(GREAT_GEARS[0].teeth, GREAT_TOOTH, LOOKS[0])], 0, 0, south)[0],
  ]);
}

/** One of the great gears; the last has a pulley in front of it, for the belt. */
function buildGreatGear(index: number): Geo {
  const gear = GREAT_GEARS[index];
  const cog = buildCog(gear.teeth, GREAT_TOOTH, LOOKS[index]);
  if (index < GREAT_GEARS.length - 1) return cog;
  const out = DRIVE.z - GEAR_TRAIN_Z;
  const { radius } = DRIVE.pulley;
  return merge([
    cog,
    part(cylinder(0.32, 0.32, out, 10), COPPER.dark, { p: [0, 0, out / 2], r: TO_SOUTH }),
    part(cylinder(radius - 0.03, radius - 0.03, 0.36, 24), WOOD.mid, { p: [0, 0, out], r: TO_SOUTH }),
    ...[-1, 1].map((side) => part(cylinder(radius + 0.14, radius + 0.14, 0.07, 24), WOOD.light, { p: [0, 0, out + side * 0.215], r: TO_SOUTH })),
    ...around(5).map((a) => part(cylinder(0.24, 0.24, 0.02, 10), COPPER.dark, { p: [Math.cos(a) * 1.05, Math.sin(a) * 1.05, out + 0.255], r: TO_SOUTH })),
    part(cylinder(0.3, 0.3, 0.16, 10), BRASS.light, { p: [0, 0, out + 0.3], r: TO_SOUTH }),
  ]);
}

/** The copper drum: slats of two shades and one red one, so that its turning is seen. */
function buildDrum(): Geo {
  const { radius, long } = DRUM;
  return merge([
    paintFaces(cylinder(radius - 0.03, radius - 0.03, long, 16).rotateX(Math.PI / 2), (p) => {
      if (Math.abs(p.z) > long / 2 - 1e-3) return COPPER.dark;
      const slat = Math.floor(((Math.atan2(p.y, p.x) / TAU + 1) % 1) * 16);
      return slat === 0 ? ENAMEL.red : slat % 2 ? COPPER.light : COPPER.mid;
    }),
    part(cylinder(0.14, 0.14, long + 0.06, 8), BRASS.mid, { r: TO_SOUTH }),
    ...around(4).map((a) => part(box(0.3, 0.12, 0.03), BRASS.mid, { p: [Math.cos(a) * 0.48, Math.sin(a) * 0.48, long / 2 + 0.01], r: [0, 0, a] })),
  ]);
}

/** One of the brass buckles that ride on the belt: its top points up, away from the belt. */
const buildBuckle = (): Geo => part(box(0.42, 0.08, 0.32), BRASS.light);

/** An arrow on the moving pavement, lying flat and pointing south. */
function buildArrow(): Geo {
  const [half, tip, tail, wide] = [0.72, 0.28, -0.28, 0.2];
  const outline = [[0, tip], [-half, tail + wide], [-half, tail], [0, tip - wide], [half, tail], [half, tail + wide]].map(([x, y]) => new THREE.Vector2(x, y));
  return paint(extrude(new THREE.Shape(outline), 0.03, 0).rotateX(Math.PI / 2), ENAMEL.yellow);
}

// ---------------------------------------------------------------------------
// What the wind turns
// ---------------------------------------------------------------------------

/** The head of the Tower of Mirrors: eight tall mirrors in copper frames under a dome, on the crown of the tower. */
function buildTowerHead(): Geo {
  const reach = 2.05;
  return merge([
    part(cylinder(2.42, 2.5, 0.26, 16), COPPER.dark, { p: [0, 0.13, 0] }),
    part(cylinder(1.9, 1.9, 2.8, 8), COPPER.deep, { p: [0, 1.6, 0], r: [0, Math.PI / 8, 0] }),
    ...around(8).flatMap((a, i) =>
      moved(
        [
          part(box(1.58, 2.7, 0.14), COPPER.light),
          part(box(1.28, 2.4, 0.16), i % 2 ? "#eefbff" : "#bfe6ee", { p: [0, 0, 0.02] }),
          // A streak of light across the glass.
          part(box(0.16, 2.2, 0.17), "#ffffff", { p: [i % 2 ? 0.3 : -0.25, 0, 0.022], r: [0, 0, 0.36] }),
        ],
        Math.sin(a) * reach,
        1.62,
        Math.cos(a) * reach,
        a,
      ),
    ),
    ...around(8, Math.PI / 8).map((a) => part(cylinder(0.09, 0.09, 2.8, 5), BRASS.mid, { p: [Math.sin(a) * 2.24, 1.62, Math.cos(a) * 2.24] })),
    paint(turned([[2.2, 2.92], [2.62, 2.98], [2.62, 3.16], [2.3, 3.3], [2.0, 3.85], [1.25, 4.4], [0.4, 4.66], [0.3, 4.9], [0, 4.9]], 16), COPPER.mid),
    part(torus(2.6, 0.08, 16, 5), BRASS.mid, { p: [0, 3.07, 0], r: TO_SOUTH }),
  ]);
}

/** Three cups on arms, on top of the tower's head. */
function buildWindCups(): Geo {
  const paints = [ENAMEL.red, ENAMEL.yellow, ENAMEL.blue];
  return merge([
    part(cylinder(0.07, 0.07, 1, 6), BRASS.dark, { p: [0, 0.5, 0] }),
    ...around(3).flatMap((a, i) =>
      moved([part(cylinder(0.045, 0.045, 1.2, 5), BRASS.mid, { p: [0, 0.86, 0.6], r: TO_SOUTH }), part(dome(0.36, 10, 4), paints[i], { p: [0, 0.86, 1.4], r: [0, 0, -Math.PI / 2] })], 0, 0, 0, a),
    ),
    part(ball(0.16, 1), BRASS.light, { p: [0, 1.05, 0] }),
  ]);
}

/** How many teeth the big flat gear in the park has. */
const PARK_TEETH = 23;

/** The big flat gear in the park: a copper plate with a wheel of bright wedges on it, all level, to stand on. */
function buildParkGear(): Geo {
  const { radius, height } = PARK_GEAR;
  const foot = 0.12;
  const thick = height + foot;
  const plate = extrude(new THREE.Shape(cogOutline(PARK_TEETH, radius / PARK_TEETH)), thick, 0).rotateX(-Math.PI / 2).translate(0, height - thick / 2, 0);
  const wedge = (p: THREE.Vector3, count: number) => Math.floor(((Math.atan2(p.z, p.x) / TAU + 1) % 1) * count);
  const ring = (inner: number, outer: number, lift: number, sides: number, colour: (p: THREE.Vector3) => string) => paintFaces(turned([[outer, height + lift - 0.02], [outer, height + lift], [inner, height + lift]], sides), colour);
  return merge([
    paintFaces(plate, (p) => (Math.abs(p.y - height) > 1e-3 ? COPPER.dark : Math.hypot(p.x, p.z) > radius * 0.93 && Math.abs(Math.atan2(p.z, p.x)) < Math.PI / PARK_TEETH ? ENAMEL.red : COPPER.light)),
    ring(1.35, 3.7, 0.008, 24, (p) => [ENAMEL.cream, "#5bb8b1", ENAMEL.cream, ENAMEL.yellow][wedge(p, 8) % 4]),
    ring(0, 0.95, 0.012, 16, () => BRASS.mid),
  ]);
}

/** The four sails that turn it, on a mast: each is half a pipe, which the wind fills on one side and slips past on the other. */
function buildWindSails(): Geo {
  const [low, high] = [3, 4.5];
  const paints = [ENAMEL.red, ENAMEL.cream, ENAMEL.teal, ENAMEL.cream];
  const sail = (up: number): Vec3[] => Array.from({ length: 7 }, (_, i) => (i * Math.PI) / 6).map((a) => [Math.sin(a) * 0.46, up, 1.05 - Math.cos(a) * 0.46]);
  return merge([
    part(cylinder(0.08, 0.1, 3.4, 7), BRASS.dark, { p: [0, 3.1, 0] }),
    ...around(4).flatMap((a, i) =>
      moved([paint(sheet([sail(low), sail(high)], "each"), paints[i]), ...[low + 0.15, high - 0.15].map((up) => paint(rod([0, up, 0], [0, up, 1.5], 0.045, 4), BRASS.mid))], 0, 0, 0, a),
    ),
    part(ball(0.17, 1), BRASS.light, { p: [0, 4.85, 0] }),
  ]);
}

// ---------------------------------------------------------------------------
// The list of it all, and the batch
// ---------------------------------------------------------------------------

/** Every shape there is, by name. */
export const SHAPES: Readonly<Record<string, () => Geo>> = {
  "water-wheel": buildWaterWheel,
  ...Object.fromEntries(GREAT_GEARS.slice(1).map((_, i) => [`gear-${i + 2}`, () => buildGreatGear(i + 1)])),
  drum: buildDrum,
  buckle: buildBuckle,
  arrow: buildArrow,
  "tower-head": buildTowerHead,
  "wind-cups": buildWindCups,
  "park-gear": buildParkGear,
  "wind-sails": buildWindSails,
  ...Object.fromEntries(HELPERS.map((helper) => [helper.id, () => buildHelper(helper.task)])),
};

/** Something that turns, or slides along. */
export interface Turner {
  id: string;
  shape: string;
  /** How fast it turns, in radians a second. */
  spin: number;
  /** The middle of all that turns together with it: near enough to there, it turns on the lowest graphics too. */
  home: Point2;
  /** How it stands after so many seconds. */
  place(seconds: number, into: THREE.Matrix4): THREE.Matrix4;
}

/** The middle of the train, between the water wheel and the pavements. */
const TRAIN: Point2 = { x: -20, z: 20 };

/** A wheel standing up, seen from the south. */
const upright = (id: string, x: number, y: number, z: number, spin: number, angle: (seconds: number) => number): Turner => ({ id, shape: id, spin, home: TRAIN, place: (seconds, into) => into.makeRotationZ(angle(seconds)).setPosition(x, y, z) });
/** A wheel lying flat. */
const flat = (id: string, x: number, y: number, z: number, spin: number, home: Point2): Turner => ({ id, shape: id, spin, home, place: (seconds, into) => into.makeRotationY(spin * seconds).setPosition(x, y, z) });

/** How far apart the arrows of a pavement are, about. */
const ARROW_EVERY = 1.6;
/** How high the band of the pavement lies, which the arrows are painted on. */
export const BAND = 0.05;
const BUCKLES = 8;

const arrows: readonly Turner[] = MOVERS.flatMap((mover) => {
  if (mover.kind !== "belt") return [];
  const long = mover.halfLength * 2;
  const count = Math.round(long / ARROW_EVERY);
  const [aheadX, aheadZ] = [Math.sin(mover.yaw), Math.cos(mover.yaw)];
  return Array.from({ length: count }, (_, i) => ({
    id: `${mover.id}-arrow-${i + 1}`,
    shape: "arrow",
    spin: 0,
    home: TRAIN,
    // From under the plate at one end to under the plate at the other, and there again.
    place: (seconds: number, into: THREE.Matrix4) => {
      const along = ((mover.speed * seconds + (long * i) / count) % long) - long / 2;
      return into.makeRotationY(mover.yaw).setPosition(mover.x + aheadX * along, mover.y + BAND + 0.002, mover.z + aheadZ * along);
    },
  }));
});

const buckles: readonly Turner[] = Array.from({ length: BUCKLES }, (_, i) => ({
  id: `buckle-${i + 1}`,
  shape: "buckle",
  spin: 0,
  home: TRAIN,
  place: (seconds: number, into: THREE.Matrix4) => {
    const { x, y, out } = beltAt(DRIVE.speed * seconds + (DRIVE.length * i) / BUCKLES);
    return into.makeRotationZ(out - Math.PI / 2).setPosition(x, y, DRIVE.z);
  },
}));

const HEAD_SPIN = 0.22;

export const TURNERS: readonly Turner[] = [
  upright("water-wheel", WHEEL_SITE.x, WHEEL_SITE.y, WHEEL_SITE.z, GREAT_GEARS[0].spin, (seconds) => greatGearAngle(GREAT_GEARS[0], seconds)),
  ...GREAT_GEARS.slice(1).map((gear, i) => upright(`gear-${i + 2}`, gear.x, gear.y, GEAR_TRAIN_Z, gear.spin, (seconds) => greatGearAngle(gear, seconds))),
  upright("drum", DRIVE.drum.x, DRIVE.drum.y, ENGINE.z, DRIVE.drum.spin, (seconds) => DRIVE.drum.spin * seconds),
  ...buckles,
  ...arrows,
  flat("tower-head", TOWER.x, TOWER.y + SIZES.tower.head, TOWER.z, HEAD_SPIN, TOWER),
  flat("wind-cups", TOWER.x, TOWER.y + SIZES.tower.head + 4.85, TOWER.z, HEAD_SPIN * 5, TOWER),
  flat("park-gear", PARK_GEAR.x, PARK_GEAR.y, PARK_GEAR.z, PARK_GEAR_SITE.spin, PARK_GEAR),
  flat("wind-sails", WIND_ENGINE.x, WIND_ENGINE.y, WIND_ENGINE.z, -PARK_GEAR_SITE.spin * 3, PARK_GEAR),
  // The helper robots do not turn, but rock at their work.
  ...HELPERS.map((helper, i): Turner => ({ id: helper.id, shape: helper.id, spin: 0, home: helper, place: (seconds, into) => helperAt(i, seconds, into) })),
];

/** How far off things keep still on the lowest graphics. */
const STILL_BEYOND = 52;

/** Whether what is so far from the camera turns. On the lowest graphics only what is near does. */
export const turnsFor = (tier: QualityTier, distance: number): boolean => tier !== "low" || distance < STILL_BEYOND;

/** All of it in one batch: every shape once, and each thing that turns, in the order of `TURNERS`. */
export function batchTurning(material: THREE.Material): THREE.BatchedMesh {
  const models = Object.entries(SHAPES).map(([shape, build]) => {
    const model = build();
    return [shape, model.index ? model.toNonIndexed() : model] as const;
  });
  const corners = models.reduce((sum, [, model]) => sum + model.attributes.position.count, 0);
  const batch = new THREE.BatchedMesh(TURNERS.length, corners, 0, material);
  batch.name = "what turns";
  const ids = new Map(models.map(([shape, model]) => [shape, batch.addGeometry(withoutMarks(model))]));
  for (const [, model] of models) model.dispose();
  const place = new THREE.Matrix4();
  for (const turner of TURNERS) batch.setMatrixAt(batch.addInstance(ids.get(turner.shape)!), turner.place(0, place));
  // Its things are spread all over the city: each is left out by itself while it is out of sight.
  batch.frustumCulled = false;
  batch.castShadow = true;
  batch.receiveShadow = true;
  return batch;
}

const placed = new THREE.Matrix4();

/** Turns everything on to how it stands after so many seconds, for a camera at `from`. */
export function turnAll(batch: THREE.BatchedMesh, seconds: number, from: Point2, tier: QualityTier): void {
  TURNERS.forEach((turner, i) => {
    if (turnsFor(tier, Math.hypot(turner.home.x - from.x, turner.home.z - from.z))) batch.setMatrixAt(i, turner.place(seconds, placed));
  });
}
