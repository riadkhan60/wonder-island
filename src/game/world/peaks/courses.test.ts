import { describe, expect, it } from "vitest";
import { poseAt, type TrackPose } from "../track";
import {
  CABIN_PATH,
  CABLE_CAR,
  CLIMBING_WALL,
  COURSES,
  NEST,
  PADDOCK,
  SKY_CLEARANCE,
  SKY_CORRIDOR,
  SKY_JOIN,
  SKY_SITES,
  SKY_TRACK,
} from "./courses";
import { CRAG_ROCK, FORK_MARKERS, MEADOW_FIELD, MEADOW_GATE, NPCS, STARS } from "./layout";
import { RUN_FINISH, RUN_FORKS, RUN_TRACK, runHalfWidth } from "./run";
import { CABLE_LINE, CREST_WEST, MEADOW, SLED_RUN, STATIONS } from "./sites";
import { groundAt, terrainHeight, terrainSlopeDegrees } from "./terrain";

type Spot = { x: number; z: number };
const apart = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.z - b.z);
const friend = (id: string) => NPCS.find((n) => n.id === id)!;
const star = (id: string) => STARS.find((s) => s.id === id)!;
const runAt = (s: number) => poseAt(RUN_TRACK, s);
const groundUnder = (p: Spot) => terrainHeight(p.x, p.z);
/** A spot `side` to the right of a point of a track, as something travelling along it sees it. */
const toTheRight = (p: TrackPose, side: number): Spot => ({ x: p.x - p.dirZ * side, z: p.z + p.dirX * side });

/** How many degrees the run turns over the stretch from `from` to `to`, bend by bend. */
function turning(from: number, to: number): number {
  let total = 0;
  for (let s = from; s < to; s += 0.5) {
    const a = runAt(s);
    const b = runAt(s + 0.5);
    total += Math.abs(Math.atan2(a.dirX * b.dirZ - a.dirZ * b.dirX, a.dirX * b.dirX + a.dirZ * b.dirZ));
  }
  return (total * 180) / Math.PI;
}

