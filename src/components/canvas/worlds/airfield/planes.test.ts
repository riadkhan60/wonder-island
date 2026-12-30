import * as THREE from "three";
import { beforeAll, describe, expect, it } from "vitest";
import { PLAYER } from "@/game/config/player";
import { PLANE } from "@/game/logic/plane";
import { AIRFIELD_FRIENDS, GLIDERS, PARKED_PLANES } from "@/game/world/airfield/layout";
import { getWorld } from "@/game/world/worlds";
import { apart, strength } from "@/test/colours";
import { miloBody, skeleton } from "@/test/miloBody";
import { bounds, corners, facesOf, floating, holes, lookingDownOn, paintedIn, ready, triangles } from "@/test/models";
import { getFriendModel } from "../../characters/friendParts";
import { heldPose } from "../../characters/miloRide";
import { finish } from "../../lib/background";
import { merge, topAt } from "../../lib/geometry";
import { simplifierReady } from "../../lib/simplify";
import { emblem } from "./emblems";
import { PLANES, PLANE_TRIM } from "./palette";
import {
  buildEmptyPlane,
  buildGliderRider,
  buildNest,
  buildPilot,
  buildPlane,
  buildPropeller,
  buildWheel,
  COCKPIT,
  GLIDER_SEATS,
  PLANE_HANDS,
  PLANE_SEAT,
  PLANE_WHEELS,
  pilotSeat,
  pilotSteps,
  planeSteps,
  PROPELLER,
  SIGN_AT,
  wholePlane,
  type Pilot,
} from "./planes";

const EVERYONE: readonly Pilot[] = ["milo", ...AIRFIELD_FRIENDS];
const sizeOf = (model: THREE.BufferGeometry) => bounds(corners(model));
const from = (p: THREE.Vector3) => p.toArray().map((v) => v.toFixed(2)).join(" ");
/** A plane just as it stands about: with its propeller, and Milo's with its wheels. */
function whole(pilot: Pilot): THREE.BufferGeometry {
  const wheels = pilot === "milo" ? PLANE_WHEELS.map((at) => buildWheel().translate(...at)) : [];
  return merge([buildPlane(pilot), buildPropeller().translate(...PROPELLER.at), ...wheels]);
}
/** How much of a plane is painted in a colour, as a share of all its faces. */
function painted(plane: THREE.BufferGeometry, colour: string): number {
  let [all, those] = [0, 0];
  const face = new THREE.Triangle();
  for (const { corners: [a, b, c], is } of facesOf(plane)) {
    const area = face.set(a, b, c).getArea();
    all += area;
    if (is(colour)) those += area;
  }
  return those / all;
}
/** The colour of a pilot's sign at a place in the drawing of it, read the right way round: the topmost of its layers there. */
function signAt(pilot: Pilot, right: number, up: number): string | null {
  const inside = (shape: THREE.Shape) => {
    const { shape: points } = shape.extractPoints(4);
    let within = false;
    points.forEach((a, i) => {
      const b = points[(i + points.length - 1) % points.length];
      if (a.y > up !== b.y > up && right < ((b.x - a.x) * (up - a.y)) / (b.y - a.y) + a.x) within = !within;
    });
    return within;
  };
  return emblem(pilot).findLast(({ shape }) => inside(shape))?.color ?? null;
}
/** How far a place in the hole is from its middle, as a share of the way to its edge at that height. */
function inHole({ x, y, z }: THREE.Vector3): number {
  const up = Math.min(1, Math.max(0, (y - COCKPIT.floor) / (COCKPIT.rim - COCKPIT.floor)));
  const [across, along] = COCKPIT.narrows.map((least) => least + (1 - least) * up);
  return Math.hypot(x / (COCKPIT.halfX * across), (z - COCKPIT.z) / (COCKPIT.halfZ * along));
}

