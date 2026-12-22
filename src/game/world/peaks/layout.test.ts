import { describe, expect, it } from "vitest";
import { PLAYER } from "@/game/config/player";
import { SLED } from "@/game/logic/sledRace";
import { bounceHeightIn, jumpHeightIn } from "@/game/logic/locomotion";
import { apart, walkableFromStart, type Spot } from "@/test/places";
import { bridgeDeckHeight } from "../props";
import { poseAt } from "../track";
import { getWorld } from "../worlds";
import { WORLD } from "./config";
import { CABLE_CAR, CLIMBING_WALL, NEST, PADDOCK, SKY_TRACK } from "./courses";
import {
  CABLE_STATIONS,
  CAIRN,
  CUB_BED,
  CUB_PLACES,
  CUBS,
  FINISH_ARCH,
  GATE_POSTS,
  GEMS,
  GROTTO,
  GROTTO_WALLS,
  HAY,
  HOME,
  JETTY,
  KITES,
  LOOKOUT,
  MEADOW_FENCE,
  MEADOW_GATE,
  NPCS,
  RUN_FLAGS,
  START_GATE,
  STARS,
  STEPS,
  supportHeight,
  TRAMPOLINES,
} from "./layout";
import { nearestOnRun, RUN_FINISH, RUN_TRACK, runHalfWidth } from "./run";
import { BAMBOO, CABLE_LINE, LAKE, MEADOW, PATHS, SLED_RUN, STATIONS } from "./sites";
import { terrainHeight, terrainSlopeDegrees } from "./terrain";

const world = getWorld("peaks");
const jump = jumpHeightIn({});
const star = (id: string) => STARS.find((s) => s.id === id)!;
const gem = (id: string) => GEMS.find((g) => g.id === id)!;
const friend = (id: string) => NPCS.find((n) => n.id === id)!;
const top = (step: { y: number; height: number }) => step.y + step.height;
const highestGround = (() => {
  let highest = -Infinity;
  for (let x = -80; x <= 80; x += 1) for (let z = -80; z <= 80; z += 1) highest = Math.max(highest, terrainHeight(x, z));
  return highest;
})();
const skyStars = STARS.filter((s) => s.id.startsWith("peaks-star-sky-"));
const fenceWest = MEADOW.x - MEADOW.halfWidth;
const fenceEast = MEADOW.x + MEADOW.halfWidth;
const fenceNorth = MEADOW.z - MEADOW.halfDepth;
const fenceSouth = MEADOW.z + MEADOW.halfDepth;
const insideFence = (p: Spot) => p.x > fenceWest && p.x < fenceEast && p.z > fenceNorth && p.z < fenceSouth;

