import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { CAMERA, PLAYER } from "@/game/config/player";
import { DOORS, HOUSES } from "@/game/world/town/layout";
import { JOB_KINDS, WORLD_IDS } from "@/game/world/types";
import { getWorld } from "@/game/world/worlds";
import { GEM_RAINBOW } from "../lib/palette";
import { HOUSE_SIZE } from "../worlds/town/landmarks";
import { GROUND as CANYON_GROUND } from "../worlds/canyon/palette";
import { FLAG_HOIST, FLAG_RISE, flagMatrix } from "./flag";
import {
  BELL_STAND,
  BIRDHOUSE,
  buildJobModels,
  CLAM,
  JOB_REACH,
  JOB_SOLIDS,
  KITE,
  NEW_DOOR,
  placeColour,
  LIES_WIDE,
  placeTurn,
  stanceOf,
  waitingTurn,
  POOL,
  RACE_FLAG,
  SEEDLING,
  TOY_ROCKET,
} from "./jobModels";
import { KITE_LINE, KITE_RISE, placeKite } from "./kite";
import { NET } from "./netModel";

const triangles = (geometry: THREE.BufferGeometry) => (geometry.index ? geometry.index.count : geometry.attributes.position.count) / 3;

function bounds(geometry: THREE.BufferGeometry): THREE.Box3 {
  geometry.computeBoundingBox();
  return geometry.boundingBox!;
}

describe.each(JOB_KINDS.map((kind) => [kind] as const))("the %s job's models", (kind) => {
  const models = buildJobModels(kind);
  const parts = { base: models.base, before: models.before, after: models.after };

  it("are painted, ready for the scenery material", () => {
    for (const [name, geometry] of Object.entries(parts)) {
      expect(geometry.attributes.color, name).toBeDefined();
      expect(geometry.attributes.traits, name).toBeDefined();
      expect(geometry.attributes.normal, name).toBeDefined();
    }
  });

  it("stay small: six of them cost less than one tree-lined hill", () => {
    expect(triangles(models.base)).toBeLessThan(400);
    expect(triangles(models.before)).toBeLessThan(800);
    expect(triangles(models.after)).toBeLessThan(1000);
  });

  it("fit in their place: no wider than a step either way, no taller than Milo can see over", () => {
    for (const [name, geometry] of Object.entries(parts)) {
      // A kite once it flies is the one thing meant to be seen from afar: high over its place and out
      // downwind, on a line down to its peg. The kites' own tests below say where it may be.
      if (kind === "fly" && name === "after") continue;
      const box = bounds(geometry);
      expect(Math.max(-box.min.x, box.max.x, -box.min.z, box.max.z), name).toBeLessThan(kind === "raise" ? 1.25 : 1);
      // A race flag's pole, and the flag at the top of it, are meant to be seen from a kart: the flags' own tests below say how tall they may be.
      // A big pinwheel is seen from the air, and its wheel goes round over Milo's ears: its own tests (pinwheelModel) say how high.
      if (kind !== "spin" && kind !== "raise") expect(box.max.y, name).toBeLessThan(1.25);
      expect(box.min.y, name).toBeGreaterThan(-0.4);
    }
  });

  it("grow up out of the ground, with the sparkle over the place where the eye should go", () => {
    for (const geometry of [models.before, models.after]) expect(bounds(geometry).min.y).toBeGreaterThan(-0.05);
    const drawn = new THREE.Box3().union(bounds(models.base)).union(bounds(models.after));
    expect(models.focus).toBeGreaterThan(0.2);
    expect(models.focus).toBeLessThan(drawn.max.y);
  });

  it("only stop Milo where something stands both before and after, and never wider than it", () => {
    const solid = JOB_SOLIDS[kind];
    if (!solid) return;
    for (const geometry of [models.before, models.after]) {
      // What stands there in each state: what is always there, and what is there before or after.
      const box = new THREE.Box3().union(bounds(models.base)).union(bounds(geometry));
      // Something is drawn at the middle, at least half as tall as what stops him...
      expect(box.max.y, kind).toBeGreaterThan(solid.height * 0.5);
      // ...and he never bumps into thin air beside it.
      expect(Math.min(box.max.x, -box.min.x, box.max.z, -box.min.z), kind).toBeGreaterThan(solid.radius * 0.5);
      // A long thing stops him in a box: no further along its place than it is drawn.
      if (solid.length !== undefined) expect(Math.min(box.max.z, -box.min.z), kind).toBeGreaterThan(solid.length * 0.5);
    }
    expect(solid.height).toBeLessThanOrEqual(1.1);
  });
});

/** Every corner of a geometry, with the colour it was painted, how much it takes its place's own colour and how far it sways. */
function corners(geometry: THREE.BufferGeometry) {
  const flat = geometry.index ? geometry.toNonIndexed() : geometry;
  const positions = flat.attributes.position;
  const paint = flat.attributes.color;
  const traits = flat.attributes.traits;
  return Array.from({ length: positions.count }, (_, i) => ({
    at: new THREE.Vector3().fromBufferAttribute(positions, i),
    color: new THREE.Color(paint.getX(i), paint.getY(i), paint.getZ(i)),
    tint: traits.getX(i),
    sway: traits.getY(i),
  }));
}

/** The corners painted in any of these colours, with how much each takes its place's own colour. */
function paintedCorners(geometry: THREE.BufferGeometry, ...colors: string[]) {
  const wanted = colors.map((color) => new THREE.Color(color));
  return corners(geometry).filter(({ color }) => wanted.some((w) => Math.abs(w.r - color.r) + Math.abs(w.g - color.g) + Math.abs(w.b - color.b) < 1e-4));
}

/** Where the corners painted in any of these colours are. */
const painted = (geometry: THREE.BufferGeometry, ...colors: string[]) => paintedCorners(geometry, ...colors).map(({ at }) => at);

/** Which way each triangle faces by the order of its corners (the side that is drawn), with where its middle is. */
function facings(corners: readonly THREE.Vector3[]) {
  const found: { middle: THREE.Vector3; facing: THREE.Vector3 }[] = [];
  for (let i = 0; i + 2 < corners.length; i += 3) {
    const [a, b, c] = [corners[i], corners[i + 1], corners[i + 2]];
    const facing = new THREE.Vector3().subVectors(b, a).cross(new THREE.Vector3().subVectors(c, a));
    if (facing.lengthSq() > 1e-12) found.push({ middle: a.clone().add(b).add(c).divideScalar(3), facing: facing.normalize() });
  }
  return found;
}

const out = (corner: THREE.Vector3) => Math.hypot(corner.x, corner.z);

describe("the drinking pools of the savanna", () => {
  const pool = buildJobModels("fill");

  it("let Milo wade in, as he walks through a flower bed", () => {
    expect(JOB_SOLIDS.fill).toBeNull();
  });

  it("are dry before Milo helps: cracked mud lies below where the water will come, and the only water is in a jug on the bank", () => {
    const mud = painted(pool.before, POOL.mud);
    expect(mud.length).toBeGreaterThan(0);
    for (const corner of mud) {
      expect(corner.y).toBeLessThan(POOL.level);
      expect(out(corner)).toBeLessThanOrEqual(POOL.reach);
    }
    const water = painted(pool.before, POOL.water, POOL.deep);
    expect(water.length).toBeGreaterThan(0);
    for (const corner of water) {
      expect(out(corner)).toBeGreaterThan(POOL.reach);
      expect(corner.y).toBeGreaterThan(POOL.bank);
    }
  });

  it("fill to a still surface that reaches the bank all round, and the bank holds it", () => {
    const water = painted(pool.after, POOL.water, POOL.deep);
    expect(water.length).toBeGreaterThan(0);
    for (const corner of water) {
      expect(Math.abs(corner.y - POOL.level)).toBeLessThan(0.006);
      expect(out(corner)).toBeLessThanOrEqual(POOL.reach + 1e-6);
    }
    // Its face is drawn on the side a child sees: the top.
    for (const { facing } of facings(water)) expect(facing.y).toBeGreaterThan(0.99);
    // Out to the bank in every direction, in eight steps round.
    for (let k = 0; k < 8; k++) {
      const angle = (k / 8) * Math.PI * 2;
      const reach = Math.max(...water.map((c) => (Math.abs(Math.atan2(Math.sin(Math.atan2(c.z, c.x) - angle), Math.cos(Math.atan2(c.z, c.x) - angle))) < 0.5 ? out(c) : 0)));
      expect(reach, `towards ${angle.toFixed(2)}`).toBeGreaterThan(POOL.reach - 0.05);
    }
    // Where the water meets the bank, the bank is higher than the water, and higher still on top.
    const edge = corners(pool.base).filter(({ at }) => Math.abs(out(at) - POOL.reach) < 0.005);
    expect(edge.length).toBeGreaterThan(0);
    for (const { at } of edge) expect(at.y).toBeGreaterThan(POOL.level);
    expect(bounds(pool.base).max.y).toBeGreaterThanOrEqual(POOL.bank);
    // The floor and the inside of the bank are drawn on their upper side, so nothing is missing when seen from above.
    const inside = facings(corners(pool.base).map(({ at }) => at)).filter(({ middle }) => out(middle) < 0.64);
    expect(inside.length).toBeGreaterThan(0);
    for (const { facing } of inside) expect(facing.y).toBeGreaterThan(0.3);
  });

  it("bring a thirsty bird in each place's own colour, standing on the bank with its beak in the water", () => {
    const bird = corners(pool.after).filter(({ tint }) => tint > 0.99).map(({ at }) => at);
    expect(bird.length).toBeGreaterThan(0);
    // Big enough to spot from Milo's camera, and still a little bird: about half as long as Milo is tall.
    const size = new THREE.Box3().setFromPoints(bird).getSize(new THREE.Vector3());
    expect(Math.max(size.x, size.y, size.z)).toBeGreaterThan(0.35);
    expect(Math.max(size.x, size.y, size.z)).toBeLessThan(0.55);
    expect(Math.max(...bird.map(out))).toBeGreaterThan(POOL.reach);
    // Nothing else takes the place's colour: not the water, nor what floats on it.
    for (const { tint } of paintedCorners(pool.after, POOL.water, POOL.deep)) expect(tint).toBe(0);
    expect(corners(pool.after).filter(({ tint, at }) => tint > 0 && out(at) < 0.4)).toEqual([]);
    const beak = painted(pool.after, POOL.beak);
    expect(beak.length).toBeGreaterThan(0);
    const tip = beak.reduce((low, corner) => (corner.y < low.y ? corner : low));
    expect(out(tip)).toBeLessThan(POOL.reach);
    expect(Math.abs(tip.y - POOL.level)).toBeLessThan(0.03);
    // It stands on the bank: its feet are as high as the bank where it stands.
    const feet = Math.min(...bird.map((corner) => corner.y), ...painted(pool.after, POOL.legs).map((corner) => corner.y));
    expect(feet).toBeGreaterThan(POOL.level);
  });
});

/** The middle of a set of points. */
const middleOf = (points: readonly THREE.Vector3[]) => points.reduce((sum, p) => sum.add(p), new THREE.Vector3()).divideScalar(points.length);

