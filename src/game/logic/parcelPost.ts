/**
 * Parcel Post of Turbo Canyon, with Humphrey the camel.
 *
 * Eight houses stand round the island, one at each point of the compass from
 * the post office in the middle. Humphrey hands Milo three parcels, one at a
 * time, each for a house named by where it stands: "the north-east house".
 * The kart is the child's to drive wherever they like, and a parcel is handed
 * over by pulling up beside the mailbox of its house.
 *
 * In the first round the houses are north, east, south and west; in the
 * second, any of the eight; in the third the house is not named but worked
 * out from a turn: "from north, a quarter turn clockwise".
 *
 * There is no clock and nothing to lose. Pulling up at another house, Milo is
 * told which house that is, and it is marked. After two such stops, or a long
 * while of driving about, the right house lights up; after three, or a longer
 * while, an arrow shows the way to it: a way a kart can drive, round the
 * buildings, rocks and tyre walls in between.
 */
import { createRng, pick, randInt } from "@/game/core/rng";
import { MAIN_POINTS, turned, type CompassPoint } from "@/game/world/compass";
import { IDLE, parkedKart, stepKart, type Kart, type KartEvent, type KartInput, type KartWorld } from "./kart";
import { aimAlong, wayMap, wayTo, type Way, type WayMap } from "./kartWay";
import { onItsWay } from "./idling";
import { WAIT } from "./waiting";

/** A house to take a parcel to: the point of the compass it stands at, and where its mailbox is. */
export interface PostHouse {
  point: CompassPoint;
  x: number;
  z: number;
}

/** Where the game is played: ground to drive on, the houses round it, and where the kart starts. */
export interface PostCourse {
  world: KartWorld;
  start: { x: number; z: number; yaw: number };
  houses: readonly PostHouse[];
}

/** A turn on the compass: from one point, so many quarters round, one way or the other. */
export interface Turn {
  from: CompassPoint;
  quarters: 1 | 2 | 3;
  clockwise: boolean;
}

/** What Milo is told about a parcel. */
export interface Clue {
  /** The house it is for. */
  house: CompassPoint;
  /** In the last round the house is not named: this is the turn that leads to it. */
  turn: Turn | null;
}

/** How the game is played, in metres and seconds. */
export const PARCELS = {
  /** Parcels delivered that finish a game. */
  need: 3,
  /** A kart is at a mailbox with its middle within this of it. */
  reach: 5.5,
  /** It has pulled up there when it has gone slower than this for this long: longer than a kart is slow for when it only stops to back away. */
  slow: 1,
  settle: 0.6,
  /** After this many stops at other houses with one parcel, or this long with it without getting nearer, the right house lights up. */
  glowAfter: 2,
  glowTime: WAIT.help,
  /** After this many, or this long, an arrow shows the way. */
  leadAfter: 3,
  leadTime: 40,
  /** The game is done only once there has been this long for a cheer. */
  cheer: 2.4,
} as const;

/** The last round, in which the house is to be worked out. */
const ROUNDS = 3;

export type PostPhase = "drive" | "finish" | "done";

export interface PostState {
  phase: PostPhase;
  round: number;
  seed: number;
  time: number;
  /** The game's own clock, which stands still whenever the game does. */
  played: number;
  /** When this part of the game began: this parcel was handed to Milo, or the last one was delivered. */
  since: number;
  kart: Kart;
  /** The parcel being carried, and whether Milo has been told of it yet. */
  clue: Clue;
  said: boolean;
  /** The house of every parcel so far: the one being carried is the last. */
  asked: readonly CompassPoint[];
  /** How many parcels have been delivered. */
  right: number;
  /** The other houses the kart has pulled up at with this parcel, and how many such stops that has been. */
  tried: readonly CompassPoint[];
  stops: number;
  /** How long the kart has been going slowly enough to have pulled up. */
  still: number;
  /** The house this stop has already been taken up with: it counts for nothing more until the kart has been away from its mailbox. */
  spent: CompassPoint | null;
}

export type PostEvent =
  /** A parcel is handed to Milo: the first of the game, or the next after one is delivered. */
  | { type: "ask"; clue: Clue; parcel: number; first: boolean }
  /** The parcel is at its house; `right` is how many that makes. */
  | { type: "delivered"; house: CompassPoint; right: number; need: number }
  /** The kart has pulled up at another house; `stops` is how many times that makes with this parcel. */
  | { type: "other"; house: CompassPoint; stops: number }
  /** The right house has lit up. */
  | { type: "glow" }
  /** An arrow now shows the way to it. */
  | { type: "lead" }
  /** Something happened to the kart, for the sound of it. */
  | { type: "kart"; event: KartEvent }
  /** The last parcel is delivered. */
  | { type: "finish" }
  | { type: "done"; passed: true };

