import { describe, expect, it } from "vitest";
import { CONTINENTS, CONTINENT_IDS, ashore, continent, continentAt, type ContinentId } from "@/game/world/airfield/continents";
import { HEDGE_ANIMALS, HEDGE_LYING, SLAB_TOP } from "@/game/world/airfield/layout";
import { GARDEN_MAP } from "@/game/world/airfield/sites";
import { lagoonDistance } from "@/game/world/airfield/terrain";
import type { Point2 } from "@/game/world/types";
import { HELD, LITTLE_HOLDS, LITTLE_TAPS, SLOW_HANDS, anyButton, pointAt, slowly, tapping } from "@/test/airfieldGames";
import { AIRFIELD_SKY } from "./airfieldSite";
import { LOW } from "./lowFlight";
import type { PlaneInput } from "./plane";
import { POST, POST_FIELD, parcelAt, postMark, postTo, startWorldPost, tickWorldPost, type WorldPostEvent, type WorldPostState } from "./worldPost";

type Child = (s: WorldPostState) => PlaneInput | null;

/** Flies to the nearest lawn that is asked for, and lets go when the mark is on it: not before it is asked for, for a button held down since then is not pressed. */
const posts = (over = false): Child => (s) => {
  const wanted = [...s.wanted].sort((a, b) => far(s, a) - far(s, b))[0];
  if (!wanted) return null;
  return { ...pointAt(s.plane, continent(wanted).middle, over), hop: s.phase === "play" && postMark(s).lands === wanted && s.falling === null };
};
const far = (s: WorldPostState, id: ContinentId) => Math.hypot(continent(id).middle.x - s.plane.x, continent(id).middle.z - s.plane.z);
/** Takes it to a lawn it is not for, till the right one is lit. */
const mixesUp: Child = (s) => {
  if (s.lit) return posts()(s);
  const other = CONTINENT_IDS.filter((id) => !s.flights.flat().includes(id) || (!s.wanted.includes(id) && s.wanted.length > 0)).sort((a, b) => far(s, a) - far(s, b))[0];
  return { ...pointAt(s.plane, continent(other).middle), hop: s.phase === "play" && postMark(s).lands === other && s.falling === null };
};
/** Is always half a second late with the button. */
const late = (): Child => {
  const seen: boolean[] = [];
  return (s) => {
    const hands = posts()(s);
    seen.push(hands?.hop === true);
    return hands && { ...hands, hop: seen[seen.length - 31] === true };
  };
};
const nobody: Child = () => null;

function play(round: number, seed: number, child: Child, { fps = 60, most = 400, look }: { fps?: number; most?: number; look?: (s: WorldPostState, events: readonly WorldPostEvent[]) => void } = {}): { state: WorldPostState; events: WorldPostEvent[]; took: number } {
  let state = startWorldPost(round, seed, 0);
  const events: WorldPostEvent[] = [];
  let i = 0;
  while (state.phase !== "done" && i < most * fps) {
    const step = tickWorldPost(state, ++i / fps, child(state));
    state = step.state;
    events.push(...step.events);
    look?.(state, step.events);
  }
  return { state, events, took: i / fps };
}
const of = <T extends WorldPostEvent["type"]>(events: readonly WorldPostEvent[], type: T) => events.filter((e): e is Extract<WorldPostEvent, { type: T }> => e.type === type);
/** Set down over a place, flying east. */
const over = (s: WorldPostState, x: number, z: number): WorldPostState => ({ ...s, plane: { ...s.plane, x, z, yaw: Math.PI / 2, turning: 0 } });
const press: PlaneInput = { steer: 1, throttle: 0, brake: 0, hop: true };

