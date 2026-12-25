import { describe, expect, it } from "vitest";
import { createRng, randRange } from "@/game/core/rng";
import { Apart } from "./apart";
import { PHOTO_PLACES } from "./photo";
import { FLIERS, SHAPES, WALKERS, leastWalking, ringPlaces, rowsBehind, shapePlaces, type Place, type ShapeName } from "./formations";

const flat = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
const HERE = { x: 0, z: 0 };
const NAMES = Object.keys(SHAPES) as ShapeName[];
/** Somewhere to come from: anywhere within so many metres. */
const scattered = (seed: number, wide = 14) => {
  const rng = createRng(seed);
  return WALKERS.map(() => ({ x: randRange(rng, -wide, wide), z: randRange(rng, -wide, wide) }));
};

/** By how much of both of them two neighbours stand in each other at the worst. */
function crowded(places: readonly Place[]): number {
  let worst = 0;
  places.forEach((a, i) => {
    for (let j = i + 1; j < places.length; j++) worst = Math.max(worst, 1 - flat(a, places[j]) / (WALKERS[i].radius + WALKERS[j].radius));
  });
  return worst;
}

describe("who follows Milo", () => {
  it("is everybody who is on the big photograph, on foot or in the air", () => {
    expect([...WALKERS, ...FLIERS].map((one) => one.who.id).sort()).toEqual(PHOTO_PLACES.map((place) => place.who.id).sort());
    expect(FLIERS).toHaveLength(4);
    expect(FLIERS.every((one) => one.who.world === "garden")).toBe(true);
  });

  it("is in an order from the smallest to the tallest, though not a strict one", () => {
    const third = Math.floor(WALKERS.length / 3);
    const tall = WALKERS.map((one) => one.tall);
    expect(Math.max(...tall.slice(0, third))).toBeLessThan(1.2);
    expect(Math.min(...tall.slice(-third))).toBeGreaterThan(1.7);
    expect(tall.some((one, i) => i > 0 && one < tall[i - 1] - 0.05)).toBe(true);
  });
});

describe("keeping apart", () => {
  it("pushes two who stand in each other apart, the smaller one more", () => {
    const apart = new Apart([0.6, 0.3]);
    const [x, z] = [new Float64Array([0, 0.5]), new Float64Array(2)];
    for (let i = 0; i < 12; i++) apart.push(x, z, 1);
    expect(x[1] - x[0]).toBeCloseTo(0.9, 2);
    expect(0 - x[0]).toBeLessThan((x[1] - 0.5) / 2);
    expect([z[0], z[1]]).toEqual([0, 0]);
  });

  it("leaves everybody alone who has room", () => {
    const apart = new Apart([0.6, 0.6, 0.6]);
    const [x, z] = [new Float64Array([0, 1.21, 60]), new Float64Array([0, 0, -70])];
    apart.push(x, z, 1);
    expect([...x, ...z]).toEqual([0, 1.21, 60, 0, 0, -70]);
  });

  it("can tell two apart who stand on the very same spot", () => {
    const apart = new Apart([0.5, 0.5]);
    const [x, z] = [new Float64Array(2), new Float64Array(2)];
    for (let i = 0; i < 12; i++) apart.push(x, z, 1);
    expect(Math.hypot(x[0] - x[1], z[0] - z[1])).toBeCloseTo(1, 2);
  });

  it("does not see whoever is not there yet", () => {
    const apart = new Apart([0.5, 0.5]);
    const [x, z] = [new Float64Array([0, 0.2]), new Float64Array(2)];
    apart.push(x, z, 1, new Float64Array([1, 0]));
    expect([...x]).toEqual([0, 0.2]);
  });

  it("lets somebody squeeze past who makes themselves slim", () => {
    const apart = new Apart([0.5, 0.5]);
    const [x, z] = [new Float64Array([0, 0.2]), new Float64Array(2)];
    for (let i = 0; i < 12; i++) apart.push(x, z, 1, new Float64Array([1, 0.2]));
    expect(x[1] - x[0]).toBeCloseTo(0.6, 2);
  });

  it("finds neighbours over the edges of its squares, on every side of the middle", () => {
    const rng = createRng(5);
    const spots = Array.from({ length: 300 }, () => [randRange(rng, -80, 80), randRange(rng, -80, 80)] as const);
    const apart = new Apart(spots.flatMap(() => [0.5, 0.5]));
    const x = Float64Array.from(spots.flatMap(([at]) => [at, at + 0.6]));
    const z = Float64Array.from(spots.flatMap(([, at]) => [at, at + 0.4]));
    for (let i = 0; i < 30; i++) apart.push(x, z, 1);
    for (let i = 0; i < x.length; i++) for (let j = i + 1; j < x.length; j++) expect(Math.hypot(x[i] - x[j], z[i] - z[j])).toBeGreaterThan(0.97);
  });
});

