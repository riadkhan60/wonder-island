import { describe, expect, it } from "vitest";
import { WORLD } from "./config";
import { CONTINENTS, CONTINENT_IDS, continent, continentAt, inGarden, inside, nearestContinent } from "./continents";
import {
  APRON,
  BAYS,
  CAUSEWAY,
  FRIEND_SITES,
  GARDEN_MAP,
  HANGAR,
  HANGARS,
  HILLS,
  LAGOON,
  LEVEL_DISCS,
  LIGHTHOUSE_SITE,
  NEST_TREE_SITE,
  PATCHWORK,
  PATCHWORKS,
  PATHS,
  PIER,
  ROCK,
  RUNWAY,
  SPAWN,
  TENTS,
  WINDMILL_SITE,
} from "./sites";
import { BASE_HEIGHT, LAGOON_BED, coastRadius, lagoonDistance, pathDistance, terrainHeight, terrainSlopeDegrees } from "./terrain";

/** Every point of a rectangle, a step apart, with its edges. */
function over(x: number, z: number, halfLength: number, halfWidth: number, step: number, look: (x: number, z: number) => void): void {
  for (let u = -1; u <= 1 + 1e-9; u += step / halfLength) for (let v = -1; v <= 1 + 1e-9; v += step / halfWidth) look(x + u * halfLength, z + v * halfWidth);
}

