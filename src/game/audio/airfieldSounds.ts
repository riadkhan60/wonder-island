/**
 * What Skylark Airfield sounds like: Buttercup's propeller, her loops and her
 * landings, Milo's parachute, the wind, and the island's six games. A row of
 * gold rings climbs note by note; the puffs of a picture in the sky climb a
 * whole scale that comes home as it is finished; a crate clonks lower the
 * further out it is put, for it counts for more there. The right answer chimes
 * and another one makes the same gentle sound as in every other game, and a
 * skylark goes up for each game finished.
 */
import { clamp } from "@/game/core/math";
import type { ActivityEvent } from "@/game/logic/activities";
import { LOADING } from "@/game/logic/levelLoad";
import { PLANE, type Plane, type PlaneEvent } from "@/game/logic/plane";
import type { RingWay } from "@/game/logic/ringRace";
import type { AirfieldGameId } from "@/game/world/types";
import type { EngineSound } from "./audio";
import type { Sound } from "./townSounds";

type AirfieldEvent = Extract<ActivityEvent, { game: AirfieldGameId }>;
type Knock = (speed: number) => Sound;

const OTHER: Sound = ["tryagain"];
const RIGHT: Sound = ["correct"];
const ASKED: Sound[] = [["callout"]];

/** So many semitones up, as how much faster a sound is played. */
const up = (semitones: number): number => 2 ** (semitones / 12);
/** The same sound a moment later. */
const after = ([id, options = {}]: Sound, ms: number): Sound => [id, options, ms];

/** The rings of a row climb the five notes that always sound well together, an octave and a bit in all; the rest of a long row stays up there. */
const ROW = [0, 2, 4, 7, 9, 12, 14] as const;
const ringPitch = (row: number): number => up(ROW[clamp(Math.round(row), 1, ROW.length) - 1]);

/**
 * The numbers of a picture climb a major scale and end on its high home note
 * whichever picture it is, so the note of a number goes by how many are still
 * to come. That home note is the one that the island's tune comes home to.
 */
const HOME = 4;
const DOWN_THE_SCALE = [0, 1, 3, 5, 7, 8, 10] as const;
const puffPitch = (left: number): number => up(HOME - DOWN_THE_SCALE[left % 7] - 12 * Math.floor(left / 7));

/** A ring further up is called a little higher, one further down a little lower. */
const CALLED: Partial<Record<RingWay, number>> = { up: 1.25, down: 0.8 };

/** The further out a hold, the lower it sounds. */
const holdPitch = (at: number): number => 1.3 - 0.13 * at;

/** What follows on something else is heard this long after it, in milliseconds. */
const LANDED = 220;
const RADIOED = 260;
/** A crate is on its way to its hold for so long; as it stands there it clonks, and what comes of the load is told. */
const STANDS = Math.round(LOADING.hop * 1000);
const stowed = (at: number): Sound[] => [
  ["pick", { rate: holdPitch(at) }],
  ["stack", { rate: holdPitch(at) }, STANDS],
];

/** What Buttercup sounds like as something happens to her, in the race as between the games. */
export function planeSounds(event: PlaneEvent, knock: Knock): Sound[] {
  switch (event.type) {
    case "bump":
      return [knock(event.speed)];
    case "takeoff":
      return [["takeoff"]];
    case "land":
      return event.water ? [["splash", { rate: 0.85 }]] : [["touchdown"]];
    case "loop":
      return [["looping"]];
    // One wing, and the other.
    case "waggle":
      return [
        ["swish", { rate: 0.85, volume: 0.7 }],
        ["swish", { rate: 1, volume: 0.7, each: true }, Math.round(PLANE.waggleTime * 500)],
      ];
    case "edge":
      return [["gust"]];
  }
}

