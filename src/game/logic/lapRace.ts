/**
 * The Canyon Cup of Turbo Canyon, with Zola the cheetah.
 *
 * Milo races every friend he has made on the island: the friends from every
 * world, Skip, Pepper and Monty, and the three marmots from Breezy Peaks, a
 * hundred and twelve karts in all. They drive laps of the circuit: two in the
 * first round, three after that. Milo's kart is the child's to drive, all the way
 * round: go, brake and the wheel. The others drive themselves, with the same
 * pedals and the same kart.
 *
 * Every race is drawn afresh: the order on the grid, with Milo part-way down
 * it, and who is quick this time. Each racer keeps a pace of its own, which
 * comes and goes a little through the race, and wanders a little from side to
 * side of its lane, so the order changes as they go.
 *
 * A lap is counted by the stripes painted across the road, crossed in turn,
 * so there is no short way round; a child who misses one is told which, and
 * can go back for it from either side. Coming in the first three finishes the
 * round. The first three pull up by the line, and the others drive on round
 * at an easy pace, out of the way of those still racing.
 *
 * There is no clock and nothing to lose. The racers ahead ease off so that
 * Milo can catch them, and those a long way behind him pick up, so that they
 * are not lapped and in everybody's way. The race waits for him for as long as
 * a child likes after the others are home, and every time it is raced again
 * the others go a little more gently. Karts only ever touch softly: each is
 * slowed by its own share of a bump and no more, so nobody is shoved off the
 * road, and the others never push Milo at all.
 */
import { clamp, inverseLerp } from "@/game/core/math";
import { createRng, randInt, randRange, shuffle } from "@/game/core/rng";
import { aheadAlong, nearestNear, poseAt, wrapAlong, type Track } from "@/game/world/track";
import { CUP_FIELD, type RacerId } from "./cupField";
import { KART, meetKarts, parkedKart, pressingOn, stepKart, type Kart, type KartEvent, type KartInput, type KartWorld } from "./kart";
import { driverInput, nearEnough, newDriver, type Driver, type DriverPlan, type DriverRoad, type Seen } from "./kartDriver";
import { FOLLOW, crossed, pastMarks, roadPlace, spotOn, type RoadSlot } from "./roadMarks";

/** The circuit a cup is raced on. */
export interface CupCourse {
  /** The ground the karts drive on, and what stands on it. */
  world: KartWorld;
  road: DriverRoad;
  /** How far round the lap each stripe is, in the order they are crossed: the first is the start line. */
  marks: readonly number[];
  /** Where the karts line up, front first: Milo's place among them is drawn for each race. */
  grid: readonly RoadSlot[];
  /** Where they pull up after the race, in the order they come home. */
  home: readonly RoadSlot[];
}

export type { RacerId } from "./cupField";

