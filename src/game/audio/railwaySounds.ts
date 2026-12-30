/**
 * What Whistle Junction sounds like: its engine at work between the games, and
 * what happens in the six games. The engine's whistle is the railway's own
 * cheer: it starts every train and ends every game.
 */
import type { ActivityEvent } from "@/game/logic/activities";
import { ENGINE, type EngineEvent } from "@/game/logic/railEngine";
import type { RailwayGameId } from "@/game/world/types";
import type { EngineSound } from "./audio";
import type { Sound } from "./townSounds";

/** Any of the railway's games' events, with the game it belongs to. */
export type RailwayEvent = Extract<ActivityEvent, { game: RailwayGameId }>;

/** A friend asks for something: rung in, so a child looks up to hear it. */
const ASK: Sound[] = [["callout"]];
/** Another go: the gentle sound of every game. */
const SLIP: Sound[] = [["tryagain"]];
/** A game finished: the whistle, a little higher. */
const HOORAY: Sound[] = [["railWhistle", { rate: 1.12 }]];
/** A press that can do nothing now: a small, low note. */
const NUDGE: Sound[] = [["boop", { rate: 0.75, volume: 0.7 }]];

/**
 * The steam engine's chuffs, quicker and louder the faster it runs, forwards
 * or backwards, or null while it stands: a steam engine at rest is quiet. The
 * numbers are rounded, so the sound is changed only every so often.
 */
export function steamSound(speed: number): EngineSound | null {
  const pace = Math.min(1, Math.abs(speed) / ENGINE.top);
  if (pace < 0.02) return null;
  return { id: "engine-steam", rate: Math.round((0.5 + 1.1 * pace) * 25) / 25, volume: Math.round((0.45 + 0.4 * pace) * 20) / 20 };
}

/** What the engine sounds like as Milo drives it about between the games. */
export function engineSounds(event: EngineEvent): Sound[] {
  switch (event.type) {
    case "whistle":
      return [["railWhistle"]];
    case "points":
      return [["joints"]];
    case "lever":
      return [["clunk", { volume: 0.5, rate: 1.3 }]];
    case "wobble":
      return [["wobble"]];
    case "end":
      return [["hiss"]];
    // That is told in words.
    case "buffers":
      return [];
    case "turning":
      return [["turntable"]];
    case "turned":
      return [["coupling", { volume: 0.7 }]];
  }
}

/** What each thing that happens in the railway's games sounds like. */
export function railwaySounds(activity: RailwayEvent): Sound[] {
  switch (activity.game) {
    case "steaming": {
      const event = activity.event;
      switch (event.type) {
        case "go":
          return [["steamUp"]];
        case "whistle":
          return [["railWhistle"]];
        case "wobble":
          return [["wobble"]];
        case "clear":
          return [["correct"]];
        case "ease":
          return [["hiss"]];
        case "lap":
          return [["lap"]];
        case "place":
          return event.up ? [["chirp"]] : [];
        case "finish":
          return HOORAY;
        case "ready":
        case "done":
          return [];
      }
      break;
    }
    case "coupling": {
      const event = activity.event;
      switch (event.type) {
        case "ask":
          return ASK;
        // A coach is heavier than a truck, and so sounds lower.
        case "couple":
          return [["coupling", { rate: (event.what === "coach" ? 0.9 : 1.2) * (event.on ? 1 : 0.92) }]];
        case "nudge":
          return NUDGE;
        case "right":
          return [["railWhistle"], ["correct"]];
        case "slip":
          return SLIP;
        case "finish":
          return HOORAY;
        case "glow":
        case "done":
          return [];
      }
      break;
    }
    case "stopping": {
      const event = activity.event;
      switch (event.type) {
        case "ask":
          return ASK;
        case "whistle":
          return [["railWhistle"]];
        case "right":
          return [["hiss"], ["correct"]];
        case "slip":
          return [["hiss"], ["tryagain", { volume: 0.7 }]];
        case "finish":
          return HOORAY;
        case "glow":
        case "done":
          return [];
      }
      break;
    }
    case "shunting": {
      const event = activity.event;
      switch (event.type) {
        case "ask":
          return ASK;
        case "move":
          return [["pick"]];
        case "nudge":
          return NUDGE;
        case "roll":
          return [["shunt"]];
        case "right":
          return [["coupling"], ["correct"]];
        case "slip":
          return [["coupling"], ["tryagain", { volume: 0.7 }]];
        case "finish":
          return HOORAY;
        case "glow":
        case "done":
          return [];
      }
      break;
    }
    case "chiming": {
      const event = activity.event;
      switch (event.type) {
        case "ask":
          return ASK;
        case "turn":
          return [["tick"]];
        // The bell rings whatever the clock says.
        case "right":
          return [["bong"], ["correct"]];
        case "slip":
          return [["bong"], ["tryagain", { volume: 0.7 }]];
        case "finish":
          return HOORAY;
        case "glow":
        case "done":
          return [];
      }
      break;
    }
    case "routing": {
      const event = activity.event;
      switch (event.type) {
        case "ask":
          return ASK;
        case "lay":
          return [["pick"]];
        case "undo":
          return [["pick", { rate: 0.8 }]];
        case "nudge":
          return NUDGE;
        case "send":
          return [["railWhistle"]];
        case "right":
          return [["correct"]];
        case "slip":
          return SLIP;
        case "finish":
          return HOORAY;
        case "glow":
        case "done":
          return [];
      }
      break;
    }
  }
  return [];
}