describe("the birdhouses of the jungle", () => {
  const job = buildJobModels("hang");
  const solid = JOB_SOLIDS.hang!;
  const [hookX, hookY, hookZ] = BIRDHOUSE.hook;

  it("stop Milo only at the bamboo post they hang from, which is thin enough to walk round", () => {
    expect(solid).not.toBeNull();
    expect(solid.radius).toBeLessThanOrEqual(0.25);
    const post = painted(job.base, BIRDHOUSE.post);
    expect(post.length).toBeGreaterThan(0);
    for (const corner of post) expect(out(corner)).toBeLessThan(solid.radius);
    expect(Math.max(...post.map((corner) => corner.y))).toBeGreaterThan(solid.height);
  });

  it("have a hook to hang from all along, at the end of an arm the post holds out", () => {
    const arm = painted(job.base, BIRDHOUSE.arm);
    expect(arm.length).toBeGreaterThan(0);
    // The arm reaches from the post out past the hook, over it.
    expect(Math.min(...arm.map(out))).toBeLessThan(0.08);
    expect(Math.max(...arm.map(out))).toBeGreaterThan(Math.hypot(hookX, hookZ));
    expect(Math.min(...arm.map((corner) => corner.y))).toBeGreaterThan(hookY);
    // Something is drawn at the hook, between it and the arm.
    const hook = corners(job.base).filter(({ at }) => at.distanceTo(new THREE.Vector3(hookX, hookY, hookZ)) < 0.02);
    expect(hook.length).toBeGreaterThan(0);
  });

  it("lie fallen on the ground before Milo helps, clear of the post", () => {
    const walls = painted(job.before, BIRDHOUSE.walls);
    const roof = painted(job.before, BIRDHOUSE.roof);
    expect(walls.length).toBeGreaterThan(0);
    expect(roof.length).toBeGreaterThan(0);
    const house = new THREE.Box3().setFromPoints([...walls, ...roof]);
    expect(house.min.y).toBeGreaterThan(-0.02);
    expect(house.min.y).toBeLessThan(0.03);
    // From the middle of its walls, its roof points along the ground, not up.
    const up = middleOf(roof).sub(middleOf(walls));
    expect(Math.abs(up.y)).toBeLessThan(Math.hypot(up.x, up.z) * 0.5);
    for (const corner of [...walls, ...roof]) expect(out(corner)).toBeGreaterThan(solid.radius);
  });

  it("hang upright from the hook once Milo helps: the same house, off the ground and right under it", () => {
    const walls = painted(job.after, BIRDHOUSE.walls);
    const roof = painted(job.after, BIRDHOUSE.roof);
    expect(walls.length).toBe(painted(job.before, BIRDHOUSE.walls).length);
    expect(roof.length).toBe(painted(job.before, BIRDHOUSE.roof).length);
    const up = middleOf(roof).sub(middleOf(walls));
    expect(up.y).toBeGreaterThan(0);
    expect(Math.hypot(up.x, up.z)).toBeLessThan(0.01);
    const house = new THREE.Box3().setFromPoints([...walls, ...roof]);
    expect(house.min.y).toBeGreaterThan(0.4);
    expect(house.max.y).toBeLessThan(hookY);
    const centre = house.getCenter(new THREE.Vector3());
    expect(Math.hypot(centre.x - hookX, centre.z - hookZ)).toBeLessThan(0.02);
    // Clear of the post, so it can swing.
    for (const corner of [...walls, ...roof]) expect(out(corner)).toBeGreaterThan(0.07);
    // A string ties its roof to the hook, straight up.
    const string = painted(job.after, BIRDHOUSE.string);
    expect(string.length).toBeGreaterThan(0);
    expect(Math.max(...string.map((corner) => corner.y))).toBeGreaterThan(hookY - 0.012);
    expect(Math.min(...string.map((corner) => corner.y))).toBeLessThan(house.max.y + 0.012);
    for (const corner of string) expect(Math.hypot(corner.x - hookX, corner.z - hookZ)).toBeLessThan(0.04);
    // The sparkle of helping rises where the house hangs.
    expect(Math.abs(job.focus - centre.y)).toBeLessThan(0.12);
  });

  it("swing a little in the breeze once hung, all but the top of the string, which is tied to the hook", () => {
    expect(BIRDHOUSE.swing).toBeGreaterThan(0);
    expect(BIRDHOUSE.swing).toBeLessThanOrEqual(0.05);
    for (const { sway } of paintedCorners(job.after, BIRDHOUSE.walls, BIRDHOUSE.roof)) expect(sway).toBeCloseTo(BIRDHOUSE.swing, 6);
    for (const { sway } of corners(job.after).filter(({ tint }) => tint > 0)) expect(sway).toBeCloseTo(BIRDHOUSE.swing, 6);
    const string = paintedCorners(job.after, BIRDHOUSE.string);
    for (const { at, sway } of string) {
      expect(sway).toBeGreaterThanOrEqual(0);
      expect(sway).toBeLessThanOrEqual(BIRDHOUSE.swing + 1e-6);
      if (at.y > hookY - 0.012) expect(sway).toBeLessThan(BIRDHOUSE.swing * 0.25);
    }
    // What is there all along, and the house lying on the ground, keep still.
    for (const { sway } of paintedCorners(job.base, BIRDHOUSE.post, BIRDHOUSE.arm)) expect(sway).toBe(0);
    for (const { sway } of paintedCorners(job.before, BIRDHOUSE.walls, BIRDHOUSE.roof)) expect(sway).toBe(0);
  });

  it("bring a little bird in each place's own colour, sitting on the roof", () => {
    const bird = corners(job.after).filter(({ tint }) => tint > 0).map(({ at }) => at);
    expect(bird.length).toBeGreaterThan(0);
    const roof = painted(job.after, BIRDHOUSE.roof);
    const roofBox = new THREE.Box3().setFromPoints(roof);
    const birdBox = new THREE.Box3().setFromPoints(bird);
    expect(birdBox.min.y).toBeGreaterThan(roofBox.max.y - 0.05);
    for (const corner of bird) {
      expect(corner.x).toBeGreaterThan(roofBox.min.x);
      expect(corner.x).toBeLessThan(roofBox.max.x);
      expect(corner.z).toBeGreaterThan(roofBox.min.z);
      expect(corner.z).toBeLessThan(roofBox.max.z);
    }
    // A little bird: big enough to spot, smaller than its house.
    const size = birdBox.getSize(new THREE.Vector3());
    expect(Math.max(size.x, size.y, size.z)).toBeGreaterThan(0.12);
    expect(Math.max(size.x, size.y, size.z)).toBeLessThan(roofBox.getSize(new THREE.Vector3()).x);
    // Nothing that lies there before, or stands there all along, takes a colour of its own.
    expect(corners(job.before).filter(({ tint }) => tint > 0)).toEqual([]);
    expect(corners(job.base).filter(({ tint }) => tint > 0)).toEqual([]);
  });
});

/** Which way a corner lies from the middle, seen from above. */
const bearing = (corner: THREE.Vector3) => Math.atan2(corner.z, corner.x);

/** How far apart two directions are, as an angle from 0 to half a turn. */
const turnBetween = (a: number, b: number) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

describe("the toy rockets of the moon", () => {
  const job = buildJobModels("launch");
  const solid = JOB_SOLIDS.launch!;
  const { padTop, padRadius } = TOY_ROCKET;

  it("have a round launch pad there all along, flat on top and low enough to walk onto", () => {
    const pad = painted(job.base, TOY_ROCKET.pad, TOY_ROCKET.ring);
    expect(pad.length).toBeGreaterThan(0);
    expect(Math.max(...pad.map((corner) => corner.y))).toBeCloseTo(padTop, 6);
    expect(padTop).toBeGreaterThan(0.03);
    expect(padTop).toBeLessThanOrEqual(0.1);
    // Round: it reaches as far in every direction, in eight steps round.
    for (let k = 0; k < 8; k++) {
      const angle = (k / 8) * Math.PI * 2;
      const reach = Math.max(...pad.map((corner) => (turnBetween(bearing(corner), angle) < 0.4 ? out(corner) : 0)));
      expect(reach, `towards ${angle.toFixed(2)}`).toBeGreaterThan(padRadius - 0.05);
    }
    // A ring is painted on its top, round where the rocket stands.
    const ring = painted(job.base, TOY_ROCKET.ring);
    expect(ring.length).toBeGreaterThan(0);
    for (const corner of ring) {
      expect(corner.y).toBeCloseTo(padTop, 6);
      expect(out(corner)).toBeGreaterThan(0.4);
      expect(out(corner)).toBeLessThan(padRadius);
    }
    // Its top is drawn on the side a child sees.
    const top = facings(corners(job.base).map(({ at }) => at)).filter(({ middle }) => Math.abs(middle.y - padTop) < 1e-4);
    expect(top.length).toBeGreaterThan(0);
    for (const { facing } of top) expect(facing.y).toBeGreaterThan(0.99);
  });

  it("wait on the pad before Milo helps: standing on their fins in the middle, nose up", () => {
    const rocket = corners(job.before).map(({ at }) => at);
    const box = new THREE.Box3().setFromPoints(rocket);
    // Its fins stand on the pad, neither in it nor over it.
    expect(Math.abs(box.min.y - padTop)).toBeLessThan(0.012);
    const size = box.getSize(new THREE.Vector3());
    // About as tall as Milo's shoulders, and plainly taller than it is wide.
    expect(size.y).toBeGreaterThan(0.85);
    expect(size.y).toBeGreaterThan(Math.max(size.x, size.z) * 1.25);
    // The tip of its nose is its highest point, right over the middle.
    const tip = rocket.reduce((high, corner) => (corner.y > high.y ? corner : high));
    expect(out(tip)).toBeLessThan(0.03);
    // All of it stands inside the ring painted on the pad.
    const ring = Math.min(...painted(job.base, TOY_ROCKET.ring).map(out));
    for (const corner of rocket) expect(out(corner)).toBeLessThan(ring);
  });

  it("have a white body with a round window, and a nose and three fins in each place's own colour", () => {
    const body = painted(job.before, TOY_ROCKET.body);
    expect(body.length).toBeGreaterThan(0);
    const bodyBox = new THREE.Box3().setFromPoints(body);
    for (const { tint } of paintedCorners(job.before, TOY_ROCKET.body)) expect(tint).toBe(0);
    const own = corners(job.before).filter(({ tint }) => tint > 0.99).map(({ at }) => at);
    expect(own.length).toBeGreaterThan(0);
    // The nose: everything above the body takes the place's colour.
    const nose = own.filter((corner) => corner.y >= bodyBox.max.y - 1e-6);
    expect(nose.length).toBeGreaterThan(0);
    const above = corners(job.before).filter(({ at }) => at.y > bodyBox.max.y + 1e-6);
    expect(above.length).toBeGreaterThan(0);
    for (const { tint } of above) expect(tint).toBeGreaterThan(0.99);
    // The fins: what reaches out past the body, low down, in three directions a third of a turn apart.
    const widest = Math.max(...body.map(out));
    const fins = own.filter((corner) => out(corner) > widest + 0.03);
    expect(fins.length).toBeGreaterThan(0);
    for (const corner of fins) expect(corner.y).toBeLessThan(bodyBox.min.y + (bodyBox.max.y - bodyBox.min.y) * 0.6);
    const first = bearing(fins[0]);
    const groups = [0, 1, 2].map((k) => fins.filter((corner) => turnBetween(bearing(corner), first + (k * Math.PI * 2) / 3) < 0.3));
    for (const group of groups) expect(group.length).toBeGreaterThan(0);
    expect(groups[0].length + groups[1].length + groups[2].length).toBe(fins.length);
    // The fins are what it stands on.
    expect(Math.min(...fins.map((corner) => corner.y)) - padTop).toBeLessThan(0.012);
    // A round window of blue glass on its side, in the upper half of the body.
    const glass = painted(job.before, TOY_ROCKET.glass);
    expect(glass.length).toBeGreaterThan(0);
    const pane = new THREE.Box3().setFromPoints(glass);
    expect(pane.min.y).toBeGreaterThan((bodyBox.min.y + bodyBox.max.y) / 2);
    expect(pane.max.y).toBeLessThan(bodyBox.max.y);
    expect(Math.max(...glass.map(out))).toBeGreaterThan(Math.min(...body.filter((corner) => Math.abs(corner.y - (pane.min.y + pane.max.y) / 2) < 0.06).map(out)));
  });

  it("leave a flag in the same colour, on a pole in the middle of the pad, once the rocket has gone up", () => {
    // Nothing of the rocket is left behind.
    expect(painted(job.after, TOY_ROCKET.body)).toEqual([]);
    expect(painted(job.after, TOY_ROCKET.glass)).toEqual([]);
    const pole = painted(job.after, TOY_ROCKET.pole);
    expect(pole.length).toBeGreaterThan(0);
    for (const corner of pole) expect(out(corner)).toBeLessThan(0.05);
    expect(Math.min(...pole.map((corner) => corner.y)) - padTop).toBeLessThan(0.012);
    const poleTop = Math.max(...pole.map((corner) => corner.y));
    expect(poleTop).toBeGreaterThan(0.95);
    // The flag flies from the top of the pole, out to one side, above Milo's head when he sits.
    const flag = corners(job.after).filter(({ tint, at }) => tint > 0.99 && at.y > padTop + 0.1).map(({ at }) => at);
    expect(flag.length).toBeGreaterThan(0);
    const cloth = new THREE.Box3().setFromPoints(flag);
    expect(cloth.max.y).toBeLessThanOrEqual(poleTop + 1e-6);
    expect(cloth.min.y).toBeGreaterThan(0.6);
    expect(Math.min(...flag.map(out))).toBeLessThan(0.05);
    expect(Math.max(...flag.map(out))).toBeGreaterThan(0.3);
    expect(cloth.max.y - cloth.min.y).toBeGreaterThan(0.2);
  });

  it("leave a star in the same colour painted on the pad where the rocket stood", () => {
    const star = corners(job.after).filter(({ tint, at }) => tint > 0.99 && at.y <= padTop + 0.1).map(({ at }) => at);
    expect(star.length).toBeGreaterThan(0);
    for (const corner of star) {
      // It lies on the pad: just above it, never in it.
      expect(corner.y).toBeGreaterThan(padTop);
      expect(corner.y).toBeLessThan(padTop + 0.03);
    }
    // Five points, a fifth of a turn apart, inside the painted ring.
    const reach = Math.max(...star.map(out));
    expect(reach).toBeGreaterThan(0.25);
    expect(reach).toBeLessThan(Math.min(...painted(job.base, TOY_ROCKET.ring).map(out)));
    const points = star.filter((corner) => out(corner) > reach - 0.01);
    const first = bearing(points[0]);
    for (let k = 0; k < 5; k++) {
      expect(points.some((corner) => turnBetween(bearing(corner), first + (k * Math.PI * 2) / 5) < 0.05), `point ${k + 1}`).toBe(true);
    }
    for (const corner of points) {
      const turn = turnBetween(bearing(corner), first) / ((Math.PI * 2) / 5);
      expect(Math.abs(turn - Math.round(turn))).toBeLessThan(0.05);
    }
    // Its face is drawn on the side a child sees.
    const faces = facings(star).filter(({ middle }) => middle.y > padTop + 0.004);
    expect(faces.some(({ facing }) => facing.y > 0.99)).toBe(true);
  });

  it("stop Milo only in the very middle, at the rocket and then at the pole of its flag", () => {
    expect(solid).not.toBeNull();
    expect(solid.radius).toBeLessThanOrEqual(0.2);
    // Before, the rocket's body is at least as wide as what stops him, so he never bumps into thin air.
    const body = painted(job.before, TOY_ROCKET.body);
    expect(Math.max(...body.map(out))).toBeGreaterThanOrEqual(solid.radius);
    // After, the pole stands inside it, and is taller.
    const pole = painted(job.after, TOY_ROCKET.pole);
    expect(Math.max(...pole.map((corner) => corner.y))).toBeGreaterThanOrEqual(solid.height);
  });

  it("keep still, for there is no breeze on the moon, and only the rocket and its flag take a colour", () => {
    for (const geometry of [job.base, job.before, job.after]) {
      for (const { sway } of corners(geometry)) expect(sway).toBe(0);
    }
    expect(corners(job.base).filter(({ tint }) => tint > 0)).toEqual([]);
  });
});

