/**
 * The one big action button while Milo is out and about: what it shows for
 * whatever the action does now, as the game store decides it. The same
 * picture, colour and words go on the round button on a touch screen and on
 * the prompt shown with a keyboard.
 */
import type { CableStop } from "@/game/logic/cableRide";
import type { FairRideId } from "@/game/logic/fairRides";
import { jobAction, musicAction } from "@/game/logic/narration";
import type { RideLine } from "@/game/logic/rideLines";
import type { TunePhase } from "@/game/logic/tunes";
import type { VehicleKind } from "@/game/logic/vehicles";
import type { PlayAction } from "@/game/state/gameStore";
import type { JobKind } from "@/game/world/types";
import type { ButtonTone } from "../kit/Button";
import type { IconName } from "../kit/Icon";

/** What the button shows: its picture, its colour, and what it says or, with no words on it, its name. */
export interface PlayButton {
  icon: IconName;
  tone: ButtonTone;
  label: string;
}

/** What is near Milo, as far as the button needs to know to say it. */
export interface Nearby {
  /** The first name of the friend close by, when they are one of this world's. */
  friend?: string;
  /** The helping job beside him, when it is one of this world's. */
  job?: JobKind | null;
  /** How far the tune being copied has got, while there is one. */
  tune?: TunePhase | null;
  /** The cable car's stop he is standing at, or the end of the letter tube. */
  cable?: CableStop | null;
  /** Which of the two this world has: the cable car, where nothing says otherwise. */
  line?: RideLine["kind"];
  /** The ride at Lantern Fair he could get on. */
  ride?: FairRideId | null;
  /** What there is to drive in this world: the kart, where nothing says otherwise. */
  vehicle?: VehicleKind | null;
  /** Whether what he is driving is up in the air. */
  aloft?: boolean;
}

/** The button for each helping job: what it is done with, in a colour of its own. */
const JOB_BUTTONS: Record<JobKind, { icon: IconName; tone: ButtonTone }> = {
  water: { icon: "can", tone: "sky" },
  light: { icon: "lantern", tone: "sun" },
  build: { icon: "castle", tone: "coral" },
  plant: { icon: "sprout", tone: "leaf" },
  dig: { icon: "spade", tone: "lilac" },
  fill: { icon: "jug", tone: "sky" },
  hang: { icon: "birdhouse", tone: "teal" },
  launch: { icon: "rocket", tone: "coral" },
  wake: { icon: "clam", tone: "lilac" },
  fly: { icon: "kite", tone: "sky" },
  raise: { icon: "flag", tone: "coral" },
  paint: { icon: "brush", tone: "coral" },
  polish: { icon: "bell", tone: "sun" },
  mend: { icon: "net", tone: "teal" },
  prop: { icon: "stake", tone: "leaf" },
  wind: { icon: "windKey", tone: "sun" },
  open: { icon: "shutters", tone: "lilac" },
  pump: { icon: "pump", tone: "coral" },
  spin: { icon: "pinwheel", tone: "leaf" },
};

/** The button for getting into each thing Milo drives, and out of it: its picture with an arrow, and its name. `aloft` is what there is instead while it is up in the air. */
const VEHICLE_BUTTONS: Record<VehicleKind, { in: IconName; out: IconName; name: string; says?: { in: string; out: string }; aloft?: { icon: IconName; label: string } }> = {
  kart: { in: "kartIn", out: "kartOut", name: "kart" },
  digger: { in: "diggerIn", out: "diggerOut", name: "digger" },
  engine: { in: "engineIn", out: "engineOut", name: "engine" },
  boat: { in: "boatIn", out: "boatOut", name: "boat" },
  hover: { in: "racerIn", out: "racerOut", name: "racer" },
  // Nobody hops in a pony: she is asked for a ride.
  pony: { in: "ponyIn", out: "ponyOut", name: "pony", says: { in: "Ride Domino", out: "Hop down" } },
  ball: { in: "ballIn", out: "ballOut", name: "ball" },
  // Out of a plane that is flying he jumps, and his parachute opens.
  plane: { in: "planeIn", out: "planeOut", name: "plane", aloft: { icon: "chute", label: "Jump out" } },
};

