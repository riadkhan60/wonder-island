/**
 * The games that are played out in the world rather than on a play mat: the
 * four of Breezy Peaks (Yuki's sled race, the flight with Skye, Gus's
 * climbing rock and Lola's lamb round-up); the six of Turbo Canyon, all
 * driven in Milo's kart (the Canyon Cup, Sum Gates, the Long Jump, Parcel
 * Post, Park It! and Kart Skittles); the six of Builder's Town, two
 * driven in the digger (Digger Dig and Bridge Builder) and four played at a
 * machine's controls (Crane Stack, Weighbridge, Ramp Roll and Pipe Tunnels);
 * the six of Whistle Junction, two driven in the steam engine (Loop Line
 * Race and Stop at the Number) and four played with big buttons (Tens and
 * Ones Train, Ten Truck Yard, Station Clock and Plan the Route); and the six
 * of Puffin Harbour, two sailed in the boat (Harbour Regatta and Captain's
 * Compass) and four played on the quay (Harbour Shop, Fair Shares, Measure
 * the Berth and Tally the Catch). The six of Cogwheel City and those of
 * Storybook Castle, Lantern Fair and Skylark Airfield have their part of this in
 * files of their own (`cityGames.ts`, `castleHub.ts`, `fairActivities.ts` and
 * `airfieldActivities.ts`).
 *
 * Each game has rules of its own. This is one way to start, move along,
 * finish and try again any of them, on the courses of its own world, so the
 * store and the 3D view can run whichever is being played without knowing
 * its rules. Every event says which game it came from.
 */
import { PADDOCK, SKY_CORRIDOR, SKY_JOIN, SKY_SITES, SKY_STAR_SHARES, SKY_TRACK } from "@/game/world/peaks/courses";
import { homeLength } from "@/game/world/peaks/skyPath";
import { FORK_MARKERS, MEADOW_GATE, NPCS as PEAKS_NPCS } from "@/game/world/peaks/layout";
import { RUN_FINISH, RUN_FORKS, RUN_TRACK, runHalfWidth } from "@/game/world/peaks/run";
import { NPCS as HARBOUR_NPCS } from "@/game/world/harbour/layout";
import { NPCS as TOWN_NPCS } from "@/game/world/town/layout";
import { NPCS as RAILWAY_NPCS } from "@/game/world/railway/layout";
import { NPCS as GARDEN_NPCS } from "@/game/world/garden/layout";
import { NPCS as CITY_NPCS } from "@/game/world/city/layout";
import { NPCS as CASTLE_NPCS } from "@/game/world/castle/layout";
import { NPCS as FUNFAIR_NPCS } from "@/game/world/funfair/layout";
import { NPCS as AIRFIELD_NPCS } from "@/game/world/airfield/layout";
import { ACTION_GAMES, isAirfieldGame, isFunfairGame, type ActionGameId, type NpcId, type NpcSpec } from "@/game/world/types";
import { pickHold, startClimb, tickClimb, type ClimbEvent, type ClimbState } from "./abcClimb";
import { chooseBridge, startBridge, tickBridge, type BridgeEvent, type BridgeState } from "./bridgeBuilder";
import { CANYON_CUP, CANYON_GATES, CANYON_JUMP, CANYON_PARK, CANYON_POST, CANYON_SKITTLES } from "./canyonDriving";
import { cityCount, cityRacer, isCityPlay, numberCity, pressCity, startCity, tapCity, tickCity, type CityEvent, type CityGame } from "./cityGames";
import { COMPASS_GAME, startCompass, tickCompass, type CompassEvent, type CompassState } from "./captainsCompass";
import { pressStack, startStack, tickStack, type StackEvent, type StackState } from "./craneStack";
import { scoopDig, startDig, tickDig, type DigEvent, type DigState } from "./diggerDig";
import { flightComplete, landNow, startFlight, tickFlight, type FlightCourse, type FlightEvent, type FlightState } from "./eagleFlight";
import { answerShares, loadBoat, pressShares, startShares, tickShares, type ShareEvent, type ShareState } from "./fairShares";
import { pressShop, putCoin, startShop, tickShop, type ShopEvent, type ShopState } from "./harbourShop";
import { COMPASS_COURSE, REGATTA_COURSES } from "./harbourSite";
import type { HoverInput } from "./hover";
import type { Kart } from "./kart";
import { chooseSkittles, skittlesResult, startSkittles, tickSkittles, type SkittlesEvent, type SkittlesState } from "./kartSkittles";
import { startHerd, tickHerd, type HerdEvent, type HerdField, type HerdState, type Lamb } from "./lambRoundUp";
import { CUP, cupResult, rematch as raceCupAgain, startCup, tickCup, type CupEvent, type CupState } from "./lapRace";
import { startLoopRace, tickLoopRace, type LoopRaceEvent, type LoopRaceState } from "./loopRace";
import { jumpResult, startJump, tickJump, type JumpEvent, type JumpState } from "./longJump";
import { answerBerth, pressBerth, startBerth, tickBerth, type BerthEvent, type BerthState } from "./measureBerth";
import { MINIGAMES } from "./minigames";
import { startNumberStop, tickNumberStop, type NumberStopEvent, type NumberStopState } from "./numberStop";
import { postResult, startPost, tickPost, type PostEvent, type PostState } from "./parcelPost";
import { parkResult, startPark, tickPark, type ParkEvent, type ParkState } from "./parkIt";
import { pressPipes, startPipes, tapPipes, tickPipes, type PipeEvent, type PipeState } from "./pipeTunnels";
import { engineKart } from "./railDrive";
import type { Engine } from "./railEngine";
import { ENGINE_LINE } from "./railwaySite";
import { pressRoll, startRoll, tickRoll, type RollEvent, type RollState } from "./rampRoll";
import { pressRoute, startRoute, tickRoute, type RouteEvent, type RouteState } from "./routePlan";
import { startRegatta, tickRegatta, type RegattaCourse, type RegattaEvent, type RegattaState } from "./regatta";
import { raceResult, rematch, startRace, tickRace, type RaceCourse, type RaceEvent, type RaceState } from "./sledRace";
import { pressStationClock, startStationClock, tickStationClock, type StationClockEvent, type StationClockState } from "./stationClock";
import { gatesResult, startGates, tickGates, type GatesEvent, type GatesState } from "./sumGates";
import { pressTensTrain, startTensTrain, tickTensTrain, type TensTrainEvent, type TensTrainState } from "./tensTrain";
import { pressTenYard, startTenYard, tickTenYard, type TenYardEvent, type TenYardState } from "./tenYard";
import { pressTally, startTally, steerTally, tickTally, type TallyEvent, type TallyState } from "./tallyCatch";
import { TOWN_BRIDGE, TOWN_DIG } from "./townSite";
import { pressWeigh, startWeigh, tickWeigh, type WeighEvent, type WeighState } from "./weighbridge";
import { pressDrumming, startDrumming, tapDrumming, tickDrumming, type DrumEvent, type DrumState } from "./beatAndRest";
import { chooseDoubling, pressDoubling, startDoubling, tickDoubling, type DewEvent, type DewState } from "./doubleDew";
import type { FlightHands, ShimmerState } from "./dragonflyFlight";
import {
  answerCastle,
  atCastle,
  castleCount,
  pressCastle,
  startCastle,
  tapCastle,
  tickCastleActivity,
  type CastleActivity,
  type CastleActivityEvent,
} from "./castleHub";
import type { Pony } from "./pony";
import { GARDEN_AIR } from "./gardenAir";
import { pressWings, startWings, tapWings, tickWings, type WingEvent, type WingState } from "./matchingWings";
import { pressSlicing, startSlicing, tickSlicing, type SliceEvent, type SliceState } from "./petalCake";
import { LAPS, POND_TRACK, startLaps, tickLaps, type LapsEvent, type LapsState } from "./pondLaps";
import { choosePlanting, pressPlanting, startPlanting, tickPlanting, type PlantEvent, type PlantState } from "./seedRows";
import { answerFair, isFairActivity, pressFair, startFair, tapFair, tickFairActivity, type FairActivity, type FairActivityEvent } from "./fairActivities";
import { airfieldPlane, flownOn, isAirfieldActivity, pressAirfield, startAirfield, tapAirfield, tickAirfield, type AirfieldActivity, type AirfieldActivityEvent } from "./airfieldActivities";
import type { StagePress } from "./stageTiles";

