/**
 * Where everything the railway's six games are played with is, from moment to
 * moment, worked out from what their rules hold: the trains that come to the
 * platform and go, the friends waiting for them, the goods trucks rolling out
 * of their sidings, the arrows laid at the points, and where the camera stands
 * to see it all. Plain numbers, so that tests can check them without drawing.
 */
import { expDamp } from "@/game/core/math";
import type { NumberStopState } from "@/game/logic/numberStop";
import { enginePose } from "@/game/logic/railEngine";
import { LOOP_LINE } from "@/game/logic/railwaySite";
import { routeOf, trainAt, type RouteState } from "@/game/logic/routePlan";
import type { StationClockState } from "@/game/logic/stationClock";
import { friendsOf, type TensTrainState } from "@/game/logic/tensTrain";
import { truckOut, type TenYardState } from "@/game/logic/tenYard";
import type { ActivityGame } from "@/game/logic/activities";
import type { ShotRuntime } from "@/game/state/runtime";
import { HALTS } from "@/game/world/railway/layout";
import { nodeAhead } from "@/game/world/railway/graph";
import { CLOCK_TOWER, GOODS_YARD, NUMBER_LINE, PLATFORM } from "@/game/world/railway/sites";
import { BASE_HEIGHT } from "@/game/world/railway/terrain";
import { HALT_IDS, INNER_LOOP, LOOP, RAILS } from "@/game/world/railway/tracks";
import type { Point3 } from "@/game/world/types";
import { fitShot } from "../town/playKit";
import { TOWER_SIZE } from "./landmarks";
import { spotOn, YARD_LINES, YARD_RUNS, type RailSpot } from "./rails";
import { COACH, ENGINE_SIZE, GOODS, SMALL_TRUCK, type EngineId } from "./train";

/** The games Milo plays standing beside the line rather than from the cab. */
export type StandingGame = "coupling" | "shunting" | "chiming" | "routing";
const STANDING_GAMES: readonly string[] = ["coupling", "shunting", "chiming", "routing"] satisfies readonly StandingGame[];
export const isStandingGame = (id: string): id is StandingGame => STANDING_GAMES.includes(id);

// ---------------------------------------------------------------------------
// Trains that come to the platform and go
// ---------------------------------------------------------------------------

/** How a train rolls in, from how far away and in how long, and how it pulls out, until it is out of sight. */
export const COMING = { far: 20, time: 2.5 } as const;
export const GOING = { pull: 3, gone: 7 } as const;

/** Where round the loop, from the level crossing, the engine of a train stops: for Maggie's friends, and under Gilbert's clock. */
export const STOPS = { coupling: -6, chiming: -26 } as const;

export interface CoupledOn {
  kind: "coach" | "truck";
  /** How far behind the middle of the engine its own middle is, as drawn: it rolls up and couples on. */
  back: number;
}

/** A train at the platform: which engine, how long since it came or since it left, and what it pulls. */
export interface PlatformTrain {
  id: EngineId;
  time: number;
  pulls: CoupledOn[];
}

export interface TrainsMemory {
  here: PlatformTrain | null;
  going: PlatformTrain | null;
  /** How many trains there have been: the two engines take turns. */
  count: number;
}

export const newTrains = (): TrainsMemory => ({ here: null, going: null, count: 0 });

/** Where each thing a train pulls belongs, front to back: the little trucks first, then the coaches, so that from the platform's far side the tens stand left of the ones as they are written. */
export function coupledBacks(coaches: number, trucks: number): CoupledOn[] {
  const pulls: CoupledOn[] = [];
  let back: number = ENGINE_SIZE.back + 0.08;
  for (let i = 0; i < trucks; i++) {
    pulls.push({ kind: "truck", back: back + SMALL_TRUCK.pitch / 2 });
    back += SMALL_TRUCK.pitch;
  }
  for (let i = 0; i < coaches; i++) {
    pulls.push({ kind: "coach", back: back + COACH.pitch / 2 });
    back += COACH.pitch;
  }
  return pulls;
}

/** How long a train is behind the middle of its engine. */
export const trainLength = (coaches: number, trucks: number): number => ENGINE_SIZE.back + 0.08 + trucks * SMALL_TRUCK.pitch + coaches * COACH.pitch;