/** Whether a corner is painted in one of these colours. */
function isPainted(color: THREE.Color, ...colors: string[]): boolean {
  return colors.some((hex) => {
    const wanted = new THREE.Color(hex);
    return Math.abs(wanted.r - color.r) + Math.abs(wanted.g - color.g) + Math.abs(wanted.b - color.b) < 1e-4;
  });
}

type Corner = ReturnType<typeof corners>[number];

/**
 * What a child sees first when looking from `eye` towards `towards`: the nearest
 * triangle that is drawn on the side facing them, with the colour and tint it
 * is painted (those of its first corner) and where the look lands on it. Null
 * if they see nothing there.
 */
function seenFrom(scene: readonly Corner[], eye: THREE.Vector3, towards: THREE.Vector3) {
  const ray = new THREE.Ray(eye, towards.clone().sub(eye).normalize());
  const landed = new THREE.Vector3();
  let nearest: { distance: number; color: THREE.Color; tint: number; at: THREE.Vector3 } | null = null;
  for (let i = 0; i + 2 < scene.length; i += 3) {
    if (!ray.intersectTriangle(scene[i].at, scene[i + 1].at, scene[i + 2].at, true, landed)) continue;
    const distance = landed.distanceTo(eye);
    if (!nearest || distance < nearest.distance) nearest = { distance, color: scene[i].color, tint: scene[i].tint, at: landed.clone() };
  }
  return nearest;
}

