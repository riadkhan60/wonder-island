/** What the screen shows for the games of Skylark Airfield: the plane's buttons on the ground and in the air, the button of the games flown low, what there is to pick from in the two played standing, and the card with what each friend asks. */
import { describe, expect, it } from "vitest";
import { createRng, pick, randInt } from "@/game/core/rng";
import { hoverFor } from "@/game/logic/actionInput";
import { activityWords } from "@/game/logic/actionWords";
import { pressActivity, roundCount, startActivity, tapActivity, tickActivity, type ActivityEvent, type ActivityGame, type AnyPress } from "@/game/logic/activities";
import { AIRFIELD_SKY, planeAtHome } from "@/game/logic/airfieldSite";
import { crewOf } from "@/game/logic/highLow";
import { levelHelp } from "@/game/logic/levelLoad";
import { PHOTO, askedFor, inFrame, photoThing, type PhotoThingId } from "@/game/logic/photoFlight";
import { asPlane, stepPlane, type Plane } from "@/game/logic/plane";
import { RING_RACE, courseOf, raceGlow, startRingRace } from "@/game/logic/ringRace";
import { postMark } from "@/game/logic/worldPost";
import { continent } from "@/game/world/airfield/continents";
import { AIRFIELD_GAMES, FUNFAIR_GAMES } from "@/game/world/types";
import { airfieldMove, flyRings, idle, keys as withKeys, steady } from "@/test/airfieldGames";
import { activityView, callCard, keyHints, padKind, padNow, taskCard, type KeyHint } from "./actionPad";
import { airfieldCall, airfieldGlow, airfieldPad, airfieldRace, airfieldTask, lowView, planeButtons, planeKeys } from "./airfieldPad";
import { NO_BUTTONS, type FairPad, type FairPick } from "./funfairPad";

type Of<K extends ActivityGame["id"]> = Extract<ActivityGame, { id: K }>;
const STANDING = ["landing", "balancing"] as const;
const LOW = ["drawing", "posting", "spotting"] as const;
type Airfield = (typeof AIRFIELD_GAMES)[number];

/** A game of a round, asked for already, with some of its state changed. */
function game<K extends Airfield>(id: K, round: number, change: Partial<Of<K>["state"]> = {}, seed = 5): Of<K> {
  const begun = startActivity(id, round, seed, 0);
  return { ...begun, state: { ...begun.state, ...(id === "zooming" ? {} : { said: true }), ...change } } as Of<K>;
}
const capitalised = (word: string) => word.charAt(0).toUpperCase() + word.slice(1);
const lit = <G extends ActivityGame>(g: G): G => ({ ...g, state: { ...g.state, lit: true } }) as G;
const REST = { steer: 0, throttle: 0, brake: 0, milo: { x: 0, z: 0 } };
const NONE = { up: false, down: false, left: false, right: false };
/** One picture on, with what a child who can do it does in it, or with nothing done. */
function step(g: ActivityGame, plays = true, seconds = 1 / 30): { game: ActivityGame; events: ActivityEvent[] } {
  const move = plays ? airfieldMove(g) : null;
  const { game: on, events } = tickActivity(g, g.state.time + seconds, { ...REST, ...(move && "hands" in move ? move.hands : {}) });
  if (!move || !("tap" in move)) return { game: on, events };
  const tapped = tapActivity(on, move.tap);
  return { game: tapped.game, events: [...events, ...tapped.events] };
}
/** Plays a round to its end and looks at every picture of it. */
function playOut(id: Airfield, round: number, seed: number, look: (g: ActivityGame, events: readonly ActivityEvent[]) => void): void {
  let g: ActivityGame = startActivity(id, round, seed, 0);
  for (let i = 0; i < 12_000 && g.state.phase !== "done"; i++) {
    const next = step(g);
    g = next.game;
    look(g, next.events);
  }
  expect(g.state.phase, `${id} ${round}`).toBe("done");
}
const pad = (g: ActivityGame): FairPad => airfieldPad(g)!;
const act = (g: ActivityGame, one: FairPick) => tapActivity(g, (one.does as { tap: number }).tap);

// ---------------------------------------------------------------------------
// Buttercup's own buttons
// ---------------------------------------------------------------------------

