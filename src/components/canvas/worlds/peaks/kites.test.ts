import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { CABIN_PATH, SKY_CLEARANCE, SKY_CORRIDOR, SKY_TRACK } from "@/game/world/peaks/courses";
import { PEAKS } from "@/game/world/peaks";
import {
  BALLOON,
  CABLE_STATIONS,
  CABLE_TOWERS,
  CAIRN,
  CHIMES,
  CRAG_ROCK,
  FINISH_ARCH,
  FORK_MARKERS,
  GATE_POSTS,
  GEMS,
  GROTTO,
  GROTTO_WALLS,
  HOME,
  KITES,
  MUSIC_BOX,
  NEST_RING,
  NPCS,
  SIGNPOST,
  STARS,
  START_GATE,
  STEPS,
  TRAMPOLINES,
} from "@/game/world/peaks/layout";
import { BAMBOO_SIZE, getScenery, TREE_SIZE } from "@/game/world/peaks/scenery";
import { terrainHeight } from "@/game/world/peaks/terrain";
import { poseAt } from "@/game/world/track";
import type { Point3 } from "@/game/world/types";
import { buildJobModels, KITE } from "../../world/jobModels";
import { KITE_RISE, placeKite } from "../../world/kite";
import { ropeLine } from "./cable";

const breeze = PEAKS.job.breeze;
const { trees, bamboo, rocks } = getScenery();
const kite = buildJobModels("fly");

/** Air to leave between a kite and anything else, on top of how far the kite drifts. */
const AIR = 0.3;
/** The breeze moves each corner of a kite this far at most for each unit of its sway (see the scenery material). */
const DRIFT_REACH = Math.hypot(1, 0.7);

const lineColour = new THREE.Color(KITE.line);

/** Every corner of a geometry, with how far it sways and whether it is part of the line. */
function cornersOf(geometry: THREE.BufferGeometry) {
  const flat = geometry.index ? geometry.toNonIndexed() : geometry;
  const { position, color, traits } = flat.attributes;
  return Array.from({ length: position.count }, (_, i) => ({
    at: new THREE.Vector3().fromBufferAttribute(position, i),
    sway: traits.getY(i),
    line: Math.abs(color.getX(i) - lineColour.r) + Math.abs(color.getY(i) - lineColour.g) + Math.abs(color.getZ(i) - lineColour.b) < 1e-4,
  }));
}

/** Moments on a kite's way up, and once it flies. */
const MOMENTS = [...Array.from({ length: 12 }, (_, k) => (k / 11) * KITE_RISE.climb), Infinity];

/** Each flying kite at each moment: where each of its corners is in the world, how far that corner may drift, and whether it is line. */
function flights() {
  const corners = cornersOf(kite.after);
  const place = new THREE.Object3D();
  return KITES.flatMap((spot) =>
    MOMENTS.map((age) => {
      placeKite(place, spot, breeze!, age);
      place.updateMatrix();
      return {
        spot,
        age,
        corners: corners.map(({ at, sway, line }) => ({ at: at.clone().applyMatrix4(place.matrix), drift: sway * place.scale.x * DRIFT_REACH, line })),
      };
    }),
  );
}

const apart = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
const where = (spot: { x: number; z: number }, age: number) => `kite at ${spot.x}, ${spot.z}, ${age === Infinity ? "flying" : `${age.toFixed(2)} s up`}`;

/** The least room left between a kite and anything else at one moment, and what that was. Checked once, so the sums stay quick. */
class Closest {
  gap = Infinity;
  what = "";
  see(gap: number, what: string | (() => string)) {
    if (gap < this.gap) {
      this.gap = gap;
      this.what = typeof what === "string" ? what : what();
    }
  }
}

const near = <T extends { x: number; z: number }>(things: readonly T[], spot: { x: number; z: number }, within = 14) => things.filter((t) => apart(t, spot) < within);