describe("the land of Skylark Airfield", () => {
  it("is as flat as a table along the runway, on the apron, in both hangars and in between", () => {
    const flat = (x: number, z: number) => expect(terrainHeight(x, z), `${x.toFixed(1)},${z.toFixed(1)}`).toBeCloseTo(BASE_HEIGHT, 6);
    over(RUNWAY.x, RUNWAY.z, RUNWAY.halfLength + 5, RUNWAY.halfWidth + 1, 1, flat);
    over(APRON.x, APRON.z, APRON.halfLength, APRON.halfWidth, 1, flat);
    for (const hangar of HANGARS) over(hangar.x, hangar.z, HANGAR.halfLength + 1, HANGAR.radius + HANGAR.thick, 1, flat);
  });

  it("is level round everything that stands on it", () => {
    for (const disc of LEVEL_DISCS) {
      const middle = terrainHeight(disc.x, disc.z);
      for (let a = 0; a < 12; a++) {
        const x = disc.x + Math.cos((a * Math.PI) / 6) * (disc.inner - 1);
        const z = disc.z + Math.sin((a * Math.PI) / 6) * (disc.inner - 1);
        expect(Math.abs(terrainHeight(x, z) - middle), `${disc.x},${disc.z} ${a}`).toBeLessThan(0.3);
      }
    }
    expect(terrainHeight(SPAWN.x, SPAWN.z)).toBeCloseTo(BASE_HEIGHT, 1);
    for (const [name, site] of Object.entries(FRIEND_SITES)) expect(terrainSlopeDegrees(site.x, site.z), name).toBeLessThan(8);
  });

  it("gives every bay a level place for the plane and a clear flat run in front of it", () => {
    for (const bay of BAYS) {
      for (let s = -2; s <= 7; s += 0.5) {
        const x = bay.x + Math.sin(bay.yaw) * s;
        const z = bay.z + Math.cos(bay.yaw) * s;
        expect(Math.abs(terrainHeight(x, z) - terrainHeight(bay.x, bay.z)), `${bay.id} ${s}`).toBeLessThan(0.35);
        expect(terrainSlopeDegrees(x, z), `${bay.id} ${s}`).toBeLessThan(10);
      }
    }
  });

  it("keeps every path dry and gentle from end to end, but for the one that goes down to the water", () => {
    for (const path of PATHS) {
      for (let i = 0; i + 1 < path.length; i++) {
        for (let t = 0; t <= 1; t += 0.04) {
          const x = path[i].x + (path[i + 1].x - path[i].x) * t;
          const z = path[i].z + (path[i + 1].z - path[i].z) * t;
          expect(terrainHeight(x, z), `${x},${z}`).toBeGreaterThan(z < -24 ? 0 : 1);
          expect(terrainSlopeDegrees(x, z), `${x},${z}`).toBeLessThan(30);
          expect(pathDistance(x, z)).toBeCloseTo(0, 5);
        }
      }
    }
  });

  it("is nowhere a wall: Milo can walk up any slope there is, and few are steep", () => {
    let steep = 0;
    let dry = 0;
    for (let x = -118; x <= 118; x += 0.9) {
      for (let z = -118; z <= 118; z += 0.9) {
        if (terrainHeight(x, z) < 0.3) continue;
        dry++;
        const slope = terrainSlopeDegrees(x, z);
        expect(slope, `${x.toFixed(1)},${z.toFixed(1)}`).toBeLessThan(39);
        if (slope > 34) steep++;
      }
    }
    expect(steep / dry).toBeLessThan(0.02);
  }, 60000);

  it("has a hill for the windmill to look out from, and a low rise under the wood", () => {
    const top = terrainHeight(WINDMILL_SITE.x, WINDMILL_SITE.z);
    expect(top).toBeCloseTo(BASE_HEIGHT + HILLS[0].height, 1);
    for (let x = -118; x <= 118; x += 2) for (let z = -118; z <= 118; z += 2) expect(terrainHeight(x, z)).toBeLessThan(top + 0.3);
    expect(terrainHeight(NEST_TREE_SITE.x, NEST_TREE_SITE.z)).toBeCloseTo(BASE_HEIGHT + HILLS[1].height, 1);
  });

  it("is an island: the sea lies all round it, deep before the edge of the ground", () => {
    for (let a = 0; a < 360; a += 2) {
      const angle = (a * Math.PI) / 180;
      const coast = coastRadius(angle);
      expect(coast, `${a}`).toBeLessThan(WORLD.size / 2 - 8);
      expect(coast, `${a}`).toBeGreaterThan(88);
      for (let r = coast + 3; r <= WORLD.size / 2; r += 1) {
        const [x, z] = [Math.cos(angle) * r, Math.sin(angle) * r];
        // The lighthouse has a rock of its own out there.
        if (Math.hypot(x - ROCK.x, z - ROCK.z) < ROCK.radius) continue;
        expect(terrainHeight(x, z), `${a} ${r}`).toBeLessThan(WORLD.deepWaterLimit);
      }
    }
  });

  it("stands the lighthouse on a level rock with water all round it and a footbridge from dry land to dry land", () => {
    for (let a = 0; a < 360; a += 10) {
      const at = (r: number) => terrainHeight(ROCK.x + Math.cos((a * Math.PI) / 180) * r, ROCK.z + Math.sin((a * Math.PI) / 180) * r);
      expect(at(ROCK.top - 0.2), `${a}`).toBeCloseTo(ROCK.height, 2);
      expect(at(ROCK.radius), `${a}`).toBeLessThan(-0.5);
    }
    expect(Math.hypot(LIGHTHOUSE_SITE.x - ROCK.x, LIGHTHOUSE_SITE.z - ROCK.z) + LIGHTHOUSE_SITE.radius + 1.5).toBeLessThan(ROCK.top);
    const { from, to } = CAUSEWAY;
    expect(terrainHeight(from.x, from.z)).toBeGreaterThan(1.2);
    expect(terrainHeight(to.x, to.z)).toBeCloseTo(ROCK.height, 1);
    expect(Math.min(...PATHS.flat().map((p) => Math.hypot(p.x - from.x, p.z - from.z)))).toBeLessThan(0.5);
    // Without the bridge it would be a long wade up to the middle: that is what it is for.
    let lowest = Infinity;
    for (let t = 0; t <= 1; t += 0.01) lowest = Math.min(lowest, terrainHeight(from.x + (to.x - from.x) * t, from.z + (to.z - from.z) * t));
    expect(lowest).toBeLessThan(-0.55);
  });

  it("reaches out over the deep with the pier, from a path on the grass", () => {
    expect(terrainHeight(PIER.x, PIER.from)).toBeGreaterThan(0.8);
    expect(terrainHeight(PIER.x, PIER.to)).toBeLessThan(WORLD.deepWaterLimit - 0.4);
    expect(Math.min(...PATHS.flat().map((p) => Math.hypot(p.x - PIER.x, p.z - PIER.from)))).toBeLessThan(0.5);
  });

  it("lays the tents and the patchworks on dry, level grass", () => {
    for (const tent of TENTS) expect(terrainHeight(tent.x, tent.z)).toBeGreaterThan(1.2);
    for (const patch of PATCHWORKS) {
      const middle = terrainHeight(patch.x, patch.z);
      over(patch.x, patch.z, PATCHWORK.half, PATCHWORK.half, 0.8, (x, z) => expect(Math.abs(terrainHeight(x, z) - middle), `${patch.id} ${x},${z}`).toBeLessThan(0.45));
    }
  });

  it("sows the same four crops in every patchwork, and tells them apart however the picture is turned: by what lies across from the lavender", () => {
    const across = PATCHWORKS.map((patch) => patch.crops[(patch.crops.indexOf("lavender") + 2) % 4]);
    expect(new Set(across).size).toBe(PATCHWORKS.length);
    for (const patch of PATCHWORKS) expect([...patch.crops].sort()).toEqual(["cabbages", "lavender", "tulips", "wheat"]);
  });
});

