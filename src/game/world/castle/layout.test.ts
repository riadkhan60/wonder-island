import { describe, expect, it } from "vitest";
import { CAMERA, PLAYER } from "@/game/config/player";
import { ORDERS, ORDERS_START } from "@/game/logic/royalOrders";
import { walkableFromStart } from "@/test/places";
import { solids } from "../clearance";
import { bendAt, poseAt } from "../track";
import { getWorld } from "../worlds";
import {
  ARCHES,
  BANNER_TOWER,
  BOOK_STACKS,
  BRIDGES,
  BUBBLE_POOL,
  BUBBLE_STOPS,
  CHIMES,
  COURSE_HURDLES,
  CUSHION_ARC,
  DEN,
  DRAGONETS,
  DRAGONET_BEDS,
  DRAGONET_NEST,
  GEMS,
  GREAT_BRIDGE,
  HAYSTACKS,
  HOME,
  HURDLES,
  LANDMARKS,
  MEADOW_THINGS,
  ORDER_POLES,
  MUSIC_BOX,
  NORTH_BRIDGE,
  NPCS,
  PONY_PLACE,
  SHUTTERS,
  STABLES,
  STAR_HURDLES,
  STARS,
  STEPPING_STONES,
  STEPS,
  WALLS,
  WELL,
  hurdlesInRound,
  supportHeight,
  standingRounds,
  tallRounds,
} from "./layout";
import { CORNER_TOWERS, BANK, BROOKS, CASTLE, COURSE_HALF, FORD, HALL_SITE, HILL, KITCHEN_GARDEN, LIBRARY_SITE, MAZE_SITE, MEADOW, PATH_HALF, POSTERN, SPAWN } from "./sites";
import { COURSE, brookDistance, courseDistance, courseNearest, insideMoat, moatDistance, pathDistance, terrainHeight } from "./terrain";

const apart = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
const ends = (b: (typeof BRIDGES)[number]) =>
  [-1, 1].map((end) => ({ x: b.x + (b.dirX * b.length * end) / 2, z: b.z + (b.dirZ * b.length * end) / 2 }));

