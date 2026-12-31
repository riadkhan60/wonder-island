/** What the screen shows for the games of Lantern Fair: the buttons of the five played standing, what is asked, and the race's laps, places and calls. */
import { describe, expect, it } from "vitest";
import { createRng, pick, randInt } from "@/game/core/rng";
import { activityWords } from "@/game/logic/actionWords";
import { answerActivity, pressActivity, roundCount, startActivity, tapActivity, tickActivity, type ActivityGame, type AnyPress } from "@/game/logic/activities";
import { wheelAnswer } from "@/game/logic/bigWheel";
import { MARBLE_COURSE } from "@/game/logic/fairSite";
import { PEGS } from "@/game/logic/hoopToss";
import { WHOLE } from "@/game/logic/stageShapes";
import { FROM_TRAY, pressStage, stageHelp } from "@/game/logic/stageTiles";
import { FUNFAIR_GAMES, GARDEN_GAMES } from "@/game/world/types";
import { HOLD_GO, fairMove } from "@/test/fairGames";
import { activityView, keyHints, padKind, padNow } from "./actionPad";
import { fairCall, fairPad, fairPedal, fairRace, fairTask, type FairAct, type FairDoes, type FairPad } from "./funfairPad";

type Of<K extends ActivityGame["id"]> = Extract<ActivityGame, { id: K }>;
const STANDING = ["coasting", "putting", "tossing", "wheeling", "tiling"] as const;
type Standing = (typeof STANDING)[number];

/** A game of a round, asked for already, with some of its state changed. */
function game<K extends Standing | "marbling">(id: K, round: number, change: Partial<Of<K>["state"]> = {}, seed = 5): Of<K> {
  const begun = startActivity(id, round, seed, 0);
  return { ...begun, state: { ...begun.state, ...(id === "marbling" ? {} : { said: true }), ...change } } as Of<K>;
}
const lit = (g: ActivityGame): ActivityGame => ({ ...g, state: { ...g.state, lit: true } }) as ActivityGame;
const pad = (g: ActivityGame): FairPad => fairPad(g)!;
interface Pressed {
  id: string;
  name: string;
  does: FairDoes;
  glow: boolean;
  ready: boolean;
}
/** Everything there is to press, in the order it is laid out. */
const all = (p: FairPad): Pressed[] => [
  ...p.picks.map(({ key, name, does, glow, ready }) => ({ id: key, name, does, glow, ready })),
  ...[...p.steppers.flatMap((s) => [s.less, s.more]), p.undo, p.go].filter((a): a is FairAct => a !== null).map(({ word, name, does, glow, ready }) => ({ id: `${word}:${name}`, name, does, glow, ready })),
];
const act = (g: ActivityGame, does: FairDoes) => ("answer" in does ? answerActivity(g, does.answer) : "tap" in does ? tapActivity(g, does.tap) : pressActivity(g, does.press));
/** What each key of a keyboard presses in the fair's games. */
const KEYS: Readonly<Record<string, AnyPress>> = { "←": "left", "→": "right", "↑": "up", "↓": "down", Space: "go", Z: "turn", X: "next" };

/** Plays a game by any buttons at all that are on the screen, and by any keys, with a look at it before each of them. */
function wander(id: Standing, round: number, seed: number, look: (g: ActivityGame) => void, moves = 60) {
  const rng = createRng(seed);
  let g: ActivityGame = startActivity(id, round, seed, 0);
  let now = 0;
  for (let i = 0; i < moves; i++) {
    for (let k = randInt(rng, 1, 14); k > 0; k--) g = tickActivity(g, (now += 0.1), { ...HOLD_GO, stick: { x: 0, y: 0 } } as never).game;
    look(g);
    const p = fairPad(g);
    if (!p) continue;
    // Now and then what is right, so that turns are done too.
    const right = rng() < 0.35 ? fairMove(g) : null;
    if (right) g = ("tap" in right ? tapActivity(g, right.tap) : pressActivity(g, right.press)).game;
    else if (rng() < 0.4) g = pressActivity(g, KEYS[pick(rng, Object.keys(KEYS))]).game;
    else g = act(g, pick(rng, all(p)).does).game;
  }
}