describe("things to climb on", () => {
  it("curls four stones up beside the summit cairn, each a hop higher than the last", () => {
    expect(LOOKOUT).toHaveLength(4);
    expect(top(LOOKOUT[0]) - terrainHeight(LOOKOUT[0].x, LOOKOUT[0].z)).toBeLessThan(jump - 0.3);
    for (let i = 1; i < LOOKOUT.length; i++) {
      const rise = top(LOOKOUT[i]) - top(LOOKOUT[i - 1]);
      expect(rise).toBeGreaterThan(0.6);
      expect(rise).toBeLessThan(jump - 0.3);
      // Each stone is a short hop from the one before, never a leap across a gap.
      expect(apart(LOOKOUT[i], LOOKOUT[i - 1]) - LOOKOUT[i].radius - LOOKOUT[i - 1].radius).toBeLessThan(0.5);
    }
    for (const stone of LOOKOUT) expect(apart(stone, CAIRN)).toBeLessThan(10);
  });

  it("makes the top of the lookout the highest place on the mountain, with a star on it", () => {
    const highest = LOOKOUT[LOOKOUT.length - 1];
    expect(top(highest)).toBeGreaterThan(highestGround + 3);
    const s = star("peaks-star-lookout");
    expect(apart(s, highest)).toBeLessThan(0.01);
    expect(s.y).toBeGreaterThan(top(highest));
    expect(s.y - top(highest)).toBeLessThan(PLAYER.centerHeight + 1.2);
  });

  it("stacks the hay a hop at a time, with a star on the top bale", () => {
    const [low, high] = HAY;
    expect(top(low) - terrainHeight(low.x, low.z)).toBeLessThan(jump - 0.3);
    expect(top(high) - top(low)).toBeGreaterThan(0.6);
    expect(top(high) - top(low)).toBeLessThan(jump - 0.3);
    expect(apart(low, high) - low.radius - high.radius).toBeLessThan(0.5);
    const s = star("peaks-star-hay");
    expect(apart(s, high)).toBeLessThan(0.01);
    expect(s.y).toBeGreaterThan(top(high));
  });

  it("hangs a star over each trampoline, too high for a jump and right in the way of a bounce", () => {
    for (const [i, trampoline] of TRAMPOLINES.entries()) {
      const s = star(i === 0 ? "peaks-star-garden" : "peaks-star-crag");
      expect(apart(s, trampoline)).toBeLessThan(0.01);
      const standing = terrainHeight(trampoline.x, trampoline.z) + PLAYER.centerHeight;
      expect(s.y).toBeGreaterThan(standing + jump + 0.5);
      const bounceTop = trampoline.y + trampoline.capHeight + PLAYER.centerHeight + bounceHeightIn({}, trampoline.bounceSpeed);
      expect(s.y).toBeLessThan(bounceTop);
    }
  });

  it("runs the jetty out over the lake, level with the shore it starts from, with a star at its end", () => {
    expect(JETTY.startHeight).toBe(JETTY.endHeight);
    const shoreEnd = { x: JETTY.x - (JETTY.dirX * JETTY.length) / 2, z: JETTY.z - (JETTY.dirZ * JETTY.length) / 2 };
    const farEnd = { x: JETTY.x + (JETTY.dirX * JETTY.length) / 2, z: JETTY.z + (JETTY.dirZ * JETTY.length) / 2 };
    expect(terrainHeight(shoreEnd.x, shoreEnd.z)).toBeGreaterThan(0);
    expect(terrainHeight(farEnd.x, farEnd.z)).toBeLessThan(0);
    expect(apart(farEnd, LAKE)).toBeLessThan(LAKE.radius);
    // The lake is shallow, so a child who steps off the jetty only wades.
    expect(terrainHeight(farEnd.x, farEnd.z)).toBeGreaterThan(WORLD.deepWaterLimit);
    const s = star("peaks-star-jetty");
    const deck = bridgeDeckHeight(JETTY, JETTY.length / 2 - 1);
    expect(supportHeight(s.x, s.z)).toBeCloseTo(deck, 5);
    expect(s.y).toBeGreaterThan(deck);
  });

  it("lists the lookout and the hay as the only steps", () => {
    expect(STEPS).toEqual([...LOOKOUT, ...HAY]);
  });
});