/** How far past its stopping place a train is, and how fast it goes: below nothing as it comes in. */
export function trainPast(train: PlatformTrain, leaving: boolean): { past: number; speed: number } {
  if (leaving) return { past: (GOING.pull * train.time * train.time) / 2, speed: GOING.pull * train.time };
  const left = Math.max(0, 1 - train.time / COMING.time);
  return { past: -COMING.far * left * left, speed: (2 * COMING.far * left) / COMING.time };
}

/**
 * Moves the trains at the platform on by a moment. `here` says whether a train
 * should be standing there now, and `coaches` and `trucks` what it should pull;
 * `waiting` is for a train that is there already as a game begins.
 */
export function stepTrains(memory: TrainsMemory, here: boolean, coaches: number, trucks: number, dt: number, waiting = false): void {
  if (memory.going) {
    memory.going.time += dt;
    if (memory.going.time > GOING.gone) memory.going = null;
  }
  if (here && !memory.here) {
    memory.here = { id: memory.count % 2 ? "bluebell" : "marigold", time: waiting && memory.count === 0 ? COMING.time : 0, pulls: coupledBacks(coaches, trucks) };
    memory.count += 1;
  } else if (!here && memory.here) {
    memory.going = { ...memory.here, time: 0 };
    memory.here = null;
  } else if (memory.here) {
    memory.here.time += dt;
    // Whatever is coupled on or off, the rest rolls up to close the gap; a new one comes from the back.
    const before = memory.here.pulls;
    const kept: Record<CoupledOn["kind"], number[]> = { truck: [], coach: [] };
    for (const one of before) kept[one.kind].push(one.back);
    const seen = { truck: 0, coach: 0 };
    memory.here.pulls = coupledBacks(coaches, trucks).map((one) => {
      const was = kept[one.kind][seen[one.kind]++];
      return { kind: one.kind, back: expDamp(was ?? one.back + 3, one.back, 9, dt) };
    });
  }
}

const loopSpot = (along: number): RailSpot => spotOn(INNER_LOOP, along);

/** Where something of a train is on the loop: `back` behind the middle of an engine that is `past` its stopping place. */
export const trainSpot = (stop: number, past: number, back = 0): RailSpot => loopSpot(stop + past - back);

// ---------------------------------------------------------------------------
// Ten Seat Train: the friends on the platform
// ---------------------------------------------------------------------------

const CROWD = { west: PLATFORM.west + 1.4, east: PLATFORM.east - 1.6, north: 33.1, across: 0.56, down: 0.58, block: 1.62 } as const;

/**
 * Where one of a group of friends stands on the platform: in tens, two by two
 * and five deep, just as they will sit in a coach, with a gap after every ten.
 * One group waits at the clock's end, the other at the crossing's.
 */
export function crowdPlace(i: number, count: number, end: "clock" | "crossing", out = { x: 0, z: 0 }): { x: number; z: number } {
  const blocks = Math.ceil(count / 10);
  const start = end === "clock" ? CROWD.west : CROWD.east - (blocks - 1) * CROWD.block - CROWD.across;
  const at = i % 10;
  out.x = start + Math.floor(i / 10) * CROWD.block + (at % 2) * CROWD.across;
  out.z = CROWD.north + Math.floor(at / 2) * CROWD.down;
  return out;
}

// ---------------------------------------------------------------------------
// Ten Truck Yard
// ---------------------------------------------------------------------------

/** How far along its run the truck of a siding stands at home, and how far it rolls, up to the truck on the front track. */
export function yardRun(siding: number): { from: number; to: number } {
  const run = YARD_RUNS[siding];
  // Measured back from the end of the front track, where every run ends.
  return { from: YARD_LINES.standZ - YARD_LINES.back, to: run.length - (YARD_LINES.front.east - (YARD_LINES.goalX - GOODS.pitch)) };
}

const smooth = (t: number) => t * t * (3 - 2 * t);

/** Where the truck of a siding is now. */
export function yardTruck(state: Pick<TenYardState, "phase" | "played" | "since" | "at">, siding: number): RailSpot {
  const { from, to } = yardRun(siding);
  const out = siding === state.at ? smooth(truckOut(state as TenYardState)) : 0;
  return spotOn(YARD_RUNS[siding], from + (to - from) * out);
}

// ---------------------------------------------------------------------------
// Parcel Points: arrows and halts
// ---------------------------------------------------------------------------