describe("the buttons of the fair's games", () => {
  it("are there for the five that are played standing, and for no other", () => {
    for (const id of FUNFAIR_GAMES) expect(fairPad(startActivity(id, 1, 5, 0)) !== null, id).toBe(id !== "marbling");
    for (const id of GARDEN_GAMES) expect(fairPad(startActivity(id, 1, 5, 0)), id).toBeNull();
    for (const id of STANDING) expect(padKind(id)).toBe("fair");
  });

  it("are ready just when their game would take the press, all through a round", () => {
    for (const id of STANDING) {
      for (const round of [1, 2, 3]) {
        let [ready, waiting] = [0, 0];
        wander(id, round, 11 * round + 3, (g) => {
          const p = fairPad(g);
          if (!p) return;
          for (const button of all(p)) {
            const { events } = act(g, button.does);
            expect(events.length > 0, `${id} ${round} ${g.state.phase} ${button.id}`).toBe(button.ready);
            if (button.ready) ready++;
            else waiting++;
          }
        });
        expect(ready, `${id} ${round}`).toBeGreaterThan(10);
        // On the stage nothing is on its way that would have to be waited for.
        if (id !== "tiling") expect(waiting, `${id} ${round}`).toBeGreaterThan(5);
      }
    }
  }, 30000);

  it("say which key does the same, and the card of keys names no key that does nothing", () => {
    for (const id of STANDING) {
      for (const round of [1, 2, 3]) {
        const [named, worked] = [new Set<string>(), new Set<string>()];
        const look = (g: ActivityGame) => {
          const p = fairPad(g);
          if (!p) return;
          for (const button of [...p.steppers.flatMap((s) => [s.less, s.more]), p.undo, p.go]) {
            if (!button?.key) continue;
            expect(act(g, { press: KEYS[button.key] }), `${id} ${round} ${button.name}`).toEqual(act(g, button.does));
          }
          if (!all(p).some((button) => button.ready)) return;
          const card = p.hints.flatMap((hint) => hint.keys.map((key) => ({ key, line: `${key} ${hint.what}` })));
          for (const { key, line } of card) {
            named.add(line);
            const after = act(g, { press: KEYS[key] });
            if (after.events.length > 0 || JSON.stringify(after.game) !== JSON.stringify(g)) worked.add(line);
          }
          // Each key once, on a button or on the card.
          const buttons = [...p.steppers.flatMap((s) => [s.less, s.more]), p.undo, p.go].flatMap((b) => (b?.key ? [b.key] : []));
          const keys = [...card.map(({ key }) => key), ...buttons];
          expect(new Set(keys).size, `${id} ${round}`).toBe(keys.length);
          expect(keys, `${id} ${round}`).toContain("Space");
        };
        for (const more of [1, 2]) wander(id, round, 7 * round + more, look);
        // At either end of a row one arrow has nowhere to go; everywhere else it has.
        expect([...worked].sort(), `${id} ${round}`).toEqual([...named].sort());
      }
    }
  }, 30000);

  it("light just one at a time once help is wanted, and the lit ones lead to the end of a turn with nothing pressed in vain", () => {
    for (const id of STANDING) {
      for (const round of [1, 2, 3]) {
        for (const seed of [3, 8, 21]) {
          let g: ActivityGame = startActivity(id, round, seed, 0);
          let pressed = 0;
          for (let now = 0.1; roundCount(g)!.done < 1 && now < 200; now += 0.1) {
            g = tickActivity(g, now, HOLD_GO as never).game;
            const p = pad(lit(g));
            const glowing = all(p).filter((button) => button.glow);
            const move = fairMove(g);
            if (!move) {
              expect(glowing, `${id} ${round}`).toEqual([]);
              continue;
            }
            expect(glowing.length, `${id} ${round}`).toBeLessThanOrEqual(1);
            // What is lifted, carried and laid by a touch in the world lights up there, and not on a button.
            const step = glowing[0] ? act(lit(g), glowing[0].does) : "tap" in move ? tapActivity(lit(g), move.tap) : pressActivity(lit(g), move.press);
            if (!glowing[0]) expect(["coasting", "tiling"], `${id} ${round}`).toContain(id);
            expect(step.events.map((e) => e.event.type), `${id} ${round}`).not.toContain("nudge");
            if (glowing[0]) pressed++;
            g = { ...step.game, state: { ...step.game.state, lit: false } } as ActivityGame;
          }
          expect(roundCount(g)!.done, `${id} ${round} ${seed}`).toBe(1);
          expect(pressed, `${id} ${round}`).toBeGreaterThan(0);
        }
      }
    }
  }, 30000);

  it("light nothing before that, but for what alone can be pressed while a child is told so", () => {
    const glows = (g: ActivityGame) => all(pad(g)).filter((button) => button.glow).map((button) => button.name);
    for (const id of STANDING) {
      for (const round of [1, 2, 3]) {
        expect(glows(game(id, round)), `${id} ${round}`).toEqual([]);
        expect(glows(game(id, round, { played: 12, reminded: 11 } as never)), `${id} ${round}`).toEqual([]);
      }
    }
    const told = { played: 12, reminded: 11 };
    expect(glows(game("tossing", 1, { total: 7, over: [5, 5], ...told }))).toEqual(["Take one hoop back"]);
    expect(glows(game("tossing", 1, { total: 7, over: [5, 5] }))).toEqual([]);
    expect(glows(game("tossing", 2, { total: 20, over: [5, 5, 5], ...told }))).toEqual(["Take one hoop back"]);
    // A child who goes on tossing is shown it at once, and until one is taken back.
    const refused = act(game("tossing", 1, { total: 7, over: [5, 5] }), { tap: 0 }).game;
    expect(glows(refused)).toEqual(["Take one hoop back"]);
    expect(glows(act(refused, { tap: 2 }).game)).toEqual(["Take one hoop back"]);
    expect(glows(act(refused, { press: "down" }).game)).toEqual([]);
    // The hills stand as they should: there is only the car to send.
    expect(glows(game("coasting", 1, { hills: [7, 3, 1], ...told }))).toEqual(["Send the car"]);
    expect(glows(game("coasting", 1, { hills: [7, 3, 1] }))).toEqual([]);
    expect(glows(game("coasting", 1, { hills: [7, 3, 1], held: true, pick: 2, ...told }))).toEqual([]);
  });

  it("have names a screen reader can say, no two alike", () => {
    for (const id of STANDING) {
      for (const round of [1, 2, 3]) {
        wander(id, round, 5, (g) => {
          const p = fairPad(g);
          if (!p) return;
          const names = all(p).map((button) => button.name);
          expect(new Set(names).size, `${id} ${round} ${names}`).toBe(names.length);
          for (const name of names) expect(name).toMatch(/^[A-Z0-9]/);
          // What is written on a button is the beginning of its name, or in it, so that it can be asked for by either.
          for (const button of [p.undo, p.go]) if (button) for (const word of button.word.toLowerCase().split(" ")) expect(button.name.toLowerCase()).toContain(word);
          const keys = p.picks.map((one) => one.key);
          expect(new Set(keys).size).toBe(keys.length);
        }, 20);
      }
    }
  });

  it("go once the round is over, but for the way off the car Milo rides", () => {
    for (const id of STANDING) {
      for (const phase of ["finish", "done"] as const) expect(fairPad(game(id, 2, { phase } as never)), `${id} ${phase}`).toBeNull();
      // They stay, and wait, while a turn's cheer is heard.
      const resting = pad(game(id, 2, { phase: "rest" } as never));
      expect(all(resting).length, id).toBeGreaterThan(0);
      for (const button of all(resting)) expect([button.ready, button.glow], `${id} ${button.name}`).toEqual([false, false]);
    }
    const riding = pad(game("coasting", 1, { phase: "finish", riding: true }));
    expect(all(riding).map((button) => [button.name, button.ready])).toEqual([["Hop off the car", true]]);
    expect(act(game("coasting", 1, { phase: "finish", riding: true }), riding.go!.does).events.map((e) => e.event.type)).toEqual(["off"]);
  });
});