/** How the cup is run, in metres and seconds. */
export const CUP = {
  /** Laps in each round. */
  laps: [2, 3, 3],
  /**
   * The share of the kart's best that the quickest racer and the gentlest
   * drive at in the first round, and how the rest are spread between them: a
   * few quick ones at the front, and more and more of them nearer the gentlest.
   */
  quickest: 0.88,
  gentlest: 0.5,
  spread: 0.4,
  /** However often a round is raced again, the quickest never goes more gently than this, nor the gentlest than this, and those between in between. */
  floorQuickest: 0.6,
  floorGentlest: 0.4,
  /** How much quicker the others are in each round after the first, and how much gentler each time a round is raced again. */
  roundPace: 0.03,
  tryEase: 0.08,
  /** From race to race each racer's pace and lane vary by up to this much either way. */
  paceWobble: 0.015,
  laneWobble: 0.2,
  /**
   * How far down the grid Milo starts: somewhere between these shares of the
   * way back, which with the whole field puts from sixteen to twenty-seven of
   * the others in front of him: as many as a child who drives well can get
   * past in two laps. The rest of the field starts behind him.
   */
  miloFrom: 0.143,
  miloTo: 0.241,
  /**
   * Raced again with the others held under his pace, he starts nearer the
   * front: between these shares of the way back, with from five to twelve of
   * the whole field in front of him, so that he is not long in the crowd
   * behind them in the first bends.
   */
  againFrom: 0.045,
  againTo: 0.107,
  /**
   * The others line up in roughly the order of their pace, the quicker
   * towards the front: each is drawn up to this many places either way of
   * where its pace would put it. Any more, and so many gentle ones stand in
   * front of quick ones that the crowd keeps together, five abreast, with no
   * way through it for a lap.
   */
  gridShuffle: 8,
  /**
   * Through a race each racer's pace comes and goes by up to this share of
   * itself, and its lane by up to this far either way, over a spell of
   * between these many seconds: each by as much and as often as is its own.
   */
  mood: 0.04,
  drift: 0.8,
  swayFrom: 14,
  swayTo: 26,
  /**
   * Raced again, all but the two quickest go no quicker than this share of
   * the pace Milo managed last time, and the rest spread down from there in
   * the order of their pace to this share of it for the gentlest: one after
   * another, never all at one pace in a block he cannot get through. The two
   * quickest are out of his reach that time, so it is the leader of the
   * others that the field waits for him by.
   */
  keepUp: 0.9,
  keepSpread: 0.6,
  /**
   * However slow Milo was, the quickest of those still goes at this share of
   * the kart's best, about a walk, the first time a round is raced again, and
   * at this much of that each time after: whoever gets round at all has a
   * place in the first three to drive for before long.
   */
  slowest: 0.12,
  slowestEase: 0.6,
  /** With the leader this far ahead of Milo, or further, every racer drives this much slower: the whole field waits for him to catch up. */
  ease: 0.3,
  easeOver: 60,
  /** With Milo this far in front of them all, or further, every racer drives this much quicker, but never at more than this share of the kart's best. */
  hurry: 0.06,
  hurryOver: 40,
  /**
   * A racer further than this behind Milo picks up, more and more until it is
   * this far behind, where it drives at this share of the kart's best however
   * gentle it is by itself. So many karts are strung out so far round the
   * circuit that the last of them would be a lap behind by the end otherwise,
   * and in the way of whoever is racing for the line; and a child much quicker
   * than the others he races again would come round behind them and be stuck
   * there. None of them can be seen back there until they are close.
   */
  rally: 0.9,
  rallyFrom: 40,
  rallyBy: 140,
  ceiling: 0.97,
  /** A stripe counts for a kart within this of the middle of the road, and a kart is at a stripe within this far along the road of it. */
  markReach: 10,
  markBand: 5,
  /** Going faster than this against the way of the road, for this long, is the wrong way; this long the right way puts it right. */
  wrongSpeed: 3,
  wrongFor: 1.5,
  rightFor: 1,
  /** Still going the wrong way this long after being told, a child is told again. One who gets no further round for as long is told how to get on. */
  remind: 8,
  /** Getting on is being this much further round than ever before, in metres; or, having turned back the right way, going that way for this long. */
  getOn: 4,
  turned: 3,
  /** Told how to get on, or of a stripe they have missed, a child has this long before they are told again: some like to sit and watch. */
  again: 14,
  /**
   * A racer further than this from Milo makes up its mind this often, in
   * seconds, and holds the wheel and the pedals as they are in between: from
   * where he is nobody can tell, and it is most of what a race asks of a phone.
   * One nearer to him, up against something or on the brake does so at every
   * step: a brake held a moment too long, one behind another, would keep the
   * back of the grid standing.
   */
  watched: 40,
  thinkEvery: 0.05,
  /** How far a kart has to get in front of another to take its place. */
  swap: 0.5,
  /** The racer Milo gets past is named only if nobody has been for this long, in seconds: in a burst of overtakes, only the first. */
  nameEvery: 5,
  /** Pulling up after the line: the pace a kart drops to, how gently it slows to its place, and how near is near enough. */
  homePace: 0.5,
  homeBrake: 4,
  homeShort: 0.5,
  /** Over the line outside the first three, a racer drives on round at this easy pace, over on this side of the road: out of the way of those still racing, and of those pulled up by the line. */
  cruisePace: 0.4,
  cruiseLane: -3,
  /** The race is done only once Milo has had this long over the line; and after this long, whether his kart has stopped or not. */
  cheer: 2.4,
  giveUp: 10,
  /** The places on the podium, each with words of its own. A round is finished in any place: whoever drives all the way round has raced. */
  podium: 3,
  /** The longest the start waits, before its first word, for everyone in the race to be there to be seen, in seconds: never for ever. */
  longestWait: 20,
  /** And, once it has said that they are coming, the least: long enough for that to be heard. */
  gatherFor: 2.4,
} as const;

/** Zola's words at the start: never a countdown in numbers. */
export const READY_WORDS = ["Ready…", "Steady…", "Go!"] as const;

/** Seconds after the race is set up at which Zola says each of her words. */
const READY_AT = [0.5, 1.5, 2.5] as const;

/** How squarely a kart has to point along the road, or against it, to be going one way or the other. */
const LEAN = 0.5;

/** The longest step of the race in one go, in seconds; a longer pause is taken in steps. */
const MAX_STEP = 1 / 60;
const MAX_GAP = 0.1;

/** Into how many groups the racers far from Milo are parted, who make up their minds one group after another. */
const THINK_TURNS = 3;

export type CupPhase = "ready" | "race" | "finish" | "done";

