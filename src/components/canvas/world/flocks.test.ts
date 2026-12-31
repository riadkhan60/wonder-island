import { readFileSync } from "node:fs";
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { CAMERA, viewAngle } from "@/game/config/player";
import { QUALITY_PRESETS } from "@/game/config/quality";
import { aboveGround, followDistance, orbit, type Shot } from "@/game/logic/cameraGlide";
import { looksOver } from "@/game/logic/followShot";
import { MESAS, ROCK_ARCH } from "@/game/world/canyon/layout";
import * as canyon from "@/game/world/canyon/scenery";
import { CLOCK_TOWER } from "@/game/world/harbour/layout";
import * as harbour from "@/game/world/harbour/scenery";
import { CLOCK_TOWER as STATION_TOWER } from "@/game/world/railway/layout";
import * as railway from "@/game/world/railway/scenery";
import { CRANE } from "@/game/world/town/layout";
import * as town from "@/game/world/town/scenery";
import type { World, WorldId } from "@/game/world/types";
import { getWorld } from "@/game/world/worlds";
import { bounds, corners, triangles } from "@/test/models";
import { birdAt, buildHalfBird, FLOCKS, flying, hasTheAir, unfolded, type BirdNow, type Flock } from "./flocks";

const flocks = Object.entries(FLOCKS) as [WorldId, Flock][];
const at = (flock: Flock, i: number, time: number): BirdNow => {
  const now: BirdNow = { x: 0, y: 0, z: 0, heading: 0, flap: 0, bank: 0 };
  birdAt(flock, i, time, now);
  return now;
};

/** Everything tall on an island that a bird could fly into: where it stands, how far it reaches and how high it is over the sea. */
interface Tall {
  x: number;
  z: number;
  reach: number;
  top: number;
}
const tree = ({ x, y, z, scale }: { x: number; y: number; z: number; scale: number }, { reach, height }: { reach: number; height: number }): Tall => ({ x, z, reach: reach * scale, top: y + height * scale });
const TALL: Partial<Record<WorldId, () => Tall[]>> = {
  harbour: () => [...harbour.getScenery().trees.map((one) => tree(one, harbour.TREE_SIZE[one.kind])), { ...CLOCK_TOWER, reach: 2, top: 13 }],
  town: () => [...town.getScenery().trees.map((one) => tree(one, town.TREE_SIZE[one.kind])), { ...CRANE, reach: 16, top: 13 }],
  railway: () => [...railway.getScenery().trees.map((one) => tree(one, railway.TREE_SIZE[one.kind])), { ...STATION_TOWER, reach: 2.5, top: 14 }],
  canyon: () => [
    ...canyon.getScenery().cacti.map((one) => tree(one, canyon.CACTUS_SIZE[one.kind])),
    ...canyon.getScenery().palms.map((one) => tree(one, canyon.PALM_SIZE)),
    ...MESAS.map((mesa) => ({ ...mesa, reach: mesa.radius + 1, top: mesa.y + mesa.height + 1 })),
    { ...ROCK_ARCH, reach: 11, top: ROCK_ARCH.y + ROCK_ARCH.height + 3 },
  ],
};