describe("Posy's coaster", () => {
  it("is sent by the big button, which puts a hill down while one is held", () => {
    const standing = pad(game("coasting", 1));
    expect([standing.picks, standing.steppers, standing.undo]).toEqual([[], [], null]);
    expect(standing.go).toMatchObject({ word: "Send", name: "Send the car", key: "Space" });
    // With a hill picked out by the keys Space lifts it; the button still sends the car.
    expect(pad(game("coasting", 1, { pick: 2 })).go).toMatchObject({ word: "Send", key: null });
    const held = pad(game("coasting", 2, { pick: 2, held: true }));
    expect(held.go).toMatchObject({ word: "Put down", key: "Space" });
    expect(act(game("coasting", 2, { pick: 2, held: true }), held.go!.does).events.map((e) => e.event.type)).toEqual(["drop"]);
  });

  it("starts higher or lower in the last round, with the height written between the two", () => {
    const { steppers } = pad(game("coasting", 3, { start: 8 }));
    expect(steppers.map((s) => [s.what, s.value, s.less.name, s.more.name])).toEqual([["Start", "8", "Start lower", "Start higher"]]);
    for (const [round, lighter] of [[1, 0], [2, 0], [3, 1]] as const) expect(pad(game("coasting", round)).steppers).toHaveLength(lighter);
  });
});