describe("the sled run", () => {
  it("starts at the gate on the west end of the crest and ends by Yuki in the meadow below", () => {
    const start = runAt(0);
    expect(apart(start, CREST_WEST)).toBeLessThan(0.01);
    expect(groundUnder(start)).toBeGreaterThan(19);
    const end = runAt(RUN_TRACK.length);
    expect(groundUnder(end)).toBeLessThan(2);
    expect(apart(end, friend("yuki"))).toBeLessThan(6);
    expect(RUN_TRACK.length).toBeGreaterThan(55);
    expect(RUN_TRACK.length).toBeLessThan(80);
  });

  it("runs downhill all the way and never bumps up, so a sled never has to climb", () => {
    let drop = 0;
    for (let s = 0; s + 0.5 <= RUN_TRACK.length; s += 0.5) {
      const here = groundUnder(runAt(s));
      const next = groundUnder(runAt(s + 0.5));
      expect(next - here, `at ${s}`).toBeLessThan(0.03);
      drop += here - next;
    }
    expect(drop).toBeGreaterThan(18);
  });

  it("leans a sled only a little to either side, because it runs straight down the mountain", () => {
    for (let s = 0; s <= RUN_TRACK.length; s += 1) {
      const p = runAt(s);
      const width = runHalfWidth(s);
      const left = groundUnder(toTheRight(p, -width));
      const right = groundUnder(toTheRight(p, width));
      const lean = (Math.atan2(Math.abs(left - right), 2 * width) * 180) / Math.PI;
      expect(lean, `at ${s}`).toBeLessThan(12);
    }
  });

  it("splits round three things, well apart, each where the run hardly bends, so left and right are plain", () => {
    expect(RUN_FORKS.map((fork) => fork.kind)).toEqual(["snowman", "rock", "pine"]);
    expect(RUN_FORKS[0].at).toBeGreaterThan(12);
    for (let i = 1; i < RUN_FORKS.length; i++) expect(RUN_FORKS[i].at - RUN_FORKS[i - 1].at).toBeGreaterThanOrEqual(14);
    for (const fork of RUN_FORKS) {
      expect(turning(fork.at - SLED_RUN.forkReach, fork.at + SLED_RUN.forkReach), fork.id).toBeLessThan(20);
    }
    expect(RUN_FORKS[RUN_FORKS.length - 1].at).toBeLessThan(RUN_FINISH - SLED_RUN.forkReach);
  });

  it("widens round each fork, leaving a lane wide enough for a sled on either side of what stands there", () => {
    for (const [i, fork] of RUN_FORKS.entries()) {
      expect(runHalfWidth(fork.at)).toBeCloseTo(SLED_RUN.forkHalfWidth, 5);
      const marker = FORK_MARKERS[i];
      expect(marker.id).toBe(fork.id);
      expect(apart(marker, runAt(fork.at))).toBeLessThan(0.01);
      // A sled is a little over a step wide.
      expect(SLED_RUN.forkHalfWidth - marker.radius).toBeGreaterThan(3);
    }
    // Away from every fork, the run is its usual width.
    expect(runHalfWidth((RUN_FORKS[0].at + RUN_FORKS[1].at) / 2)).toBeCloseTo(SLED_RUN.halfWidth, 5);
  });

  it("is packed snow all the way down, even across the green meadow at the bottom", () => {
    for (let s = 0; s <= RUN_TRACK.length; s += 2) {
      const p = runAt(s);
      expect(groundAt(p.x, p.z), `at ${s}`).toBe("snow");
    }
    const bottom = runAt(RUN_TRACK.length);
    expect(groundAt(bottom.x + 12, bottom.z)).toBe("grass");
  });

  it("puts the finish line before the end, on the flat, so the sleds have room to slow to a stop", () => {
    expect(RUN_FINISH).toBeGreaterThan(RUN_TRACK.length - 10);
    expect(RUN_FINISH).toBeLessThan(RUN_TRACK.length - 4);
    for (let s = RUN_FINISH; s <= RUN_TRACK.length; s += 1) expect(terrainSlopeDegrees(runAt(s).x, runAt(s).z)).toBeLessThan(4);
    expect(COURSES.sledRun.finish).toBe(RUN_FINISH);
    expect(COURSES.sledRun.forks).toBe(RUN_FORKS);
  });

  it("has a star on it halfway down, for a child who walks there", () => {
    const s = star("peaks-star-run");
    const nearest = Math.min(...Array.from({ length: Math.ceil(RUN_TRACK.length) }, (_, i) => apart(s, runAt(i))));
    expect(nearest).toBeLessThan(1);
    expect(s.y - groundUnder(s)).toBeLessThan(1.6);
  });
});