describe("the plane's buttons", () => {
  /** Holds keys down for a while, and flies or rolls her with them. */
  function hold(plane: Plane, down: readonly string[], seconds = 1): { plane: Plane; events: string[] } {
    const events: string[] = [];
    let p = plane;
    const now = { ...NONE, up: down.includes("↑"), down: down.includes("↓"), left: down.includes("←"), right: down.includes("→") };
    for (let t = 0; t < seconds; t += 1 / 60) {
      const next = stepPlane(p, hoverFor(now, { x: 0, y: 0 }, down.includes("Space")), 1 / 60, AIRFIELD_SKY);
      p = next.plane;
      events.push(...next.events.map((e) => e.type));
    }
    return { plane: p, events };
  }
  const flying = asPlane({ x: 0, y: 24, z: 30, yaw: 0, speed: 14, steer: 0, lift: 0, airborne: true, leftX: 0, leftZ: 0, held: 0, touching: false });
  const rolling = hold(planeAtHome(), ["↑"], 0.8).plane;

  it("are Go and Slow while she stands or rolls, and Up and Down in the air, where she can loop as well", () => {
    expect(planeButtons(false)).toEqual({ up: { word: "Go", name: "Go" }, down: { word: "Slow", name: "Slow down" }, loop: null });
    expect(planeButtons(true)).toEqual({ up: { word: "Up", name: "Fly up" }, down: { word: "Down", name: "Fly down" }, loop: { word: "Loop", name: "Loop the loop" } });
  });

  it("have a card of keys that says the same, with the way out that E is", () => {
    const card = (hints: readonly KeyHint[]) => hints.map((hint) => `${hint.keys.join(" ")}: ${hint.what}`);
    expect(card(planeKeys(false, null))).toEqual(["↑: Go", "↓: Slow, then back up", "← →: Turn"]);
    expect(card(planeKeys(true, null))).toEqual(["↑: Up", "↓: Down", "← →: Turn", "Space: Loop"]);
    expect(card(planeKeys(false, "kart-out"))).toEqual([...card(planeKeys(false, null)), "E: Hop out"]);
    expect(card(planeKeys(true, "kart-out"))).toEqual([...card(planeKeys(true, null)), "E: Jump out"]);
    // While E does something else from the seat, the prompt for that says so.
    expect(planeKeys(true, "music")).toEqual(planeKeys(true, null));
    expect(keyHints("zooming")).toEqual(planeKeys(true, null));
    // Whoever is handed a card may change it.
    planeKeys(true, null)[0].keys.push("W");
    expect(planeKeys(true, null)[0].keys).toEqual(["↑"]);
  });

  it("do what they say in the air", () => {
    const straight = hold(flying, []).plane;
    expect(hold(flying, ["↑"]).plane.y).toBeGreaterThan(straight.y + 2);
    expect(hold(flying, ["↓"]).plane.y).toBeLessThan(straight.y - 2);
    // She heads south: to her left is the east, to her right the west.
    expect(hold(flying, ["←"], 2).plane.x).toBeGreaterThan(straight.x + 2);
    expect(hold(flying, ["→"], 2).plane.x).toBeLessThan(straight.x - 2);
    expect(hold(flying, ["Space"], 0.2).events).toEqual(["loop"]);
  });

  it("do what they say on the ground, where nothing would come of Loop", () => {
    expect(rolling.airborne).toBe(false);
    expect(rolling.speed).toBeGreaterThan(2);
    const on = hold(rolling, [], 0.5).plane.speed;
    expect(hold(rolling, ["↑"], 0.5).plane.speed).toBeGreaterThan(on + 1);
    expect(hold(rolling, ["↓"], 0.5).plane.speed).toBeLessThan(on - 1);
    expect(hold(rolling, ["←"], 0.5).plane.yaw).not.toBeCloseTo(rolling.yaw, 1);
    expect(hold(rolling, ["Space"], 1).events).not.toContain("loop");
  });
});

// ---------------------------------------------------------------------------
// Amelia: Ring Race
// ---------------------------------------------------------------------------

describe("the Ring Race on the screen", () => {
  const race = (round: number, change: Partial<Of<"zooming">["state"]> = {}) => game("zooming", round, change);

  it("counts the laps and shows Milo's place among all eight who fly", () => {
    for (const round of [1, 2, 3]) {
      const laps = RING_RACE.laps[round - 1];
      const { length } = courseOf(round);
      const start = startRingRace(round, 5, 0);
      expect(airfieldRace(race(round))).toEqual({ lap: 1, laps, place: 1 + start.riders.filter((r) => r.ahead).length, karts: 8, home: false });
      // On the way up to the line it is the first lap already, and over the last line still the last.
      expect(airfieldRace(race(round, { progress: -12 }))).toMatchObject({ lap: 1 });
      expect(airfieldRace(race(round, { progress: length * 0.99 }))).toMatchObject({ lap: 1 });
      expect(airfieldRace(race(round, { progress: length * 1.01 }))).toMatchObject({ lap: 2 });
      expect(airfieldRace(race(round, { progress: length * laps + 5, phase: "finish", place: 3, homes: 3 }))).toEqual({ lap: laps, laps, place: 3, karts: 8, home: true });
    }
    for (const id of [...STANDING, ...LOW]) expect(airfieldRace(game(id, 1)), id).toBeNull();
    expect(activityView({ id: "zooming", round: 1, status: "playing", leaving: false, game: race(1) } as never, true)).toMatchObject({ race: { karts: 8, laps: 2 }, tally: null });
  });

  it("lights the button that takes her to the next ring, and keeps up on the card what Amelia has called, till he is past it", () => {
    const LINES = { up: "Up to the next ring!", down: "Down to the next ring!", left: "Turn left for the next ring!", right: "Turn right for the next ring!" };
    const seen = { card: 0, arrow: 0, plain: 0 };
    for (const [round, pilot] of [[1, withKeys], [2, withKeys], [3, steady]] as const) {
      let calls = 0;
      let cards = 0;
      let up = false;
      flyRings(round, 4, pilot, {
        look: (state, events) => {
          const g: ActivityGame = { id: "zooming", state };
          const glow = raceGlow(state) ?? undefined;
          expect(airfieldGlow(g)).toBe(glow);
          calls += events.filter((e) => e.type === "call").length;
          const card = airfieldCall(g);
          if (card && !up) cards++;
          up = card !== null;
          if (!card) return;
          seen.card++;
          // Only what has been called is on the card, and only while that ring is still in front of him.
          expect([state.phase, state.calling, state.called]).toEqual(["race", true, state.next]);
          expect(card.who).toBe("amelia");
          expect(card.arrow).toBe(glow ?? null);
          expect(card.word).toBe(glow ? LINES[glow] : "Straight on to the next ring!");
          expect(card.glow).toBe(glow !== undefined);
          if (glow) seen.arrow++;
          else seen.plain++;
        },
      });
      expect(calls, `${round}`).toBeGreaterThan(1);
      expect(cards, `${round}`).toBeLessThanOrEqual(calls);
      expect(cards, `${round}`).toBeGreaterThan(calls / 2);
    }
    expect(seen.card).toBeGreaterThan(200);
    expect(seen.arrow).toBeGreaterThan(20);
    expect(seen.plain).toBeGreaterThan(20);
    for (const id of [...STANDING, ...LOW]) expect([airfieldCall(game(id, 1)), airfieldGlow(game(id, 1))], id).toEqual([null, undefined]);
  }, 30000);

  it("says on the card what Amelia says, word for word, as she calls it", () => {
    let met = 0;
    flyRings(1, 9, idle, {
      most: 60,
      look: (state, events) => {
        for (const event of events) {
          if (event.type !== "call") continue;
          met++;
          const g: ActivityGame = { id: "zooming", state };
          expect(callCard(g, true)!.word).toBe(activityWords({ game: "zooming", event }, g)!.line);
        }
      },
    });
    expect(met).toBeGreaterThan(1);
  });

  it("is flown with a pad of its own", () => {
    expect(padKind("zooming")).toBe("plane");
    const view = activityView({ id: "zooming", round: 1, status: "playing", leaving: false, game: race(1) } as never, true);
    expect(padNow(view)).toBe("plane");
    expect(padNow({ ...view, status: "round-complete" })).toBeNull();
  });
});