/** Where the arrow of each set of points is laid, and the way it points: a little way on from them, along the line it chooses. */
export function arrowPlaces(state: Pick<RouteState, "arrows" | "shut">): RailSpot[] {
  return routeOf(state.arrows, state.shut)
    .slice(1)
    .map((edge) => spotOn(RAILS.edges[edge].track, Math.min(6.5, RAILS.edges[edge].track.length * 0.42)));
}

/** The points where the next arrow goes, or null once the plan has come to a halt. */
export function nextPoints(state: Pick<RouteState, "arrows" | "shut">): { x: number; z: number } | null {
  const route = routeOf(state.arrows, state.shut);
  const { node } = nodeAhead(RAILS, { edge: route[route.length - 1], way: 1 });
  if ((HALT_IDS as readonly string[]).includes(node)) return null;
  return RAILS.nodes[node];
}

/** Where the trestle stands on the line that is closed. */
export function closedPlace(shut: string | null): RailSpot | null {
  if (!shut) return null;
  const { track } = RAILS.edges[shut];
  return spotOn(track, track.length * 0.5);
}

/** Where the parcel train is, `back` behind the middle of its engine. */
export function parcelSpot(state: Pick<RouteState, "arrows" | "shut" | "run">, back = 0): RailSpot {
  // It stands ready on the way up from the loop, clear of the main line.
  const ready = { ...state, run: Math.max(state.run, 0) + 8 };
  const last = routeOf(state.arrows, state.shut);
  const whole = last.reduce((sum, edge) => sum + RAILS.edges[edge].track.length, 0);
  // At the end of its route it draws up short of the buffers.
  const { edge, along } = trainAt({ ...ready, run: Math.min(ready.run, whole - 2.4) }, back);
  return spotOn(RAILS.edges[edge].track, along);
}

/** The big number boards over the halts while a parcel is sent. */
export const HALT_BOARDS: readonly { number: number; id: string; x: number; z: number }[] = HALTS.map((halt) => ({ number: halt.number, id: HALT_IDS[halt.number - 1], x: halt.x, z: halt.z }));

// ---------------------------------------------------------------------------
// The camera
// ---------------------------------------------------------------------------

const at = (x: number, y: number, z: number): Point3 => ({ x, y: BASE_HEIGHT + y, z });

/** The band of the screen kept clear for what a game is played with: under the card at the top, over the buttons at the bottom. */
const BAND = { wide: { top: 0.56, bottom: -0.46 }, short: { top: 0.32, bottom: -0.6 }, tall: { top: 0.34, bottom: -0.36 } } as const;
/** On a phone held sideways the card and the words under it take up more of the height, and the buttons stand in the corners. */
const bandFor = (aspect: number) => (aspect >= 1.95 ? BAND.short : aspect >= 1 ? BAND.wide : BAND.tall);
const NORTH = Math.PI;

/** The corners of a box of the world, for the camera to keep in view. */
function boxed(west: number, east: number, north: number, south: number, high: number): Point3[] {
  return [at(west, 0, south), at(east, 0, south), at(west, high, north), at(east, high, north), at(west, high, south), at(east, high, south)];
}

function tensSights(state: TensTrainState, trains: TrainsMemory): Point3[] {
  const tail = trains.here ? Math.max(...trains.here.pulls.map((one) => one.back), 0) + COACH.pitch / 2 : 0;
  // At least as far as the end of the crowd, and a coach's room more than the train, so the next one has a place to roll up to.
  const crowd = state.waiting + state.aboard;
  const west = Math.max(-40, Math.min(STOPS.coupling - tail - 1, STOPS.coupling - 4 - (crowd / 10) * 1.4, CROWD.west - 1));
  return boxed(west, STOPS.coupling + 2.4, 33, 38.8, 1.6);
}