describe("the eagle's loop", () => {
  const sampled = Array.from({ length: Math.ceil(SKY_TRACK.length) }, (_, i) => poseAt(SKY_TRACK, i));

  it("flies high over the ground, below and to the sides, however low and wide a child steers Skye", () => {
    for (const p of sampled) {
      let highest = -Infinity;
      for (let side = -(SKY_CORRIDOR.side + SKY_CLEARANCE.side); side <= SKY_CORRIDOR.side + SKY_CLEARANCE.side; side += 0.5) {
        highest = Math.max(highest, groundUnder(toTheRight(p, side)));
      }
      expect(p.y - SKY_CORRIDOR.down - SKY_CLEARANCE.below - highest, `${p.x.toFixed(0)}, ${p.z.toFixed(0)}`).toBeGreaterThan(0);
    }
  });

  it("flies over Gus's rock with room to spare, and far from the cable car's cable", () => {
    for (const p of sampled) {
      if (apart(p, CRAG_ROCK) < CRAG_ROCK.radius + SKY_CORRIDOR.side + SKY_CLEARANCE.side) {
        expect(p.y - SKY_CORRIDOR.down - SKY_CLEARANCE.below).toBeGreaterThan(CLIMBING_WALL.y + CLIMBING_WALL.height);
      }
      for (let i = 0; i < CABIN_PATH.length - 1; i++) {
        const a = CABIN_PATH[i];
        const b = CABIN_PATH[i + 1];
        for (let t = 0; t <= 1; t += 0.05) {
          const cable = { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: a.z + (b.z - a.z) * t };
          expect(Math.hypot(p.x - cable.x, p.y - cable.y, p.z - cable.z)).toBeGreaterThan(10);
        }
      }
    }
  });

  it("climbs and dips gently, so the ride is smooth", () => {
    for (const p of sampled) expect(Math.abs(p.climb)).toBeLessThan(0.35);
  });

  it("passes close to Skye's nest, where a flight joins it and leaves it again", () => {
    const join = poseAt(SKY_TRACK, SKY_JOIN);
    expect(apart(join, NEST)).toBeLessThan(9);
    expect(join.y - NEST.y).toBeGreaterThan(3);
    expect(join.y - NEST.y).toBeLessThan(9);
  });

  it("meets hoops, rainbows and clouds in turn, spread evenly round the loop", () => {
    expect(SKY_SITES).toHaveLength(8);
    expect(SKY_SITES.filter((site) => site.kind === "hoops")).toHaveLength(4);
    SKY_SITES.forEach((site, i) => expect(site.kind === "hoops", site.id).toBe(i % 2 === 0));
    const fromJoin = SKY_SITES.map((site) => (site.at - SKY_JOIN + SKY_TRACK.length) % SKY_TRACK.length);
    for (let i = 1; i < fromJoin.length; i++) expect(fromJoin[i] - fromJoin[i - 1]).toBeCloseTo(SKY_TRACK.length / 9.5, 5);
    // The first comes a little after take-off, and the last a little before landing.
    expect(fromJoin[0]).toBeGreaterThan(20);
    expect(SKY_TRACK.length - fromJoin[fromJoin.length - 1]).toBeGreaterThan(20);
  });

  it("carries the three stars in the sky past the places their hints name", () => {
    expect(apart(star("peaks-star-sky-crag"), CRAG_ROCK)).toBeLessThan(10);
    expect(apart(star("peaks-star-sky-meadow"), MEADOW_FIELD)).toBeLessThan(MEADOW_FIELD.radius);
    // Behind the mountain: north of its crest.
    expect(star("peaks-star-sky-north").z).toBeLessThan(-35);
  });
});

describe("Gus's climbing rock", () => {
  it("turns its face to Gus's clearing, where Milo walks up to it", () => {
    const facing = { x: Math.sin(CLIMBING_WALL.yaw), z: Math.cos(CLIMBING_WALL.yaw) };
    const toClearing = { x: STATIONS.gus.x - CLIMBING_WALL.x, z: STATIONS.gus.z - CLIMBING_WALL.z };
    const length = Math.hypot(toClearing.x, toClearing.z);
    expect((facing.x * toClearing.x + facing.z * toClearing.z) / length).toBeGreaterThan(0.99);
    expect(length).toBeLessThan(STATIONS.gus.inner);
  });

  it("stands on flat ground, as tall as a house, with room for seven rows of three handholds", () => {
    expect(CLIMBING_WALL.y).toBeCloseTo(terrainHeight(CLIMBING_WALL.x, CLIMBING_WALL.z), 5);
    expect(terrainSlopeDegrees(CLIMBING_WALL.x, CLIMBING_WALL.z)).toBeLessThan(2);
    expect(CLIMBING_WALL.rowGap * 7).toBeLessThan(CLIMBING_WALL.height);
    expect(CLIMBING_WALL.columnGap * 3).toBeLessThan(CLIMBING_WALL.width);
  });
});