// ---------------------------------------------------------------------------
// The three that are flown low over a map
// ---------------------------------------------------------------------------

describe("the games flown low", () => {
  const button = (g: ActivityGame) => lowView(g)!.button;

  it("have a stick and one big button, but for Marco's, where there is nothing but to fly", () => {
    for (const id of LOW) expect(padKind(id), id).toBe("low");
    for (const id of AIRFIELD_GAMES) expect(lowView(game(id, 1)) !== null, id).toBe((LOW as readonly string[]).includes(id));
    for (const id of FUNFAIR_GAMES) expect(lowView(startActivity(id, 1, 5, 0)), id).toBeNull();
    expect(button(game("drawing", 1))).toBeNull();
    expect(button(game("posting", 1))).toMatchObject({ word: "Let go!", name: "Let go of the parcel", icon: "parcel" });
    expect(button(game("spotting", 1))).toMatchObject({ word: "Click!", name: "Click! Take a photo", icon: "camera" });
  });

  it("have a card of keys that names the button as it is written, and no key that is not there", () => {
    const card = (id: Airfield) => keyHints(id).map((hint) => `${hint.keys.join(" ")}: ${hint.what}`);
    expect(card("drawing")).toEqual(["← ↑ ↓ →: Fly"]);
    expect(card("posting")).toEqual(["← ↑ ↓ →: Fly", "Space: Let go!"]);
    expect(card("spotting")).toEqual(["← ↑ ↓ →: Fly", "Space: Click!"]);
    for (const id of ["posting", "spotting"] as const) expect(keyHints(id).at(-1)!.what).toBe(button(game(id, 1))!.word);
  });

  it("go where the keys on the card point, as on a map", () => {
    for (const id of LOW) {
      const after = (down: Partial<typeof NONE>) => {
        let g: ActivityGame = game(id, 1);
        for (let i = 0; i < 45; i++) g = tickActivity(g, g.state.time + 1 / 30, { ...hoverFor({ ...NONE, ...down }, { x: 0, y: 0 }, false), milo: { x: 0, z: 0 } }).game;
        return (g as Of<(typeof LOW)[number]>).state.plane;
      };
      const [up, down, left, right] = [after({ up: true }), after({ down: true }), after({ left: true }), after({ right: true })];
      expect(up.z, id).toBeLessThan(down.z - 5);
      expect(left.x, id).toBeLessThan(right.x - 5);
    }
  });

  it("take the press of the button just when it is ready, all through a round", () => {
    for (const id of ["posting", "spotting"] as const) {
      for (const round of [1, 2, 3]) {
        const seen = { ready: 0, waits: 0 };
        playOut(id, round, 6, (g) => {
          const it = button(g);
          if (!it) return;
          const at = g.state.time + 1 / 30;
          const before = { ...g, state: { ...g.state, pressed: false } } as ActivityGame;
          const press = tickActivity(before, at, { ...REST, hop: true });
          const without = tickActivity(before, at, REST);
          const types = (events: readonly ActivityEvent[]) => events.map((e) => e.event.type).filter((type) => type === "drop" || type === "click").length;
          // By herself she lets go and clicks as well: what counts is whether the press adds one.
          if (types(without.events) > 0) return;
          // A turn that ends or begins in this very moment is neither here nor there.
          if (press.game.state.phase !== g.state.phase) return;
          expect(types(press.events) === 1, `${id} ${round} ${g.state.phase} ${at}`).toBe(it.ready);
          seen[it.ready ? "ready" : "waits"]++;
        });
        expect(seen.ready, `${id} ${round}`).toBeGreaterThan(50);
        expect(seen.waits, `${id} ${round}`).toBeGreaterThan(20);
      }
    }
  }, 30000);

  it("light the button only once help is wanted, and just while a press would be right", () => {
    /** Whether a parcel let go of now comes down on a lawn it is for, or the photo's thing is in the frame. */
    const right = (g: ActivityGame) =>
      g.id === "posting"
        ? g.state.falling === null && g.state.wanted.includes(postMark(g.state).lands as never)
        : g.id === "spotting" && g.state.shutter === null && inFrame(g.state)?.id === askedFor(g.state)!.thing;
    for (const id of ["posting", "spotting"] as const) {
      for (const round of [1, 2, 3]) {
        const seen = { glows: 0, dark: 0 };
        playOut(id, round, 3, (g) => {
          if (g.state.phase !== "play") return;
          const as = (change: object) => ({ ...g, state: { ...g.state, ...change } }) as ActivityGame;
          expect(button(as({ lit: false, reminded: 0 }))!.glow).toBe(false);
          const { played } = (g as Of<"posting"> | Of<"spotting">).state;
          expect(played).toBeGreaterThan(0);
          // Told again after a quiet while, a child is shown the moment too.
          for (const helped of [as({ lit: true }), as({ lit: false, since: 1, reminded: 2 })]) {
            expect(button(helped)!.glow, `${id} ${round}`).toBe(right(helped));
            seen[right(helped) ? "glows" : "dark"]++;
          }
        });
        expect(seen.glows, `${id} ${round}`).toBeGreaterThan(0);
        expect(seen.dark, `${id} ${round}`).toBeGreaterThan(100);
      }
    }
  }, 30000);

  it("have no button and no card once the round is over", () => {
    for (const id of LOW) {
      for (const phase of ["finish", "done"] as const) {
        expect(lowView(game(id, 1, { phase } as never)), `${id} ${phase}`).toMatchObject({ button: null, post: null, photo: null });
        expect(airfieldTask(game(id, 1, { phase } as never)), `${id} ${phase}`).toBeNull();
      }
    }
  });

  it("come with everything else into the view of the overlay", () => {
    for (const id of LOW) {
      const g = game(id, 1);
      const view = activityView({ id, round: 1, status: "playing", leaving: false, game: g } as never, true);
      expect(view.low, id).toEqual(lowView(g));
      expect(padNow(view), id).toBe("low");
      // Quinn's photos lie in an album, so there is no strip of ticks for them.
      expect(view.tally !== null, id).toBe(id !== "spotting");
    }
    expect(activityView({ id: "landing", round: 1, status: "playing", leaving: false, game: game("landing", 1) } as never, true).low).toBeUndefined();
  });
});

