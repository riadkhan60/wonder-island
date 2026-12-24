import { describe, expect, it, vi } from "vitest";
import { createRng, randRange } from "@/game/core/rng";
import { CONTINENTS } from "@/game/world/airfield/continents";
import { BALLOON, BRIDGES, HANGAR_WALLS, HOME, NPCS, PARKED_PLANES, PINWHEELS, SLAB_TOP, STANDING, STARS, propHeight } from "@/game/world/airfield/layout";
import { TREE_SIZE, getScenery } from "@/game/world/airfield/scenery";
import { BAYS, FAN_SITE, HANGAR, HANGARS, LAGOON, MAST_SITE, NEST_TREE_SITE, LIGHTHOUSE_SITE, PIER, RUNWAY, SPAWN, TOWER_SITE, WINDMILL_SITE } from "@/game/world/airfield/sites";
import { solids } from "@/game/world/clearance";
import { getWorld } from "@/game/world/worlds";
import { AIRFIELD_SKY, GAME_SKY, PLANE_BAYS, RACE_SKY, planeAtHome } from "./airfieldSite";
import { PLANE, planePose, stepPlane, type Plane, type PlaneEvent, type PlaneInput } from "./plane";

const STEP = 1 / 60;
const SKY = AIRFIELD_SKY;
const NONE: PlaneInput = { steer: 0, throttle: 0, brake: 0 };
const UP: PlaneInput = { ...NONE, throttle: 1 };
const DOWN: PlaneInput = { ...NONE, brake: 1 };

const aloft = (x: number, y: number, z: number, yaw: number, over: Partial<Plane> = {}): Plane => ({ ...planeAtHome(), x, y, z, yaw, level: y, speed: PLANE.cruise, airborne: true, ...over });

type Hands = PlaneInput | ((t: number, now: Plane) => PlaneInput);
function fly(plane: Plane, seconds: number, input: Hands, look: (now: Plane, before: Plane, t: number) => boolean | void = () => {}): { plane: Plane; events: PlaneEvent[] } {
  let now = plane;
  const events: PlaneEvent[] = [];
  for (let i = 0; i < seconds * 60; i++) {
    const step = stepPlane(now, typeof input === "function" ? input(i * STEP, now) : input, STEP, SKY);
    const over = look(step.plane, now, (i + 1) * STEP);
    now = step.plane;
    events.push(...step.events);
    if (over === true) break;
  }
  return { plane: now, events };
}
const of = (events: readonly PlaneEvent[], type: PlaneEvent["type"]) => events.filter((event) => event.type === type);

/** The wheel, turned towards a point. */
const towards = (now: Plane, x: number, z: number): number => Math.max(-1, Math.min(1, -3 * Math.atan2(Math.sin(Math.atan2(x - now.x, z - now.z) - now.yaw), Math.cos(Math.atan2(x - now.x, z - now.z) - now.yaw))));

/** What is wrong with where she is, if anything: in the ground, in a thing, in a roof, or out of the sky. */
function wrong(p: Plane): string | null {
  const where = `at ${p.x.toFixed(1)}, ${p.y.toFixed(1)}, ${p.z.toFixed(1)}`;
  if (p.y < getWorld("airfield").groundHeight(p.x, p.z) - 0.02) return `in the ground ${where}`;
  if (Math.hypot(p.x, p.z) > SKY.edge + 1e-6 || p.y > SKY.ceiling + 1e-6) return `out of the sky ${where}`;
  if (!p.airborne) return null;
  if (p.speed <= 6) return `slow ${where}`;
  for (const r of SKY.rounds) if (p.y < r.top - 0.3 && Math.hypot(p.x - r.x, p.z - r.z) < r.radius + 0.7) return `in the thing at ${r.x.toFixed(1)}, ${r.z.toFixed(1)} ${where}`;
  for (const h of HANGARS) {
    const [aside, high] = [p.z - h.z, p.y - 1.6];
    if (Math.abs(p.x - h.x) < HANGAR.halfLength - 0.2 && Math.hypot(aside, high + 0.9) > HANGAR.radius - 1 && Math.hypot(aside, high) < HANGAR.radius) return `in the roof of the ${h.id} hangar ${where}`;
  }
  return null;
}

