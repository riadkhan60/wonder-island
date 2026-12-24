/**
 * Skylark Airfield's six games as the hub in `activities.ts` runs them:
 * started, moved along, and worked by the hands that fly the plane, by a press
 * or by a touch. Four are flown and two are played standing. A step that
 * changes nothing gives back the very same game.
 */
import { isAirfieldGame, isPlaneGame, type ActionGameId, type AirfieldGameId } from "@/game/world/types";
import type { AnyPress } from "./activities";
import { RACE_SKY } from "./airfieldSite";
import { callPlane, pressHighLow, startHighLow, tickHighLow, type HighLowEvent, type HighLowState } from "./highLow";
import { pressLevel, startLevelLoad, tapHold, tickLevelLoad, type LevelLoadEvent, type LevelLoadState } from "./levelLoad";
import { lowCraft } from "./lowFlight";
import { photoField, startPhotoFlight, tickPhotoFlight, type PhotoFlightEvent, type PhotoFlightState } from "./photoFlight";
import type { Plane, PlaneInput } from "./plane";
import { startRingRace, tickRingRace, type RingRaceEvent, type RingRaceState } from "./ringRace";
import { SKY_FIELD, startSkyDrawing, tickSkyDrawing, type SkyDrawingEvent, type SkyDrawingState } from "./skyDrawing";
import { POST_FIELD, startWorldPost, tickWorldPost, type WorldPostEvent, type WorldPostState } from "./worldPost";

export type AirfieldActivity =
  | { id: "zooming"; state: RingRaceState }
  | { id: "drawing"; state: SkyDrawingState }
  | { id: "posting"; state: WorldPostState }
  | { id: "spotting"; state: PhotoFlightState }
  | { id: "landing"; state: HighLowState }
  | { id: "balancing"; state: LevelLoadState };

export type AirfieldActivityEvent =
  | { game: "zooming"; event: RingRaceEvent }
  | { game: "drawing"; event: SkyDrawingEvent }
  | { game: "posting"; event: WorldPostEvent }
  | { game: "spotting"; event: PhotoFlightEvent }
  | { game: "landing"; event: HighLowEvent }
  | { game: "balancing"; event: LevelLoadEvent };

interface AirfieldStep {
  game: AirfieldActivity;
  events: AirfieldActivityEvent[];
}

export const isAirfieldActivity = (game: { id: ActionGameId }): game is AirfieldActivity => isAirfieldGame(game.id);

/** What a game's own rules give back, with its name on it. */
function named<Id extends AirfieldGameId, S, E>(game: { id: Id; state: S }, step: { state: S; events: E[] }) {
  return {
    game: step.state === game.state ? game : { id: game.id, state: step.state },
    events: step.events.map((event) => ({ game: game.id, event })),
  };
}

export function startAirfield(id: AirfieldGameId, round: number, seed: number, now: number): AirfieldActivity {
  switch (id) {
    case "zooming":
      return { id, state: startRingRace(round, seed, now) };
    case "drawing":
      return { id, state: startSkyDrawing(round, seed, now) };
    case "posting":
      return { id, state: startWorldPost(round, seed, now) };
    case "spotting":
      return { id, state: startPhotoFlight(round, seed, now) };
    case "landing":
      return { id, state: startHighLow(round, seed, now) };
    case "balancing":
      return { id, state: startLevelLoad(round, seed, now) };
  }
}

export function tickAirfield(game: AirfieldActivity, now: number, hands: PlaneInput): AirfieldStep {
  switch (game.id) {
    case "zooming":
      return named(game, tickRingRace(game.state, now, hands, RACE_SKY));
    case "drawing":
      return named(game, tickSkyDrawing(game.state, now, hands));
    case "posting":
      return named(game, tickWorldPost(game.state, now, hands));
    case "spotting":
      return named(game, tickPhotoFlight(game.state, now, hands));
    case "landing":
      return named(game, tickHighLow(game.state, now));
    case "balancing":
      return named(game, tickLevelLoad(game.state, now));
  }
}

/** Buttercup as a game that is flown has her now, with Milo in her. The two on the ground have none. */
export function airfieldPlane(game: AirfieldActivity): Plane | null {
  switch (game.id) {
    case "zooming":
      return game.state.plane;
    case "drawing":
      return lowCraft(game.state.plane, SKY_FIELD);
    case "posting":
      return lowCraft(game.state.plane, POST_FIELD);
    case "spotting":
      return lowCraft(game.state.plane, photoField(game.state.round));
    default:
      return null;
  }
}

/** Once a round is over, whatever flies flies on by herself, behind the card that tells how it came out: nothing can stand still in the air. */
export function flownOn(game: AirfieldActivity, now: number): AirfieldActivity {
  return isPlaneGame(game.id) ? tickAirfield(game, now, { steer: 0, throttle: 0, brake: 0 }).game : game;
}

/** A button pressed in one of the two games on the ground: along the planes or the holds, and the big one. In the air there is the stick, and the big button is one of her own. */
export function pressAirfield(game: AirfieldActivity, press: AnyPress): AirfieldStep {
  if (press === "scoop" || press === "turn" || press === "next") return { game, events: [] };
  if (game.id === "landing") return named(game, pressHighLow(game.state, press));
  if (game.id === "balancing") return named(game, pressLevel(game.state, press));
  return { game, events: [] };
}

/** A touch on one of the things there are, by its place from the left: a plane that waits to land, or a hold to load. */
export function tapAirfield(game: AirfieldActivity, place: number): AirfieldStep {
  if (game.id === "landing") return named(game, callPlane(game.state, place));
  if (game.id === "balancing") return named(game, tapHold(game.state, place));
  return { game, events: [] };
}
