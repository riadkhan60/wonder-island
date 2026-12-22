import { describe, expect, it } from "vitest";
import { PLAYER } from "@/game/config/player";
import { bounceHeightIn, jumpHeightIn } from "@/game/logic/locomotion";
import { coversMat } from "../matView";
import { bridgeDeckHeight } from "../props";
import { GRAVITY, SWIM, WORLD } from "./config";
import {
  ANCHOR,
  ARCH,
  ARCH_PILLARS,
  BRAIN_CORALS,
  BRIDGES,
  buildClearZones,
  CHEST,
  CHIME_ARC,
  CHIMES,
  CLAMS,
  DEN,
  FINISH_FLAG,
  GANGPLANK,
  GARDEN,
  GEMS,
  GIANT_ANEMONES,
  GIANT_CLAM,
  HELMET,
  HOME,
  MAST,
  NPCS,
  NURSERY,
  NURSERY_PLACES,
  RINGS,
  SEAHORSES,
  SHIP,
  SHIP_DECK,
  STARS,
  STEPS,
  STERN_DECK,
  supportHeight,
  TABLE_CORALS,
  VENTS,
} from "./layout";
import { HILLS, KELP_FOREST, PATHS, RIDGE, SHIP_BED, SPAWN, STATIONS } from "./sites";
import { coastRadius, pathDistance, ridgeDistance, terrainHeight, terrainSlopeDegrees } from "./terrain";

type Spot = { x: number; z: number };

const apart = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.z - b.z);
const star = (id: string) => STARS.find((s) => s.id === id)!;
const gem = (id: string) => GEMS.find((g) => g.id === id)!;
const friend = (id: string) => NPCS.find((n) => n.id === id)!;
const baby = (id: string) => SEAHORSES.find((m) => m.id === id)!;
/** 0 in the middle of the reef, 1 where the sand ends. */
const towardsEdge = (p: Spot) => Math.hypot(p.x, p.z) / coastRadius(Math.atan2(p.z, p.x));

/** Under the sea Milo falls slowly and swims. */
const SEA = { gravity: GRAVITY, swim: SWIM };
const reefJump = jumpHeightIn(SEA);
const homeJump = jumpHeightIn({});
/** How high the middle of Milo's body gets with a jump off the floor at a place. */
const jumpApex = (floor: number) => floor + PLAYER.centerHeight + reefJump;
/** True for a star that no jump reaches: Milo has to swim up to it. */
const needsSwim = (s: { x: number; y: number; z: number }) => s.y - jumpApex(supportHeight(s.x, s.z)) > PLAYER.collectRadius;

/** True when the things stand on more than one side of a point, so it really is among them. */
function surrounds(things: readonly Spot[], middle: Spot): boolean {
  return (
    things.some((t) => t.x < middle.x) &&
    things.some((t) => t.x > middle.x) &&
    things.some((t) => t.z < middle.z) &&
    things.some((t) => t.z > middle.z)
  );
}