describe("a plane", () => {
  it.each(EVERYONE)("of %s's stands on its wheels, reaches as far as the rules have it, and costs little", (pilot) => {
    const plane = whole(pilot);
    const { min, max } = sizeOf(plane);
    expect(min.y).toBeGreaterThan(-0.002);
    expect(min.y).toBeLessThan(0.01);
    // As wide as the wings that brush past things.
    for (const side of [max.x, -min.x]) {
      expect(side).toBeGreaterThan(PLANE.wing - 0.08);
      expect(side).toBeLessThanOrEqual(PLANE.wing + 0.01);
    }
    expect(max.z - min.z).toBeGreaterThan(2.9);
    expect(max.z - min.z).toBeLessThan(3.8);
    expect(max.z).toBeLessThan(1.7);
    expect(max.y).toBeLessThanOrEqual(PARKED_PLANES[0].height);
    expect(triangles(buildPlane(pilot))).toBeLessThan(pilot === "milo" ? 2400 : 2300);
    ready(plane);
  });

  it.each(EVERYONE)("of %s's shows its good side to whoever looks at it, with nothing of it hanging in the air", (pilot) => {
    const plane = whole(pilot);
    expect(holes(plane, 900).slice(0, 6)).toEqual([]);
    expect(floating(plane).slice(0, 6)).toEqual([]);
  });

  it.each(EVERYONE)("of %s's is the same on the left as on the right", (pilot) => {
    const points = corners(buildPlane(pilot));
    const { min, max } = bounds(points);
    expect(max.x).toBeCloseTo(-min.x, 3);
    const wing = (side: number) => points.filter((p) => p.x * side > 0.6).length;
    expect(Math.abs(wing(1) - wing(-1))).toBeLessThan(points.length * 0.02);
  });

  it("is in a colour of its pilot's own, that nobody takes for another's, and only Milo's is yellow", () => {
    for (const a of EVERYONE) {
      const plane = buildPlane(a);
      expect(painted(plane, PLANES[a].color), a).toBeGreaterThan(0.33);
      expect(painted(plane, PLANES[a].tip), a).toBeGreaterThan(0.05);
      expect(apart(PLANES[a].color, PLANES[a].tip), `the tips of ${a}'s`).toBeGreaterThan(0.12);
      for (const b of EVERYONE) if (a !== b) expect(apart(PLANES[a].color, PLANES[b].color), `${a} and ${b}`).toBeGreaterThan(0.1);
      const { h } = new THREE.Color(PLANES[a].color).getHSL({ h: 0, s: 0, l: 0 }, THREE.SRGBColorSpace);
      expect(strength(PLANES[a].color) > 0.1 && h > 0.1 && h < 0.18, a).toBe(a === "milo");
    }
  });

  it("has a sign of its own on both wings and on its fin, so that the colour is not all there is to know it by", () => {
    const shapes = new Set<string>();
    for (const pilot of EVERYONE) {
      const plane = buildPlane(pilot);
      const inks: string[] = Object.values(PLANES[pilot].sign);
      const seen = lookingDownOn(facesOf(plane));
      const shape: string[] = [];
      for (const side of [-1, 1]) {
        const { x, z, size } = SIGN_AT.wing;
        let ink = 0;
        for (let i = -6; i <= 6; i++) {
          for (let j = -6; j <= 6; j++) {
            const face = seen(side * x + (i / 6) * size, z + (j / 6) * size + 1e-4);
            const layer = face === null ? -1 : inks.findIndex((colour) => face.is(colour));
            if (layer >= 0) ink++;
            if (side === 1) shape.push(layer < 0 ? "." : String(layer));
          }
        }
        expect(ink, `${pilot}'s ${side < 0 ? "right" : "left"} wing`).toBeGreaterThan(24);
      }
      for (const colour of inks) expect(paintedIn(plane, colour).some((p) => p.y > 1.15), `${pilot}'s fin`).toBe(true);
      expect(apart(inks[0], PLANES[pilot].color), `${pilot}'s sign`).toBeGreaterThan(0.12);
      for (let i = 1; i < inks.length; i++) expect(apart(inks[i], inks[i - 1]), `${pilot}'s sign`).toBeGreaterThan(0.06);
      // No two have the same drawing, whatever their colours: they differ in many of the places looked at.
      for (const other of shapes) expect([...other].filter((c, i) => c !== shape[i]).length, pilot).toBeGreaterThan(14);
      shapes.add(shape.join(""));
    }
    expect(shapes.size).toBe(EVERYONE.length);
  });
});

