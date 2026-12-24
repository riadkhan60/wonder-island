import * as THREE from "three";
import { beforeAll, describe, expect, it } from "vitest";
import { AIRFIELD_SKY, RACE_SKY } from "@/game/logic/airfieldSite";
import type { AirSpace } from "@/game/logic/plane";
import { BIG_FAN, CARGO_PLANE, FAN_GRILLE, HAT_BOXES, NPCS, PARKED_PLANES, PINWHEELS, supportHeight } from "@/game/world/airfield/layout";
import { HANGAR, HANGARS } from "@/game/world/airfield/sites";
import { facesOf } from "@/test/models";
import { getFriendModel, inOnePiece } from "../../characters/friendParts";
import type { Solid } from "../../lib/solids";
import { pinwheelMatrix } from "../../world/pinwheel";
import { buildPole, buildWheel } from "../../world/pinwheelModel";
import { buildFreighter, FREIGHTER } from "./cargo";
import { stood } from "./kit";
import { hangarPlace, PLACES } from "./places";
import { parkedPlace } from "./planeRide";
import { buildEmptyPlane, buildPropeller, PROPELLER } from "./planes";
import { buildFloors, buildSolids } from "./solids";

/** Whether a point is in a solid, or no further than `slack` from it. */
function inside(solid: Solid, { x, y, z }: { x: number; y: number; z: number }, slack: number): boolean {
  if (Math.abs(y - solid.y) > solid.half + slack) return false;
  const [dx, dz] = [x - solid.x, z - solid.z];
  if (solid.shape === "drum") return Math.hypot(dx, dz) < solid.radius + slack;
  const [sin, cos] = [Math.sin(solid.yaw), Math.cos(solid.yaw)];
  return Math.abs(dx * cos - dz * sin) < solid.halfWide + slack && Math.abs(dx * sin + dz * cos) < solid.halfDeep + slack;
}

/** Points all over the drawn faces, no further than a hand's breadth or two apart. */
function spread(geometry: THREE.BufferGeometry): THREE.Vector3[] {
  const points: THREE.Vector3[] = [];
  for (const { corners: [a, b, c] } of facesOf(geometry)) {
    const steps = Math.max(1, Math.ceil(Math.max(a.distanceTo(b), b.distanceTo(c), c.distanceTo(a)) / 0.3));
    for (let i = 0; i <= steps; i++) {
      for (let j = 0; i + j <= steps; j++) points.push(new THREE.Vector3().addScaledVector(a, 1 - (i + j) / steps).addScaledVector(b, i / steps).addScaledVector(c, j / steps));
    }
  }
  return points;
}

it("lays a floor over the fan, as high and as wide as its grille", () => {
  const [floor, ...others] = buildFloors().filter((solid) => solid.of === "fan");
  expect(others).toEqual([]);
  if (floor.shape !== "drum") throw new Error("the grille is round");
  expect([floor.x, floor.z, floor.radius]).toEqual([BIG_FAN.x, BIG_FAN.z, FAN_GRILLE.radius]);
  expect(floor.y + floor.half).toBeCloseTo(FAN_GRILLE.top, 9);
  expect(floor.y - floor.half).toBeLessThan(BIG_FAN.y - 0.1);
});

