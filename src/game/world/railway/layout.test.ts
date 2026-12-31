import { describe, expect, it } from "vitest";
import { PLAYER } from "@/game/config/player";
import { walkableFromStart } from "@/test/places";
import { solids } from "../clearance";
import { pathsDistance } from "../curves";
import { slopeDegrees } from "../heights";
import { getWorld } from "../worlds";
import {
  BALLOON,
  BELLS,
  BRIDGES,
  CHIMES,
  FAWNS,
  FAWN_PLACES,
  FERN_BED,
  GATE_POSTS,
  GEMS,
  HALTS,
  HOME,
  MAILBAGS,
  MUSIC_BOX,
  NPCS,
  SIGNPOST,
  STANDING,
  STARS,
  STATION,
  STEPS,
  TUNNEL_WALLS,
  propHeight,
  supportHeight,
} from "./layout";
import { BUSH_SIZE, TREE_SIZE, TUFT_TINTS, generateScenery, getScenery } from "./scenery";
import { GOODS_YARD, HEATHER_HILL, NUMBER_LINE, PATHS, PLATFORM, SPAWN, TUNNEL, TURNTABLE, VIADUCT, type LevelRect } from "./sites";
import { BASE_HEIGHT, outsideRect, terrainHeight } from "./terrain";
import { BRANCH_EDGES, INNER_LOOP, LOOP, OUTER_LOOP, RAIL_CLEAR, trackDistance } from "./tracks";
import { poseAt } from "../track";

type Spot = { x: number; z: number };
const apart = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.z - b.z);
const jump = (PLAYER.jumpSpeed * PLAYER.jumpSpeed) / (2 * PLAYER.gravity);

/** Every spot of every track, a step apart. */
const RAIL_SPOTS: Spot[] = [INNER_LOOP, OUTER_LOOP, ...BRANCH_EDGES.map((e) => e.track)].flatMap((track) =>
  Array.from({ length: Math.floor(track.length) + 1 }, (_, s) => {
    const { x, z } = poseAt(track, s);
    return { x, z };
  }),
);

