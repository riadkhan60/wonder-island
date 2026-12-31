import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { ANIMAL_BOUNCE } from "@/game/world/funfair/layout";
import { MILO } from "../lib/palette";
import { buildJobModels, JOB_SOLIDS, placeColour } from "./jobModels";
import { ANIMAL, GIVE, giveWay, lifted, LIFT, noteBounce } from "./softAnimals";

const material = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
const models = buildJobModels("pump");
const box = (geometry: THREE.BufferGeometry) => new THREE.Box3().setFromBufferAttribute(geometry.attributes.position as THREE.BufferAttribute);

/** The corners of a model that were painted in one colour. */
function painted(geometry: THREE.BufferGeometry, color: string): THREE.Vector3[] {
  const wanted = new THREE.Color(color);
  const colors = geometry.attributes.color;
  const found: THREE.Vector3[] = [];
  for (let i = 0; i < colors.count; i++) {
    if (Math.abs(colors.getX(i) - wanted.r) + Math.abs(colors.getY(i) - wanted.g) + Math.abs(colors.getZ(i) - wanted.b) < 1e-4) found.push(new THREE.Vector3().fromBufferAttribute(geometry.attributes.position, i));
  }
  return found;
}

/** How high a model is at a point of the ground, looking down on it. */
function topAt(geometry: THREE.BufferGeometry, x: number, z: number): number {
  const hit = new THREE.Raycaster(new THREE.Vector3(x, 5, z), new THREE.Vector3(0, -1, 0)).intersectObject(new THREE.Mesh(geometry, material))[0];
  return hit ? hit.point.y : 0;
}

/** How much of a model takes its place's own colour, by the area of its triangles. */
function coloured(geometry: THREE.BufferGeometry): number {
  const flat = geometry.index ? geometry.toNonIndexed() : geometry;
  const [positions, traits] = [flat.attributes.position, flat.attributes.traits];
  const corner = (i: number) => new THREE.Vector3().fromBufferAttribute(positions, i);
  let [own, all] = [0, 0];
  for (let i = 0; i < positions.count; i += 3) {
    const area = new THREE.Triangle(corner(i), corner(i + 1), corner(i + 2)).getArea();
    all += area;
    if (traits.getX(i) > 0.5) own += area;
  }
  return own / all;
}

describe("the soft animals of the fair", () => {
  it("lie flat before Milo helps, asleep, spread as wide as they will stand", () => {
    const flat = box(models.before);
    expect(flat.max.y).toBeLessThan(0.3);
    const up = box(models.after);
    expect(flat.max.x - flat.min.x).toBeGreaterThan((up.max.x - up.min.x) * 0.9);
    // Their eyes are shut: two thin curved lines, seen from above.
    const lids = painted(models.before, MILO.eye);
    for (const side of [-1, 1]) {
      const lid = new THREE.Box3().setFromPoints(lids.filter((p) => p.x * side > 0));
      expect(lid.max.x - lid.min.x).toBeGreaterThan((lid.max.z - lid.min.z) * 1.6);
    }
  });

  it("stand round and full once they are pumped up, with their backs just where Milo bounces", () => {
    expect(box(models.after).max.y).toBeLessThan(ANIMAL_BOUNCE.capHeight + 0.08);
    for (let i = 0; i < 12; i++) {
      const [x, z] = [Math.sin((i / 12) * Math.PI * 2) * 0.35 + 0.01, Math.cos((i / 12) * Math.PI * 2) * 0.35];
      expect(Math.abs(topAt(models.after, x, z) - ANIMAL_BOUNCE.capHeight), `at ${x.toFixed(2)}, ${z.toFixed(2)}`).toBeLessThan(0.16);
    }
    // Two open eyes in front, an ear on either side, and a trunk.
    const eyes = painted(models.after, MILO.eye);
    for (const side of [-1, 1]) expect(eyes.filter((p) => p.x * side > 0.05 && p.z > 0.5).length).toBeGreaterThan(5);
    const ears = painted(models.after, ANIMAL.earInside);
    for (const side of [-1, 1]) expect(Math.max(...ears.filter((p) => p.x * side > 0).map((p) => Math.abs(p.x)))).toBeGreaterThan(0.7);
    expect(box(models.after).max.z).toBeGreaterThan(0.85);
  });

  it("have a star on their back that shows where to land, before and after", () => {
    for (const geometry of [models.before, models.after]) {
      const star = new THREE.Box3().setFromPoints(painted(geometry, ANIMAL.star));
      expect(Math.hypot(star.getCenter(new THREE.Vector3()).x, star.getCenter(new THREE.Vector3()).z)).toBeLessThan(0.25);
      expect(star.max.x - star.min.x).toBeGreaterThan(0.4);
      expect(topAt(geometry, 0.02, star.getCenter(new THREE.Vector3()).z)).toBeCloseTo(star.max.y, 1);
    }
  });

  it("are the colour of their place, flat and pumped up, and the pump is not", () => {
    expect(coloured(models.before)).toBeGreaterThan(0.6);
    expect(coloured(models.after)).toBeGreaterThan(0.6);
    expect(coloured(models.base)).toBe(0);
    expect(new Set([0, 1, 2, 3, 4, 5].map((i) => placeColour(i))).size).toBe(6);
  });

  it("have a foot pump standing beside them all along, with a hose that ends inside them", () => {
    const pump = box(models.base);
    expect(pump.min.y).toBeLessThan(0.03);
    expect(pump.max.y).toBeGreaterThan(0.2);
    const hose = painted(models.base, ANIMAL.hose);
    const end = hose.reduce((best, p) => (Math.hypot(p.x, p.z) < Math.hypot(best.x, best.z) ? p : best));
    for (const geometry of [models.before, models.after]) expect(topAt(geometry, end.x, end.z), "covered by the animal").toBeGreaterThan(end.y);
    // The pump itself stands clear of the animal.
    const bellows = new THREE.Box3().setFromPoints(painted(models.base, ANIMAL.bellows)).getCenter(new THREE.Vector3());
    expect(topAt(models.after, bellows.x, bellows.z)).toBe(0);
  });

  it("stop Milo nowhere while they lie flat", () => {
    expect(JOB_SOLIDS.pump).toBeNull();
  });
});