describe("Marco's card", () => {
  it("says where to start and what to count in, and then the last of the count, with the next to find", () => {
    const at = (round: number, next: number) => {
      const g = game("drawing", round);
      return { g, first: g.state.puffs[0].n, by: g.state.by, card: airfieldTask({ ...g, state: { ...g.state, next } })! };
    };
    for (const [round, word] of [[1, "twos"], [2, "threes"], [3, "fours"]] as const) {
      const { first, by, card } = at(round, 0);
      expect(card).toEqual({ who: "marco", words: `Count on in ${word}! Start at`, sum: `${first}`, way: false });
      expect(at(round, 1).card).toEqual({ who: "marco", words: `Count on in ${word}!`, sum: `${first}, ?`, way: false });
      expect(at(round, 2).card.sum).toBe(`${first}, ${first + by}, ?`);
      expect(at(round, 3).card.sum).toBe(`${first}, ${first + by}, ${first + 2 * by}, ?`);
      // It never grows longer than that.
      expect(at(round, 5).card.sum).toBe(`${first + 2 * by}, ${first + 3 * by}, ${first + 4 * by}, ?`);
    }
  });

  it("always asks for the number that comes next, all through a round, and goes with the picture", () => {
    for (const round of [1, 2, 3]) {
      let cards = 0;
      playOut("drawing", round, 8, (g) => {
        const card = airfieldTask(g);
        const { state } = g as Of<"drawing">;
        expect(card !== null).toBe(state.phase === "play" && state.said);
        if (!card) return;
        cards++;
        const numbers = card.sum!.match(/\d+/g)!.map(Number);
        const next = state.puffs.find((p) => p.step === state.next)!.n;
        expect(state.next === 0 ? numbers[0] : numbers.at(-1)! + state.by).toBe(next);
        expect(card.sum!.endsWith("?")).toBe(state.next > 0);
      });
      expect(cards).toBeGreaterThan(30);
    }
  }, 30000);
});

