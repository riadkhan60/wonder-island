import type * as THREE from "three";
import { describe, expect, it } from "vitest";
import { apart } from "@/test/colours";
import { bounds, corners, facesOf, paintedIn, runs, triangles } from "@/test/models";
import { FRIEND_SIGNS, FRIENDS, MILO } from "../lib/palette";
import { GROUND, PAVING } from "../worlds/city/palette";
import { cityFriends, buildJoey } from "./cityFriends";

const FRIENDS_HERE = cityFriends();
const KINDS = Object.keys(FRIENDS_HERE) as (keyof typeof FRIENDS_HERE)[];
const ALL = Object.fromEntries(KINDS.map((kind) => [kind, FRIENDS_HERE[kind]()])) as Record<keyof typeof FRIENDS_HERE, ReturnType<(typeof FRIENDS_HERE)["koala"]>>;

const middle = (points: readonly THREE.Vector3[]) => ({
  x: points.reduce((sum, p) => sum + p.x, 0) / points.length,
  y: points.reduce((sum, p) => sum + p.y, 0) / points.length,
  z: points.reduce((sum, p) => sum + p.z, 0) / points.length,
});
const sides = (points: readonly THREE.Vector3[]) => ({ left: points.filter((p) => p.x > 0.02).length, right: points.filter((p) => p.x < -0.02).length });