// ---------------------------------------------------------------------------
// The mountain's courses
// ---------------------------------------------------------------------------

/** The sled run, from the start gate on the crest down to Yuki in the meadow. */
export const RACE_COURSE: RaceCourse = {
  length: RUN_TRACK.length,
  finish: RUN_FINISH,
  forks: RUN_FORKS,
  markerRadius: FORK_MARKERS[0].radius,
  halfWidth: runHalfWidth,
};

/** Skye's loop round the mountain, measured from where a flight from her nest joins it. */
export const FLIGHT_COURSE: FlightCourse = {
  length: SKY_TRACK.length,
  sites: SKY_SITES.map((site) => ({ ...site, at: (site.at - SKY_JOIN + SKY_TRACK.length) % SKY_TRACK.length })),
  stars: SKY_STAR_SHARES.map((share) => SKY_TRACK.length * share),
  up: SKY_CORRIDOR.up,
  down: SKY_CORRIDOR.down,
  home: homeLength,
};

/** The stars in the sky on Skye's loop, in the order she passes them. */
export const SKY_STAR_IDS: readonly string[] = ["peaks-star-sky-crag", "peaks-star-sky-meadow", "peaks-star-sky-north"];

/** The lambs' meadow: blue-belled lambs sleep in the west pen, yellow-belled ones in the east. */
export const HERD_FIELD: HerdField = {
  x: PADDOCK.x,
  z: PADDOCK.z,
  halfWidth: PADDOCK.halfWidth,
  halfDepth: PADDOCK.halfDepth,
  pens: PADDOCK.pens.map((pen) => ({ ...pen, bell: pen.x < PADDOCK.x ? ("blue" as const) : ("yellow" as const) })),
  gate: MEADOW_GATE,
};

/**
 * Lola's lambs graze in the same spots in every round of her round-up, so
 * the round-up can start with them just where they were seen grazing before
 * it began. Each round has spots of its own.
 */
const HERD_SEED = 20_240_517;

/** Lola's lambs grazing out on the meadow before a round of the round-up, just where that round starts. */
export function meadowLambs(round: number): readonly Lamb[] {
  return startHerd(round, HERD_SEED, 0, HERD_FIELD).lambs;
}

/** Whose game each is. */
export const ACTIVITY_HOSTS = Object.fromEntries(ACTION_GAMES.map((id) => [id, MINIGAMES[id].host])) as Readonly<Record<ActionGameId, NpcId>>;

/** How far in front of a friend Milo is set down. */
const DROP_DISTANCE = 2.6;

/** In front of a game's friend, among the friends of the game's world, facing them. */
function inFrontOf(game: ActionGameId, friends: readonly NpcSpec[]): { x: number; z: number; yaw: number } {
  const host = friends.find((npc) => npc.id === ACTIVITY_HOSTS[game])!;
  return {
    x: host.x + Math.sin(host.yaw) * DROP_DISTANCE,
    z: host.z + Math.cos(host.yaw) * DROP_DISTANCE,
    yaw: Math.atan2(-Math.sin(host.yaw), -Math.cos(host.yaw)),
  };
}

/**
 * Where Milo stands once he leaves a game: in front of its friend, facing
 * them. Among the lambs he walks about himself, so he stays where he is; and
 * after a game driven in the kart, the digger, the boat or the hover racer he
 * stays at its wheel, wherever it has stopped.
 */