describe("the sleepy clams of the reef", () => {
  const job = buildJobModels("wake");
  const solid = JOB_SOLIDS.wake!;
  const { halfWidth, halfDepth, lip, bulge } = CLAM;
  /** The two halves of the shell are joined at the back, where they meet. */
  const hinge = new THREE.Vector3(0, lip, -halfDepth);
  /** How far out a point is, as a share of the way from the middle to the edge of the shell that way. */
  const share = (at: { x: number; z: number }) => Math.hypot(at.x / halfWidth, at.z / halfDepth);
  /** The clam as it lies asleep, and as it is once awake. */
  const shut = [...corners(job.base), ...corners(job.before)];
  const open = [...corners(job.base), ...corners(job.after)];
  /** The pieces of a shell's edge all round its lip: for each, its two ends, its middle and the colour of the stripe that ends there. */
  function lipOf(geometry: THREE.BufferGeometry) {
    const all = corners(geometry);
    const pieces: { middle: THREE.Vector3; ends: THREE.Vector3[]; color: THREE.Color }[] = [];
    for (let i = 0; i + 2 < all.length; i += 3) {
      const triangle = all.slice(i, i + 3);
      if (!isPainted(triangle[0].color, CLAM.shell, CLAM.rib)) continue;
      const along = triangle.filter(({ at }) => Math.abs(at.y - lip) < 1e-6);
      if (along.length === 2 && along[0].at.distanceTo(along[1].at) > 1e-6) {
        pieces.push({ middle: along[0].at.clone().add(along[1].at).multiplyScalar(0.5), ends: [along[0].at, along[1].at], color: triangle[0].color });
      }
    }
    // Round the shell from one side of the hinge to the other.
    return pieces.sort((a, b) => Math.atan2(a.middle.x, a.middle.z + halfDepth) - Math.atan2(b.middle.x, b.middle.z + halfDepth));
  }
  /** The pearl: every corner that takes its place's own colour. */
  const pearl = corners(job.after).filter(({ tint }) => tint > 0);
  const pearlMiddle = new THREE.Box3().setFromPoints(pearl.map(({ at }) => at)).getCenter(new THREE.Vector3());
  const pearlRadius = Math.max(0, ...pearl.map(({ at }) => at.distanceTo(pearlMiddle)));

  it("have the lower half of their shell there all along: a low bowl set in the sand, level along its lip", () => {
    const lower = painted(job.base, CLAM.shell, CLAM.rib);
    expect(lower.length).toBeGreaterThan(0);
    const box = new THREE.Box3().setFromPoints(lower);
    // Level where the halves meet, low enough for a small child to look in, and set into the sand so no gap shows under it.
    expect(box.max.y).toBeCloseTo(lip, 6);
    expect(lip).toBeGreaterThan(0.1);
    expect(lip).toBeLessThan(0.25);
    expect(box.min.y).toBeLessThan(-0.02);
    // Wider than it is deep, the way a clam lies, and as big as it says: from its hinge at the back to its front.
    expect(halfWidth).toBeGreaterThan(halfDepth);
    expect(box.max.x).toBeGreaterThan(halfWidth - 0.03);
    expect(box.max.x).toBeLessThanOrEqual(halfWidth + 1e-6);
    expect(box.min.x).toBeCloseTo(-box.max.x, 6);
    expect(box.min.z).toBeCloseTo(-halfDepth, 6);
    expect(box.max.z).toBeCloseTo(halfDepth, 6);
  });

  it("are ribbed like a clam's shell: light ribs and darker grooves fan out from the hinge to a wavy lip", () => {
    for (const half of [job.base, job.before]) {
      const round = lipOf(half);
      expect(round.length).toBeGreaterThan(20);
      // Going round the lip, light and dark take turns: seven ribs, with the six grooves between them.
      const stripes = round.filter((piece, i) => i === 0 || !piece.color.equals(round[i - 1].color));
      expect(stripes.filter(({ color }) => isPainted(color, CLAM.rib)).length).toBe(7);
      expect(stripes.filter(({ color }) => isPainted(color, CLAM.shell)).length).toBe(6);
      expect(isPainted(round[Math.floor(round.length / 2)].color, CLAM.rib)).toBe(true);
      // The ribs reach right out to the edge, and the grooves stop a little short of it: a wavy lip.
      const out = round.flatMap(({ ends }) => ends.map(share));
      expect(Math.max(...out)).toBeLessThanOrEqual(1 + 1e-6);
      expect(Math.max(...out)).toBeGreaterThan(1 - 1e-6);
      const front = round.flatMap(({ ends }) => ends.filter((at) => at.z > 0).map(share));
      expect(Math.min(...front)).toBeLessThan(0.95);
      expect(Math.min(...front)).toBeGreaterThan(0.85);
      // Every stripe starts at the hinge.
      for (const colour of [CLAM.shell, CLAM.rib]) expect(painted(half, colour).some((at) => at.distanceTo(hinge) < 1e-6), colour).toBe(true);
    }
    // The ribs stand up from the grooves, so the light catches them: along the top of the shut shell, from side to side, it goes up and down.
    const ridge = corners(job.before).filter(({ at, color }) => Math.abs(at.z) < 0.08 && Math.abs(at.x) < halfWidth * 0.6 && isPainted(color, CLAM.shell, CLAM.rib));
    const ribTop = Math.max(...ridge.filter(({ color }) => isPainted(color, CLAM.rib)).map(({ at }) => at.y));
    const grooves = ridge.filter(({ at, color }) => isPainted(color, CLAM.shell) && Math.abs(at.x) < halfWidth * 0.3).map(({ at }) => at.y);
    expect(grooves.length).toBeGreaterThan(0);
    expect(Math.min(...grooves)).toBeLessThan(ribTop - 0.015);
  });

  it("lie shut and asleep before Milo helps: the upper half is down on the lower one, lip to lip, and hides everything inside", () => {
    const upper = painted(job.before, CLAM.shell, CLAM.rib);
    const box = new THREE.Box3().setFromPoints(upper);
    expect(box.min.y).toBeCloseTo(lip, 6);
    expect(box.max.y).toBeCloseTo(lip + bulge, 3);
    expect(bulge).toBeGreaterThan(0.2);
    // Its lip lies on the lower half's lip all the way round, rib on rib and groove on groove.
    const below = lipOf(job.base);
    const above = lipOf(job.before);
    expect(above.length).toBe(below.length);
    above.forEach((piece, i) => {
      expect(piece.middle.distanceTo(below[i].middle), `piece ${i}`).toBeLessThan(1e-6);
      expect(piece.color.equals(below[i].color), `piece ${i}`).toBe(true);
    });
    // Looking straight down anywhere over it, a child sees its ribbed back or its closed eyes: nothing of the inside.
    let looks = 0;
    for (let ix = -5; ix <= 5; ix++) {
      for (let iz = -5; iz <= 5; iz++) {
        const spot = { x: (ix / 5) * halfWidth, z: (iz / 5) * halfDepth };
        if (share(spot) > 0.9) continue;
        const seen = seenFrom(shut, new THREE.Vector3(spot.x, 3, spot.z), new THREE.Vector3(spot.x, 0, spot.z));
        expect(seen, `over ${spot.x}, ${spot.z}`).not.toBeNull();
        expect(isPainted(seen!.color, CLAM.shell, CLAM.rib, CLAM.eye), `over ${spot.x}, ${spot.z}`).toBe(true);
        looks += 1;
      }
    }
    expect(looks).toBeGreaterThan(60);
    // Neither its soft pink middle nor its pearl is there yet.
    expect(painted(job.before, CLAM.cushion)).toEqual([]);
    expect(corners(job.before).filter(({ tint }) => tint > 0)).toEqual([]);
  });

  it("close their eyes while they sleep: two curved lines on the front of the shell, where a child sees them", () => {
    const lids = painted(job.before, CLAM.eye);
    expect(lids.length).toBeGreaterThan(0);
    /** The shut shell's ribbed back alone, without the eyes drawn on it. */
    const back = corners(job.before).filter(({ color }) => isPainted(color, CLAM.shell, CLAM.rib));
    for (const side of [-1, 1]) {
      const lid = lids.filter((at) => at.x * side > 0);
      expect(lid.length).toBe(lids.length / 2);
      const box = new THREE.Box3().setFromPoints(lid);
      const size = box.getSize(new THREE.Vector3());
      // On the front of the shell's back, well clear of the middle line and of the lip.
      expect(box.min.z).toBeGreaterThan(0.05);
      expect(box.max.z).toBeLessThan(halfDepth * 0.8);
      expect(box.min.y).toBeGreaterThan(lip + 0.08);
      expect(Math.min(...lid.map((at) => Math.abs(at.x)))).toBeGreaterThan(0.06);
      // A line a good deal longer than it is thick...
      expect(size.x).toBeGreaterThan(0.16);
      expect(size.x).toBeLessThan(0.3);
      // ...and curved like a closed eyelid: its ends are higher up the shell than its middle, which dips towards the lip.
      const across = (box.min.x + box.max.x) / 2;
      const ends = lid.filter((at) => Math.abs(at.x - across) > size.x * 0.4);
      const dip = lid.filter((at) => Math.abs(at.x - across) < size.x * 0.12);
      expect(ends.length).toBeGreaterThan(0);
      expect(dip.length).toBeGreaterThan(0);
      expect(middleOf(dip).z).toBeGreaterThan(middleOf(ends).z + 0.02);
      expect(middleOf(dip).y).toBeLessThan(middleOf(ends).y);
      // It lies on the shell, not sunk into it: a child standing in front, looking down, sees all of it,
      // from one end to the other, over the ribs and the grooves alike.
      for (const along of [-0.4, -0.2, 0, 0.2, 0.4]) {
        const piece = lid.filter((at) => Math.abs(at.x - across - along * size.x) < size.x * 0.07);
        expect(piece.length, `${along} along the lid`).toBeGreaterThan(0);
        const target = middleOf(piece);
        const seen = seenFrom(shut, target.clone().add(new THREE.Vector3(0, 2, 2)), target);
        expect(seen, `${along} along the lid`).not.toBeNull();
        expect(isPainted(seen!.color, CLAM.eye), `${along} along the lid`).toBe(true);
        // Nor does it float over the shell where a groove runs under it: all along, its underside is in the
        // shell and its top stands a good way out of it, like a line drawn on with a thick brush.
        const under = seenFrom(back, new THREE.Vector3(target.x, 3, target.z), new THREE.Vector3(target.x, 0, target.z));
        expect(under, `${along} along the lid`).not.toBeNull();
        expect(Math.min(...piece.map((at) => at.y)), `${along} along the lid`).toBeLessThan(under!.at.y + 0.004);
        expect(Math.max(...piece.map((at) => at.y)), `${along} along the lid`).toBeGreaterThan(under!.at.y + 0.014);
      }
    }
    // The two are a pair: one lies where the other would be seen in a mirror, and is as big.
    const left = new THREE.Box3().setFromPoints(lids.filter((at) => at.x < 0));
    const right = new THREE.Box3().setFromPoints(lids.filter((at) => at.x > 0));
    expect(left.min.x).toBeCloseTo(-right.max.x, 2);
    expect(left.max.x).toBeCloseTo(-right.min.x, 2);
    for (const axis of ["y", "z"] as const) {
      expect(left.min[axis]).toBeCloseTo(right.min[axis], 2);
      expect(left.max[axis]).toBeCloseTo(right.max[axis], 2);
    }
  });

  it("wake up when Milo helps: the upper half tips back on its hinge and stands open, pearly inside", () => {
    const upper = painted(job.after, CLAM.shell, CLAM.rib);
    // The same half that lay shut, still joined at the hinge...
    expect(upper.length).toBe(painted(job.before, CLAM.shell, CLAM.rib).length);
    expect(upper.some((at) => at.distanceTo(hinge) < 1e-6)).toBe(true);
    // ...with the front of its lip, which lay furthest from the hinge, now high above it.
    const tip = upper.reduce((far, at) => (at.distanceTo(hinge) > far.distanceTo(hinge) ? at : far));
    expect(tip.distanceTo(hinge)).toBeCloseTo(halfDepth * 2, 4);
    expect(Math.abs(tip.x)).toBeLessThan(1e-6);
    expect(Math.atan2(tip.y - hinge.y, tip.z - hinge.z)).toBeCloseTo(CLAM.open, 4);
    expect(CLAM.open).toBeGreaterThan((60 * Math.PI) / 180);
    expect(CLAM.open).toBeLessThan((85 * Math.PI) / 180);
    // From the front a child sees its pearly inside, and from behind its ribbed back.
    const across = hinge.clone().add(new THREE.Vector3(0, Math.sin(CLAM.open), Math.cos(CLAM.open)).multiplyScalar(halfDepth));
    for (const sideways of [-0.25, 0, 0.25]) {
      const target = across.clone().setX(sideways);
      const front = seenFrom(open, target.clone().add(new THREE.Vector3(0, 0.5, 2)), target);
      expect(front, `from the front, ${sideways}`).not.toBeNull();
      expect(isPainted(front!.color, CLAM.nacre), `from the front, ${sideways}`).toBe(true);
      const behind = seenFrom(open, target.clone().add(new THREE.Vector3(0, 0.5, -2)), target);
      expect(behind, `from behind, ${sideways}`).not.toBeNull();
      expect(isPainted(behind!.color, CLAM.shell, CLAM.rib), `from behind, ${sideways}`).toBe(true);
    }
    // Its inside lies within its back all over, as the inside of a shell must: looking at any part of it
    // from behind, the ribbed back comes first. In the middle of the shell there is a good gap between them.
    const backwards = new THREE.Vector3(0, Math.cos(CLAM.open), -Math.sin(CLAM.open));
    const lining = facings(painted(job.after, CLAM.nacre));
    expect(lining.length).toBeGreaterThan(40);
    let deepest = 0;
    for (const { middle } of lining) {
      const seen = seenFrom(open, middle.clone().addScaledVector(backwards, 2), middle);
      expect(seen, `behind ${middle.toArray()}`).not.toBeNull();
      expect(isPainted(seen!.color, CLAM.shell, CLAM.rib), `behind ${middle.toArray()}`).toBe(true);
      expect(seen!.distance, `behind ${middle.toArray()}`).toBeLessThan(2 + 1e-6);
      deepest = Math.max(deepest, 2 - seen!.distance);
    }
    expect(deepest).toBeGreaterThan(0.03);
    expect(deepest).toBeLessThan(bulge * 0.6);
    // Its inside faces the front and a little down, where little light falls. It is lit as if it leaned back
    // to the sky, so it shines pearly whichever way the clam is turned to the sun.
    const flat = job.after.index ? job.after.toNonIndexed() : job.after;
    const inside: THREE.Vector3[] = [];
    for (let i = 0; i < flat.attributes.position.count; i++) {
      const color = new THREE.Color().fromBufferAttribute(flat.attributes.color, i);
      if (isPainted(color, CLAM.nacre) && flat.attributes.position.getY(i) > lip + 0.2) inside.push(new THREE.Vector3().fromBufferAttribute(flat.attributes.normal, i));
    }
    expect(inside.length).toBeGreaterThan(0);
    for (const normal of inside) {
      expect(normal.length()).toBeCloseTo(1, 4);
      expect(normal.y).toBeGreaterThan(0.4);
    }
    // Taken together it is still turned to the front, and not the same all over: its hollow shape shows.
    expect(middleOf(inside).z).toBeGreaterThan(0.3);
    expect(Math.max(...inside.map((normal) => normal.x)) - Math.min(...inside.map((normal) => normal.x))).toBeGreaterThan(0.3);
    // Nothing of the shut shell's sleeping face is left.
    expect(painted(job.after, CLAM.eye).some((at) => at.y > lip + bulge)).toBe(false);
  });

  it("keep a round pearl in each place's own colour on a soft pink cushion, in the middle of the open shell", () => {
    expect(pearl.length).toBeGreaterThan(0);
    for (const { tint, color } of pearl) {
      expect(tint).toBe(1);
      expect(isPainted(color, "#ffffff")).toBe(true);
    }
    // Round as a ball, big enough to spot from across a clearing, and still a pearl: far smaller than its clam.
    for (const { at } of pearl) expect(at.distanceTo(pearlMiddle)).toBeGreaterThan(pearlRadius * 0.98);
    expect(pearlRadius).toBeGreaterThan(0.13);
    expect(pearlRadius).toBeLessThan(0.2);
    expect(Math.abs(pearlMiddle.x)).toBeLessThan(1e-6);
    expect(Math.abs(pearlMiddle.z)).toBeLessThan(0.12);
    // It nestles in the cushion with more than half of it showing.
    const cushion = painted(job.after, CLAM.cushion);
    expect(cushion.length).toBeGreaterThan(0);
    const cushionTop = Math.max(...cushion.map((at) => at.y));
    expect(pearlMiddle.y - pearlRadius).toBeLessThan(cushionTop);
    expect(pearlMiddle.y).toBeGreaterThan(cushionTop);
    // The cushion fills the middle of the lower half, inside its lip.
    for (const at of cushion) {
      expect(share(at)).toBeLessThan(0.9);
      expect(at.y).toBeGreaterThan(lip - 0.08);
    }
    expect(Math.max(...cushion.map((at) => share(at)))).toBeGreaterThan(0.65);
    // A white glint on its upper side stays white whatever colour the pearl takes.
    const glint = paintedCorners(job.after, "#ffffff").filter(({ tint }) => tint === 0).map(({ at }) => at);
    expect(glint.length).toBeGreaterThan(0);
    for (const at of glint) {
      expect(at.y).toBeGreaterThan(pearlMiddle.y);
      expect(at.distanceTo(pearlMiddle)).toBeLessThan(pearlRadius * 1.15);
    }
    expect(Math.max(...glint.map((at) => at.distanceTo(pearlMiddle)))).toBeGreaterThan(pearlRadius);
    // The sparkle of helping rises from the pearl.
    expect(Math.abs(job.focus - pearlMiddle.y)).toBeLessThan(0.1);
  });

  it("let nothing hang over the pearl, so it shines from all round", () => {
    for (const { at, tint, color } of corners(job.after)) {
      if (tint > 0 || at.y < pearlMiddle.y || isPainted(color, "#ffffff")) continue;
      expect(Math.hypot(at.x - pearlMiddle.x, at.z - pearlMiddle.z)).toBeGreaterThan(pearlRadius);
    }
    // From straight above, from the front and from either side, it is the pearl (or the glint on it) that a child sees.
    for (const from of [new THREE.Vector3(0, 3, 0), new THREE.Vector3(0, 1.5, 3), new THREE.Vector3(3, 1.5, 0), new THREE.Vector3(-3, 1.5, 0)]) {
      const seen = seenFrom(open, pearlMiddle.clone().add(from), pearlMiddle);
      expect(seen).not.toBeNull();
      expect(isPainted(seen!.color, "#ffffff")).toBe(true);
      expect(seen!.at.distanceTo(pearlMiddle)).toBeLessThan(pearlRadius * 1.15);
    }
  });

  it("leave no hole into the sand: inside the lower half there is a pearly floor, before the cushion comes and after", () => {
    const floor = corners(job.base);
    for (let ix = -4; ix <= 4; ix++) {
      for (let iz = -4; iz <= 4; iz++) {
        const spot = { x: (ix / 4) * halfWidth, z: (iz / 4) * halfDepth };
        if (share(spot) > 0.8) continue;
        const above = new THREE.Vector3(spot.x, 3, spot.z);
        const below = new THREE.Vector3(spot.x, 0, spot.z);
        // With nothing on it (for the blink between asleep and awake), the floor itself shows...
        const bare = seenFrom(floor, above, below);
        expect(bare, `over ${spot.x}, ${spot.z}`).not.toBeNull();
        expect(isPainted(bare!.color, CLAM.nacre), `over ${spot.x}, ${spot.z}`).toBe(true);
        expect(bare!.at.y).toBeLessThanOrEqual(lip + 1e-6);
        expect(bare!.at.y).toBeGreaterThan(lip - 0.12);
        // ...and once awake, whatever a child sees there lies in the shell, not under it.
        const awake = seenFrom(open, above, below);
        expect(awake, `over ${spot.x}, ${spot.z}`).not.toBeNull();
        expect(awake!.at.y).toBeGreaterThan(lip - 0.12);
      }
    }
  });

  it("open their eyes and smile: two round eyes at the front of the cushion, looking ahead and a little up", () => {
    const whites = painted(job.after, CLAM.eyeWhite);
    const darks = painted(job.after, CLAM.eye);
    expect(whites.length).toBeGreaterThan(0);
    expect(darks.length).toBeGreaterThan(0);
    for (const side of [-1, 1]) {
      const white = whites.filter((at) => at.x * side > 0);
      const dark = darks.filter((at) => at.x * side > 0);
      expect(white.length).toBe(whites.length / 2);
      expect(dark.length).toBe(darks.length / 2);
      const box = new THREE.Box3().setFromPoints(white);
      const middle = box.getCenter(new THREE.Vector3());
      const size = box.getSize(new THREE.Vector3());
      // Round, and big enough to see from Milo's side.
      expect(size.x).toBeGreaterThan(0.14);
      expect(size.x).toBeLessThan(0.24);
      expect(Math.abs(size.y - size.x)).toBeLessThan(0.02);
      expect(Math.abs(size.z - size.x)).toBeLessThan(0.02);
      // In front of the pearl and clear of it, above the lip of the shell.
      expect(middle.z).toBeGreaterThan(pearlMiddle.z + pearlRadius * 0.5);
      expect(middle.distanceTo(pearlMiddle)).toBeGreaterThan(pearlRadius + size.x / 2);
      expect(middle.y).toBeGreaterThan(lip + 0.05);
      expect(share(middle)).toBeLessThan(0.8);
      // The dark of the eye is on its front, a little above its middle: it looks ahead and up at Milo.
      const look = middleOf(dark).sub(middle);
      expect(look.z).toBeGreaterThan(size.x * 0.25);
      expect(look.y).toBeGreaterThan(0);
      expect(Math.abs(look.x)).toBeLessThan(size.x * 0.15);
      // A child standing in front, looking down, sees the dark of each eye.
      const target = middleOf(dark);
      const seen = seenFrom(open, target.clone().add(new THREE.Vector3(0, 1.2, 2)), target);
      expect(seen).not.toBeNull();
      expect(isPainted(seen!.color, CLAM.eye)).toBe(true);
    }
    // A smile between the eyes and below them: its corners turn up.
    const smile = painted(job.after, CLAM.smile);
    expect(smile.length).toBeGreaterThan(0);
    const mouth = new THREE.Box3().setFromPoints(smile);
    const eyes = new THREE.Box3().setFromPoints(whites);
    // In the middle, to within half a hair.
    expect(mouth.min.x).toBeCloseTo(-mouth.max.x, 3);
    expect(mouth.max.x - mouth.min.x).toBeGreaterThan(0.1);
    expect(mouth.max.x).toBeLessThan(eyes.max.x);
    expect(mouth.getCenter(new THREE.Vector3()).z).toBeGreaterThan(eyes.getCenter(new THREE.Vector3()).z);
    expect(mouth.max.y).toBeLessThan(eyes.getCenter(new THREE.Vector3()).y);
    const corners_ = smile.filter((at) => Math.abs(at.x) > mouth.max.x * 0.8);
    const dip = smile.filter((at) => Math.abs(at.x) < mouth.max.x * 0.2);
    expect(middleOf(dip).z).toBeGreaterThan(middleOf(corners_).z + 0.01);
    const seen = seenFrom(open, middleOf(dip).add(new THREE.Vector3(0, 1.2, 2)), middleOf(dip));
    expect(seen).not.toBeNull();
    expect(isPainted(seen!.color, CLAM.smile)).toBe(true);
    // Asleep, it has neither open eyes nor a smile.
    expect(painted(job.before, CLAM.eyeWhite, CLAM.smile)).toEqual([]);
  });

  it("stop Milo at the shell: no wider than it is, and no higher than its back when shut", () => {
    expect(solid).not.toBeNull();
    expect(solid.radius).toBeLessThanOrEqual(Math.min(halfWidth, halfDepth));
    expect(solid.radius).toBeGreaterThanOrEqual(0.4);
    expect(solid.height).toBeGreaterThanOrEqual(lip);
    expect(solid.height).toBeLessThanOrEqual(lip + bulge);
  });

  it("keep still on the sea bed, and only the pearl takes a colour", () => {
    for (const geometry of [job.base, job.before, job.after]) {
      for (const { sway } of corners(geometry)) expect(sway).toBe(0);
    }
    expect(corners(job.base).filter(({ tint }) => tint > 0)).toEqual([]);
    expect(corners(job.before).filter(({ tint }) => tint > 0)).toEqual([]);
  });
});

