/**
 * What Builder's Town sounds like: its six building games, thing by thing,
 * and the digger's engine. The director plays what this file names; nothing
 * here makes a sound itself.
 *
 * The town's machines are slow and heavy, so much of what is heard comes a
 * moment after the button that began it: a block clonks as the hook lets it
 * go, sand knocks into its box as it is poured in, a plank clacks as it lies
 * in its place. Those moments are the rules' own, the ones the scene draws
 * by, so that the ear and the eye are told together.
 */
import type { ActivityEvent, ActivityGame } from "@/game/logic/activities";
import { BRIDGING } from "@/game/logic/bridgeBuilder";
import { STACKING } from "@/game/logic/craneStack";
import { DIGGING } from "@/game/logic/diggerDig";
import { KART, type KartEvent } from "@/game/logic/kart";
import { PIPING, waterSteps } from "@/game/logic/pipeTunnels";
import { DIGGER } from "@/game/logic/vehicles";
import type { BuildingGameId } from "@/game/world/types";
import type { EngineSound, PlayOptions, SfxId } from "./audio";

/** A sound, how it is played, and how many milliseconds after the thing it answers it is heard (none: at once). */
export type Sound = [SfxId, PlayOptions?, number?];

/** Something that happens in one of the town's six games. */
export type TownEvent = Extract<ActivityEvent, { game: BuildingGameId }>;

/** A friend's call is rung in, so a child looks up to hear it. */
const ASK: Sound[] = [["callout"]];

/** Something that did not fit makes the same gentle sound as in every other game. */
const SLIP: Sound[] = [["tryagain", { volume: 0.7 }]];

/** A button pressed where it can do nothing now: one small, low note, so that no press is met with silence. */
const NUDGE: Sound[] = [["boop", { rate: 0.75, volume: 0.7 }]];

/** A piece of the work done right chimes as in every other game. */
const RIGHT: Sound = ["correct"];

/** Seconds as the whole milliseconds a timer counts in. */
const ms = (seconds: number) => Math.round(seconds * 1000);

/**
 * How long after the turn that joins the pipes the water reaches the
 * fountain: it falls back to the pipe just turned and runs on from there, a
 * tile every `PIPING.flow` seconds, as it is drawn. That is for water that
 * had run as far as it could before the turn; after two quick turns far apart
 * the water drawn has further to come, and the fountain is heard a little
 * before it sprays.
 */
function fountainAfter(game: ActivityGame | undefined): number {
  if (game?.id !== "piping") return 0;
  const { board, cursor } = game.state;
  const steps = waterSteps(board);
  const whole = steps[board.to.cell];
  return ms(Math.min(whole, Math.max(1, whole - steps[cursor] + 1)) * PIPING.flow);
}

/**
 * What each thing that happens in one of the town's games sounds like, and
 * when. `game` is the game as it stands once the thing has happened, and
 * `kart` what the digger sounds like as it bumps into something.
 *
 * In every game a friend's call is rung in, a press that can do nothing gives
 * a small low note, and a piece of work done right chimes. The light that
 * shows the way and the cheer at the end are quiet: the last chime has just
 * been heard, and the fanfare comes with the round's card.
 */