export const DROP_OFF: Readonly<Record<ActionGameId, { x: number; z: number; yaw: number } | null>> = {
  racing: inFrontOf("racing", PEAKS_NPCS),
  flying: inFrontOf("flying", PEAKS_NPCS),
  climbing: inFrontOf("climbing", PEAKS_NPCS),
  herding: null,
  laps: null,
  gates: null,
  jumps: null,
  parcels: null,
  parking: null,
  skittles: null,
  digging: null,
  stacking: inFrontOf("stacking", TOWN_NPCS),
  bridging: null,
  weighing: inFrontOf("weighing", TOWN_NPCS),
  rolling: inFrontOf("rolling", TOWN_NPCS),
  piping: inFrontOf("piping", TOWN_NPCS),
  steaming: null,
  coupling: inFrontOf("coupling", RAILWAY_NPCS),
  stopping: null,
  shunting: inFrontOf("shunting", RAILWAY_NPCS),
  chiming: inFrontOf("chiming", RAILWAY_NPCS),
  routing: inFrontOf("routing", RAILWAY_NPCS),
  sailing: null,
  charting: null,
  paying: inFrontOf("paying", HARBOUR_NPCS),
  sharing: inFrontOf("sharing", HARBOUR_NPCS),
  mooring: inFrontOf("mooring", HARBOUR_NPCS),
  tallying: inFrontOf("tallying", HARBOUR_NPCS),
  // After Pond Laps he stays on Shimmer's back, wherever she hovers.
  skimming: null,
  planting: inFrontOf("planting", GARDEN_NPCS),
  doubling: inFrontOf("doubling", GARDEN_NPCS),
  mirroring: inFrontOf("mirroring", GARDEN_NPCS),
  slicing: inFrontOf("slicing", GARDEN_NPCS),
  drumming: inFrontOf("drumming", GARDEN_NPCS),
  hovering: null,
  coding: inFrontOf("coding", CITY_NPCS),
  gearing: inFrontOf("gearing", CITY_NPCS),
  wiring: inFrontOf("wiring", CITY_NPCS),
  beaming: inFrontOf("beaming", CITY_NPCS),
  sifting: inFrontOf("sifting", CITY_NPCS),
  // After the two games on Domino's back he stays there, wherever she stands.
  galloping: null,
  reading: null,
  spelling: inFrontOf("spelling", CASTLE_NPCS),
  rhyming: inFrontOf("rhyming", CASTLE_NPCS),
  telling: inFrontOf("telling", CASTLE_NPCS),
  shelving: inFrontOf("shelving", CASTLE_NPCS),
  // After the marble run he stays in his ball.
  marbling: null,
  coasting: inFrontOf("coasting", FUNFAIR_NPCS),
  putting: inFrontOf("putting", FUNFAIR_NPCS),
  tossing: inFrontOf("tossing", FUNFAIR_NPCS),
  wheeling: inFrontOf("wheeling", FUNFAIR_NPCS),
  tiling: inFrontOf("tiling", FUNFAIR_NPCS),
  // After the Ring Race he flies on; the other flights end where they began, with the friend.
  zooming: null,
  drawing: inFrontOf("drawing", AIRFIELD_NPCS),
  posting: inFrontOf("posting", AIRFIELD_NPCS),
  spotting: inFrontOf("spotting", AIRFIELD_NPCS),
  landing: inFrontOf("landing", AIRFIELD_NPCS),
  balancing: inFrontOf("balancing", AIRFIELD_NPCS),
};

// ---------------------------------------------------------------------------
// Any of them
// ---------------------------------------------------------------------------

export type ActivityGame =
  | { id: "racing"; state: RaceState }
  | { id: "flying"; state: FlightState }
  | { id: "climbing"; state: ClimbState }
  | { id: "herding"; state: HerdState }
  | { id: "laps"; state: CupState }
  | { id: "gates"; state: GatesState }
  | { id: "jumps"; state: JumpState }
  | { id: "parcels"; state: PostState }
  | { id: "parking"; state: ParkState }
  | { id: "skittles"; state: SkittlesState }
  | { id: "digging"; state: DigState }
  | { id: "stacking"; state: StackState }
  | { id: "bridging"; state: BridgeState }
  | { id: "weighing"; state: WeighState }
  | { id: "rolling"; state: RollState }
  | { id: "piping"; state: PipeState }
  | { id: "steaming"; state: LoopRaceState }
  | { id: "coupling"; state: TensTrainState }
  | { id: "stopping"; state: NumberStopState }
  | { id: "shunting"; state: TenYardState }
  | { id: "chiming"; state: StationClockState }
  | { id: "routing"; state: RouteState }
  | { id: "sailing"; state: RegattaState }
  | { id: "charting"; state: CompassState }
  | { id: "paying"; state: ShopState }
  | { id: "sharing"; state: ShareState }
  | { id: "mooring"; state: BerthState }
  | { id: "tallying"; state: TallyState }
  | { id: "skimming"; state: LapsState }
  | { id: "planting"; state: PlantState }
  | { id: "doubling"; state: DewState }
  | { id: "mirroring"; state: WingState }
  | { id: "slicing"; state: SliceState }
  | { id: "drumming"; state: DrumState }
  | CityGame
  | CastleActivity
  | FairActivity
  | AirfieldActivity;

export type ActivityEvent =
  | { game: "racing"; event: RaceEvent }
  | { game: "flying"; event: FlightEvent }
  | { game: "climbing"; event: ClimbEvent }
  | { game: "herding"; event: HerdEvent }
  | { game: "laps"; event: CupEvent }
  | { game: "gates"; event: GatesEvent }
  | { game: "jumps"; event: JumpEvent }
  | { game: "parcels"; event: PostEvent }
  | { game: "parking"; event: ParkEvent }
  | { game: "skittles"; event: SkittlesEvent }
  | { game: "digging"; event: DigEvent }
  | { game: "stacking"; event: StackEvent }
  | { game: "bridging"; event: BridgeEvent }
  | { game: "weighing"; event: WeighEvent }
  | { game: "rolling"; event: RollEvent }
  | { game: "piping"; event: PipeEvent }
  | { game: "steaming"; event: LoopRaceEvent }
  | { game: "coupling"; event: TensTrainEvent }
  | { game: "stopping"; event: NumberStopEvent }
  | { game: "shunting"; event: TenYardEvent }
  | { game: "chiming"; event: StationClockEvent }
  | { game: "routing"; event: RouteEvent }
  | { game: "sailing"; event: RegattaEvent }
  | { game: "charting"; event: CompassEvent }
  | { game: "paying"; event: ShopEvent }
  | { game: "sharing"; event: ShareEvent }
  | { game: "mooring"; event: BerthEvent }
  | { game: "tallying"; event: TallyEvent }
  | { game: "skimming"; event: LapsEvent }
  | { game: "planting"; event: PlantEvent }
  | { game: "doubling"; event: DewEvent }
  | { game: "mirroring"; event: WingEvent }
  | { game: "slicing"; event: SliceEvent }
  | { game: "drumming"; event: DrumEvent }
  | CityEvent
  | CastleActivityEvent
  | FairActivityEvent
  | AirfieldActivityEvent;