/** A kart in the race, and what its driver remembers. */
export interface Entrant {
  kart: Kart;
  /** The driver's memory: a racer's own, and Milo's for when his kart pulls up by itself. Its `along` is where the kart is on the lap. */
  driver: Driver;
  /** How far it has raced, in metres from the start line: less than nothing on the grid. */
  progress: number;
}

/** How a racer's pace and lane come and go through a race. */
export interface Sway {
  /** The most its pace goes above or below its own, as a share of it, and the furthest its lane wanders to either side of its own, in metres. */
  pace: number;
  lane: number;
  /** How long a whole spell takes, in seconds, and where in its spell its pace is at the word go. */
  every: number;
  phase: number;
}

export interface Rival extends Entrant {
  id: RacerId;
  /** Where it comes in the order of pace for this race, from 0 for the quickest. */
  rank: number;
  /** The share of the kart's best it drives at with Milo beside it, and the lane it keeps; and how they come and go. */
  pace: number;
  lane: number;
  sway: Sway;
  /** What it does with the wheel and the pedals, and how long ago it made up its mind to, in seconds: nothing yet, before the race. */
  hand: KartInput | null;
  thought: number;
  /** Its place at the finish, once it is home. */
  home: number | null;
  /** Whether it is ahead of Milo in the race. */
  ahead: boolean;
}

export interface MiloEntry extends Entrant {
  /** The lap he is on, from 1: none until he has crossed the start line. */
  lap: number;
  /** The stripe he has to cross next. */
  mark: number;
  /** How far past each stripe he was a moment ago (less than nothing before it), for those he is at. */
  near: readonly (number | null)[];
  /** He has come to a stripe out of turn, and has not yet made up the one he missed. */
  astray: boolean;
  /** How long he has been going the wrong way round, or since he was last told so; whether he has been told, and how long he has gone the right way since. */
  wrong: number;
  told: boolean;
  right: number;
  /** How far he had raced when he last got on, how long ago that was or he was last helped on, and what he has been told since, if anything. */
  reached: number;
  stood: number;
  helped: Help | null;
}

/** How a child who gets no further round is helped on: to hold the go pedal, to back away from what is in the way, or to follow the arrows on the road. */
export type Help = "go" | "back" | "arrows";

export interface CupState {
  phase: CupPhase;
  /** The round of the game this race is for, from 1, and which try at it, from 1. */
  round: number;
  tries: number;
  laps: number;
  /** Game time at which the phase began, and of the last step; and at which the word go was given; before it is, the soonest it can be. */
  since: number;
  time: number;
  went: number;
  /** How many of Zola's starting words she has said; and before those, whether she has said that the others are coming, and how long she has waited for them to be there to be seen. */
  said: number;
  gathering: boolean;
  waited: number;
  milo: MiloEntry;
  rivals: readonly Rival[];
  /** Whether all but the two quickest are held under the pace Milo managed last time: in the round after one that he finished outside the first three. */
  held: boolean;
  /** Milo's place in the race as it stands, from 1. */
  place: number;
  /** Game time at which a racer Milo got past was last named: never, at first. */
  named: number;
  /** How many karts are home. */
  homes: number;
  /** Milo's place at the finish, once he is over the line, and how long he took to get there from the word go. */
  placing: number | null;
  took: number | null;
  /** Which pairs of karts were touching a moment ago: Milo and each racer first, then the racers with one another. */
  touching: readonly boolean[];
}

export type CupEvent =
  /** The others are not all there to be seen yet: the start waits for them. */
  | { type: "gather" }
  | { type: "ready" }
  | { type: "steady" }
  | { type: "go" }
  /** Milo crossed the stripe he had to cross next. */
  | { type: "mark"; mark: number }
  /** Milo crossed the start line and is on a new lap, counted from 1; `last` when it is the last of the race. */
  | { type: "lap"; lap: number; last: boolean }
  /** Milo came to a stripe out of turn: `mark` is the one he has still to cross first. */
  | { type: "missed"; mark: number }
  /** Milo has been driving the wrong way round for a while. */
  | { type: "wrongWay" }
  /** Milo has got no further round for a while: `how` is what would help him on. */
  | { type: "help"; how: Help }
  /** Milo's place in the race changed; `passed` is the racer he has just got in front of, when he has gone up one place past one racer and no racer has been named for a while (see `CUP.nameEvery`). */
  | { type: "place"; place: number; was: number; passed: RacerId | null }
  /** Milo and another racer touched; `speed` is how fast they were closing. */
  | { type: "nudge"; racer: RacerId; x: number; z: number; speed: number }
  /** Something that happened to Milo's own kart: a bump, a splash, a hop. */
  | { type: "kart"; event: KartEvent }
  /** Another racer finished, in this place. */
  | { type: "home"; racer: RacerId; placing: number }
  /** Milo crossed the line at the end of his last lap. */
  | { type: "finish"; placing: number }
  /** Milo's kart has pulled up. */
  | { type: "done"; placing: number; passed: boolean };

