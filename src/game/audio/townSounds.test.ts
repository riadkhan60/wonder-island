import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from "vitest";
import { createRng, type Rng } from "@/game/core/rng";
import { activityWords, type ActionWords } from "@/game/logic/actionWords";
import {
  answerActivity,
  pressActivity,
  startActivity,
  tapActivity,
  tickActivity,
  type ActivityEvent,
  type ActivityGame,
  type ActivityPress,
  type ActivityStep,
} from "@/game/logic/activities";
import { BRIDGING } from "@/game/logic/bridgeBuilder";
import { CANYON_ROADS, KART_HOME } from "@/game/logic/canyonDriving";
import { STACKING, stackGlow, type Block } from "@/game/logic/craneStack";
import { DIGGING } from "@/game/logic/diggerDig";
import { IDLE, KART, parkedKart, type KartEvent, type KartInput } from "@/game/logic/kart";
import { MINIGAMES } from "@/game/logic/minigames";
import { PIPING, flowTime, pipeGlow, waterSteps } from "@/game/logic/pipeTunnels";
import { createProgress } from "@/game/logic/progression";
import { rollGlow } from "@/game/logic/rampRoll";
import { DIGGER_HOME, TOWN_DIG, TOWN_ROADS } from "@/game/logic/townSite";
import { DIGGER } from "@/game/logic/vehicles";
import { weighGlow } from "@/game/logic/weighbridge";
import { gameEvents } from "@/game/state/events";
import { useGameStore } from "@/game/state/gameStore";
import { useProgressStore } from "@/game/state/progressStore";
import { BUILDING_GAMES, type BuildingGameId } from "@/game/world/types";
import { audio, type SfxId } from "./audio";
import { connectAudio, sayingTime } from "./director";
import { voice } from "./voice";

let disconnect: () => void;
let play: MockInstance<typeof audio.play>;
let speak: MockInstance<typeof voice.speak>;
let setEngine: MockInstance<typeof audio.setEngine>;

const played = () => play.mock.calls.map(([id]) => id);
const said = () => speak.mock.calls.map(([text]) => text);
const rates = () => play.mock.calls.map((call) => call[1]?.rate ?? 1);
const volumes = () => play.mock.calls.map((call) => call[1]?.volume ?? 1);

/** A line as it is read aloud. */
const spoken = (words: ActionWords) => words.say ?? words.line;

/** A game kept in the game's store just as the game keeps it. */
function keep(game: ActivityGame, round = 1): ActivityGame {
  useGameStore.setState({ activity: { id: game.id, round, game, status: "playing", leaving: false } });
  return game;
}

/** One of the town's games being played, as it stands when it has just begun. */
const playing = (id: BuildingGameId, round = 1): ActivityGame => keep(startActivity(id, round, 7, 0), round);

const happen = (event: ActivityEvent) => gameEvents.emit("activity-event", event);

/** A whole number of milliseconds, as a timer counts them. */
const ms = (seconds: number) => Math.round(seconds * 1000);

/** A sound, and how many milliseconds after what brought it it was heard. */
type Heard = [SfxId, number];

/**
 * What is heard of something that happens, over the next few seconds: each
 * sound, and how long after the event it comes. Afterwards `rates()` and
 * `volumes()` tell of these sounds alone, in the order they came.
 */
function heard(event: ActivityEvent, wait = 6000): Heard[] {
  const from = Date.now();
  const sounds: Heard[] = [];
  play.mockClear();
  play.mockImplementation((id) => {
    sounds.push([id, Date.now() - from]);
  });
  happen(event);
  vi.advanceTimersByTime(wait);
  return sounds;
}

const bump = (speed: number): KartEvent => ({ type: "bump", x: 0, z: 0, speed });
const CUBE: Block = { shape: "cube", colour: "red" };
const ROOF: Block = { shape: "roof", colour: "blue" };

beforeEach(() => {
  gameEvents.clear();
  useProgressStore.setState({ progress: createProgress(), world: "town" });
  useGameStore.setState({ phase: "playing", activity: null, drive: null });
  play = vi.spyOn(audio, "play").mockImplementation(() => {});
  speak = vi.spyOn(voice, "speak").mockImplementation(() => {});
  vi.spyOn(voice, "stop").mockImplementation(() => {});
  vi.spyOn(audio, "setMusic").mockImplementation(() => {});
  setEngine = vi.spyOn(audio, "setEngine").mockImplementation(() => {});
  disconnect = connectAudio();
  vi.useFakeTimers();
});