describe("Kiri's green", () => {
  it("has the arrow and the push, the arrow alone where every push is the same, and the chute at the mill", () => {
    const whats = (round: number, change: Partial<Of<"putting">["state"]> = {}) => pad(game("putting", round, change)).steppers.map((s) => [s.what, s.value]);
    expect(whats(1, { strength: 4 })).toEqual([["Arrow", null], ["Push", "4"]]);
    expect(whats(2)).toEqual([["Arrow", null]]);
    expect(whats(3, { strength: 2 })).toEqual([["Chute", null], ["Push", "2"]]);
    for (const round of [1, 2, 3]) expect(pad(game("putting", round)).go).toMatchObject({ word: "Roll", key: "Space" });
  });

  it("draws the arrow's buttons as arrows and the push as less and more", () => {
    expect(pad(game("putting", 1)).steppers.map((s) => s.look)).toEqual(["slide", "sign"]);
  });

  it("shows how the mill turns, as a picture, while it is to be thought of", () => {
    for (const [round, spin] of [[3, 1], [3, -1]] as const) expect(pad(game("putting", round, { spin })).turn).toEqual({ quarters: 1, way: spin });
    expect(pad(game("putting", 1)).turn).toBeNull();
    expect(pad(game("putting", 2)).turn).toBeNull();
  });
});

describe("Tulip's pegs", () => {
  it("are four buttons with what they count, the lowest first, and one to take a hoop back", () => {
    const p = pad(game("tossing", 1));
    expect(p.picks.map((one) => one.look)).toEqual(PEGS.map((worth) => ({ kind: "peg", worth })));
    expect(p.undo).toMatchObject({ word: "Take back", icon: "undo", key: "↓" });
    expect(p.go).toBeNull();
    const { events } = act(game("tossing", 1, { total: 20 }), p.picks[2].does);
    expect(events.map((e) => e.event)).toEqual([{ type: "throw", peg: 5 }]);
  });

  it("have what the hoops come to written out beside them, always a true sum, and nought to begin with", () => {
    const sum = (over: readonly number[]) => pad(game("tossing", 1, { total: 30, over })).sum;
    expect(sum([])).toBe("0");
    expect(sum([5])).toBe("5");
    expect(sum([5, 10])).toBe("5 + 10 = 15");
    expect(sum([5, 5, 2])).toBe("5 + 5 + 2 = 12");
    for (const id of STANDING) if (id !== "tossing") expect(pad(game(id, 1)).sum, id).toBeNull();
    // The way it was made the first time stays to be looked at while another is asked for, and only then.
    expect(pad(game("tossing", 3, { total: 12, over: [10], before: [5, 5, 2] }))).toMatchObject({ sum: "10", before: "5 + 5 + 2 = 12" });
    expect(pad(game("tossing", 3)).before).toBeNull();
  });
});