/** How many laps a round is raced over. */
export function lapsFor(round: number): number {
  return CUP.laps[Math.max(0, Math.min(CUP.laps.length - 1, round - 1))];
}

/**
 * The share of the kart's best that the racer `rank` places down the order of
 * pace drives at with Milo beside it, from 0 for the quickest of `count`: a
 * little quicker in each round, and gentler each time the round is raced
 * again, down to the gentlest it ever goes.
 */
export function rankPace(rank: number, count: number, round: number, tries: number): number {
  const down = count > 1 ? rank / (count - 1) : 0;
  const usual = CUP.quickest - (CUP.quickest - CUP.gentlest) * Math.pow(down, CUP.spread) + CUP.roundPace * (round - 1) - CUP.tryEase * (tries - 1);
  return Math.max(CUP.floorQuickest - (CUP.floorQuickest - CUP.floorGentlest) * down, usual);
}

/**
 * The share of the pace Milo managed last time that the racer `rank` places
 * down the order of pace keeps to when a round is raced again, of `count`
 * racers: the third quickest all of it, and those after it less and less, the
 * way the paces of the first round are spread, down to the gentlest at
 * `keepSpread` of it. The two quickest keep their own pace.
 */
function keptShare(rank: number, count: number): number {
  const down = count > CUP.podium ? Math.max(0, rank - (CUP.podium - 1)) / (count - CUP.podium) : 0;
  return 1 - (1 - CUP.keepSpread) * Math.pow(down, CUP.spread);
}

/** The pace and the lane a racer means to keep, `after` seconds from the word go: its own, as they come and go. */
export function racerPlan(rival: Pick<Rival, "pace" | "lane" | "sway">, after: number): DriverPlan {
  const { sway } = rival;
  const turn = (2 * Math.PI * after) / sway.every;
  return { pace: rival.pace * (1 + sway.pace * Math.sin(turn + sway.phase)), lane: rival.lane + sway.lane * Math.sin(turn) };
}

/**
 * The pace a racer really drives at, with the leader `gap` metres ahead of
 * Milo (behind him, if less than nothing): slower the further ahead the
 * leader is, so that he can catch up, and a little quicker the further he
 * leads, so that the race stays close, but never the kart's very best. Every
 * racer still on its laps eases off or picks up by the same share, so the
 * field keeps its spacing: it never bunches up in front of him.
 */
export function bandedPace(base: number, gap: number): number {
  const band = gap >= 0 ? -CUP.ease * Math.min(1, gap / CUP.easeOver) : CUP.hurry * Math.min(1, -gap / CUP.hurryOver);
  return Math.min(CUP.ceiling, base * (1 + band));
}

/**
 * The pace a racer drives at `behind` metres back from Milo (ahead of him, if
 * less than nothing), where it would go at `usual` beside him: the same until
 * it is a long way back, and then quicker and quicker, though never the
 * kart's very best.
 */
export function ralliedPace(usual: number, behind: number): number {
  return Math.max(usual, CUP.rally * clamp(inverseLerp(CUP.rallyFrom, CUP.rallyBy, behind), 0, 1));
}

/**
 * Sets up a race on the grid: Milo part-way down it, and the racers of
 * `field` in the other places, as many as there is room for. The order of
 * their pace is drawn afresh, and they line up in roughly that order, the
 * quicker towards the front. `managed` is the share of the kart's best that Milo kept up
 * over the whole of the race before, if this is the same round raced again:
 * all but the two quickest racers go a little under it, and each a little
 * gentler than the one before, and Milo starts nearer the front, so that a
 * child who came well down the field has a place in the first three to drive
 * for this time, driving just as they did, and gets past the others one after
 * another.
 */