describe("the friends of Cogwheel City", () => {
  it("are the seven the city has: a koala, a lynx, a crow, a gorilla, a gecko, a lemur and a platypus", () => {
    expect(KINDS).toEqual(["koala", "lynx", "crow", "gorilla", "gecko", "lemur", "platypus"]);
  });

  it("stand on the ground, look ahead, and have pink cheeks and a smile", () => {
    for (const kind of KINDS) {
      const model = ALL[kind];
      const box = bounds(corners(model.body));
      expect(Math.abs(box.min.y), kind).toBeLessThan(0.03);
      expect(box.max.y, kind).toBeCloseTo(model.height, 2);
      const eyes = corners(model.eyes);
      expect(Math.min(...eyes.map((p) => p.z)), kind).toBeGreaterThan(0);
      expect(sides(eyes).left, kind).toBe(sides(eyes).right);
      const cheeks = paintedIn(model.body, FRIENDS[kind].cheek);
      expect(sides(cheeks).left, kind).toBeGreaterThan(8);
      expect(sides(cheeks).right, kind).toBe(sides(cheeks).left);
      const smile = paintedIn(model.body, FRIENDS[kind].mouth);
      expect(middle(smile).z, kind).toBeGreaterThan(0.2);
      expect(middle(smile).y, kind).toBeLessThan(model.rig.eyes[1]);
      // A smile, not a frown: its ends are higher than its middle.
      const ends = smile.filter((p) => Math.abs(p.x) > Math.max(...smile.map((q) => q.x)) * 0.8);
      const dip = smile.filter((p) => Math.abs(p.x) < Math.max(...smile.map((q) => q.x)) * 0.3);
      expect(middle(ends).y, kind).toBeGreaterThan(middle(dip).y);
    }
  });

  it("give Kora big round ears, pale and fluffy inside, a large dark nose, an apron with a pouch and a sprig of gum leaves", () => {
    const { body, rig } = ALL.koala;
    const c = FRIENDS.koala;
    const inside = paintedIn(body, c.earInside);
    expect(sides(inside).left).toBe(sides(inside).right);
    const ear = bounds(inside.filter((p) => p.x > 0));
    expect(middle(inside).y).toBeGreaterThan(rig.eyes[1]);
    expect(ear.max.x).toBeGreaterThan(0.55);
    expect(ear.max.y - ear.min.y).toBeGreaterThan(0.28);
    // The nose: taller than it is wide, in the middle, in front of everything else in her face.
    const nose = bounds(paintedIn(body, c.nose));
    expect(nose.max.y - nose.min.y).toBeGreaterThan((nose.max.x - nose.min.x) * 1.2);
    expect(Math.abs(nose.min.x + nose.max.x)).toBeLessThan(0.02);
    expect(nose.max.z).toBeGreaterThan(Math.max(...corners(body).filter((p) => p.y > 1).map((p) => p.z)) - 0.02);
    const pouch = bounds(paintedIn(body, c.pouch));
    expect(pouch.max.z).toBeGreaterThan(0.35);
    expect(pouch.max.y).toBeLessThan(rig.armRight[1]);
    // The leaves sit by one ear only.
    const leaves = paintedIn(body, c.leaf).filter((p) => p.y > rig.eyes[1]);
    expect(leaves.length).toBeGreaterThan(10);
    expect(Math.min(sides(leaves).left, sides(leaves).right)).toBe(0);
  });

  it("give Jett pointed ears with dark tufts, a ruff either side of her face, goggles pushed up and a scarf that flies out behind", () => {
    const { body, rig, height } = ALL.lynx;
    const c = FRIENDS.lynx;
    const tufts = paintedIn(body, c.tuft).filter((p) => p.y > rig.eyes[1] + 0.3);
    expect(sides(tufts).left).toBe(sides(tufts).right);
    expect(bounds(tufts).max.y).toBeCloseTo(height, 2);
    const ruff = paintedIn(body, c.ruff).filter((p) => Math.abs(p.x) > 0.33);
    expect(sides(ruff).left).toBeGreaterThan(5);
    expect(sides(ruff).left).toBe(sides(ruff).right);
    expect(middle(ruff).y).toBeLessThan(rig.eyes[1]);
    const lenses = paintedIn(body, c.lens);
    expect(sides(lenses).left).toBe(sides(lenses).right);
    expect(Math.min(...lenses.map((p) => p.y))).toBeGreaterThan(rig.eyes[1] + 0.06);
    expect(Math.min(...paintedIn(body, c.scarf).map((p) => p.z))).toBeLessThan(-0.5);
    expect(paintedIn(body, c.spot).length).toBeGreaterThan(40);
    // A lynx's tail is short: a stump with a dark tip.
    const tip = paintedIn(body, c.tailTip);
    expect(Math.min(...tip.map((p) => p.z))).toBeGreaterThan(-0.65);
  });

  it("give Ada a strong beak, a pale ring round each eye, and a belt with a spanner and a screwdriver", () => {
    const { body, rig } = ALL.crow;
    const c = FRIENDS.crow;
    const beak = bounds(paintedIn(body, c.beak));
    expect(beak.max.z).toBeGreaterThan(0.6);
    expect(beak.max.z - beak.min.z).toBeGreaterThan((beak.max.x - beak.min.x) * 1.3);
    const rings = paintedIn(body, c.eyeRing);
    expect(sides(rings).left).toBe(sides(rings).right);
    expect(Math.abs(middle(rings).y - rig.eyes[1])).toBeLessThan(0.04);
    // Without it a dark eye would be lost on dark feathers.
    expect(apart(c.eyeRing, MILO.eye)).toBeGreaterThan(0.4);
    expect(apart(c.eyeRing, c.body)).toBeGreaterThan(0.3);
    const belt = bounds(paintedIn(body, c.belt));
    for (const tool of [c.spanner, c.handle]) {
      const at = middle(paintedIn(body, tool));
      expect(Math.abs(at.y - (belt.min.y + belt.max.y) / 2)).toBeLessThan(0.25);
      expect(at.z).toBeGreaterThan(-0.1);
    }
    // One on her left and one on her right.
    expect(middle(paintedIn(body, c.spanner)).x * middle(paintedIn(body, c.handle)).x).toBeLessThan(0);
  });

  it("make Gordon the biggest of them, silver down his back, with long heavy arms and a brass cog on his apron", () => {
    const { body, arm, rig, height, radius } = ALL.gorilla;
    const c = FRIENDS.gorilla;
    for (const kind of KINDS.filter((other) => other !== "gorilla")) {
      expect(height, kind).toBeGreaterThan(ALL[kind].height);
      expect(radius, kind).toBeGreaterThan(ALL[kind].radius);
    }
    // From behind, between his shoulders, silver is what you see.
    const back = facesOf(body).filter((face) => Math.abs(face.middle.x) < 0.3 && face.middle.y > 0.8 && face.middle.y < 1.25);
    const last = Math.min(...back.map((face) => face.middle.z));
    expect(back.filter((face) => face.middle.z < last + 0.03).every((face) => face.is(c.silver))).toBe(true);
    const reach = bounds(corners(arm));
    expect(rig.armRight[1] + reach.min.y).toBeLessThan(height * 0.28);
    expect(reach.max.x - reach.min.x).toBeGreaterThan(0.28);
    const cog = bounds(paintedIn(body, c.cog));
    expect(cog.min.z).toBeGreaterThan(0.2);
    expect(cog.max.x - cog.min.x).toBeGreaterThan(0.18);
    // Never a frown: his brow is over his eyes, not on them.
    expect(Math.min(...paintedIn(body, c.brow).map((p) => p.y))).toBeGreaterThan(rig.eyes[1] + 0.02);
  });

  it("hang a string of little lamps in five colours round Greta's neck, dot her with orange and round off her toes", () => {
    const { body, arm, rig } = ALL.gecko;
    const c = FRIENDS.gecko;
    const lamps = [c.lampA, c.lampB, c.lampC, c.lampD, c.lampE];
    lamps.forEach((a, i) => lamps.slice(i + 1).forEach((b) => expect(apart(a, b), `${a} and ${b}`).toBeGreaterThan(0.12)));
    for (const lamp of lamps) {
      const at = middle(paintedIn(body, lamp));
      expect(at.z, lamp).toBeGreaterThan(0.15);
      expect(at.y, lamp).toBeLessThan(rig.eyes[1] - 0.2);
    }
    const spots = paintedIn(body, c.spot);
    expect(sides(spots).left).toBeGreaterThan(20);
    expect(sides(spots).right).toBeGreaterThan(20);
    const pads = paintedIn(body, c.pad).filter((p) => p.y < 0.12);
    expect(sides(pads).left).toBeGreaterThan(20);
    expect(sides(pads).left).toBe(sides(pads).right);
    expect(paintedIn(arm, c.pad).length).toBeGreaterThan(20);
    // Her tail curls up at its end.
    const tail = corners(body).filter((p) => p.z < -0.45);
    expect(Math.max(...tail.map((p) => p.y))).toBeGreaterThan(0.45);
  });

  it("ring Iris's long tail dark and pale by turns, higher than her eyes, and hang a little mirror round her neck", () => {
    const { body, rig } = ALL.lemur;
    const c = FRIENDS.lemur;
    const tail = facesOf(body).filter((face) => (face.is(c.ringDark) || face.is(c.ringPale)) && face.middle.z < -0.3);
    expect(Math.max(...tail.map((face) => face.middle.y))).toBeGreaterThan(rig.eyes[1]);
    const up = tail.filter((face) => face.middle.y > 0.5).sort((a, b) => a.middle.y - b.middle.y);
    const row = Array.from({ length: 24 }, (_, i) => 0.55 + i * 0.045).map((y) => up.filter((face) => Math.abs(face.middle.y - y) < 0.05).filter((face) => face.is(c.ringDark)).length > up.filter((face) => Math.abs(face.middle.y - y) < 0.05).length / 2);
    expect(runs(row)).toBeGreaterThanOrEqual(4);
    const eyes = paintedIn(body, c.amber);
    expect(sides(eyes).left).toBe(sides(eyes).right);
    expect(Math.abs(middle(eyes).y - rig.eyes[1])).toBeLessThan(0.03);
    const mirror = facesOf(body).filter((face) => face.is(c.mirror) && face.looks.z > 0.8);
    expect(mirror.length).toBeGreaterThan(4);
    expect(middle(mirror.map((face) => face.middle)).y).toBeLessThan(rig.eyes[1] - 0.3);
    // As tall as it is wide, seen from in front: she wears it facing out.
    const seen = bounds(mirror.flatMap((face) => [...face.corners]));
    expect(seen.max.y - seen.min.y).toBeGreaterThan(0.14);
    expect((seen.max.y - seen.min.y) / (seen.max.x - seen.min.x)).toBeGreaterThan(0.85);
  });

  it("give Pascal a wide flat bill, a flat tail, and a cap of four colours with a propeller on top", () => {
    const { body, rig, height } = ALL.platypus;
    const c = FRIENDS.platypus;
    const bill = bounds(paintedIn(body, c.bill));
    expect(bill.max.x - bill.min.x).toBeGreaterThan(0.44);
    expect(bill.max.x - bill.min.x).toBeGreaterThan((bill.max.y - bill.min.y) * 1.6);
    expect(bill.max.z).toBeGreaterThan(0.6);
    expect(bill.max.y).toBeLessThan(rig.eyes[1]);
    const tail = bounds(paintedIn(body, c.tail));
    expect(tail.max.y - tail.min.y).toBeLessThan((tail.max.z - tail.min.z) * 0.6);
    const quarters = [c.capA, c.capB, c.capC, c.capD].map((colour) => middle(paintedIn(body, colour)));
    // Each colour has a quarter of its own.
    expect(new Set(quarters.map((q) => `${q.x > 0},${q.z > 0.04}`)).size).toBe(4);
    const blades = bounds(paintedIn(body, c.propeller));
    expect(blades.max.y).toBeGreaterThan(height - 0.06);
    expect(blades.max.x - blades.min.x).toBeGreaterThan(0.3);
  });

  it("have skins that face outwards: nothing is lit from inside", () => {
    for (const kind of KINDS) {
      const faces = facesOf(ALL[kind].body);
      const about = middle(corners(ALL[kind].body));
      const outward = faces.filter((f) => f.looks.x * (f.middle.x - about.x) + f.looks.z * (f.middle.z - about.z) + f.looks.y * (f.middle.y - about.y) > 0);
      expect(outward.length / faces.length, kind).toBeGreaterThan(0.6);
    }
  });

  it("have signs plainly apart from one another", () => {
    const ids = ["kora", "jett", "ada", "gordon", "greta", "iris", "pascal"] as const;
    ids.forEach((a, i) => ids.slice(i + 1).forEach((b) => expect(apart(FRIEND_SIGNS[a], FRIEND_SIGNS[b]), `${a} and ${b}`).toBeGreaterThan(0.12)));
  });
});

describe("a joey", () => {
  const joey = buildJoey();
  const c = FRIENDS.joey;

  it("is Kora in little: the same big round ears and dark nose, less than half as tall", () => {
    const box = bounds(corners(joey));
    expect(box.max.y).toBeLessThan(ALL.koala.height * 0.45);
    const inside = paintedIn(joey, c.earInside);
    expect(sides(inside).left).toBe(sides(inside).right);
    expect(sides(inside).left).toBeGreaterThan(8);
    const nose = bounds(paintedIn(joey, c.nose));
    expect(nose.max.y - nose.min.y).toBeGreaterThan(nose.max.x - nose.min.x);
    expect(apart(c.fur, FRIENDS.koala.fur)).toBeLessThan(0.12);
  });

  it("wears a bright neckerchief, so that it can be found on the grass and on the paving", () => {
    expect(paintedIn(joey, c.scarf).length).toBeGreaterThan(20);
    for (const ground of [GROUND.grass, GROUND.grassDeep, GROUND.hill, ...PAVING.tiles]) expect(apart(c.scarf, ground), ground).toBeGreaterThan(0.2);
    expect(triangles(joey)).toBeLessThan(1500);
  });
});
