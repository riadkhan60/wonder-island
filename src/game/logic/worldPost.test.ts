import { describe, expect, it } from "vitest";
import { CONTINENTS, CONTINENT_IDS, ashore, continent, continentAt, type ContinentId } from "@/game/world/airfield/continents";
import { GARDEN_MAP } from "@/game/world/airfield/sites";
import { pointAt } from "@/test/airfieldGames";
import { AIRFIELD_SKY } from "./airfieldSite";
import { LOW } from "./lowFlight";
import type { PlaneInput } from "./plane";
import { POST, POST_FIELD, parcelAt, postMark, postTo, startWorldPost, tickWorldPost, type WorldPostEvent, type WorldPostState } from "./worldPost";

type Child = (s: WorldPostState) => PlaneInput | null;

/** Flies to the nearest lawn that is asked for, and lets go when the mark is on it. */
const posts = (over = false): Child => (s) => {
  const wanted = [...s.wanted].sort((a, b) => far(s, a) - far(s, b))[0];
  if (!wanted) return null;
  return { ...pointAt(s.plane, continent(wanted).middle, over), hop: postMark(s).lands === wanted && s.falling === null };
};
const far = (s: WorldPostState, id: ContinentId) => Math.hypot(continent(id).middle.x - s.plane.x, continent(id).middle.z - s.plane.z);
/** Takes it to a lawn it is not for, till the right one is lit. */
const mixesUp: Child = (s) => {
  if (s.lit) return posts()(s);
  const other = CONTINENT_IDS.filter((id) => !s.flights.flat().includes(id) || (!s.wanted.includes(id) && s.wanted.length > 0)).sort((a, b) => far(s, a) - far(s, b))[0];
  return { ...pointAt(s.plane, continent(other).middle), hop: postMark(s).lands === other && s.falling === null };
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
/** Set down over a place, with the mark on it, flying east. */
const over = (s: WorldPostState, x: number, z: number): WorldPostState => ({ ...s, plane: { ...s.plane, x: x - POST_FIELD.mark, z, yaw: Math.PI / 2, turning: 0 } });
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

  it("lets a parcel down under its parachute to where the mark was, and only one at a time", () => {
    const start = startWorldPost(1, 8, 0);
    const { middle } = continent("africa");
    let s: WorldPostState = { ...over(start, middle.x, middle.z), wanted: ["africa"], flights: [["africa"], ["asia"], ["europe"]] };
    expect(postMark(s).lands).toBe("africa");
    const let1 = tickWorldPost(s, 1 / 60, press);
    s = let1.state;
    expect(kinds(let1.events)).toContain("drop");
    const mark = s.falling!.to;
    expect(mark).toEqual({ x: postMark(s).x, z: postMark(s).z });
    expect(Math.hypot(mark.x - middle.x, mark.z - middle.z)).toBeLessThan(0.3);
    const from = parcelAt(s)!;
    expect(from.y).toBeGreaterThan(POST_FIELD.height - 1.5);
    let [low, off, t] = [Infinity, POST_FIELD.mark + 0.1, 1 / 60];
    const events: WorldPostEvent[] = [];
    while (s.falling) {
      const at = parcelAt(s)!;
      expect(at.y).toBeLessThanOrEqual(low);
      low = at.y;
      // From under Buttercup forward to the mark.
      expect(Math.hypot(at.x - mark.x, at.z - mark.z)).toBeLessThanOrEqual(off + 1e-9);
      off = Math.hypot(at.x - mark.x, at.z - mark.z);
      // Pressing again does nothing while it is on its way, held down or not.
      const step = tickWorldPost(s, (t += 1 / 60), { ...press, hop: Math.floor(t * 8) % 2 === 0 });
      events.push(...step.events);
      s = step.state;
    }
    expect(t).toBeGreaterThan(1.4);
    expect(t).toBeLessThan(3);
    expect(low).toBeLessThan(0.6);
    expect(off).toBeLessThan(0.1);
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

  it("is carried by the wind to the lawn it is for if it would only just miss it, but lies where it falls on any other", () => {
    const s: WorldPostState = { ...startWorldPost(3, 8, 0), wanted: ["australia", "south-america"] };
    let [carried, wet, dry] = [0, 0, 0];
    for (let x = -60; x <= 60; x += 1.5) {
      for (let z = -95; z <= -30; z += 1.5) {
        const at = postMark(over(s, x, z));
        const on = continentAt(x, z);
        if (on) {
          dry++;
          expect(at).toEqual({ x: expect.closeTo(x, 6), z: expect.closeTo(z, 6), lands: on });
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

  it("flies herself there for a child who touches nothing, and lets the parcel go", () => {
    for (const round of [1, 2, 3]) {
      for (const seed of [11, 12]) {
        const { state, events, took } = play(round, seed, nobody);
        expect(state.phase).toBe("done");
        expect(of(events, "other")).toEqual([]);
        expect(took).toBeGreaterThan(30);
        expect(took).toBeLessThan(170);
      }
    }
    // A child who steers and never finds the button is reminded, and shown where; nobody presses it instead.
    let lit = Infinity;
    const { events, state } = play(1, 11, (s) => pointAt(s.plane, postTo(s)), { most: 60, look: (s, told) => told.forEach((e) => e.type === "glow" && (lit = Math.min(lit, s.played))) });
    expect(state.phase).toBe("play");
    expect(of(events, "drop")).toEqual([]);
    expect(of(events, "remind").length).toBeGreaterThanOrEqual(3);
    expect(of(events, "glow")).toHaveLength(1);
    expect(lit).toBeGreaterThan(12);
    expect(lit).toBeLessThan(22);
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
