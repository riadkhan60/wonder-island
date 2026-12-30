import { describe, expect, it } from "vitest";
import { BROOKS } from "@/game/world/castle/sites";
import { WHEEL_SITE } from "@/game/world/city/sites";
import { FALLS, fallsHeight } from "@/game/world/jungle/layout";
import { FOUNTAIN as TOWN_FOUNTAIN } from "@/game/world/town/layout";
import type { World, WorldId } from "@/game/world/types";
import { ALL_WORLDS, getWorld } from "@/game/world/worlds";
import { hasShore, PLACES, placeSound, SHORE, toTheSea, type Place } from "./places";

const wet = (world: World, x: number, z: number) => world.groundHeight(x, z) < world.config.seaLevel;
const named = (world: WorldId, what: string) => PLACES.find((place) => place.world === world && place.what === what)!;
/** Every metre or so along the line of a place, as far as its island goes. */
const along = ({ line, world }: Place) => {
  const half = getWorld(world).config.size / 2 - 1;
  const points = line.length === 1 ? [...line] : line.slice(1).flatMap((b, i) => {
    const a = line[i];
    const n = Math.max(1, Math.round(Math.hypot(b.x - a.x, b.z - a.z)));
    return Array.from({ length: n }, (_, k) => ({ x: a.x + ((b.x - a.x) * k) / n, z: a.z + ((b.z - a.z) * k) / n }));
  });
  return points.filter(({ x, z }) => Math.abs(x) < half && Math.abs(z) < half);
};
/** Is there water within so many metres of a spot? */
const waterNear = (world: World, x: number, z: number, within: number) => {
  for (let r = 0; r <= within; r += 0.5) for (let k = 0; k < 24; k++) if (wet(world, x + Math.sin((k * Math.PI) / 12) * r, z + Math.cos((k * Math.PI) / 12) * r)) return true;
  return false;
};

describe("the places that sound", () => {
  it.each(PLACES.filter(({ line, world }) => line.length > 1 && world !== "castle").map((place) => [`${place.world}: ${place.what}`, place] as const))("lie where the water is drawn: %s", (_, place) => {
    const world = getWorld(place.world);
    const points = along(place);
    expect(points.length).toBeGreaterThan(10);
    for (const { x, z } of points) expect(waterNear(world, x, z, 2.5), `${x.toFixed(1)}, ${z.toFixed(1)}`).toBe(true);
  });

  it("lie in the castle's two brooks, which run high above the sea in beds of their own", () => {
    const world = getWorld("castle");
    const brooks = PLACES.filter((place) => place.world === "castle");
    expect(brooks).toHaveLength(BROOKS.length);
    for (const place of brooks) {
      const points = along(place);
      // How much higher the ground is on both sides, two steps off, than in the middle: a bed all the way, from the moat's water to the sea's.
      const deep = points.slice(1).map(({ x, z }, i) => {
        const [dx, dz] = [x - points[i].x, z - points[i].z];
        const n = Math.hypot(dx, dz);
        const side = (k: number) => world.terrainHeight(x - (dz / n) * k, z + (dx / n) * k);
        return wet(world, x, z) ? 1 : (side(2.5) + side(-2.5)) / 2 - world.terrainHeight(x, z);
      });
      expect(deep.filter((d) => d > 0.2).length / deep.length, place.what).toBeGreaterThan(0.85);
    }
  });

  it("have the waterfall where it lands in its pool, the fountain and the wheel where they stand", () => {
    const falls = named("jungle", "the waterfall").line[0];
    expect(falls.x).toBe(FALLS.x);
    expect(fallsHeight(falls.z)).toBeCloseTo(0, 6);
    expect(wet(getWorld("jungle"), falls.x, falls.z)).toBe(true);
    expect(named("town", "the fountain").line).toEqual([{ x: TOWN_FOUNTAIN.x, z: TOWN_FOUNTAIN.z }]);
    const wheel = named("city", "the water wheel").line[0];
    expect(wheel).toEqual({ x: WHEEL_SITE.x, z: WHEEL_SITE.z });
    expect(waterNear(getWorld("city"), wheel.x, wheel.z, 1)).toBe(true);
  });

  it("get softer the further off he is, never by a jump, and end", () => {
    for (const place of PLACES) {
      expect(place.volume).toBeGreaterThan(0);
      expect(place.volume).toBeLessThanOrEqual(1);
      expect(place.far - place.near, place.what).toBeGreaterThanOrEqual(8);
      expect(place.rate).toBeGreaterThan(0.7);
      expect(place.rate).toBeLessThan(1.4);
    }
  });
});