export function airfieldSounds(activity: AirfieldEvent, knock: Knock): Sound[] {
  // What every one of them has in common.
  if (activity.event.type === "finish") return [["skylark"]];
  switch (activity.game) {
    case "zooming": {
      const event = activity.event;
      switch (event.type) {
        case "ready":
          return [["boop"], ["boop", {}, 1500]];
        case "go":
          return [["boop", { rate: 2 }]];
        case "plane":
          return planeSounds(event.event, knock);
        case "ring":
          return [["skyring", { rate: ringPitch(event.row) }]];
        case "call":
          return [["callout", { rate: CALLED[event.way] ?? 1 }]];
        case "lap":
          return [[event.left === 1 ? "ding" : "lap"]];
        case "passed":
          return [["nyoom", { volume: 0.8 }]];
        default:
          return [];
      }
    }
    case "drawing": {
      const event = activity.event;
      switch (event.type) {
        case "ask":
          return ASKED;
        case "puff":
          return [["skypuff", { rate: puffPitch(event.left) }]];
        case "other":
          return [OTHER];
        default:
          return [];
      }
    }
    case "posting": {
      const event = activity.event;
      switch (event.type) {
        case "ask":
          return ASKED;
        // Its parachute is a small one.
        case "drop":
          return [["chute", { rate: 1.5, volume: 0.6 }]];
        case "post":
          return [["pomp"], after(RIGHT, LANDED)];
        case "other":
          return [["pomp"], after(OTHER, LANDED)];
        case "splash":
          return [["splash"], after(OTHER, LANDED)];
        default:
          return [];
      }
    }
    case "spotting": {
      const event = activity.event;
      switch (event.type) {
        case "ask":
          return ASKED;
        case "click":
          return [["camera"]];
        case "snap":
          return [RIGHT];
        case "other":
        case "nothing":
          return [OTHER];
        default:
          return [];
      }
    }
    case "landing": {
      const event = activity.event;
      switch (event.type) {
        case "ask":
          return ASKED;
        case "call":
          return [["radio"]];
        case "land":
          return [after(RIGHT, RADIOED)];
        case "other":
          return [after(OTHER, RADIOED)];
        default:
          return [];
      }
    }
    case "balancing": {
      const event = activity.event;
      switch (event.type) {
        case "ask":
          return ASKED;
        case "put":
        case "move":
          return stowed(event.at);
        case "take":
          return [["pick", { rate: holdPitch(event.at) }]];
        case "level":
          return [after(RIGHT, STANDS + 120)];
        case "tips":
          return [["creak", { rate: 0.8 }, STANDS - 100], after(OTHER, STANDS + 450)];
        // With a crate still to come she is down at that end already, or level.
        case "spare":
          return [...(event.over ? [["creak", { rate: 0.8 }, STANDS - 100] satisfies Sound] : []), after(OTHER, STANDS + 450)];
        default:
          return [];
      }
    }
  }
}

/** What comes of something the child tried, right or not: said as an answer, ahead of a quick word. In the race every ring leads straight to the next, so there is nothing to answer. */
const TRIED: Readonly<Record<AirfieldGameId, ReadonlySet<string>>> = {
  zooming: new Set(),
  drawing: new Set(["puff", "other"]),
  posting: new Set(["post", "other", "splash"]),
  spotting: new Set(["snap", "other", "nothing"]),
  landing: new Set(["land", "other"]),
  balancing: new Set(["spare", "tips", "level"]),
};
export const answersAirfieldCall = (activity: AirfieldEvent): boolean => TRIED[activity.game].has(activity.event.type);

/**
 * Whether what was asked is old news with it. After another try it is still to
 * be done, so it must still be heard; so it is with the first of two parcels,
 * and as a count is begun, for what is asked says what to count on in.
 */
export function settlesAirfieldCall({ game, event }: AirfieldEvent): boolean {
  switch (event.type) {
    case "snap":
    case "land":
    case "level":
      return game !== "zooming";
    case "puff":
      return !event.first;
    case "post":
      return event.left === 0;
    default:
      return false;
  }
}

/**
 * Whose turn it is when Amelia calls the next ring: it is only two seconds
 * off, which is no time to wait for a quick word to be over. So her call takes
 * over from it, as what is said of an answer does, and is not cut off by the
 * next. Null for all the rest, which is told as others of its kind are.
 */
export function airfieldTurn(activity: ActivityEvent): "answer" | null {
  return activity.game === "zooming" && activity.event.type === "call" ? "answer" : null;
}

/** Milo hops out of her in the air, and his parachute opens over him. */
export const JUMPS_OUT: readonly Sound[] = [["jump"], ["chute", {}, 260]];

/** His parachute opens by itself as he steps off a cloud, or as the big fan's wind lifts him. */
export const chuteSounds = (lifted: boolean): Sound[] => (lifted ? [["gust", { volume: 0.8 }], ["chute", {}, 340]] : [["chute"]]);

/** A plane that was called down touches the runway: lighter than Buttercup, and further off. */
export const CALLED_DOWN: Sound = ["touchdown", { rate: 1.15, volume: 0.6 }];

/** How loud Buttercup is as she comes home by herself, so far from Milo: softer and softer, and beyond the far end of the runway not at all. */
export function heardFrom(far: number): number {
  const near = 1 - far / 80;
  return near <= 0 ? 0 : near * near;
}

/**
 * Buttercup's hum: a soft purr as she stands, higher and louder with her
 * speed, forwards or backwards; in the air a little higher as she climbs, and
 * a little lower and softer as she sinks. The numbers are rounded, so that it
 * changes only every so often.
 */
export function planeHum({ speed, lift }: Pick<Plane, "speed" | "lift">): EngineSound {
  const pace = Math.abs(speed) / PLANE.cruise;
  const climb = clamp(lift > 0 ? lift / PLANE.up : lift / PLANE.down, -1, 1);
  const rate = 0.7 + 0.5 * Math.min(1.3, pace) + 0.08 * climb;
  const volume = 0.3 + 0.55 * Math.min(1, pace) + 0.1 * Math.min(0, climb);
  return { id: "engine-plane", rate: Math.round(rate * 50) / 50, volume: Math.round(volume * 20) / 20 };
}