describe("the signs on the planes", () => {
  const inks = (pilot: Pilot) => emblem(pilot).map((layer) => layer.color);
  /** How much of a sign is painted just as it is drawn: of all the places looked at, those with the same colour, or none. */
  function asDrawn(pilot: Pilot, painted: (right: number, up: number) => string | null): number {
    let [right, all] = [0, 0];
    for (let i = -7; i <= 7; i++) {
      for (let j = -7; j <= 7; j++) {
        const [u, v] = [i / 7.3, j / 7.3 + 0.004];
        const [drawn, seen] = [signAt(pilot, u, v), painted(u, v)];
        if (drawn === null && seen === null) continue;
        all++;
        if (drawn === seen) right++;
      }
    }
    return right / all;
  }

  it.each(EVERYONE)("are read the right way up on %s's wings by whoever flies behind, and on the fin from either side", (pilot) => {
    const plane = buildPlane(pilot);
    const from = (faces: ReturnType<typeof facesOf>) => {
      const seen = lookingDownOn(faces);
      return (x: number, z: number) => inks(pilot).find((colour) => seen(x, z)?.is(colour)) ?? null;
    };
    const above = from(facesOf(plane));
    for (const side of [-1, 1]) {
      const { x, z, size } = SIGN_AT.wing;
      // Whoever looks along +z has −x at their right, and what lies further ahead is higher in what they read.
      expect(asDrawn(pilot, (right, up) => above(side * x - right * size, z + up * size)), `the ${side < 0 ? "right" : "left"} wing`).toBeGreaterThan(0.86);
      // The fin turned to lie face up, its top still at +z: whoever stands beside it has the way it is read to their right.
      const fin = from(facesOf(plane.clone().rotateY((-side * Math.PI) / 2).rotateX(-Math.PI / 2)).filter((face) => face.middle.y > 0));
      const { y, z: along, size: small } = SIGN_AT.fin;
      expect(asDrawn(pilot, (right, up) => fin(-side * along + right * small, -(y + up * small))), `the fin from ${side < 0 ? "its right" : "its left"}`).toBeGreaterThan(0.8);
    }
  });
});

