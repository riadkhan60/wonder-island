import { describe, expect, it } from "vitest";
import { CARGO_SITE, HEART_BED, LIGHTHOUSE_SITE, PATCHWORKS, PIER, SPIRAL, STAR_BED, TENTS } from "@/game/world/airfield/sites";
import { HELD, LITTLE_HOLDS, LITTLE_TAPS, SLOW_HANDS, anyButton, pointAt, slowly, tapping } from "@/test/airfieldGames";
import { AIRFIELD_SKY } from "./airfieldSite";
import { LOW } from "./lowFlight";
import type { PlaneInput } from "./plane";
import { PHOTO, PHOTO_THINGS, askedFor, inFrame, photoField, photoThing, photoTo, startPhotoFlight, tickPhotoFlight, type PhotoFlightEvent, type PhotoFlightState, type PhotoThingId } from "./photoFlight";

type Child = (s: PhotoFlightState) => PlaneInput | null;

/** Flies to the thing in the photo and presses when it is in the frame: not before a photo is asked for, for a button held down since then is not pressed. */
const finds = (keys = false): Child => (s) => ({ ...pointAt(s.plane, photoTo(s), keys), hop: s.phase === "play" && inFrame(s)?.id === askedFor(s)?.thing && s.shutter === null });
/** Takes the others for it, till the right one is lit. */
const mixesUp: Child = (s) => {
  if (s.lit || s.phase !== "play") return finds()(s);
  const others = PHOTO_THINGS.filter((t) => t.kind === photoThing(askedFor(s)!.thing).kind && t.id !== askedFor(s)!.thing);
  const other = others.sort((a, b) => Math.hypot(a.x - s.plane.x, a.z - s.plane.z) - Math.hypot(b.x - s.plane.x, b.z - s.plane.z))[0];
  return { ...pointAt(s.plane, other), hop: inFrame(s)?.id === other.id && s.shutter === null };
};
/** Presses so many seconds after the thing has come into the frame, and only once each time it does. */
const late = (seconds: number): Child => {
  const seen: boolean[] = [];
  return (s) => {
    seen.push(inFrame(s)?.id === askedFor(s)?.thing);
    const then = seen.length - 1 - Math.round(seconds * 60);
    return { ...pointAt(s.plane, photoTo(s)), hop: seen[then] === true && !seen[then - 1] };
  };
};
const nobody: Child = () => null;

function play(round: number, seed: number, child: Child, { fps = 60, most = 500, look }: { fps?: number; most?: number; look?: (s: PhotoFlightState, events: readonly PhotoFlightEvent[]) => void } = {}): { state: PhotoFlightState; events: PhotoFlightEvent[]; took: number } {
  let state = startPhotoFlight(round, seed, 0);
  const events: PhotoFlightEvent[] = [];
  let i = 0;
  while (state.phase !== "done" && i < most * fps) {
    const step = tickPhotoFlight(state, ++i / fps, child(state));
    state = step.state;
    events.push(...step.events);
    look?.(state, step.events);
  }
  return { state, events, took: i / fps };
}
const of = <T extends PhotoFlightEvent["type"]>(events: readonly PhotoFlightEvent[], type: T) => events.filter((e): e is Extract<PhotoFlightEvent, { type: T }> => e.type === type);
/** Flying north with the frame's middle over a place, and a photo asked for. */
const over = (thing: PhotoThingId, x: number, z: number, round = 1): PhotoFlightState => {
  const s = startPhotoFlight(round, 3, 0);
  return { ...s, photos: [{ thing, turned: 0 }, ...s.photos.slice(1)], plane: { ...s.plane, x, z, yaw: Math.PI, turning: 0 } };
};
const press: PlaneInput = { steer: 0, throttle: 1, brake: 0, hop: true };