/** The longest pause made up for, in seconds: the kart takes a long moment in short steps of its own. */
const MAX_GAP = 0.1;

/**
 * A parcel for a house that has had none yet in this game: one of the four
 * main points in the first round, any house after that. Where every house
 * has had one, any but the house of the parcel before.
 */
function posed(round: number, seed: number, asked: readonly CompassPoint[], course: PostCourse): Clue {
  const rng = createRng(seed + asked.length * 7919);
  const open = course.houses.map((house) => house.point).filter((point) => round > 1 || MAIN_POINTS.includes(point));
  const fresh = open.filter((point) => !asked.includes(point));
  const house = pick(rng, fresh.length > 0 ? fresh : open.filter((point) => point !== asked[asked.length - 1]));
  if (round < ROUNDS) return { house, turn: null };
  const quarters = randInt(rng, 1, 3) as 1 | 2 | 3;
  const clockwise = rng() < 0.5;
  return { house, turn: { from: turned(house, quarters, !clockwise), quarters, clockwise } };
}

/** A game of Parcel Post about to begin: the kart standing by the post office, and the first parcel ready to be handed over. */
export function startPost(round: number, seed: number, now: number, course: PostCourse): PostState {
  // A round there is none of is played like the nearest there is.
  const played = Math.max(1, Math.min(ROUNDS, round));
  const clue = posed(played, seed, [], course);
  // What a kart can drive over is worked out now, while the first parcel is handed over, so that an arrow later shows without a pause.
  waysOver(course);
  return {
    phase: "drive",
    round: played,
    seed,
    time: now,
    played: 0,
    since: 0,
    kart: parkedKart(course.start, course.world),
    clue,
    said: false,
    asked: [clue.house],
    right: 0,
    tried: [],
    stops: 0,
    still: 0,
    spent: null,
  };
}

/** How a game is going: how many parcels are delivered, and whether that finishes the round. */
export function postResult(state: PostState): { right: number; need: number; passed: boolean } {
  return { right: state.right, need: PARCELS.need, passed: state.right >= PARCELS.need };
}

/** How much help the parcel being carried has come to: none, the right house lit up, or the way shown as well. */
function help(state: PostState): 0 | 1 | 2 {
  const carried = state.played - state.since;
  if (state.stops >= PARCELS.leadAfter || carried >= PARCELS.leadTime) return 2;
  if (state.stops >= PARCELS.glowAfter || carried >= PARCELS.glowTime) return 1;
  return 0;
}

/** How a house looks: lit up as the one to go to, with its parcel delivered, marked as one already tried with this parcel, or plain. */
export function houseLook(state: PostState, point: CompassPoint): "plain" | "glow" | "tried" | "done" {
  if (state.phase === "drive" && point === state.clue.house) return help(state) >= 1 ? "glow" : "plain";
  if (state.asked.slice(0, state.right).includes(point)) return "done";
  return state.tried.includes(point) ? "tried" : "plain";
}

/** How far past the houses and the start the ground that ways are found over reaches. */
const WAY_MARGIN = 24;

/** How near its mailbox a way leads: well inside the reach of it, so that a kart pulled up at the end of the way is at it. */
const WAY_WITHIN = PARCELS.reach - 1.5;

/** The ways to the mailboxes of a course, each worked out the first time it is needed and kept. */
const WAYS_TO = new WeakMap<PostCourse, { map: WayMap; to: Map<CompassPoint, Way> }>();

/** What a kart can drive over on a course, and the ways to its mailboxes found so far: worked out the first time it is needed, and kept. */
function waysOver(course: PostCourse): { map: WayMap; to: Map<CompassPoint, Way> } {
  let ways = WAYS_TO.get(course);
  if (!ways) {
    const xs = [course.start.x, ...course.houses.map((house) => house.x)];
    const zs = [course.start.z, ...course.houses.map((house) => house.z)];
    const area = { minX: Math.min(...xs) - WAY_MARGIN, minZ: Math.min(...zs) - WAY_MARGIN, maxX: Math.max(...xs) + WAY_MARGIN, maxZ: Math.max(...zs) + WAY_MARGIN };
    ways = { map: wayMap(course.world, area), to: new Map() };
    WAYS_TO.set(course, ways);
  }
  return ways;
}