describe("Milo in Buttercup", () => {
  const sitting = (steer = 0) =>
    heldPose("sit", [
      [-PLANE_HANDS[0], PLANE_HANDS[1] - PLANE_SEAT.y, PLANE_HANDS[2] - PLANE_SEAT.z],
      [PLANE_HANDS[0], PLANE_HANDS[1] - PLANE_SEAT.y, PLANE_HANDS[2] - PLANE_SEAT.z],
    ], { steer, speed: 14, time: 0.3, cheer: 0 });
  const seated = (p: THREE.Vector3) => p.clone().add(new THREE.Vector3(0, PLANE_SEAT.y, PLANE_SEAT.z));

  it("sits as high as the rules have him, on a cushion, with a paw on each grip, and nothing of him goes through her sides", () => {
    const plane = buildPlane("milo");
    expect(PLANE_SEAT.y + PLAYER.centerHeight).toBeCloseTo(PLANE.seat, 9);
    expect(topAt(plane, 0, PLANE_SEAT.z)).toBeCloseTo(PLANE_SEAT.y, 2);
    for (const steer of [-1, 0, 1]) {
      const pose = sitting(steer);
      for (const i of [0, 1]) {
        const grip = new THREE.Vector3((i === 0 ? -1 : 1) * PLANE_HANDS[0], PLANE_HANDS[1], PLANE_HANDS[2]);
        expect(seated(skeleton(pose).paw(i)).distanceTo(grip), `paw ${i} steering ${steer}`).toBeLessThan(0.1);
      }
      const out = miloBody(pose).flatMap(({ what, points }) => points.map(seated).filter((p) => p.y < COCKPIT.rim && inHole(p) > 1).map((p) => `${what} ${from(p)}`));
      expect(out.slice(0, 5)).toEqual([]);
      // His face is well clear of her windscreen, and nothing of her hides it from whoever stands before her.
      const nose = seated(skeleton(pose).nose());
      const before = corners(plane).filter((p) => p.z > nose.z && Math.abs(p.x) < 0.3);
      expect(nose.y - Math.max(...before.map((p) => p.y))).toBeGreaterThan(0.08);
    }
    for (const side of [-1, 1]) {
      const grip = bounds(paintedIn(plane, PLANE_TRIM.grip).filter((p) => p.x * side > 0)).getCenter(new THREE.Vector3());
      expect(grip.distanceTo(new THREE.Vector3(side * PLANE_HANDS[0], PLANE_HANDS[1], PLANE_HANDS[2]))).toBeLessThan(0.05);
    }
  });

  it("has floats to land on the sea with, one on either side, that reach nearly as low as her wheels, and nobody else has", () => {
    for (const pilot of EVERYONE) {
      const floats = paintedIn(buildPlane(pilot), PLANE_TRIM.float).filter((p) => p.y < 0.4);
      expect(floats.length > 0, pilot).toBe(pilot === "milo");
      if (pilot !== "milo") continue;
      for (const side of [-1, 1]) {
        const { min, max } = bounds(floats.filter((p) => p.x * side > 0));
        expect(min.y).toBeGreaterThan(0.01);
        expect(min.y).toBeLessThan(0.08);
        // Long, and well apart from each other, or she would tip over.
        expect(max.z - min.z).toBeGreaterThan(1.5);
        expect(Math.abs(min.x + max.x) / 2).toBeGreaterThan(0.5);
      }
    }
  });

  it("rolls on four wheels that touch the ground, each at a float", () => {
    expect(PLANE_WHEELS).toHaveLength(4);
    const { min, max } = sizeOf(buildWheel());
    for (const [x, y] of PLANE_WHEELS) {
      expect(y).toBeCloseTo(max.y, 6);
      expect(Math.abs(x)).toBeGreaterThan(0.5);
      expect(Math.abs(x) + max.x).toBeLessThan(1);
    }
    expect(min.y).toBeCloseTo(-max.y, 6);
    expect(max.y).toBeCloseTo(max.z, 1);
    // A wheel that is the same all round would not be seen to roll: going round on either side of it one meets five bars.
    for (const side of [-1, 1]) {
      const seen = lookingDownOn(facesOf(buildWheel().rotateZ((side * Math.PI) / 2)));
      const round = Array.from({ length: 60 }, (_, i) => seen(0.065 * Math.sin((i / 60) * Math.PI * 2 + 0.01), 0.065 * Math.cos((i / 60) * Math.PI * 2 + 0.01))!.is(PLANE_TRIM.hub));
      expect(round.filter((bar, i) => bar && !round[(i + 1) % 60])).toHaveLength(5);
    }
    expect(triangles(buildWheel())).toBeLessThan(180);
  });
});

describe("the propeller", () => {
  it.each(EVERYONE)("turns clear of the ground and of everything of %s's plane, right in front of its nose", (pilot) => {
    const blades = corners(buildPropeller());
    const far = Math.max(...blades.map((p) => Math.hypot(p.x, p.y)));
    expect(far).toBeCloseTo(PROPELLER.radius, 1);
    expect(PROPELLER.at[1] - far).toBeGreaterThan(0.12);
    const [back, front] = [Math.min(...blades.map((p) => p.z)), Math.max(...blades.map((p) => p.z))];
    const swept = corners(buildPlane(pilot)).filter((p) => {
      const out = Math.hypot(p.x - PROPELLER.at[0], p.y - PROPELLER.at[1]);
      const z = p.z - PROPELLER.at[2];
      return z > back - 0.02 && z < front + 0.02 && out > 0.2 && out < far + 0.03;
    });
    expect(swept.slice(0, 3).map(from)).toEqual([]);
  });

  it("has blades that are turned a little about their length, as those of every propeller are", () => {
    const halfway = corners(buildPropeller()).filter((p) => Math.hypot(p.x, p.y) > 0.25 && Math.hypot(p.x, p.y) < 0.55).map((p) => p.z);
    expect(Math.max(...halfway) - Math.min(...halfway)).toBeGreaterThan(0.05);
  });

  it("is the same after a third of a turn, and light", () => {
    const at = (geometry: THREE.BufferGeometry) => corners(geometry).map(from).sort();
    const turned = buildPropeller().rotateZ((Math.PI * 2) / 3);
    const [a, b] = [at(buildPropeller()), at(turned)];
    expect(b.filter((p) => !a.includes(p)).length).toBeLessThan(a.length * 0.1);
    expect(triangles(buildPropeller())).toBeLessThan(260);
  });
});