describe("Wallace's wheel", () => {
  it("offers the turns as cards, in the order they are dealt, and the four who ride once it is asked who comes", () => {
    for (const round of [1, 2]) {
      const g = game("wheeling", round);
      expect(pad(g).picks.map((one) => one.look)).toEqual(g.state.cards.map((turn) => ({ kind: "turn", turn })));
      expect(pad(g).turn).toBeNull();
    }
    const g = game("wheeling", 3);
    expect(pad(g).picks.map((one) => one.look)).toEqual(g.state.riders.map((who) => ({ kind: "face", who })));
    // The turn that is asked about stands there as a picture.
    expect(g.state.ask.kind === "tell" && g.state.ask.turn).toEqual(pad(g).turn);
  });

  it("takes the one that is pressed, and lights the right one", () => {
    for (const round of [1, 2, 3]) {
      const g = game("wheeling", round);
      const glowing = pad(lit(g)).picks.findIndex((one) => one.glow);
      expect(glowing, `${round}`).toBe(wheelAnswer(g.state));
      expect(pad(g).picks.map((one) => one.does)).toEqual(pad(g).picks.map((_, answer) => ({ answer })));
    }
  });
});

describe("Nina's tiles", () => {
  it("lie in a tray of buttons as they are turned, the one in hand marked, and those that are laid as well", () => {
    const g = game("tiling", 2);
    const p = pad(g);
    const across = p.picks[0].look.kind === "tile" ? p.picks[0].look.across : 0;
    expect(p.picks.map((one) => one.look)).toEqual(g.state.tiles.map((tile, i) => ({ kind: "tile", tile, turn: g.state.turns[i], across })));
    expect(p.picks.map((one) => one.picked)).toEqual(g.state.tiles.map((_, i) => i === g.state.hand));
    expect(p.picks.some((one) => one.laid)).toBe(false);
    expect(pad(tapActivity(g, FROM_TRAY + 1).game).picks.map((one) => one.picked)).toEqual(g.state.tiles.map((_, i) => i === 1));
  });

  it("turn when the one in hand is pressed, by the big button too, and come to hand from the tray and from the floor", () => {
    let g: ActivityGame = game("tiling", 1);
    const types = (does: FairDoes) => act(g, does).events.map((e) => e.event.type);
    const hand = (g as Of<"tiling">).state.hand!;
    expect(types(pad(g).picks[hand].does)).toEqual(["turn"]);
    expect(pad(g).go).toMatchObject({ word: "Turn", key: "Z" });
    expect(types(pad(g).go!.does)).toEqual(["turn"]);
    expect(types(pad(g).picks[(hand + 1) % 3].does)).toEqual(["hold"]);
    for (let i = 0; i < 60 && !(g as Of<"tiling">).state.laid.some((tile) => tile !== null); i++) g = pressActivity(g, (fairMove(g) as { press: AnyPress }).press).game;
    const down = (g as Of<"tiling">).state.laid.findIndex((tile) => tile !== null);
    expect(pad(g).picks[down]).toMatchObject({ laid: true, picked: false });
    // A tile that is laid is drawn as it lies.
    expect(pad(g).picks[down].look).toMatchObject({ turn: (g as Of<"tiling">).state.laid[down]!.turn });
    expect(types(pad(g).picks[down].does)).toEqual(["lift"]);
    // With the last one in hand there is no other to take.
    const keys = (g: ActivityGame) => pad(g).hints.flatMap((hint) => hint.keys);
    const { tiles, laid } = (g as Of<"tiling">).state;
    expect(keys(g)).toContain("X");
    const last = { ...g, state: { ...g.state, hand: tiles.length - 1, laid: tiles.map((_, i) => (i === tiles.length - 1 ? null : laid[down])) } } as ActivityGame;
    expect(keys(last)).not.toContain("X");
  });

  it("light up alone when one has to come up again, and the card of keys says what takes it up", () => {
    let met = 0;
    for (let seed = 0; seed < 60; seed++) {
      const { state } = game("tiling", 2, {}, seed);
      const [one, other] = state.tiles.flatMap((kind, i) => (kind === "half" ? [i] : []));
      if (one === undefined || other === undefined) continue;
      // The first half lies in a whole square, where it cannot stay, and the second one is held over it.
      const spot = state.floor.parts.indexOf(WHOLE);
      const at = { x: spot % state.floor.wide, z: Math.floor(spot / state.floor.wide) };
      const laid = state.tiles.map((_, i) => (i === one ? { kind: "half" as const, turn: 0, ...at } : null));
      const g = game("tiling", 2, { lit: true, hand: other, at, laid, order: [one], turns: state.turns.map((turn, i) => (i === other ? 2 : turn)) }, seed);
      if (stageHelp(g.state)!.tile !== one) continue;
      met++;
      const p = pad(g);
      expect(p.picks.map((pick) => pick.glow)).toEqual(state.tiles.map((_, i) => i === one));
      expect(p.go!.glow).toBe(false);
      const space = (of: ActivityGame) => pad(of).hints.find((hint) => hint.keys.includes("Space"))!.what;
      expect(space(g)).toBe("Take it up");
      expect(space({ ...g, state: { ...g.state, lit: false } } as ActivityGame)).toBe("Lay it");
    }
    expect(met).toBeGreaterThan(5);
  });

  it("have the card of keys say what the button does where Milo stands: lay the tile in hand, or take up the one that lies there", () => {
    const seen = { "Lay it": 0, "Take it up": 0 };
    for (const round of [1, 2, 3]) {
      for (let seed = 0; seed < 25; seed++) {
        const rng = createRng(seed * 31 + round);
        let g = game("tiling", round, {}, seed);
        for (let i = 0; i < 60 && g.state.step === "lay"; i++) {
          for (const lit of [false, true]) {
            const of = { ...g, state: { ...g.state, lit } };
            const says = pad(of as ActivityGame).hints.find((hint) => hint.keys.includes("Space"))!.what as keyof typeof seen;
            const [first] = pressStage(of.state, "go").events;
            expect(says, `round ${round}, seed ${seed}, move ${i}, ${lit ? "lit" : "not lit"}: ${first.type}`).toBe(first.type === "lift" ? "Take it up" : "Lay it");
            seen[says]++;
          }
          g = { ...g, state: pressStage(g.state, pick(rng, ["go", "go", "left", "right", "up", "down", "turn", "next"] as const)).state };
        }
      }
    }
    expect(seen["Take it up"]).toBeGreaterThan(200);
    expect(seen["Lay it"]).toBeGreaterThan(200);
  });

  it("are drawn as big as the longest of them allows, and all to one scale", () => {
    const LONG = { two: 2, three: 3, four: 4, corner: 2, half: 1 } as const;
    const seen = new Set<number>();
    for (let seed = 0; seed < 40; seed++) {
      const g = game("tiling", 1 + (seed % 3), {}, seed);
      const scales = pad(g).picks.map((one) => (one.look.kind === "tile" ? one.look.across : 0));
      expect(new Set(scales).size).toBe(1);
      expect(scales[0]).toBe(Math.max(...g.state.tiles.map((tile) => LONG[tile])));
      seen.add(scales[0]);
    }
    expect(seen.size).toBeGreaterThan(1);
  });

  it("give way to three numbers once the floor is covered", () => {
    const g = game("tiling", 1, { step: "count", hand: null, choices: [7, 8, 9], laid: [] as never });
    const p = pad(g);
    expect(p.picks.map((one) => [one.look, one.name, one.does])).toEqual([7, 8, 9].map((number, answer) => [{ kind: "number", number }, `${number}`, { answer }]));
    expect([p.go, p.undo, p.steppers]).toEqual([null, null, []]);
    const { squares } = g.state.floor;
    const right = pad(lit(game("tiling", 1, { step: "count", hand: null, choices: [squares - 1, squares, squares + 1], pick: 2 })));
    expect(right.picks.map((one) => one.glow)).toEqual([false, true, false]);
    // And until then nothing gives it away.
    expect(pad(game("tiling", 1, { step: "count", hand: null, choices: [squares - 1, squares, squares + 1] })).picks.some((one) => one.glow)).toBe(false);
  });
});