export function startCup(
  round: number,
  tries: number,
  seed: number,
  now: number,
  course: CupCourse,
  field: readonly RacerId[] = CUP_FIELD,
  managed = Infinity,
): CupState {
  const rng = createRng(seed);
  const { track } = course.road;
  const entered = field.slice(0, Math.max(0, course.grid.length - 1));
  const karts = entered.length + 1;
  // Milo's place on the grid, and the order of the others' pace.
  const held = Number.isFinite(managed);
  const [from, to] = held ? [CUP.againFrom, CUP.againTo] : [CUP.miloFrom, CUP.miloTo];
  const mine = randInt(rng, Math.min(karts - 1, Math.round(karts * from)), Math.min(karts - 1, Math.round(karts * to)));
  const ranks = shuffle(
    rng,
    entered.map((_, i) => i),
  );
  // The others in the rest of the places, front to back in the order of their pace, each moved a little up or down it.
  const drawn = ranks.map((rank) => rank + (rng() * 2 - 1) * CUP.gridShuffle);
  const free = Array.from({ length: karts }, (_, i) => i).filter((i) => i !== mine);
  const places: number[] = [];
  entered
    .map((_, i) => i)
    .sort((a, b) => drawn[a] - drawn[b])
    .forEach((who, k) => (places[who] = free[k]));
  const wobble = (by: number) => (rng() * 2 - 1) * by;
  // The pace all but the two quickest keep under, raced again.
  const kept = Math.max(CUP.slowest * CUP.slowestEase ** Math.max(0, tries - 2), CUP.keepUp * managed);
  const rivals: Rival[] = entered.map((id, i) => {
    const slot = course.grid[places[i]];
    const rank = ranks[i];
    const usual = rankPace(rank, entered.length, round, tries) + wobble(CUP.paceWobble);
    return {
      id,
      kart: parkedKart(spotOn(track, slot), course.world),
      driver: newDriver(wrapAlong(track, slot.along)),
      progress: slot.along,
      rank,
      pace: rank >= CUP.podium - 1 ? Math.min(usual, kept * keptShare(rank, entered.length)) : usual,
      lane: slot.side + wobble(CUP.laneWobble),
      sway: {
        pace: CUP.mood * randRange(rng, 0.5, 1),
        lane: CUP.drift * randRange(rng, 0.5, 1),
        every: randRange(rng, CUP.swayFrom, CUP.swayTo),
        phase: randRange(rng, 0, 2 * Math.PI),
      },
      hand: null,
      thought: 0,
      home: null,
      ahead: places[i] < mine,
    };
  });
  const slot = course.grid[mine];
  return {
    phase: "ready",
    round,
    tries,
    laps: lapsFor(round),
    since: now,
    time: now,
    went: now + READY_AT[READY_AT.length - 1],
    said: 0,
    gathering: false,
    waited: 0,
    milo: {
      kart: parkedKart(spotOn(track, slot), course.world),
      driver: newDriver(wrapAlong(track, slot.along)),
      progress: slot.along,
      lap: 0,
      mark: 0,
      near: course.marks.map(() => null),
      astray: false,
      wrong: 0,
      told: false,
      right: 0,
      reached: slot.along,
      stood: 0,
      helped: null,
    },
    rivals,
    held,
    place: mine + 1,
    named: -Infinity,
    homes: 0,
    placing: null,
    took: null,
    touching: Array.from({ length: (karts * (karts - 1)) / 2 }, () => false),
  };
}

/** Everyone races again, in the same round or another, with the others going a little more gently: all but the two quickest no quicker than Milo was this time. */
export function rematch(state: CupState, seed: number, now: number, course: CupCourse, round: number = state.round): CupState {
  const managed = state.took === null ? Infinity : (state.laps * course.road.track.length) / state.took / KART.top;
  return startCup(
    round,
    state.tries + 1,
    seed,
    now,
    course,
    state.rivals.map((rival) => rival.id),
    managed,
  );
}

/** How a race went: Milo's place, and whether it finishes the round. Until he is over the line, his place as it stands. */
export function cupResult(state: CupState): { placing: number; passed: boolean } {
  return { placing: state.placing ?? state.place, passed: state.placing !== null };
}

/** The plan for a kart that is over the line for the last time: across to its place at the side of the road, slowing to stop there. */
function pullUp(along: number, slot: RoadSlot, track: Track): DriverPlan {
  const left = aheadAlong(track, along, slot.along);
  const pace = left > CUP.homeShort ? Math.min(CUP.homePace, Math.sqrt(2 * CUP.homeBrake * left) / KART.top) : 0;
  return { lane: slot.side, pace };
}

/** How far the leading racer still on its laps is up the road from Milo, of those he has to beat to come in the first three when the others are held under his pace: less than nothing with him in front of them all. */
function leaderGap(state: CupState): number {
  let front = -Infinity;
  for (const rival of state.rivals) if (rival.home === null && (!state.held || rival.rank >= CUP.podium - 1)) front = Math.max(front, rival.progress);
  return front === -Infinity ? 0 : front - state.milo.progress;
}

/** What the driver of a kart means to do just now: Milo's once he is over the line, and every racer's, with the leader `lead` metres ahead of Milo. */
function planFor(state: CupState, who: number, t: number, course: CupCourse, lead: number): DriverPlan {
  const { track } = course.road;
  if (who === 0) return pullUp(state.milo.driver.along, course.home[Math.min(state.placing!, course.home.length) - 1], track);
  const rival = state.rivals[who - 1];
  if (rival.home === null) {
    const own = racerPlan(rival, t - state.went);
    return { lane: own.lane, pace: ralliedPace(bandedPace(own.pace, lead), state.milo.progress - rival.progress) };
  }
  if (rival.home <= CUP.podium) return pullUp(rival.driver.along, course.home[rival.home - 1], track);
  return { lane: CUP.cruiseLane, pace: CUP.cruisePace };
}