describe("the friends in their planes", () => {
  it.each(AIRFIELD_FRIENDS)("have %s sat with eyes over the rim, both hands at the grips and nothing of them hanging out", (id) => {
    const pilot = buildPilot(id);
    const plane = buildPlane(id);
    const { scale, sunk, arms, forward } = pilotSeat(id);
    const model = getFriendModel(getWorld("airfield").npcs.find((npc) => npc.id === id)!.species);
    const box = sizeOf(pilot);
    expect(box.min.y).toBeGreaterThan(COCKPIT.floor);
    expect(box.min.y).toBeLessThan(COCKPIT.rim);
    expect((model.rig.eyes[1] - sunk) * scale).toBeGreaterThan(0.28);
    expect(box.max.y).toBeLessThan(2.5);
    expect(scale).toBeGreaterThan(0.45);
    expect(scale).toBeLessThan(0.75);
    // Where they are cut off is inside the hole, or under the deck where a tail goes through it: nobody sees the cut.
    const cut = corners(pilot).filter((p) => p.y < box.min.y + 1e-3 && inHole(p) >= 1 && !((topAt(plane, p.x, p.z) ?? -1) > p.y));
    expect(cut.slice(0, 4).map(from)).toEqual([]);
    expect(Math.abs(forward)).toBeLessThan(0.5);
    // Nobody reaches out past the roots of the wings.
    for (const p of corners(pilot)) expect(Math.abs(p.x), from(p)).toBeLessThan(0.85);
    expect(arms).toHaveLength(2);
    for (const { shoulder, hand } of arms) {
      const grip = new THREE.Vector3(Math.sign(shoulder.x) * PLANE_HANDS[0], PLANE_HANDS[1], PLANE_HANDS[2]);
      expect(Math.hypot(hand.y - grip.y, hand.z - grip.z), `${id}'s hand`).toBeLessThan(0.1);
      expect(Math.abs(hand.x - grip.x), `${id}'s hand to the side`).toBeLessThan(0.34);
    }
  });

  it("park their planes as they fly them, with nobody aboard, and Suki's with the cups for her gliders", () => {
    for (const id of AIRFIELD_FRIENDS) {
      const parked = buildEmptyPlane(id);
      expect(triangles(parked)).toBe(triangles(buildPlane(id)) + (id === "suki" ? triangles(buildNest()) : 0));
      expect(sizeOf(parked).min.y).toBeCloseTo(0, 2);
      // The hole is empty.
      expect(topAt(parked, 0, PLANE_SEAT.z)).toBeCloseTo(PLANE_SEAT.y, 2);
    }
  });
});

