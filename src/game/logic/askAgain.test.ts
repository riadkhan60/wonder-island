import { describe, expect, it } from "vitest";
import { heardAsked, nothingAsked, stirredAsked, tickAsked, type Asked } from "./askAgain";
import { pressActivity, startActivity, tickActivity, type ActivityEvent, type ActivityGame, type ActivityInput } from "./activities";
import type { ActionGameId } from "@/game/world/types";
import { WAIT } from "./waiting";

const FPS = 20;
const HANDS: ActivityInput = { steer: 0, throttle: 0, brake: 0, milo: { x: 0, y: 0, z: 0 } } as unknown as ActivityInput;

interface Run {
  game: ActivityGame;
  asked: Asked;
  now: number;
  /** What was said again, and how long after the start of the run. */
  said: { text: string; at: number }[];
}

const begin = (id: ActionGameId, round = 1): Run => ({ game: startActivity(id, round, 7, 100), asked: nothingAsked(100), now: 100, said: [] });

function run(from: Run, seconds: number, input: ActivityInput = HANDS, talking = false): Run {
  let { game, asked, now } = from;
  const said: Run["said"] = [];
  for (let i = 1; i <= Math.round(seconds * FPS); i++) {
    now = from.now + i / FPS;
    const step = tickActivity(game, now, input);
    game = step.game;
    const quiet = tickAsked(heardAsked(asked, step.events, game), now, game, talking);
    asked = quiet.asked;
    if (quiet.say) said.push({ text: quiet.say, at: now - from.now });
  }
  return { game, asked, now, said };
}

/** The games that leave a quiet child to this. */
const LEFT_TO_IT: readonly ActionGameId[] = [
  "climbing", "herding", "gates", "jumps", "parcels", "parking", "skittles",
  "digging", "stacking", "bridging", "weighing", "rolling", "piping",
  "steaming", "coupling", "stopping", "shunting", "chiming", "routing",
  "charting", "paying", "sharing", "mooring", "tallying",
  "planting", "doubling", "mirroring", "slicing",
];