describe("what stands at Whistle Junction", () => {
  it("leaves every line clear for a train, tunnel, viaduct and all", () => {
    for (const thing of solids("railway")) {
      expect(trackDistance(thing.x, thing.z) - thing.reach, `something at ${thing.x.toFixed(1)}, ${thing.z.toFixed(1)}`).toBeGreaterThan(RAIL_CLEAR);
    }
    const others = [
      { ...HOME, radius: HOME.radius },
      BALLOON,
      { ...SIGNPOST, radius: 0.3 },
      { ...MUSIC_BOX, radius: 1 },
      ...STEPS,
      ...MAILBAGS.map((m) => ({ ...m, radius: m.capRadius })),
      ...NPCS.map((n) => ({ ...n, radius: 0.9 })),
      ...BELLS.map((b) => ({ ...b, radius: 0.6 })),
      { ...FERN_BED },
    ];
    for (const thing of others) expect(trackDistance(thing.x, thing.z) - thing.radius, `${thing.x}, ${thing.z}`).toBeGreaterThan(RAIL_CLEAR);
  });

  it("lets nothing grow over a line, where a funnel would brush it", () => {
    for (const t of getScenery().trees) expect(trackDistance(t.x, t.z) - TREE_SIZE[t.kind].reach * t.scale).toBeGreaterThan(RAIL_CLEAR);
  });

  it("keeps every building off the paths and the other buildings", () => {
    for (const [i, a] of STANDING.entries()) {
      if (GATE_POSTS.includes(a as never)) continue;
      expect(pathsDistance(PATHS, a.x, a.z) - a.radius, `${a.x}, ${a.z}`).toBeGreaterThan(0.9);
      for (const b of STANDING.slice(i + 1)) {
        if (TUNNEL_WALLS.includes(a) && TUNNEL_WALLS.includes(b)) continue;
        expect(apart(a, b) - a.radius - b.radius, `${a.x}, ${a.z} vs ${b.x}, ${b.z}`).toBeGreaterThan(1.5);
      }
    }
  });

  it("closes the hill on both sides of the tunnel and leaves the way through open", () => {
    for (let z = TUNNEL.z - TUNNEL.halfLength + 1; z <= TUNNEL.z + TUNNEL.halfLength - 1; z += 0.5) {
      for (const side of [-1, 1]) {
        const wall = { x: TUNNEL.x + side * (TUNNEL.halfBore + 1), z };
        expect(TUNNEL_WALLS.some((w) => apart(w, wall) < w.radius), `${wall.x}, ${z}`).toBe(true);
      }
      for (let x = TUNNEL.x - 4; x <= TUNNEL.x + 4; x += 1) {
        expect(TUNNEL_WALLS.every((w) => apart(w, { x, z }) > w.radius + PLAYER.radius), `${x}, ${z}`).toBe(true);
      }
    }
    // Both tracks go through.
    expect(Math.abs(LOOP.west - TUNNEL.x)).toBeLessThan(TUNNEL.halfBore - 1.5);
    expect(Math.abs(LOOP.west - LOOP.gap - TUNNEL.x)).toBeLessThan(TUNNEL.halfBore - 1.5);
  });

  it("carries both tracks over the stream on one flat deck, level with the ground at both ends", () => {
    const [viaduct] = BRIDGES;
    for (let s = -viaduct.length / 2; s <= viaduct.length / 2; s += 0.5) {
      for (const x of [LOOP.east - 1.3, LOOP.east, LOOP.east + LOOP.gap, LOOP.east + LOOP.gap + 1.3]) {
        expect(propHeight(x, VIADUCT.z + s)).toBeCloseTo(BASE_HEIGHT, 0);
        expect(supportHeight(x, VIADUCT.z + s) - BASE_HEIGHT).toBeLessThan(0.1);
      }
    }
  });

  it("puts a numbered board past the end of each branch, 1 to 7 from west to east", () => {
    expect(HALTS.map((h) => h.number)).toEqual([1, 2, 3, 4, 5, 6, 7]);
    for (let i = 1; i < HALTS.length; i++) expect(HALTS[i].x).toBeGreaterThan(HALTS[i - 1].x + 6);
    for (const halt of HALTS) expect(trackDistance(halt.x, halt.z)).toBeCloseTo(2.6, 1);
  });

  it("stacks the trunks so each is a hop up from the last", () => {
    let below = terrainHeight(STEPS[0].x, STEPS[0].z);
    for (const step of STEPS) {
      expect(step.y + step.height - below).toBeGreaterThan(0.3);
      expect(step.y + step.height - below).toBeLessThan(jump * 0.75);
      below = step.y + step.height;
    }
    for (let i = 1; i < STEPS.length; i++) expect(apart(STEPS[i], STEPS[i - 1])).toBeLessThan(2.3);
  });

  it("hangs the mailbags' star out of reach of a jump and in the way of a bounce", () => {
    const [bags] = MAILBAGS;
    const s = STARS.find((one) => one.id === "railway-star-mailbags")!;
    expect(apart(s, bags)).toBeLessThan(0.1);
    expect(s.y - (bags.y + PLAYER.centerHeight + jump)).toBeGreaterThan(PLAYER.collectRadius);
    expect(s.y - (bags.y + bags.capHeight + PLAYER.centerHeight + bags.bounceSpeed ** 2 / (2 * PLAYER.gravity))).toBeLessThan(0);
  });
});

describe("friends, fawns and finds at Whistle Junction", () => {
  it("brings the seven friends of the railway, none with a play mat, each looking at a path", () => {
    expect(NPCS.map((n) => [n.id, n.name, n.species])).toEqual([
      ["daphne", "Daphne the Deer", "deer"],
      ["freddie", "Freddie the Ferret", "ferret"],
      ["maggie", "Maggie the Magpie", "magpie"],
      ["clyde", "Clyde the Horse", "horse"],
      ["pippa", "Pippa the Porcupine", "porcupine"],
      ["gilbert", "Gilbert the Rooster", "rooster"],
      ["angus", "Angus the Moose", "moose"],
    ]);
    for (const npc of NPCS) {
      expect(npc.stage).toBeUndefined();
      const step = { x: npc.x + Math.sin(npc.yaw) * 2, z: npc.z + Math.cos(npc.yaw) * 2 };
      expect(pathsDistance(PATHS, step.x, step.z), npc.id).toBeLessThan(Math.max(1.2, pathsDistance(PATHS, npc.x, npc.z)));
    }
  });

  it("gives Daphne a bed of ferns with a place for each fawn, close by her", () => {
    const daphne = NPCS[0];
    expect(FAWN_PLACES).toHaveLength(FAWNS.length);
    for (const place of FAWN_PLACES) expect(apart(place, FERN_BED)).toBeLessThan(FERN_BED.radius);
    expect(apart(daphne, FERN_BED) - FERN_BED.radius).toBeGreaterThan(1);
    expect(apart(daphne, FERN_BED)).toBeLessThan(11);
    for (const [i, fawn] of FAWNS.entries()) {
      for (const other of FAWNS.slice(i + 1)) expect(apart(fawn, other)).toBeGreaterThan(20);
    }
  });

  it("puts no star, gem, fawn or bell inside anything hard", () => {
    const hard = solids("railway");
    for (const find of [...STARS, ...GEMS, ...FAWNS, ...BELLS]) {
      for (const thing of hard) expect(apart(find, thing) - thing.reach, find.id).toBeGreaterThan(0.9);
      expect(slopeDegrees(terrainHeight, find.x, find.z), find.id).toBeLessThan(35);
    }
  });

  it("hides each gem close behind what its hint names", () => {
    for (const [id, thing] of [["carriage", HOME], ["station", STATION]] as const) {
      const gem = GEMS.find((g) => g.id === `railway-gem-${id}`)!;
      expect(apart(gem, thing) - thing.radius).toBeLessThan(2);
      expect((gem.x - thing.x) * Math.sin(thing.yaw) + (gem.z - thing.z) * Math.cos(thing.yaw)).toBeLessThan(-thing.radius);
    }
  });
});