describe("the crystal grotto", () => {
  const mouth = Math.atan2(GROTTO.x + Math.sin(GROTTO.yaw) - GROTTO.x, GROTTO.z + Math.cos(GROTTO.yaw) - GROTTO.z);
  const turnFromMouth = (p: Spot) => {
    const angle = Math.atan2(p.x - GROTTO.x, p.z - GROTTO.z) - mouth;
    return Math.abs(Math.atan2(Math.sin(angle), Math.cos(angle)));
  };

  it("opens its mouth towards the end of the trail that leads to it", () => {
    const trailEnd = PATHS[6][PATHS[6].length - 1];
    expect(turnFromMouth(trailEnd)).toBeLessThan(0.01);
  });

  it("rings the grotto with rocks all round, except at its mouth", () => {
    for (const wall of GROTTO_WALLS) {
      expect(turnFromMouth(wall)).toBeGreaterThan((60 * Math.PI) / 180);
      expect(apart(wall, GROTTO)).toBeLessThan(GROTTO.radius);
    }
    // The rocks touch, so the only way in is through the mouth.
    for (let i = 1; i < GROTTO_WALLS.length; i++) {
      expect(apart(GROTTO_WALLS[i], GROTTO_WALLS[i - 1])).toBeLessThan(GROTTO_WALLS[i].radius * 2 + 0.4);
    }
    // And the mouth is wide enough for Milo to walk in.
    const first = GROTTO_WALLS[0];
    const last = GROTTO_WALLS[GROTTO_WALLS.length - 1];
    expect(apart(first, last) - first.radius - last.radius).toBeGreaterThan(PLAYER.radius * 2 + 1.5);
  });

  it("keeps a star at the mouth and a gem deep inside, at the back", () => {
    expect(turnFromMouth(star("peaks-star-grotto"))).toBeLessThan(0.01);
    expect(turnFromMouth(gem("peaks-gem-grotto"))).toBeGreaterThan(Math.PI - 0.01);
    expect(apart(gem("peaks-gem-grotto"), GROTTO)).toBeLessThan(2.5);
  });
});

describe("the lambs' meadow", () => {
  it("fences the meadow all round, leaving one gap for the gate in the east side", () => {
    const along = (run: (typeof MEADOW_FENCE)[number]) => Math.hypot(run.bx - run.ax, run.bz - run.az);
    const along2 = (a: number, b: number, line: number) => a === line && b === line;
    const outer = MEADOW_FENCE.filter(
      (run) => along2(run.ax, run.bx, fenceWest) || along2(run.ax, run.bx, fenceEast) || along2(run.az, run.bz, fenceNorth) || along2(run.az, run.bz, fenceSouth),
    );
    const total = outer.reduce((sum, run) => sum + along(run), 0);
    const round = 4 * (MEADOW.halfWidth + MEADOW.halfDepth);
    expect(total).toBeCloseTo(round - MEADOW_GATE.width, 5);
    const east = MEADOW_FENCE.filter((run) => run.ax === fenceEast && run.bx === fenceEast);
    expect(east).toHaveLength(2);
    expect(Math.max(...east.map((run) => Math.min(run.az, run.bz)))).toBeCloseTo(MEADOW_GATE.z + MEADOW_GATE.width / 2, 5);
    expect(Math.min(...east.map((run) => Math.max(run.az, run.bz)))).toBeCloseTo(MEADOW_GATE.z - MEADOW_GATE.width / 2, 5);
  });

  it("fences the sides of each pen from the north fence, leaving the side towards the meadow open", () => {
    for (const pen of PADDOCK.pens) {
      for (const side of [-1, 1]) {
        const x = pen.x + side * pen.halfWidth;
        const run = MEADOW_FENCE.find((r) => r.ax === x && r.bx === x);
        expect(run).toBeDefined();
        expect(Math.min(run!.az, run!.bz)).toBeCloseTo(fenceNorth, 5);
        expect(Math.max(run!.az, run!.bz)).toBeCloseTo(pen.z + pen.halfDepth, 5);
      }
      // Nothing runs across the pen's open side.
      const mouth = pen.z + pen.halfDepth;
      const across = MEADOW_FENCE.filter((r) => r.az === mouth && r.bz === mouth);
      for (const r of across) expect(Math.min(r.ax, r.bx) >= pen.x + pen.halfWidth - 1e-9 || Math.max(r.ax, r.bx) <= pen.x - pen.halfWidth + 1e-9).toBe(true);
    }
  });

  it("joins the pens' fronts to each other and to the sides with a low fence, so the only way past them is into a pen", () => {
    const mouth = PADDOCK.pens[0].z + PADDOCK.pens[0].halfDepth;
    for (const pen of PADDOCK.pens) expect(pen.z + pen.halfDepth).toBe(mouth);
    // Walk along the line of the pens' fronts: every step is either a pen's open side or fenced.
    const front = MEADOW_FENCE.filter((r) => r.az === mouth && r.bz === mouth);
    for (let x = fenceWest + 0.05; x < fenceEast; x += 0.1) {
      const inPen = PADDOCK.pens.some((pen) => Math.abs(x - pen.x) < pen.halfWidth);
      const fenced = front.some((r) => x >= Math.min(r.ax, r.bx) && x <= Math.max(r.ax, r.bx));
      expect(inPen !== fenced, `x ${x.toFixed(2)}`).toBe(true);
    }
  });

  it("has Lola waiting just outside the gate, and a star among the lambs inside", () => {
    expect(insideFence(friend("lola"))).toBe(false);
    expect(apart(friend("lola"), MEADOW_GATE)).toBeLessThan(4);
    expect(insideFence(star("peaks-star-meadow"))).toBe(true);
    for (const pen of PADDOCK.pens) {
      const s = star("peaks-star-meadow");
      expect(Math.abs(s.x - pen.x) < pen.halfWidth && Math.abs(s.z - pen.z) < pen.halfDepth).toBe(false);
    }
  });

  it("hides a gem behind the pens, outside the north fence", () => {
    const g = gem("peaks-gem-pens");
    expect(g.z).toBeLessThan(fenceNorth - 1);
    expect(g.x).toBeGreaterThan(fenceWest);
    expect(g.x).toBeLessThan(fenceEast);
  });
});