it("holds him on the wings of the cargo plane, if he comes down on them from the sky, and lets him walk under them", () => {
  const wings = buildFloors().filter((solid) => solid.of === "cargo");
  expect(wings).toHaveLength(2);
  const model = stood(buildFreighter(), CARGO_PLANE);
  const over = facesOf(model).filter((face) => face.looks.y > 0.8 && Math.abs(face.middle.z - CARGO_PLANE.z) > 3.4 && face.middle.y - CARGO_PLANE.y < 4.9);
  expect(over.length).toBeGreaterThan(20);
  for (const wing of wings) {
    if (wing.shape !== "block") throw new Error("a wing is a board");
    expect(wing.y - wing.half).toBeGreaterThan(CARGO_PLANE.y + FREIGHTER.ceiling);
    for (const { middle } of over.filter((face) => Math.sign(face.middle.z - CARGO_PLANE.z) === Math.sign(wing.z - CARGO_PLANE.z))) {
      if (inside(wing, { ...middle, y: wing.y }, -0.1)) expect(Math.abs(wing.y + wing.half - middle.y)).toBeLessThan(0.12);
    }
  }
  // They reach nearly as far as she is drawn.
  expect(Math.max(...wings.map((wing) => Math.abs(wing.z - CARGO_PLANE.z) + (wing.shape === "block" ? wing.halfWide : 0)))).toBeGreaterThan(5.6);
});

describe("what the planes rise over at Skylark Airfield", () => {
  /** What the sky knows of at a place, and whether all of a drawn thing is in it. */
  const known = (sky: AirSpace, points: readonly THREE.Vector3[]) => (at: { x: number; z: number }) => {
    const there = sky.rounds.filter((thing) => thing.over && Math.hypot(thing.x - at.x, thing.z - at.z) < 0.01);
    return points.every((p) => there.some((thing) => Math.hypot(p.x - thing.x, p.z - thing.z) <= thing.radius + 0.02 && p.y <= thing.top));
  };
  /** The points of a model that are over the heads of a plane's wheels, where it stands. */
  const over = (points: readonly THREE.Vector3[], y: number) => points.filter((p) => p.y > y + 1);

  it("is every pinwheel, whichever way its sails stand", () => {
    const [wheel, pole] = [buildWheel(), buildPole()].map((geometry) => spread(geometry));
    for (const spot of PINWHEELS) {
      for (let k = 0; k < 6; k++) {
        const matrix = pinwheelMatrix(new THREE.Matrix4(), spot, spot.turn!, (k / 6) * (Math.PI / 2));
        const points = [...wheel.map((p) => p.clone().applyMatrix4(matrix)), ...pole.map((p) => p.clone().add(spot as unknown as THREE.Vector3))];
        for (const sky of [AIRFIELD_SKY, RACE_SKY]) expect(known(sky, over(points, spot.y))(spot), spot.id).toBe(true);
      }
    }
  });

  it("is every friend, whichever way they turn; and nobody at all where they stood, once they are up in the air themselves", () => {
    for (const npc of NPCS) {
      const model = spread(inOnePiece(getFriendModel(npc.species)));
      // They turn to whoever comes by.
      const points = Array.from({ length: 8 }, (_, k) => new THREE.Matrix4().makeRotationY((k / 8) * Math.PI * 2).setPosition(npc.x, npc.y, npc.z)).flatMap((matrix) => model.map((p) => p.clone().applyMatrix4(matrix)));
      expect(known(AIRFIELD_SKY, over(points, npc.y))(npc), npc.id).toBe(true);
      expect(RACE_SKY.rounds.filter((thing) => Math.hypot(thing.x - npc.x, thing.z - npc.z) < 0.01), npc.id).toEqual([]);
    }
  });
});