describe("the little gliders, flying with Suki", () => {
  it("sit in five snug cups on her plane, each with its eyes out over the rim, clear of her and of each other", () => {
    expect(GLIDER_SEATS).toHaveLength(GLIDERS.length);
    const rider = buildGliderRider();
    const size = sizeOf(rider);
    expect(size.min.y).toBeLessThan(0);
    expect(size.max.y).toBeGreaterThan(0.18);
    const nest = buildNest();
    const suki = corners(buildPilot("suki"));
    const plane = buildPlane("suki");
    for (const [i, [x, y, z]] of GLIDER_SEATS.entries()) {
      // The cup holds what is down in it, and stands on the plane.
      expect(topAt(nest, x, z)!).toBeLessThanOrEqual(y + 1e-6);
      expect(topAt(nest, x, z)!).toBeGreaterThan(y - 0.1);
      expect(topAt(plane, x, z)!, `under glider ${i}`).toBeGreaterThan(y - 0.24);
      expect(topAt(plane, x, z)!, `under glider ${i}`).toBeLessThan(y);
      for (const [j, other] of GLIDER_SEATS.entries()) if (j > i) expect(Math.hypot(x - other[0], z - other[2]), `gliders ${i} and ${j}`).toBeGreaterThan(0.3);
      const middle = new THREE.Vector3(x, y + 0.12, z);
      expect(Math.min(...suki.map((p) => p.distanceTo(middle))), `Suki and glider ${i}`).toBeGreaterThan(0.12);
      expect(Math.abs(x)).toBeLessThan(PLANE.wing - 0.3);
      // Behind Suki or beside her, never before her eyes nor near the propeller.
      expect(z, `glider ${i}`).toBeLessThan(Math.abs(x) > 0.5 ? 0.5 : COCKPIT.z - COCKPIT.halfZ);
    }
    expect(triangles(nest)).toBeLessThan(700);
    expect(triangles(rider)).toBeLessThan(1100);
  });
});

describe("the field of the Ring Race", () => {
  beforeAll(async () => {
    expect(await simplifierReady()).toBe(true);
  });

  it("is made ready a friend at a time, each simpler the further off it is drawn, and light enough all together", () => {
    let [near, far, parked] = [0, 0, 0];
    for (const id of AIRFIELD_FRIENDS) {
      // The plane and whoever flies it, each by itself, so that the same plane stands about empty between the races.
      for (const [what, made, whole] of [["the plane", planeSteps(id, true), buildEmptyPlane(id)], ["the pilot", pilotSteps(id, true), buildPilot(id)]] as const) {
        const levels = finish(made);
        expect(levels.length).toBeGreaterThan(2);
        const costs = levels.map((shape) => triangles(shape));
        expect(costs[0]).toBeGreaterThan(triangles(whole) * 0.97);
        // Yasmin's many locks of hair stay as they are however far off she is, so the last step has a little less to save.
        for (let i = 1; i < costs.length; i++) expect(costs[i], `${what} of ${id} at level ${i}`).toBeLessThan(costs[i - 1] * (i < costs.length - 1 ? 0.9 : 0.92));
        near += costs[1];
        far += costs[costs.length - 1];
        if (what === "the plane") parked += costs[costs.length - 1];
        // The same size and place at every level: nothing jumps as it comes nearer.
        const first = sizeOf(levels[0]);
        for (const shape of levels) for (const side of ["min", "max"] as const) expect(sizeOf(shape)[side].distanceTo(first[side]), `${what} of ${id}`).toBeLessThan(0.15);
      }
    }
    expect(near).toBeLessThan(28000);
    expect(far).toBeLessThan(10000);
    expect(parked).toBeLessThan(5500);
  });

  it("begins with every plane as it is, so that all of them stand there at once, and the simpler shapes join them one by one", () => {
    const levels = [wholePlane("quinn")];
    expect(triangles(levels[0])).toBeGreaterThan(triangles(buildEmptyPlane("quinn")) * 0.97);
    const [whole] = levels;
    const steps = planeSteps("quinn", true, levels);
    const counts = new Set<number>();
    for (;;) {
      const { done } = steps.next();
      counts.add(levels.length);
      expect(levels[0]).toBe(whole);
      if (done) break;
    }
    expect([...counts]).toEqual([1, 2, 3, 4, 5]);
  });

  it("is made as it is where the browser cannot make shapes simpler", () => {
    expect(finish(planeSteps("amelia", false))).toHaveLength(1);
    expect(finish(pilotSteps("amelia", false))).toHaveLength(1);
  });
});