describe("the World Garden's post", () => {
  it("is for three lawns by name and shape, then for four by the animal that lives there, and then for two and two and two by name alone", () => {
    const rounds = [1, 2, 3].map((round) => startWorldPost(round, 5, 0));
    expect(rounds.map((s) => s.clue)).toEqual(["shape", "animal", "name"]);
    expect(rounds.map((s) => s.flights.map((f) => f.length))).toEqual([[1, 1, 1], [1, 1, 1, 1], [2, 2, 2]]);
    for (const s of rounds) {
      expect(new Set(s.flights.flat()).size).toBe(s.flights.flat().length);
      expect(s.wanted).toEqual(s.flights[0]);
      expect(s.need).toBe(s.flights.length);
    }
    expect(startWorldPost(0, 5, 0).clue).toBe("shape");
    expect(startWorldPost(7, 5, 0).clue).toBe("name");
  });

  it("goes to each of the seven about as often, in every place of a round", () => {
    for (const round of [1, 2, 3]) {
      const places = startWorldPost(round, 0, 0).flights.flat().length;
      const often = Array.from({ length: places }, () => new Map<ContinentId, number>());
      for (let seed = 0; seed < 420; seed++) startWorldPost(round, seed, 0).flights.flat().forEach((id, i) => often[i].set(id, (often[i].get(id) ?? 0) + 1));
      for (const count of often) {
        expect(count.size).toBe(7);
        for (const n of count.values()) {
          expect(n).toBeGreaterThan(35);
          expect(n).toBeLessThan(88);
        }
      }
    }
  });

  it("is flown where nothing stands in the way, over the whole of the garden", () => {
    for (let x = -POST_FIELD.halfX; x <= POST_FIELD.halfX; x += 4) {
      for (let z = -POST_FIELD.halfZ; z <= POST_FIELD.halfZ; z += 4) expect(AIRFIELD_SKY.top(POST_FIELD.x + x, POST_FIELD.z + z)).toBeLessThan(POST_FIELD.height - 1.5);
    }
    for (const c of CONTINENTS) {
      for (const p of c.lands.flat()) {
        expect(Math.abs(p.x - POST_FIELD.x)).toBeLessThan(POST_FIELD.halfX - LOW.edge + 1);
        expect(Math.abs(p.z - POST_FIELD.z)).toBeLessThan(POST_FIELD.halfZ - LOW.edge + 3);
      }
    }
    const { plane } = startWorldPost(1, 1, 0);
    expect(plane.z).toBeGreaterThan(GARDEN_MAP.z);
    expect(continentAt(plane.x, plane.z)).toBeNull();
  });
});