describe("what is put by hand in Storybook Castle", () => {
  it("has as much of everything as a big world has", () => {
    expect(STARS).toHaveLength(20);
    expect(GEMS).toHaveLength(8);
    expect(NPCS).toHaveLength(7);
    expect(DRAGONETS.map((p) => p.name)).toEqual(["Toasty", "Dimple", "Wisp", "Cinder", "Waffle"]);
    expect(SHUTTERS).toHaveLength(6);
    expect(CHIMES).toHaveLength(8);
    expect(STEPPING_STONES).toHaveLength(9);
    expect(BUBBLE_STOPS.map((stop) => stop.id)).toEqual(["den", "courtyard", "maze"]);
  });

  it("keeps everything that stands off the paths, out of the water and clear of the next, with room round every friend", () => {
    for (const [i, b] of LANDMARKS.entries()) {
      expect(pathDistance(b.x, b.z) - b.radius, b.id).toBeGreaterThan(1.3);
      expect(moatDistance(b.x, b.z) - b.radius, b.id).toBeGreaterThan(insideMoat(b.x, b.z) ? 1 : 3);
      expect(brookDistance(b.x, b.z) - b.radius, b.id).toBeGreaterThan(1.8);
      for (const other of LANDMARKS.slice(i + 1)) expect(apart(b, other) - b.radius - other.radius, `${b.id} vs ${other.id}`).toBeGreaterThan(1.6);
      for (const npc of NPCS) expect(apart(b, npc) - b.radius, `${b.id} vs ${npc.id}`).toBeGreaterThan(0.9);
    }
  });

  it("stands the castle's walls on its own level ground inside the moat, with a way through at each bridge and at the ford", () => {
    for (const wall of WALLS) {
      for (let t = 0; t <= 1; t += 0.05) {
        const x = wall.ax + (wall.bx - wall.ax) * t;
        const z = wall.az + (wall.bz - wall.az) * t;
        expect(insideMoat(x, z), `${x},${z}`).toBe(true);
        expect(moatDistance(x, z), `${x},${z}`).toBeGreaterThan(BANK.level - 0.3);
        expect(terrainHeight(x, z), `${x},${z}`).toBeGreaterThan(1.55);
        // No wall across a path.
        expect(pathDistance(x, z), `${x},${z}`).toBeGreaterThan(1.7);
      }
    }
  });

  it("carries each bridge from the level bank outside to the level bank inside, over deep water", () => {
    expect(BRIDGES).toEqual([GREAT_BRIDGE, NORTH_BRIDGE]);
    for (const b of BRIDGES) {
      const [from, to] = ends(b);
      for (const end of [from, to]) expect(terrainHeight(end.x, end.z), b.id).toBeGreaterThan(1.58);
      expect([insideMoat(from.x, from.z), insideMoat(to.x, to.z)].filter(Boolean), b.id).toHaveLength(1);
      expect(terrainHeight(b.x, b.z), b.id).toBeLessThan(-1.5);
      // Wide enough for the pony, with room to turn round on it.
      expect(b.width, b.id).toBeGreaterThanOrEqual(3.6);
    }
  });

  it("lays the stepping stones across the ford in three rows of three, each a short hop from the next, their tops out of the water", () => {
    const rows = [0, 1, 2].map((row) => STEPPING_STONES.slice(row * 3, row * 3 + 3));
    for (const [r, row] of rows.entries()) {
      for (const stone of row) {
        expect(moatDistance(stone.x, stone.z), stone.id).toBeLessThan(-1);
        expect(Math.abs(stone.z - FORD.z), stone.id).toBeLessThan(FORD.half);
        expect(stone.y + stone.height, stone.id).toBeGreaterThan(0.2);
        expect(stone.y + stone.height, stone.id).toBeLessThan(0.6);
        expect(stone.x).toBeCloseTo(row[0].x, 5);
        if (r > 0) expect(apart(stone, rows[r - 1][row.indexOf(stone)])).toBeLessThan(2.7);
      }
      expect(row[1].z - row[0].z).toBeCloseTo(row[2].z - row[1].z, 5);
    }
    // From the west bank to the castle's.
    expect(rows[0][0].x).toBeLessThan(rows[1][0].x);
    expect(rows[1][0].x).toBeLessThan(rows[2][0].x);
  });

  it("leaves a straight open way through the ford for the pony, from the path in the west to the courtyard", () => {
    for (let x = -44; x <= -16; x += 0.5) {
      for (const z of [POSTERN.z - 1, POSTERN.z, POSTERN.z + 1]) {
        expect(terrainHeight(x, z), `${x}, ${z}`).toBeGreaterThan(-0.6);
        for (const s of [...solids("castle"), ...STEPPING_STONES.map((stone) => ({ x: stone.x, z: stone.z, reach: stone.radius }))]) expect(Math.hypot(s.x - x, s.z - z) - s.reach, `${x}, ${z}`).toBeGreaterThan(0.6);
      }
    }
  });

  it("puts a bed for each dragonet in the basket by the den", () => {
    expect(DRAGONET_BEDS).toHaveLength(5);
    for (const bed of DRAGONET_BEDS) expect(apart(bed, DRAGONET_NEST)).toBeLessThan(DRAGONET_NEST.radius);
    for (const [i, a] of DRAGONET_BEDS.entries()) for (const b of DRAGONET_BEDS.slice(i + 1)) expect(apart(a, b)).toBeGreaterThan(0.9);
  });

  it("keeps the things of the riding meadow in the meadow, with room for a pony between any two", () => {
    const things = Object.values(MEADOW_THINGS);
    expect(things.length).toBeGreaterThanOrEqual(6);
    for (const [i, a] of things.entries()) {
      expect(Math.abs(a.x - MEADOW.x), a.id).toBeLessThan(MEADOW.halfX);
      expect(Math.abs(a.z - MEADOW.z), a.id).toBeLessThan(MEADOW.halfZ);
      for (const b of things.slice(i + 1)) {
        // The two trees and the two posts of the arch belong together: a pony goes between them.
        expect(apart(a, b) - a.radius - b.radius, `${a.id} vs ${b.id}`).toBeGreaterThan(2.4);
      }
    }
  });
});