describe("the birds over the later islands", () => {
  it("fly over the harbour, the town, the railway and the canyon, at least two of them on every setting", () => {
    expect(flocks.map(([id]) => id).sort()).toEqual(["canyon", "harbour", "railway", "town"]);
    for (const [, flock] of flocks) for (const { butterflies } of Object.values(QUALITY_PRESETS)) expect(flying(flock, butterflies)).toBeGreaterThanOrEqual(2);
  });

  it.each(flocks)("keep over %s, high over whatever Milo stands on, and never dart", (id, flock) => {
    const world = getWorld(id);
    const tall = [...TALL[id]!(), { ...world.balloon, reach: 5, top: 20 }];
    flock.flights.forEach((flight, i) => {
      for (let time = 0; time < (2 * Math.PI) / Math.abs(flight.speed); time += 0.5) {
        const [here, next] = [at(flock, i, time), at(flock, i, time + 0.1)];
        expect(here.y - Math.max(0, world.terrainHeight(here.x, here.z)), `${i} at ${time}`).toBeGreaterThan(3);
        const wing = flock.wing.span * flight.size;
        for (const thing of tall) if (Math.hypot(here.x - thing.x, here.z - thing.z) < thing.reach + wing) expect(here.y, `${i} over ${thing.x}, ${thing.z}`).toBeGreaterThan(thing.top);
        // A walking pace for a bird: nothing a child has to look away from.
        const [dx, dz] = [next.x - here.x, next.z - here.z];
        expect(Math.hypot(dx, next.y - here.y, dz) / 0.1).toBeLessThan(6.5);
        // It flies the way it looks.
        expect((dx * Math.sin(here.heading) + dz * Math.cos(here.heading)) / Math.hypot(dx, dz)).toBeGreaterThan(0.99);
        expect(Math.abs(here.flap)).toBeLessThan(0.7);
      }
    });
  });

  it.each(flocks)("cost next to nothing over %s: a few triangles a bird, head first", (_, flock) => {
    const half = buildHalfBird(flock);
    expect(triangles(half) * 2 * flock.flights.length).toBeLessThan(120);
    const box = bounds(corners(half));
    // Seen from the side, as they mostly are, they have some height.
    expect(box.max.y - box.min.y).toBeGreaterThan(0.28);
    expect(box.max.x).toBeCloseTo(flock.wing.span, 5);
    expect(box.max.z).toBeGreaterThan(0.4);
    expect(box.min.x).toBeGreaterThanOrEqual(0);
  });

  it("are only there while Milo walks about: every game has the picture to itself", () => {
    expect(hasTheAir({ activity: null, minigame: null })).toBe(true);
    expect(hasTheAir({ activity: {}, minigame: null })).toBe(false);
    expect(hasTheAir({ activity: null, minigame: {} })).toBe(false);
    expect(readFileSync("src/components/canvas/world/Flock.tsx", "utf8")).toContain("instanced.visible = hasTheAir(useGameStore.getState());");
  });

  it("fold away softly before they come between the camera and Milo", () => {
    for (const milo of [4.5, CAMERA.minDistance, CAMERA.distance, CAMERA.portraitDistance, 19.7]) {
      let before = 0;
      for (let away = 0; away < 40; away += 0.1) {
        const size = unfolded(away, milo);
        if (away < Math.max(milo, 9)) expect(size).toBe(0);
        // At the pace of a bird that is never a jump from one picture to the next.
        expect(size - before).toBeGreaterThanOrEqual(0);
        expect(size - before).toBeLessThan(0.04);
        before = size;
      }
      expect(before).toBe(1);
    }
    // While the picture shows the whole island, Milo is far off, and the birds are not hidden for that.
    expect(unfolded(30, 90)).toBe(1);
  });

  /** Wherever a child stops for something: Milo landing, with a friend, a star, a job or the music box, and eight ways to look, sideways and upright, flat and steep. */
  const looks = (world: World) =>
    [world.spawn, world.balloon, world.music, ...world.npcs, ...world.stars, ...world.job.spots].flatMap((place) =>
      [844 / 390, 390 / 664].flatMap((aspect) =>
        [CAMERA.minPitch, world.cameraPitch ?? CAMERA.pitch, 0.8].flatMap((pitch) => Array.from({ length: 8 }, (_, k) => ({ place, aspect, pitch, yaw: (k * Math.PI) / 4 }))),
      ),
    );

  it.each(flocks)("never fill the picture over %s, and never cover Milo, wherever he stops", { timeout: 120_000 }, (id, flock) => {
    const world = getWorld(id);
    const camera = new THREE.PerspectiveCamera();
    const [shot, spot]: [Shot, THREE.Vector3] = [{ x: 0, y: 0, z: 0, lookX: 0, lookY: 0, lookZ: 0 }, new THREE.Vector3()];
    const range = { start: CAMERA.distance, least: CAMERA.minDistance, most: CAMERA.maxDistance };
    let seen = 0;
    const all = looks(world);
    for (const { place, aspect, pitch, yaw } of all) {
      const feet = Math.max(0, world.terrainHeight(place.x, place.z));
      const far = followDistance({ distance: world.cameraRange?.start ?? CAMERA.distance, range }, 0, aspect);
      aboveGround(world, orbit({ x: place.x, y: feet + CAMERA.targetHeight, z: place.z }, yaw, pitch, far, shot));
      camera.fov = viewAngle(aspect);
      camera.aspect = aspect;
      camera.position.set(shot.x, shot.y, shot.z);
      camera.lookAt(shot.lookX, shot.lookY + looksOver(aspect, far), shot.lookZ);
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
      const milo = Math.hypot(shot.x - place.x, shot.y - feet, shot.z - place.z);
      let here = false;
      flock.flights.forEach((flight, i) => {
        for (let time = 0; time < 60; time++) {
          const bird = at(flock, i, time);
          const away = camera.position.distanceTo(spot.set(bird.x, bird.y, bird.z));
          const span = 2 * flock.wing.span * flight.size * unfolded(away, milo);
          if (span === 0) continue;
          expect(away, `${i} at ${time}`).toBeGreaterThan(milo);
          const { x, y, z } = spot.project(camera);
          if (z > 1 || Math.abs(x) > 1 || Math.abs(y) > 1) continue;
          here = true;
          // Of the height of a phone held sideways, or the width of one held upright.
          const wide = span / (2 * away * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * Math.min(1, aspect));
          expect(wide, `${i} at ${time} from ${place.x}, ${place.z}`).toBeLessThan(0.55);
        }
      });
      if (here) seen++;
    }
    // And yet they are there to be seen: in a quarter of all looks one comes by within a minute.
    expect(seen / all.length).toBeGreaterThan(0.25);
  });
});