/** The view of a game played standing beside the line: from the south, where the numbers face, just far enough back for all it is played with. */
export function standingShot(game: ActivityGame, trains: TrainsMemory, aspect: number, out: ShotRuntime): ShotRuntime {
  const wide = aspect >= 1;
  const band = bandFor(aspect);
  switch (game.id) {
    case "coupling":
      return fitShot(tensSights(game.state, trains), [], aspect, { yaw: NORTH, pitch: wide ? 0.6 : 0.8, across: 0.95, ...band }, out);
    case "shunting": {
      const [first] = YARD_LINES.sidings;
      return fitShot(boxed(first - 1.2, YARD_LINES.goalX + 1.2, YARD_LINES.back + 1.2, GOODS_YARD.z + 1, 1.6), [], aspect, { yaw: NORTH, pitch: wide ? 0.72 : 0.85, across: 0.92, ...band }, out);
    }
    case "chiming": {
      const { y, radius } = TOWER_SIZE.clock;
      const r = radius * 1.18;
      const face = [at(CLOCK_TOWER.x - r, y - r, 29.3), at(CLOCK_TOWER.x + r, y - r, 29.3), at(CLOCK_TOWER.x - r, y + r, 29.3), at(CLOCK_TOWER.x + r, y + r, 29.3)];
      const { phase } = game.state;
      // The train the clock was set for is seen to come in under it.
      const line = phase === "train" || phase === "finish" ? [at(CLOCK_TOWER.x - 5, 0, 38.6), at(CLOCK_TOWER.x + 6, 0, 38.6)] : [];
      return fitShot([...face, ...line], [], aspect, { yaw: NORTH, pitch: 0.06, across: 0.9, ...band }, out);
    }
    default: {
      const halts = HALT_BOARDS.flatMap((halt) => [at(halt.x - 2, 0, halt.z), at(halt.x + 2, 5, halt.z)]);
      // On a wide screen the parcel's card is at the side, and the halts may come up to the plate; the train waits clear of the buttons.
      const top = wide ? 0.5 : band.top - 0.14;
      return fitShot([...halts, at(10, 0, wide ? 38 : 31), at(24, 0, wide ? 38 : 31)], [], aspect, { yaw: NORTH, pitch: wide ? 0.62 : 0.95, across: 0.97, top, bottom: wide ? -0.38 : band.bottom - 0.12 }, out);
    }
  }
}

/** On a wide screen the pedals stand at the right, where the next number comes in: the engine keeps so many metres to the left of the middle, under the card, and the signs over them. */
const LINE_VIEW = { aside: 3.2, top: 0.28, bottom: -0.3 } as const;

/** The view along the numbers: from the south, level with the engine, so that they are read like a ruler, and a little ahead of it the way it goes. */
export function lineShot(x: number, lead: number, aspect: number, out: ShotRuntime): ShotRuntime {
  const wide = aspect >= 1;
  const half = wide ? 9.5 : 6.2;
  const z = NUMBER_LINE.z;
  const middle = x + lead + (wide ? LINE_VIEW.aside : 0);
  const band = wide ? LINE_VIEW : BAND.tall;
  return fitShot(boxed(middle - half, middle + half, z - 0.8, z + 2.4, 2.4), [], aspect, { yaw: NORTH, pitch: 0.34, across: 0.98, top: band.top, bottom: band.bottom }, out);
}

/** The middle of the engine in Stop on the Number, on the map. */
export const lineEngine = (state: Pick<NumberStopState, "engine">): RailSpot => enginePose(state.engine, LOOP_LINE.graph);

/** The place of a race board beside the track, facing the engine as it comes. */
export function boardPlace(along: number): RailSpot {
  const spot = loopSpot(along);
  // Halfway between the two lines, which run a little way apart: clear of every engine, and seen from a long way off.
  const out = LOOP.gap / 2;
  return { x: spot.x + Math.cos(spot.yaw) * out, z: spot.z - Math.sin(spot.yaw) * out, yaw: spot.yaw + Math.PI };
}

/** Everything about the platform a standing game says: whether a train is to be there, and what it pulls. */
export function platformWants(game: ActivityGame | undefined): { here: boolean; coaches: number; trucks: number; waiting: boolean } | null {
  if (game?.id === "coupling") {
    const s: TensTrainState = game.state;
    return { here: s.phase === "build", coaches: s.coaches, trucks: s.trucks, waiting: true };
  }
  if (game?.id === "chiming") {
    const s: StationClockState = game.state;
    return { here: s.phase === "train" || s.phase === "finish" || s.phase === "done", coaches: 2, trucks: 0, waiting: false };
  }
  return null;
}

/** How many of a train's seats are taken as it leaves: every one, for only a train with a seat for each goes. */
export const seated = (state: TensTrainState): number => (state.phase === "build" ? 0 : friendsOf(state));
