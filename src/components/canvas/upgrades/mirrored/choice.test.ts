/** Which things are in the picture in the water: the largest, as many as fit wherever one looks from and whichever way. */
import { describe, expect, it } from "vitest";
import { createRng, randRange } from "@/game/core/rng";
import { finish } from "../../lib/background";
import { chosenOf, type Standing } from "./choice";

const EXTENT = 120;
const rng = createRng(5);
const things: Standing[] = Array.from({ length: 400 }, () => ({
  x: randRange(rng, -60, 60),
  z: randRange(rng, -60, 60),
  reach: randRange(rng, 0.5, 5),
  triangles: Math.round(randRange(rng, 20, 200)),
  fills: randRange(rng, 0, 40),
}));

/** How many triangles of what is chosen lie in the picture from a place, one way: worked out for itself, by corners against the edges of the picture. */
function inPicture(chosen: Uint8Array, x: number, z: number, way: number): number {
  const half = Math.atan(Math.tan((25 * Math.PI) / 180) * (16 / 9));
  let sum = 0;
  things.forEach((thing, i) => {
    if (!chosen[i]) return;
    const [dx, dz] = [thing.x - x, thing.z - z];
    const far = Math.hypot(dx, dz);
    if (far - thing.reach > 115) return;
    let turn = Math.abs(Math.atan2(dx, dz) - way) % (2 * Math.PI);
    turn = Math.min(turn, 2 * Math.PI - turn);
    if (far > thing.reach && turn - Math.asin(thing.reach / far) > half) return;
    sum += thing.triangles;
  });
  return sum;
}

describe("the choice", () => {
  const ROOM = 6000;
  const chosen = finish(chosenOf(things, ROOM, EXTENT));

  it("fits in from everywhere, also between the places it was tried from", () => {
    const seen: number[] = [];
    const look = createRng(9);
    for (let i = 0; i < 1500; i++) seen.push(inPicture(chosen, randRange(look, -70, 70), randRange(look, -70, 70), randRange(look, 0, 2 * Math.PI)));
    expect(Math.max(...seen)).toBeLessThan(ROOM);
    // And it makes use of what it may.
    expect(Math.max(...seen)).toBeGreaterThan(ROOM * 0.8);
  });

  it("is of everything where there is room for it", () => {
    const all = finish(chosenOf(things, 1e6, EXTENT));
    things.forEach(({ fills }, i) => expect(all[i]).toBe(fills > 0 ? 1 : 0));
    expect(chosen.reduce((sum, one) => sum + one, 0)).toBeLessThan(things.length * 0.8);
  });

  it("takes the largest first, whatever order they come in", () => {
    const largest = things.map((_, i) => i).sort((a, b) => things[b].fills - things[a].fills);
    const taken = (from: number, to: number) => largest.slice(from, to).filter((i) => chosen[i]).length;
    expect(taken(0, 40)).toBe(40);
    expect(taken(0, 100)).toBeGreaterThan(taken(300, 400) * 1.4);
    const turned = finish(chosenOf([...things].reverse(), ROOM, EXTENT));
    expect([...turned].reverse()).toEqual([...chosen]);
  });

  it("leaves out what fills nothing, however light it is", () => {
    const none = finish(chosenOf([{ x: 0, z: 0, reach: 1, triangles: 2, fills: 0 }], 1000, EXTENT));
    expect([...none]).toEqual([0]);
  });

  it("is made in short steps", () => {
    let steps = 0;
    const work = chosenOf(things, ROOM, EXTENT);
    while (!work.next().done) steps++;
    expect(steps).toBeGreaterThan(20);
  });
});