describe("what stops Milo at Skylark Airfield", () => {
  const solids = buildSolids();
  /** The roof of a hangar is a shell of its own, with ribs a hand thick on its inside. The hat boxes are steps. */
  const inRoof = ({ x, y, z }: THREE.Vector3) =>
    HANGARS.some((h) => Math.abs(x - h.x) < HANGAR.halfLength + 0.13 && Math.abs(Math.hypot(y - hangarPlace(h).y, z - h.z) - HANGAR.radius - HANGAR.thick / 2) < HANGAR.thick / 2 + 0.18);
  const drawn = new Map<string, THREE.Vector3[]>();
  beforeAll(() => {
    for (const [name, build] of Object.entries(PLACES)) drawn.set(name, spread(build()));
    drawn.set("the cargo plane", spread(stood(buildFreighter(), CARGO_PLANE)));
    // The friends' planes stand about till they fly in them.
    for (const { id } of PARKED_PLANES) {
      const { x, y, z, yaw, pitch, roll } = parkedPlace(id);
      const stood = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(pitch, yaw, roll, "YXZ")), new THREE.Vector3(1, 1, 1));
      drawn.set(`${id}'s plane`, [...spread(buildEmptyPlane(id).applyMatrix4(stood)), ...spread(buildPropeller().translate(...PROPELLER.at).applyMatrix4(stood))]);
    }
  });

  it("is there wherever something is drawn at the height of his body", () => {
    const loose = [...drawn].flatMap(([name, points]) => {
      const out = points.filter((p) => {
        const up = p.y - supportHeight(p.x, p.z);
        // Less than that he steps over; higher up than that nothing touches him.
        if (up < 0.42 || up > 1.15) return false;
        if (HAT_BOXES.some((box) => Math.hypot(p.x - box.x, p.z - box.z) < box.radius + 0.12)) return false;
        return !inRoof(p) && !solids.some((solid) => inside(solid, p, 0.13));
      });
      return out.slice(0, 4).map((p) => `${name} ${p.toArray().map((v) => v.toFixed(2)).join(" ")}`);
    });
    expect(loose).toEqual([]);
  });

  it("is nowhere that nothing is drawn", () => {
    // Sorted into squares of nine metres first: only what is drawn round about a solid is looked at.
    const squares = new Map<number, THREE.Vector3[]>();
    const square = (x: number, z: number) => Math.floor(x / 9) * 1000 + Math.floor(z / 9);
    for (const points of drawn.values()) {
      for (const p of points) {
        const key = square(p.x, p.z);
        const there = squares.get(key);
        if (there) there.push(p);
        else squares.set(key, [p]);
      }
    }
    for (const solid of solids) {
      const foot = solid.y - solid.half + 0.3;
      const about = [-9, 0, 9].flatMap((dx) => [-9, 0, 9].flatMap((dz) => squares.get(square(solid.x + dx, solid.z + dz)) ?? []));
      const near = about.filter((p) => Math.hypot(p.x - solid.x, p.z - solid.z) < 9 && p.y > foot && p.y < foot + 1.4);
      const round = solid.shape === "drum" ? Array.from({ length: 12 }, (_, i) => [Math.sin((i * Math.PI) / 6) * solid.radius, Math.cos((i * Math.PI) / 6) * solid.radius]) : [-0.95, -0.4, 0.4, 0.95].flatMap((t) => [[t * solid.halfWide, solid.halfDeep], [t * solid.halfWide, -solid.halfDeep], [solid.halfWide, t * solid.halfDeep], [-solid.halfWide, t * solid.halfDeep]]);
      const [sin, cos] = solid.shape === "drum" ? [0, 1] : [Math.sin(solid.yaw), Math.cos(solid.yaw)];
      for (const [u, v] of round) {
        const [x, z] = [solid.x + u * cos + v * sin, solid.z - u * sin + v * cos];
        // The parts of a house overlap, and what lies inside another part is not looked at.
        if (solids.some((other) => other !== solid && inside(other, { x, y: foot + 0.6, z }, -0.05))) continue;
        const closest = near.reduce((least, p) => Math.min(least, Math.hypot(p.x - x, p.z - z)), Infinity);
        expect(closest, `${solid.of} ${x.toFixed(1)} ${z.toFixed(1)}`).toBeLessThan(0.42);
      }
    }
  });

  it("stands on the ground, each a little way into it", () => {
    for (const solid of solids) {
      const ground = supportHeight(solid.x, solid.z);
      expect(solid.y - solid.half, solid.of).toBeLessThan(ground);
      expect(solid.y + solid.half, solid.of).toBeGreaterThan(ground + 0.45);
    }
  });
});