describe("the sled run's gates", () => {
  it("stands a post on either side of the run at the start gate and at the finish line", () => {
    expect(GATE_POSTS).toHaveLength(4);
    for (const [i, along] of [0.5, RUN_FINISH].entries()) {
      const pose = poseAt(RUN_TRACK, along);
      const sides = GATE_POSTS.slice(i * 2, i * 2 + 2).map((post) => {
        const across = -(post.x - pose.x) * pose.dirZ + (post.z - pose.z) * pose.dirX;
        expect(Math.abs(across)).toBeGreaterThan(runHalfWidth(along) + post.radius);
        expect(Math.abs(across)).toBeLessThan(runHalfWidth(along) + 1);
        return Math.sign(across);
      });
      expect(sides[0]).toBe(-sides[1]);
    }
    expect(apart(START_GATE, poseAt(RUN_TRACK, 0.5))).toBeLessThan(0.01);
    expect(apart(FINISH_ARCH, poseAt(RUN_TRACK, RUN_FINISH))).toBeLessThan(0.01);
  });
});

describe("the sled run's flags", () => {
  /** Where each flag stands across the run, measured from the run itself rather than from what the flag says of itself. */
  const placed = RUN_FLAGS.map((flag) => ({ flag, near: nearestOnRun(flag.x, flag.z)! }));

  it("marks both edges of the run, a few steps apart, all the way from the start gate to the finish line", () => {
    for (const side of [-1, 1]) {
      const mine = placed.filter(({ near }) => Math.sign(near.side) === side).map(({ near }) => near.along);
      expect(mine.length).toBeGreaterThan(8);
      expect(mine[0]).toBeLessThan(4.5);
      expect(mine[mine.length - 1]).toBeGreaterThan(RUN_FINISH - 4.5);
      for (let i = 1; i < mine.length; i++) {
        expect(mine[i] - mine[i - 1]).toBeGreaterThan(3);
        expect(mine[i] - mine[i - 1]).toBeLessThan(6.5);
      }
    }
  });

  it("stands each flag on the run's bank, well clear of every sled", () => {
    expect(placed.every(({ near }) => near !== null)).toBe(true);
    for (const { flag, near } of placed) {
      // A marmot rides furthest out, its lane this far inside the edge, and a sled is this wide.
      const sledReach = runHalfWidth(near.along) - SLED.outerMargin + SLED.halfWidth;
      expect(near.distance, `flag at ${near.along.toFixed(1)}`).toBeGreaterThan(sledReach + 0.5);
      expect(near.distance).toBeLessThan(runHalfWidth(near.along) + SLED_RUN.bank);
      expect(flag.y).toBeCloseTo(terrainHeight(flag.x, flag.z), 5);
    }
  });

  it("keeps the flags out of the way of the gates at the top and the bottom", () => {
    for (const { flag } of placed) for (const post of GATE_POSTS) expect(apart(flag, post)).toBeGreaterThan(post.radius + 1.5);
  });

  it("flies each flag down the run, red and blue by turns down each side and a red one opposite each blue one", () => {
    for (const { flag, near } of placed) {
      const pose = poseAt(RUN_TRACK, near.along);
      const downhill = Math.atan2(pose.dirX, pose.dirZ);
      expect(Math.abs(Math.atan2(Math.sin(flag.yaw - downhill), Math.cos(flag.yaw - downhill)))).toBeLessThan(0.05);
    }
    for (const side of [-1, 1]) {
      const colours = placed.filter(({ near }) => Math.sign(near.side) === side).map(({ flag }) => flag.colour);
      for (let i = 1; i < colours.length; i++) expect(colours[i]).not.toBe(colours[i - 1]);
    }
    const left = placed.filter(({ near }) => near.side < 0);
    const right = placed.filter(({ near }) => near.side > 0);
    expect(left).toHaveLength(right.length);
    left.forEach(({ flag }, i) => expect(flag.colour).not.toBe(right[i].flag.colour));
    expect(new Set(RUN_FLAGS.map((flag) => flag.colour))).toEqual(new Set(["red", "blue"]));
  });
});

