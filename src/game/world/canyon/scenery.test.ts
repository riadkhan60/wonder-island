import { describe, expect, it } from "vitest";
import { slopeDegrees } from "../heights";
import { roadDistance } from "./circuit";
import { FLAGS, GEMS, KITS, ROCK_ARCH, STARS, buildClearZones } from "./layout";
import { CACTUS_SIZE, CRAG_SIZE, PALM_SIZE, generateScenery, getScenery } from "./scenery";
import { CANYON_BANKS, CIRCUIT, OASIS, PAVED } from "./sites";
import { BASE_HEIGHT, pathDistance, terrainHeight } from "./terrain";

type Spot = { x: number; z: number };

const apart = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.z - b.z);
const CLEAR = CIRCUIT.halfWidth + CIRCUIT.verge;
const pavedDistance = (p: Spot) =>
  Math.min(...PAVED.map((r) => Math.hypot(Math.max(r.west - p.x, 0, p.x - r.east), Math.max(r.north - p.z, 0, p.z - r.south))));

describe("the scenery of Turbo Canyon", () => {
  const scenery = getScenery();
  const { cacti, rocks, tufts, palms, crags } = scenery;
  const boulders = rocks.filter((r) => r.solid);
  const pebbles = rocks.filter((r) => !r.solid);
  /** Everything hard, with how far it reaches from its middle. */
  const hard = [
    ...cacti.map((c) => ({ x: c.x, z: c.z, reach: CACTUS_SIZE[c.kind].trunk * c.scale, what: c.kind })),
    ...boulders.map((r) => ({ x: r.x, z: r.z, reach: r.scale, what: "boulder" })),
    ...palms.map((p) => ({ x: p.x, z: p.z, reach: PALM_SIZE.trunk * p.scale, what: "palm" })),
    ...crags.map((c) => ({ x: c.x, z: c.z, reach: CRAG_SIZE.reach * c.scale, what: "crag" })),
  ];

  it("grows the same desert from the same seed, and another from another", () => {
    expect(generateScenery()).toEqual(scenery);
    expect(generateScenery(7).cacti).not.toEqual(cacti);
  });

  it("is a desert: plenty to look at, and few enough things to draw on a phone", () => {
    expect(cacti.length).toBeGreaterThan(100);
    expect(cacti.length).toBeLessThanOrEqual(170);
    for (const kind of ["saguaro", "barrel", "prickly"] as const) expect(cacti.filter((c) => c.kind === kind).length, kind).toBeGreaterThan(20);
    expect(boulders.length).toBeGreaterThan(30);
    expect(boulders.length).toBeLessThanOrEqual(60);
    expect(pebbles.length).toBeGreaterThan(80);
    expect(pebbles.length).toBeLessThanOrEqual(140);
    expect(tufts.length).toBeGreaterThan(150);
    expect(tufts.length).toBeLessThanOrEqual(280);
  });

  it("stands everything on the ground where it is", () => {
    for (const thing of [...cacti, ...rocks, ...tufts, ...palms, ...crags]) expect(thing.y).toBeCloseTo(terrainHeight(thing.x, thing.z), 6);
  });

  it("keeps everything hard off the road, its verges, the games' ground and the trails", () => {
    for (const thing of hard) {
      const where = `a ${thing.what} at ${thing.x.toFixed(1)}, ${thing.z.toFixed(1)}`;
      expect(roadDistance(thing.x, thing.z, 30) - thing.reach, where).toBeGreaterThanOrEqual(CLEAR);
      expect(pavedDistance(thing) - thing.reach, where).toBeGreaterThan(0.5);
      expect(pathDistance(thing.x, thing.z) - thing.reach, where).toBeGreaterThan(1);
    }
    // Pebbles and tufts are only looked at, but none lies on the road or on a game's ground either.
    for (const small of [...pebbles, ...tufts]) {
      expect(roadDistance(small.x, small.z, 30), `${small.x}, ${small.z}`).toBeGreaterThan(CIRCUIT.halfWidth + 0.5);
      expect(pavedDistance(small), `${small.x}, ${small.z}`).toBeGreaterThan(0.3);
    }
  });

  it("grows cacti and settles boulders only on dry, gentle ground, away from the sea", () => {
    for (const cactus of cacti) {
      expect(cactus.y, `${cactus.x}, ${cactus.z}`).toBeGreaterThan(1.2);
      expect(slopeDegrees(terrainHeight, cactus.x, cactus.z), `${cactus.x}, ${cactus.z}`).toBeLessThan(14);
    }
    for (const rock of boulders) {
      expect(rock.y, `${rock.x}, ${rock.z}`).toBeGreaterThan(0.95);
      expect(slopeDegrees(terrainHeight, rock.x, rock.z), `${rock.x}, ${rock.z}`).toBeLessThan(20);
    }
  });

  it("leaves every clear zone clear of cacti and boulders", () => {
    const zones = buildClearZones();
    for (const thing of hard) {
      if (thing.what === "palm" || thing.what === "crag") continue;
      for (const zone of zones) expect(apart(thing, zone), `a ${thing.what} at ${thing.x.toFixed(1)}, ${thing.z.toFixed(1)}`).toBeGreaterThanOrEqual(zone.radius);
    }
  });

  it("gives every cactus and boulder room, so a kart can weave between them", () => {
    const big = hard.filter((thing) => thing.what !== "crag");
    for (const [i, a] of big.entries()) {
      for (const b of big.slice(i + 1)) expect(apart(a, b) - a.reach - b.reach, `${a.what} vs ${b.what} at ${b.x.toFixed(1)}, ${b.z.toFixed(1)}`).toBeGreaterThan(2.2);
    }
  });

  it("rings the oasis pool with palms on its dry shore, with room for the star, the gem, the kit and the flag", () => {
    expect(palms).toHaveLength(7);
    for (const palm of palms) {
      const out = apart(palm, OASIS);
      expect(out).toBeGreaterThan(OASIS.radius + 1.5);
      expect(out).toBeLessThan(OASIS.radius + OASIS.shore + 0.5);
      expect(palm.y).toBeGreaterThan(0.9);
      for (const find of [...GEMS, ...KITS, ...STARS]) expect(apart(palm, find), find.id).toBeGreaterThan(2.2);
      // No crown hangs over the flag by the oasis.
      for (const flag of FLAGS) expect(apart(palm, flag) - PALM_SIZE.reach * palm.scale, flag.id).toBeGreaterThan(1);
    }
    // All the way round the pool: no gap wider than a third of the circle.
    const angles = palms.map((p) => Math.atan2(p.z - OASIS.z, p.x - OASIS.x)).sort((a, b) => a - b);
    for (let i = 0; i < angles.length; i++) {
      const gap = i === angles.length - 1 ? angles[0] + Math.PI * 2 - angles[i] : angles[i + 1] - angles[i];
      expect(gap).toBeLessThan((Math.PI * 2) / 3);
    }
  });

  it("lines both walls of the canyon with crags, leaving a way up to the star and the gem on top", () => {
    for (const bank of CANYON_BANKS) {
      const on = crags.filter((c) => c.bank === bank.id);
      expect(on.length, bank.id).toBeGreaterThanOrEqual(8);
      for (const crag of on) {
        // On the crest of its bank.
        expect(Math.abs(crag.z - bank.ridge[0].z), bank.id).toBeLessThanOrEqual(bank.crest);
        expect(terrainHeight(crag.x, crag.z), bank.id).toBeGreaterThan(BASE_HEIGHT + bank.height - 0.3);
        // Taller than Milo by a long way, so the canyon feels deep.
        expect(CRAG_SIZE.height * crag.scale, bank.id).toBeGreaterThan(3);
      }
      // The line of crags runs nearly the whole length of the bank.
      const xs = on.map((c) => c.x);
      expect(Math.max(...xs) - Math.min(...xs), bank.id).toBeGreaterThan(30);
    }
    const star = STARS.find((s) => s.id === "canyon-star-wall")!;
    const gem = GEMS.find((g) => g.id === "canyon-gem-wall")!;
    for (const crag of crags) {
      const reach = CRAG_SIZE.reach * crag.scale;
      expect(apart(crag, star) - reach).toBeGreaterThan(1.6);
      expect(apart(crag, gem) - reach).toBeGreaterThan(1.6);
      for (const foot of ROCK_ARCH.feet) expect(apart(crag, foot) - reach - foot.radius).toBeGreaterThan(0.5);
    }
  });
});