describe("what was asked, said again to a child who has gone quiet", () => {
  it("says the task again after twelve quiet seconds in every game that asks for something, and then only now and then", () => {
    for (const id of LEFT_TO_IT) {
      const { said, asked } = run(begin(id), WAIT.again + 4);
      expect(said.map((each) => each.text), id).toEqual([asked.say]);
      expect(asked.say, id).toMatch(/[!?]$/);
      expect(said[0].at, id).toBeGreaterThan(WAIT.again - 0.5);
      expect(run(begin(id), WAIT.again + WAIT.help - 1).said.length, id).toBe(1);
      expect(run(begin(id), WAIT.again + WAIT.help + 4).said.length, id).toBe(2);
    }
  });

  it("begins the quiet while again with a press, whether or not it did anything", () => {
    const early = run(begin("stacking"), WAIT.again - 2);
    const pressed = pressActivity(early.game, "right");
    const on: Run = { ...early, game: pressed.game, asked: stirredAsked(heardAsked(early.asked, pressed.events, pressed.game)) };
    expect(run(on, WAIT.again - 1).said).toEqual([]);
    expect(run(on, WAIT.again + 1).said).toHaveLength(1);
    expect(run({ ...early, asked: stirredAsked(early.asked) }, WAIT.again - 1).said).toEqual([]);
  });

  it("does not count while a kart is driven about, nor over a long pause, and waits while somebody talks", () => {
    const driven = run(begin("parcels"), WAIT.again + 6, { ...HANDS, throttle: 1, steer: 1 });
    expect(driven.said).toEqual([]);
    const paused = run(begin("weighing"), WAIT.again - 2);
    expect(run({ ...paused, now: paused.now + 60 }, 1).said).toEqual([]);
    const listening = run(begin("weighing"), WAIT.again + 5, HANDS, true);
    expect(listening.said).toEqual([]);
    expect(run(listening, 0.1).said).toHaveLength(1);
  });

  it("asks for the skittles to be knocked down while they are bowled at, and never for a question that is over", () => {
    const begun = run(begin("skittles"), 3);
    expect(begun.asked.say).toMatch(/^\w+ skittles! Knock them down!$/);
    const { game } = begun;
    if (game.id !== "skittles") throw new Error("not the skittles");
    // An older question is still kept when the kart is back at the start.
    const back = heardAsked({ ...begun.asked, say: "How many are left?" }, [{ game: "skittles", event: { type: "back", go: 2 } }], game);
    expect(back.say).toBe("Now for the ones still standing!");
  });

  it("tells a child who leaves the lambs grazing how they are brought home, and not one who has a lamb on its way", () => {
    // Milo stands outside the fence.
    const still = run(begin("herding"), 3);
    expect(still.asked.say).toBe("Round them up! Walk behind the lambs!");
    expect(run(still, WAIT.again + 2).said.map((each) => each.text)).toEqual([still.asked.say]);
    const { game } = still;
    if (game.id !== "herding") throw new Error("not the round-up");
    const trots: ActivityGame = { ...game, state: { ...game.state, lambs: game.state.lambs.map((lamb, i) => (i === 0 ? { ...lamb, mode: "trot" } : lamb)) } };
    expect(tickAsked({ ...still.asked, quiet: WAIT.again }, still.now, trots).say).toBeNull();
    expect(tickAsked({ ...still.asked, quiet: WAIT.again }, still.now, game).say).toBe(still.asked.say);
  });

  it("tells a child whose engine stands how to drive on: before the race what it is, and in the middle of it only that", () => {
    const begun = run(begin("steaming"), WAIT.again + 2);
    expect(begun.said.map((each) => each.text)).toEqual(["2 times round! Press Go when you are ready!"]);
    const off = run(begun, 3, { ...HANDS, throttle: 1 });
    // Rolling on or driving, nobody speaks.
    expect(run(off, WAIT.again + 4, { ...HANDS, throttle: 0.4 }).said).toEqual([]);
    const stopped = run(off, 6, { ...HANDS, brake: 1 });
    const { game } = stopped;
    if (game.id !== "steaming") throw new Error("not the race");
    const still: Run = { ...stopped, game: { ...game, state: { ...game.state, engine: { ...game.state.engine, speed: 0 } } }, asked: stirredAsked(stopped.asked) };
    expect(run(still, WAIT.again + 2).said.map((each) => each.text)).toEqual(["Hold Go to drive on!"]);
  });

  it("hears nothing new in the hum of an engine, nor in help that lights up by itself", () => {
    const parcels = run(begin("parcels"), 6);
    const quiet = { ...parcels.asked, quiet: 9, again: 1 };
    expect(heardAsked(quiet, [{ game: "parcels", event: { type: "kart", event: { type: "bump", x: 0, z: 0, speed: 2 } } }], parcels.game)).toEqual(quiet);
    const stacking = run(begin("stacking"), 6);
    const { say } = stacking.asked;
    expect(heardAsked({ ...quiet, say }, [{ game: "stacking", event: { type: "glow", why: "quiet" } } as unknown as ActivityEvent], stacking.game)).toMatchObject({ say, quiet: 9, again: 1 });
  });

  it("has nothing more to ask once the round is won", () => {
    const { game, asked } = run(begin("climbing"), 6);
    if (game.id !== "climbing") throw new Error("not the rock");
    expect(asked.say).not.toBeNull();
    const top: ActivityGame = { ...game, state: { ...game.state, phase: "top" } };
    expect(heardAsked({ ...asked, quiet: 5 }, [{ game: "climbing", event: { type: "top" } }], top)).toMatchObject({ say: null, quiet: 0, again: 0 });
  });

  it("keeps out of the games that call or see to a quiet child themselves", () => {
    for (const id of ["racing", "laps", "sailing", "reading", "telling", "coasting", "wheeling", "gearing", "landing"] as const) {
      expect(run(begin(id), WAIT.again + 10).said, id).toEqual([]);
    }
  });

  it("keeps what was asked last for whoever would like to hear it again, in every game with a question", () => {
    for (const id of ["racing", "reading", "coasting", "wheeling", "gearing", "landing", "posting", "spotting", "weighing"] as const) {
      expect(typeof run(begin(id), 6).asked.say, id).toBe("string");
    }
  });
});