describe("the places round Milo", () => {
  const starts = [scattered(1), scattered(2, 30), WALKERS.map(() => ({ x: 3, z: 14 }))];

  it("give everybody room, and him a clearing", () => {
    for (const from of starts) {
      const places = ringPlaces(from, HERE);
      expect(places).toHaveLength(WALKERS.length);
      expect(crowded(places)).toBeLessThan(0.02);
      places.forEach((place, i) => expect(flat(place, HERE) - WALKERS[i].radius).toBeGreaterThan(1.35));
    }
  });

  it("are close about him, on every side", () => {
    for (const from of starts) {
      const places = ringPlaces(from, HERE);
      expect(Math.max(...places.map((place) => flat(place, HERE)))).toBeLessThan(13.5);
      for (let way = 0; way < 12; way++) {
        const at = (way / 12) * Math.PI * 2;
        const there = places.filter((place) => Math.abs(Math.atan2(Math.sin(Math.atan2(place.x, place.z) - at), Math.cos(Math.atan2(place.x, place.z) - at))) < Math.PI / 12);
        expect(there.length, `towards ${way}`).toBeGreaterThan(8);
      }
    }
  });

  it("do not hide him: whoever is near him is no taller than the camera looks over", () => {
    for (const from of starts) {
      ringPlaces(from, HERE).forEach((place, i) => {
        const { tall, radius, who } = WALKERS[i];
        expect(tall, who.id).toBeLessThan(1 + 0.7 * (flat(place, HERE) - radius));
      });
    }
  });

  it("look as if they had just come together there: nobody stands in line", () => {
    const places = ringPlaces(starts[0], HERE);
    const far = places.map((place) => Math.round(flat(place, HERE) * 50) / 50);
    const same = new Map<number, number>();
    for (const one of far) same.set(one, (same.get(one) ?? 0) + 1);
    expect(Math.max(...same.values())).toBeLessThan(12);
  });

  it("are near where each of them is already", () => {
    const first = ringPlaces(starts[0], HERE);
    // They stood round him two metres further on; or came after him and stand behind him.
    const moved = first.map(({ x, z }) => ({ x: x + 1.4, z: z - 1.4 }));
    const again = ringPlaces(moved, HERE);
    const walks = again.map((place, i) => flat(place, moved[i]));
    expect(Math.max(...walks)).toBeLessThan(6);
    expect(walks.reduce((sum, one) => sum + one, 0) / walks.length).toBeLessThan(2.4);
  });

  it("are wherever he is", () => {
    const there = { x: 31, z: -22 };
    const from = scattered(3).map(({ x, z }) => ({ x: x + there.x, z: z + there.z }));
    for (const place of ringPlaces(from, there)) expect(flat(place, there)).toBeLessThan(13.5);
  });

  it("are always the same for the same crowd", () => {
    expect(ringPlaces(starts[0], HERE)).toEqual(ringPlaces(starts[0], HERE));
  });
});

describe("a line behind Milo", () => {
  const rows = rowsBehind();
  const byRow = [...new Set(rows.map((one) => one.behind))].sort((a, b) => a - b);

  it("goes two by two, each pair side by side and clear of the pair before", () => {
    expect(rows).toHaveLength(WALKERS.length);
    expect(byRow).toHaveLength(Math.ceil(WALKERS.length / 2));
    byRow.forEach((behind, i) => {
      const pair = rows.flatMap((one, k) => (one.behind === behind ? [{ ...one, radius: WALKERS[k].radius }] : []));
      expect(pair.length).toBe(2);
      expect(Math.abs(pair[0].side - pair[1].side)).toBeGreaterThanOrEqual(pair[0].radius + pair[1].radius);
      expect(Math.sign(pair[0].side)).toBe(-Math.sign(pair[1].side));
      if (i > 0) {
        const before = rows.flatMap((one, k) => (one.behind === byRow[i - 1] ? [WALKERS[k].radius] : []));
        expect(behind - byRow[i - 1]).toBeGreaterThanOrEqual(Math.max(...before) + Math.max(...pair.map((one) => one.radius)));
      }
    });
    expect(byRow[0]).toBeGreaterThan(1.6);
    expect(byRow.at(-1)).toBeLessThan(140);
  });

  it("keeps each island together, its friends in front and their little ones after them", () => {
    const order = rows.map((one, k) => ({ ...one, who: WALKERS[k].who })).sort((a, b) => a.behind - b.behind || a.side - b.side);
    const worlds = order.map((one) => one.who.world);
    // One pair at the most is of two islands: where one ends and the next begins.
    const changes = worlds.filter((world, i) => i > 0 && world !== worlds[i - 1]).length;
    expect(changes).toBeLessThan(new Set(worlds).size + 19);
    const ranks = new Map<string, { friends: number[]; little: number[] }>();
    for (const { who, behind } of order) {
      const family = ranks.get(who.world) ?? { friends: [], little: [] };
      (who.kind === "little" ? family.little : family.friends).push(behind);
      ranks.set(who.world, family);
    }
    for (const { friends, little } of ranks.values()) if (friends.length > 0 && little.length > 0) expect(Math.min(...little)).toBeGreaterThanOrEqual(Math.max(...friends));
  });
});