describe("the lambs' meadow", () => {
  it("is flat all over, so the lambs never roll away", () => {
    for (let x = MEADOW.x - MEADOW.halfWidth; x <= MEADOW.x + MEADOW.halfWidth; x += 1) {
      for (let z = MEADOW.z - MEADOW.halfDepth; z <= MEADOW.z + MEADOW.halfDepth; z += 1) {
        expect(terrainSlopeDegrees(x, z), `${x}, ${z}`).toBeLessThan(2);
      }
    }
  });

  it("has two pens inside it along its north fence, side by side, with room between them", () => {
    expect(PADDOCK.pens).toHaveLength(2);
    const [west, east] = PADDOCK.pens;
    expect(west.x).toBeLessThan(east.x);
    for (const pen of PADDOCK.pens) {
      expect(pen.z - pen.halfDepth).toBeCloseTo(MEADOW.z - MEADOW.halfDepth, 5);
      expect(Math.abs(pen.x - MEADOW.x) + pen.halfWidth).toBeLessThan(MEADOW.halfWidth - 1);
      expect(pen.halfWidth * pen.halfDepth * 4).toBeGreaterThan(8);
    }
    expect(east.x - east.halfWidth - (west.x + west.halfWidth)).toBeGreaterThan(3);
  });

  it("opens its gate in the east fence, beside Lola and the end of the trail from the chalet", () => {
    expect(MEADOW_GATE.x).toBeCloseTo(MEADOW.x + MEADOW.halfWidth, 5);
    expect(Math.abs(MEADOW_GATE.z - MEADOW.z)).toBeLessThan(MEADOW.halfDepth - MEADOW_GATE.width / 2);
    expect(apart(friend("lola"), MEADOW_GATE)).toBeLessThan(4);
    expect(friend("lola").x).toBeGreaterThan(MEADOW_GATE.x);
  });
});

describe("the cable car", () => {
  it("runs from its station in the village up to the crest, over two towers", () => {
    expect(CABIN_PATH).toHaveLength(4);
    expect(apart(CABIN_PATH[0], CABLE_LINE.bottom)).toBeLessThan(0.01);
    expect(apart(CABIN_PATH[3], CABLE_LINE.top)).toBeLessThan(0.01);
    expect(groundUnder(CABIN_PATH[0])).toBeLessThan(2);
    expect(groundUnder(CABIN_PATH[3])).toBeGreaterThan(19);
  });

  it("carries its cabin well clear of the slope below, except where it comes in to stop", () => {
    for (let i = 0; i < CABIN_PATH.length - 1; i++) {
      const a = CABIN_PATH[i];
      const b = CABIN_PATH[i + 1];
      for (let t = 0; t <= 1; t += 0.01) {
        const p = { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: a.z + (b.z - a.z) * t };
        const fromStop = Math.min(apart(p, CABIN_PATH[0]), apart(p, CABIN_PATH[3]));
        expect(p.y - groundUnder(p), `${p.x.toFixed(1)}, ${p.z.toFixed(1)}`).toBeGreaterThan(fromStop > 6 ? 2 : 0.2);
      }
    }
  });

  it("lets Milo step in and out on flat ground just outside each station", () => {
    for (const stop of [CABLE_CAR.bottom, CABLE_CAR.top]) {
      expect(stop.y).toBeCloseTo(terrainHeight(stop.x, stop.z), 5);
      expect(terrainSlopeDegrees(stop.x, stop.z)).toBeLessThan(3);
    }
    expect(apart(CABLE_CAR.bottom, CABLE_LINE.bottom)).toBeLessThan(4);
    expect(apart(CABLE_CAR.top, CABLE_LINE.top)).toBeLessThan(4);
    expect(apart(CABLE_CAR.bottom, STATIONS.cable)).toBeLessThan(STATIONS.cable.inner);
  });
});