/**
 * What moves a game along: the steering (1 right or up, -1 left or down),
 * the go pedal and brake of the kart or the digger (each from 0 to 1), the
 * hover racer's Hop, and where Milo is walking. A game takes what it is played with and leaves the
 * rest; the machines' games take nothing but the time.
 */
export interface ActivityInput extends HoverInput {
  milo: { x: number; z: number };
  /** Whether the Canyon Cup is to wait at its first word: the other karts are not all there to be seen yet. */
  waiting?: boolean;
  /** Whether the whistle's cord is pulled, in the games driven in the engine. */
  whistle?: boolean;
  /** The hands that fly Shimmer in Pond Laps, or null while they are busy with something else. */
  flight?: FlightHands | null;
  /** Whether somebody is being heard to talk: at Griff's drum a row waits for quiet, and so do the reminders of the city's games. */
  talking?: boolean;
  /** Whether Jump is held, in the games ridden on Domino. */
  jump?: boolean;
}

export interface ActivityStep {
  game: ActivityGame;
  events: ActivityEvent[];
}

/** The buoys the regatta is sailed round in a round of it. */
export function regattaCourse(round: number): RegattaCourse {
  return REGATTA_COURSES[Math.max(1, Math.min(REGATTA_COURSES.length, round)) - 1];
}

/** Sets a game up for a round, ready to start. The lambs need no dice: they start where they graze. */
export function startActivity(id: ActionGameId, round: number, seed: number, now: number): ActivityGame {
  if (isFunfairGame(id)) return startFair(id, round, seed, now);
  if (isAirfieldGame(id)) return startAirfield(id, round, seed, now);
  switch (id) {
    case "racing":
      return { id, state: startRace(round, 1, seed, now, RACE_COURSE) };
    case "flying":
      return { id, state: startFlight(round, seed, now, FLIGHT_COURSE) };
    case "climbing":
      return { id, state: startClimb(round, seed, now) };
    case "herding":
      return { id, state: startHerd(round, HERD_SEED, now, HERD_FIELD) };
    case "laps":
      return { id, state: startCup(round, 1, seed, now, CANYON_CUP) };
    case "gates":
      return { id, state: startGates(round, seed, now, CANYON_GATES) };
    case "jumps":
      return { id, state: startJump(round, seed, now, CANYON_JUMP) };
    case "parcels":
      return { id, state: startPost(round, seed, now, CANYON_POST) };
    case "parking":
      return { id, state: startPark(round, seed, now, CANYON_PARK) };
    case "skittles":
      return { id, state: startSkittles(round, seed, now, CANYON_SKITTLES) };
    case "digging":
      return { id, state: startDig(round, seed, now, TOWN_DIG) };
    case "stacking":
      return { id, state: startStack(round, seed, now) };
    case "bridging":
      return { id, state: startBridge(round, seed, now, TOWN_BRIDGE) };
    case "weighing":
      return { id, state: startWeigh(round, seed, now) };
    case "rolling":
      return { id, state: startRoll(round, seed, now) };
    case "piping":
      return { id, state: startPipes(round, seed, now) };
    case "steaming":
      return { id, state: startLoopRace(round, seed, now) };
    case "coupling":
      return { id, state: startTensTrain(round, seed, now) };
    case "stopping":
      return { id, state: startNumberStop(round, seed, now) };
    case "shunting":
      return { id, state: startTenYard(round, seed, now) };
    case "chiming":
      return { id, state: startStationClock(round, seed, now) };
    case "routing":
      return { id, state: startRoute(round, seed, now) };
    case "sailing":
      return { id, state: startRegatta(round, seed, now, regattaCourse(round)) };
    case "charting":
      return { id, state: startCompass(round, seed, now, COMPASS_COURSE) };
    case "paying":
      return { id, state: startShop(round, seed, now) };
    case "sharing":
      return { id, state: startShares(round, seed, now) };
    case "mooring":
      return { id, state: startBerth(round, seed, now) };
    case "tallying":
      return { id, state: startTally(round, seed, now) };
    case "skimming":
      return { id, state: startLaps(round, seed, now) };
    case "planting":
      return { id, state: startPlanting(round, seed, now) };
    case "doubling":
      return { id, state: startDoubling(round, seed, now) };
    case "mirroring":
      return { id, state: startWings(round, seed, now) };
    case "slicing":
      return { id, state: startSlicing(round, seed, now) };
    case "drumming":
      return { id, state: startDrumming(round, seed, now) };
    case "hovering":
    case "coding":
    case "gearing":
    case "wiring":
    case "beaming":
    case "sifting":
      return startCity(id, round, seed, now);
    case "galloping":
    case "reading":
    case "spelling":
    case "rhyming":
    case "telling":
    case "shelving":
      return startCastle(id, round, seed, now);
  }
}