describe("the flag poles of the Royal Orders", () => {
  it("stand in a row over the road from the meadow, as many as a round has orders at the most, off the road and out of the moat", () => {
    expect(ORDER_POLES).toHaveLength(Math.max(...ORDERS.turns));
    for (const [i, pole] of ORDER_POLES.entries()) {
      expect(pathDistance(pole.x, pole.z)).toBeGreaterThan(PATH_HALF + 0.4);
      expect(moatDistance(pole.x, pole.z)).toBeGreaterThan(2);
      expect(pole.y).toBeCloseTo(terrainHeight(pole.x, pole.z), 5);
      // North of all there is to ride round, and before her when a round begins.
      expect(pole.z).toBeLessThan(MEADOW.z - MEADOW.halfZ);
      expect(Math.abs(pole.x - ORDERS_START.x)).toBeLessThan(11);
      if (i) expect(pole.x - ORDER_POLES[i - 1].x).toBeGreaterThan(2.6);
      expect(standingRounds().some((r) => r.x === pole.x && r.z === pole.z)).toBe(true);
    }
  });
});

describe("the jumps of Storybook Castle", () => {
  it("puts eight along the course, each in the middle of a straight and square across it", () => {
    expect(COURSE_HURDLES).toHaveLength(8);
    for (const h of COURSE_HURDLES) {
      const near = courseNearest(h.x, h.z)!;
      expect(near.distance, h.id).toBeLessThan(0.05);
      expect(near.along, h.id).toBeCloseTo(h.along, 0);
      const way = poseAt(COURSE, h.along);
      expect(Math.sin(h.yaw) * way.dirX + Math.cos(h.yaw) * way.dirZ, h.id).toBeGreaterThan(0.999);
      for (let s = -5; s <= 5; s += 1) expect(Math.abs(bendAt(COURSE, h.along + s)), `${h.id} at ${s}`).toBeLessThan(0.012);
      // Right across the course, so there is no way round but the long grass.
      expect(h.half, h.id).toBeGreaterThanOrEqual(COURSE_HALF);
    }
    for (let i = 0; i < 8; i++) {
      const next = COURSE_HURDLES[(i + 1) % 8].along + (i === 7 ? COURSE.length : 0);
      expect(next - COURSE_HURDLES[i].along, `${i}`).toBeGreaterThan(28);
    }
    // Time to get going from the line, and to get to it from the last one.
    expect(COURSE_HURDLES[0].along).toBeGreaterThan(40);
    expect(COURSE.length - COURSE_HURDLES[7].along).toBeGreaterThan(14);
  });

  it("lays the two brook jumps where the brooks really run", () => {
    const brooks = COURSE_HURDLES.filter((h) => h.kind === "brook");
    expect(brooks).toHaveLength(2);
    for (const h of brooks) {
      expect(brookDistance(h.x, h.z), h.id).toBeLessThan(0.3);
      // All across the course it is the brook that is jumped, and it is dry just before and just after.
      for (const across of [-COURSE_HALF, 0, COURSE_HALF]) {
        const x = h.x - Math.cos(h.yaw) * across;
        const z = h.z + Math.sin(h.yaw) * across;
        for (const past of [-h.deep / 2 - 0.4, h.deep / 2 + 0.4]) {
          expect(terrainHeight(x + Math.sin(h.yaw) * past, z + Math.cos(h.yaw) * past), h.id).toBeGreaterThan(1.3);
        }
      }
    }
  });

  it("has four jumps a lap for the first race, six for the second and all eight for the third, well spread out", () => {
    const counts = [0, 1, 2].map((round) => hurdlesInRound(round).length);
    expect(counts).toEqual([4, 6, 8]);
    const first = hurdlesInRound(0);
    for (let i = 0; i < 4; i++) {
      const next = first[(i + 1) % 4].along + (i === 3 ? COURSE.length : 0);
      expect(next - first[i].along).toBeGreaterThan(55);
    }
    // The brooks are always there.
    for (const round of [0, 1, 2]) expect(hurdlesInRound(round).filter((h) => h.kind === "brook")).toHaveLength(2);
    // Each race has every jump of the race before it.
    for (const h of hurdlesInRound(0)) expect(hurdlesInRound(1)).toContain(h);
  });

  it("hangs three stars over hedges in the park, too high to reach on foot even from the top of the hedge", () => {
    const riding = STARS.filter((s) => s.ride === "riding");
    expect(riding).toHaveLength(3);
    expect(STAR_HURDLES).toHaveLength(3);
    const jump = (PLAYER.jumpSpeed * PLAYER.jumpSpeed) / (2 * PLAYER.gravity);
    for (const s of riding) {
      const h = STAR_HURDLES.reduce((a, b) => (apart(a, s) < apart(b, s) ? a : b));
      expect(apart(h, s), s.id).toBeLessThan(0.01);
      const highest = supportHeight(h.x, h.z) + h.high + jump + PLAYER.centerHeight + PLAYER.collectRadius;
      expect(s.y, s.id).toBeGreaterThan(highest);
      expect(courseDistance(h.x, h.z), h.id).toBeGreaterThan(COURSE_HALF + 4);
    }
  });

  it("leaves a clear run up to every jump, and room to land and ride on", () => {
    const hedges = new Set(HURDLES.map((h) => h.id));
    expect(hedges.size).toBe(HURDLES.length);
    const hard = solids("castle").filter((s) => HURDLES.every((h) => apart(h, s) > h.half + 0.6));
    for (const h of HURDLES) {
      const forwardX = Math.sin(h.yaw);
      const forwardZ = Math.cos(h.yaw);
      const wide = Math.min(h.half, COURSE_HALF) + 0.7;
      // In the riding meadow she only trots.
      const run = h.id.includes("meadow") ? 5.5 : 9;
      for (const s of hard) {
        const along = (s.x - h.x) * forwardX + (s.z - h.z) * forwardZ;
        const across = Math.abs((s.x - h.x) * forwardZ - (s.z - h.z) * forwardX);
        if (Math.abs(along) < run + s.reach) expect(across - s.reach, `${h.id} vs something at ${s.x.toFixed(1)}, ${s.z.toFixed(1)}`).toBeGreaterThan(wide);
      }
      for (let d = -run; d <= run; d += 0.5) {
        expect(terrainHeight(h.x + forwardX * d, h.z + forwardZ * d), `${h.id} at ${d}`).toBeGreaterThan(1);
      }
    }
  });

  it("puts an arch over the start and a pace on a banner before each sharp bend and after it, clear of the jumps and of everything else", () => {
    expect(ARCHES[0]).toMatchObject({ along: 0, word: null });
    const words = ARCHES.slice(1);
    expect(words.map((a) => a.word)).toEqual(["canter", "gallop", "canter", "gallop", "canter", "gallop", "canter", "gallop"]);
    const sharp = (s: number) => Math.abs(bendAt(COURSE, s)) > 1 / 17;
    for (const arch of words) {
      const on = Array.from({ length: 41 }, (_, i) => i * 0.5);
      if (arch.word === "canter") {
        // The bend it speaks of begins a moment further on, and it is a long one.
        const to = on.find((d) => d > 1 && sharp(arch.along + d))!;
        expect(to, arch.id).toBeGreaterThan(5);
        expect(to, arch.id).toBeLessThan(19);
        expect(on.filter((d) => sharp(arch.along + to + d)).length * 0.5, arch.id).toBeGreaterThan(12);
      } else {
        expect(on.some((d) => d < 6 && sharp(arch.along - d)), arch.id).toBe(true);
        for (const d of on) if (d < 8) expect(sharp(arch.along + d), arch.id).toBe(false);
      }
    }
    const things = solids("castle");
    for (const arch of ARCHES) {
      for (const h of COURSE_HURDLES) expect(apart(arch, h), `${arch.id}, ${h.id}`).toBeGreaterThan(7);
      for (const npc of NPCS) expect(apart(arch, npc), arch.id).toBeGreaterThan(7);
      for (const post of arch.posts) {
        expect(courseDistance(post.x, post.z), arch.id).toBeGreaterThan(COURSE_HALF + 1);
        expect(pathDistance(post.x, post.z), arch.id).toBeGreaterThan(PATH_HALF + 0.4);
        expect(moatDistance(post.x, post.z), arch.id).toBeGreaterThan(1);
        expect(brookDistance(post.x, post.z), arch.id).toBeGreaterThan(2.5);
        // The post is hard itself, and nothing else is within a pony's width of it.
        expect(things.filter((t) => apart(t, post) < 0.01), arch.id).toHaveLength(1);
        for (const t of things) if (apart(t, post) > 0.01) expect(apart(t, post) - t.reach, arch.id).toBeGreaterThan(2 * 0.8 + 0.05);
      }
    }
  });

  it("keeps the whole course clear of anything hard, but its jumps", () => {
    for (const s of solids("castle")) {
      if (HURDLES.some((h) => apart(h, s) < h.half + 0.6)) continue;
      expect(courseDistance(s.x, s.z) - s.reach, `something at ${s.x.toFixed(1)}, ${s.z.toFixed(1)}`).toBeGreaterThan(COURSE_HALF + 0.8);
    }
  });
});