describe("Stefan's card", () => {
  const card = (g: ActivityGame) => lowView(g)!.post;

  it("names the lawn beside its shape, then only the animal, and at last two names and nothing else", () => {
    const [shape, animal, name] = [1, 2, 3].map((round) => ({ g: game("posting", round), card: card(game("posting", round))! }));
    const [first] = shape.g.state.wanted;
    expect(shape.card).toEqual({ who: "stefan", ask: "Find this shape!", clue: "shape", parcels: [{ id: first, label: continent(first).name, brought: false }] });
    const [home] = animal.g.state.wanted;
    expect(animal.card).toEqual({ who: "stefan", ask: "Where does it live?", clue: "animal", parcels: [{ id: home, label: capitalised(continent(home).animal), brought: false }] });
    expect(name.card).toEqual({ who: "stefan", ask: "Two parcels for", clue: "name", parcels: name.g.state.wanted.map((id) => ({ id, label: continent(id).name, brought: false })) });
    expect(name.card.parcels).toHaveLength(2);
  });

  it("does not tell in words where an animal lives before its parcel is there", () => {
    playOut("posting", 2, 12, (g) => {
      const it = card(g);
      if (!it) return;
      const [one] = it.parcels;
      const { name, animal } = continent(one.id);
      expect(one.label).toBe(one.brought ? name : capitalised(animal));
    });
  }, 30000);

  it("keeps up what the flight is for, with a tick on what has been brought, till the next one is asked for", () => {
    for (const round of [1, 2, 3]) {
      const flights: string[] = [];
      let ticks = 0;
      playOut("posting", round, 7, (g, events) => {
        const { state } = g as Of<"posting">;
        const it = card(g);
        for (const e of events) if (e.game === "posting" && e.event.type === "ask") flights.push([...e.event.wanted].sort().join());
        expect(it !== null).toBe(state.phase === "play" || state.phase === "rest");
        if (!it) return;
        // Always those of the flight that was asked for last, in its order.
        expect(it.parcels.map((p) => p.id).sort().join()).toBe(flights.at(-1));
        for (const { id, brought } of it.parcels) {
          expect(brought, id).toBe(!state.wanted.includes(id));
          if (brought) ticks++;
        }
        if (state.phase === "rest") expect(it.parcels.every((p) => p.brought)).toBe(true);
      });
      expect(flights).toHaveLength(game("posting", round).state.flights.length);
      expect(ticks).toBeGreaterThan(30);
    }
  }, 30000);

  it("is there only once he has asked", () => {
    expect(card(game("posting", 1, { said: false }))).toBeNull();
    expect(lowView(game("posting", 1, { said: false }))!.button).not.toBeNull();
  });
});

describe("Quinn's card", () => {
  const card = (g: ActivityGame) => lowView(g)!.photo;

  it("shows the photo to find, as it is turned", () => {
    const asks = ["Can you find it?", "Which tent is it?", "Which field is it?"];
    for (const round of [1, 2, 3]) {
      const g = game("spotting", round);
      const { thing, turned } = g.state.photos[0];
      expect(card(g)).toEqual({ who: "quinn", ask: asks[round - 1], thing, turned, taken: false, other: null });
      expect(turned === 0).toBe(round < 3);
    }
    expect(card(game("spotting", 1, { said: false }))).toBeNull();
  });

  it("turns the photo the right way round once it is taken, till the next is asked for", () => {
    for (const round of [1, 2, 3]) {
      const asked: PhotoThingId[] = [];
      let taken = 0;
      playOut("spotting", round, 9, (g, events) => {
        const { state } = g as Of<"spotting">;
        for (const e of events) if (e.game === "spotting" && e.event.type === "ask") asked.push(e.event.thing);
        const it = card(g);
        expect(it !== null).toBe(state.phase === "play" || state.phase === "rest");
        if (!it) return;
        expect(it.thing).toBe(asked.at(-1));
        expect(it.taken).toBe(state.phase === "rest");
        expect(it.turned).toBe(it.taken ? 0 : askedFor(state)!.turned);
        if (it.taken) taken++;
      });
      expect(asked).toHaveLength(game("spotting", round).state.need);
      expect(taken).toBeGreaterThan(30);
    }
  }, 30000);

  it("lays every photo in the album as it is taken, and leaves the album there when it is full", () => {
    for (const round of [1, 2, 3]) {
      const { state } = game("spotting", round);
      const album = (g: ActivityGame) => lowView(g)!.album;
      expect(album(startActivity("spotting", round, 5, 0))).toEqual({ photos: [], room: state.need });
      let last: ActivityGame | null = null;
      playOut("spotting", round, 9, (g) => {
        last = g;
        expect(album(g)).toEqual({ photos: (g as Of<"spotting">).state.album, room: state.need });
      });
      // All of them, each in the place where it was asked for.
      expect(album(last!)!.photos).toEqual((last! as Of<"spotting">).state.photos.map(({ thing }) => thing));
      expect(album(last!)!.photos).toHaveLength(state.need);
    }
    for (const id of ["drawing", "posting"] as const) expect(lowView(game(id, 1))!.album, id).toBeNull();
  }, 30000);

  it("shows what a picture came out as beside the one asked for, for a while, if that is another thing", () => {
    const g = game("spotting", 1);
    const { photos } = g.state;
    const other = photos[1].thing;
    const { x, z } = photoThing(other);
    let on: ActivityGame = { ...g, state: { ...g.state, plane: { ...g.state.plane, x, z, idle: 0 } } };
    const past = (seconds: number, hop = false) => {
      for (let t = 0; t < seconds; t += 1 / 30) {
        const { state } = on as Of<"spotting">;
        // Held over the place, so that nothing else gets into the frame.
        on = tickActivity({ ...on, state: { ...state, plane: { ...state.plane, x, z, idle: 0 } } } as ActivityGame, state.time + 1 / 30, { ...REST, hop }).game;
      }
    };
    past(0.2, true);
    expect(card(on)!.other).toBeNull();
    past(PHOTO.open);
    expect(card(on)).toMatchObject({ thing: photos[0].thing, taken: false, other });
    past(PHOTO.looks - 1);
    expect(card(on)!.other).toBe(other);
    past(1.5);
    expect(card(on)!.other).toBeNull();
  });
});