export function townSounds(activity: TownEvent, game: ActivityGame | undefined, kart: (event: KartEvent) => Sound[]): Sound[] {
  switch (activity.game) {
    case "digging": {
      const event = activity.event;
      switch (event.type) {
        case "ask":
          return ASK;
        case "scoop":
          return [["scoop"]];
        // The sand pours out, and knocks into its box as the box is drawn full: a note higher for each box, so the count can be heard.
        case "tip":
          return [["sandpour"], ["tock", { rate: 1 + 0.05 * (event.load - 1) }, ms(DIGGING.tipTime * DIGGING.pour)]];
        case "full":
          return [RIGHT];
        case "nudge":
          return NUDGE;
        case "kart":
          return kart(event.event);
        case "glow":
        case "finish":
        case "done":
          return [];
      }
      break;
    }
    case "stacking": {
      const event = activity.event;
      switch (event.type) {
        case "ask":
          return ASK;
        // The crane's winch whirs for all the hook does: short and high for a swing, lowest for a block carried back to the yard.
        case "swing":
          return [["winch", { rate: 1.3, volume: 0.7 }]];
        case "lift":
          return [["winch"]];
        case "back":
          return [["winch", { rate: 0.85 }]];
        // The hook goes down, and the block clonks onto its tower as it is let go, half way through.
        case "placed": {
          const lands = ms(STACKING.drop / 2);
          return [["winch"], ["stack", undefined, lands], ["correct", undefined, lands]];
        }
        case "slip":
          return SLIP;
        case "nudge":
          return NUDGE;
        case "glow":
        case "finish":
        case "done":
          return [];
      }
      break;
    }
    case "bridging": {
      const event = activity.event;
      switch (event.type) {
        case "ask":
        case "choose":
          return ASK;
        // Hazel taps once for each step she measures, as her rod grows a band: the width, counted by ear.
        case "measure":
          return Array.from({ length: event.gap }, (_, band): Sound => ["tock", { rate: 1.2, volume: 0.8 }, ms((band * BRIDGING.measure * BRIDGING.rodded) / event.gap)]);
        // The plank is winched down and clacks as it lies in its place; the one that fills the gap chimes with it.
        case "laid": {
          const lies = ms(BRIDGING.lay * BRIDGING.lands);
          const down: Sound[] = [["winch", { rate: 0.85 }], ["plank", undefined, lies]];
          return event.gap === 0 ? [...down, ["correct", undefined, lies]] : down;
        }
        case "slip":
          return SLIP;
        // The planks rumble softly under the digger's wheels.
        case "across":
          return [["rumble", { rate: 1.3, volume: 0.6 }]];
        case "kart":
          return kart(event.event);
        case "glow":
        case "way":
        case "finish":
        case "done":
          return [];
      }
      break;
    }
    case "weighing": {
      const event = activity.event;
      switch (event.type) {
        case "ask":
          return ASK;
        // A brick clonks into the truck, and one taken off clonks lighter and higher.
        case "add":
          return [["stack", { rate: 1.1, volume: 0.8 }]];
        case "take":
          return [["stack", { rate: 1.4, volume: 0.6 }]];
        // The beam creaks a moment after the brick, as it swings: lower as the truck's side goes down, higher as it goes up.
        case "tip":
          return [["creak", { rate: event.side === "right" ? 0.9 : event.side === "left" ? 1.1 : 1 }, 120]];
        case "balanced":
          return [RIGHT];
        case "nudge":
          return NUDGE;
        case "glow":
        case "finish":
        case "done":
          return [];
      }
      break;
    }
    case "rolling": {
      const event = activity.event;
      switch (event.type) {
        case "ask":
          return ASK;
        // The ramp clicks from notch to notch, a note higher for each notch up.
        case "set":
          return [["tock", { rate: 0.9 + 0.1 * event.notch }]];
        case "roll":
          return [["rumble"]];
        // The barrel clonks into the cart, or stops short of it or rolls past.
        case "stop":
          return event.hit ? [["stack"]] : SLIP;
        case "hit":
          return [RIGHT];
        case "nudge":
          return NUDGE;
        case "glow":
        case "finish":
        case "done":
          return [];
      }
      break;
    }
    case "piping": {
      const event = activity.event;
      switch (event.type) {
        case "ask":
          return ASK;
        case "move":
          return [["tock", { rate: 1.5, volume: 0.5 }]];
        // A pipe clicks round, a note higher the further the water now runs.
        case "turn":
          return [["twist", { rate: 1 + 0.03 * event.wet }]];
        // The water gurgles through the pipes, and the fountain is heard as it gets there.
        case "joined":
          return [RIGHT, ["gurgle"], ["fountain", undefined, fountainAfter(game)]];
        case "glow":
        case "finish":
        case "done":
          return [];
      }
      break;
    }
  }
  return [];
}

/** What the digger's arm sounds like on a free ride: in it goes, and the earth runs out again; or a small low note where there is no room for it. */
export function scoopSounds(does: "scoop" | "tip" | "pour" | "tight"): Sound[] {
  if (does === "scoop") return [["scoop"]];
  if (does === "tip") return [["sandpour"]];
  return does === "tight" ? NUDGE : [];
}

/**
 * What a child does in answer to a friend's call in the town: a scoop tipped
 * in and a truck filled, a block set down where the picture has it or
 * elsewhere, a plank that goes down or does not fit and the drive across, the
 * scale brought level, a barrel in the cart or short or long of it, and the
 * pipes joined. What is said of each waits for the call to be heard. The
 * bricks of the Weighbridge are not among them: each is counted the moment it
 * lands, the newest count over the last.
 */
export function answersTownCall(activity: TownEvent): boolean {
  switch (activity.game) {
    case "digging":
      return activity.event.type === "tip" || activity.event.type === "full";
    case "stacking":
      return activity.event.type === "placed" || activity.event.type === "slip";
    case "bridging":
      return activity.event.type === "laid" || activity.event.type === "slip" || activity.event.type === "across";
    case "weighing":
      return activity.event.type === "balanced";
    case "rolling":
      return activity.event.type === "stop" || activity.event.type === "hit";
    case "piping":
      return activity.event.type === "joined";
  }
}

/**
 * Whether what happened settles the friend's call, so that the call is old
 * news if it is still waiting to be said: only the work asked for does. A
 * scoop leaves the truck still to fill and a plank that does not fit leaves
 * the ditch open, so the call must still be heard.
 */
export function settlesTownCall(activity: TownEvent): boolean {
  switch (activity.game) {
    case "digging":
      return activity.event.type === "full";
    case "stacking":
      return activity.event.type === "placed";
    case "bridging":
      return activity.event.type === "laid";
    case "weighing":
      return activity.event.type === "balanced";
    case "rolling":
      return activity.event.type === "hit";
    case "piping":
      return activity.event.type === "joined";
  }
}

/**
 * The hum of the digger's engine at a speed, forwards or backwards: lower
 * and softer than the kart's, from a slow idle up to its full note at the
 * top of its low gear, and no higher. It is rounded, so it changes only
 * every so often as the digger speeds up or slows down.
 */
export function diggerHum(speed: number): EngineSound {
  const pace = Math.min(1, Math.abs(speed) / (KART.top * DIGGER.gear));
  return { rate: Math.round((0.6 + 0.5 * pace) * 50) / 50, volume: Math.round((0.35 + 0.45 * pace) * 20) / 20 };
}

/** How the kart's own start-up and stop are played for the digger: lower and slower, a heavier machine. */
export const DIGGER_STARTS: PlayOptions = { rate: 0.7 };
