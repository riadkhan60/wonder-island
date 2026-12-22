import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { BRIDGE_RAIL_INSET } from "@/game/world/props";
import { BRIDGES, CLOCK_TOWER, ENGINE_SHED, HALTS, HOME, MAILBAGS, SIGNAL_BOX, STATION, STEPS, WATER_TOWER } from "@/game/world/railway/layout";
import { FERN_BED, PLATFORM, TUNNEL } from "@/game/world/railway/sites";
import { BASE_HEIGHT } from "@/game/world/railway/terrain";
import { bounds, corners, out, paintedIn, reach, reads, ready, standingAt, triangles } from "@/test/models";
import { topAt } from "../../lib/geometry";
import {
  BORE, buildBarrier, buildCarriageHome, buildClockFace, buildClockTower, buildEngineShed, buildFernBed, buildHalt, buildHand, buildLandmarks, buildMailbags, buildPlatform,
  buildSignalBox, buildStation, buildTrunks, buildTunnel, buildViaduct, buildWaterTower, HALT_SIGN, hillHeight, SPAN, TOWER_SIZE,
} from "./landmarks";
import { CARRIAGE, CLOCK_FACE, PAINT } from "./palette";

const [viaduct] = BRIDGES;
const FRONT = [new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 1, 0)] as const;

const PLACED: [string, () => THREE.BufferGeometry, number, number][] = [
  ["station", buildStation, STATION.radius, 3400],
  ["clock tower", buildClockTower, CLOCK_TOWER.radius, 2800],
  ["engine shed", buildEngineShed, ENGINE_SHED.radius, 1900],
  ["signal box", buildSignalBox, SIGNAL_BOX.radius, 1300],
  ["water tower", buildWaterTower, WATER_TOWER.radius, 900],
  ["halt", () => buildHalt(6), 0.8, 900],
  ["barrier", () => buildBarrier(1), 0.6, 400],
  ["ferns", buildFernBed, FERN_BED.radius + 1.1, 1400],
  ["carriage", buildCarriageHome, HOME.radius, 2600],
];

describe("the landmarks of Whistle Junction", () => {
  it.each(PLACED)("builds the %s whole, on the ground, inside its round and for few triangles", (_name, build, radius, budget) => {
    const model = build();
    ready(model);
    const points = corners(model);
    expect(triangles(model)).toBeLessThan(budget);
    // Its walls keep inside its round; eaves high over Milo's head may reach a little past it.
    expect(reach(points.filter((p) => p.y < 2.2))).toBeLessThanOrEqual(radius + 0.02);
    expect(reach(points)).toBeLessThan(radius + 0.75);
    const { min } = bounds(points);
    expect(min.y).toBeLessThan(0.05);
    expect(min.y).toBeGreaterThan(-0.5);
  });

  it("builds every one as sound geometry, with no broken numbers", () => {
    for (const model of [buildPlatform(), buildTunnel(), buildViaduct(viaduct), buildLandmarks(), buildTrunks(STEPS[0]), buildMailbags(MAILBAGS[0])]) ready(model);
  });

  it("puts all that stands still in one piece, each where the map says", () => {
    const all = buildLandmarks();
    expect(triangles(all)).toBeLessThan(26000);
    const door = paintedIn(all, CARRIAGE.door);
    const middle = new THREE.Vector3(HOME.x + Math.sin(HOME.yaw), HOME.y + 1.4, HOME.z + Math.cos(HOME.yaw));
    expect(door.some((p) => p.distanceTo(middle) < 1.4)).toBe(true);
    const face = paintedIn(all, CLOCK_FACE.face).map((p) => p.clone());
    const clock = standingAt(CLOCK_TOWER)(new THREE.Vector3(0, TOWER_SIZE.clock.y, TOWER_SIZE.clock.out));
    expect(face.some((p) => p.distanceTo(clock) < TOWER_SIZE.clock.radius + 0.1)).toBe(true);
  });
});

describe("Gilbert's clock", () => {
  const { radius } = TOWER_SIZE.clock;
  it("has its twelve numbers in their places, the right way up", () => {
    const ink = paintedIn(buildClockFace(radius), CLOCK_FACE.ink);
    for (let hour = 1; hour <= 12; hour++) {
      const angle = (hour / 12) * Math.PI * 2;
      const at = new THREE.Vector3(Math.sin(angle) * radius * 0.74, Math.cos(angle) * radius * 0.74, 0);
      // Its strokes only: the marks round the edge lie at another height.
      const near = ink.filter((p) => Math.abs(p.z - 0.045) < 1e-4 && Math.hypot(p.x - at.x, p.y - at.y) < radius * 0.19);
      expect(reads(near, FRONT[0], FRONT[1], String(hour), { size: radius * 0.21, weight: radius * 0.035 }), String(hour)).toBe(true);
    }
  });

  it("has a short broad hour hand and a long slim minute hand, neither hiding behind the other nor in the face", () => {
    const hour = bounds(corners(buildHand("hour", radius)));
    const minute = bounds(corners(buildHand("minute", radius)));
    const face = bounds(corners(buildClockFace(radius)));
    expect(minute.max.y).toBeGreaterThan(hour.max.y * 1.4);
    expect(minute.max.y).toBeLessThan(radius);
    expect(hour.max.x).toBeGreaterThan(minute.max.x);
    expect(paintedIn(buildHand("hour", radius), CLOCK_FACE.hour)[0].z).toBeGreaterThan(face.max.z);
    expect(paintedIn(buildHand("minute", radius), CLOCK_FACE.minute)[0].z).toBeGreaterThan(paintedIn(buildHand("hour", radius), CLOCK_FACE.hour)[0].z);
  });
});