// ---------------------------------------------------------------------------
// The two that are played standing
// ---------------------------------------------------------------------------

/** What each key of a keyboard presses in the games played standing. */
const KEYS: Readonly<Record<string, AnyPress>> = { "←": "left", "→": "right", "↑": "up", "↓": "down", Space: "go" };

/** Plays a game by any buttons and keys at all, with a look at it before each of them. */
function wander(id: (typeof STANDING)[number], round: number, seed: number, look: (g: ActivityGame) => void, moves = 60) {
  const rng = createRng(seed);
  let g: ActivityGame = startActivity(id, round, seed, 0);
  for (let i = 0; i < moves; i++) {
    for (let k = randInt(rng, 1, 14); k > 0; k--) g = step(g, false, 0.1).game;
    look(g);
    const p = airfieldPad(g);
    if (!p) continue;
    const right = rng() < 0.35 ? airfieldMove(g) : null;
    if (right && "tap" in right) g = tapActivity(g, right.tap).game;
    else if (rng() < 0.4) g = pressActivity(g, KEYS[pick(rng, Object.keys(KEYS))]).game;
    else g = act(g, pick(rng, p.picks)).game;
  }
}

describe("the buttons of the two played standing", () => {
  it("are there for those two and no other, and go once the round is over", () => {
    for (const id of AIRFIELD_GAMES) expect(airfieldPad(game(id, 1)) !== null, id).toBe((STANDING as readonly string[]).includes(id));
    for (const id of FUNFAIR_GAMES) expect(airfieldPad(startActivity(id, 1, 5, 0)), id).toBeNull();
    for (const id of STANDING) {
      expect(padKind(id)).toBe("fair");
      expect(keyHints(id)).toEqual([]);
      const view = activityView({ id, round: 1, status: "playing", leaving: false, game: game(id, 1) } as never, true);
      expect(view.fair).toEqual(airfieldPad(game(id, 1)));
      for (const phase of ["finish", "done"] as const) expect(airfieldPad(game(id, 2, { phase } as never)), `${id} ${phase}`).toBeNull();
      // They stay, and wait, while a turn's cheer is heard.
      const resting = pad(lit(game(id, 2, { phase: "rest" } as never)));
      expect(resting.picks.length, id).toBeGreaterThan(3);
      for (const one of resting.picks) expect([one.ready, one.glow, one.picked], `${id} ${one.name}`).toEqual([false, false, false]);
    }
  });

  it("are ready just when their game would take the press, all through a round", () => {
    for (const id of STANDING) {
      for (const round of [1, 2, 3]) {
        const seen = { ready: 0, waits: 0 };
        wander(id, round, 11 * round + 3, (g) => {
          for (const one of airfieldPad(g)?.picks ?? []) {
            expect(act(g, one).events.length > 0, `${id} ${round} ${g.state.phase} ${one.name}`).toBe(one.ready);
            seen[one.ready ? "ready" : "waits"]++;
          }
        });
        expect(seen.ready, `${id} ${round}`).toBeGreaterThan(10);
        expect(seen.waits, `${id} ${round}`).toBeGreaterThan(5);
      }
    }
  }, 30000);

  it("have a card of keys that names no key that does nothing", () => {
    for (const id of STANDING) {
      for (const round of [1, 2, 3]) {
        const [named, worked] = [new Set<string>(), new Set<string>()];
        const look = (g: ActivityGame) => {
          const p = airfieldPad(g);
          if (!p?.picks.some((one) => one.ready)) return;
          for (const hint of p.hints) {
            for (const key of hint.keys) {
              named.add(key);
              const after = pressActivity(g, KEYS[key]);
              if (after.events.length > 0 || JSON.stringify(after.game) !== JSON.stringify(g)) worked.add(key);
            }
          }
          expect(p.hints.map((hint) => hint.keys)).toEqual([["←", "→"], ["Space"]]);
          // Space is a press on the one that is picked out.
          expect(pressActivity(g, "go")).toEqual(act(g, p.picks.find((one) => one.picked)!));
          expect(p.picks.filter((one) => one.picked)).toHaveLength(1);
        };
        for (const more of [1, 2]) wander(id, round, 7 * round + more, look);
        expect([...worked].sort(), `${id} ${round}`).toEqual([...named].sort());
      }
    }
  }, 30000);

  it("light just the right one once help is wanted, and lead to the end of a turn by it; nothing lights before", () => {
    for (const id of STANDING) {
      for (const round of [1, 2, 3]) {
        for (const seed of [3, 8, 21]) {
          let g: ActivityGame = startActivity(id, round, seed, 0);
          let pressed = 0;
          for (let i = 0; roundCount(g)!.done < 1 && i < 2000; i++) {
            g = step(g, false, 0.1).game;
            if (g.state.phase !== "play") continue;
            expect(pad({ ...g, state: { ...g.state, lit: false } } as ActivityGame).picks.some((one) => one.glow)).toBe(false);
            const helped = lit(g);
            const glowing = pad(helped).picks.filter((one) => one.glow);
            expect(glowing, `${id} ${round}`).toHaveLength(1);
            const next = act(helped, glowing[0]);
            expect(next.events.map((e) => e.event.type), `${id} ${round}`).not.toContain(id === "landing" ? "other" : "tips");
            pressed++;
            g = { ...next.game, state: { ...next.game.state, lit: false } } as ActivityGame;
          }
          expect(roundCount(g)!.done, `${id} ${round} ${seed}`).toBe(1);
          expect(pressed).toBe(id === "balancing" && round === 3 ? 2 : 1);
        }
      }
    }
  }, 30000);

  it("have names a screen reader can say, no two alike", () => {
    for (const id of STANDING) {
      for (const round of [1, 2, 3]) {
        wander(id, round, 5, (g) => {
          const picks = airfieldPad(g)?.picks ?? [];
          for (const one of picks) expect(one.name).toMatch(/^[A-Z0-9]/);
          expect(new Set(picks.map((one) => one.name)).size, picks.map((one) => one.name).join()).toBe(picks.length);
          expect(new Set(picks.map((one) => one.key)).size).toBe(picks.length);
        }, 25);
      }
    }
  });
});