describe("what the fair's friends ask, kept up on a card", () => {
  const words = (g: ActivityGame) => fairTask(g)?.words ?? null;

  it("is there from the asking to the end of the round, and says who asks", () => {
    for (const id of STANDING) {
      for (const round of [1, 2, 3]) {
        expect(fairTask({ ...game(id, round, { said: false } as never) }), id).toBeNull();
        for (const phase of ["play", "rest"] as const) expect(fairTask(game(id, round, { phase } as never)), `${id} ${phase}`).not.toBeNull();
        for (const phase of ["finish", "done"] as const) expect(fairTask(game(id, round, { phase } as never)), `${id} ${phase}`).toBeNull();
      }
    }
    expect(STANDING.map((id) => fairTask(game(id, 1))!.who)).toEqual(["posy", "kiri", "tulip", "wallace", "nina"]);
    expect(fairTask(game("marbling", 1))).toBeNull();
  });

  it("is short: two lines on the smallest phone", () => {
    const rng = createRng(12);
    for (const id of STANDING) {
      for (let seed = 0; seed < 60; seed++) {
        const card = fairTask(game(id, randInt(rng, 1, 3), {}, seed))!;
        expect(card.words!.length, card.words!).toBeLessThanOrEqual(34);
        expect(card.words!).not.toMatch(/undefined|NaN/);
        expect(card.way).toBe(false);
      }
    }
  });

  it("names the number of the hoops, big, and how many hoops, or that it wants another way", () => {
    expect(fairTask(game("tossing", 1, { total: 17 }))).toMatchObject({ words: "Make", sum: "17" });
    expect(fairTask(game("tossing", 2, { total: 17 }))).toMatchObject({ words: "With three hoops, make", sum: "17" });
    expect(fairTask(game("tossing", 3, { total: 12, before: null }))).toMatchObject({ words: "Make", sum: "12" });
    expect(fairTask(game("tossing", 3, { total: 12, before: [5, 5, 2] }))).toMatchObject({ words: "Another way to make", sum: "12" });
  });

  it("names the friend and the place on the wheel that are asked for", () => {
    expect(words(game("wheeling", 1, { ask: { kind: "bring", who: "paco" } }))).toBe("Bring Paco down here!");
    expect(words(game("wheeling", 2, { ask: { kind: "round", who: "nina" } }))).toBe("Nina wants to go right round!");
    expect(words(game("wheeling", 3, { ask: { kind: "tell", turn: { quarters: 3, way: -1 }, spot: "top" } }))).toBe("Who will be at the top?");
    expect(words(game("wheeling", 3, { ask: { kind: "tell", turn: { quarters: 3, way: -1 }, spot: "platform" } }))).toBe("Who will be down here?");
  });

  it("says which way the mill turns, and what the floor is", () => {
    // It is the mill that turns: without its name it would read as what the child is to do.
    expect(words(game("putting", 3, { spin: 1 }))).toBe("The mill turns a quarter right!");
    expect(words(game("putting", 3, { spin: -1 }))).toBe("The mill turns a quarter left!");
    const g = game("tiling", 1);
    expect(words(g)).toBe(`Cover the whole ${g.state.floor.name}!`);
    expect(words(game("tiling", 1, { step: "count" }))).toBe("How many squares are there?");
  });
});