/** Milo's kart in a driving game, the digger in a digger game, the engine on its rails, the boat in a sailing game, the racer in the Hover Cup, the pony or the ball on the marble run, as it is now; the other games have none. */
export function activityKart(game: ActivityGame): Kart | null {
  if (isAirfieldActivity(game)) return airfieldPlane(game);
  switch (game.id) {
    case "laps":
      return game.state.milo.kart;
    case "gates":
    case "jumps":
    case "parcels":
    case "parking":
    case "skittles":
    case "digging":
    case "bridging":
      return game.state.kart;
    case "steaming":
    case "stopping":
      return engineKart(game.state.engine, ENGINE_LINE);
    case "sailing":
      return game.state.milo.boat;
    case "charting":
      return game.state.boat;
    case "hovering":
      return cityRacer(game);
    case "galloping":
    case "reading":
      return game.state.pony.kart;
    case "marbling":
      return game.state.milo.ball;
    default:
      return null;
  }
}

/** Milo's steam engine in the railway's driving games, with its place on the rails; the other games have none. */
export function activityEngine(game: ActivityGame): Engine | null {
  return game.id === "steaming" || game.id === "stopping" ? game.state.engine : null;
}

/** Shimmer as Pond Laps has her now, with Milo on her back; the other games have none. */
export function activityShimmer(game: ActivityGame): ShimmerState | null {
  return game.id === "skimming" ? game.state.flyer : null;
}

/** Domino as a game ridden on her has her now, with Milo on her back; the other games have none. */
export function activityPony(game: ActivityGame): Pony | null {
  return game.id === "galloping" || game.id === "reading" ? game.state.pony : null;
}

/** Moves a game on to `now`. */
export function tickActivity(game: ActivityGame, now: number, input: ActivityInput): ActivityStep {
  if (isFairActivity(game)) return tickFairActivity(game, now, input);
  if (isAirfieldActivity(game)) return tickAirfield(game, now, input);
  switch (game.id) {
    case "racing": {
      const { state, events } = tickRace(game.state, now, input.steer, RACE_COURSE);
      return { game: { id: "racing", state }, events: events.map((event) => ({ game: "racing", event })) };
    }
    case "flying": {
      const { state, events } = tickFlight(game.state, now, input.steer, FLIGHT_COURSE);
      return { game: { id: "flying", state }, events: events.map((event) => ({ game: "flying", event })) };
    }
    case "climbing": {
      const { state, events } = tickClimb(game.state, now);
      if (state === game.state) return { game, events: [] };
      return { game: { id: "climbing", state }, events: events.map((event) => ({ game: "climbing", event })) };
    }
    case "herding": {
      const { state, events } = tickHerd(game.state, now, input.milo, HERD_FIELD);
      return { game: { id: "herding", state }, events: events.map((event) => ({ game: "herding", event })) };
    }
    case "laps": {
      const { state, events } = tickCup(game.state, now, input, CANYON_CUP, input.waiting);
      return { game: { id: "laps", state }, events: events.map((event) => ({ game: "laps", event })) };
    }
    case "gates": {
      const { state, events } = tickGates(game.state, now, input, CANYON_GATES);
      return { game: { id: "gates", state }, events: events.map((event) => ({ game: "gates", event })) };
    }
    case "jumps": {
      const { state, events } = tickJump(game.state, now, input, CANYON_JUMP);
      return { game: { id: "jumps", state }, events: events.map((event) => ({ game: "jumps", event })) };
    }
    case "parcels": {
      const { state, events } = tickPost(game.state, now, input, CANYON_POST);
      return { game: { id: "parcels", state }, events: events.map((event) => ({ game: "parcels", event })) };
    }
    case "parking": {
      const { state, events } = tickPark(game.state, now, input, CANYON_PARK);
      return { game: { id: "parking", state }, events: events.map((event) => ({ game: "parking", event })) };
    }
    case "skittles": {
      const { state, events } = tickSkittles(game.state, now, input, CANYON_SKITTLES);
      return { game: { id: "skittles", state }, events: events.map((event) => ({ game: "skittles", event })) };
    }
    case "digging": {
      const { state, events } = tickDig(game.state, now, input, TOWN_DIG);
      return { game: { id: "digging", state }, events: events.map((event) => ({ game: "digging", event })) };
    }
    case "stacking": {
      const { state, events } = tickStack(game.state, now);
      return { game: { id: "stacking", state }, events: events.map((event) => ({ game: "stacking", event })) };
    }
    case "bridging": {
      const { state, events } = tickBridge(game.state, now, input, TOWN_BRIDGE);
      return { game: { id: "bridging", state }, events: events.map((event) => ({ game: "bridging", event })) };
    }
    case "weighing": {
      const { state, events } = tickWeigh(game.state, now);
      return { game: { id: "weighing", state }, events: events.map((event) => ({ game: "weighing", event })) };
    }
    case "rolling": {
      const { state, events } = tickRoll(game.state, now);
      return { game: { id: "rolling", state }, events: events.map((event) => ({ game: "rolling", event })) };
    }
    case "piping": {
      const { state, events } = tickPipes(game.state, now);
      return { game: { id: "piping", state }, events: events.map((event) => ({ game: "piping", event })) };
    }
    case "steaming": {
      const { state, events } = tickLoopRace(game.state, now, input);
      return { game: { id: "steaming", state }, events: events.map((event) => ({ game: "steaming", event })) };
    }
    case "coupling": {
      const { state, events } = tickTensTrain(game.state, now);
      return { game: { id: "coupling", state }, events: events.map((event) => ({ game: "coupling", event })) };
    }
    case "stopping": {
      const { state, events } = tickNumberStop(game.state, now, input);
      return { game: { id: "stopping", state }, events: events.map((event) => ({ game: "stopping", event })) };
    }
    case "shunting": {
      const { state, events } = tickTenYard(game.state, now);
      return { game: { id: "shunting", state }, events: events.map((event) => ({ game: "shunting", event })) };
    }
    case "chiming": {
      const { state, events } = tickStationClock(game.state, now);
      return { game: { id: "chiming", state }, events: events.map((event) => ({ game: "chiming", event })) };
    }
    case "routing": {
      const { state, events } = tickRoute(game.state, now);
      return { game: { id: "routing", state }, events: events.map((event) => ({ game: "routing", event })) };
    }
    case "sailing": {
      const { state, events } = tickRegatta(game.state, now, input, regattaCourse(game.state.round));
      return { game: { id: "sailing", state }, events: events.map((event) => ({ game: "sailing", event })) };
    }
    case "charting": {
      const { state, events } = tickCompass(game.state, now, input, COMPASS_COURSE);
      return { game: { id: "charting", state }, events: events.map((event) => ({ game: "charting", event })) };
    }
    case "paying": {
      const { state, events } = tickShop(game.state, now);
      return { game: { id: "paying", state }, events: events.map((event) => ({ game: "paying", event })) };
    }
    case "sharing": {
      const { state, events } = tickShares(game.state, now);
      return { game: { id: "sharing", state }, events: events.map((event) => ({ game: "sharing", event })) };
    }
    case "mooring": {
      const { state, events } = tickBerth(game.state, now);
      return { game: { id: "mooring", state }, events: events.map((event) => ({ game: "mooring", event })) };
    }
    case "tallying": {
      const { state, events } = tickTally(game.state, now);
      return { game: { id: "tallying", state }, events: events.map((event) => ({ game: "tallying", event })) };
    }
    case "skimming": {
      const { state, events } = tickLaps(game.state, now, input.flight ?? null, GARDEN_AIR);
      return { game: { id: "skimming", state }, events: events.map((event) => ({ game: "skimming", event })) };
    }
    case "planting": {
      const { state, events } = tickPlanting(game.state, now);
      return { game: { id: "planting", state }, events: events.map((event) => ({ game: "planting", event })) };
    }
    case "doubling": {
      const { state, events } = tickDoubling(game.state, now);
      return { game: { id: "doubling", state }, events: events.map((event) => ({ game: "doubling", event })) };
    }
    case "mirroring": {
      const { state, events } = tickWings(game.state, now);
      return { game: { id: "mirroring", state }, events: events.map((event) => ({ game: "mirroring", event })) };
    }
    case "slicing": {
      const { state, events } = tickSlicing(game.state, now);
      return { game: { id: "slicing", state }, events: events.map((event) => ({ game: "slicing", event })) };
    }
    case "drumming": {
      const { state, events } = tickDrumming(game.state, now, input.talking);
      return { game: { id: "drumming", state }, events: events.map((event) => ({ game: "drumming", event })) };
    }
    case "hovering":
    case "coding":
    case "gearing":
    case "wiring":
    case "beaming":
    case "sifting":
      return tickCity(game, now, input);
    case "galloping":
    case "reading":
    case "spelling":
    case "rhyming":
    case "telling":
    case "shelving":
      return tickCastleActivity(game, now, { ...input, jump: input.jump ?? false }, input.talking);
  }
}