describe("the kites of the mountain", () => {
  const job = buildJobModels("fly");
  const solid = JOB_SOLIDS.fly!;
  const knot = new THREE.Vector3(0, KITE_LINE.knot, 0);
  /** Where the line ends and the kite is tied on, with the breeze along +z. */
  const end = new THREE.Vector3(0, KITE_LINE.knot + Math.sin(KITE_LINE.rise) * KITE_LINE.length, Math.cos(KITE_LINE.rise) * KITE_LINE.length);
  const sail = (geometry: THREE.BufferGeometry) => paintedCorners(geometry, KITE.sail, KITE.white);
  const isLine = (color: THREE.Color) => isPainted(color, KITE.line);
  const nearest = (points: readonly THREE.Vector3[], to: THREE.Vector3) => Math.min(...points.map((p) => p.distanceTo(to)));
  /** How much of a set of triangles there is, by area. */
  const area = (points: readonly THREE.Vector3[]) => {
    let total = 0;
    for (let i = 0; i + 2 < points.length; i += 3) {
      total += new THREE.Vector3().subVectors(points[i + 1], points[i]).cross(new THREE.Vector3().subVectors(points[i + 2], points[i])).length() / 2;
    }
    return total;
  };

  it("tie each kite to a little peg Milo bumps into, with its line wound round the peg just under the knot", () => {
    const peg = bounds(job.base);
    expect(peg.max.y).toBeGreaterThan(KITE_LINE.knot + 0.1);
    expect(peg.max.y).toBeLessThan(0.6);
    expect(solid.radius).toBeLessThanOrEqual(0.12);
    expect(solid.height).toBeLessThanOrEqual(peg.max.y);
    const wound = painted(job.base, KITE.line);
    expect(wound.length).toBeGreaterThan(0);
    for (const corner of wound) {
      expect(out(corner)).toBeLessThan(0.12);
      expect(corner.y).toBeLessThanOrEqual(KITE_LINE.knot + 0.005);
      expect(corner.y).toBeGreaterThan(KITE_LINE.knot - 0.15);
    }
  });

  it("lay each kite face up in the grass beside its peg before Milo helps, its nose downwind and its line tied on", () => {
    const lying = sail(job.before).map(({ at }) => at);
    expect(lying.length).toBeGreaterThan(0);
    for (const corner of lying) {
      expect(corner.y).toBeGreaterThan(0);
      expect(corner.y).toBeLessThan(0.12);
    }
    // Clear of the peg, and its nose, the corner furthest out, is downwind.
    expect(Math.min(...lying.map(out))).toBeGreaterThan(0.12);
    const nose = lying.reduce((far, corner) => (corner.z > far.z ? corner : far));
    expect(nose.z).toBeGreaterThan(0.7);
    // Its face is drawn up, where the camera sees it.
    expect(facings(lying).some(({ facing }) => facing.y > 0.99)).toBe(true);
    // The line runs from the knot down to the kite.
    const line = painted(job.before, KITE.line);
    expect(nearest(line, knot)).toBeLessThan(KITE.lineRadius * 2);
    expect(nearest(line, middleOf(lying))).toBeLessThan(0.15);
  });

  it("fly each kite high over Milo's head once tossed, out downwind of its peg, on a line from the knot", () => {
    const line = painted(job.after, KITE.line);
    expect(nearest(line, knot)).toBeLessThan(KITE.lineRadius * 2);
    expect(nearest(line, end)).toBeLessThan(KITE.lineRadius * 2);
    // Everything but the line is up in the sky, downwind: well over the head of Milo and of every friend.
    const flying = corners(job.after).filter(({ color }) => !isLine(color));
    expect(flying.length).toBeGreaterThan(0);
    for (const { at } of flying) {
      expect(at.y).toBeGreaterThan(2.3);
      expect(at.z).toBeGreaterThan(2);
    }
    // All that comes down to the place is the line, as thin as a line.
    for (const { at, color } of corners(job.after).filter(({ at }) => at.y < 1.25)) {
      expect(isLine(color)).toBe(true);
      expect(out(at)).toBeLessThan(1.2);
    }
    expect(KITE.lineRadius).toBeLessThanOrEqual(0.02);
  });

  it("let its line sag a little under its own weight, and come straight off the knot and into the kite", () => {
    const chord = new THREE.Vector3().subVectors(end, knot);
    const length = chord.length();
    const along = chord.clone().normalize();
    // Square to the line, in the upright plane through it, pointing down.
    const down = new THREE.Vector3(0, -along.z, along.y);
    const sagAt = (from: number, to: number) =>
      Math.max(
        ...painted(job.after, KITE.line)
          .map((corner) => corner.clone().sub(knot))
          .filter((offset) => offset.dot(along) / length > from && offset.dot(along) / length < to)
          .map((offset) => offset.dot(down)),
      );
    const middle = sagAt(0.45, 0.55);
    expect(middle).toBeGreaterThan(0.08 + KITE.lineRadius);
    expect(middle).toBeLessThan(0.45);
    expect(sagAt(-0.1, 0.03)).toBeLessThan(0.05);
    expect(sagAt(0.97, 1.1)).toBeLessThan(0.05);
  });

  it("turn its sail's face down towards its peg, where Milo stands, with two panels in its place's colour and two white", () => {
    const coloured = paintedCorners(job.after, KITE.sail);
    const white = painted(job.after, KITE.white);
    for (const { tint } of coloured) expect(tint).toBe(1);
    const centre = middleOf(white);
    const towardsPeg = knot.clone().sub(centre).normalize();
    for (const panel of [coloured.map(({ at }) => at), white]) {
      expect(facings(panel).some(({ facing }) => facing.dot(towardsPeg) > 0.9)).toBe(true);
    }
    // As much of one colour as the other, and big enough to see from across a meadow: as tall as Milo.
    const ratio = area(coloured.map(({ at }) => at)) / area(white);
    expect(ratio).toBeGreaterThan(0.75);
    expect(ratio).toBeLessThan(1.33);
    const size = new THREE.Box3().setFromPoints([...coloured.map(({ at }) => at), ...white]).getSize(new THREE.Vector3());
    expect(Math.hypot(size.y, size.z)).toBeGreaterThan(1);
    expect(size.x).toBeGreaterThan(0.75);
    // Edged and crossed with spars, so its shape shows against the sky.
    expect(painted(job.after, KITE.spar).length).toBeGreaterThan(0);
    expect(painted(job.before, KITE.spar).length).toBeGreaterThan(0);
  });

  it("trail a tail with bows from the bottom of the sail, down and away downwind", () => {
    const tail = painted(job.after, KITE.tail);
    const bows = painted(job.after, ...KITE.bows);
    expect(tail.length).toBeGreaterThan(0);
    expect(bows.length).toBeGreaterThan(0);
    const bottom = sail(job.after).reduce((low, corner) => (corner.at.y < low.at.y ? corner : low)).at;
    expect(nearest(tail, bottom)).toBeLessThan(0.06);
    const far = tail.reduce((most, corner) => (corner.distanceTo(bottom) > most.distanceTo(bottom) ? corner : most));
    expect(far.z).toBeGreaterThan(bottom.z + 0.5);
    expect(far.y).toBeLessThan(bottom.y - 0.4);
    // Every bow is tied on the tail.
    for (const bow of bows) expect(nearest(tail, bow)).toBeLessThan(0.16);
    // A tail lies in the grass too, before.
    expect(painted(job.before, KITE.tail).length).toBeGreaterThan(0);
  });

  it("drift a little in the breeze once flying, the end of its tail most of all, while its line stays tied to the peg", () => {
    // The line swings round its knot: not at all there, more and more along it, and as far as the kite where it meets it.
    const chord = new THREE.Vector3().subVectors(end, knot);
    const line = paintedCorners(job.after, KITE.line)
      .map(({ at, sway }) => ({ share: at.clone().sub(knot).dot(chord) / chord.lengthSq(), sway }))
      .sort((a, b) => a.share - b.share);
    for (const { share, sway } of line) {
      if (share < 0.02) expect(sway).toBeLessThan(0.01);
      if (share > 0.99) expect(Math.abs(sway - KITE.drift)).toBeLessThan(0.01);
    }
    for (let i = 1; i < line.length; i++) expect(line[i].sway).toBeGreaterThanOrEqual(line[i - 1].sway - 0.005);
    for (const { sway } of sail(job.after)) expect(sway).toBeCloseTo(KITE.drift, 6);
    for (const { sway } of paintedCorners(job.after, KITE.spar)) expect(sway).toBeCloseTo(KITE.drift, 6);
    const tail = paintedCorners(job.after, KITE.tail);
    const bottom = sail(job.after).reduce((low, corner) => (corner.at.y < low.at.y ? corner : low)).at;
    const byDistance = [...tail].sort((a, b) => a.at.distanceTo(bottom) - b.at.distanceTo(bottom));
    expect(byDistance[0].sway).toBeLessThan(KITE.drift + 0.05);
    expect(byDistance[byDistance.length - 1].sway).toBeCloseTo(KITE.drift + KITE.flutter, 2);
    for (let i = 1; i < byDistance.length; i++) expect(byDistance[i].sway).toBeGreaterThanOrEqual(byDistance[i - 1].sway - 0.02);
    // Waiting in the grass, nothing moves.
    for (const geometry of [job.base, job.before]) for (const { sway } of corners(geometry)) expect(sway).toBe(0);
  });

  it("stay in view of Milo's camera when he stands by the peg to toss it, whichever side he comes from, on a wide screen", () => {
    const camera = new THREE.PerspectiveCamera(CAMERA.fov, 16 / 9, 0.1, 200);
    const flying = corners(job.after).map(({ at }) => at);
    for (const reach of [1, JOB_REACH]) {
      for (let k = 0; k < 8; k++) {
        const from = (k / 8) * Math.PI * 2;
        const milo = new THREE.Vector3(Math.sin(from) * reach, 0, Math.cos(from) * reach);
        // He faces the peg, and his camera is behind him, looking the way he faces.
        const facing = from + Math.PI;
        const target = milo.clone().add(new THREE.Vector3(0, CAMERA.targetHeight, 0));
        const flat = Math.cos(CAMERA.pitch) * CAMERA.distance;
        camera.position.set(target.x - Math.sin(facing) * flat, target.y + Math.sin(CAMERA.pitch) * CAMERA.distance, target.z - Math.cos(facing) * flat);
        camera.lookAt(target);
        camera.updateMatrixWorld();
        for (const corner of flying) {
          const seen = corner.clone().project(camera);
          const where = `from ${((from * 180) / Math.PI).toFixed(0)} degrees, ${reach} away`;
          expect(Math.abs(seen.x), where).toBeLessThan(1);
          expect(Math.abs(seen.y), where).toBeLessThan(1);
          expect(seen.z, where).toBeLessThan(1);
        }
      }
    }
  });

  it("never dip into the grass on its way up from the toss", () => {
    const kite = new THREE.Object3D();
    const flying = corners(job.after).map(({ at }) => at);
    for (let k = 0; k <= 40; k++) {
      placeKite(kite, { x: 0, y: 0, z: 0 }, 0, (k / 40) * KITE_RISE.climb);
      kite.updateMatrix();
      const lowest = Math.min(...flying.map((corner) => corner.clone().applyMatrix4(kite.matrix).y));
      expect(lowest, `at ${((k / 40) * KITE_RISE.climb).toFixed(2)} s`).toBeGreaterThan(0.02);
    }
  });
});