describe("the marble run on the screen", () => {
  it("counts the laps and shows Milo's place among everybody who rolls", () => {
    const start = game("marbling", 2);
    expect(fairRace(start)).toEqual({ lap: 1, laps: 3, place: start.state.place, karts: 8, home: false });
    const far = { ...start.state.milo, far: MARBLE_COURSE.length * 1.4 };
    expect(fairRace(game("marbling", 2, { milo: far, place: 3 }))).toMatchObject({ lap: 2, place: 3, home: false });
    expect(fairRace(game("marbling", 2, { milo: { ...far, home: 4 }, place: 4, phase: "finish" }))).toMatchObject({ place: 4, home: true });
    for (const id of STANDING) expect(fairRace(game(id, 1)), id).toBeNull();
  });

  it("asks at the fork which way he takes, with an arrow the way he has not been", () => {
    const at = (took: Of<"marbling">["state"]["took"], past = -10) => {
      const begun = game("marbling", 2);
      return fairCall({ ...begun, state: { ...begun.state, phase: "race", forkLap: 0, took, milo: { ...begun.state.milo, far: MARBLE_COURSE.fork.in + past } } });
    };
    expect(at({ run: null, short: null })).toEqual({ who: "paco", word: "Straight\u00a0on, or left?", arrow: null, glow: false });
    expect(at({ run: 20, short: null })).toEqual({ who: "paco", word: "Straight\u00a0on this time!", arrow: "up", glow: false });
    expect(at({ run: null, short: 20 })).toEqual({ who: "paco", word: "Left this time!", arrow: "left", glow: false });
    // Paco says those very words first, and why after them.
    for (const took of [{ run: null, short: null }, { run: 20, short: null }, { run: null, short: 20 }]) {
      const tried = took.run !== null ? "run" : took.short !== null ? "short" : null;
      const said = activityWords({ game: "marbling", event: { type: "fork", tried } }, game("marbling", 2))!.line;
      expect(said.startsWith(at(took)!.word.replace("\u00a0", " ")), said).toBe(true);
    }
    expect(at({ run: null, short: null }, 60)).toBeNull();
    expect(fairCall(game("marbling", 2))).toBeNull();
    for (const id of STANDING) expect(fairCall(game(id, 1)), id).toBeNull();
  });

  it("lights the go pedal while one who stands still is told to hold it", () => {
    expect(fairPedal(game("marbling", 1, { phase: "race", told: 12, onAt: 2 }))).toBe("go");
    expect(fairPedal(game("marbling", 1, { phase: "race", told: 12, onAt: 13 }))).toBeUndefined();
    expect(fairPedal(game("putting", 1))).toBeUndefined();
  });
});