/** The way to a house's mailbox over the ground of a course. */
function wayToBox(course: PostCourse, box: PostHouse): Way {
  const ways = waysOver(course);
  let way = ways.to.get(box.point);
  if (!way) {
    way = wayTo(ways.map, box, WAY_WITHIN);
    ways.to.set(box.point, way);
  }
  return way;
}

/**
 * The way from the kart to the mailbox the parcel is for, once an arrow shows
 * it: which way to head to follow a way a kart can drive there (straight at
 * the mailbox when nothing stands in between), and how far off the mailbox is.
 */
export function postGuide(state: PostState, course: PostCourse): { yaw: number; distance: number } | null {
  const box = course.houses.find((house) => house.point === state.clue.house);
  if (!box || help(state) < 2) return null;
  const aim = aimAlong(wayToBox(course, box), state.kart.x, state.kart.z);
  return { yaw: Math.atan2(aim.x - state.kart.x, aim.z - state.kart.z), distance: Math.hypot(box.x - state.kart.x, box.z - state.kart.z) };
}

/** Moves the game on to `now`, with the child's pedals and wheel as they are. */
export function tickPost(state: PostState, now: number, input: KartInput, course: PostCourse): { state: PostState; events: PostEvent[] } {
  const events: PostEvent[] = [];
  let s = state;
  if (!s.said) {
    events.push({ type: "ask", clue: s.clue, parcel: 1, first: true });
    s = { ...s, said: true };
  }
  const dt = Math.min(Math.max(0, now - state.time), MAX_GAP);
  if (dt > 0) s = step(s, dt, input, course, events);
  return { state: { ...s, time: now }, events };
}

/** The house whose mailbox a kart is at. */
const boxNear = (kart: Kart, course: PostCourse) => course.houses.find((house) => Math.hypot(kart.x - house.x, kart.z - house.z) <= PARCELS.reach);

function step(state: PostState, dt: number, input: KartInput, course: PostCourse, events: PostEvent[]): PostState {
  if (state.phase === "done") return state;
  const played = state.played + dt;
  const driving = state.phase === "drive";
  // The kart is the child's to drive. Once the last parcel is delivered it is left to roll to a stop: it was all but standing already.
  // Held up by something beside a mailbox it has pulled up there: its nose is left alone until that stop has been told of.
  const beside = boxNear(state.kart, course);
  const moved = stepKart(state.kart, driving ? input : IDLE, dt, course.world, driving && (!beside || beside.point === state.spent));
  for (const event of moved.events) events.push({ type: "kart", event });
  const kart = moved.kart;

  if (!driving) {
    if (played - state.since < PARCELS.cheer) return { ...state, played, kart };
    events.push({ type: "done", passed: true });
    return { ...state, phase: "done", played, kart };
  }

  // The way there is as long as it is: the time counts only while the kart stands, or drives away from the house.
  const box = course.houses.find((house) => house.point === state.clue.house);
  const since = onItsWay(kart, box) ? state.since + dt : state.since;
  // Pulled up is as good as standing, whatever the pedals are doing: pushed against a house it keeps a crawl it cannot make.
  const pace = Math.hypot(kart.x - state.kart.x, kart.z - state.kart.z) / dt;
  const still = pace < PARCELS.slow ? state.still + dt : 0;
  const at = boxNear(kart, course);
  const spent = at && at.point === state.spent ? state.spent : null;
  const on: PostState = { ...state, played, since, kart, still, spent };
  if (!at || spent !== null || still < PARCELS.settle) return helped(state, on, events);

  if (at.point !== state.clue.house) {
    const stops = state.stops + 1;
    events.push({ type: "other", house: at.point, stops });
    const tried = state.tried.includes(at.point) ? state.tried : [...state.tried, at.point];
    return helped(state, { ...on, tried, stops, spent: at.point }, events);
  }

  const right = state.right + 1;
  events.push({ type: "delivered", house: at.point, right, need: PARCELS.need });
  const handed: PostState = { ...on, since: played, right, tried: [], stops: 0, spent: at.point };
  if (right >= PARCELS.need) {
    events.push({ type: "finish" });
    return { ...handed, phase: "finish" };
  }
  const clue = posed(state.round, state.seed, state.asked, course);
  events.push({ type: "ask", clue, parcel: right + 1, first: false });
  return { ...handed, clue, asked: [...state.asked, clue.house] };
}

/** The game a moment on, with whatever help has just come to the parcel told of. */
function helped(before: PostState, after: PostState, events: PostEvent[]): PostState {
  const had = help(before);
  const has = help(after);
  if (had < 1 && has >= 1) events.push({ type: "glow" });
  if (had < 2 && has >= 2) events.push({ type: "lead" });
  return after;
}