/** How far Milo has raced: as far as the stripes he has crossed allow, however he came to be where he is. */
function raced(lap: number, mark: number, along: number, course: CupCourse): number {
  const { track } = course.road;
  const { marks } = course;
  if (lap === 0) return Math.min(0, aheadAlong(track, marks[0], along));
  const last = (mark + marks.length - 1) % marks.length;
  const next = mark === 0 ? track.length : marks[mark];
  const into = Math.max(0, Math.min(next - marks[last], aheadAlong(track, marks[last], along)));
  return (lap - 1) * track.length + marks[last] + into;
}

/** Which pedal to light up: the one a child who gets no further has been told to hold, until they get on. */
export function cupGlow(state: CupState): "go" | "brake" | null {
  if (state.milo.helped === "go") return "go";
  return state.milo.helped === "back" ? "brake" : null;
}

/**
 * Moves the race on to `now`, with the child's pedals and wheel as they are.
 * While `waiting`, the start does not get to its first word: the race is not
 * to begin until everyone in it is there to be seen. A child is told that they
 * are coming, and the words follow at their usual gaps once they are there.
 */
export function tickCup(state: CupState, now: number, input: KartInput, course: CupCourse, waiting = false): { state: CupState; events: CupEvent[] } {
  const events: CupEvent[] = [];
  let s = state;
  let left = Math.min(Math.max(0, now - state.time), MAX_GAP);
  let t = now - left;
  while (left > 1e-9) {
    const dt = Math.min(MAX_STEP, left);
    left -= dt;
    t += dt;
    s = step(s, t, dt, input, course, events, waiting);
    if (s.phase === "done") break;
  }
  return { state: { ...s, time: now }, events };
}

/** Whether a kart is pulling up by the line: Milo once he is over it, and the first three home. */
function pullingUp(state: CupState, who: number): boolean {
  const home = who === 0 ? state.placing : state.rivals[who - 1].home;
  return home !== null && (who === 0 || home <= CUP.podium);
}

/*
 * What a step of the race works with and forgets: the same lists every time, so
 * that a phone has not hundreds of new ones to clear away for every picture.
 */
const SIGHT: { -readonly [K in keyof Seen]: Seen[K] }[] = [];
const SIDES: number[] = [];
const NEAR: number[] = [];
const SEEN: Seen[] = [];
const POSE = { x: 0, y: 0, z: 0, dirX: 0, dirZ: 1, climb: 0 };

/** Whether a racer makes up its mind anew at this step, `idle` seconds after it last did. */
function thinks(rival: Rival, milo: Kart, idle: number): boolean {
  if (rival.hand === null || idle >= CUP.thinkEvery - 1e-6 || rival.hand.brake > 0 || rival.kart.touching) return true;
  const { x, z } = rival.kart;
  return (x - milo.x) * (x - milo.x) + (z - milo.z) * (z - milo.z) <= CUP.watched * CUP.watched;
}