/** The child picks a hold on the climbing rock. Nothing happens in the other games. */
export function pickActivityHold(game: ActivityGame, column: number, now: number): ActivityStep {
  if (game.id !== "climbing") return { game, events: [] };
  const { state, events } = pickHold(game.state, column, now);
  if (state === game.state) return { game, events: [] };
  return { game: { id: "climbing", state }, events: events.map((event) => ({ game: "climbing", event })) };
}

/**
 * The child presses an answer button: one of the numbers offered at the
 * skittle lane, or one of the planks offered at a ditch on the new road, by
 * its length; and on the harbour's quay a coin for the counter, by what it is
 * worth, or an answer to a question. Nothing happens in the other games.
 */
export function answerActivity(game: ActivityGame, number: number): ActivityStep {
  if (isFairActivity(game)) return answerFair(game, number);
  if (game.id === "bridging") {
    const { state, events } = chooseBridge(game.state, number);
    if (state === game.state) return { game, events: [] };
    return { game: { id: "bridging", state }, events: events.map((event) => ({ game: "bridging", event })) };
  }
  if (game.id === "paying") {
    const { state, events } = putCoin(game.state, number);
    return { game: state === game.state ? game : { id: "paying", state }, events: events.map((event) => ({ game: "paying", event })) };
  }
  if (game.id === "sharing") {
    const { state, events } = answerShares(game.state, number);
    return { game: state === game.state ? game : { id: "sharing", state }, events: events.map((event) => ({ game: "sharing", event })) };
  }
  if (game.id === "mooring") {
    const { state, events } = answerBerth(game.state, number);
    return { game: state === game.state ? game : { id: "mooring", state }, events: events.map((event) => ({ game: "mooring", event })) };
  }
  if (game.id === "tallying") {
    const { state, events } = pressTally(game.state, number);
    return { game: state === game.state ? game : { id: "tallying", state }, events: events.map((event) => ({ game: "tallying", event })) };
  }
  if (game.id === "planting") {
    const { state, events } = choosePlanting(game.state, number);
    return { game: state === game.state ? game : { id: "planting", state }, events: events.map((event) => ({ game: "planting", event })) };
  }
  if (game.id === "doubling") {
    const { state, events } = chooseDoubling(game.state, number);
    return { game: state === game.state ? game : { id: "doubling", state }, events: events.map((event) => ({ game: "doubling", event })) };
  }
  if (isCityPlay(game)) return numberCity(game, number);
  if (atCastle(game)) return answerCastle(game, number);
  if (game.id !== "skittles") return { game, events: [] };
  const { state, events } = chooseSkittles(game.state, number);
  if (state === game.state) return { game, events: [] };
  return { game: { id: "skittles", state }, events: events.map((event) => ({ game: "skittles", event })) };
}

/** A button pressed in one of the town's or the railway's games, or on the harbour's quay: the arrows, Go, or Scoop in the digger. */
export type ActivityPress = "left" | "right" | "up" | "down" | "go" | "scoop";

/** Any button there is: on the fair's stage two more turn the tile in hand and take the next one. */
export type AnyPress = ActivityPress | StagePress;

/**
 * The child presses a button: the crane's levers (left, right and down to
 * lower the hook), the scale's buttons for a brick more or less (up and
 * down), the ramp's higher, lower and let go (up, down and go), the pipe
 * yard's arrows and turn (go), or Scoop in the digger. A press a game has no
 * button for does nothing. A press that changes nothing leaves the very same
 * game, though what the game says of it, a nudge, still comes.
 */