describe("the sky of the games that are flown from beginning to end", () => {
  it("is the airfield's own, but for her never coming down in it, however long Down is held", () => {
    // Low over the runway, where she would touch down at once.
    let [game, free] = [aloft(-40, 4, -8, Math.PI / 2), aloft(-40, 4, -8, Math.PI / 2)];
    for (let i = 0; i < 60 * 5; i++) {
      game = stepPlane(game, DOWN, STEP, GAME_SKY).plane;
      free = stepPlane(free, DOWN, STEP, SKY).plane;
      expect(game.airborne).toBe(true);
    }
    expect(free.airborne).toBe(false);
    expect(game.y - AIRFIELD_SKY.top(game.x, game.z)).toBeGreaterThan(PLANE.air - 0.1);
    for (const same of ["top", "water", "roads", "rounds", "halls", "edge", "ceiling"] as const) expect(GAME_SKY[same]).toBe(AIRFIELD_SKY[same]);
  });

  it("has nothing for her to rise over where a friend and their plane stood while all of them race, and everything else", () => {
    const gone = new Set([...PARKED_PLANES, ...NPCS].map(({ x, z }) => `${x} ${z}`));
    expect(RACE_SKY.rounds).toEqual(GAME_SKY.rounds.filter(({ x, z }) => !gone.has(`${x} ${z}`)));
    expect(RACE_SKY.rounds.length).toBe(GAME_SKY.rounds.length - PARKED_PLANES.length - NPCS.length);
    for (const same of ["top", "flat", "water", "roads", "halls", "edge", "ceiling"] as const) expect(RACE_SKY[same]).toBe(GAME_SKY[same]);
    // Down all the way over Stefan's place beside the lagoon, along the grass.
    const { x, z } = PARKED_PLANES.find((plane) => plane.id === "stefan")!;
    const highest = (sky: typeof GAME_SKY) => {
      let plane = aloft(x - 16, 4, z, Math.PI / 2);
      let most = -Infinity;
      for (let i = 0; i < 60 * 4 && plane.x < x + 2; i++) {
        plane = stepPlane(plane, DOWN, STEP, sky).plane;
        if (Math.abs(plane.x - x) < 2) most = Math.max(most, plane.y - AIRFIELD_SKY.top(plane.x, plane.z));
      }
      return most;
    };
    expect(highest(GAME_SKY)).toBeGreaterThan(PLANE.air + 1.5);
    expect(highest(RACE_SKY)).toBeLessThan(PLANE.air + 0.6);
  });
});

describe("the airfield's sky, as the game starts", () => {
  it("is not worked out yet: nobody waits for the trees of an island they are not on", async () => {
    const grown = vi.fn();
    vi.resetModules();
    vi.doMock("@/game/world/airfield/scenery", async (original) => {
      const real = await original<typeof import("@/game/world/airfield/scenery")>();
      return { ...real, getScenery: () => (grown(), real.getScenery()) };
    });
    const { AIRFIELD_SKY: sky } = await import("./airfieldSite");
    expect(grown).not.toHaveBeenCalled();
    expect(sky.rounds.length).toBeGreaterThan(20);
    expect(grown).toHaveBeenCalled();
    // And it is gathered once, not over and over.
    expect(sky.rounds).toBe(sky.rounds);
    expect(sky.roads.obstacles).toBe(sky.roads.obstacles);
    vi.doUnmock("@/game/world/airfield/scenery");
    vi.resetModules();
  });
});