describe("Yasmin's planes", () => {
  const five = [300, 900, 200, 1000, 700].map((n) => ({ n, shown: true, landed: false }));

  it("are called by their numbers, in the order they wait in, and one that is down keeps its place", () => {
    const g = game("landing", 1, { planes: five.map((p, i) => ({ ...p, landed: i === 2 })), pick: 1 });
    const { picks } = pad(g);
    expect(picks.map((one) => one.look)).toEqual(five.map(({ n }, i) => ({ kind: "plane", number: n, pilot: crewOf(g.state)[i] })));
    expect(picks.map((one) => one.does)).toEqual(five.map((_, tap) => ({ tap })));
    expect(picks.map((one) => one.name)).toEqual(["Call 300", "Call 900", "200 is down", "Call 1000", "Call 700"]);
    expect(picks.map((one) => [one.laid, one.ready, one.picked])).toEqual([[false, true, false], [false, true, true], [true, false, false], [false, true, false], [false, true, false]]);
  });

  it("show the planes that are to be seen in the sky, and a cloud for each that waits in one", () => {
    for (const round of [1, 2, 3]) {
      playOut("landing", round, 4, (g) => {
        const { state } = g as Of<"landing">;
        const { picks } = airfieldPad(g) ?? NO_BUTTONS;
        picks.forEach(({ look }, i) => {
          const { shown, landed } = state.planes[i];
          expect(look).toMatchObject({ kind: "plane", pilot: shown || landed ? crewOf(state)[i] : null });
        });
      });
    }
    // In the second round they all wait in the clouds at first.
    expect(pad(game("landing", 2)).picks.map(({ look }) => look.kind === "plane" && look.pilot)).toEqual([null, null, null, null, null]);
  }, 30000);

  it("are asked for on the card by the very words she asks with", () => {
    const card = (round: number, rule: Of<"landing">["state"]["rule"]) => airfieldTask(game("landing", round, { rule }));
    expect(card(1, { kind: "lowest" })).toEqual({ who: "yasmin", words: "Call the lowest one!", sum: null, way: false });
    expect(card(2, { kind: "highest" })).toEqual({ who: "yasmin", words: "Call the highest one!", sum: null, way: false });
    expect(card(3, { kind: "between", low: 410, high: 560 })).toEqual({ who: "yasmin", words: "Which belongs between", sum: "410 and 560?", way: false });
    for (const [round, end] of [[1, "Call the lowest one!"], [2, "Call the highest one!"]] as const) {
      const g = startActivity("landing", round, 5, 0);
      const [asked] = tickActivity(g, 0.1, REST).events;
      expect(activityWords(asked, g)!.line.endsWith(end)).toBe(true);
    }
    const g = game("landing", 3, { rule: { kind: "between", low: 410, high: 560 } });
    const line = activityWords({ game: "landing", event: { type: "ask", rule: g.state.rule, waiting: 4, first: true } }, g)!.line;
    const task = airfieldTask(g)!;
    expect(line.endsWith(`${task.words} ${task.sum}`)).toBe(true);
  });
});