describe("a soft animal under Milo's feet", () => {
  const size = (id: string, now: number) => giveWay(new THREE.Vector3(1, 1, 1), id, now);

  it("gives as he lands and wobbles back, wider when it is lower, and is itself again soon after", () => {
    noteBounce("one", 10);
    const [least, most] = [new THREE.Vector3(1, 1, 1), new THREE.Vector3(1, 1, 1)];
    for (let t = 10; t < 11.5; t += 1 / 120) {
      const now = size("one", t);
      expect((now.y - 1) * (now.x - 1)).toBeLessThanOrEqual(0);
      expect(now.x).toBe(now.z);
      if (now.y < least.y) least.copy(now);
      if (now.y > most.y) most.copy(now);
    }
    expect(least.y).toBeLessThan(0.85);
    expect(least.y).toBeGreaterThan(0.6);
    expect(most.y).toBeLessThan(1.2);
    expect(size("one", 10 + GIVE.seconds).toArray()).toEqual([1, 1, 1]);
    expect(size("another", 10).toArray()).toEqual([1, 1, 1]);
    // Never quick enough to be a flicker: at most four times down and up in a second.
    let turns = 0;
    for (let t = 10; t < 11; t += 1 / 240) if ((size("one", t).y - 1) * (size("one", t + 1 / 240).y - 1) < 0) turns++;
    expect(turns).toBeLessThanOrEqual(8);
  });

  it("lifts him as it fills if he stood on it, a little higher than its back, so that his first bounce is on it", () => {
    const from = { x: 1.0, y: 2, z: 0.4 };
    const spot = { x: 0.5, y: 2, z: 0 };
    expect(lifted(from, spot, ANIMAL_BOUNCE.capHeight, 0)).toEqual({ x: 1.0, y: 2, z: 0.4 });
    let last = 2;
    for (let t = 0; t < LIFT.seconds; t += 1 / 60) {
      const { x, y, z } = lifted(from, spot, ANIMAL_BOUNCE.capHeight, t)!;
      expect(y).toBeGreaterThanOrEqual(last - 1e-9);
      expect((y - last) * 60, "no faster than a jump").toBeLessThan(9);
      last = y;
      expect(Math.hypot(x - from.x, z - from.z)).toBeLessThan(1);
    }
    const end = lifted(from, spot, ANIMAL_BOUNCE.capHeight, LIFT.seconds - 1e-6)!;
    expect(end.y - spot.y - ANIMAL_BOUNCE.capHeight).toBeGreaterThan(0.1);
    expect(end.y - spot.y - ANIMAL_BOUNCE.capHeight).toBeLessThan(0.45);
    expect(Math.hypot(end.x - spot.x, end.z - spot.z)).toBeLessThan(0.56);
    expect(lifted(from, spot, ANIMAL_BOUNCE.capHeight, LIFT.seconds)).toBeNull();
  });
});