describe("the photos Quinn has taken", () => {
  it("are of things on the island, each where it stands", () => {
    const at = Object.fromEntries(PHOTO_THINGS.map((t) => [t.id, { x: t.x, z: t.z }]));
    const place = ({ x, z }: { x: number; z: number }) => ({ x, z });
    expect(at.heart).toEqual(place(HEART_BED));
    expect(at.star).toEqual(place(STAR_BED));
    expect(at.spiral).toEqual(place(SPIRAL));
    expect(at.cargo).toEqual(place(CARGO_SITE));
    expect(at.lighthouse).toEqual(place(LIGHTHOUSE_SITE));
    expect(at.pier.x).toBe(PIER.x);
    expect(at.pier.z).toBeGreaterThan(PIER.from + 5);
    expect(at.pier.z).toBeLessThan(PIER.to - 5);
    for (const tent of TENTS) expect(at[`tent-${tent.id}`]).toEqual(place(tent));
    for (const patch of PATCHWORKS) expect(at[`patch-${patch.id}`]).toEqual(place(patch));
    expect(PHOTO_THINGS).toHaveLength(12);
    // No two of them fit into one frame.
    for (const [i, a] of PHOTO_THINGS.entries()) for (const b of PHOTO_THINGS.slice(i + 1)) expect(Math.hypot(a.x - b.x, a.z - b.z), `${a.id} and ${b.id}`).toBeGreaterThan(15);
  });

  it("show things with an outline of their own at first, then the three tents, and then the three patchworks turned round", () => {
    const outlines = new Set<string>();
    for (let seed = 0; seed < 40; seed++) {
      const [first, second, third] = [1, 2, 3].map((round) => startPhotoFlight(round, seed, 0));
      expect([first, second, third].map((s) => s.photos.length)).toEqual([4, 3, 3]);
      expect([first, second, third].map((s) => s.need)).toEqual([4, 3, 3]);
      expect(new Set(first.photos.map((p) => p.thing)).size).toBe(4);
      first.photos.forEach((p) => outlines.add(p.thing));
      for (const [s, kind] of [[first, "outline"], [second, "tent"], [third, "patchwork"]] as const) {
        for (const [i, p] of s.photos.entries()) {
          expect(photoThing(p.thing).kind).toBe(kind);
          // Never twice running: but whoever keeps count of what is left does not get by without looking.
          if (i > 0) expect(p.thing).not.toBe(s.photos[i - 1].thing);
          expect([1, 2, 3].includes(p.turned)).toBe(kind === "patchwork");
          if (kind !== "patchwork") expect(p.turned).toBe(0);
        }
      }
    }
    expect([...outlines].sort()).toEqual(["cargo", "heart", "lighthouse", "pier", "spiral", "star"]);
    const again = Array.from({ length: 60 }, (_, seed) => startPhotoFlight(2, seed, 0).photos).filter((p) => p[2].thing === p[0].thing).length;
    expect(again).toBeGreaterThan(15);
    expect(again).toBeLessThan(45);
    expect(startPhotoFlight(0, 1, 0).photos.length).toBe(4);
    expect(photoThing(startPhotoFlight(9, 1, 0).photos[0].thing).kind).toBe("patchwork");
  });

  it("ask for each of the things about as often in every place, and turn them every way", () => {
    for (const round of [1, 2, 3]) {
      const kinds = round === 1 ? 6 : 3;
      const many = 420;
      const places = Array.from({ length: startPhotoFlight(round, 0, 0).photos.length }, () => new Map<string, number>());
      const turns = [0, 0, 0, 0];
      for (let seed = 0; seed < many; seed++) {
        startPhotoFlight(round, seed, 0).photos.forEach((p, i) => {
          places[i].set(p.thing, (places[i].get(p.thing) ?? 0) + 1);
          turns[p.turned]++;
        });
      }
      for (const count of places) {
        expect(count.size).toBe(kinds);
        for (const n of count.values()) expect(Math.abs(n - many / kinds)).toBeLessThan((many / kinds) * 0.35);
      }
      if (round === 3) for (const n of turns.slice(1)) expect(n).toBeGreaterThan(330);
    }
  });

  it("are taken from high above everything, over a piece of sky with all of a round's things well inside it", () => {
    for (const round of [1, 2, 3]) {
      const field = photoField(round);
      for (let x = -field.halfX; x <= field.halfX; x += 5) for (let z = -field.halfZ; z <= field.halfZ; z += 5) expect(AIRFIELD_SKY.top(field.x + x, field.z + z)).toBeLessThan(field.height - 2);
      const kind = (["outline", "tent", "patchwork"] as const)[round - 1];
      for (const t of PHOTO_THINGS.filter((thing) => thing.kind === kind)) {
        expect(Math.abs(t.x - field.x), t.id).toBeLessThan(field.halfX - LOW.edge - 1);
        expect(Math.abs(t.z - field.z), t.id).toBeLessThan(field.halfZ - LOW.edge - 1);
      }
      const { plane } = startPhotoFlight(round, 1, 0);
      expect(Math.abs(plane.x - field.x)).toBeLessThan(field.halfX - LOW.edge);
      expect(Math.abs(plane.z - field.z)).toBeLessThan(field.halfZ - LOW.edge);
    }
  });
});