describe("friends and little ones", () => {
  it("puts each friend where their game is", () => {
    expect(apart(friend("skye"), NEST)).toBeLessThan(0.01);
    expect(apart(friend("gus"), CLIMBING_WALL)).toBeLessThan(6);
    expect(apart(friend("gus"), STATIONS.gus)).toBeLessThan(STATIONS.gus.inner);
    expect(apart(friend("ruby"), STATIONS.ruby)).toBeLessThan(STATIONS.ruby.inner);
    expect(apart(friend("ruby"), BAMBOO)).toBeLessThan(BAMBOO.radius + 10);
  });

  it("lets Skye's nest sit under her loop, where a flight takes off", () => {
    const nearest = Math.min(...Array.from({ length: Math.ceil(SKY_TRACK.length) }, (_, i) => apart(poseAt(SKY_TRACK, i), NEST)));
    expect(nearest).toBeLessThan(9);
  });

  it("gives each of Ruby's cubs a place of its own on a bed of leaves at her side, where Milo sees them as he comes up", () => {
    const ruby = friend("ruby");
    expect(CUB_PLACES).toHaveLength(CUBS.length);
    for (const place of CUB_PLACES) {
      expect(apart(place, CUB_BED)).toBeLessThan(CUB_BED.radius - 0.4);
      // Close to her, but not underfoot.
      expect(apart(place, ruby)).toBeGreaterThan(1.2);
      expect(apart(place, ruby)).toBeLessThan(4.5);
    }
    for (let i = 0; i < CUB_PLACES.length; i++) {
      for (let j = i + 1; j < CUB_PLACES.length; j++) expect(apart(CUB_PLACES[i], CUB_PLACES[j])).toBeGreaterThan(0.9);
    }
    // At her side rather than behind her back: she faces the trail Milo comes along.
    const ahead = { x: Math.sin(ruby.yaw), z: Math.cos(ruby.yaw) };
    const toBed = { x: CUB_BED.x - ruby.x, z: CUB_BED.z - ruby.z };
    const along = (toBed.x * ahead.x + toBed.z * ahead.z) / Math.hypot(toBed.x, toBed.z);
    expect(along).toBeGreaterThan(-0.5);
    // On the flat ground of her clearing, off the trail and out of the bamboo.
    for (let a = 0; a < 16; a++) {
      const angle = (a * Math.PI) / 8;
      const x = CUB_BED.x + Math.cos(angle) * CUB_BED.radius;
      const z = CUB_BED.z + Math.sin(angle) * CUB_BED.radius;
      expect(terrainSlopeDegrees(x, z)).toBeLessThan(4);
    }
    expect(apart(CUB_BED, STATIONS.ruby) + CUB_BED.radius).toBeLessThan(STATIONS.ruby.inner);
    expect(apart(CUB_BED, BAMBOO)).toBeGreaterThan(BAMBOO.radius + CUB_BED.radius);
    for (const path of PATHS) for (const point of path) expect(apart(point, CUB_BED)).toBeGreaterThan(CUB_BED.radius + 1);
  });

  it("sends Ruby's five cubs off in five different directions, far apart", () => {
    expect(CUBS).toHaveLength(5);
    for (let i = 0; i < CUBS.length; i++) {
      for (let j = i + 1; j < CUBS.length; j++) expect(apart(CUBS[i], CUBS[j]), `${CUBS[i].id} vs ${CUBS[j].id}`).toBeGreaterThan(25);
    }
  });
});