export function pressActivity(game: ActivityGame, press: AnyPress): ActivityStep {
  if (isFairActivity(game)) return pressFair(game, press);
  if (isAirfieldActivity(game)) return pressAirfield(game, press);
  if (press === "turn" || press === "next") return { game, events: [] };
  switch (game.id) {
    case "stacking": {
      if (press !== "left" && press !== "right" && press !== "down") return { game, events: [] };
      const { state, events } = pressStack(game.state, press);
      return { game: state === game.state ? game : { id: "stacking", state }, events: events.map((event) => ({ game: "stacking", event })) };
    }
    case "weighing": {
      if (press !== "up" && press !== "down") return { game, events: [] };
      const { state, events } = pressWeigh(game.state, press);
      return { game: state === game.state ? game : { id: "weighing", state }, events: events.map((event) => ({ game: "weighing", event })) };
    }
    case "rolling": {
      if (press !== "up" && press !== "down" && press !== "go") return { game, events: [] };
      const { state, events } = pressRoll(game.state, press);
      return { game: state === game.state ? game : { id: "rolling", state }, events: events.map((event) => ({ game: "rolling", event })) };
    }
    case "piping": {
      if (press === "scoop") return { game, events: [] };
      const { state, events } = pressPipes(game.state, press);
      return { game: state === game.state ? game : { id: "piping", state }, events: events.map((event) => ({ game: "piping", event })) };
    }
    case "coupling": {
      if (press === "scoop") return { game, events: [] };
      const { state, events } = pressTensTrain(game.state, press);
      return { game: state === game.state ? game : { id: "coupling", state }, events: events.map((event) => ({ game: "coupling", event })) };
    }
    case "shunting": {
      if (press === "scoop" || press === "up" || press === "down") return { game, events: [] };
      const { state, events } = pressTenYard(game.state, press);
      return { game: state === game.state ? game : { id: "shunting", state }, events: events.map((event) => ({ game: "shunting", event })) };
    }
    case "chiming": {
      if (press === "scoop") return { game, events: [] };
      const { state, events } = pressStationClock(game.state, press);
      return { game: state === game.state ? game : { id: "chiming", state }, events: events.map((event) => ({ game: "chiming", event })) };
    }
    case "routing": {
      if (press === "scoop") return { game, events: [] };
      const { state, events } = pressRoute(game.state, press);
      return { game: state === game.state ? game : { id: "routing", state }, events: events.map((event) => ({ game: "routing", event })) };
    }
    case "digging": {
      if (press !== "scoop") return { game, events: [] };
      const { state, events } = scoopDig(game.state, TOWN_DIG);
      return { game: state === game.state ? game : { id: "digging", state }, events: events.map((event) => ({ game: "digging", event })) };
    }
    case "paying": {
      if (press === "scoop") return { game, events: [] };
      const { state, events } = pressShop(game.state, press);
      return { game: state === game.state ? game : { id: "paying", state }, events: events.map((event) => ({ game: "paying", event })) };
    }
    case "sharing": {
      if (press === "scoop") return { game, events: [] };
      const { state, events } = pressShares(game.state, press);
      return { game: state === game.state ? game : { id: "sharing", state }, events: events.map((event) => ({ game: "sharing", event })) };
    }
    case "mooring": {
      if (press === "scoop") return { game, events: [] };
      const { state, events } = pressBerth(game.state, press);
      return { game: state === game.state ? game : { id: "mooring", state }, events: events.map((event) => ({ game: "mooring", event })) };
    }
    case "tallying": {
      if (press === "scoop") return { game, events: [] };
      const { state, events } = steerTally(game.state, press);
      return { game: state === game.state ? game : { id: "tallying", state }, events: events.map((event) => ({ game: "tallying", event })) };
    }
    case "planting": {
      if (press === "scoop") return { game, events: [] };
      const { state, events } = pressPlanting(game.state, press);
      return { game: state === game.state ? game : { id: "planting", state }, events: events.map((event) => ({ game: "planting", event })) };
    }
    case "doubling": {
      if (press === "scoop") return { game, events: [] };
      const { state, events } = pressDoubling(game.state, press);
      return { game: state === game.state ? game : { id: "doubling", state }, events: events.map((event) => ({ game: "doubling", event })) };
    }
    case "mirroring": {
      if (press === "scoop") return { game, events: [] };
      const { state, events } = pressWings(game.state, press);
      return { game: state === game.state ? game : { id: "mirroring", state }, events: events.map((event) => ({ game: "mirroring", event })) };
    }
    case "slicing": {
      if (press === "scoop") return { game, events: [] };
      const { state, events } = pressSlicing(game.state, press);
      return { game: state === game.state ? game : { id: "slicing", state }, events: events.map((event) => ({ game: "slicing", event })) };
    }
    case "drumming": {
      if (press === "scoop" || press === "down") return { game, events: [] };
      const { state, events } = pressDrumming(game.state, press);
      return { game: state === game.state ? game : { id: "drumming", state }, events: events.map((event) => ({ game: "drumming", event })) };
    }
    case "hovering":
    case "coding":
    case "gearing":
    case "wiring":
    case "beaming":
    case "sifting":
      return pressCity(game, press);
    default:
      if (atCastle(game) && press !== "scoop") return pressCastle(game, press);
      return { game, events: [] };
  }
}