describe("the World Garden", () => {
  it("lies in a lagoon that is ankle deep everywhere, with a bank that is easy to walk down", () => {
    over(LAGOON.x, LAGOON.z, LAGOON.halfLength + 8, LAGOON.halfWidth + 8, 0.7, (x, z) => {
      const off = lagoonDistance(x, z);
      const h = terrainHeight(x, z);
      if (off <= 0) {
        expect(h, `${x},${z}`).toBeLessThan(-0.1);
        expect(h, `${x},${z}`).toBeGreaterThan(LAGOON_BED - 0.05);
      } else expect(terrainSlopeDegrees(x, z), `${x},${z}`).toBeLessThan(40);
    });
    expect(lagoonDistance(LAGOON.x, LAGOON.z)).toBeLessThan(-20);
    expect(lagoonDistance(LAGOON.x, LAGOON.z + LAGOON.halfWidth)).toBeCloseTo(0, 5);
    expect(lagoonDistance(LAGOON.x - LAGOON.halfLength - 3, LAGOON.z)).toBeCloseTo(3, 5);
  });

  it("has all seven continents, each with a name, an animal and a middle well inside it", () => {
    expect(CONTINENTS.map((c) => c.id)).toEqual([...CONTINENT_IDS]);
    expect(new Set(CONTINENTS.map((c) => c.name)).size).toBe(7);
    expect(new Set(CONTINENTS.map((c) => c.animal)).size).toBe(7);
    for (const c of CONTINENTS) {
      expect(continentAt(c.middle.x, c.middle.z), c.id).toBe(c.id);
      expect(continent(c.id)).toBe(c);
      // Room for a hedge animal, and for Milo to stand beside it.
      for (let a = 0; a < 12; a++) expect(inside(c.lands[0], c.middle.x + Math.cos(a) * 1.6, c.middle.z + Math.sin(a) * 1.6), `${c.id} ${a}`).toBe(true);
    }
  });

  it("puts them where an atlas does: north at the top, and each beside the ones it is beside", () => {
    const at = (id: Parameters<typeof continent>[0]) => continent(id).middle;
    expect(at("north-america").z).toBeLessThan(at("south-america").z);
    expect(at("europe").z).toBeLessThan(at("africa").z);
    expect(at("asia").z).toBeLessThan(at("australia").z);
    for (const id of CONTINENT_IDS) if (id !== "antarctica") expect(at(id).z, id).toBeLessThan(at("antarctica").z);
    expect(at("north-america").x).toBeLessThan(at("europe").x);
    expect(at("south-america").x).toBeLessThan(at("africa").x);
    expect(at("africa").x).toBeLessThan(at("asia").x);
    expect(at("europe").x).toBeLessThan(at("asia").x);
    // Places everybody can look up: longitude east, latitude north.
    const place = (east: number, north: number) => {
      const p = inGarden(east, north);
      return continentAt(p.x, p.z);
    };
    expect(place(-100, 40)).toBe("north-america");
    expect(place(-42, 72)).toBe("north-america");
    expect(place(-55, -10)).toBe("south-america");
    expect(place(10, 50)).toBe("europe");
    expect(place(20, 5)).toBe("africa");
    expect(place(47, -20)).toBe("africa");
    expect(place(100, 55)).toBe("asia");
    expect(place(78, 20)).toBe("asia");
    expect(place(135, -25)).toBe("australia");
    expect(place(0, -80)).toBe("antarctica");
    // And the oceans are water.
    for (const [east, north] of [[-35, 30], [-150, 0], [80, -30], [170, 30], [-20, -30]]) expect(place(east, north), `${east},${north}`).toBeNull();
  });

  it("has the bays that everybody looks for, and none so thin that a hand's breadth of stone along its shores would fill it", () => {
    const water = (east: number, north: number) => {
      const p = inGarden(east, north);
      return nearestContinent(p.x, p.z)!.distance;
    };
    // The Mediterranean, the Adriatic, the Persian Gulf, the Gulf of Mexico, the Bay of Bengal, Hudson Bay.
    for (const [east, north] of [[20, 34.5], [15.4, 43.4], [51.5, 27.2], [-91, 24], [87, 14], [-86, 59]]) expect(water(east, north), `${east},${north}`).toBeGreaterThan(0.27);
    for (const c of CONTINENTS) {
      c.lands.forEach((land, l) => {
        let twice = 0;
        land.forEach((a, i) => (twice += a.x * land[(i + 1) % land.length].z - land[(i + 1) % land.length].x * a.z));
        land.forEach((corner, i) => {
          const [before, after] = [land[(i + land.length - 1) % land.length], land[(i + 1) % land.length]];
          const [ax, az, bx, bz] = [corner.x - before.x, corner.z - before.z, after.x - corner.x, after.z - corner.z];
          const bend = Math.atan2(ax * bz - az * bx, ax * bx + az * bz) * (twice < 0 ? 1 : -1);
          expect(bend, `${c.id} ${l} ${i}`).toBeLessThan((150 / 180) * Math.PI);
        });
      });
    }
  });

  it("keeps the whole map in the lagoon, with water to paddle in all round", () => {
    for (const c of CONTINENTS) for (const land of c.lands) for (const p of land) expect(lagoonDistance(p.x, p.z), `${c.id} ${p.x},${p.z}`).toBeLessThan(-1.2);
    expect(inGarden(GARDEN_MAP.east, GARDEN_MAP.north)).toEqual({ x: GARDEN_MAP.x, z: GARDEN_MAP.z });
  });

  it("tells how far the nearest shore is, and whose it is", () => {
    const south = continent("south-america").middle;
    expect(nearestContinent(south.x, south.z)).toEqual({ id: "south-america", distance: 0 });
    // West of South America, over the ocean: nearer to it than to anything else.
    const out = nearestContinent(south.x - 9, south.z)!;
    expect(out.id).toBe("south-america");
    expect(out.distance).toBeGreaterThan(1);
    expect(nearestContinent(south.x - 9, south.z, out.distance - 0.5)).toBeNull();
    for (let x = -50; x <= 50; x += 3.7) {
      for (let z = -88; z <= -34; z += 2.9) {
        const near = nearestContinent(x, z)!;
        expect(near.distance === 0, `${x},${z}`).toBe(continentAt(x, z) !== null);
        if (near.distance === 0) expect(near.id).toBe(continentAt(x, z));
        // Nobody else's shore is nearer.
        for (const c of CONTINENTS) for (const land of c.lands) for (const p of land) expect(Math.hypot(p.x - x, p.z - z)).toBeGreaterThanOrEqual(near.distance - 1e-9);
      }
    }
  });

  it("keeps the sea between the lands one calm blue, as on a map: level right up to every shore, and neither so shallow that it foams nor so deep that a ring of surf shows", () => {
    // The sea foams down to 0.23 m, and its ring of surf begins at 0.3 m.
    expect(-LAGOON_BED).toBeGreaterThan(0.24);
    expect(-LAGOON_BED).toBeLessThan(0.29);
    for (const c of CONTINENTS) {
      for (const shore of c.lands.flat()) {
        for (let a = 0; a < 8; a++) {
          const [x, z] = [shore.x + Math.cos((a * Math.PI) / 4) * 0.8, shore.z + Math.sin((a * Math.PI) / 4) * 0.8];
          expect(terrainHeight(x, z), `${c.id} ${x}, ${z}`).toBe(LAGOON_BED);
        }
      }
    }
  });
});