describe("getting about", () => {
  const walkable = walkableFromStart(world);
  /** Somewhere Milo can stand within `reach` of a spot: beside a friend, or at the foot of a step. */
  const reachable = (spot: Spot, reach: number) => {
    for (let a = 0; a < 16; a++) {
      const angle = (a * Math.PI) / 8;
      for (let r = 0.5; r <= reach; r += 0.5) {
        if (walkable({ x: spot.x + Math.sin(angle) * r, z: spot.z + Math.cos(angle) * r })) return true;
      }
    }
    return false;
  };
  const onSomething = new Set(["peaks-star-garden", "peaks-star-crag", "peaks-star-hay", "peaks-star-lookout"]);

  it("can walk from the chalet to every star on the ground, and to the foot of every star on something", () => {
    for (const s of STARS) {
      if (skyStars.includes(s)) continue;
      if (onSomething.has(s.id)) expect(reachable(s, 3), s.id).toBe(true);
      else expect(walkable(s), s.id).toBe(true);
    }
  });

  it("can walk to every gem, cub and kite, and up to every friend", () => {
    for (const g of GEMS) expect(walkable(g), g.id).toBe(true);
    for (const c of CUBS) expect(walkable(c), c.id).toBe(true);
    for (const k of KITES) expect(walkable(k), k.id).toBe(true);
    for (const f of NPCS) expect(reachable(f, 2.5), f.id).toBe(true);
  });

  it("can walk to both cable car stops, the climbing rock's foot and in through the meadow's gate", () => {
    expect(walkable(CABLE_CAR.bottom)).toBe(true);
    expect(walkable(CABLE_CAR.top)).toBe(true);
    expect(walkable(STATIONS.gus)).toBe(true);
    expect(walkable({ x: MEADOW_GATE.x - 1, z: MEADOW_GATE.z })).toBe(true);
    expect(walkable({ x: MEADOW_GATE.x + 1, z: MEADOW_GATE.z })).toBe(true);
  });

  it("cannot walk through the chalet, the grotto's rocks, the cable car's stations or out to sea", () => {
    expect(walkable(HOME)).toBe(false);
    for (const wall of GROTTO_WALLS) expect(walkable(wall)).toBe(false);
    for (const station of CABLE_STATIONS) expect(walkable(station)).toBe(false);
    expect(walkable({ x: 0, z: world.coastRadius(Math.PI / 2) + 4 })).toBe(false);
    expect(apart(CABLE_STATIONS[0], CABLE_LINE.bottom)).toBeLessThan(0.01);
  });
});