describe("what is heard of them", () => {
  it("is the waterfall at its loudest under it, still softly from the hut, and nothing in the middle of dry land", () => {
    const at = (d: number) => placeSound("jungle", FALLS.x, FALLS.landZ + d);
    expect(at(0)).toMatchObject({ id: "place-water", volume: 1 });
    expect(at(15)!.volume).toBeGreaterThan(0.4);
    let last = Infinity;
    for (let d = 0; d < 36; d += 0.5) {
      const volume = at(d)?.volume ?? 0;
      expect(volume).toBeLessThanOrEqual(last + 1e-9);
      expect(last === Infinity || last - volume <= 0.1, `${d} m`).toBe(true);
      last = volume;
    }
    expect(placeSound("canyon", 0, 0)).toBeNull();
    expect(placeSound("peaks", 0, 0)).toBeNull();
  });

  it("is deeper at the waterfall than at the fountain, and glides from one water to the next without a step", () => {
    expect(placeSound("jungle", FALLS.x, FALLS.landZ)!.rate).toBeLessThan(0.85);
    expect(placeSound("town", TOWN_FOUNTAIN.x + 3, TOWN_FOUNTAIN.z)!.rate).toBeGreaterThan(1.2);
    const river = named("jungle", "the river").line;
    let last: number | null = null;
    for (const { x, z } of river.slice(0, -4)) {
      const now = placeSound("jungle", x, z);
      if (now?.id !== "place-water") continue;
      if (last !== null) expect(Math.abs(now.rate - last), `${x.toFixed(1)}, ${z.toFixed(1)}`).toBeLessThanOrEqual(0.06);
      last = now.rate;
    }
  });

  it("is a murmur beside a brook, much softer than the waterfall, and is gone a few steps away", () => {
    for (const place of PLACES.filter(({ what }) => /river|brook|stream/.test(what))) expect(place.volume, place.what).toBeLessThanOrEqual(0.4);
    expect(placeSound("meadow", 21, 0)).toMatchObject({ id: "place-water", volume: 0.4 });
    expect(placeSound("meadow", 10, 18)).toBeNull();
  });

  it("is what is loudest where two are near, and only a number that changes when it can be heard", () => {
    const heard = Array.from({ length: 400 }, (_, i) => placeSound("town", TOWN_FOUNTAIN.x + i * 0.05, TOWN_FOUNTAIN.z));
    expect(new Set(heard.map((one) => JSON.stringify(one))).size).toBeLessThan(30);
    for (const one of heard) if (one) expect(one.volume).toBeGreaterThanOrEqual(0.05);
  });
});

describe("the sea along the shore", () => {
  const SHORES = ALL_WORLDS.filter(({ id }) => hasShore(id));

  it("is on every island but the two that have none: under the sea, and among the stars", () => {
    expect(ALL_WORLDS.filter(({ id }) => !hasShore(id)).map(({ id }) => id).sort()).toEqual(["moon", "reef"]);
    for (let r = 0; r < 100; r += 4) expect(placeSound("reef", r, 0)).toBeNull();
  });

  it.each(SHORES.map((world) => [world.id, world] as const))("is heard all round %s where the land ends, there is sea where it is loudest, and none in the middle", (id, world) => {
    const half = world.config.size / 2 - 1;
    let heard = 0;
    for (let k = 0; k < 72; k++) {
      const angle = ((k + 0.37) / 72) * 2 * Math.PI;
      const [sin, cos] = [Math.sin(angle), Math.cos(angle)];
      let r = half;
      while (r > 0 && wet(world, sin * r, cos * r)) r -= 0.25;
      const now = placeSound(id, sin * r, cos * r);
      if (now?.id === "place-shore" && now.volume >= SHORE.volume * 0.75) heard++;
      // Wherever it is as loud as it gets, the water is a few steps off.
      const edge = r + toTheSea(world, sin * r, cos * r) - SHORE.near;
      expect(waterNear(world, sin * edge, cos * edge, 9), `${k}`).toBe(true);
    }
    // A river's mouth is counted as shore, though the land ends further in.
    expect(heard).toBeGreaterThanOrEqual(64);
    // On the main path of an island, half way in, there are no waves; the harbour has its bay there.
    if (id !== "harbour") for (let k = 0; k < 12; k++) expect(placeSound(id, Math.sin(k) * world.config.islandRadius * 0.3, Math.cos(k) * world.config.islandRadius * 0.3)?.id, `${k}`).not.toBe("place-shore");
  });

  it("is looked for only in the direction he is in, so that no landing is held up by it", () => {
    for (const { id, groundHeight, config, spawn } of SHORES) {
      let asked = 0;
      const world = { ...getWorld(id), id: `${id} again` as WorldId, groundHeight: (x: number, z: number) => (asked++, groundHeight(x, z)) };
      toTheSea(world, spawn.x, spawn.z);
      // It is a few metres of water, eight times over.
      expect(asked, id).toBeLessThan((config.size / 2 / 0.5) * 8);
      const first = asked;
      toTheSea(world, spawn.x, spawn.z);
      expect(asked, id).toBe(first);
    }
  });

  it("is heard on the harbour's quays as well, round the bay in the middle", () => {
    expect(placeSound("harbour", 0, 27)).toMatchObject({ id: "place-shore" });
    expect(placeSound("harbour", 0, 27)!.volume).toBeGreaterThanOrEqual(0.6);
  });
});