describe("walking round Whistle Junction", () => {
  const walkable = walkableFromStart(getWorld("railway"));
  const near = (spot: Spot, reach = 1.5) => {
    for (let dx = -reach; dx <= reach; dx += 0.5) {
      for (let dz = -reach; dz <= reach; dz += 0.5) {
        if (Math.hypot(dx, dz) <= reach && walkable({ x: spot.x + dx, z: spot.z + dz })) return true;
      }
    }
    return false;
  };

  it("knows what cannot be walked to: the sea, the pond and the inside of a hill or a house", () => {
    expect(walkable({ x: 0, z: 130 })).toBe(false);
    expect(walkable({ x: 42, z: -24 })).toBe(false);
    expect(walkable(STATION)).toBe(false);
    expect(walkable(TUNNEL_WALLS[3])).toBe(false);
  });

  it("reaches every star, gem, fawn, bell, friend and sleeper on foot", () => {
    for (const s of STARS) expect(near(s, s.id.endsWith("trunks") || s.id.endsWith("mailbags") ? 3 : 1), s.id).toBe(true);
    for (const find of [...GEMS, ...FAWNS, ...BELLS]) expect(near(find), find.id).toBe(true);
    for (const npc of NPCS) expect(near(npc, 3), npc.id).toBe(true);
    for (const c of CHIMES) expect(near(c), c.id).toBe(true);
    for (const spot of [MUSIC_BOX, TURNTABLE, { x: -9, z: 36.4 }]) expect(near(spot, 2)).toBe(true);
    for (const step of STEPS) expect(near(step, step.radius + 1.5), step.id).toBe(true);
  });

  it("can stand beside a train wherever it stops, so Milo can always get down", () => {
    for (const spot of RAIL_SPOTS) expect(near(spot, 3.5), `${spot.x.toFixed(1)}, ${spot.z.toFixed(1)}`).toBe(true);
  });

  it("walks onto the platform, into the goods yard and along the number line", () => {
    for (const rect of [PLATFORM, GOODS_YARD.ground, NUMBER_LINE.ground] as LevelRect[]) {
      for (let x = Math.ceil(rect.west) + 1; x < rect.east; x += 3) expect(near({ x, z: (rect.north + rect.south) / 2 })).toBe(true);
    }
    expect(near(SPAWN)).toBe(true);
  });
});