describe("World Post", () => {
  it("brings each parcel to its lawn and asks for the next, to the end of the round", () => {
    for (const round of [1, 2, 3]) {
      for (const [seed, child] of [[1, posts()], [2, posts(true)], [3, posts()]] as const) {
        const { state, events, took } = play(round, seed, child);
        expect(state.phase).toBe("done");
        expect(took).toBeGreaterThan(16);
        expect(took).toBeLessThan(110);
        expect(of(events, "other")).toEqual([]);
        expect(of(events, "splash")).toEqual([]);
        // What is asked for is what is brought, flight by flight.
        expect(of(events, "ask").map((e) => e.wanted)).toEqual(state.flights);
        expect(of(events, "ask").map((e) => e.first)).toEqual(state.flights.map((_, i) => i === 0));
        const brought = of(events, "post");
        let n = 0;
        for (const flight of state.flights) {
          const these = brought.slice(n, (n += flight.length));
          expect(these.map((e) => e.at).sort()).toEqual([...flight].sort());
          expect(these.map((e) => e.left)).toEqual(flight.map((_, i) => flight.length - 1 - i));
        }
        for (const e of brought) expect(e.animal).toBe(continent(e.at).animal);
        expect(events.slice(-2)).toEqual([{ type: "finish" }, { type: "done", passed: true }]);
      }
    }
  });

  it("lets a parcel down under its parachute from the end of its rope to the ground right under it, and only one at a time", () => {
    const start = startWorldPost(1, 8, 0);
    const middle = { x: continent("africa").middle.x + 3.5, z: continent("africa").middle.z };
    let s: WorldPostState = { ...over(start, middle.x, middle.z), wanted: ["africa"], flights: [["africa"], ["asia"], ["europe"]] };
    expect(postMark(s).lands).toBe("africa");
    const let1 = tickWorldPost(s, 1 / 60, press);
    s = let1.state;
    expect(kinds(let1.events)).toContain("drop");
    const mark = s.falling!.to;
    expect(mark).toEqual({ x: postMark(s).x, z: postMark(s).z });
    expect(mark).toEqual({ x: s.plane.x, z: s.plane.z });
    expect(Math.hypot(mark.x - middle.x, mark.z - middle.z)).toBeLessThan(0.3);
    expect(parcelAt(s)!.y).toBeCloseTo(POST.hangs, 1);
    let [low, t] = [Infinity, 1 / 60];
    const events: WorldPostEvent[] = [];
    while (s.falling) {
      const at = parcelAt(s)!;
      expect(at.y).toBeLessThanOrEqual(low);
      low = at.y;
      expect(at).toMatchObject(mark);
      // Pressing again does nothing while it is on its way, held down or not.
      const step = tickWorldPost(s, (t += 1 / 60), { ...press, hop: Math.floor(t * 8) % 2 === 0 });
      events.push(...step.events);
      s = step.state;
    }
    expect(t).toBeGreaterThan(1.4);
    expect(t).toBeLessThan(3);
    expect(low).toBeLessThan(0.1);
    expect(kinds(events).filter((k) => k === "drop")).toEqual([]);
    expect(of(events, "post")).toEqual([{ type: "post", at: "africa", animal: "giraffe", left: 0 }]);
    expect(s.landed).toEqual([{ at: "africa", x: mark.x, z: mark.z }]);
    // Held down, the button lets go of one and not of another.
    let held: WorldPostState = { ...over(start, middle.x, middle.z), wanted: ["asia"] };
    let drops = 0;
    for (let i = 1; i < 60 * 12; i++) {
      const step = tickWorldPost(held, i / 60, press);
      held = step.state;
      drops += of(step.events, "drop").length;
    }
    expect(drops).toBe(1);
  });

  it("comes down beside the animal of a lawn and never on it, as near as can be to where it was let go, and still on that lawn", () => {
    const start = startWorldPost(1, 8, 0);
    for (const { id, middle } of CONTINENTS) {
      let moved = 0;
      for (let dx = -3.75; dx <= 3.75; dx += 0.5) {
        for (let dz = -3.75; dz <= 3.75; dz += 0.5) {
          const at = { x: middle.x + dx, z: middle.z + dz };
          if (continentAt(at.x, at.z) !== id) continue;
          const mark = postMark(over(start, at.x, at.z));
          expect(mark.lands).toBe(id);
          expect(continentAt(mark.x, mark.z), `${id} ${dx}, ${dz}`).toBe(id);
          const clear = Math.abs(mark.x - middle.x) >= POST.beside.x - 1e-9 || Math.abs(mark.z - middle.z) >= POST.beside.z - 1e-9;
          expect(clear, `${id} ${dx}, ${dz}`).toBe(true);
          const far = Math.hypot(mark.x - at.x, mark.z - at.z);
          if (far === 0) continue;
          moved++;
          // Straight to a side, and to the nearest one, but for where the coast is too near.
          expect(mark.x === at.x || mark.z === at.z).toBe(true);
          expect(far).toBeLessThanOrEqual(POST.beside.x + Math.abs(dx));
          const near = Math.min(POST.beside.x - Math.abs(dx), POST.beside.z - Math.abs(dz));
          if (id !== "australia" && id !== "antarctica") expect(far, `${id} ${dx}, ${dz}`).toBeCloseTo(near, 6);
        }
      }
      expect(moved, id).toBeGreaterThan(20);
    }
    // Right over it there is a side as well.
    const { x, z } = continent("asia").middle;
    const beside = postMark(over(start, x, z));
    expect(Math.hypot(beside.x - x, beside.z - z)).toBeCloseTo(POST.beside.z, 6);
  });

  it("comes down beside the animal that lies there in the round that asks for the animals, and still on that lawn", () => {
    const start = startWorldPost(2, 8, 0);
    const room = POST.beside.x - HEDGE_ANIMALS[0].radius;
    for (const { continent: id, animal, x, z } of HEDGE_ANIMALS) {
      const broad = HEDGE_LYING.half[animal] + room;
      const long = HEDGE_LYING.long + room - 0.2;
      const faults: string[] = [];
      let [moved, all] = [0, 0];
      // So closely that the few places are among them from which only the way along the middle of the animal leads to lawn.
      for (let dx = -5.25; dx <= 5.25; dx += 0.15) {
        for (let dz = -5.25; dz <= 5.25; dz += 0.15) {
          const at = { x: x + dx, z: z + dz };
          if (continentAt(at.x, at.z) !== id) continue;
          all++;
          const mark = postMark(over(start, at.x, at.z));
          const far = Math.hypot(mark.x - at.x, mark.z - at.z);
          const clear = Math.abs(mark.x - x) >= broad - 1e-6 || Math.abs(mark.z - z) >= long - 1e-6;
          if (mark.lands !== id || continentAt(mark.x, mark.z) !== id || !clear) faults.push(`${dx}, ${dz}: comes to ${(mark.x - x).toFixed(2)}, ${(mark.z - z).toFixed(2)}`);
          // It stays where it was let go of if it does not come down on the animal, and never goes right over it if there is lawn on its own side.
          if (Math.abs(dx) >= broad || Math.abs(dz) >= long) {
            if (far > 1e-9) faults.push(`${dx}, ${dz}: moved by ${far.toFixed(2)}`);
            continue;
          }
          if (far > 0) moved++;
          if (continentAt(x + Math.sign(dx) * broad, at.z) === id && far > broad - Math.abs(dx) + 1e-6) faults.push(`${dx}, ${dz}: goes ${far.toFixed(2)} m`);
        }
      }
      expect(faults, id).toEqual([]);
      expect(moved, id).toBeGreaterThan(20);
      expect(all, id).toBeGreaterThan(moved);
    }
  });

  it("hangs just over the ground, but clear of everything that stands in the garden, and well under Buttercup", () => {
    for (const { height } of HEDGE_ANIMALS) expect(POST.hangs).toBeGreaterThan(SLAB_TOP + height);
    expect(POST.hangs).toBeLessThan(POST_FIELD.height / 2);
    expect(POST_FIELD.height - POST.hangs).toBeGreaterThan(5);
  });

  it("is blown to the shore as it comes down, all the way and without a jump", () => {
    const s = over({ ...startWorldPost(1, 8, 0), wanted: ["australia"], flights: [["australia"], ["asia"], ["europe"]] }, 29.2, -52);
    expect(continentAt(29.2, -52)).toBeNull();
    expect(postMark(s).lands).toBe("australia");
    let now = tickWorldPost(s, 1 / 60, press).state;
    const { from, to } = now.falling!;
    expect(from).toEqual({ x: now.plane.x, z: now.plane.z });
    expect(continentAt(to.x, to.z)).toBe("australia");
    const far = Math.hypot(to.x - from.x, to.z - from.z);
    expect(far).toBeGreaterThan(0.5);
    let [t, was]: [number, Point2] = [1 / 60, from];
    while (now.falling) {
      const at = parcelAt(now)!;
      expect(Math.hypot(at.x - was.x, at.z - was.z)).toBeLessThan(far * 0.05);
      expect(Math.hypot(at.x - to.x, at.z - to.z)).toBeLessThanOrEqual(Math.hypot(was.x - to.x, was.z - to.z) + 1e-9);
      was = at;
      now = tickWorldPost(now, (t += 1 / 60), null).state;
    }
    expect(Math.hypot(was.x - to.x, was.z - to.z)).toBeLessThan(0.05);
  });

  it("is carried by the wind to the lawn it is for if it would only just miss it, but lies where it falls on any other", () => {
    const s: WorldPostState = { ...startWorldPost(3, 8, 0), wanted: ["australia", "south-america"] };
    let [carried, wet, dry] = [0, 0, 0];
    for (let x = -60; x <= 60; x += 1.5) {
      for (let z = -95; z <= -30; z += 1.5) {
        const at = postMark(over(s, x, z));
        const on = continentAt(x, z);
        if (on) {
          dry++;
          const { middle } = continent(on);
          const animal = Math.abs(x - middle.x) < POST.beside.x && Math.abs(z - middle.z) < POST.beside.z;
          if (!animal) expect(at).toEqual({ x: expect.closeTo(x, 6), z: expect.closeTo(z, 6), lands: on });
          continue;
        }
        const off = Math.min(...s.wanted.map((id) => Math.min(...continent(id).lands.map((land) => shore(land, x, z)))));
        if (off < POST.drift - 0.1) {
          carried++;
          expect(s.wanted, `${x}, ${z}`).toContain(at.lands);
          expect(continentAt(at.x, at.z), `${x}, ${z}`).toBe(at.lands);
          expect(Math.hypot(at.x - x, at.z - z)).toBeLessThan(POST.drift + 1.2);
        } else if (off > POST.drift + 0.1) {
          wet++;
          expect(at.lands, `${x}, ${z}`).toBeNull();
        }
      }
    }
    // Every parcel that has got wet makes it blow a little further, but never across half the lagoon.
    for (const [wet, far] of [[0, 2.2], [1, 3.8], [2, 5.4], [3, 7], [4, 8], [40, 8]]) {
      let [in_, out] = [0, 0];
      for (let x = 16; x < 31; x += 0.5) {
        for (const z of [-46, -49, -52]) {
          if (continentAt(x, z)) continue;
          const { distance } = ashore("australia", x, z);
          const { lands } = postMark({ ...over(s, x, z), wanted: ["australia"], wet });
          expect(lands, `${wet} wet, ${distance.toFixed(2)} m off`).toBe(distance <= far ? "australia" : null);
          if (lands) in_++;
          else out++;
        }
      }
      expect(in_).toBeGreaterThan(0);
      expect(out).toBeGreaterThan(5);
    }
    expect(carried).toBeGreaterThan(20);
    expect(wet).toBeGreaterThan(300);
    expect(dry).toBeGreaterThan(300);
  });

  it("is blown out to the water if it is let go over the bank of the lagoon, so that a splash is always a splash", () => {
    const s: WorldPostState = { ...startWorldPost(3, 8, 0), wanted: ["africa"] };
    let bank = 0;
    for (let x = -POST_FIELD.halfX; x <= POST_FIELD.halfX; x += 2) {
      for (let z = -POST_FIELD.halfZ; z <= POST_FIELD.halfZ; z += 2) {
        const [fromX, fromZ] = [POST_FIELD.x + x, POST_FIELD.z + z];
        const at = postMark(over(s, fromX, fromZ));
        if (at.lands) continue;
        expect(lagoonDistance(at.x, at.z), `${fromX}, ${fromZ}`).toBeLessThan(-1.2);
        expect(continentAt(at.x, at.z), `${fromX}, ${fromZ}`).toBeNull();
        if (lagoonDistance(fromX, fromZ) < -2) expect(at).toEqual({ x: fromX, z: fromZ, lands: null });
        else bank++;
        // No further than it has to go, on the way to the middle.
        expect(Math.hypot(at.x - fromX, at.z - fromZ), `${fromX}, ${fromZ}`).toBeLessThan(Math.max(0, lagoonDistance(fromX, fromZ)) + 2.5);
      }
    }
    expect(bank).toBeGreaterThan(300);
  });

  it("says whose lawn it is if it is not the one, and lights the right one after two of those", () => {
    for (const round of [1, 2, 3]) {
      const { state, events } = play(round, 21, mixesUp);
      expect(state.phase).toBe("done");
      const others = of(events, "other");
      expect(others.length).toBeGreaterThanOrEqual(2 * state.flights.length);
      let wanted: readonly ContinentId[] = [];
      let tries = 0;
      for (const e of events) {
        if (e.type === "ask") [wanted, tries] = [e.wanted, 0];
        if (e.type === "post") [wanted, tries] = [wanted.filter((id) => id !== e.at), 0];
        if (e.type === "other") {
          tries++;
          expect(e.wanted).toEqual(wanted);
          expect(wanted).not.toContain(e.at);
        }
        if (e.type === "glow") expect(tries).toBe(2);
      }
    }
  });

  it("floats on the water if it falls there, and the same parcel is tried again; whoever is always late gets there all the same", () => {
    let s: WorldPostState = { ...startWorldPost(1, 8, 0), wanted: ["asia"] };
    s = over(s, -40, -50);
    expect(postMark(s)).toEqual({ x: expect.closeTo(-40, 6), z: expect.closeTo(-50, 6), lands: null });
    const events: WorldPostEvent[] = [];
    for (let i = 1; i < 200 && of(events, "splash").length === 0; i++) {
      const step = tickWorldPost(s, i / 60, i === 1 ? press : null);
      s = step.state;
      events.push(...step.events);
    }
    expect(of(events, "splash")).toEqual([{ type: "splash", wanted: ["asia"] }]);
    expect(s.wanted).toEqual(["asia"]);
    // That was no wrong answer.
    expect(s.tries).toBe(0);
    expect(s.wet).toBe(1);
    // The next flight starts dry.
    const next = play(1, 8, posts(), { most: 1 }).state;
    let rest: WorldPostState = { ...next, phase: "rest", right: 1, wanted: [], wet: 3, since: next.played };
    for (let i = 1; rest.phase === "rest"; i++) rest = tickWorldPost(rest, next.time + i / 30, null).state;
    expect(rest.wanted).toEqual(next.flights[1]);
    expect(rest.wet).toBe(0);
    for (const round of [1, 3]) {
      for (const seed of [4, 5, 6]) {
        const { state, events: told, took } = play(round, seed, late());
        expect(state.phase, `${round} ${seed}`).toBe("done");
        expect(took).toBeLessThan(200);
        expect(of(told, "post").length).toBe(state.flights.flat().length);
      }
    }
  });

  it("is brought by a child who sees everything late and seldom moves a hand, too", () => {
    const stuck: string[] = [];
    for (const [late, every] of SLOW_HANDS) {
      for (const over of [false, true]) {
        for (const round of [1, 2, 3]) {
          for (const seed of [4, 9]) {
            const { state, took } = play(round, seed, slowly(posts(over), late, every), { most: 200 });
            if (state.phase !== "done" || took > 150) stuck.push(`${over ? "keys" : "stick"}, ${late} s late, round ${round}: ${state.right} flights in ${took.toFixed(0)} s`);
          }
        }
      }
    }
    expect(stuck).toEqual([]);
  });

  it("flies herself there for a child who touches nothing, and lets the parcel go", () => {
    for (const round of [1, 2, 3]) {
      for (const seed of [11, 12]) {
        // She lets go near the middle of a lawn, where a child sees at once which one it is.
        const drops: number[] = [];
        const { state, events, took } = play(round, seed, nobody, {
          look: ({ falling, plane }, told) => told.forEach((e) => e.type === "drop" && drops.push(far({ plane } as WorldPostState, falling!.lands!))),
        });
        expect(state.phase).toBe("done");
        expect(drops).toHaveLength(state.landed.length);
        expect(Math.max(...drops)).toBeLessThan(POST.near + 0.01);
        expect(of(events, "other")).toEqual([]);
        expect(took).toBeGreaterThan(30);
        expect(took).toBeLessThan(170);
      }
    }
    // A child who steers and never finds the button is reminded, and shown where; nobody presses it instead for a good while.
    let lit = Infinity;
    const steers: Child = (s) => pointAt(s.plane, postTo(s));
    const { events, state } = play(1, 11, steers, { most: POST.litTime + LOW.seeks - 0.5, look: (s, told) => told.forEach((e) => e.type === "glow" && (lit = Math.min(lit, s.played))) });
    expect(state.phase).toBe("play");
    expect(of(events, "drop")).toEqual([]);
    expect(of(events, "remind").length).toBeGreaterThanOrEqual(2);
    expect(of(events, "glow")).toHaveLength(1);
    expect(lit).toBeGreaterThan(12);
    expect(lit).toBeLessThan(22);
    // Then the parcel goes by itself, so that he sees what it is about; and whoever still does not press has the next one go sooner.
    const drops: number[] = [];
    const on = play(1, 11, steers, { most: 100, look: (s, told) => told.forEach((e) => e.type === "drop" && drops.push(s.played)) });
    expect(on.state.phase).toBe("done");
    expect(drops[0]).toBeGreaterThan(POST.litTime + LOW.seeks);
    expect(drops[0]).toBeLessThan(POST.litTime + LOW.seeks + 8);
    for (const [i, at] of drops.slice(1).entries()) expect(at - drops[i], `${i}`).toBeLessThan(LOW.sooner + 14);
  });

  it("is all brought with nothing but taps as well, on the right buttons or on any at all", () => {
    for (const round of [1, 2, 3]) {
      for (const [hold, every] of LITTLE_TAPS) {
        for (const child of [tapping(posts(true), hold, every, (s) => s.played), anyButton<WorldPostState>(hold, every, 7, (s) => s.played)]) {
          const { state, took } = play(round, 5, child, { fps: 30, most: 240 });
          expect(state.phase, `round ${round}, ${hold} of ${every}`).toBe("done");
          expect(took, `round ${round}, ${hold} of ${every}`).toBeLessThan(140);
        }
      }
    }
  });

  it("is all brought by whoever holds a button now and then, or one of them all the time: no parcel is carried about for long", () => {
    const clock = (s: WorldPostState) => s.played;
    const children: [string, Child][] = [
      ...LITTLE_HOLDS.flatMap(([hold, every]): [string, Child][] => [
        [`the right buttons ${hold} of ${every}`, tapping(posts(true), hold, every, clock)],
        [`any button ${hold} of ${every}`, anyButton<WorldPostState>(hold, every, 7, clock)],
      ]),
      ...HELD.map((held): [string, Child] => [`${JSON.stringify(held)}`, () => held]),
    ];
    const wrong: string[] = [];
    for (const round of [1, 2, 3]) {
      for (const [name, child] of children) {
        let [last, longest] = [0, 0];
        const { state, took } = play(round, 5, child, {
          fps: 30,
          most: 400,
          look: (s, events) => {
            // Where she takes him is lit, so that he sees what it is about.
            if (s.late && !s.lit) wrong.push(`round ${round}, ${name}: nothing is lit`);
            if (!of(events, "post").length) return;
            longest = Math.max(longest, s.played - last);
            last = s.played;
          },
        });
        if (state.phase !== "done" || took > 210 || longest > POST.litTime + LOW.seeks + 14) wrong.push(`round ${round}, ${name}: ${state.phase} after ${took.toFixed(0)} s, ${longest.toFixed(0)} s for one parcel`);
      }
    }
    expect(wrong).toEqual([]);
  });

  it("knows where she is to fly: to the nearest lawn that is asked for, and round the garden when all is done", () => {
    const s: WorldPostState = { ...startWorldPost(3, 8, 0), wanted: ["north-america", "australia"] };
    expect(postTo(over(s, -30, -60))).toEqual(continent("north-america").middle);
    expect(postTo(over(s, 30, -60))).toEqual(continent("australia").middle);
    // Then she needs nobody's hands, and nobody's hands are in the way.
    let cheer = 0;
    play(1, 8, (now) => (now.right < now.need ? posts()(now) : { steer: 1, throttle: 1, brake: 0 }), {
      look: (now) => {
        if (now.right < now.need || now.phase === "done") return;
        cheer++;
        expect(now.plane.led).toBe(true);
      },
    });
    expect(cheer).toBeGreaterThan(180);
  });

  it("is the same from the same seed and at any number of pictures a second, and stands still while the game is paused", () => {
    expect(play(3, 5, posts())).toEqual(play(3, 5, posts()));
    expect(startWorldPost(3, 6, 0).flights).not.toEqual(startWorldPost(3, 5, 0).flights);
    for (const child of [posts(), nobody]) {
      const runs = [30, 45, 60, 90, 144].map((fps) => play(3, 9, child, { fps }));
      const took = runs.map((r) => r.took);
      expect(Math.max(...took) - Math.min(...took)).toBeLessThan(Math.max(...took) * 0.12);
      for (const r of runs) expect(of(r.events, "post").map((e) => e.at)).toEqual(of(runs[2].events, "post").map((e) => e.at));
    }
    const s = play(1, 5, posts(), { most: 5 }).state;
    expect(tickWorldPost(s, s.time, null)).toEqual({ state: s, events: [] });
    const later = tickWorldPost(s, s.time + 100, null).state;
    expect(later.played - s.played).toBeLessThan(0.11);
    expect(Math.hypot(later.plane.x - s.plane.x, later.plane.z - s.plane.z)).toBeLessThan(1.2);
  });
});

const kinds = (events: readonly WorldPostEvent[]) => events.map((e) => e.type);
/** How far a point in the water is from an outline. */
function shore(land: readonly { x: number; z: number }[], x: number, z: number): number {
  let best = Infinity;
  for (const [i, a] of land.entries()) {
    const b = land[(i + 1) % land.length];
    const [dx, dz] = [b.x - a.x, b.z - a.z];
    const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz)));
    best = Math.min(best, Math.hypot(x - a.x - t * dx, z - a.z - t * dz));
  }
  return best;
}