describe("the overlay", () => {
  const session = (g: ActivityGame) => ({ id: g.id, round: g.state.round, seed: 5, status: "playing", leaving: false, game: g, rewards: null }) as never;

  it("shows all of this in one piece, with a tally of what is done, and nothing of the other games'", () => {
    for (const id of STANDING) {
      const g = game(id, 1);
      const view = activityView(session(g), true);
      expect(view.fair, id).toEqual(fairPad(g));
      expect(view.task, id).toEqual(fairTask(g));
      expect(view.tally, id).toEqual({ done: 0, need: g.state.need });
      expect([view.pad, view.quay, view.answers, view.race, view.card, view.pedal], id).toEqual([undefined, null, null, null, null, undefined]);
      expect(padNow(view)).toBe("fair");
      expect(keyHints(id)).toEqual([]);
    }
    const race = game("marbling", 1, { phase: "race", told: 12, onAt: 2 });
    const view = activityView(session(race), true);
    expect([view.fair, view.race, view.pedal, view.card]).toEqual([undefined, fairRace(race), "go", null]);
    const fork = game("marbling", 2, { phase: "race", forkLap: 0, milo: { ...race.state.milo, far: MARBLE_COURSE.fork.in - 10 } });
    expect(activityView(session(fork), false).card).toMatchObject({ who: "paco", word: "Straight\u00a0on, or left?" });
  });

  it("is the same, word for word, while nothing on it changes, so that the screen is not drawn again every frame", () => {
    for (const id of STANDING) {
      let g: ActivityGame = game(id, 1);
      const shown = new Set<string>();
      for (let now = 0.1; now < 9; now += 1 / 30) {
        g = tickActivity(g, now, HOLD_GO as never).game;
        shown.add(JSON.stringify(activityView(session(g), true)));
      }
      expect(shown.size, id).toBe(1);
    }
  });
});
