/**
 * Pretend children who play the garden's six games through the hub, for the
 * tests: one who does it well, one who muddles through the ends of everything
 * and makes some slips first, and one who waits quietly for help each time.
 */
import { drumWaits } from "@/game/logic/beatAndRest";
import { angleDelta, clamp } from "@/game/core/math";
import { activityOutcome, answerActivity, pressActivity, startActivity, tapActivity, tickActivity, type ActivityEvent, type ActivityGame, type ActivityPress } from "@/game/logic/activities";
import { dewToward } from "@/game/logic/doubleDew";
import type { FlightHands } from "@/game/logic/dragonflyFlight";
import { lapsGuide, nextRing } from "@/game/logic/pondLaps";
import { sliceToward } from "@/game/logic/petalCake";
import { plantToward } from "@/game/logic/seedRows";
import type { GardenGameId } from "@/game/world/types";

export type GardenMood = "deft" | "muddled" | "quiet";
type Step = { game: ActivityGame; events: ActivityEvent[] };
export type Heard = [event: ActivityEvent, game: ActivityGame];

/** Hands that fly Shimmer to her next ring; `lifts` false never goes up or down. */
export function pondHands(game: ActivityGame, lifts = true): FlightHands | null {
  if (game.id !== "skimming") return null;
  const to = nextRing(game.state) ?? lapsGuide(game.state);
  const { x, y, z, yaw } = game.state.flyer;
  return { go: 1, turn: clamp(-angleDelta(yaw, Math.atan2(to.x - x, to.z - z)) * 3, -1, 1), lift: lifts ? clamp(to.y - y, -1, 1) : 0 };
}

const times = (press: ActivityPress, n: number): ActivityPress[] => Array.from({ length: n }, () => press);

/** What a muddled child presses before anything else in a round. */
const FIRST: Partial<Record<GardenGameId, readonly ActivityPress[]>> = {
  planting: [...times("up", 10), "go", ...times("down", 10), ...times("right", 12), ...times("left", 12), "go", "go", "go"],
  doubling: [...times("down", 14), ...times("left", 14), "go", ...times("up", 14), ...times("right", 14), "go", "go", "go"],
  slicing: [...times("left", 12), ...times("down", 6), "go", ...times("right", 12), ...times("up", 6), "go", "go", "go"],
  mirroring: ["left", "up", "right", "down", "go"],
};

/** A child of one mood, asked once a frame what to do; null for nothing just now. */
function child(mood: GardenMood): (game: ActivityGame) => Step | null {
  let first: ActivityPress[] | null = null;
  let bandCalls = 0;
  return (game) => {
    if (mood === "muddled") {
      first ??= [...(FIRST[game.id as GardenGameId] ?? [])];
      if (first.length > 0 && (game.state.phase === "set" || game.state.phase === "paint")) return pressActivity(game, first.shift()!);
    }
    switch (game.id) {
      case "planting":
      case "doubling": {
        const s = game.state;
        if (s.phase !== "set" || (mood === "quiet" && !s.lit)) return null;
        if (s.round !== 2) return pressActivity(game, game.id === "planting" ? plantToward(game.state) : dewToward(game.state));
        const answer = game.id === "planting" ? game.state.ask.rows * game.state.ask.each : game.state.one * 2;
        const other = mood === "muddled" ? s.choices.find((n) => n !== answer && !s.tried.includes(n)) : undefined;
        return answerActivity(game, other ?? answer);
      }
      case "mirroring": {
        const s = game.state;
        if (s.phase !== "paint" || (mood === "quiet" && !s.lit)) return null;
        const cell = s.pattern.findIndex((color, i) => s.wing[i] !== color);
        return cell < 0 ? null : tapActivity(game, cell);
      }
      case "slicing":
        if (game.state.phase !== "set" || (mood === "quiet" && !game.state.lit)) return null;
        return pressActivity(game, sliceToward(game.state));
      case "drumming": {
        const s = game.state;
        if (s.phase === "make") {
          const beats = s.row.filter(Boolean).length;
          // The muddled child has the band play a row with nothing in it, and then one with no rest.
          if (mood === "muddled" && bandCalls === 0) {
            bandCalls = 1;
            return pressActivity(game, "up");
          }
          if (mood === "muddled" && bandCalls === 1) {
            if (beats < s.row.length) return tapActivity(game, s.row.indexOf(false));
            bandCalls = 2;
            return pressActivity(game, "up");
          }
          if (mood === "muddled" && bandCalls === 2) {
            bandCalls = 3;
            return pressActivity(game, "left");
          }
          if (beats === 0) return tapActivity(game, 0);
          return beats === s.row.length ? tapActivity(game, 1) : pressActivity(game, "up");
        }
        if (s.phase !== "turn") return null;
        if (s.going === null) return mood === "quiet" && s.time - s.since < 3 ? null : pressActivity(game, "go");
        if (s.at < 0 || s.tapped.includes(s.at)) return null;
        const beat = s.row[s.at];
        if (mood === "muddled" && !drumWaits(s)) {
          // First taps in the rests, then leaves beats out.
          if (s.tries % 2 === 0) return !beat && s.extra === 0 ? pressActivity(game, "go") : beat ? pressActivity(game, "go") : null;
          return null;
        }
        return beat ? pressActivity(game, "go") : null;
      }
      default:
        return null;
    }
  };
}

/** Plays one game from its start until it is over, telling each event with the game just after it. */
export function playGarden(id: GardenGameId, round: number, seed: number, mood: GardenMood, seconds = 600): { game: ActivityGame; heard: Heard[] } {
  const heard: Heard[] = [];
  const act = child(mood);
  let game = startActivity(id, round, seed, 0);
  const take = (step: Step) => {
    game = step.game;
    for (const event of step.events) heard.push([event, game]);
  };
  const DT = 1 / 30;
  for (let now = DT; now < seconds && activityOutcome(game) === null; now += DT) {
    let flight = pondHands(game, mood !== "muddled");
    // A quiet child only hovers for a while; a muddled one flies off from the pond first.
    if (flight && mood === "quiet" && now < 25) flight = { go: 0, turn: 0, lift: 0 };
    if (flight && mood === "muddled" && now < 20) flight = { go: 1, turn: 0, lift: 1 };
    take(tickActivity(game, now, { steer: 0, throttle: 0, brake: 0, milo: { x: 0, z: 0 }, flight }));
    const step = act(game);
    if (step) take(step);
  }
  return { game, heard };
}