describe("the shapes everybody makes", () => {
  /** How many stand within so far of a spot, in the shape's own measure: 1 is as far as it reaches from its middle. */
  const near = (places: readonly Place[], x: number, z: number, within: number) => {
    const reach = Math.max(...places.map((place) => flat(place, HERE)));
    return places.filter((place) => Math.hypot(place.x / reach - x, place.z / reach - z) < within).length;
  };

  it.each(NAMES)("%s: has everybody in it, with room for each and for Milo in the middle", (name) => {
    const places = shapePlaces(name);
    expect(places).toHaveLength(WALKERS.length);
    expect(crowded(places)).toBeLessThan(0.1);
    places.forEach((place, i) => expect(flat(place, HERE) - WALKERS[i].radius, WALKERS[i].who.id).toBeGreaterThan(1.1));
  });

  it.each(NAMES)("%s: is small enough to be seen all at once", (name) => {
    const places = shapePlaces(name);
    for (const axis of ["x", "z"] as const) {
      const all = places.map((place) => place[axis]);
      expect(Math.max(...all) - Math.min(...all)).toBeLessThan(31);
    }
  });

  it.each(["heart", "star", "smile"] as const)("%s: is the same on the left as on the right", (name) => {
    const places = shapePlaces(name);
    const left = places.filter((place) => place.x < -0.4).length;
    const right = places.filter((place) => place.x > 0.4).length;
    expect(Math.abs(left - right)).toBeLessThanOrEqual(8);
  });

  it("heart: has two round shoulders with a dip between them at the top, and one point at the bottom", () => {
    // The top is where the camera looks: along -z.
    const places = shapePlaces("heart");
    const top = Math.min(...places.map((place) => place.z));
    const bottom = Math.max(...places.map((place) => place.z));
    expect(places.filter((place) => Math.abs(place.x) < 1.2 && place.z < top + 2.2)).toHaveLength(0);
    for (const side of [-1, 1]) expect(places.filter((place) => place.z < top + 2.2 && Math.sign(place.x) === side && Math.abs(place.x) > 2).length).toBeGreaterThan(2);
    expect(places.filter((place) => place.z > bottom - 1.6).every((place) => Math.abs(place.x) < 2)).toBe(true);
  });

  it("star: has five points with nothing between them", () => {
    const places = shapePlaces("star");
    for (let i = 0; i < 5; i++) {
      const [tip, gap] = [Math.PI + (i / 5) * Math.PI * 2, Math.PI + ((i + 0.5) / 5) * Math.PI * 2];
      expect(near(places, 0.9 * Math.sin(tip), 0.9 * Math.cos(tip), 0.16), `point ${i}`).toBeGreaterThan(0);
      expect(near(places, 0.85 * Math.sin(gap), 0.85 * Math.cos(gap), 0.18), `gap ${i}`).toBe(0);
    }
  });

  it("smile: is a round face with two eyes at the top and a mouth below that goes up at both ends", () => {
    const places = shapePlaces("smile");
    const reach = Math.max(...places.map((place) => flat(place, HERE)));
    for (let way = 0; way < 16; way++) expect(near(places, 0.9 * Math.sin((way * Math.PI) / 8), 0.9 * Math.cos((way * Math.PI) / 8), 0.18), `round ${way}`).toBeGreaterThan(0);
    for (const side of [-1, 1]) {
      expect(near(places, side * 0.33, -0.32, 0.15), "an eye").toBeGreaterThan(4);
      expect(near(places, side * 0.62, -0.02, 0.1), "nothing on the cheeks").toBe(0);
    }
    const mouth = places.filter((place) => flat(place, HERE) < reach * 0.72 && place.z > 0);
    const low = Math.max(...mouth.map((place) => place.z));
    const ends = mouth.filter((place) => Math.abs(place.x) > 0.42 * reach);
    expect(ends.length).toBeGreaterThan(5);
    for (const end of ends) expect(end.z).toBeLessThan(low - 0.8);
    expect(near(places, 0, 0.18, 0.09), "nothing between nose and mouth").toBe(0);
  });

  it("are given out so that nobody goes right across if somebody like them is nearer", () => {
    for (const name of ["heart", "star", "smile"] as const) {
      const from = ringPlaces(scattered(4), HERE);
      const places = shapePlaces(name);
      const given = leastWalking(from, places);
      expect([...given].sort((a, b) => a - b)).toEqual(WALKERS.map((_, i) => i));
      const walk = (order: readonly number[]) => order.reduce((sum, place, i) => sum + flat(from[i], places[place]), 0) / order.length;
      expect(walk(given), name).toBeLessThan(0.62 * walk(WALKERS.map((_, i) => i)) + 1);
      // Most take a place made for somebody of their size, and nobody one that would not do for them at all.
      const misfit = given.map((place, i) => Math.abs(WALKERS[i].radius - WALKERS[place].radius));
      expect(misfit.filter((one) => one > 0.12).length, name).toBeLessThan(25);
      expect(Math.max(...misfit), name).toBeLessThan(0.31);
    }
  });
});