describe("the race flags of the canyon", () => {
  const job = buildJobModels("raise");
  const solid = JOB_SOLIDS.raise!;
  const { hoist, fly, across, up } = RACE_FLAG;
  const square = fly / across;
  const bottom = FLAG_HOIST.high - hoist / 2;
  const cloth = (geometry: THREE.BufferGeometry) => paintedCorners(geometry, RACE_FLAG.check, RACE_FLAG.white);
  /** The flag as it flies, in triangles: which square of it each is, whether that square is of the place's colour, and which side it shows. */
  const squares = () => {
    const all = cloth(job.after);
    const found: { column: number; row: number; coloured: boolean; side: number }[] = [];
    for (let i = 0; i + 2 < all.length; i += 3) {
      const three = all.slice(i, i + 3);
      const middle = middleOf(three.map(({ at }) => at));
      const [a, b, c] = three.map(({ at }) => at);
      const facing = new THREE.Vector3().subVectors(b, a).cross(new THREE.Vector3().subVectors(c, a));
      // Every triangle is all of one square: one paint, and all or none of it takes the place's colour.
      expect(new Set(three.map(({ tint }) => tint)).size).toBe(1);
      expect(three.every(({ color }) => isPainted(color, RACE_FLAG.check)) || three.every(({ color }) => isPainted(color, RACE_FLAG.white))).toBe(true);
      found.push({ column: Math.floor(middle.z / square), row: Math.floor((middle.y - bottom) / square), coloured: three[0].tint === 1, side: Math.sign(facing.x) });
    }
    return found;
  };

  it("stand each flag's pole on an old tyre, tall enough to see from the road, with a ball on top", () => {
    const pole = bounds(job.base);
    expect(pole.max.y).toBeGreaterThan(2.8);
    expect(pole.max.y).toBeLessThan(3.4);
    expect(RACE_FLAG.height).toBeGreaterThan(FLAG_HOIST.high + hoist / 2);
    // The foot: an old tyre lying round the pole, about as wide as the round that stops a kart there.
    const tyre = painted(job.base, RACE_FLAG.tyre);
    expect(tyre.length).toBeGreaterThan(0);
    expect(Math.max(...tyre.map(out))).toBeGreaterThan(0.26);
    expect(Math.max(...tyre.map(out))).toBeLessThan(0.4);
    expect(Math.max(...tyre.map((corner) => corner.y))).toBeLessThan(0.3);
    expect(pole.min.y).toBeLessThan(-0.02);
    // The pole itself is thin, and is all that stops Milo, with the middle of its foot.
    const shaft = corners(job.base).filter(({ at }) => at.y > 0.5 && at.y < RACE_FLAG.height - 0.05);
    expect(shaft.length).toBeGreaterThan(0);
    expect(Math.max(...shaft.map(({ at }) => out(at)))).toBeLessThan(0.06);
    expect(solid.radius).toBeGreaterThanOrEqual(0.1);
    expect(solid.radius).toBeLessThanOrEqual(0.2);
    // The ball sits on the very top, over where the flag flies.
    const ball = painted(job.base, RACE_FLAG.ball);
    expect(ball.length).toBeGreaterThan(0);
    expect(Math.min(...ball.map((corner) => corner.y))).toBeGreaterThan(FLAG_HOIST.high + hoist / 2);
    expect(Math.max(...ball.map((corner) => corner.y))).toBeCloseTo(pole.max.y, 6);
    expect(Math.max(...ball.map(out))).toBeLessThan(0.12);
  });

  it("paint each pole white from the concrete to the ball, with a red band above the tyre and another just under the flag, in a dark old tyre", () => {
    const all = corners(job.base);
    const light = (color: THREE.Color) => color.r + color.g + color.b > 2.5;
    const red = (color: THREE.Color) => color.r > 0.5 && color.g < 0.2 && color.b < 0.2;
    // The thin part: every triangle close to the pole's middle line, with how low and how high it reaches.
    const thin: { low: number; high: number; color: THREE.Color }[] = [];
    for (let i = 0; i + 2 < all.length; i += 3) {
      const three = all.slice(i, i + 3);
      if (three.some(({ at }) => out(at) > 0.06)) continue;
      thin.push({ low: Math.min(...three.map(({ at }) => at.y)), high: Math.max(...three.map(({ at }) => at.y)), color: three[0].color });
    }
    // There is white pole at every height, from the concrete up to the ball.
    for (let k = 0; k <= 27; k++) {
      const height = 0.2 + k * 0.1;
      expect(thin.some(({ low, high, color }) => low <= height && high >= height && light(color)), `${height.toFixed(1)} m up`).toBe(true);
    }
    // Two red bands: one just above the tyre, one just under the flag as it flies.
    const bands = thin.filter(({ color }) => red(color)).map(({ low, high }) => (low + high) / 2);
    expect(bands.some((middle) => middle > 0.2 && middle < 0.5)).toBe(true);
    expect(bands.some((middle) => middle > bottom - 0.3 && middle < bottom)).toBe(true);
    // The old tyre is dark rubber, and pale concrete fills it nearly to its top.
    const tyre = all.filter(({ at }) => out(at) > 0.2 && at.y < 0.3);
    expect(tyre.length).toBeGreaterThan(0);
    for (const { color } of tyre) expect(color.r + color.g + color.b).toBeLessThan(0.4);
    const concrete = painted(job.base, RACE_FLAG.concrete);
    expect(concrete.length).toBeGreaterThan(0);
    expect(Math.max(...concrete.map((corner) => corner.y))).toBeGreaterThan(0.1);
    expect(Math.max(...concrete.map(out))).toBeGreaterThan(0.14);
  });

  it("fly each flag from the top of its pole once raised: its edge along the pole, under the ball, the rest streaming out along +z", () => {
    const flying = cloth(job.after).map(({ at }) => at);
    expect(flying.length).toBeGreaterThan(0);
    // All of the after model is the flag: the pole is there all along.
    expect(flying).toHaveLength(corners(job.after).length);
    const box = new THREE.Box3().setFromPoints(flying);
    expect(box.min.z).toBeCloseTo(0, 6);
    expect(box.max.z).toBeCloseTo(fly, 6);
    expect(box.min.y).toBeCloseTo(bottom, 6);
    expect(box.max.y).toBeCloseTo(bottom + hoist, 6);
    // The edge along the pole is on the pole, from the bottom corner of the flag to the top one.
    const edge = flying.filter((corner) => corner.z < 1e-6);
    expect(edge.length).toBeGreaterThan(0);
    for (const corner of edge) expect(Math.abs(corner.x)).toBeLessThan(1e-6);
    expect(Math.min(...edge.map((corner) => corner.y))).toBeCloseTo(bottom, 6);
    expect(Math.max(...edge.map((corner) => corner.y))).toBeCloseTo(bottom + hoist, 6);
    // It is longer than it is tall, and big enough to see from a kart.
    expect(fly).toBeGreaterThan(hoist);
    expect(fly).toBeGreaterThan(1);
    expect(fly).toBeLessThan(1.3);
  });

  it("make each flag a chequered race flag: squares of its place's colour and of white by turns, along it and up it, on both sides", () => {
    expect(square).toBeCloseTo(hoist / up, 9);
    const found = squares();
    for (const side of [1, -1]) {
      const seen = new Map<string, boolean>();
      for (const part of found.filter((one) => one.side === side)) {
        const key = `${part.column} ${part.row}`;
        if (seen.has(key)) expect(seen.get(key), key).toBe(part.coloured);
        seen.set(key, part.coloured);
      }
      // Every square is there, and neighbours are never alike.
      expect(seen.size).toBe(across * up);
      for (let column = 0; column < across; column++) {
        for (let row = 0; row < up; row++) {
          expect(seen.has(`${column} ${row}`), `${column} ${row}`).toBe(true);
          expect(seen.get(`${column} ${row}`), `${column} ${row}`).toBe((column + row) % 2 === 0);
        }
      }
    }
    // The same square is the same colour from either side.
    expect(found.filter((one) => one.side === 0)).toHaveLength(0);
  });

  it("paint its coloured squares pure white, so its place's colour shows true, and the rest white as a kerb", () => {
    const all = corners(job.after);
    expect(all.length).toBeGreaterThan(0);
    for (const { color, tint } of all) {
      for (const channel of [color.r, color.g, color.b]) {
        if (tint === 1) expect(channel).toBeCloseTo(1, 5);
        else expect(channel).toBeGreaterThan(0.85);
      }
    }
  });

  it("bend each chequer along the flag at least once, so the folds of the cloth are round", () => {
    const along = new Set(corners(job.after).map(({ at }) => at.z.toFixed(4)));
    expect(along.size).toBeGreaterThanOrEqual(2 * across + 1);
  });

  it("light each side of a flag the way that side faces, as cloth in the sun is", () => {
    const flat = job.after.index ? job.after.toNonIndexed() : job.after;
    const positions = flat.attributes.position;
    const normals = flat.attributes.normal;
    const [a, b, c, normal] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
    expect(positions.count).toBeGreaterThan(0);
    for (let i = 0; i + 2 < positions.count; i += 3) {
      a.fromBufferAttribute(positions, i);
      b.fromBufferAttribute(positions, i + 1);
      c.fromBufferAttribute(positions, i + 2);
      const facing = b.clone().sub(a).cross(c.clone().sub(a));
      for (let k = 0; k < 3; k++) expect(normal.fromBufferAttribute(normals, i + k).dot(facing), `triangle ${i / 3}`).toBeGreaterThan(0);
    }
  });

  it("takes the colour of its place in its coloured squares only, before and after, and nowhere on its pole", () => {
    for (const geometry of [job.before, job.after]) {
      const all = cloth(geometry);
      expect(all.some(({ tint }) => tint === 1)).toBe(true);
      for (const { color, tint } of all) expect(tint).toBe(isPainted(color, RACE_FLAG.check) ? 1 : 0);
    }
    for (const { tint } of corners(job.base)) expect(tint).toBe(0);
  });

  it("ripples like cloth in the wind, more and more towards its free end, and flutters there while its edge stays on the pole", () => {
    const flying = corners(job.after);
    const folds = (from: number, to: number) => Math.max(...flying.filter(({ at }) => at.z >= from * fly - 1e-6 && at.z <= to * fly + 1e-6).map(({ at }) => Math.abs(at.x)));
    expect(folds(0, 0)).toBeLessThan(1e-6);
    expect(folds(0.5, 1)).toBeGreaterThan(0.02);
    expect(folds(0, 1)).toBeLessThanOrEqual(RACE_FLAG.ripple + 1e-6);
    // It folds to both sides.
    expect(Math.min(...flying.map(({ at }) => at.x))).toBeLessThan(-0.01);
    expect(Math.max(...flying.map(({ at }) => at.x))).toBeGreaterThan(0.01);
    // The breeze moves it: not at all at the pole, most at its free end.
    for (const { at, sway } of flying) {
      expect(sway).toBeCloseTo(RACE_FLAG.flutter * (at.z / fly), 5);
    }
    expect(RACE_FLAG.flutter).toBeGreaterThan(0.05);
    expect(RACE_FLAG.flutter).toBeLessThan(0.3);
    // The pole stands still, and so does a flag that has slid down: there is no wind at the foot of the pole.
    for (const geometry of [job.base, job.before]) for (const { sway } of corners(geometry)) expect(sway).toBe(0);
  });

  it("hang each flag low on its pole before Milo helps, limp and half furled: just where it will start its climb", () => {
    const limp = cloth(job.before).map(({ at }) => at);
    const flying = cloth(job.after).map(({ at }) => at);
    expect(limp).toHaveLength(corners(job.before).length);
    expect(limp).toHaveLength(flying.length);
    // Corner for corner, it is the flying flag as it is drawn the moment Milo takes hold of it.
    const start = flagMatrix(new THREE.Matrix4(), { x: 0, y: 0, z: 0 }, 0, 0);
    flying.forEach((corner, i) => expect(limp[i].distanceTo(corner.clone().applyMatrix4(start))).toBeLessThan(1e-5));
    const box = new THREE.Box3().setFromPoints(limp);
    // Low enough to reach, clear of the sand and the tyre, and close to the pole.
    expect(box.max.y).toBeCloseTo(FLAG_HOIST.low + hoist / 2, 5);
    expect(box.max.y).toBeLessThan(1.65);
    expect(box.min.y).toBeGreaterThan(0.3);
    expect(Math.max(...limp.map(out))).toBeLessThan(fly * 0.7);
    // And open enough to be seen to be a flag from across the road.
    expect(Math.max(...limp.map(out))).toBeGreaterThan(0.6);
    expect(box.min.z).toBeGreaterThan(-1e-6);
    // The sparkle when Milo helps is where the flag is then.
    expect(job.focus).toBeGreaterThan(box.min.y);
    expect(job.focus).toBeLessThan(box.max.y);
  });

  it("never touches the sand or stretches its cloth on its way up", () => {
    const flying = cloth(job.after).map(({ at }) => at);
    const matrix = new THREE.Matrix4();
    for (let k = 0; k <= 40; k++) {
      const age = (k / 40) * FLAG_RISE.climb;
      flagMatrix(matrix, { x: 0, y: 0, z: 0 }, 0, age);
      const now = flying.map((corner) => corner.clone().applyMatrix4(matrix));
      expect(Math.min(...now.map((corner) => corner.y)), `at ${age.toFixed(2)} s`).toBeGreaterThan(0.3);
      expect(Math.max(...now.map((corner) => corner.y)), `at ${age.toFixed(2)} s`).toBeLessThan(RACE_FLAG.height);
    }
  });

  it("stay in view of Milo's camera when he stands by the pole to raise it, whichever side he comes from, on a wide screen", () => {
    const camera = new THREE.PerspectiveCamera(CAMERA.fov, 16 / 9, 0.1, 200);
    const seenThings = [...corners(job.after), ...corners(job.base)].map(({ at }) => at);
    for (const reach of [1, JOB_REACH]) {
      for (let k = 0; k < 8; k++) {
        const from = (k / 8) * Math.PI * 2;
        const milo = new THREE.Vector3(Math.sin(from) * reach, 0, Math.cos(from) * reach);
        // He faces the pole, and his camera is behind him, looking the way he faces.
        const facing = from + Math.PI;
        const target = milo.clone().add(new THREE.Vector3(0, CAMERA.targetHeight, 0));
        const flat = Math.cos(CAMERA.pitch) * CAMERA.distance;
        camera.position.set(target.x - Math.sin(facing) * flat, target.y + Math.sin(CAMERA.pitch) * CAMERA.distance, target.z - Math.cos(facing) * flat);
        camera.lookAt(target);
        camera.updateMatrixWorld();
        for (const corner of seenThings) {
          const seen = corner.clone().project(camera);
          const where = `from ${((from * 180) / Math.PI).toFixed(0)} degrees, ${reach} away`;
          expect(Math.abs(seen.x), where).toBeLessThan(1);
          expect(Math.abs(seen.y), where).toBeLessThan(1);
          expect(seen.z, where).toBeLessThan(1);
        }
      }
    }
  });
});