/** The child taps a pipe in the yard at Pipe Tunnels, by its place on the board, to turn it; or a boat at Fair Shares, to put a crate in it. Nothing happens in the other games. */
export function tapActivity(game: ActivityGame, cell: number): ActivityStep {
  if (isFairActivity(game)) return tapFair(game, cell);
  if (isAirfieldActivity(game)) return tapAirfield(game, cell);
  if (game.id === "sharing") {
    const { state, events } = loadBoat(game.state, cell);
    return { game: state === game.state ? game : { id: "sharing", state }, events: events.map((event) => ({ game: "sharing", event })) };
  }
  if (game.id === "mirroring") {
    const { state, events } = tapWings(game.state, cell);
    return { game: state === game.state ? game : { id: "mirroring", state }, events: events.map((event) => ({ game: "mirroring", event })) };
  }
  if (game.id === "drumming") {
    const { state, events } = tapDrumming(game.state, cell);
    return { game: state === game.state ? game : { id: "drumming", state }, events: events.map((event) => ({ game: "drumming", event })) };
  }
  if (isCityPlay(game)) return tapCity(game, cell);
  if (atCastle(game)) return tapCastle(game, cell);
  if (game.id !== "piping") return { game, events: [] };
  const { state, events } = tapPipes(game.state, cell);
  return { game: state === game.state ? game : { id: "piping", state }, events: events.map((event) => ({ game: "piping", event })) };
}

/** How much of a round is done, out of the number that finishes it. */
export interface RoundCount {
  done: number;
  need: number;
}

/**
 * How far a round has come in the games that are counted in turns: the sums,
 * pads, parcels, bays or questions of a driving game; the trucks filled,
 * blocks placed, ditches crossed, loads balanced, barrels in the cart and
 * yards joined in the town; the trains, numbers, clocks and routes of the
 * railway; the turns of the harbour's and the garden's games, and the laps
 * of the pond. Nothing in the others: the races tell of a lap and a place,
 * and the flight, the climb and the round-up show it in the world.
 */
export function roundCount(game: ActivityGame): RoundCount | null {
  const of = (result: { right: number; need: number }): RoundCount => ({ done: result.right, need: result.need });
  if (isFairActivity(game)) return game.id === "marbling" ? null : of(game.state);
  if (isAirfieldActivity(game)) return game.id === "zooming" ? null : of(game.state);
  switch (game.id) {
    case "gates":
      return of(gatesResult(game.state));
    case "jumps":
      return of(jumpResult(game.state));
    case "parcels":
      return of(postResult(game.state));
    case "parking":
      return of(parkResult(game.state));
    case "skittles":
      return of(skittlesResult(game.state));
    case "digging":
    case "stacking":
    case "bridging":
    case "weighing":
    case "rolling":
    case "piping":
    case "coupling":
    case "stopping":
    case "shunting":
    case "chiming":
    case "routing":
    case "paying":
    case "sharing":
    case "mooring":
    case "tallying":
    case "planting":
    case "slicing":
    case "drumming":
      return of(game.state);
    case "charting":
      return { done: game.state.right, need: COMPASS_GAME.need };
    case "doubling":
      return { done: game.state.done, need: game.state.need };
    case "mirroring":
      return { done: game.state.flown, need: game.state.need };
    case "hovering":
    case "coding":
    case "gearing":
    case "wiring":
    case "beaming":
    case "sifting":
      return cityCount(game);
    case "skimming": {
      const need = LAPS.laps[game.state.round - 1];
      return { done: Math.max(0, Math.min(need, Math.floor(game.state.progress / POND_TRACK.length))), need };
    }
    default:
      return atCastle(game) ? castleCount(game) : null;
  }
}

/**
 * Whether the round is won: the child has done all it asks, though the last
 * block may still be going on, the water still running, or the friend still
 * cheering. Nothing can undo it, so the round is the child's to keep from
 * this moment on, whatever they do next.
 */
export function roundWon(game: ActivityGame): boolean {
  const { phase } = game.state;
  switch (game.id) {
    case "racing":
      return (phase === "finish" || phase === "done") && raceResult(game.state).passed;
    case "flying":
      return flightComplete(game.state, FLIGHT_COURSE);
    case "climbing":
      return phase === "top" || phase === "down" || phase === "done";
    case "herding":
      return phase === "cheer" || phase === "done";
    case "laps":
      return cupResult(game.state).passed;
    default: {
      // The other games go on until they are done, so one that is over is always won.
      const count = roundCount(game);
      return phase === "done" || (count === null ? phase === "finish" : count.done >= count.need);
    }
  }
}

/**
 * How a game came out once it is over: "passed" finishes the round, "again"
 * is played again. Null while it is still going.
 *
 * A sled race needs enough of Yuki's calls followed, a flight all the places
 * its round asks. The other games always finish: they go on until they are
 * done, and a race is, in whatever place, once Milo is over the line.
 */
export function activityOutcome(game: ActivityGame): "passed" | "again" | null {
  if (game.state.phase !== "done") return null;
  return roundWon(game) ? "passed" : "again";
}

/** What a game looks like behind the card that tells how a round of it came out: it stands still, but whatever flies flies on. */
export const afterRound = (game: ActivityGame, now: number): ActivityGame => (isAirfieldActivity(game) ? flownOn(game, now) : game);

/** The same round once more: a race again with a little more help, the others from the start. */
export function tryActivityAgain(game: ActivityGame, seed: number, now: number): ActivityGame {
  if (game.id === "racing") return { id: "racing", state: rematch(game.state, seed, now, RACE_COURSE) };
  return startActivity(game.id, game.state.round, seed, now);
}

/** The next round of a game. In the Cup the others hold back for a child who has just come in behind the first three, so that there is a place among them to drive for. */
export function startNextRound(game: ActivityGame, round: number, seed: number, now: number): ActivityGame {
  if (game.id === "laps" && cupResult(game.state).placing > CUP.podium) return { id: "laps", state: raceCupAgain(game.state, seed, now, CANYON_CUP, round) };
  return startActivity(game.id, round, seed, now);
}

/**
 * The child would like to stop. Null when Milo can simply leave, as he can
 * from every game on the ground; in the sky, Skye first flies him home to
 * her nest, and the game ends once she lands.
 */
export function stopActivity(game: ActivityGame, now: number): ActivityStep | null {
  if (game.id !== "flying" || game.state.phase === "done") return null;
  const { state, events } = landNow(game.state, now, FLIGHT_COURSE);
  if (state === game.state) return { game, events: [] };
  return { game: { id: "flying", state }, events: events.map((event) => ({ game: "flying", event })) };
}