describe("the scenery of Whistle Junction", () => {
  const scenery = getScenery();

  it("grows the same railway from the same seed, and another from another", () => {
    expect(generateScenery()).toEqual(scenery);
    expect(generateScenery(7).trees).not.toEqual(scenery.trees);
  });

  it("has plenty to look at, and few enough things to draw on a phone", () => {
    const count = (n: number, least: number, most: number, what: string) => {
      expect(n, what).toBeGreaterThanOrEqual(least);
      expect(n, what).toBeLessThanOrEqual(most);
    };
    count(scenery.trees.length, 70, 100, "trees");
    count(scenery.bushes.length, 40, 85, "bushes");
    count(scenery.rocks.filter((r) => r.solid).length, 14, 30, "boulders");
    count(scenery.clutter.length, 30, 45, "clutter");
    count(scenery.tufts.length, 250, 380, "tufts");
    for (const kind of ["oak", "poplar"]) expect(scenery.trees.filter((t) => t.kind === kind).length, kind).toBeGreaterThan(20);
    for (const kind of ["churn", "crate", "stack"]) expect(scenery.clutter.filter((c) => c.kind === kind).length, kind).toBeGreaterThan(6);
  });

  it("stands everything on the ground, off the paved ground and the ballast", () => {
    for (const thing of [...scenery.trees, ...scenery.bushes, ...scenery.rocks, ...scenery.clutter, ...scenery.tufts]) {
      expect(thing.y).toBeCloseTo(terrainHeight(thing.x, thing.z), 6);
      expect(outsideRect(PLATFORM, thing.x, thing.z)).toBeGreaterThan(0.5);
      expect(outsideRect(NUMBER_LINE.ground, thing.x, thing.z)).toBeGreaterThan(0.5);
      expect(trackDistance(thing.x, thing.z)).toBeGreaterThan(1.9);
    }
  });

  it("grows heather all over the heather hill, but not where the star is, and first of all, so that a phone that draws less keeps it", () => {
    const heather = scenery.tufts.slice(0, 100);
    for (const tuft of heather) {
      expect(Math.hypot(tuft.x - HEATHER_HILL.x, tuft.z - HEATHER_HILL.z)).toBeLessThan(HEATHER_HILL.radius);
      expect(tuft.tint).toBeGreaterThanOrEqual(TUFT_TINTS - 1);
      expect(Math.hypot(tuft.x - HEATHER_HILL.x, tuft.z - HEATHER_HILL.z)).toBeGreaterThan(1.4);
    }
    // On every side of it, low down and high up.
    for (let side = 0; side < 6; side++) for (const [low, high] of [[2, 7], [7, 12]]) {
      const here = heather.filter((tuft) => {
        const [dx, dz] = [tuft.x - HEATHER_HILL.x, tuft.z - HEATHER_HILL.z];
        const far = Math.hypot(dx, dz);
        return far >= low && far < high && Math.floor(((Math.atan2(dz, dx) + Math.PI) / (2 * Math.PI)) * 6) % 6 === side;
      });
      expect(here.length, `side ${side}, ${low} to ${high} m from the top`).toBeGreaterThan(1);
    }
  });

  it("grows a hedge along the foot of the tunnel's hill on both sides, with no gap for Milo to walk up to its slope", () => {
    for (const side of [-1, 1]) {
      const hedge = scenery.bushes.filter((bush) => Math.abs(bush.x - (TUNNEL.x + side * TUNNEL.halfWidth)) < 1 && Math.abs(bush.z - TUNNEL.z) < TUNNEL.halfLength).sort((a, b) => a.z - b.z);
      expect(hedge.length).toBeGreaterThan(4);
      const reach = (bush: (typeof hedge)[number]) => BUSH_SIZE.reach * bush.scale;
      expect(hedge[0].z - reach(hedge[0])).toBeLessThan(TUNNEL.z - TUNNEL.halfLength * 0.7);
      expect(hedge[hedge.length - 1].z + reach(hedge[hedge.length - 1])).toBeGreaterThan(TUNNEL.z + TUNNEL.halfLength * 0.7);
      for (let i = 1; i < hedge.length; i++) expect(hedge[i].z - reach(hedge[i]) - hedge[i - 1].z - reach(hedge[i - 1])).toBeLessThan(0.7);
      // The gem behind the hill stays easy to pick up.
      for (const bush of hedge) for (const gem of GEMS) expect(Math.hypot(gem.x - bush.x, gem.z - bush.z)).toBeGreaterThan(reach(bush) + 0.6);
    }
  });

  it("lets no tree hide the trunks to climb or the mailbag to bounce on", () => {
    for (const thing of [...STEPS, ...MAILBAGS]) {
      for (const tree of scenery.trees) expect(Math.hypot(tree.x - thing.x, tree.z - thing.z) - TREE_SIZE[tree.kind].reach * tree.scale, `${thing.id}, a tree at ${tree.x.toFixed(1)}, ${tree.z.toFixed(1)}`).toBeGreaterThan(3.5);
    }
  });

  it("turns the broad side of the bell between the tunnel and the turntable to the turntable, where Milo comes from", () => {
    const spot = BELLS[2];
    expect(Math.cos((spot.turn ?? 0) - Math.atan2(TURNTABLE.x - spot.x, TURNTABLE.z - spot.z))).toBeGreaterThan(0.95);
  });
});