describe("which way each place of a helping job is turned, and the colour it takes", () => {
  /** How far apart two turns are, the short way round. */
  const between = (a: number, b: number) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

  it("turns every place the way its world's breeze blows, where there is one", () => {
    for (const id of ["peaks", "canyon"] as const) {
      const job = getWorld(id).job;
      expect(job.breeze, id).toBeDefined();
      job.spots.forEach((_, i) => expect(placeTurn(job, i), id).toBe(job.breeze));
    }
  });

  it("hangs each race flag that waits with its flat side to where Milo comes from, and turns everything else that waits the way its place is turned", () => {
    const { job, spawn } = getWorld("canyon");
    job.spots.forEach((spot, i) => {
      const way = Math.atan2(spawn.x - spot.x, spawn.z - spot.z);
      expect(Math.abs(Math.sin(waitingTurn(job, i) - way)), spot.id).toBeGreaterThan(0.9);
    });
    for (const id of WORLD_IDS) if (id !== "canyon") getWorld(id).job.spots.forEach((_, i) => expect(waitingTurn(getWorld(id).job, i), id).toBe(placeTurn(getWorld(id).job, i)));
  });

  it("flies no race flag in a colour that is lost against the sand", () => {
    const colours = [0, 1, 2, 3, 4, 5].map((i) => placeColour(i, "raise"));
    expect(new Set(colours).size).toBe(6);
    const [a, b] = [new THREE.Color(), new THREE.Color()];
    for (const colour of colours) for (const sand of [CANYON_GROUND.sand, CANYON_GROUND.sandLight, CANYON_GROUND.sandDeep]) {
      a.set(colour).convertLinearToSRGB();
      b.set(sand).convertLinearToSRGB();
      expect(Math.hypot(a.r - b.r, a.g - b.g, a.b - b.b), `${colour} on ${sand}`).toBeGreaterThan(0.33);
    }
  });

  it("lays each new door of the town pointing straight at the house it is for, along its porch", () => {
    const job = getWorld("town").job;
    expect(job.breeze).toBeUndefined();
    HOUSES.forEach((house, i) => {
      expect(DOORS[i].turn, house.id).toBe(house.yaw);
      expect(placeTurn(job, i), house.id).toBe(house.yaw);
    });
  });

  it("turns each place of every other world its own way, so no two look quite alike", () => {
    for (const id of WORLD_IDS) {
      const job = getWorld(id).job;
      // The pinwheels of the airfield all look to where Milo comes from (see its layout's tests).
      if (job.breeze !== undefined || id === "town" || id === "airfield") continue;
      // A bell of the railway and a net of the harbour look at the way Milo comes instead (see their layouts' tests): from their ends they are posts.
      const turns = job.spots.map((_, i) => placeTurn(job, i)).filter((_, i) => !["railway-bell-3", "harbour-net-floats"].includes(job.spots[i].id));
      expect(turns.length, id).toBeGreaterThanOrEqual(5);
      for (const [i, turn] of turns.entries()) for (const other of turns.slice(i + 1)) expect(between(turn, other), id).toBeGreaterThan(0.5);
    }
  });

  it("gives the six places of a job six colours of their own, from the gems' rainbow", () => {
    const colours = [0, 1, 2, 3, 4, 5].map((i) => placeColour(i));
    expect(new Set(colours).size).toBe(6);
    for (const colour of colours) expect(GEM_RAINBOW).toContain(colour);
  });
});