function step(state: CupState, t: number, dt: number, input: KartInput, course: CupCourse, events: CupEvent[], waiting: boolean): CupState {
  if (state.phase === "done") return state;
  if (state.phase === "ready") {
    // Waiting, the start's own clock stops just short of its first word, but only for so long. (Worked out just as below, or the word could slip out by a hair's breadth of rounding.)
    const due = t - (state.since + READY_AT[0]);
    const hold = waiting || (state.gathering && state.waited < CUP.gatherFor);
    if (hold && state.said === 0 && due >= 0 && state.waited < CUP.longestWait) {
      if (!state.gathering) events.push({ type: "gather" });
      return { ...state, gathering: true, since: state.since + due, waited: state.waited + due };
    }
    const { since } = state;
    let said = state.said;
    while (said < READY_AT.length && t >= since + READY_AT[said]) {
      events.push({ type: (["ready", "steady", "go"] as const)[said] });
      said++;
    }
    if (said < READY_AT.length) return said === state.said ? state : { ...state, said };
    return { ...state, said, phase: "race", since: t, went: t };
  }

  const { track, halfWidth } = course.road;
  const racing = state.phase === "race";
  const entrants: readonly Entrant[] = [state.milo, ...state.rivals];
  // What each kart is to the drivers of the others: where it is, how fast it is going along the road, and, on the road, how far along and across it.
  for (let who = 0; who < entrants.length; who++) {
    const { x, z, yaw, speed } = entrants[who].kart;
    const along = entrants[who].driver.along;
    const pose = poseAt(track, along, POSE);
    const withRoad = Math.sin(yaw) * pose.dirX + Math.cos(yaw) * pose.dirZ;
    // The right of the way the road runs is (-dirZ, dirX).
    const side = (z - pose.z) * pose.dirX - (x - pose.x) * pose.dirZ;
    SIDES[who] = side;
    const known = Math.abs(side) <= halfWidth;
    const seen = (SIGHT[who] ??= { x: 0, z: 0, reach: KART.radius, pace: 0, along: undefined, side: undefined });
    seen.x = x;
    seen.z = z;
    seen.pace = speed * withRoad;
    seen.along = known ? along : undefined;
    seen.side = known ? side : undefined;
  }
  SIDES.length = SIGHT.length = entrants.length;
  /** What the driver of a kart sees: whoever is near enough to matter to it. One that is pulling up takes no notice of the others pulling up. */
  const mindedBy = nearEnough(entrants, SIGHT, SIDES);
  const seenBy = (who: number): readonly Seen[] => {
    const parks = pullingUp(state, who);
    SEEN.length = 0;
    for (const other of mindedBy(who, NEAR)) if (!(parks && pullingUp(state, other))) SEEN.push(SIGHT[other]);
    return SEEN;
  };

  // Every kart is driven on a moment: Milo's by the child until he is over the line, the others by themselves.
  const lead = leaderGap(state);
  const karts: Kart[] = [];
  const drivers: Driver[] = [];
  const pushing: boolean[] = [];
  const hands: KartInput[] = [];
  const thoughts: number[] = [];
  entrants.forEach((entrant, who) => {
    const rival = who > 0 ? state.rivals[who - 1] : null;
    let hand = rival?.hand ?? input;
    let driver = entrant.driver;
    let idle = (rival?.thought ?? 0) + dt;
    if (rival ? thinks(rival, state.milo.kart, idle) : !racing) {
      const guide = driverInput(entrant.kart, driver, idle, course.road, planFor(state, who, t, course, lead), seenBy(who));
      hand = guide.input;
      driver = guide.driver;
      // At the word go they all think at once, and from then on in turn.
      idle = rival?.hand === null ? ((who % THINK_TURNS) / THINK_TURNS) * CUP.thinkEvery : 0;
    }
    hands.push(hand);
    thoughts.push(idle);
    const moved = stepKart(entrant.kart, hand, dt, course.world, who === 0 && racing);
    if (who === 0) for (const event of moved.events) events.push({ type: "kart", event });
    karts.push(moved.kart);
    drivers.push(driver);
    pushing.push(pressingOn(moved.kart.speed, hand));
  });

  // Karts that have come to overlap are put right, each for its own share of the closing and no more.
  // Which of them touch is written down anew only when it has changed: the whole field makes thousands of pairs.
  let changed: boolean[] | null = null;
  const room = 2 * KART.radius;
  let pair = -1;
  for (let a = 0; a < karts.length; a++) {
    for (let b = a + 1; b < karts.length; b++) {
      pair++;
      const before = state.touching[pair];
      // Two karts further apart than this, one way or the other, are not touching.
      const apart = Math.abs(karts[b].x - karts[a].x) >= room || Math.abs(karts[b].z - karts[a].z) >= room;
      const met = apart ? null : meetKarts(karts[a], karts[b], dt, !before, [pushing[a], pushing[b]]);
      if (before !== (met !== null)) (changed ??= [...state.touching])[pair] = !before;
      if (!met) continue;
      karts[a] = met.a;
      karts[b] = met.b;
      if (a === 0 && !before && met.closing >= KART.bumpQuiet) {
        events.push({ type: "nudge", racer: state.rivals[b - 1].id, x: met.x, z: met.z, speed: met.closing });
      }
    }
  }

  // Where Milo is on the lap: on the stretch of road he was on, or, once he is off it, wherever on the circuit is nearest.
  const kart = karts[0];
  const place = roadPlace(course.road, kart.x, kart.z, state.milo.driver.along);
  const onRoute = place.distance <= CUP.markReach;
  const near = pastMarks(track, course.marks, place, CUP.markReach, CUP.markBand);

  let { lap, mark, astray, wrong, told, right } = state.milo;
  let phase: CupPhase = state.phase;
  let onHisWay = false;
  let { since, homes, placing, took } = state;
  if (racing) {
    const count = course.marks.length;
    for (let k = 0; k < count; k++) {
      const way = crossed(state.milo.near[k], near[k]);
      if (way === 0) continue;
      if (k === mark) {
        events.push({ type: "mark", mark: k });
        astray = false;
        mark = (k + 1) % count;
        if (k !== 0) continue;
        if (lap === state.laps) {
          // Over the line for the last time. A dead heat goes to Milo: he is placed before the others are looked at.
          homes++;
          placing = homes;
          took = t - state.since;
          phase = "finish";
          since = t;
          events.push({ type: "finish", placing });
        } else {
          lap++;
          events.push({ type: "lap", lap, last: lap === state.laps });
        }
      } else if (way === 1 && k !== (mark + count - 1) % count && !astray) {
        // A stripe further on than the one he has to cross: he has missed one out.
        astray = true;
        events.push({ type: "missed", mark });
      }
    }

    // Which way round he is going. Going back for a stripe he missed is not the wrong way.
    const pose = poseAt(track, place.along);
    const withRoad = Math.sin(kart.yaw) * pose.dirX + Math.cos(kart.yaw) * pose.dirZ;
    const moving = kart.speed > CUP.wrongSpeed;
    const wrongNow = onRoute && !astray && moving && withRoad < -LEAN;
    wrong = wrongNow ? wrong + dt : 0;
    const rightNow = moving && withRoad > LEAN;
    if (wrongNow) right = 0;
    else if (rightNow) right += dt;
    onHisWay = rightNow && !astray && right >= CUP.turned;
    if (told && right >= CUP.rightFor) told = false;
    // Told after a moment the wrong way; and, still going that way, told again a while after, and again a while after that.
    if (wrong >= (told ? CUP.remind : CUP.wrongFor)) {
      told = true;
      wrong = 0;
      right = 0;
      events.push({ type: "wrongWay" });
    }
  }

  const progress = placing !== null ? state.laps * track.length : raced(lap, mark, place.along, course);
  // Whether he is getting any further round: not by going back and coming on again over the same stretch, unless he has turned round and is well on his way.
  let { reached, stood, helped } = state.milo;
  const further = progress >= reached + CUP.getOn;
  if (further) reached = progress;
  if (phase !== "race" || further || onHisWay) {
    stood = 0;
    helped = null;
  } else {
    // What he is told of the wrong way, or of a stripe he has missed, is help enough for a while.
    stood = (told && wrong > 0) || astray !== state.milo.astray ? 0 : stood + dt;
    if (astray) helped = null;
    // Once he is driving on again, faster than a kart held by anything can push, the brake has done its work.
    if (helped === "back" && kart.speed > CUP.wrongSpeed) {
      helped = null;
      stood = 0;
    }
    if (stood >= (astray || helped !== null ? CUP.again : CUP.remind)) {
      stood = 0;
      if (astray) events.push({ type: "missed", mark });
      else {
        helped = input.throttle === 0 ? "go" : kart.touching ? "back" : "arrows";
        events.push({ type: "help", how: helped });
      }
    }
  }
  const milo: MiloEntry = { kart, driver: { ...drivers[0], along: place.along }, progress, lap, mark, near, astray, wrong, told, right, reached, stood, helped };

  // The others: how far each has raced, who is home, and who is ahead of Milo.
  let standing = 1;
  let fell: RacerId | null = null;
  let fallen = 0;
  let rose = 0;
  const rivals: Rival[] = [];
  for (const [i, rival] of state.rivals.entries()) {
    const at = nearestNear(track, karts[i + 1].x, karts[i + 1].z, drivers[i + 1].along, FOLLOW);
    const raced = rival.progress + aheadAlong(track, rival.driver.along, at.along);
    let placed = rival.home;
    if (placed === null && raced >= state.laps * track.length) {
      homes++;
      placed = homes;
      events.push({ type: "home", racer: rival.id, placing: placed });
    }
    const ahead =
      placing !== null
        ? placed !== null && placed < placing
        : placed !== null || raced > progress + (rival.ahead ? -CUP.swap : CUP.swap);
    if (ahead) standing++;
    if (rival.ahead && !ahead) {
      fell = rival.id;
      fallen++;
    } else if (!rival.ahead && ahead) rose++;
    rivals.push({ ...rival, hand: hands[i + 1], thought: thoughts[i + 1], kart: karts[i + 1], driver: { ...drivers[i + 1], along: at.along }, progress: raced, home: placed, ahead });
  }
  let named = state.named;
  if (standing !== state.place && phase === "race") {
    // One racer more behind him and nobody come past: he has got past that one, who is named if nobody has been for a while.
    const passed = standing === state.place - 1 && fallen === 1 && rose === 0 && t - named >= CUP.nameEvery ? fell : null;
    if (passed !== null) named = t;
    events.push({ type: "place", place: standing, was: state.place, passed });
  }

  if (phase === "finish") {
    const over = t - since;
    if ((over >= CUP.cheer && kart.speed === 0) || over >= CUP.giveUp) {
      phase = "done";
      since = t;
      events.push({ type: "done", placing: placing!, passed: true });
    }
  }
  return { ...state, phase, since, milo, rivals, place: standing, named, homes, placing, took, touching: changed ?? state.touching };
}