describe("the airfield as a sky", () => {
  it("has the tower, the windmill, the lighthouse, the mast and the tallest pine to go round, and everything else to fly over", () => {
    const round = SKY.rounds.filter((r) => !r.over);
    const tall = [TOWER_SITE, WINDMILL_SITE, LIGHTHOUSE_SITE, MAST_SITE, NEST_TREE_SITE];
    expect(round).toHaveLength(tall.length);
    for (const site of tall) expect(round.some((r) => r.x === site.x && r.z === site.z)).toBe(true);
    // The windmill's sails sweep wider than its foot.
    expect(round.find((r) => r.x === WINDMILL_SITE.x)!.radius).toBeGreaterThan(5);
  });

  it("knows of everything that stands higher than she skims, and how high it is", () => {
    const { trees } = getScenery();
    const things = [
      ...trees.map((t) => ({ x: t.x, z: t.z, top: t.y + TREE_SIZE[t.kind].height * t.scale, reach: TREE_SIZE[t.kind].reach * t.scale })),
      ...STANDING.filter((s) => !HANGAR_WALLS.includes(s)).map((s) => ({ x: s.x, z: s.z, top: s.y + s.height, reach: s.radius })),
      { x: HOME.x, z: HOME.z, top: HOME.y + 4, reach: HOME.radius },
      { x: BALLOON.x, z: BALLOON.z, top: BALLOON.y + 9.3, reach: 2.6 },
      ...PINWHEELS.map((p) => ({ x: p.x, z: p.z, top: p.y + 3.2, reach: 0.9 })),
      ...NPCS.map((npc) => ({ x: npc.x, z: npc.z, top: npc.y + 2.4, reach: 0.9 })),
    ];
    let known = 0;
    for (const thing of things) {
      if (thing.top - getWorld("airfield").groundHeight(thing.x, thing.z) < PLANE.air - 0.3) continue;
      known++;
      const by = SKY.rounds.filter((r) => Math.hypot(r.x - thing.x, r.z - thing.z) + thing.reach <= r.radius + 0.05 && r.top >= thing.top - 0.05);
      expect(by.length, `${thing.x.toFixed(1)}, ${thing.z.toFixed(1)}`).toBeGreaterThan(0);
    }
    expect(known).toBeGreaterThan(80);
  });

  it("lets her come down on the runway, the lawns, the lagoon, a continent and the sea", () => {
    for (const x of [-50, -20, 0, 30, 50]) expect(SKY.flat(x, RUNWAY.z), `runway ${x}`).toBe(true);
    expect(SKY.flat(0, 12)).toBe(true);
    expect(SKY.flat(HANGARS[0].x, HANGARS[0].z)).toBe(true);
    expect(SKY.flat(LAGOON.x - 48, LAGOON.z)).toBe(true);
    expect(SKY.flat(-10, 130)).toBe(true);
    expect(SKY.flat(140, 0)).toBe(true);
    expect(CONTINENTS.filter((c) => SKY.flat(c.middle.x + 4, c.middle.z) || SKY.flat(c.middle.x - 4, c.middle.z)).length).toBeGreaterThanOrEqual(4);
  });

  it("does not let her down on a slope, on a deck, or beside anything that stands", () => {
    expect(SKY.flat(WINDMILL_SITE.x + 16, WINDMILL_SITE.z)).toBe(false);
    for (const z of [PIER.from + 4, 95, PIER.to - 1]) expect(SKY.flat(PIER.x, z), `pier ${z}`).toBe(false);
    for (const site of [TOWER_SITE, MAST_SITE, HOME, BALLOON, ...NPCS]) for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) expect(SKY.flat(site.x + dx * 2, site.z + dz * 2)).toBe(false);
    for (const h of HANGARS) for (const side of [-1, 1]) expect(SKY.flat(h.x, h.z + side * HANGAR.radius)).toBe(false);
  });

  it("knows water from land", () => {
    expect(SKY.water!(LAGOON.x, LAGOON.z + 27)).toBe(true);
    expect(SKY.water!(0, 140)).toBe(true);
    expect(SKY.water!(SPAWN.x, SPAWN.z)).toBe(false);
    for (const c of CONTINENTS) expect(SKY.water!(c.middle.x, c.middle.z), c.id).toBe(false);
  });

  it("floats her on the water, with the sea level under her floats", () => {
    expect(SKY.roads.support(0, 140)).toBe(0);
    expect(SKY.roads.support(CONTINENTS[0].middle.x, CONTINENTS[0].middle.z)).toBeCloseTo(SLAB_TOP, 6);
    expect(SKY.roads.support(0, 10)).toBeCloseTo(1.6, 6);
  });

  it("stops her at everything that stops Milo, and where a deck begins", () => {
    for (const s of solids("airfield")) expect(SKY.roads.obstacles.some((o) => o.x === s.x && o.z === s.z && o.reach >= s.reach), `${s.x}, ${s.z}`).toBe(true);
    // Rolling along the pier, or across under it, she is always turned aside before she touches it.
    for (let z = PIER.from + 0.5; z < PIER.to; z += 0.5) {
      for (const aside of [-1.4, 0, 1.4]) expect(SKY.roads.obstacles.some((o) => Math.hypot(o.x - PIER.x - aside, o.z - z) < o.reach), `${z}, ${aside}`).toBe(true);
    }
  });
});