describe("the hints of Storybook Castle", () => {
  // North is towards smaller z, and east towards larger x.
  type Place = { x: number; z: number };
  const north = (a: Place, b: Place) => a.z < b.z - 1;
  const south = (a: Place, b: Place) => a.z > b.z + 1;
  const west = (a: Place, b: Place) => a.x < b.x - 1;
  const east = (a: Place, b: Place) => a.x > b.x + 1;
  const near = (a: Place, b: Place, most: number) => apart(a, b) < most;
  /** Behind a thing is on the side away from where Milo comes from. */
  const behind = (a: Place, b: Place, from: Place, most: number) => near(a, b, most) && apart(a, from) > apart(b, from) + 1;
  const inCourtyard = (a: Place) => a.x > CASTLE.west && a.x < CASTLE.east && a.z > CASTLE.north && a.z < CASTLE.south;
  const garden = KITCHEN_GARDEN;
  const drive = { x: 0, z: 50 };

  const TRUE: Record<string, (p: Place) => boolean> = {
    "castle-star-drive": (p) => near(p, HOME, 12) && north(p, SPAWN),
    "castle-star-haystack": (p) => near(p, HAYSTACKS[0], 0.1) && behind(p, STABLES, drive, 12),
    "castle-star-books": (p) => near(p, BOOK_STACKS[4], 0.1),
    "castle-star-hedge-west": (p) => near(p, STAR_HURDLES[0], 0.1) && p.x < -36,
    "castle-star-hedge-south-west": (p) => near(p, STAR_HURDLES[1], 0.1) && p.x < -20 && p.z > 50,
    "castle-star-hedge-south-east": (p) => near(p, STAR_HURDLES[2], 0.1) && p.x > 20 && p.z > 50,
    "castle-star-great-bridge": (p) => near(p, GREAT_BRIDGE, 1.5),
    "castle-star-well": (p) => behind(p, WELL, SPAWN, 5) && inCourtyard(p),
    "castle-star-hall": (p) => Math.abs(p.x - HALL_SITE.x) < HALL_SITE.halfX && Math.abs(p.z - HALL_SITE.z) < HALL_SITE.halfZ,
    "castle-star-library": (p) => near(p, LIBRARY_SITE, LIBRARY_SITE.radius - 1),
    "castle-star-cushions": (p) => CHIMES.every((c) => near(p, c, 7)) && near(p, CUSHION_ARC, CUSHION_ARC.radius),
    "castle-star-stones": (p) => moatDistance(p.x, p.z) > 0.8 && behind(p, CORNER_TOWERS[1], STEPPING_STONES[8], 5) && !inCourtyard(p),
    "castle-star-north-bridge": (p) => near(p, NORTH_BRIDGE, 1) && p.z < CASTLE.north,
    "castle-star-maze": (p) => near(p, MAZE_SITE, 1.5),
    "castle-star-orchard": (p) => near(p, HILL, 1),
    "castle-star-pool": (p) => behind(p, BUBBLE_POOL, drive, 7) && near(p, DEN, 14),
    "castle-star-meadow": (p) => Math.abs(p.x - MEADOW.x) < MEADOW.halfX && north(p, { x: 0, z: MEADOW.z - 4 }),
    "castle-star-sea-nw": (p) => p.x < -45 && p.z < -45 && Math.hypot(p.x, p.z) > 74,
    "castle-star-sea-ne": (p) => p.x > 45 && p.z < -35 && Math.hypot(p.x, p.z) > 74,
    "castle-star-sea-e": (p) => p.x > 70 && Math.abs(p.z) < 20,
    "castle-gem-home": (p) => behind(p, HOME, SPAWN, 7),
    "castle-gem-den": (p) => behind(p, DEN, drive, 8),
    "castle-gem-stables": (p) => behind(p, STABLES, drive, 8),
    "castle-gem-garden": (p) => Math.abs(p.x - garden.x) < garden.halfX && Math.abs(p.z - garden.z) < garden.halfZ && Math.abs(p.x - garden.x) > 2.5 && Math.abs(p.z - garden.z) > 2.5,
    "castle-gem-maze": (p) => Math.abs(p.x - MAZE_SITE.x) > 6 && Math.abs(p.z - MAZE_SITE.z) > 6 && Math.abs(p.x - MAZE_SITE.x) < 10 && Math.abs(p.z - MAZE_SITE.z) < 10,
    "castle-gem-orchard": (p) => near(p, HILL, HILL.radius) && north(p, { x: 0, z: HILL.z - 5 }),
    "castle-gem-spring": (p) => near(p, BROOKS[0].points[0], 6) && moatDistance(p.x, p.z) > 0 && p.z < -42,
    "castle-gem-moat": (p) => moatDistance(p.x, p.z) > 2 && moatDistance(p.x, p.z) < 8 && p.x < -36 && north(p, STEPPING_STONES[0]),
    "castle-shutters-rainbow": (p) => west(p, { x: 0, z: 0 }) && near(p, { x: 0, z: p.z }, 20) && p.z > 50,
    "castle-shutters-sunflower": (p) => inCourtyard(p) && south(p, garden) && near(p, garden, 12),
    "castle-shutters-starfish": (p) => moatDistance(p.x, p.z) < 12 && north(p, STEPPING_STONES[0]) && p.x < -36,
    "castle-shutters-snowman": (p) => p.z < CASTLE.north - 9 && east(p, NORTH_BRIDGE) && near(p, NORTH_BRIDGE, 20),
    "castle-shutters-cupcake": (p) => east(p, STABLES) && west(p, MAZE_SITE) && north(p, STABLES) && south(p, MAZE_SITE),
    "castle-shutters-butterfly": (p) => west(p, HILL) && near(p, HILL, 22),
  };

  it("are true, every one", () => {
    const places = [...STARS, ...GEMS, ...SHUTTERS];
    expect(Object.keys(TRUE).sort()).toEqual(places.map((p) => p.id).sort());
    for (const place of places) expect(TRUE[place.id](place), `${place.id}: ${place.hint}`).toBe(true);
  });

  it("puts each friend where their game is", () => {
    const at = (id: string) => NPCS.find((n) => n.id === id)!;
    expect(near(at("esme"), DEN, 10)).toBe(true);
    expect(near(at("leo"), PONY_PLACE, 13)).toBe(true);
    expect(courseDistance(at("leo").x, at("leo").z)).toBeLessThan(12);
    expect(near(at("tabitha"), MEADOW, 17)).toBe(true);
    expect(near(at("cordelia"), STEPPING_STONES[4], 14)).toBe(true);
    expect(near(at("percy"), BANNER_TOWER, 10)).toBe(true);
    expect(near(at("walter"), HALL_SITE, 11)).toBe(true);
    expect(near(at("pandora"), LIBRARY_SITE, 12)).toBe(true);
  });

  it("joins two short words on each pair of shutters", () => {
    for (const s of SHUTTERS) expect(s.id).toBe(`castle-shutters-${s.word.left}${s.word.right}`);
    expect(new Set(SHUTTERS.flatMap((s) => [s.word.left, s.word.right])).size).toBe(12);
  });
});