/** How far a point is from a trail, given as a list of points. */
function distanceToTrail(trail: readonly Spot[], p: Spot): number {
  let best = Infinity;
  for (let i = 0; i < trail.length - 1; i++) {
    const a = trail[i];
    const b = trail[i + 1];
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const t = Math.min(1, Math.max(0, ((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz)));
    best = Math.min(best, Math.hypot(p.x - (a.x + dx * t), p.z - (a.z + dz * t)));
  }
  return best;
}

describe("the table corals", () => {
  it("stands four in a curve, each one a floaty hop higher than the last", () => {
    expect(TABLE_CORALS).toHaveLength(4);
    let previous = TABLE_CORALS[0].y;
    for (const table of TABLE_CORALS) {
      const top = table.y + table.height;
      expect(top - previous, table.id).toBeGreaterThan(1.2);
      expect(top - previous, table.id).toBeLessThan(reefJump * 0.7);
      expect(table.radius, table.id).toBeGreaterThanOrEqual(1.4);
      previous = top;
    }
  });

  it("stands each close enough to the next to float across, with room to walk between them", () => {
    for (let i = 1; i < TABLE_CORALS.length; i++) {
      const gap = apart(TABLE_CORALS[i], TABLE_CORALS[i - 1]) - TABLE_CORALS[i].radius - TABLE_CORALS[i - 1].radius;
      expect(gap).toBeGreaterThan(0.2);
      expect(gap).toBeLessThan(1.2);
    }
  });

  it("stands them on level sand a short walk from the submarine, off the trails, with a star on the highest", () => {
    for (const table of TABLE_CORALS) {
      expect(terrainSlopeDegrees(table.x, table.z), table.id).toBeLessThan(8);
      expect(table.y, table.id).toBeCloseTo(terrainHeight(table.x, table.z), 5);
      expect(pathDistance(table.x, table.z), table.id).toBeGreaterThan(table.radius + 2);
    }
    expect(apart(TABLE_CORALS[0], SPAWN)).toBeLessThan(24);
    const top = TABLE_CORALS[TABLE_CORALS.length - 1];
    const s = star("reef-star-tables");
    expect(apart(s, top)).toBeLessThan(0.01);
    expect(s.y - (top.y + top.height)).toBeGreaterThan(1);
    expect(s.y - (top.y + top.height)).toBeLessThan(PLAYER.centerHeight + PLAYER.collectRadius - 0.4);
  });
});

describe("the giant clam", () => {
  it("lies open on the sand in the east: low enough to hop onto from anywhere round it", () => {
    expect(GIANT_CLAM.x).toBeGreaterThan(30);
    expect(GIANT_CLAM.radius).toBeGreaterThanOrEqual(1.8);
    expect(GIANT_CLAM.height).toBeLessThan(homeJump * 0.7);
    expect(terrainSlopeDegrees(GIANT_CLAM.x, GIANT_CLAM.z)).toBeLessThan(6);
    expect(pathDistance(GIANT_CLAM.x, GIANT_CLAM.z)).toBeGreaterThan(GIANT_CLAM.radius + 3);
  });

  it("holds a star over its pearl, within a little jump of anyone standing on the clam", () => {
    const s = star("reef-star-pearl");
    expect(apart(s, GIANT_CLAM)).toBeLessThan(0.01);
    const top = GIANT_CLAM.y + GIANT_CLAM.height;
    // Above the pearl, which is as high as Milo's shoulder.
    expect(s.y - top).toBeGreaterThan(1.3);
    expect(s.y - (top + PLAYER.centerHeight + homeJump)).toBeLessThan(0);
  });

  it("is listed after the table corals: the tall things to climb first, the low one last", () => {
    expect(STEPS.map((s) => s.id)).toEqual([...TABLE_CORALS, GIANT_CLAM].map((s) => s.id));
  });
});

describe("the sunken ship", () => {
  const deckTop = SHIP.y + SHIP.deckHeight;
  const sternTop = SHIP.y + SHIP.sternHeight;

  it("lies level on its bed of sand in the middle of the reef, broadside to the trail from the submarine", () => {
    expect(apart(SHIP, SHIP_BED)).toBeLessThan(3);
    expect(SHIP.y).toBeCloseTo(SHIP_BED.height, 5);
    // Bow to the west, stern to the east: a child coming up the trail sees the whole ship side on.
    expect(SHIP.dirX).toBeCloseTo(1, 5);
    expect(SHIP.dirZ).toBeCloseTo(0, 5);
    // From bow to stern it lies on flat sand.
    for (const along of [SHIP.bow, SHIP.deckFrom, 0, SHIP.deckTo, SHIP.sternTo]) {
      for (const across of [-SHIP.halfBeam, SHIP.halfBeam]) {
        expect(terrainHeight(SHIP.x + along, SHIP.z + across), `${along},${across}`).toBeCloseTo(SHIP_BED.height, 1);
      }
    }
  });

  it("has a main deck to walk on and a higher deck at the stern, one easy hop up", () => {
    expect(BRIDGES).toEqual([SHIP_DECK, STERN_DECK, GANGPLANK]);
    for (const deck of [SHIP_DECK, STERN_DECK]) {
      expect(deck.startHeight).toBe(deck.endHeight);
      expect(deck.arch).toBe(0);
      expect(deck.width).toBeCloseTo(SHIP.halfBeam * 2, 5);
      expect(deck.z).toBeCloseTo(SHIP.z, 5);
    }
    expect(SHIP_DECK.startHeight).toBeCloseTo(deckTop, 5);
    expect(STERN_DECK.startHeight).toBeCloseTo(sternTop, 5);
    // The decks meet end to end.
    expect(SHIP_DECK.x + SHIP_DECK.length / 2).toBeCloseTo(STERN_DECK.x - STERN_DECK.length / 2, 5);
    expect(sternTop - deckTop).toBeGreaterThan(0.8);
    expect(sternTop - deckTop).toBeLessThan(homeJump);
    expect(SHIP_DECK.length).toBeGreaterThan(8);
    // Standing anywhere on a deck, Milo stands at its height.
    expect(supportHeight(SHIP_DECK.x, SHIP.z)).toBeCloseTo(bridgeDeckHeight(SHIP_DECK, 0), 5);
    expect(supportHeight(STERN_DECK.x, SHIP.z + 1)).toBeCloseTo(bridgeDeckHeight(STERN_DECK, 0), 5);
    expect(supportHeight(SHIP.x, SHIP.z + SHIP.halfBeam + 1.2)).toBeLessThan(deckTop - 0.5);
  });

  it("has a gangplank from the sand up to the main deck, on the side the trail comes from", () => {
    const foot = { x: GANGPLANK.x - (GANGPLANK.dirX * GANGPLANK.length) / 2, z: GANGPLANK.z - (GANGPLANK.dirZ * GANGPLANK.length) / 2 };
    const head = { x: GANGPLANK.x + (GANGPLANK.dirX * GANGPLANK.length) / 2, z: GANGPLANK.z + (GANGPLANK.dirZ * GANGPLANK.length) / 2 };
    // Its foot is on the sand south of the ship, where the trail ends.
    expect(foot.z).toBeGreaterThan(SHIP.z + SHIP.halfBeam + 4);
    expect(GANGPLANK.startHeight).toBeCloseTo(terrainHeight(foot.x, foot.z), 1);
    expect(pathDistance(foot.x, foot.z)).toBeLessThan(1.5);
    // Its head meets the edge of the main deck, at the deck's height.
    expect(head.z).toBeCloseTo(SHIP.z + SHIP.halfBeam, 1);
    expect(Math.abs(head.x - SHIP_DECK.x)).toBeLessThan(SHIP_DECK.length / 2 - GANGPLANK.width / 2);
    expect(GANGPLANK.endHeight).toBeCloseTo(deckTop, 5);
    // Gentle enough to walk up: Milo manages 52 degrees, and this is half that.
    const climb = (Math.atan2(GANGPLANK.endHeight - GANGPLANK.startHeight, GANGPLANK.length) * 180) / Math.PI;
    expect(climb).toBeLessThan(28);
    expect(GANGPLANK.width).toBeGreaterThanOrEqual(1.6);
  });

  it("has a mast that reaches up towards the light, with a star at its top that only a swim can reach", () => {
    expect(MAST.z).toBeCloseTo(SHIP.z, 5);
    expect(Math.abs(MAST.x - SHIP_DECK.x)).toBeLessThan(SHIP_DECK.length / 2 - 1);
    expect(MAST.height).toBeGreaterThan(SHIP.deckHeight + 5);
    const s = star("reef-star-mast");
    expect(apart(s, MAST)).toBeLessThan(0.01);
    expect(s.y - (MAST.y + MAST.height)).toBeGreaterThan(0.8);
    expect(s.y - (MAST.y + MAST.height)).toBeLessThan(1.6);
    expect(needsSwim(s)).toBe(true);
    expect(s.y).toBeLessThan(SWIM.ceiling - 1.5);
  });

  it("keeps a gem on the stern deck, by the ship's wheel", () => {
    const g = gem("reef-gem-deck");
    expect(Math.abs(g.x - STERN_DECK.x)).toBeLessThan(STERN_DECK.length / 2 - 0.6);
    expect(Math.abs(g.z - SHIP.z)).toBeLessThan(SHIP.halfBeam - 0.8);
    expect(g.y - sternTop).toBeGreaterThan(0.5);
    expect(g.y - sternTop).toBeLessThan(1.2);
  });
});

describe("bubble vents", () => {
  it("opens four in the sand, on level ground", () => {
    expect(VENTS.map((v) => v.id)).toEqual(["vent-home", "vent-west", "vent-east", "vent-north"]);
    for (const vent of VENTS) {
      expect(terrainSlopeDegrees(vent.x, vent.z), vent.id).toBeLessThan(6);
      expect(ridgeDistance(vent.x, vent.z), vent.id).toBeGreaterThan(RIDGE.footWidth);
      expect(pathDistance(vent.x, vent.z), vent.id).toBeGreaterThan(vent.capRadius + 2);
    }
  });

  it("opens one near the submarine, where Milo learns to ride the bubbles", () => {
    expect(apart(VENTS[0], SPAWN)).toBeLessThan(14);
  });

  it("is low enough to step up onto with the smallest hop", () => {
    for (const vent of VENTS) expect(vent.capHeight, vent.id).toBeLessThan(homeJump * 0.5);
  });

  it("hangs a star high above every vent: out of reach of a jump, right in the way of the bubbles", () => {
    for (const vent of VENTS) {
      const s = STARS.find((st) => apart(st, vent) < 0.01);
      expect(s, vent.id).toBeDefined();
      const bounceApex = vent.y + vent.capHeight + PLAYER.centerHeight + bounceHeightIn(SEA, vent.bounceSpeed);
      expect(s!.y - jumpApex(vent.y), vent.id).toBeGreaterThan(PLAYER.collectRadius);
      expect(s!.y, vent.id).toBeLessThan(bounceApex - PLAYER.collectRadius * 0.5);
      expect(s!.y, vent.id).toBeLessThan(SWIM.ceiling - 2);
    }
  });
});

describe("stars to swim up to", () => {
  const high = ["reef-star-rings", "reef-star-kelp", "reef-star-jellies", "reef-star-arch", "reef-star-mast"].map(star);

  it("floats five stars where no jump reaches, well under the top of the water", () => {
    for (const s of high) {
      expect(needsSwim(s), s.id).toBe(true);
      // A star at the very top would be hard to stay on: there is water to spare above every one.
      expect(s.y, s.id).toBeLessThan(SWIM.ceiling - 1.5);
      expect(s.hint, s.id).toMatch(/[Ss]wim up/);
    }
  });

  it("leaves every other star within a jump, a hop up something or a ride on the bubbles", () => {
    for (const s of STARS) {
      if (high.includes(s) || VENTS.some((v) => apart(v, s) < 0.01)) continue;
      expect(needsSwim(s), s.id).toBe(false);
    }
  });

  it("floats the first of them over the main trail, where every child passes under it", () => {
    const s = star("reef-star-rings");
    expect(pathDistance(s.x, s.z)).toBeLessThan(0.6);
    expect(s.z).toBeLessThan(SPAWN.z - 20);
    expect(s.z).toBeGreaterThan(SPAWN.z - 34);
  });

  it("hangs three hoops along the trail that climb towards that star, to show the way up", () => {
    expect(RINGS).toHaveLength(3);
    const s = star("reef-star-rings");
    let previous = { z: Infinity, y: -Infinity };
    for (const ring of RINGS) {
      // Each is further along the trail, and higher, than the one before.
      expect(ring.z).toBeLessThan(previous.z);
      expect(ring.y).toBeGreaterThan(previous.y + 1);
      expect(pathDistance(ring.x, ring.z)).toBeLessThan(0.6);
      // Wide enough to swim through with room to spare.
      expect(ring.radius).toBeGreaterThan(PLAYER.radius * 2.5);
      previous = ring;
    }
    // The lowest is in a child's view from the trail, with its rim high enough to walk under; the highest is just below the star.
    expect(RINGS[0].y - terrainHeight(RINGS[0].x, RINGS[0].z) - RINGS[0].radius).toBeGreaterThan(0.9);
    expect(RINGS[0].y - terrainHeight(RINGS[0].x, RINGS[0].z)).toBeLessThan(3.6);
    expect(RINGS[2].z).toBeGreaterThan(s.z);
    expect(s.y - RINGS[2].y).toBeGreaterThan(0.8);
    expect(s.y - RINGS[2].y).toBeLessThan(2.5);
  });

  it("hangs one in the middle of the kelp forest, up among the tops of the kelp", () => {
    const s = star("reef-star-kelp");
    expect(apart(s, KELP_FOREST)).toBeLessThan(0.01);
  });

  it("hangs one under the stone arch, which is tall and wide enough to swim through", () => {
    const s = star("reef-star-arch");
    expect(apart(s, ARCH)).toBeLessThan(0.01);
    expect(ARCH_PILLARS).toHaveLength(2);
    const [a, b] = ARCH_PILLARS;
    expect(apart(a, b)).toBeCloseTo(ARCH.span, 5);
    expect((a.x + b.x) / 2).toBeCloseTo(ARCH.x, 5);
    expect((a.z + b.z) / 2).toBeCloseTo(ARCH.z, 5);
    // Room between the pillars, and between the star and the stone above it.
    expect(ARCH.span - 2 * ARCH.pillarRadius).toBeGreaterThan(3);
    expect(ARCH.y + ARCH.height - s.y).toBeGreaterThan(1.2);
    for (const pillar of ARCH_PILLARS) {
      expect(terrainSlopeDegrees(pillar.x, pillar.z)).toBeLessThan(10);
      expect(towardsEdge(pillar)).toBeLessThan(0.8);
      expect(pathDistance(pillar.x, pillar.z)).toBeGreaterThan(pillar.radius + 3);
      for (const npc of NPCS) if (npc.stage) expect(coversMat(npc.stage, { x: pillar.x, z: pillar.z, reach: pillar.radius, height: ARCH.height + ARCH.thickness })).toBe(false);
    }
  });
});

describe("the singing shells", () => {
  const station = STATIONS.chimes;

  it("lays eight in an arc, their notes rising from west to east", () => {
    expect(CHIMES).toHaveLength(8);
    CHIMES.forEach((shell, note) => expect(shell.note).toBe(note));
    for (let i = 1; i < CHIMES.length; i++) expect(CHIMES[i].x).toBeGreaterThan(CHIMES[i - 1].x);
    for (const shell of CHIMES) expect(shell.z).toBeLessThanOrEqual(CHIME_ARC.z + 0.001);
  });

  it("spaces them one step apart, so walking along the arc plays them one by one", () => {
    for (let i = 1; i < CHIMES.length; i++) {
      const gap = apart(CHIMES[i], CHIMES[i - 1]);
      expect(gap).toBeGreaterThan(CHIMES[i].radius * 2);
      expect(gap).toBeLessThan(2.6);
    }
  });

  it("lays every shell flat on the level sand of the clearing, to walk over without a hop", () => {
    for (const shell of CHIMES) {
      expect(apart(shell, station), shell.id).toBeLessThan(station.inner - shell.radius);
      expect(shell.y, shell.id).toBeCloseTo(station.height, 1);
      expect(shell.top, shell.id).toBeUndefined();
      expect(shell.stretch, shell.id).toBeUndefined();
    }
  });

  it("turns every shell to fan out from the middle of the arc, its hinge towards the star", () => {
    for (const shell of CHIMES) {
      expect(shell.yaw, shell.id).toBeDefined();
      // A shell's fan opens along its own +z. Turned by its yaw, that points straight away from the middle of the arc.
      const away = apart(shell, CHIME_ARC);
      expect(Math.sin(shell.yaw!), shell.id).toBeCloseTo((shell.x - CHIME_ARC.x) / away, 6);
      expect(Math.cos(shell.yaw!), shell.id).toBeCloseTo((shell.z - CHIME_ARC.z) / away, 6);
    }
  });

  it("floats a star in the middle of the arc, clear of every shell", () => {
    const s = star("reef-star-shells");
    expect(apart(s, CHIME_ARC)).toBeLessThan(0.01);
    for (const shell of CHIMES) expect(apart(s, shell), shell.id).toBeGreaterThan(shell.radius + 1.5);
  });
});

describe("landmarks", () => {
  it("has the five reef friends, each in their own clearing", () => {
    expect(NPCS.map((n) => n.id)).toEqual(["simon", "otis", "opal", "della", "polly"]);
    expect(NPCS.map((n) => n.species)).toEqual(["seahorse", "otter", "octopus", "dolphin", "pufferfish"]);
    expect(NPCS.map((n) => n.name)).toEqual(["Simon the Seahorse", "Otis the Otter", "Opal the Octopus", "Della the Dolphin", "Polly the Pufferfish"]);
    for (const npc of NPCS) {
      const station = STATIONS[npc.id as keyof typeof STATIONS];
      expect(apart(npc, station), npc.id).toBeLessThan(station.inner);
    }
  });

  it("grows a nursery of soft sea grass beside Simon, with a cradle in it for every baby seahorse", () => {
    const simon = friend("simon");
    expect(apart(NURSERY, simon)).toBeGreaterThan(NURSERY.radius + 1);
    expect(apart(NURSERY, simon)).toBeLessThan(NURSERY.radius + 3);
    expect(apart(NURSERY, STATIONS.simon) + NURSERY.radius).toBeLessThan(STATIONS.simon.inner + 0.5);
    expect(terrainSlopeDegrees(NURSERY.x, NURSERY.z)).toBeLessThan(2);
    expect(NURSERY_PLACES).toHaveLength(SEAHORSES.length);
    for (const place of NURSERY_PLACES) expect(apart(place, NURSERY)).toBeLessThan(NURSERY.radius - 0.4);
    for (let i = 0; i < NURSERY_PLACES.length; i++) {
      for (let j = i + 1; j < NURSERY_PLACES.length; j++) expect(apart(NURSERY_PLACES[i], NURSERY_PLACES[j])).toBeGreaterThan(0.9);
    }
  });

  it("turns Simon towards the trail that brings Milo to him", () => {
    const simon = friend("simon");
    const trailEnd = PATHS[7][PATHS[7].length - 1];
    const facing = { x: simon.x + Math.sin(simon.yaw), z: simon.z + Math.cos(simon.yaw) };
    expect(apart(facing, trailEnd)).toBeLessThan(apart(simon, trailEnd));
  });

  it("rests Milo's submarine on the sand beside the start, off the trail", () => {
    expect(HOME.y).toBeGreaterThan(1);
    expect(apart(HOME, SPAWN)).toBeLessThan(9);
    expect(pathDistance(HOME.x, HOME.z)).toBeGreaterThan(HOME.radius + 1);
  });

  it("turns the finish flag's checks to Della's play mat, with the cloth flying out on the side away from her", () => {
    const mat = friend("della").stage!;
    // The cloth flies out along the flag's own +x, so its checks face along its own z.
    const face = { x: Math.sin(FINISH_FLAG.yaw), z: Math.cos(FINISH_FLAG.yaw) };
    const flies = { x: Math.cos(FINISH_FLAG.yaw), z: -Math.sin(FINISH_FLAG.yaw) };
    const toMat = { x: mat.x - FINISH_FLAG.x, z: mat.z - FINISH_FLAG.z };
    const facing = Math.abs(face.x * toMat.x + face.z * toMat.z) / Math.hypot(toMat.x, toMat.z);
    expect(facing).toBeGreaterThan(Math.cos((25 * Math.PI) / 180));
    const della = friend("della");
    expect(flies.x * (della.x - FINISH_FLAG.x) + flies.z * (della.z - FINISH_FLAG.z)).toBeLessThan(0);
  });

  it("stands a den beside Opal and a finish flag beside Della, off their play mats and out of the camera's way", () => {
    for (const [thing, id] of [[DEN, "opal"], [FINISH_FLAG, "della"]] as const) {
      const host = friend(id);
      expect(apart(thing, host), id).toBeGreaterThan(thing.radius + 1.5);
      expect(apart(thing, host), id).toBeLessThan(6);
      expect(apart(thing, STATIONS[id]), id).toBeLessThan(STATIONS[id].inner + 0.5);
      expect(coversMat(host.stage!, { x: thing.x, z: thing.z, reach: thing.radius, height: thing.height }), id).toBe(false);
    }
  });

  it("drops the big anchor on level sand between the trails, with a gem behind it", () => {
    expect(terrainSlopeDegrees(ANCHOR.x, ANCHOR.z)).toBeLessThan(6);
    expect(pathDistance(ANCHOR.x, ANCHOR.z)).toBeGreaterThan(ANCHOR.radius + 3);
    const g = gem("reef-gem-anchor");
    expect(apart(g, ANCHOR) - ANCHOR.radius).toBeGreaterThan(0.8);
    expect(apart(g, ANCHOR) - ANCHOR.radius).toBeLessThan(2.5);
    // Behind it, as seen from the trail to Della, which is the nearest way there.
    expect(distanceToTrail(PATHS[9], g)).toBeGreaterThan(distanceToTrail(PATHS[9], ANCHOR) + 2);
    expect(distanceToTrail(PATHS[9], ANCHOR)).toBeCloseTo(pathDistance(ANCHOR.x, ANCHOR.z), 5);
  });

  it("leaves a treasure chest and an old diving helmet side by side, with a gem between them", () => {
    const g = gem("reef-gem-chest");
    expect(apart(CHEST, HELMET)).toBeGreaterThan(CHEST.radius + HELMET.radius + 2);
    expect(apart(CHEST, HELMET)).toBeLessThan(7);
    expect(apart(g, CHEST) - CHEST.radius).toBeGreaterThan(0.8);
    expect(apart(g, HELMET) - HELMET.radius).toBeGreaterThan(0.8);
    expect(apart(g, CHEST)).toBeLessThan(apart(CHEST, HELMET));
    expect(apart(g, HELMET)).toBeLessThan(apart(CHEST, HELMET));
    for (const thing of [CHEST, HELMET]) {
      expect(terrainSlopeDegrees(thing.x, thing.z)).toBeLessThan(8);
      expect(pathDistance(thing.x, thing.z)).toBeGreaterThan(thing.radius + 3);
    }
  });

  it("huddles big brain corals round a gem, near Otis", () => {
    const g = gem("reef-gem-corals");
    expect(BRAIN_CORALS).toHaveLength(4);
    expect(surrounds(BRAIN_CORALS, g)).toBe(true);
    for (const b of BRAIN_CORALS) {
      expect(apart(b, g) - b.radius, b.id).toBeGreaterThan(1);
      expect(b.height, b.id).toBeGreaterThan(1.2);
      expect(terrainSlopeDegrees(b.x, b.z), b.id).toBeLessThan(10);
      expect(towardsEdge(b), b.id).toBeLessThan(0.8);
    }
    const nearest = NPCS.reduce((a, b) => (apart(g, a) <= apart(g, b) ? a : b));
    expect(nearest.id).toBe("otis");
  });

  it("grows a garden of giant anemones past Della, round the star that hides there", () => {
    const s = star("reef-star-garden");
    expect(GIANT_ANEMONES).toHaveLength(GARDEN.anemones);
    expect(surrounds(GIANT_ANEMONES, s)).toBe(true);
    for (const a of GIANT_ANEMONES) {
      expect(apart(a, s), a.id).toBeGreaterThan(1.8);
      expect(apart(a, s), a.id).toBeLessThan(4.5);
      expect(terrainSlopeDegrees(a.x, a.z), a.id).toBeLessThan(10);
    }
    expect(s.z).toBeLessThan(STATIONS.della.z - STATIONS.della.inner);
    // The trail from Della ends at the edge of the garden.
    const trailEnd = PATHS[11][PATHS[11].length - 1];
    expect(apart(trailEnd, s)).toBeLessThan(5);
    expect(towardsEdge(GARDEN)).toBeLessThan(0.8);
  });
});

describe("stars all over the reef", () => {
  it("puts one on top of the sandy mound near the submarine", () => {
    expect(apart(star("reef-star-mound"), HILLS[0])).toBeLessThan(0.01);
  });

  it("puts one on each of the four sandy edges of the reef, still well above the deep", () => {
    const edges = ["reef-star-south", "reef-star-east", "reef-star-west", "reef-star-north"].map(star);
    for (const s of edges) {
      expect(towardsEdge(s), s.id).toBeGreaterThan(0.82);
      expect(terrainHeight(s.x, s.z), s.id).toBeGreaterThan(WORLD.deepWaterLimit + 0.5);
    }
    const [south, east, west, north] = edges;
    expect(south.z).toBeGreaterThan(55);
    expect(east.x).toBeGreaterThan(55);
    expect(west.x).toBeLessThan(-55);
    expect(north.z).toBeLessThan(-55);
  });

  it("puts one on top of the coral ridge, where the trail up it ends: the highest ground with a star", () => {
    const s = star("reef-star-ridge");
    expect(ridgeDistance(s.x, s.z)).toBeLessThan(0.5);
    const top = PATHS[PATHS.length - 1];
    expect(apart(s, top[top.length - 1])).toBeLessThan(0.5);
    for (const other of STARS) {
      if (other !== s) expect(terrainHeight(other.x, other.z), other.id).toBeLessThan(terrainHeight(s.x, s.z));
    }
  });
});

describe("the gem hunt", () => {
  it("hides eight gems, each in a place with a name", () => {
    expect(GEMS.map((g) => g.id)).toEqual([
      "reef-gem-submarine",
      "reef-gem-corals",
      "reef-gem-chest",
      "reef-gem-deck",
      "reef-gem-ridge",
      "reef-gem-anchor",
      "reef-gem-nursery",
      "reef-gem-garden",
    ]);
  });

  it("hangs every gem low enough to pick up by walking into it", () => {
    for (const g of GEMS) {
      const floor = supportHeight(g.x, g.z);
      expect(g.y - floor, g.id).toBeGreaterThan(0.5);
      expect(g.y - floor, g.id).toBeLessThan(PLAYER.centerHeight + PLAYER.collectRadius * 0.6);
    }
  });

  it("tucks one behind the submarine, out of sight from the start", () => {
    const g = gem("reef-gem-submarine");
    expect(g.z).toBeGreaterThan(HOME.z);
    expect(apart(g, HOME)).toBeLessThan(HOME.radius + 3);
    const toHome = Math.atan2(HOME.x - SPAWN.x, HOME.z - SPAWN.z);
    const toGem = Math.atan2(g.x - SPAWN.x, g.z - SPAWN.z);
    expect(Math.abs(toHome - toGem)).toBeLessThan(0.5);
    expect(apart(g, SPAWN)).toBeGreaterThan(apart(HOME, SPAWN));
  });

  it("hides one on the sand behind the coral ridge, at the far edge of the reef", () => {
    const g = gem("reef-gem-ridge");
    expect(towardsEdge(g)).toBeGreaterThan(0.78);
    // Further from the middle of the reef than the top of the ridge is: Milo has to go over, or round.
    expect(ridgeDistance(g.x, g.z)).toBeGreaterThan(RIDGE.footWidth - 2);
    expect(ridgeDistance(g.x, g.z)).toBeLessThan(RIDGE.footWidth + 6);
    expect(Math.hypot(g.x, g.z)).toBeGreaterThan(Math.max(...RIDGE.line.map((p) => Math.hypot(p.x, p.z))) + 6);
    expect(terrainHeight(g.x, g.z)).toBeGreaterThan(WORLD.deepWaterLimit + 0.5);
  });

  it("lays one beside the seahorse nursery, and one at the back of Opal's garden", () => {
    const nursery = gem("reef-gem-nursery");
    expect(apart(nursery, NURSERY) - NURSERY.radius).toBeGreaterThan(0.5);
    expect(apart(nursery, NURSERY) - NURSERY.radius).toBeLessThan(2);
    const garden = gem("reef-gem-garden");
    expect(garden.z).toBeLessThan(friend("opal").z - 4);
    expect(apart(garden, STATIONS.opal)).toBeLessThan(STATIONS.opal.outer);
  });
});

describe("the sleepy clams", () => {
  it("dozes six on the sand, each in a place with a name", () => {
    expect(CLAMS.map((c) => c.id)).toEqual([
      "reef-clam-chest",
      "reef-clam-corals",
      "reef-clam-mound",
      "reef-clam-simon",
      "reef-clam-sandy",
      "reef-clam-kelp",
    ]);
  });

  it("puts one on top of the far mound and one just outside the kelp forest", () => {
    const [, far] = HILLS;
    expect(apart(CLAMS[2], far)).toBeLessThan(far.topRadius);
    const byKelp = apart(CLAMS[5], KELP_FOREST) - KELP_FOREST.radius;
    expect(byKelp).toBeGreaterThan(1.5);
    expect(byKelp).toBeLessThan(5);
  });
});

describe("the places Simon's babies drift off to", () => {
  it("names his five baby seahorses", () => {
    expect(SEAHORSES.map((m) => m.name)).toEqual(["Fizz", "Curly", "Wiggle", "Twirl", "Swish"]);
  });

  it("keeps them all on the sand, with nothing standing on top of them", () => {
    for (const m of SEAHORSES) {
      expect(terrainHeight(m.x, m.z), m.id).toBeGreaterThan(1);
      expect(supportHeight(m.x, m.z), m.id).toBeCloseTo(terrainHeight(m.x, m.z), 5);
      for (const b of [...BRAIN_CORALS, ...ARCH_PILLARS, ...GIANT_ANEMONES]) expect(apart(m, b), `${m.id} vs ${b.id}`).toBeGreaterThan(b.radius + 0.9);
      for (const v of VENTS) expect(apart(m, v), `${m.id} vs ${v.id}`).toBeGreaterThan(v.capRadius + 1.5);
    }
  });

  it("lets Fizz peek out from under the bow of the sunken ship", () => {
    const fizz = baby("fizz");
    expect(fizz.x).toBeLessThan(SHIP.x + SHIP.bow);
    expect(SHIP.x + SHIP.bow - fizz.x).toBeLessThan(4);
    expect(Math.abs(fizz.z - SHIP.z)).toBeLessThan(4);
  });

  it("lets Curly listen at the singing shells", () => {
    const curly = baby("curly");
    expect(apart(curly, STATIONS.chimes)).toBeLessThan(STATIONS.chimes.inner + 3);
    for (const shell of CHIMES) expect(apart(curly, shell), shell.id).toBeGreaterThan(shell.radius + 1.2);
  });

  it("lets Wiggle look at the giant clam's pearl, from just beside the clam", () => {
    const wiggle = baby("wiggle");
    expect(apart(wiggle, GIANT_CLAM) - GIANT_CLAM.radius).toBeGreaterThan(1.5);
    expect(apart(wiggle, GIANT_CLAM) - GIANT_CLAM.radius).toBeLessThan(3.5);
  });

  it("hides Twirl among the giant anemones", () => {
    expect(Math.min(...GIANT_ANEMONES.map((a) => apart(a, baby("twirl"))))).toBeLessThan(3);
  });

  it("lets Swish hold on to a stalk of kelp, deep in the kelp forest", () => {
    const swish = baby("swish");
    expect(apart(swish, KELP_FOREST)).toBeGreaterThan(KELP_FOREST.clearing + 2);
    expect(apart(swish, KELP_FOREST)).toBeLessThan(KELP_FOREST.radius - 3);
  });
});

describe("keep-clear zones", () => {
  const zones = buildClearZones();
  const covered = (p: Spot, radius: number) => zones.some((z) => apart(z, p) + radius <= z.radius + 0.001);

  it("keep corals and kelp off the nursery, the anchor, the chest, the helmet, the den and the finish flag", () => {
    expect(covered(NURSERY, NURSERY.radius)).toBe(true);
    for (const thing of [ANCHOR, CHEST, HELMET, DEN, FINISH_FLAG]) expect(covered(thing, thing.radius + 0.5)).toBe(true);
  });

  it("keep the brain corals, the arch and the giant anemones to themselves", () => {
    for (const b of [...BRAIN_CORALS, ...ARCH_PILLARS, ...GIANT_ANEMONES]) expect(covered(b, b.radius), b.id).toBe(true);
    expect(covered(ARCH, ARCH.span / 2)).toBe(true);
  });

  it("keep the singing shells, the whole ship and the foot of its gangplank open", () => {
    for (const shell of CHIMES) expect(covered(shell, shell.radius), shell.id).toBe(true);
    for (let along = SHIP.bow; along <= SHIP.sternTo; along += 1) {
      expect(covered({ x: SHIP.x + along, z: SHIP.z }, SHIP.halfBeam + 1.5), `${along} along the ship`).toBe(true);
    }
    expect(covered({ x: GANGPLANK.x, z: GANGPLANK.z + GANGPLANK.length / 2 }, 2)).toBe(true);
  });

  it("keep the middle of the kelp forest open, so its star can be seen from the trail", () => {
    expect(covered(KELP_FOREST, KELP_FOREST.clearing)).toBe(true);
  });

  it("leave open sand around everything Milo climbs, rides, collects or wakes", () => {
    for (const vent of VENTS) expect(covered(vent, 3), vent.id).toBe(true);
    for (const step of STEPS) expect(covered(step, step.radius + 1.5), step.id).toBe(true);
    for (const thing of [...STARS, ...GEMS, ...SEAHORSES]) expect(covered(thing, 1.5), thing.id).toBe(true);
    for (const clam of CLAMS) expect(covered(clam, 3), clam.id).toBe(true);
    for (const ring of RINGS) expect(covered(ring, ring.radius + 0.5), ring.id).toBe(true);
  });
});