describe("her four bays", () => {
  it("waits in the first of them, on the apron, looking at the runway", () => {
    expect(planeAtHome()).toMatchObject({ x: BAYS[0].x, z: BAYS[0].z, yaw: BAYS[0].yaw, airborne: false, speed: 0 });
    expect(planeAtHome().y).toBeCloseTo(1.6, 5);
    expect(PLANE_BAYS.map((bay) => bay.id)).toEqual(BAYS.map((bay) => bay.id));
  });

  it("leaves each of them with nothing but Go, and is up after a short run", () => {
    for (const bay of PLANE_BAYS) {
      const start: Plane = { ...planeAtHome(), x: bay.x, z: bay.z, yaw: bay.yaw, y: SKY.roads.support(bay.x, bay.z) };
      let run = 0;
      const { plane, events } = fly(start, 6, UP, (now, before) => {
        expect(wrong(now), bay.id).toBeNull();
        if (!before.airborne && now.airborne) run = Math.hypot(now.x - bay.x, now.z - bay.z);
      });
      expect(of(events, "bump"), bay.id).toEqual([]);
      expect(run, bay.id).toBeGreaterThan(5);
      expect(run, bay.id).toBeLessThan(14);
      expect(plane.airborne, bay.id).toBe(true);
    }
  });

  it("can turn right round on the spot in each of them", () => {
    for (const bay of PLANE_BAYS) {
      const start: Plane = { ...planeAtHome(), x: bay.x, z: bay.z, yaw: bay.yaw, y: SKY.roads.support(bay.x, bay.z) };
      const { events } = fly(start, 6, { ...NONE, steer: 1 });
      expect(events, bay.id).toEqual([]);
    }
  });
});