describe("the new doors of the town", () => {
  const job = buildJobModels("paint");
  const solid = JOB_SOLIDS.paint!;
  const { width, length, thick, rest, knob, tin } = NEW_DOOR;
  /** The height of the door's face, lying on its trestles. */
  const face = rest + thick;
  /** The door: everything drawn over the tops of the trestles. The tin of paint and its brush are all lower down. */
  const door = (geometry: THREE.BufferGeometry) => corners(geometry).filter(({ at }) => at.y > rest - 1e-6);
  const plainly = (geometry: THREE.BufferGeometry, ...colors: string[]) => paintedCorners(geometry, ...colors).filter(({ at }) => at.y > rest - 1e-6);

  it("lay each new door flat on two trestles on its porch, as long as the house's door hole is tall, low enough for Milo to reach over", () => {
    // The door will fill the hole in the house's front wall once it is hung: as long as the hole is tall, and a little narrower.
    expect(length).toBeGreaterThan(HOUSE_SIZE.door.height - 0.1);
    expect(length).toBeLessThan(HOUSE_SIZE.door.height);
    expect(width).toBeLessThan(HOUSE_SIZE.door.half * 2);
    expect(width).toBeGreaterThan(HOUSE_SIZE.door.half * 2 - 0.2);
    // It lies with its back on the trestles, its length along the porch, and its face no higher than Milo's middle.
    for (const geometry of [job.before, job.after]) {
      const slab = new THREE.Box3().setFromPoints(door(geometry).map(({ at }) => at));
      expect(slab.min.y).toBeCloseTo(rest, 6);
      expect(slab.min.x).toBeCloseTo(-width / 2, 2);
      expect(slab.max.x).toBeCloseTo(width / 2, 2);
      expect(slab.min.z).toBeCloseTo(-length / 2, 6);
      expect(slab.max.z).toBeCloseTo(length / 2, 6);
    }
    expect(face).toBeLessThan(PLAYER.centerHeight);
    // Two trestles hold it up, one under each end, their feet on the porch and their beams just under the door.
    const trestles = painted(job.base, NEW_DOOR.trestle);
    expect(trestles.length).toBeGreaterThan(0);
    expect(Math.max(...trestles.map((corner) => corner.y))).toBeCloseTo(rest, 6);
    expect(Math.min(...trestles.map((corner) => corner.y))).toBeGreaterThan(-0.05);
    expect(Math.min(...trestles.map((corner) => corner.y))).toBeLessThan(0.01);
    expect(trestles.some((corner) => corner.z > length / 4)).toBe(true);
    expect(trestles.some((corner) => corner.z < -length / 4)).toBe(true);
    for (const corner of trestles) {
      // The middle is clear under the door, and the door covers the trestles from above.
      expect(Math.abs(corner.z)).toBeGreaterThan(0.3);
      expect(Math.abs(corner.x)).toBeLessThan(width / 2);
      expect(Math.abs(corner.z)).toBeLessThan(length / 2);
    }
  });

  it("lays a bare door on its trestles before and a painted one after, each a colour of its own", () => {
    // Before: bare wood all over, a pale new pine with darker grooves, taking no colour from its place.
    const bare = door(job.before);
    expect(bare.length).toBeGreaterThan(0);
    for (const { color, tint } of bare) {
      expect(tint).toBe(0);
      expect(isPainted(color, NEW_DOOR.bare, NEW_DOOR.grain, NEW_DOOR.brass, NEW_DOOR.hinge)).toBe(true);
    }
    expect(plainly(job.before, NEW_DOOR.bare).length).toBeGreaterThan(0);
    // After: the same door, its wood painted all over in its place's own colour, pure white where it shows true
    // and a light grey in its grooves, so the colour stays bright; its knob and hinges stay brass and steel.
    const coat = door(job.after);
    expect(coat.map(({ at }) => at.toArray())).toEqual(bare.map(({ at }) => at.toArray()));
    for (const { color, tint } of coat) {
      if (isPainted(color, NEW_DOOR.brass, NEW_DOOR.hinge)) expect(tint).toBe(0);
      else {
        expect(tint).toBe(1);
        expect(isPainted(color, NEW_DOOR.coat, NEW_DOOR.groove)).toBe(true);
      }
    }
    expect(new THREE.Color(NEW_DOOR.coat).getHexString()).toBe("ffffff");
    expect((new THREE.Color(NEW_DOOR.groove).r + new THREE.Color(NEW_DOOR.groove).g + new THREE.Color(NEW_DOOR.groove).b) / 3).toBeGreaterThan(0.6);
    // Six doors, six colours.
    expect(new Set([0, 1, 2, 3, 4, 5].map((i) => placeColour(i))).size).toBe(6);
  });

  it("panel each door like a door: four panels in grooves, a knob on one side and two hinges on the other", () => {
    for (const [geometry, groove, wood] of [
      [job.before, NEW_DOOR.grain, NEW_DOOR.bare],
      [job.after, NEW_DOOR.groove, NEW_DOOR.coat],
    ] as const) {
      // The grooves round the four panels lie on the door's face, clear of the stiles and rails between them.
      const grooves = plainly(geometry, groove).map(({ at }) => at);
      expect(grooves.length).toBeGreaterThan(0);
      for (const corner of grooves) {
        expect(Math.abs(corner.y - face)).toBeLessThan(0.01);
        expect(Math.abs(corner.x)).toBeGreaterThan(0.05);
        expect(Math.abs(corner.z - knob.along)).toBeGreaterThan(0.05);
        expect(Math.abs(corner.x)).toBeLessThan(width / 2 - 0.08);
        expect(Math.abs(corner.z)).toBeLessThan(length / 2 - 0.12);
      }
      for (const side of [-1, 1]) {
        expect(grooves.some((corner) => Math.sign(corner.x) === side && corner.z > knob.along)).toBe(true);
        expect(grooves.some((corner) => Math.sign(corner.x) === side && corner.z < knob.along)).toBe(true);
      }
      // The panels stand a little proud of their grooves, and the grooves of the door's face.
      const highest = (corners: readonly THREE.Vector3[]) => Math.max(...corners.map((corner) => corner.y));
      const panels = plainly(geometry, wood)
        .map(({ at }) => at)
        .filter((corner) => corner.y > highest(grooves) + 1e-6);
      for (const side of [-1, 1]) {
        expect(panels.some((corner) => Math.sign(corner.x) === side && corner.z > knob.along)).toBe(true);
        expect(panels.some((corner) => Math.sign(corner.x) === side && corner.z < knob.along)).toBe(true);
      }
      expect(highest(panels) - face).toBeLessThan(0.02);
      expect(highest(grooves) - face).toBeLessThan(0.01);
      // A brass knob stands on the face, on the lock rail, by one long edge.
      const brass = plainly(geometry, NEW_DOOR.brass).map(({ at }) => at);
      expect(brass.length).toBeGreaterThan(0);
      const middle = middleOf(brass);
      expect(middle.x).toBeCloseTo(knob.across, 2);
      expect(middle.z).toBeCloseTo(knob.along, 2);
      expect(knob.across).toBeGreaterThan(width / 2 - 0.12);
      expect(Math.min(...brass.map((corner) => corner.y))).toBeGreaterThanOrEqual(face - 1e-6);
      expect(highest(brass) - face).toBeLessThan(0.1);
      // Two hinges on the other long edge, one towards each end.
      const hinges = plainly(geometry, NEW_DOOR.hinge).map(({ at }) => at);
      expect(hinges.length).toBeGreaterThan(0);
      for (const corner of hinges) expect(corner.x).toBeLessThan(-width / 2 + 0.01);
      expect(hinges.some((corner) => corner.z > length / 4)).toBe(true);
      expect(hinges.some((corner) => corner.z < -length / 4)).toBe(true);
    }
  });

  it("set an open tin of paint on the porch beside each door, its paint the colour the door will be, with a brush across it before and standing in it after", () => {
    // The tin is always there, beside the door, on the side of the knob, with a label in the builders' yellow.
    const can = painted(job.base, tin.colour);
    expect(can.length).toBeGreaterThan(0);
    const box = new THREE.Box3().setFromPoints(can);
    expect(box.min.x).toBeGreaterThan(width / 2);
    expect(box.max.x).toBeLessThan(1);
    expect((box.min.x + box.max.x) / 2).toBeCloseTo(tin.x, 2);
    expect((box.min.z + box.max.z) / 2).toBeCloseTo(tin.z, 2);
    expect(box.max.y).toBeCloseTo(tin.height, 6);
    expect(painted(job.base, tin.label).length).toBeGreaterThan(0);
    for (const geometry of [job.before, job.after]) {
      // The paint fills it nearly to the top, in its place's own colour: the colour the door will be.
      const paint = paintedCorners(geometry, NEW_DOOR.paint).filter(({ at }) => at.y < rest);
      const surface = paint.filter(({ at }) => Math.hypot(at.x - tin.x, at.z - tin.z) < tin.radius);
      expect(surface.length).toBeGreaterThan(0);
      for (const { at, tint } of surface) {
        expect(tint).toBe(1);
        expect(at.y).toBeLessThan(tin.height);
        expect(at.y).toBeGreaterThan(tin.height - 0.04);
      }
    }
    // Before, the brush lies across the top of the open tin, ready; after, it stands in the paint, its handle up.
    const handleBefore = painted(job.before, NEW_DOOR.handle);
    const handleAfter = painted(job.after, NEW_DOOR.handle);
    expect(handleBefore.length).toBeGreaterThan(0);
    expect(handleAfter.length).toBeGreaterThan(0);
    expect(Math.max(...handleBefore.map((corner) => corner.y))).toBeLessThan(tin.height + 0.05);
    expect(Math.min(...handleBefore.map((corner) => corner.y))).toBeGreaterThan(tin.height - 0.01);
    expect(Math.max(...handleAfter.map((corner) => corner.y))).toBeGreaterThan(tin.height + 0.12);
    for (const corner of [...handleBefore, ...handleAfter]) expect(corner.y).toBeLessThan(rest);
  });

  it("stop Milo at the door and its trestles: a box as long and as wide as the door, up to its face", () => {
    expect(solid.length).toBeCloseTo(length / 2, 2);
    expect(solid.radius).toBeCloseTo(width / 2, 2);
    expect(solid.height).toBeCloseTo(face, 2);
    for (const kind of JOB_KINDS) if (kind !== "paint" && kind !== "mend") expect(JOB_SOLIDS[kind]?.length, kind).toBeUndefined();
  });

  it("keep still, and take no colour of their place in what is always there", () => {
    for (const geometry of [job.base, job.before, job.after]) for (const { sway } of corners(geometry)) expect(sway).toBe(0);
    for (const { tint } of corners(job.base)) expect(tint).toBe(0);
    // The sparkle over a bare door floats over its face.
    expect(job.focus).toBeCloseTo(face, 6);
  });
});

describe("the brass bells of the railway", () => {
  const { base, before, after } = buildJobModels("polish");
  const lightness = (colors: readonly THREE.Color[]) => colors.reduce((sum, c) => sum + c.r + c.g + c.b, 0) / colors.length;

  it("hang each bell from a beam between two posts, clear of the ground and of the posts", () => {
    const stand = bounds(base);
    for (const bell of [before, after]) {
      const box = bounds(bell);
      expect(box.max.y).toBeLessThan(stand.max.y);
      expect(box.min.y).toBeGreaterThan(0.2);
      expect(box.max.x).toBeLessThan(BELL_STAND.post - 0.04);
    }
  });

  it("are dull before Milo helps and shine like gold after, the same bell in the same place", () => {
    const dull = paintedCorners(before, BELL_STAND.dull);
    const bright = paintedCorners(after, BELL_STAND.bright);
    expect(dull.length).toBeGreaterThan(60);
    expect(bright.length).toBe(dull.length);
    expect(lightness(bright.map(({ color }) => color))).toBeGreaterThan(lightness(dull.map(({ color }) => color)) * 1.8);
    expect(new THREE.Box3().setFromPoints(bright.map(({ at }) => at)).equals(new THREE.Box3().setFromPoints(dull.map(({ at }) => at)))).toBe(true);
  });

  it("tie a bow in the place's own colour over a polished bell, and none over a dull one", () => {
    expect(corners(before).some(({ tint }) => tint > 0.5)).toBe(false);
    const bow = corners(after).filter(({ tint }) => tint > 0.5);
    expect(bow.length).toBeGreaterThan(20);
    for (const { at } of bow) expect(at.y).toBeGreaterThan(standTop - 0.36);
  });

  const standTop = bounds(base).max.y;
});

describe("the torn nets of the harbour", () => {
  const job = buildJobModels("mend");
  const middle = (geometry: THREE.BufferGeometry) => corners(geometry).filter(({ at }) => Math.hypot(at.z, at.y - NET.hole.y) < NET.hole.radius * 0.75);

  it("have a hole right through the middle until Milo mends it with new rope in his place's colour", () => {
    expect(middle(job.before)).toHaveLength(0);
    const mended = middle(job.after);
    expect(mended.length).toBeGreaterThan(30);
    for (const corner of mended) expect(corner.tint).toBe(1);
    // The old rope and the rack keep their own colours.
    for (const { tint } of [...corners(job.base), ...corners(job.before)]) expect(tint).toBe(0);
  });

  it("stop Milo at the rack from post to post, and nowhere in front of it", () => {
    const solid = JOB_SOLIDS.mend!;
    expect(solid.length).toBeCloseTo(NET.half, 6);
    expect(solid.radius).toBeLessThan(0.2);
  });
});

describe("the seedlings of the garden", () => {
  const { before, after } = buildJobModels("prop");
  /** The corners that take the place's own colour: the bud, and then the open flower. */
  const flower = (geometry: THREE.BufferGeometry) => corners(geometry).filter(({ tint }) => tint > 0.5).map(({ at }) => at);
  const box = (points: readonly THREE.Vector3[]) => new THREE.Box3().setFromPoints([...points]);

  it("hang their heads before Milo helps, with a twig lying on the ground beside them", () => {
    expect(box(flower(before)).max.y).toBeLessThan(0.5);
    expect(box(painted(before, SEEDLING.limp)).max.y).toBeGreaterThan(box(flower(before)).max.y);
    expect(box(painted(before, SEEDLING.twig)).max.y).toBeLessThan(0.25);
  });

  it("stand straight once propped, tied to the twig, with their flower open at the top in its place's own colour", () => {
    expect(box(flower(after)).min.y).toBeGreaterThan(SEEDLING.tall - 0.15);
    expect(box(flower(after)).max.x - box(flower(after)).min.x).toBeGreaterThan(0.4);
    const twig = box(painted(after, SEEDLING.twig));
    expect(twig.max.y - twig.min.y).toBeGreaterThan(0.8);
    expect(painted(after, SEEDLING.string).length).toBeGreaterThan(20);
    expect(painted(after, SEEDLING.limp)).toHaveLength(0);
  });

  it("stop Milo nowhere: he brushes past them", () => {
    expect(JOB_SOLIDS.prop).toBeNull();
  });
});

describe("how the things at the places of a job stand", () => {
  it("lets what lies flat lean with its ground, so that no side of it is buried, on every island", () => {
    let leaning = 0;
    for (const world of WORLD_IDS.map(getWorld)) {
      const { kind, spots } = world.job;
      spots.forEach((spot, i) => {
        const stance = stanceOf(kind, spot, placeTurn(world.job, i), world.terrainHeight);
        const up = new THREE.Vector3(0, 1, 0).applyQuaternion(stance);
        if (!["water", "build", "plant", "dig", "fill", "wake"].includes(kind)) return expect(up.y, spot.id).toBeCloseTo(1, 9);
        if (up.y < 0.999) leaning++;
        for (let angle = 0; angle < 6; angle += 0.5) {
          const rim = new THREE.Vector3(Math.cos(angle), 0, Math.sin(angle)).multiplyScalar(LIES_WIDE).applyQuaternion(stance);
          expect(world.terrainHeight(spot.x + rim.x, spot.z + rim.z) - spot.y - rim.y, spot.id).toBeLessThan(0.1);
        }
      });
    }
    expect(leaning).toBeGreaterThan(5);
  });
});