/** The button for getting on each of the fair's rides. */
const RIDE_BUTTONS: Record<FairRideId, { icon: IconName; label: string }> = {
  helter: { icon: "slide", label: "Ride the big slide" },
  carousel: { icon: "carousel", label: "Ride the carousel" },
};

/**
 * How much of the play controls is on the screen: all of them; only the
 * button, up in one of Esme's bubbles, while there is a hoop on the way to
 * come down at, and on a ride at Lantern Fair, to get off it; or nothing,
 * while something else has the child's attention.
 */
export function controlsNow(blocked: boolean, action: PlayAction | null): "all" | "button" | "none" {
  if (!blocked) return "all";
  return action === "bubble-down" || action === "ride-out" ? "button" : "none";
}

/**
 * The button for what the action does now, or null when there is none to
 * show. The music box's is there while pressing it does something: to start
 * a tune, or to hear again the one being copied. What Milo drives has the
 * same sunshine yellow both ways, clear of the red brake and green go pedals
 * it sits over at the wheel; its arrow shows which way he hops, and it is
 * drawn and named as what it is: his kart, the digger in Builder's Town, the
 * engine at Whistle Junction, his boat in Puffin Harbour, his hover racer in
 * Cogwheel City, his big clear ball at Lantern Fair or his plane at Skylark
 * Airfield, which he jumps out of with a parachute while she is in the air.
 */
export function playButton(action: PlayAction | null, near: Nearby): PlayButton | null {
  switch (action) {
    case null:
      return null;
    case "talk":
      return near.friend ? { icon: "talk", tone: "teal", label: `Talk to ${near.friend}` } : null;
    case "job":
      return near.job ? { ...JOB_BUTTONS[near.job], label: jobAction(near.job) } : null;
    case "music":
      return !near.tune || near.tune === "copy" ? { icon: "music", tone: "lilac", label: musicAction(near.tune === "copy") } : null;
    case "cable":
      if (!near.cable) return null;
      return near.line === "tube"
        ? { icon: "tube", tone: "teal", label: near.cable === "bottom" ? "Ride the letter tube up" : "Ride the letter tube down" }
        : { icon: "cable", tone: "coral", label: near.cable === "bottom" ? "Ride the cable car up" : "Ride the cable car down" };
    case "balloon":
      return { icon: "balloon", tone: "sun", label: "Balloon ride" };
    case "kart-in": {
      const vehicle = VEHICLE_BUTTONS[near.vehicle ?? "kart"];
      return { icon: vehicle.in, tone: "sun", label: vehicle.says?.in ?? `Hop in the ${vehicle.name}` };
    }
    case "kart-out": {
      const vehicle = VEHICLE_BUTTONS[near.vehicle ?? "kart"];
      if (near.aloft && vehicle.aloft) return { ...vehicle.aloft, tone: "sun" };
      return { icon: vehicle.out, tone: "sun", label: vehicle.says?.out ?? `Hop out of the ${vehicle.name}` };
    }
    // Shimmer's button is lilac, as she is, and the music box's is never up at the same time: it is not played from her back.
    case "wings-in":
      return { icon: "wingsIn", tone: "lilac", label: "Hop on Shimmer" };
    case "wings-out":
      return { icon: "wingsOut", tone: "lilac", label: "Land" };
    case "bubble-in":
      return { icon: "bubble", tone: "lilac", label: "Ride the bubble" };
    case "bubble-down":
      return { icon: "bubbleDown", tone: "lilac", label: "Down, please" };
    case "ride-in":
      return near.ride ? { ...RIDE_BUTTONS[near.ride], tone: "coral" } : null;
    case "ride-out":
      return { icon: "hopOff", tone: "coral", label: "Hop off" };
  }
}