describe("flying about the airfield", () => {
  it("goes through both hangars in one straight line, from the west and from the east", () => {
    for (const way of [-1, 1]) {
      const inside = new Set<string>();
      const { plane } = fly(aloft(-62 * way, 5, 17, (way * Math.PI) / 2), 9, NONE, (now) => {
        expect(wrong(now)).toBeNull();
        for (const h of HANGARS) if (Math.abs(now.x - h.x) < 2 && Math.hypot(now.z - h.z, now.y - 1.6) < HANGAR.radius) inside.add(h.id);
      });
      expect([...inside].sort()).toEqual(["east", "west"]);
      expect(plane.x * way).toBeGreaterThan(55);
    }
  });

  it("lands on the runway from either end, on the grass, on the lagoon and on the sea, and stops there", () => {
    const from: [string, Plane, boolean][] = [
      ["runway from the west", aloft(-75, 9, RUNWAY.z, Math.PI / 2), false],
      ["runway from the east", aloft(75, 9, RUNWAY.z, -Math.PI / 2), false],
      ["the Pacific in the lagoon", aloft(-52, 12, -14, Math.PI), true],
      ["Africa and off its shore", aloft(-2, 12, -16, Math.PI), false],
      ["sea", aloft(-20, 12, 96, 0), true],
    ];
    for (const [name, start, water] of from) {
      const { plane, events } = fly(start, 14, DOWN, (now) => expect(wrong(now), name).toBeNull());
      expect(plane.airborne, name).toBe(false);
      expect(plane.speed, name).toBe(0);
      expect(of(events, "land"), name).toEqual([expect.objectContaining({ water })]);
    }
  });

  it("always comes down for a child who does nothing but hold Down, wherever that begins", () => {
    const rng = createRng(77);
    const late: string[] = [];
    for (let i = 0; i < 120; i++) {
      const angle = randRange(rng, -Math.PI, Math.PI);
      const far = 150 * Math.sqrt(rng());
      const start = aloft(Math.sin(angle) * far, randRange(rng, 24, 44), Math.cos(angle) * far, randRange(rng, -3.1, 3.1));
      let down = Infinity;
      fly(start, 40, DOWN, (now, _, t) => {
        if (!now.airborne) down = t;
        return !now.airborne;
      });
      if (down > 25) late.push(`${start.x.toFixed(0)}, ${start.z.toFixed(0)}, ${start.yaw.toFixed(1)}: ${down}`);
    }
    expect(late).toEqual([]);
  });

  it("gets up again from wherever she can come down: some way is open, near enough", () => {
    const rng = createRng(78);
    let tried = 0;
    const shut: string[] = [];
    while (tried < 60) {
      const [x, z] = [randRange(rng, -100, 100), randRange(rng, -100, 100)];
      if (!SKY.flat(x, z)) continue;
      tried++;
      let open = 0;
      for (let way = 0; way < 12; way++) {
        const start: Plane = { ...planeAtHome(), x, z, y: SKY.roads.support(x, z), yaw: (way * Math.PI) / 6 - 3 };
        const { plane } = fly(start, 5, UP, (now) => now.airborne);
        if (plane.airborne) open++;
      }
      if (open < 4) shut.push(`${x.toFixed(1)}, ${z.toFixed(1)}: ${open}`);
    }
    expect(shut).toEqual([]);
  });

  it("can be flown to each of the five stars in the air", () => {
    const stars = STARS.filter((s) => s.ride === "flying");
    expect(stars).toHaveLength(5);
    for (const star of stars) {
      // The one inside the hangar is for whoever comes from its end, down the long way from the west, or up from the wood.
      const from = star.id.endsWith("through") ? [[-66, 17], [-62, -4], [-66, 36], [88, 14]] : [[0, -8], [-60, -8], [60, -20]];
      for (const [x, z] of from) {
        let best = Infinity;
        fly(aloft(x, 14, z, Math.atan2(star.x - x, star.z - z)), 40, (_, now) => {
          // A child who steers at the star, and holds Up or Down till she is as high as it is.
          const off = star.y - PLANE.seat - now.y;
          return { steer: towards(now, star.x, star.z), throttle: off > 0.8 ? 1 : 0, brake: off < -0.8 ? 1 : 0 };
        }, (now) => {
          const pose = planePose(now);
          best = Math.min(best, Math.hypot(pose.x - star.x, pose.y + PLANE.seat - star.y, pose.z - star.z));
          return best < 2;
        });
        expect(best, `${star.id} from ${x}, ${z}`).toBeLessThan(2.4);
      }
    }
  });

  it("keeps clear of the pier and of the footbridge, however long Down is held", () => {
    let crossed = 0;
    for (const bridge of BRIDGES) {
      for (const s of [-0.4, 0, 0.4]) {
        const at = { x: bridge.x + bridge.dirX * bridge.length * s, z: bridge.z + bridge.dirZ * bridge.length * s };
        // Straight across it, from both sides.
        for (const side of [-1, 1]) {
          const [dx, dz] = [-bridge.dirZ * side, bridge.dirX * side];
          let over = false;
          fly(aloft(at.x - dx * 24, 6, at.z - dz * 24, Math.atan2(dx, dz)), 3.4, (_, now) => (Math.hypot(now.x - at.x, now.z - at.z) < 20 ? DOWN : NONE), (now) => {
            const deck = propHeight(now.x, now.z);
            if (deck === -Infinity || !now.airborne) return;
            over = true;
            expect(now.y - deck, `${bridge.id} at ${s}`).toBeGreaterThan(1.1);
          });
          if (over) crossed++;
        }
      }
    }
    // Now and then there was room on the beach to come down before it.
    expect(crossed).toBeGreaterThanOrEqual(8);
  });

  it("flies over the Big Fan and its clouds as if they were not there", () => {
    fly(aloft(FAN_SITE.x - 30, 11, FAN_SITE.z, Math.PI / 2), 4, NONE, (now) => expect(now.y).toBeCloseTo(11, 5));
  });

  it("never touches anything and never leaves the sky, whatever a child presses", () => {
    const rng = createRng(20261225);
    const faults: string[] = [];
    let landings = 0;
    for (let flight = 0; flight < 220 && faults.length < 5; flight++) {
      const angle = randRange(rng, -Math.PI, Math.PI);
      const far = 120 * Math.sqrt(rng());
      let hands: PlaneInput = NONE;
      let until = 0;
      const kind = flight % 5;
      const { events } = fly(aloft(Math.sin(angle) * far, 26, Math.cos(angle) * far, randRange(rng, -3.1, 3.1)), 30, (t) => {
        if (t < until) return hands;
        until = t + randRange(rng, 0.1, kind === 0 ? 7 : 2);
        hands = { steer: [-1, 0, 1, randRange(rng, -1, 1)][Math.floor(rng() * 4)], throttle: rng() < 0.3 ? 1 : 0, brake: rng() < (kind === 1 ? 0.9 : 0.45) ? 1 : 0, hop: rng() < 0.12 };
        return hands;
      }, (now, before, t) => {
        const what = wrong(now);
        if (what) faults.push(`flight ${flight}, ${t.toFixed(2)} s: ${what}`);
        if (before.airborne && Math.hypot(now.x - before.x, now.y - before.y, now.z - before.z) > 0.75) faults.push(`flight ${flight}, ${t.toFixed(2)} s: jumped at ${before.x.toFixed(1)}, ${before.y.toFixed(1)}, ${before.z.toFixed(1)} to ${now.x.toFixed(1)}, ${now.y.toFixed(1)}, ${now.z.toFixed(1)}`);
        return what !== null;
      });
      landings += of(events, "land").length;
    }
    expect(faults).toEqual([]);
    expect(landings).toBeGreaterThan(60);
  }, 60_000);
});