describe("walking round Storybook Castle", () => {
  const world = getWorld("castle");
  const walkable = walkableFromStart(world);
  const nextTo = (p: { x: number; z: number }, reach: number) => {
    for (let a = 0; a < 12; a++) if (walkable({ x: p.x + Math.cos((a * Math.PI) / 6) * reach, z: p.z + Math.sin((a * Math.PI) / 6) * reach })) return true;
    return false;
  };

  it("cannot walk out into the moat, out to sea or into a wall", () => {
    for (const [x, z] of [[31.5, -8], [0, -37.5], [-31.5, -20], [0, 110], [-110, 0]]) expect(walkable({ x, z }), `${x},${z}`).toBe(false);
    for (const wall of WALLS) expect(walkable({ x: Math.round((wall.ax + wall.bx) / 2), z: Math.round((wall.az + wall.bz) / 2) })).toBe(false);
  });

  it("reaches every star but the three over the hedges, and every gem, dragonet and shutter, on foot", () => {
    for (const s of STARS) if (!s.ride && !STEPS.some((step) => apart(step, s) < step.radius) && !HAYSTACKS.some((h) => apart(h, s) < 1)) expect(walkable(s), s.id).toBe(true);
    for (const g of GEMS) expect(walkable(g), g.id).toBe(true);
    for (const d of DRAGONETS) expect(walkable(d), d.id).toBe(true);
    for (const s of SHUTTERS) expect(nextTo(s, 2), s.id).toBe(true);
  });

  it("reaches every friend, the music box, the basket, the steps, the haystack and every place the bubble lands", () => {
    for (const n of NPCS) expect(nextTo(n, 2), n.id).toBe(true);
    expect(nextTo(MUSIC_BOX, 1.8)).toBe(true);
    expect(nextTo(DRAGONET_NEST, 2)).toBe(true);
    expect(nextTo(STEPS[0], 2.2)).toBe(true);
    for (const h of HAYSTACKS) expect(nextTo(h, 3)).toBe(true);
    for (const stop of BUBBLE_STOPS) expect(walkable(stop.stand), stop.id).toBe(true);
  });

  it("sets Milo down from the bubble with a view before him, and room for the camera behind: no tower or wall between them, on an upright phone either", () => {
    for (const stop of BUBBLE_STOPS) {
      const { x, z, yaw } = stop.stand;
      const flat = Math.cos(CAMERA.pitch);
      for (let d = 0.6; d <= CAMERA.portraitDistance * flat; d += 0.2) {
        const [cx, cz] = [x - Math.sin(yaw) * d, z - Math.cos(yaw) * d];
        const where = `${stop.id}, ${d.toFixed(1)} m behind`;
        for (const r of tallRounds()) expect(Math.hypot(cx - r.x, cz - r.z), where).toBeGreaterThan(r.reach + 0.5);
        if (stop.id !== "courtyard") continue;
        expect(cx, where).toBeLessThan(CASTLE.east - 1);
        expect(cz, where).toBeLessThan(CASTLE.south - 1);
      }
      for (let d = 1; d <= 14; d += 0.5) for (const r of tallRounds()) expect(Math.hypot(x + Math.sin(yaw) * d - r.x, z + Math.cos(yaw) * d - r.z), `${stop.id}, ${d} m before him`).toBeGreaterThan(r.reach);
    }
  });

  it("gets into the courtyard by each of the three ways alone: the great bridge, the small one and the ford", () => {
    const courtyard = { x: 4, z: -10 };
    // The same places are looked at four times over: each is worked out once.
    const once = (height: (x: number, z: number) => number) => {
      const known = new Map<string, number>();
      return (x: number, z: number) => {
        const key = `${x},${z}`;
        if (!known.has(key)) known.set(key, height(x, z));
        return known.get(key)!;
      };
    };
    const [ground, support] = [once(terrainHeight), once(supportHeight)];
    const closed = (open: "great" | "north" | "ford" | null) => {
      const shut = (x: number, z: number) => {
        if (moatDistance(x, z) > 0.5) return false;
        const way = x < -20 && Math.abs(z - FORD.z) < 12 ? "ford" : z > 10 ? "great" : z < -28 ? "north" : null;
        return way !== open;
      };
      return walkableFromStart({
        ...world,
        terrainHeight: (x: number, z: number) => (shut(x, z) ? -3 : ground(x, z)),
        supportHeight: (x: number, z: number) => (shut(x, z) ? -3 : support(x, z)),
      });
    };
    expect(closed(null)(courtyard)).toBe(false);
    for (const way of ["great", "north", "ford"] as const) expect(closed(way)(courtyard), way).toBe(true);
  });

  it("leaves nothing hard standing on a bridge", () => {
    for (const b of BRIDGES) {
      for (const s of solids("castle")) {
        const along = (s.x - b.x) * b.dirX + (s.z - b.z) * b.dirZ;
        const across = (s.x - b.x) * b.dirZ - (s.z - b.z) * b.dirX;
        const on = Math.abs(along) < b.length / 2 + s.reach && Math.abs(across) < b.width / 2 - 0.2 + s.reach;
        expect(on, `${b.id} at ${s.x.toFixed(1)}, ${s.z.toFixed(1)}`).toBe(false);
      }
    }
  });
});