describe("Rufus's holds", () => {
  const holds = (g: ActivityGame) => pad(g).picks;

  it("have the numbers they have in the plane, from the left as they lie in her: the further out the more", () => {
    expect(holds(game("balancing", 1, { side: "tail" })).map((one) => one.look)).toEqual([1, 2, 3, 4].map((step) => ({ kind: "hold", step, crates: 0 })));
    expect(holds(game("balancing", 1, { side: "nose" })).map((one) => one.look)).toEqual([4, 3, 2, 1].map((step) => ({ kind: "hold", step, crates: 0 })));
    expect(holds(game("balancing", 1)).map((one) => one.does)).toEqual([0, 1, 2, 3].map((tap) => ({ tap })));
  });

  it("show the crates that stand in them, and say what a press does with one", () => {
    const at = (ours: number[], crates = 2, theirs = [4]) => holds(game("balancing", 3, { side: "tail", ours, crates, theirs }));
    expect(at([]).map((one) => one.name)).toEqual([1, 2, 3, 4].map((n) => `Put a crate in hold ${n}`));
    expect(at([2]).map((one) => one.look)).toEqual([1, 2, 3, 4].map((step) => ({ kind: "hold", step, crates: step === 2 ? 1 : 0 })));
    expect(at([2, 2]).map((one) => (one.look.kind === "hold" ? one.look.crates : null))).toEqual([0, 2, 0, 0]);
    // With one crate, and that in a hold: from there it comes out, and to the others it moves.
    expect(at([3], 1, [2]).map((one) => one.name)).toEqual(["Move a crate to hold 1", "Move a crate to hold 2", "Take a crate out of hold 3", "Move a crate to hold 4"]);
    const space = (g: ActivityGame) => pad(g).hints.find((hint) => hint.keys.includes("Space"))!.what;
    expect(space(game("balancing", 1, { side: "tail", pick: 0 }))).toBe("Put it in");
    expect(space(game("balancing", 1, { side: "tail", theirs: [2], ours: [3], pick: 2 }))).toBe("Take it out");
    expect(space(game("balancing", 1, { side: "tail", theirs: [2], ours: [3], pick: 0 }))).toBe("Move it here");
  });

  it("say of every hold what a press then does, however the crates lie", () => {
    const does = { put: /^Put a crate in hold \d$/, move: /^Move a crate to hold \d$/, take: /^Take a crate out of hold \d$/ };
    const seen = { put: 0, move: 0, take: 0 };
    for (const round of [1, 2, 3]) {
      wander("balancing", round, 40 + round, (g) => {
        if (g.state.phase !== "play") return;
        for (const one of holds(g)) {
          const type = act(g, one).events[0].event.type as keyof typeof does;
          expect(one.name).toMatch(does[type]);
          seen[type]++;
        }
      });
    }
    for (const [type, count] of Object.entries(seen)) expect(count, type).toBeGreaterThan(5);
  });

  it("light the hold that is right, for either end of her", () => {
    for (const side of ["nose", "tail"] as const) {
      const g = lit(game("balancing", 1, { side, theirs: [3], ours: [] }));
      expect(holds(g).findIndex((one) => one.glow)).toBe(levelHelp(g.state)!.hold);
      expect(holds(g).find((one) => one.glow)!.look).toMatchObject({ step: 3 });
    }
  });

  it("have the place of his crates on the card, and how many Milo has where there are two", () => {
    const card = (theirs: number[], crates = 1) => airfieldTask(game("balancing", 2, { theirs, crates }));
    expect(card([3])).toEqual({ who: "rufus", words: "Mine is at", sum: "3", way: false });
    expect(card([1, 3])).toEqual({ who: "rufus", words: "Mine are at", sum: "1 and 3", way: false });
    // However they were put in, the lower number is said first.
    expect(card([3, 1])!.sum).toBe("1 and 3");
    expect(card([2, 2])).toEqual({ who: "rufus", words: "Mine are both at", sum: "2", way: false });
    expect(card([4], 2)).toEqual({ who: "rufus", words: "You have two! Mine is at", sum: "4", way: false });
  });
});

describe("where the buttons of the holds stand", () => {
  it("is under Milo's end of the plane: her nose is at the left, and her tail at the right", () => {
    expect(pad(game("balancing", 1, { side: "nose" })).half).toBe("left");
    expect(pad(game("balancing", 1, { side: "tail" })).half).toBe("right");
    expect(pad(game("landing", 1)).half).toBeUndefined();
  });
});

describe("what the friends ask, kept up on a card", () => {
  it("is there from the asking to the end of the round, for the three with a plain card, and says who asks", () => {
    const plain = ["drawing", "landing", "balancing"] as const;
    for (const id of plain) {
      for (const round of [1, 2, 3]) {
        expect(airfieldTask(game(id, round, { said: false } as never)), id).toBeNull();
        expect(taskCard(game(id, round)), id).toEqual(airfieldTask(game(id, round)));
        for (const phase of ["finish", "done"] as const) expect(airfieldTask(game(id, round, { phase } as never)), `${id} ${phase}`).toBeNull();
      }
    }
    for (const id of STANDING) expect(airfieldTask(game(id, 1, { phase: "rest" } as never)), id).not.toBeNull();
    expect(plain.map((id) => airfieldTask(game(id, 1))!.who)).toEqual(["marco", "yasmin", "rufus"]);
    for (const id of ["zooming", "posting", "spotting"] as const) expect(airfieldTask(game(id, 1)), id).toBeNull();
    for (const id of FUNFAIR_GAMES) expect(airfieldTask(startActivity(id, 1, 5, 0)), id).toBeNull();
  });

  it("is short: two lines on the smallest phone", () => {
    for (const id of ["drawing", "landing", "balancing"] as const) {
      for (const round of [1, 2, 3]) {
        for (let seed = 0; seed < 40; seed++) {
          const card = airfieldTask(game(id, round, {}, seed))!;
          expect(card.words!.length, card.words!).toBeLessThanOrEqual(34);
          expect(`${card.words} ${card.sum}`).not.toMatch(/undefined|NaN|Infinity/);
        }
      }
    }
  });
});