afterEach(() => {
  disconnect();
  useGameStore.setState({ phase: "menu", activity: null, drive: null });
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("the building games", () => {
  describe("in every game", () => {
    const ASKS: ActivityEvent[] = [
      { game: "digging", event: { type: "ask", boxes: 3, already: 0, first: true } },
      { game: "stacking", event: { type: "ask", first: true } },
      { game: "bridging", event: { type: "ask", ditch: 0, first: true } },
      { game: "bridging", event: { type: "choose", ditch: 0, gap: 3, choices: [2, 3, 4] } },
      { game: "weighing", event: { type: "ask", weight: 3, show: "bricks", count: 3, first: true } },
      { game: "rolling", event: { type: "ask", target: 2, first: true } },
      { game: "piping", event: { type: "ask", across: 3, down: 2, first: true } },
    ];

    it("a friend's call is rung in, so a child looks up to hear it", () => {
      for (const ask of ASKS) {
        playing(ask.game as BuildingGameId);
        expect(heard(ask), `${ask.game} ${ask.event.type}`).toEqual([["callout", 0]]);
      }
    });

    it("a button pressed where it can do nothing gives one small, low note: softer than a slip, and never silence", () => {
      const nudges: ActivityEvent[] = [
        { game: "digging", event: { type: "nudge", why: "far" } },
        { game: "digging", event: { type: "nudge", why: "bucketFull" } },
        { game: "digging", event: { type: "nudge", why: "bucketEmpty" } },
        { game: "stacking", event: { type: "nudge", why: "empty" } },
        { game: "stacking", event: { type: "nudge", why: "finished" } },
        { game: "stacking", event: { type: "nudge", why: "taken" } },
        { game: "weighing", event: { type: "nudge", why: "empty" } },
        { game: "weighing", event: { type: "nudge", why: "full" } },
        { game: "rolling", event: { type: "nudge", why: "top" } },
        { game: "rolling", event: { type: "nudge", why: "bottom" } },
      ];
      for (const nudge of nudges) {
        playing(nudge.game as BuildingGameId);
        expect(heard(nudge), nudge.game).toEqual([["boop", 0]]);
        expect(rates()[0], nudge.game).toBeLessThan(1);
        expect(rates()[0], nudge.game).toBeGreaterThanOrEqual(0.6);
        expect(volumes()[0], nudge.game).toBeLessThan(1);
        expect(volumes()[0], nudge.game).toBeGreaterThanOrEqual(0.5);
      }
    });

    it("the light that shows the way, the cheer and the end have no sound of their own: the last piece's chime ends the game, and the fanfare comes with the round's card", () => {
      const quiet: ActivityEvent[] = [
        { game: "digging", event: { type: "glow" } },
        { game: "digging", event: { type: "finish" } },
        { game: "digging", event: { type: "done", passed: true } },
        { game: "stacking", event: { type: "glow" } },
        { game: "stacking", event: { type: "finish" } },
        { game: "stacking", event: { type: "done", passed: true } },
        { game: "bridging", event: { type: "glow" } },
        { game: "bridging", event: { type: "way", ditch: 0, over: false } },
        { game: "bridging", event: { type: "finish" } },
        { game: "bridging", event: { type: "done", passed: true } },
        { game: "weighing", event: { type: "glow", press: "up" } },
        { game: "weighing", event: { type: "finish" } },
        { game: "weighing", event: { type: "done", passed: true } },
        { game: "rolling", event: { type: "glow", press: "go" } },
        { game: "rolling", event: { type: "finish" } },
        { game: "rolling", event: { type: "done", passed: true } },
        { game: "piping", event: { type: "glow", cell: 0 } },
        { game: "piping", event: { type: "finish" } },
        { game: "piping", event: { type: "done", passed: true } },
      ];
      for (const event of quiet) {
        playing(event.game as BuildingGameId);
        expect(heard(event), `${event.game} ${event.event.type}`).toEqual([]);
      }
    });
  });

  describe("Digger Dig", () => {
    beforeEach(() => {
      playing("digging");
    });

    it("bites into the sand as the bucket goes into the pile", () => {
      expect(heard({ game: "digging", event: { type: "scoop" } })).toEqual([["scoop", 0]]);
    });

    it("pours the sand out over the truck, and knocks as it lands in a box: just when the box is drawn full", () => {
      const lands = ms(DIGGING.tipTime * DIGGING.pour);
      expect(heard({ game: "digging", event: { type: "tip", load: 1, boxes: 3 } })).toEqual([
        ["sandpour", 0],
        ["tock", lands],
      ]);
      expect(lands).toBeGreaterThan(200);
      expect(lands).toBeLessThan(ms(DIGGING.tipTime));
    });

    it("knocks a note higher for each box filled, so the count can be heard", () => {
      // The last round's truck has ten boxes.
      const notes: number[] = [];
      for (let load = 1; load <= 10; load++) {
        heard({ game: "digging", event: { type: "tip", load, boxes: 10 } });
        expect(played()).toEqual(["sandpour", "tock"]);
        notes.push(rates()[1]);
      }
      for (let i = 1; i < notes.length; i++) expect(notes[i], `box ${i + 1}`).toBeGreaterThan(notes[i - 1]);
      expect(notes[0]).toBeGreaterThanOrEqual(0.9);
      expect(notes[notes.length - 1]).toBeLessThanOrEqual(1.5);
    });

    it("chimes as a truck is full", () => {
      expect(heard({ game: "digging", event: { type: "full", right: 1, need: 3 } })).toEqual([["correct", 0]]);
    });

    it("knocks softly when the digger bumps into something, as the kart does", () => {
      expect(heard({ game: "digging", event: { type: "kart", event: bump(3) } })).toEqual([["bonk", 0]]);
      const [inGame] = volumes();
      play.mockClear();
      gameEvents.emit("kart-event", bump(3));
      expect(volumes()[0]).toBe(inGame);
    });
  });

  describe("Crane Stack", () => {
    beforeEach(() => {
      playing("stacking");
    });

    it("whirs as the hook swings, lifts a block or sets one back: shortest and highest for a swing, lowest for a block set back", () => {
      expect(heard({ game: "stacking", event: { type: "swing", stop: 1 } })).toEqual([["winch", 0]]);
      const [swing] = rates();
      expect(heard({ game: "stacking", event: { type: "lift", block: CUBE, from: 0 } })).toEqual([["winch", 0]]);
      const [lift] = rates();
      expect(heard({ game: "stacking", event: { type: "back", block: CUBE, to: 0 } })).toEqual([["winch", 0]]);
      const [back] = rates();
      expect(swing).toBeGreaterThan(lift);
      expect(lift).toBeGreaterThan(back);
      expect(swing).toBeLessThanOrEqual(1.5);
      expect(back).toBeGreaterThanOrEqual(0.7);
    });

    it("whirs the hook down, and clonks and chimes as the block is let go on its tower: half way through the hook's drop", () => {
      const lands = ms(STACKING.drop / 2);
      expect(heard({ game: "stacking", event: { type: "placed", block: CUBE, place: 0, height: 0, right: 1, need: 3 } })).toEqual([
        ["winch", 0],
        ["stack", lands],
        ["correct", lands],
      ]);
      expect(lands).toBeGreaterThan(200);
    });

    it("makes the same gentle sound as ever for a block the picture has elsewhere, and whirs it back to the yard", () => {
      expect(heard({ game: "stacking", event: { type: "slip", block: ROOF, place: 0, wanted: CUBE, slips: 1 } })).toEqual([["tryagain", 0]]);
      expect(volumes()[0]).toBeLessThan(1);
    });
  });

  describe("Bridge Builder", () => {
    beforeEach(() => {
      playing("bridging");
    });

    /** When each band of Hazel's rod is measured: the first at once, the last by the share of her measuring the rules give. */
    const bands = (gap: number) => Array.from({ length: gap }, (_, band) => ms((band * BRIDGING.measure * BRIDGING.rodded) / gap));

    it("taps once for each step Hazel measures, each as her rod grows a band", () => {
      for (const gap of [2, 4, 7, 9]) {
        const taps = heard({ game: "bridging", event: { type: "measure", ditch: 0, width: gap, gap } });
        expect(taps, `${gap} steps`).toEqual(bands(gap).map((at) => ["tock", at]));
        // Every tap is heard before the planks are offered, and no two run into one.
        expect(taps[taps.length - 1][1]).toBeLessThan(ms(BRIDGING.measure));
        for (let i = 1; i < taps.length; i++) expect(taps[i][1] - taps[i - 1][1], `${gap} steps`).toBeGreaterThanOrEqual(150);
      }
    });

    it("taps only the steps still open once a plank is down", () => {
      expect(heard({ game: "bridging", event: { type: "measure", ditch: 0, width: 7, gap: 3 } })).toEqual(bands(3).map((at) => ["tock", at]));
    });

    it("whirs a plank down, and clacks as it lies in its place", () => {
      const lies = ms(BRIDGING.lay * BRIDGING.lands);
      expect(heard({ game: "bridging", event: { type: "laid", ditch: 0, length: 2, gap: 2 } })).toEqual([
        ["winch", 0],
        ["plank", lies],
      ]);
      expect(lies).toBeGreaterThan(200);
      expect(lies).toBeLessThan(ms(BRIDGING.lay));
    });

    it("chimes as well for the plank that fills the gap, as it lies", () => {
      const lies = ms(BRIDGING.lay * BRIDGING.lands);
      expect(heard({ game: "bridging", event: { type: "laid", ditch: 0, length: 3, gap: 0 } })).toEqual([
        ["winch", 0],
        ["plank", lies],
        ["correct", lies],
      ]);
    });

    it("makes the same gentle sound as ever for a plank too short or too long", () => {
      expect(heard({ game: "bridging", event: { type: "slip", chosen: 2, gap: 3, short: true, slips: 1 } })).toEqual([["tryagain", 0]]);
      expect(volumes()[0]).toBeLessThan(1);
    });

    it("rumbles softly over the planks as the digger crosses", () => {
      expect(heard({ game: "bridging", event: { type: "across", ditch: 0, right: 1, need: 3 } })).toEqual([["rumble", 0]]);
      expect(volumes()[0]).toBeLessThan(1);
    });

    it("knocks softly when the digger bumps into something", () => {
      expect(heard({ game: "bridging", event: { type: "kart", event: bump(3) } })).toEqual([["bonk", 0]]);
    });
  });

  describe("the Weighbridge", () => {
    beforeEach(() => {
      playing("weighing");
    });

    it("clonks for a brick put on, and lighter and higher for one taken off", () => {
      expect(heard({ game: "weighing", event: { type: "add", bricks: 1 } })).toEqual([["stack", 0]]);
      const [on] = rates();
      const [loud] = volumes();
      expect(heard({ game: "weighing", event: { type: "take", bricks: 0 } })).toEqual([["stack", 0]]);
      expect(rates()[0]).toBeGreaterThan(on);
      expect(volumes()[0]).toBeLessThan(loud);
    });

    it("creaks a moment after, as the beam swings: lower as the truck's side goes down, higher as it goes up", () => {
      const down = heard({ game: "weighing", event: { type: "tip", side: "right", bricks: 4, weight: 3 } });
      const [low] = rates();
      const up = heard({ game: "weighing", event: { type: "tip", side: "left", bricks: 1, weight: 3 } });
      const [high] = rates();
      const level = heard({ game: "weighing", event: { type: "tip", side: "level", bricks: 3, weight: 3 } });
      const [even] = rates();
      for (const creak of [down, up, level]) {
        expect(creak.map(([id]) => id)).toEqual(["creak"]);
        // After the brick's clonk, which comes with it, and well before the beam has come to rest.
        expect(creak[0][1]).toBeGreaterThanOrEqual(80);
        expect(creak[0][1]).toBeLessThanOrEqual(250);
      }
      expect(low).toBeLessThan(even);
      expect(high).toBeGreaterThan(even);
    });

    it("chimes as the scale comes level", () => {
      expect(heard({ game: "weighing", event: { type: "balanced", weight: 3, right: 1, need: 4 } })).toEqual([["correct", 0]]);
    });
  });

  describe("Ramp Roll", () => {
    beforeEach(() => {
      playing("rolling");
    });

    it("clicks the ramp from notch to notch, a note higher for each notch up", () => {
      const notes: number[] = [];
      for (let notch = 1; notch <= 5; notch++) {
        expect(heard({ game: "rolling", event: { type: "set", notch } })).toEqual([["tock", 0]]);
        notes.push(rates()[0]);
      }
      for (let i = 1; i < notes.length; i++) expect(notes[i], `notch ${i + 1}`).toBeGreaterThan(notes[i - 1]);
      expect(notes[0]).toBeGreaterThanOrEqual(0.9);
      expect(notes[4]).toBeLessThanOrEqual(1.5);
    });

    it("rumbles as the barrel rolls off", () => {
      expect(heard({ game: "rolling", event: { type: "roll", notch: 2 } })).toEqual([["rumble", 0]]);
    });

    it("clonks into the cart and chimes, or makes the same gentle sound as ever when it stops short or rolls past", () => {
      expect(heard({ game: "rolling", event: { type: "stop", hit: true, short: false, by: 0 } })).toEqual([["stack", 0]]);
      expect(heard({ game: "rolling", event: { type: "hit", right: 1, need: 3 } })).toEqual([["correct", 0]]);
      expect(heard({ game: "rolling", event: { type: "stop", hit: false, short: true, by: 1 } })).toEqual([["tryagain", 0]]);
      expect(volumes()[0]).toBeLessThan(1);
      expect(heard({ game: "rolling", event: { type: "stop", hit: false, short: false, by: 2 } })).toEqual([["tryagain", 0]]);
    });
  });

  describe("Pipe Tunnels", () => {
    it("ticks softly as the cursor steps from pipe to pipe", () => {
      playing("piping");
      expect(heard({ game: "piping", event: { type: "move", cursor: 1 } })).toEqual([["tock", 0]]);
      expect(volumes()[0]).toBeLessThan(1);
    });

    it("clicks a pipe round, a note higher the further the water now runs", () => {
      playing("piping");
      expect(heard({ game: "piping", event: { type: "turn", cell: 0, wet: 0 } })).toEqual([["twist", 0]]);
      const [dry] = rates();
      heard({ game: "piping", event: { type: "turn", cell: 0, wet: 3 } });
      const [some] = rates();
      heard({ game: "piping", event: { type: "turn", cell: 0, wet: 16 } });
      const [all] = rates();
      expect(some).toBeGreaterThan(dry);
      expect(all).toBeGreaterThan(some);
      expect(dry).toBeGreaterThanOrEqual(0.9);
      expect(all).toBeLessThanOrEqual(1.5);
    });

    /** A yard of the first round played up to the turn that joins it: the game as that turn leaves it, and the pipe turned. */
    function joining(yard: number): { game: ActivityGame; cell: number } {
      let game = startActivity("piping", 1, 7, 0);
      let now = 0;
      for (let turns = 0; turns < 400; turns++) {
        if (game.id !== "piping") break;
        const cell = game.state.phase === "turn" ? pipeGlow({ ...game.state, lit: true }) : null;
        if (cell !== null) {
          const step = tapActivity(game, cell);
          game = step.game;
          if (step.events.some((event) => event.event.type === "joined")) {
            if (game.id === "piping" && game.state.boards === yard) return { game, cell };
          }
        }
        now += 0.3;
        game = tickActivity(game, now, { ...IDLE, milo: { x: 0, z: 0 } }).game;
      }
      throw new Error("the yard was never joined");
    }

    it("chimes and gurgles as the pipes are joined, and the fountain is heard as the water reaches it", () => {
      for (const yard of [1, 2, 3]) {
        const { game, cell } = joining(yard);
        if (game.id !== "piping") throw new Error("not the pipe yard");
        keep(game);
        const { board } = game.state;
        const steps = waterSteps(board);
        // The water falls back to the pipe just turned and runs on from there, a tile at a time.
        const reaches = ms((steps[board.to.cell] - steps[cell] + 1) * PIPING.flow);
        expect(heard({ game: "piping", event: { type: "joined", right: yard, need: 3 } }), `yard ${yard}`).toEqual([
          ["correct", 0],
          ["gurgle", 0],
          ["fountain", reaches],
        ]);
        expect(reaches, `yard ${yard}`).toBeGreaterThanOrEqual(ms(PIPING.flow));
        // Never later than the rules wait for the water before they go on.
        expect(reaches, `yard ${yard}`).toBeLessThanOrEqual(ms(flowTime(board)));
      }
    });
  });

  // -------------------------------------------------------------------------
  // Whole rounds, played by the rules
  // -------------------------------------------------------------------------

  /** A frame of the game: 25 a second, so that a frame is a whole number of milliseconds. */
  const STEP = 0.04;
  const GO: KartInput = { steer: 0, throttle: 1, brake: 0 };
  const NOWHERE = { x: 0, z: 0 };

  /** What a child does in a frame: a button, a plank by its length, or a pipe by its place. */
  type Move = { press: ActivityPress } | { plank: number } | { pipe: number };

  /** The digger standing beside the sand pile or the truck, on the side its game starts from, within reach of it. */
  function beside(thing: { x: number; z: number; reach: number }): { x: number; z: number; yaw: number } {
    const dx = TOWN_DIG.start.x - thing.x;
    const dz = TOWN_DIG.start.z - thing.z;
    const far = Math.hypot(dx, dz);
    const out = thing.reach - 0.3;
    return { x: thing.x + (dx / far) * out, z: thing.z + (dz / far) * out, yaw: Math.atan2(-dx, -dz) };
  }

  /**
   * What a child who knows the game does next, and the game as it stands for
   * it: in Digger Dig the digger is stood by the pile or the truck first, as
   * if it had been driven there. Null when there is nothing to do yet.
   */
  function rightMove(game: ActivityGame): { game: ActivityGame; move: Move | null } {
    switch (game.id) {
      case "digging": {
        const { state } = game;
        const moving = state.bucket === "scooping" || state.bucket === "tipping";
        if (state.phase !== "dig" || moving || state.truck.leaving !== null) return { game, move: null };
        const to = state.bucket === "empty" ? TOWN_DIG.pile : TOWN_DIG.truck;
        return { game: { id: "digging", state: { ...state, kart: parkedKart(beside(to), TOWN_DIG.world) } }, move: { press: "scoop" } };
      }
      case "stacking": {
        const press = game.state.played >= game.state.hook.busy ? stackGlow({ ...game.state, lit: true }) : null;
        return { game, move: press ? { press } : null };
      }
      case "bridging": {
        const { state } = game;
        if (state.phase !== "choose") return { game, move: null };
        const ditch = state.ditches[state.at];
        const gap = ditch.width - ditch.laid.reduce((sum, length) => sum + length, 0);
        return { game, move: { plank: state.choices.includes(gap) ? gap : state.choices[0] } };
      }
      case "weighing": {
        const press = weighGlow({ ...game.state, lit: true });
        return { game, move: press ? { press } : null };
      }
      case "rolling": {
        const press = rollGlow({ ...game.state, lit: true });
        return { game, move: press ? { press } : null };
      }
      case "piping": {
        const cell = game.state.phase === "turn" ? pipeGlow({ ...game.state, lit: true }) : null;
        return { game, move: cell === null ? null : { pipe: cell } };
      }
      default:
        return { game, move: null };
    }
  }

  /** Something a child might press at any moment, whether or not it helps. */
  function anyMove(game: ActivityGame, rng: Rng): { game: ActivityGame; move: Move | null } {
    const one = <T,>(from: readonly T[]): T => from[Math.floor(rng() * from.length)];
    switch (game.id) {
      case "digging":
        // Scoop pressed wherever the digger happens to be: at the pile, at the truck, or out on the quarry floor.
        return {
          game: { id: "digging", state: { ...game.state, kart: parkedKart(one([beside(TOWN_DIG.pile), beside(TOWN_DIG.truck), TOWN_DIG.start]), TOWN_DIG.world) } },
          move: { press: "scoop" },
        };
      case "stacking":
        return { game, move: { press: one(["left", "right", "down"] as const) } };
      case "bridging":
        return { game, move: game.state.choices.length ? { plank: one(game.state.choices) } : null };
      case "weighing":
        return { game, move: { press: one(["up", "down"] as const) } };
      case "rolling":
        return { game, move: { press: one(["up", "down", "go"] as const) } };
      case "piping":
        return { game, move: rng() < 0.5 ? { press: one(["left", "right", "up", "down", "go"] as const) } : { pipe: Math.floor(rng() * game.state.board.tiles.length) } };
      default:
        return { game, move: null };
    }
  }

  const make = (game: ActivityGame, move: Move): ActivityStep =>
    "press" in move ? pressActivity(game, move.press) : "plank" in move ? answerActivity(game, move.plank) : tapActivity(game, move.pipe);

  /** Every sound of a round, with the moment it was heard, and every press the game took that made no sound at once. */
  interface Round {
    sounds: { at: number; id: SfxId }[];
    unheard: string[];
  }

  /**
   * A whole round of one of the town's games, played by its own rules and
   * heard through the game's sounds as the game itself would be: each thing
   * that happens goes out as it does from the game's store. A careful child
   * makes each move that brings the game on as soon as it can be made; a
   * clumsy one takes its time, and two times in five presses whatever comes
   * to hand, at any moment.
   */
  function playRound(id: BuildingGameId, round: number, clumsy: boolean): Round {
    const rng = createRng(100 * round + (clumsy ? 7 : 0));
    const heardSounds: Round["sounds"] = [];
    const unheard: string[] = [];
    play.mockImplementation((sound) => {
      heardSounds.push({ at: Date.now(), id: sound });
    });
    const tell = (step: ActivityStep): ActivityGame => {
      if (step.events.length) keep(step.game, round);
      for (const event of step.events) happen(event);
      return step.game;
    };
    let game = startActivity(id, round, 7, 0);
    for (let frame = 1; game.state.phase !== "done"; frame++) {
      if (frame > 25 * 900) throw new Error(`${id}, round ${round}: the round never ends`);
      const next = !clumsy ? rightMove(game) : rng() >= 0.2 ? { game, move: null } : rng() < 0.4 ? anyMove(game, rng) : rightMove(game);
      game = next.game;
      if (next.move) {
        const step = make(game, next.move);
        const before = heardSounds.length;
        game = tell(step);
        if (step.events.length && heardSounds.length === before) unheard.push(`${JSON.stringify(next.move)} brought ${step.events.map((event) => event.event.type).join(", ")}`);
      }
      // The digger drives on up the new road by itself; the other games take nothing but the time.
      const pedals = game.id === "bridging" && game.state.phase === "drive" ? GO : IDLE;
      game = tell(tickActivity(game, frame * STEP, { ...pedals, milo: NOWHERE }));
      vi.advanceTimersByTime(ms(STEP));
    }
    vi.advanceTimersByTime(5000);
    return { sounds: heardSounds, unheard };
  }

  /** The chimes: the sounds a child is rewarded with, which are the loudest there are. */
  const CHIMES: readonly SfxId[] = ["correct", "ding", "win", "levelup", "star", "fountain"];

  /** The sounds of its own that each game cannot be played through without. */
  const ITS_SOUNDS: Record<BuildingGameId, readonly SfxId[]> = {
    digging: ["callout", "scoop", "sandpour", "tock", "correct"],
    stacking: ["callout", "winch", "stack", "correct"],
    bridging: ["callout", "tock", "winch", "plank", "correct", "rumble"],
    weighing: ["callout", "stack", "creak", "correct"],
    rolling: ["callout", "tock", "rumble", "stack", "correct"],
    piping: ["callout", "twist", "gurgle", "fountain", "correct"],
  };

  describe("played through by their own rules", () => {
    const rounds = [1, 2, 3].flatMap((round) => [false, true].map((clumsy) => ({ round, clumsy })));

    for (const id of BUILDING_GAMES) {
      it(
        `${MINIGAMES[id].title} sounds its own sounds, never two chimes or the same sound twice at one moment, and answers every press it takes`,
        () => {
          let oops = false;
          for (const { round, clumsy } of rounds) {
            const label = `${id}, round ${round}, ${clumsy ? "a clumsy" : "a careful"} child`;
            const { sounds, unheard } = playRound(id, round, clumsy);
            expect(unheard, label).toEqual([]);
            const ids = new Set(sounds.map((sound) => sound.id));
            for (const sound of ITS_SOUNDS[id]) expect(ids.has(sound), `${label}: ${sound}`).toBe(true);
            const moments = new Map<number, SfxId[]>();
            for (const sound of sounds) moments.set(sound.at, [...(moments.get(sound.at) ?? []), sound.id]);
            for (const [at, together] of moments) {
              expect(new Set(together).size, `${label}: ${together.join(" + ")} at ${at} ms`).toBe(together.length);
              expect(together.filter((sound) => CHIMES.includes(sound)).length, `${label}: ${together.join(" + ")} at ${at} ms`).toBeLessThanOrEqual(1);
            }
            oops = oops || ids.has("boop") || ids.has("tryagain");
          }
          // Somewhere in its three rounds a clumsy child hears the low note of a press that does nothing, or the gentle
          // sound of something that did not fit. Not for certain at the pipes or the scale, where a tap turns a pipe and
          // a brick too many only tips the beam: nothing is amiss there.
          if (id !== "piping" && id !== "weighing") expect(oops, id).toBe(true);
        },
        60_000,
      );
    }
  });

  describe("a sound still to come", () => {
    const placed: ActivityEvent = { game: "stacking", event: { type: "placed", block: CUBE, place: 0, height: 0, right: 1, need: 3 } };
    const lands = ms(STACKING.drop / 2);

    it("is never heard once the game is left", () => {
      playing("stacking");
      happen(placed);
      gameEvents.emit("activity-ended", { id: "stacking" });
      vi.advanceTimersByTime(5000);
      expect(played()).toEqual(["winch"]);
    });

    it("waits while the game is paused, and comes when it is played again, as late as it was paused for", () => {
      playing("stacking");
      happen(placed);
      vi.advanceTimersByTime(200);
      useGameStore.setState({ phase: "paused" });
      vi.advanceTimersByTime(60_000);
      expect(played()).toEqual(["winch"]);
      useGameStore.setState({ phase: "playing" });
      vi.advanceTimersByTime(lands - 200 - 1);
      expect(played()).toEqual(["winch"]);
      vi.advanceTimersByTime(1);
      expect(played()).toEqual(["winch", "stack", "correct"]);
    });

    it("is heard once only, however the game is paused and played again afterwards", () => {
      playing("stacking");
      happen(placed);
      vi.advanceTimersByTime(lands);
      expect(played()).toEqual(["winch", "stack", "correct"]);
      for (let pause = 0; pause < 2; pause++) {
        useGameStore.setState({ phase: "paused" });
        vi.advanceTimersByTime(3000);
        useGameStore.setState({ phase: "playing" });
        vi.advanceTimersByTime(3000);
      }
      expect(played()).toEqual(["winch", "stack", "correct"]);
    });

    it("is dropped if the game is left while it is paused", () => {
      playing("stacking");
      happen(placed);
      useGameStore.setState({ phase: "paused" });
      gameEvents.emit("activity-ended", { id: "stacking" });
      useGameStore.setState({ phase: "playing" });
      vi.advanceTimersByTime(5000);
      expect(played()).toEqual(["winch"]);
    });

    it("goes with a game given up for the title screen", () => {
      playing("stacking");
      happen(placed);
      useGameStore.setState({ phase: "paused" });
      useGameStore.setState({ phase: "menu" });
      useGameStore.setState({ phase: "playing" });
      vi.advanceTimersByTime(5000);
      expect(played()).toEqual(["winch"]);
    });

    it("is taken down with the game", () => {
      playing("stacking");
      happen(placed);
      disconnect();
      vi.advanceTimersByTime(5000);
      expect(played()).toEqual(["winch"]);
    });
  });

  // -------------------------------------------------------------------------
  // The friends' words
  // -------------------------------------------------------------------------

  describe("the friends' words", () => {
    it("are read aloud: the very words shown on screen", () => {
      const events: ActivityEvent[] = [
        { game: "digging", event: { type: "ask", boxes: 3, already: 0, first: true } },
        { game: "digging", event: { type: "tip", load: 2, boxes: 3 } },
        { game: "digging", event: { type: "full", right: 1, need: 3 } },
        { game: "digging", event: { type: "nudge", why: "far" } },
        { game: "digging", event: { type: "glow" } },
        { game: "digging", event: { type: "finish" } },
        { game: "stacking", event: { type: "ask", first: true } },
        { game: "stacking", event: { type: "placed", block: CUBE, place: 0, height: 0, right: 1, need: 3 } },
        { game: "stacking", event: { type: "slip", block: ROOF, place: 0, wanted: CUBE, slips: 1 } },
        { game: "stacking", event: { type: "nudge", why: "empty" } },
        { game: "stacking", event: { type: "glow" } },
        { game: "stacking", event: { type: "finish" } },
        { game: "bridging", event: { type: "ask", ditch: 0, first: true } },
        { game: "bridging", event: { type: "measure", ditch: 0, width: 3, gap: 3 } },
        { game: "bridging", event: { type: "choose", ditch: 0, gap: 3, choices: [2, 3, 4] } },
        { game: "bridging", event: { type: "laid", ditch: 0, length: 3, gap: 0 } },
        { game: "bridging", event: { type: "slip", chosen: 2, gap: 3, short: true, slips: 1 } },
        { game: "bridging", event: { type: "across", ditch: 0, right: 1, need: 3 } },
        { game: "bridging", event: { type: "glow" } },
        { game: "bridging", event: { type: "way", ditch: 0, over: false } },
        { game: "bridging", event: { type: "way", ditch: 0, over: true } },
        { game: "bridging", event: { type: "finish" } },
        { game: "weighing", event: { type: "ask", weight: 3, show: "bricks", count: 3, first: true } },
        { game: "weighing", event: { type: "tip", side: "left", bricks: 1, weight: 3 } },
        { game: "weighing", event: { type: "balanced", weight: 3, right: 1, need: 4 } },
        { game: "weighing", event: { type: "nudge", why: "empty" } },
        { game: "weighing", event: { type: "glow", press: "up" } },
        { game: "weighing", event: { type: "finish" } },
        { game: "rolling", event: { type: "ask", target: 2, first: true } },
        { game: "rolling", event: { type: "roll", notch: 2 } },
        { game: "rolling", event: { type: "stop", hit: false, short: true, by: 1 } },
        { game: "rolling", event: { type: "hit", right: 1, need: 3 } },
        { game: "rolling", event: { type: "nudge", why: "top" } },
        { game: "rolling", event: { type: "glow", press: "up" } },
        { game: "rolling", event: { type: "finish" } },
        { game: "piping", event: { type: "ask", across: 3, down: 2, first: true } },
        { game: "piping", event: { type: "joined", right: 1, need: 3 } },
        { game: "piping", event: { type: "glow", cell: 0 } },
        { game: "piping", event: { type: "finish" } },
      ];
      for (const event of events) {
        const game = playing(event.game as BuildingGameId);
        speak.mockClear();
        happen(event);
        const words = activityWords(event, game);
        expect(words, `${event.game} ${event.event.type}`).not.toBeNull();
        expect(said(), `${event.game} ${event.event.type}`).toEqual([spoken(words!)]);
        vi.advanceTimersByTime(10_000);
      }
    });

    it("leave out what passes quietly", () => {
      const quiet: ActivityEvent[] = [
        { game: "digging", event: { type: "scoop" } },
        { game: "digging", event: { type: "kart", event: bump(3) } },
        { game: "digging", event: { type: "done", passed: true } },
        { game: "stacking", event: { type: "swing", stop: 1 } },
        { game: "stacking", event: { type: "lift", block: CUBE, from: 0 } },
        { game: "stacking", event: { type: "back", block: CUBE, to: 0 } },
        { game: "stacking", event: { type: "done", passed: true } },
        { game: "bridging", event: { type: "kart", event: bump(3) } },
        { game: "bridging", event: { type: "done", passed: true } },
        { game: "weighing", event: { type: "add", bricks: 1 } },
        { game: "weighing", event: { type: "take", bricks: 0 } },
        { game: "weighing", event: { type: "done", passed: true } },
        { game: "rolling", event: { type: "set", notch: 2 } },
        { game: "rolling", event: { type: "stop", hit: true, short: false, by: 0 } },
        { game: "rolling", event: { type: "done", passed: true } },
        { game: "piping", event: { type: "move", cursor: 1 } },
        { game: "piping", event: { type: "turn", cell: 0, wet: 2 } },
        { game: "piping", event: { type: "done", passed: true } },
      ];
      for (const event of quiet) {
        playing(event.game as BuildingGameId);
        happen(event);
      }
      expect(said()).toEqual([]);
    });
  });

  describe("taking turns to talk", () => {
    /**
     * A friend's call, an answer that leaves it still to be answered (if the
     * game has one), and what settles it. `calls` marks a settling that is a
     * call of its own, which is heard whatever is being said.
     */
    interface Question {
      id: BuildingGameId;
      ask: ActivityEvent;
      other?: ActivityEvent;
      right: ActivityEvent;
      calls?: true;
    }
    const QUESTIONS: Question[] = [
      {
        id: "digging",
        ask: { game: "digging", event: { type: "ask", boxes: 3, already: 0, first: true } },
        other: { game: "digging", event: { type: "tip", load: 1, boxes: 3 } },
        right: { game: "digging", event: { type: "full", right: 1, need: 3 } },
      },
      {
        id: "stacking",
        ask: { game: "stacking", event: { type: "ask", first: true } },
        other: { game: "stacking", event: { type: "slip", block: ROOF, place: 0, wanted: CUBE, slips: 1 } },
        right: { game: "stacking", event: { type: "placed", block: CUBE, place: 0, height: 0, right: 1, need: 3 } },
      },
      {
        id: "bridging",
        ask: { game: "bridging", event: { type: "ask", ditch: 0, first: true } },
        right: { game: "bridging", event: { type: "measure", ditch: 0, width: 3, gap: 3 } },
        calls: true,
      },
      {
        id: "bridging",
        ask: { game: "bridging", event: { type: "choose", ditch: 0, gap: 3, choices: [2, 3, 4] } },
        other: { game: "bridging", event: { type: "slip", chosen: 2, gap: 3, short: true, slips: 1 } },
        right: { game: "bridging", event: { type: "laid", ditch: 0, length: 3, gap: 0 } },
      },
      {
        id: "weighing",
        ask: { game: "weighing", event: { type: "ask", weight: 3, show: "bricks", count: 3, first: true } },
        right: { game: "weighing", event: { type: "balanced", weight: 3, right: 1, need: 4 } },
      },
      {
        id: "rolling",
        ask: { game: "rolling", event: { type: "ask", target: 2, first: true } },
        other: { game: "rolling", event: { type: "stop", hit: false, short: true, by: 1 } },
        right: { game: "rolling", event: { type: "hit", right: 1, need: 3 } },
      },
      {
        id: "piping",
        ask: { game: "piping", event: { type: "ask", across: 3, down: 2, first: true } },
        right: { game: "piping", event: { type: "joined", right: 1, need: 3 } },
      },
    ];
    const label = (question: Question, answer: ActivityEvent) => `${question.id}: ${question.ask.event.type}, then ${answer.event.type}`;

    it("what is said of an answer follows straight after the call it answers, never over it", () => {
      for (const question of QUESTIONS) {
        for (const answer of question.other ? [question.other, question.right] : [question.right]) {
          const game = playing(question.id);
          const call = spoken(activityWords(question.ask, game)!);
          const reply = activityWords(answer, game)!.line;
          speak.mockClear();
          happen(question.ask);
          happen(answer);
          expect(said(), label(question, answer)).toEqual([call]);
          vi.advanceTimersByTime(sayingTime(call));
          expect(said(), label(question, answer)).toEqual([call, reply]);
          vi.advanceTimersByTime(60_000);
        }
      }
    });

    it("a call still waiting for the game's instruction is old news once it is done, and is never said", () => {
      for (const question of QUESTIONS) {
        const game = playing(question.id);
        const instruction = MINIGAMES[question.id].instruction;
        speak.mockClear();
        gameEvents.emit("minigame-started", { id: question.id, round: 1, instruction });
        happen(question.ask);
        happen(question.right);
        vi.advanceTimersByTime(60_000);
        // What Hazel measured is still told once the instruction is over: the question to come asks for it.
        const told = question.calls ? [instruction, activityWords(question.right, game)!.line] : [instruction];
        expect(said(), label(question, question.right)).toEqual(told);
      }
    });

    it("a call still waiting is still said after an answer that leaves it to be answered", () => {
      for (const question of QUESTIONS) {
        if (!question.other) continue;
        const game = playing(question.id);
        const instruction = MINIGAMES[question.id].instruction;
        speak.mockClear();
        gameEvents.emit("minigame-started", { id: question.id, round: 1, instruction });
        happen(question.ask);
        happen(question.other);
        vi.advanceTimersByTime(sayingTime(instruction));
        expect(said(), label(question, question.other)).toEqual([instruction, spoken(activityWords(question.ask, game)!)]);
        vi.advanceTimersByTime(60_000);
      }
    });

    it("each brick on the scale is counted the moment it lands, the newest count over the last, and the scale coming level is told at once", () => {
      const game = playing("weighing");
      const tip = (bricks: number, side: "left" | "level"): ActivityEvent => ({ game: "weighing", event: { type: "tip", side, bricks, weight: 3 } });
      const level: ActivityEvent = { game: "weighing", event: { type: "balanced", weight: 3, right: 1, need: 4 } };
      const line = (event: ActivityEvent) => activityWords(event, game)!.line;
      speak.mockClear();
      happen(tip(1, "left"));
      vi.advanceTimersByTime(700);
      happen(tip(2, "left"));
      vi.advanceTimersByTime(700);
      happen(tip(3, "level"));
      expect(said()).toEqual([line(tip(1, "left")), line(tip(2, "left")), line(tip(3, "level"))]);
      // The beam comes to rest a moment after the last brick.
      vi.advanceTimersByTime(600);
      happen(level);
      expect(said()).toEqual([line(tip(1, "left")), line(tip(2, "left")), line(tip(3, "level")), line(level)]);
    });

    it("a scoop's count waits for Digby's call to be heard, and is not lost", () => {
      const game = playing("digging");
      const ask: ActivityEvent = { game: "digging", event: { type: "ask", boxes: 3, already: 0, first: true } };
      const tip: ActivityEvent = { game: "digging", event: { type: "tip", load: 1, boxes: 3 } };
      const call = spoken(activityWords(ask, game)!);
      speak.mockClear();
      happen(ask);
      happen(tip);
      expect(said()).toEqual([call]);
      vi.advanceTimersByTime(sayingTime(call));
      expect(said()).toEqual([call, activityWords(tip, game)!.line]);
    });

    describe("Hazel's call to drive up to the first ditch", () => {
      const ask: ActivityEvent = { game: "bridging", event: { type: "ask", ditch: 0, first: true } };
      const measure: ActivityEvent = { game: "bridging", event: { type: "measure", ditch: 0, width: 3, gap: 3 } };
      const choose: ActivityEvent = { game: "bridging", event: { type: "choose", ditch: 0, gap: 3, choices: [2, 3, 4] } };
      const instruction = MINIGAMES.bridging.instruction;
      /** The quickest a digger gets from the start of the new road to its first ditch, with the pedal down all the way. */
      const STRAIGHT_THERE = 4200;

      // A game begins with its instruction whichever round a child has got to, and so does a round tried again.
      it.each([1, 2, 3])(
        "only repeats the game's instruction when round %i begins with it, so it is not said after it: what Hazel measures is heard even by a child who drives straight there",
        (round) => {
          const game = playing("bridging", round);
          speak.mockClear();
          gameEvents.emit("minigame-started", { id: "bridging", round, instruction });
          happen(ask);
          vi.advanceTimersByTime(STRAIGHT_THERE);
          expect(said()).toEqual([instruction]);
          happen(measure);
          vi.advanceTimersByTime(ms(BRIDGING.measure));
          happen(choose);
          vi.advanceTimersByTime(60_000);
          expect(said()).toEqual([instruction, spoken(activityWords(measure, game)!), spoken(activityWords(choose, game)!)]);
        },
      );

      it("is said in a round that begins with no more than its number, and what Hazel measures still follows it", () => {
        const game = playing("bridging", 2);
        const call = spoken(activityWords(ask, game)!);
        speak.mockClear();
        gameEvents.emit("minigame-started", { id: "bridging", round: 2, instruction: "Round 2!" });
        happen(ask);
        vi.advanceTimersByTime(STRAIGHT_THERE);
        expect(said()).toEqual(["Round 2!", call]);
        happen(measure);
        vi.advanceTimersByTime(ms(BRIDGING.measure));
        happen(choose);
        vi.advanceTimersByTime(60_000);
        expect(said()).toEqual(["Round 2!", call, spoken(activityWords(measure, game)!), spoken(activityWords(choose, game)!)]);
      });

      it("is said again in the round after one that began with the instruction", () => {
        const game = playing("bridging");
        speak.mockClear();
        gameEvents.emit("minigame-started", { id: "bridging", round: 1, instruction });
        vi.advanceTimersByTime(60_000);
        playing("bridging", 2);
        gameEvents.emit("minigame-started", { id: "bridging", round: 2, instruction: "Round 2!" });
        happen(ask);
        vi.advanceTimersByTime(60_000);
        expect(said()).toEqual([instruction, "Round 2!", spoken(activityWords(ask, game)!)]);
      });

      it("is said after all if the instruction is over by the time she calls", () => {
        const game = playing("bridging");
        speak.mockClear();
        gameEvents.emit("minigame-started", { id: "bridging", round: 1, instruction });
        vi.advanceTimersByTime(sayingTime(instruction));
        happen(ask);
        expect(said()).toEqual([instruction, spoken(activityWords(ask, game)!)]);
      });

      it("is the only call kept back: the call on to the next ditch waits for the drive across to be told, and is said", () => {
        const game = playing("bridging");
        const across: ActivityEvent = { game: "bridging", event: { type: "across", ditch: 0, right: 1, need: 3 } };
        const next: ActivityEvent = { game: "bridging", event: { type: "ask", ditch: 1, first: false } };
        const over = spoken(activityWords(across, game)!);
        speak.mockClear();
        gameEvents.emit("minigame-started", { id: "bridging", round: 1, instruction });
        vi.advanceTimersByTime(sayingTime(instruction));
        happen(across);
        happen(next);
        expect(said()).toEqual([instruction, over]);
        vi.advanceTimersByTime(sayingTime(over));
        expect(said()).toEqual([instruction, over, spoken(activityWords(next, game)!)]);
      });
    });

    it("the cheer at the end waits for what is said of the last piece of work", () => {
      const ends: [BuildingGameId, ActivityEvent][] = [
        ["digging", { game: "digging", event: { type: "full", right: 3, need: 3 } }],
        ["stacking", { game: "stacking", event: { type: "placed", block: CUBE, place: 0, height: 0, right: 3, need: 3 } }],
        ["bridging", { game: "bridging", event: { type: "across", ditch: 2, right: 3, need: 3 } }],
        ["weighing", { game: "weighing", event: { type: "balanced", weight: 3, right: 4, need: 4 } }],
        ["rolling", { game: "rolling", event: { type: "hit", right: 3, need: 3 } }],
        ["piping", { game: "piping", event: { type: "joined", right: 3, need: 3 } }],
      ];
      for (const [id, last] of ends) {
        const game = playing(id);
        const finish = { game: id, event: { type: "finish" } } as ActivityEvent;
        const lastWords = activityWords(last, game)!.line;
        speak.mockClear();
        happen(last);
        happen(finish);
        expect(said(), id).toEqual([lastWords]);
        vi.advanceTimersByTime(sayingTime(lastWords) - 1);
        expect(said(), id).toEqual([lastWords]);
        vi.advanceTimersByTime(1);
        expect(said(), id).toEqual([lastWords, activityWords(finish, game)!.line]);
        vi.advanceTimersByTime(60_000);
      }
    });
  });
});

describe("the digger", () => {
  /** Milo in the digger's seat, between the games. */
  const digging = (speed: number) =>
    useGameStore.setState({ phase: "playing", activity: null, drive: { kart: { ...parkedKart(DIGGER_HOME, TOWN_ROADS), speed }, mode: "driving", time: 0 } });
  /** Milo at the wheel of his kart in Turbo Canyon. */
  const karting = (speed: number) => {
    useProgressStore.setState({ world: "canyon" });
    useGameStore.setState({ phase: "playing", activity: null, drive: { kart: { ...parkedKart(KART_HOME, CANYON_ROADS), speed }, mode: "driving", time: 0 } });
  };
  /** The hum the engine was last told to make, or null for none. */
  const hum = () => setEngine.mock.lastCall?.[0];
  /** As fast as the digger goes in its low gear. */
  const TOP = KART.top * DIGGER.gear;

  it("starts up and stops with the kart's own sounds, played lower and slower: a heavier machine", () => {
    gameEvents.emit("kart-in", {});
    gameEvents.emit("kart-out", {});
    expect(played()).toEqual(["rev", "putter"]);
    for (const rate of rates()) {
      expect(rate).toBeLessThan(0.9);
      expect(rate).toBeGreaterThanOrEqual(0.6);
    }
    useProgressStore.setState({ world: "canyon" });
    play.mockClear();
    gameEvents.emit("kart-in", {});
    gameEvents.emit("kart-out", {});
    expect(played()).toEqual(["rev", "putter"]);
    expect(rates()).toEqual([1, 1]);
  });

  it("hums from a low idle up to its full note at the top of its low gear, and no higher", () => {
    digging(0);
    expect(hum()).toEqual({ rate: 0.6, volume: 0.35 });
    digging(TOP / 2);
    const half = hum()!;
    digging(TOP);
    expect(hum()).toEqual({ rate: 1.1, volume: 0.8 });
    expect(half.rate).toBeGreaterThan(0.6);
    expect(half.rate).toBeLessThan(1.1);
    expect(half.volume).toBeGreaterThan(0.35);
    expect(half.volume).toBeLessThan(0.8);
    // Rolling faster than its gear drives it, it hums no higher.
    digging(KART.top);
    expect(hum()).toEqual({ rate: 1.1, volume: 0.8 });
    // Backing up, it hums as it does going forwards.
    digging(-TOP / 2);
    expect(hum()).toEqual(half);
  });

  it("hums lower in the digger than in the kart, and softer, at every pace", () => {
    for (const pace of [0, 0.25, 0.5, 0.75, 1]) {
      useProgressStore.setState({ world: "town" });
      digging(TOP * pace);
      const digger = hum()!;
      karting(KART.top * pace);
      const kart = hum()!;
      expect(digger.rate, `pace ${pace}`).toBeLessThan(kart.rate);
      expect(digger.volume, `pace ${pace}`).toBeLessThan(kart.volume);
    }
  });

  it("hums in the two games played in the digger, and is silent at the four machines", () => {
    for (const id of BUILDING_GAMES) {
      const game = playing(id);
      useGameStore.setState({ phase: "playing" });
      if (id === "digging" || id === "bridging") expect(hum(), id).toEqual({ rate: 0.6, volume: 0.35 });
      else expect(hum(), id).toBeNull();
      expect(game.id).toBe(id);
    }
  });

  it("is told only when its hum would change", () => {
    digging(2);
    const told = setEngine.mock.calls.length;
    digging(2.01);
    expect(setEngine.mock.calls.length).toBe(told);
    digging(6);
    expect(setEngine.mock.calls.length).toBe(told + 1);
  });
});