describe("the kites of Breezy Peaks", () => {
  const flown = flights();

  it("lets the breeze blow from the west, so every kite flies out to the east of its peg", () => {
    expect(breeze).toBeDefined();
    expect(Math.sin(breeze!)).toBeGreaterThan(0.9);
  });

  it("flies every kite in open sky, clear of trees, bamboo and rocks, however it drifts, on its way up and once it flies", () => {
    for (const { spot, age, corners } of flown) {
      const closest = new Closest();
      const nearTrees = near(trees, spot);
      const nearBamboo = near(bamboo, spot);
      const nearRocks = near(rocks.filter((r) => r.solid), spot);
      for (const { at, drift } of corners) {
        const room = drift + AIR;
        for (const t of nearTrees) {
          if (at.y - room > t.y + TREE_SIZE[t.kind].height * t.scale) continue;
          closest.see(apart(at, t) - TREE_SIZE[t.kind].reach * t.scale - room, () => `a ${t.kind} at ${t.x.toFixed(1)}, ${t.z.toFixed(1)}`);
        }
        for (const b of nearBamboo) {
          if (at.y - room > b.y + BAMBOO_SIZE.height * b.scale) continue;
          closest.see(apart(at, b) - BAMBOO_SIZE.reach * b.scale - room, () => `bamboo at ${b.x.toFixed(1)}, ${b.z.toFixed(1)}`);
        }
        for (const r of nearRocks) {
          if (at.y - room > r.y + r.scale * r.squash) continue;
          closest.see(apart(at, r) - r.scale - room, () => `a rock at ${r.x.toFixed(1)}, ${r.z.toFixed(1)}`);
        }
      }
      expect(closest.gap, `${where(spot, age)}, by ${closest.what}`).toBeGreaterThan(0);
    }
  });

  it("keeps every kite above the ground, its line too, all the way up", () => {
    for (const { spot, age, corners } of flown) {
      const closest = new Closest();
      for (const { at, line } of corners) {
        // Nothing ever dips into the grass: on its way up its tail may all but brush it, as a kite's tail does as it lifts off.
        // Once up, the kite itself flies well over everyone's heads, and only its line comes down to the knot on its peg.
        const needed = line || age !== Infinity ? 0.05 : 2;
        closest.see(at.y - terrainHeight(at.x, at.z) - needed, line ? "its line" : "its kite");
      }
      expect(closest.gap, `${where(spot, age)}: ${closest.what} too low`).toBeGreaterThan(0);
    }
  });

  it("keeps every kite well away from the buildings, the cable car, the eagle's loop, the friends and the stars", () => {
    const standing = [HOME, CRAG_ROCK, GROTTO, ...GROTTO_WALLS, ...CABLE_STATIONS, ...CABLE_TOWERS, CAIRN, START_GATE, FINISH_ARCH, ...GATE_POSTS, ...FORK_MARKERS, NEST_RING];
    const ropes = [...ropeLine(-1), ...ropeLine(1)];
    // The cabins, all along their way.
    const cabins: Point3[] = [];
    for (let i = 1; i < CABIN_PATH.length; i++) {
      for (let k = 0; k <= 20; k++) {
        const [a, b] = [CABIN_PATH[i - 1], CABIN_PATH[i]];
        cabins.push({ x: a.x + ((b.x - a.x) * k) / 20, y: a.y + ((b.y - a.y) * k) / 20 + 1.2, z: a.z + ((b.z - a.z) * k) / 20 });
      }
    }
    const loop = Array.from({ length: Math.ceil(SKY_TRACK.length * 2) }, (_, i) => poseAt(SKY_TRACK, i / 2));
    const low = [...NPCS, ...CHIMES, MUSIC_BOX, SIGNPOST];
    const shiny = [...STARS, ...GEMS];
    const at3 = (p: Point3) => new THREE.Vector3(p.x, p.y, p.z);
    for (const { spot, age, corners } of flown) {
      const closest = new Closest();
      const nearStanding = near(standing, spot, 30);
      const nearSteps = near(STEPS, spot, 20);
      const nearLow = near(low, spot, 20);
      const nearShiny = near(shiny, spot, 20).map((s) => ({ s, p: at3(s) }));
      const nearRopes = near(ropes, spot, 20).map(at3);
      const nearCabins = near(cabins, spot, 20).map(at3);
      const nearLoop = near(loop, spot, 25);
      for (const { at, drift } of corners) {
        const room = drift + AIR;
        for (const thing of nearStanding) closest.see(apart(at, thing) - thing.radius - room, () => `something standing at ${thing.x.toFixed(1)}, ${thing.z.toFixed(1)}`);
        for (const step of nearSteps) if (at.y < step.y + step.height + 2) closest.see(apart(at, step) - step.radius - room, step.id);
        for (const bouncer of TRAMPOLINES) closest.see(apart(at, bouncer) - bouncer.capRadius - room - 1, bouncer.id);
        for (const thing of nearLow) if (at.y < thing.y + 2.6) closest.see(apart(at, thing) - room - 1, () => `something at ${thing.x.toFixed(1)}, ${thing.z.toFixed(1)}`);
        closest.see(apart(at, BALLOON) - BALLOON.radius - room - 1, "the balloon");
        for (const { s, p } of nearShiny) closest.see(at.distanceTo(p) - room - 1, s.id);
        for (const p of nearRopes) closest.see(at.distanceTo(p) - room - 1, "the cable car's rope");
        for (const p of nearCabins) closest.see(at.distanceTo(p) - room - 2, "a cable car cabin");
        for (const p of nearLoop) {
          if (Math.abs(at.y - p.y) < SKY_CORRIDOR.down + SKY_CLEARANCE.below) closest.see(apart(at, p) - SKY_CORRIDOR.side - SKY_CLEARANCE.side - room, "the eagle's loop");
        }
      }
      expect(closest.gap, `${where(spot, age)}, by ${closest.what}`).toBeGreaterThan(0);
    }
  });

  it("lays every kite in the grass on ground flat enough for it to lie on, nose downwind", () => {
    const lying = cornersOf(kite.before);
    const place = new THREE.Object3D();
    for (const spot of KITES) {
      place.position.set(spot.x, spot.y, spot.z);
      place.rotation.set(0, breeze!, 0);
      place.updateMatrix();
      for (const { at } of lying) {
        const p = at.clone().applyMatrix4(place.matrix);
        const above = p.y - terrainHeight(p.x, p.z);
        expect(above, `kite at ${spot.x}, ${spot.z}`).toBeGreaterThan(-0.01);
        expect(above, `kite at ${spot.x}, ${spot.z}`).toBeLessThan(0.3);
      }
    }
  });
});