describe("Photo Flight", () => {
  it("is won by finding the thing in each photo and taking its picture", () => {
    for (const round of [1, 2, 3]) {
      for (const [seed, child] of [[1, finds()], [2, finds(true)], [3, finds()]] as const) {
        const { state, events, took } = play(round, seed, child);
        expect(state.phase).toBe("done");
        expect(took).toBeGreaterThan(12);
        expect(took).toBeLessThan(140);
        expect(of(events, "other")).toEqual([]);
        expect(of(events, "nothing")).toEqual([]);
        expect(of(events, "ask")).toEqual(state.photos.map((p, i) => ({ type: "ask", thing: p.thing, turned: p.turned, first: i === 0 })));
        expect(of(events, "snap").map((e) => e.thing)).toEqual(state.photos.map((p) => p.thing));
        expect(of(events, "snap").map((e) => e.left)).toEqual(state.photos.map((_, i) => state.photos.length - 1 - i));
        expect(state.album).toEqual(state.photos.map((p) => p.thing));
        expect(events.slice(-2)).toEqual([{ type: "finish" }, { type: "done", passed: true }]);
      }
    }
  });

  it("is won by a child who sees everything late and seldom moves a hand, too: nobody circles round a thing for ever", () => {
    const stuck: string[] = [];
    for (const [late, every] of SLOW_HANDS) {
      for (const over of [false, true]) {
        for (const round of [1, 2, 3]) {
          for (const seed of [4, 9]) {
            const { state, took } = play(round, seed, slowly(finds(over), late, every), { most: 240 });
            if (state.phase !== "done" || took > (late > 1.5 ? 220 : 130)) stuck.push(`${over ? "keys" : "stick"}, ${late} s late, round ${round}: ${state.right} photos in ${took.toFixed(0)} s`);
          }
        }
      }
    }
    expect(stuck).toEqual([]);
  });

  it("counts what is in the frame a moment after the click, so that a little too soon is soon enough", () => {
    for (const thing of PHOTO_THINGS) {
      for (const [before, sees] of [[0, true], [4, true], [8, true], [24, false]] as const) {
        let s = over(thing.id, thing.x, thing.z + before, { outline: 1, tent: 2, patchwork: 3 }[thing.kind]);
        const events: PhotoFlightEvent[] = [];
        for (let i = 1; i < 90; i++) {
          const step = tickPhotoFlight(s, i / 60, i < 3 ? press : { ...press, hop: false });
          s = step.state;
          events.push(...step.events);
          // The shutter clicks at once, and the picture is there a moment later.
          if (i === 1) expect(of(events, "click")).toHaveLength(1);
          if (i === 1) expect(of(events, "snap")).toHaveLength(0);
          if (i === Math.round(PHOTO.open * 60) + 3) expect(s.shutter).toBeNull();
        }
        expect(of(events, "snap").length, `${thing.id}, ${before} m before it`).toBe(sees ? 1 : 0);
        // From so far off there is grass in the picture, or the next tent.
        expect(of(events, "nothing").length + of(events, "other").length).toBe(sees ? 0 : 1);
      }
    }
  });

  it("has a thing in the frame from near its middle: from five metres at least, however small it is, and from eight at most, however long", () => {
    for (const { id, x, z } of PHOTO_THINGS) {
      for (const [dx, dz] of [[1, 0], [0, 1], [-0.7, -0.7]]) {
        expect(inFrame(over(id, x + dx * 4.95, z + dz * 4.95))?.id, id).toBe(id);
        expect(inFrame(over(id, x + dx * 8.1, z + dz * 8.1)), id).toBeNull();
      }
    }
  });

  it("has just the thing in it that she is right over, however much the child is helped: no two are ever in the frame at once", () => {
    for (const { id: wanted } of PHOTO_THINGS) {
      for (const { id, x, z } of PHOTO_THINGS) {
        const helped = (dx: number, dz: number) => inFrame({ ...over(wanted, x + dx, z + dz), lit: true, missed: 9 })?.id;
        for (const [dx, dz] of [[0, 0], [4.9, 0], [-4.9, 0], [0, 4.9], [0, -4.9]]) expect(helped(dx, dz), `${id} instead of ${wanted}`).toBe(id);
        // Only the one that is asked for counts from further off then.
        for (const [dx, dz] of [[8.1, 0], [-8.1, 0], [0, 8.1], [0, -8.1]]) if (id !== wanted) expect(helped(dx, dz), `${id} instead of ${wanted}`).not.toBe(id);
      }
    }
  });

  it("says what is in the frame if it is another thing, and lights the right one after two of those", () => {
    for (const round of [1, 2, 3]) {
      const { state, events } = play(round, 33, mixesUp);
      expect(state.phase).toBe("done");
      expect(of(events, "other").length).toBeGreaterThanOrEqual(2 * state.photos.length - 1);
      let wanted: PhotoThingId = "heart";
      let tries = 0;
      for (const e of events) {
        if (e.type === "ask") [wanted, tries] = [e.thing, 0];
        if (e.type !== "other") continue;
        tries++;
        expect(e.wanted).toBe(wanted);
        expect(e.thing).not.toBe(wanted);
        expect(photoThing(e.thing).kind).toBe(photoThing(wanted).kind);
      }
      expect(tries).toBeLessThanOrEqual(2);
    }
  });

  it("keeps what the last picture shows, if that is another thing, till the shutter opens again", () => {
    const [heart, star] = [photoThing("heart"), photoThing("star")];
    let s: PhotoFlightState = { ...over("heart", star.x, star.z) };
    /** Holds her over a place for so many seconds, with the button pressed at the beginning or not. */
    const hold = (at: { x: number; z: number }, seconds: number, clicks: boolean) => {
      for (let t = 0; t < seconds; t += 1 / 60) {
        const held = { ...s, plane: { ...s.plane, x: at.x, z: at.z, idle: 0 } };
        s = tickPhotoFlight(held, s.time + 1 / 60, clicks && t < 0.05 ? press : null).state;
      }
    };
    expect(s.other).toBeNull();
    hold(star, 0.2, true);
    // While the shutter is open nobody knows what it will be.
    expect([s.shutter !== null, s.other]).toEqual([true, null]);
    hold(star, PHOTO.open, false);
    expect([s.shutter, s.other]).toEqual([null, "star"]);
    hold({ x: 20, z: 60 }, 3, false);
    expect(s.other).toBe("star");
    // Nothing but grass this time: there is no other thing to look at.
    hold({ x: 20, z: 60 }, 0.2, true);
    expect(s.other).toBeNull();
    hold({ x: 20, z: 60 }, 1, false);
    expect(s.other).toBeNull();
    hold(star, 1, true);
    expect(s.other).toBe("star");
    // And when it is the right one, that goes into the album.
    hold(heart, 1, true);
    expect([s.other, s.album]).toEqual([null, ["heart"]]);
  });

  it("takes a picture of nothing at all where there is nothing: no wrong answer, and every one of those makes the frame count for more", () => {
    let s = over("heart", 20, 60);
    const events: PhotoFlightEvent[] = [];
    for (let i = 1; i < 60; i++) {
      const step = tickPhotoFlight(s, i / 60, i < 3 ? press : null);
      s = step.state;
      events.push(...step.events);
    }
    expect(of(events, "nothing")).toHaveLength(1);
    expect(s.tries).toBe(0);
    expect(askedFor(s)!.thing).toBe("heart");
    // A little further off will do after each of them, and when the thing is lit, but never very far.
    const off = (metres: number, as: Partial<PhotoFlightState> = {}) => inFrame({ ...over("heart", HEART_BED.x, HEART_BED.z + metres), ...as })?.id ?? null;
    expect([off(4.9), off(5.3), off(6.1, { missed: 1 }), off(6.6, { missed: 1 }), off(7.3, { missed: 2 }), off(6.9, { lit: true }), off(7.2, { lit: true })]).toEqual(["heart", null, "heart", null, "heart", "heart", null]);
    expect([off(8.9, { missed: 50, lit: true }), off(9.2, { missed: 50, lit: true })]).toEqual(["heart", null]);
    // Whoever is always much too late with the button gets there all the same.
    let missed = 0;
    for (const round of [1, 2, 3]) {
      for (const seconds of [1.5, 1.8]) {
        const { state, events: told } = play(round, 8, late(seconds));
        expect(state.phase, `${round}`).toBe("done");
        const nothing = of(told, "nothing").length;
        expect(nothing, `${round}`).toBeLessThan(4 * state.photos.length);
        missed += nothing;
      }
    }
    expect(missed).toBeGreaterThan(3);
  });

  it("takes one picture for each press, however long the button is held", () => {
    let s = over("heart", 20, 60);
    let clicks = 0;
    for (let i = 1; i < 300; i++) {
      const step = tickPhotoFlight(s, i / 60, press);
      s = step.state;
      clicks += of(step.events, "click").length;
    }
    expect(clicks).toBe(1);
  });

  it("tells after every quiet while in which part of the sky to look, and lights the thing in the end", () => {
    const ways: Record<string, [number, number]> = { north: [0, -1], "north-east": [1, -1], east: [1, 0], "south-east": [1, 1], south: [0, 1], "south-west": [-1, 1], west: [-1, 0], "north-west": [-1, -1] };
    const seen = new Set<string>();
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      let glow = Infinity;
      const { events, state } = play(1, seed, (s) => pointAt(s.plane, { x: 12 * Math.sin(s.played * 0.9), z: 20 + 12 * Math.cos(s.played * 0.9) }), {
        most: 50,
        look: (s, told) => {
          for (const e of told) {
            if (e.type === "glow") glow = Math.min(glow, s.played);
            if (e.type !== "hint") continue;
            seen.add(e.way);
            const thing = photoThing(askedFor(s)!.thing);
            const [dx, dz] = [thing.x - s.plane.x, thing.z - s.plane.z];
            const [wx, wz] = ways[e.way];
            expect((dx * wx + dz * wz) / Math.hypot(dx, dz) / Math.hypot(wx, wz)).toBeGreaterThan(0.92);
          }
        },
      });
      expect(state.phase).toBe("play");
      expect(of(events, "hint").length).toBeGreaterThanOrEqual(2);
      expect(glow).toBeGreaterThan(12);
      expect(glow).toBeLessThan(23);
    }
    expect(seen.size).toBeGreaterThan(3);
  });

  it("flies herself there for a child who touches nothing, and takes the picture", () => {
    for (const round of [1, 2, 3]) {
      const { state, events, took } = play(round, 14, nobody);
      expect(state.phase).toBe("done");
      expect(of(events, "other")).toEqual([]);
      expect(of(events, "nothing")).toEqual([]);
      expect(took).toBeLessThan(200);
      // She takes it with the thing in the middle, goes straight on for a while, so that a child can take over, and on round when all are taken.
      let last = -Infinity;
      play(round, 14, nobody, {
        look: (s, told) => {
          for (const e of told) {
            if (e.type === "click") expect(Math.hypot(s.plane.x - photoTo(s).x, s.plane.z - photoTo(s).z)).toBeLessThan(3);
            if (e.type === "snap") last = s.played;
            if (e.type === "ask") expect(s.missed).toBe(0);
          }
          if (s.right === s.need && s.phase !== "done") expect(s.plane.led).toBe(true);
          else if (s.played - last < PHOTO.breath - 0.05) expect(s.plane.led).toBe(false);
        },
      });
    }
    // What came out empty is forgotten with the next photo.
    let s = play(1, 14, finds(), { look: () => undefined, most: 2 }).state;
    s = { ...s, phase: "rest", right: 1, missed: 3, since: s.played };
    for (let i = 1; s.phase === "rest"; i++) s = tickPhotoFlight(s, s.time + i / 100, null).state;
    expect(s.missed).toBe(0);
    // Whoever steers and does not press is not pressed for, but for a good while only.
    const steers: Child = (s) => pointAt(s.plane, photoTo(s));
    expect(of(play(2, 14, steers, { most: PHOTO.litTime + LOW.seeks - 0.5 }).events, "click")).toEqual([]);
    expect(play(2, 14, steers, { most: 120 }).state.phase).toBe("done");
  });

  it("is won with nothing but taps as well, on the right buttons or on any at all", () => {
    for (const round of [1, 2, 3]) {
      for (const [hold, every] of LITTLE_TAPS) {
        for (const child of [tapping(finds(true), hold, every, (s) => s.played), anyButton<PhotoFlightState>(hold, every, 7, (s) => s.played)]) {
          const { state, took } = play(round, 5, child, { fps: 30, most: 240 });
          expect(state.phase, `round ${round}, ${hold} of ${every}`).toBe("done");
          expect(took, `round ${round}, ${hold} of ${every}`).toBeLessThan(120);
        }
      }
    }
  });

  it("is won by whoever holds a button now and then, or one of them all the time: nothing is looked for for long", () => {
    const clock = (s: PhotoFlightState) => s.played;
    const children: [string, Child][] = [
      ...LITTLE_HOLDS.flatMap(([hold, every]): [string, Child][] => [
        [`the right buttons ${hold} of ${every}`, tapping(finds(true), hold, every, clock)],
        [`any button ${hold} of ${every}`, anyButton<PhotoFlightState>(hold, every, 7, clock)],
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
            if (!of(events, "snap").length) return;
            longest = Math.max(longest, s.played - last);
            last = s.played;
          },
        });
        if (state.phase !== "done" || took > 210 || longest > PHOTO.litTime + LOW.seeks + 20) wrong.push(`round ${round}, ${name}: ${state.phase} after ${took.toFixed(0)} s, ${longest.toFixed(0)} s for one photo`);
      }
    }
    expect(wrong).toEqual([]);
  });

  it("is the same from the same seed and at any number of pictures a second, and stands still while the game is paused", () => {
    expect(play(3, 5, finds())).toEqual(play(3, 5, finds()));
    expect(startPhotoFlight(1, 6, 0).photos).not.toEqual(startPhotoFlight(1, 5, 0).photos);
    for (const child of [finds(), nobody]) {
      const runs = [30, 45, 60, 90, 144].map((fps) => play(2, 9, child, { fps }));
      const took = runs.map((r) => r.took);
      expect(Math.max(...took) - Math.min(...took)).toBeLessThan(Math.max(...took) * 0.12);
      for (const r of runs) expect(of(r.events, "snap").map((e) => e.thing)).toEqual(of(runs[2].events, "snap").map((e) => e.thing));
    }
    const s = play(1, 5, finds(), { most: 5 }).state;
    expect(tickPhotoFlight(s, s.time, null)).toEqual({ state: s, events: [] });
    expect(tickPhotoFlight(s, s.time + 100, null).state.played - s.played).toBeLessThan(0.11);
  });
});