describe("the halts", () => {
  it.each(HALTS.map((halt) => halt.number))("writes a big %i to be read from the south, clear of its own post", (number) => {
    const ink = paintedIn(buildHalt(number), PAINT.ink);
    const front = ink.filter((p) => p.z > 0);
    expect(reads(front, FRONT[0], FRONT[1], String(number), { size: HALT_SIGN.radius * 1.05, weight: HALT_SIGN.radius * 0.1 })).toBe(true);
    for (const p of ink) expect(Math.hypot(p.x, p.y - HALT_SIGN.y)).toBeLessThan(HALT_SIGN.radius * 0.86);
  });
});

describe("the platform, the tunnel and the viaduct", () => {
  it("lays the platform flat, just over the ground, on its own ground", () => {
    const box = bounds(corners(buildPlatform()));
    expect(box.max.y).toBeLessThan(BASE_HEIGHT + 0.05);
    expect(box.min.y).toBeGreaterThan(BASE_HEIGHT + 0.01);
    expect([box.min.x, box.max.x, box.min.z, box.max.z]).toEqual([PLATFORM.west, PLATFORM.east, expect.closeTo(PLATFORM.north, 4), expect.closeTo(PLATFORM.south, 4)]);
  });

  it("leaves a way through the hill, high enough for an engine and its steam, under a roof all along", () => {
    const tunnel = buildTunnel();
    const points = corners(tunnel);
    for (const p of points) if (Math.abs(p.x) < TUNNEL.halfBore - 0.15 && p.y > 0) expect(Math.hypot(p.x / TUNNEL.halfBore, Math.max(0, p.y - BORE.spring) / (BORE.top - BORE.spring)), `${p.x}, ${p.y}`).toBeGreaterThan(0.8);
    expect(BORE.top).toBeGreaterThan(5);
    // The hill covers the vault everywhere between its two walls.
    for (let z = -TUNNEL.halfLength + 1; z <= TUNNEL.halfLength - 1; z += 0.8) for (let x = -4.4; x <= 4.4; x += 0.8) expect(topAt(tunnel, x, z)!, `${x}, ${z}`).toBeGreaterThan(BORE.spring + (BORE.top - BORE.spring) * Math.sqrt(1 - (x / TUNNEL.halfBore) ** 2));
    expect(triangles(tunnel)).toBeLessThan(3200);
  });

  it("slopes the hill down to the ground all round", () => {
    expect(hillHeight(0, 0)).toBeCloseTo(TUNNEL.height, 5);
    for (const [x, z] of [[TUNNEL.halfWidth, 0], [-TUNNEL.halfWidth, 3], [TUNNEL.halfWidth, -8]]) expect(hillHeight(x, z)).toBeLessThan(0.05);
  });

  it("decks the viaduct at the height Milo walks at, with its walls where he is stopped", () => {
    const model = buildViaduct(viaduct);
    for (const z of [-9.5, -3, 0, 4, 9.5]) for (const x of [-3, 0, 3]) expect(Math.abs(topAt(model, x, z)! - viaduct.startHeight)).toBeLessThan(0.05);
    const wall = viaduct.width / 2 - BRIDGE_RAIL_INSET;
    expect(topAt(model, wall, 1)).toBeCloseTo(viaduct.startHeight + SPAN.parapet, 1);
    const box = bounds(corners(model));
    expect(box.min.y).toBeLessThan(-1);
    expect(triangles(model)).toBeLessThan(1200);
  });
});

describe("things to climb and bounce on", () => {
  it.each(STEPS.map((step) => [step.id, step] as const))("piles the trunks of %s to a flat top at just its height, inside its round", (_id, step) => {
    const pile = buildTrunks(step);
    for (const [x, z] of [[0, 0], [0.2, 0.3], [-0.2, -0.4]]) expect(topAt(pile, x, z)!).toBeCloseTo(step.height, 1);
    for (const p of corners(pile)) {
      expect(p.y).toBeLessThan(step.height + 0.02);
      expect(out(p)).toBeLessThan(step.radius + 0.03);
    }
  });

  it("heaps the mailbags to the height they bounce from, inside their round", () => {
    const [bags] = MAILBAGS;
    const heap = buildMailbags(bags);
    expect(Math.abs(topAt(heap, 0.1, 0.5)! - bags.capHeight)).toBeLessThan(0.06);
    expect(reach(corners(heap))).toBeLessThan(bags.capRadius + 0.25);
    expect(triangles(heap)).toBeLessThan(3600);
  });
});
