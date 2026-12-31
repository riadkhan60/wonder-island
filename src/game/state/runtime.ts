/**
 * Fast-changing state that is read and written every frame: where Milo is,
 * where the camera points. Kept out of React and Zustand on purpose so the
 * game loop never triggers a re-render.
 */
import type { FieldCrowd } from "@/game/chapter/fieldCrowd";
import type { Meadow } from "@/game/chapter/flowers";
import { CAMERA } from "@/game/config/player";
import type { Errand } from "@/game/logic/errand";
import type { TalkView } from "@/game/logic/homecoming";
import type { CameraRange, NpcId, World } from "@/game/world/types";
import { activeWorld } from "@/game/world/worlds";

export interface PlayerRuntime {
  /** Position of Milo's feet. */
  x: number;
  y: number;
  z: number;
  /** Direction Milo faces (0 = +z). */
  yaw: number;
  /** Horizontal speed in units per second. */
  speed: number;
  verticalSpeed: number;
  grounded: boolean;
  /** Feet are in shallow water. */
  inWater: boolean;
  /** He hangs under his open parachute. */
  chute: boolean;
  running: boolean;
  /** Seconds since the last jump, landing and bounce; drive squash and stretch. */
  sinceJump: number;
  sinceLand: number;
  /** Seconds since Milo last paddled upwards in the water; drives his swimming kick. */
  sincePaddle: number;
  landImpact: number;
  /** Total distance walked on the ground. */
  distance: number;
  /** Footsteps taken so far (fractional); drives the walk cycle and footstep sounds. */
  stride: number;
}

export interface CameraRuntime {
  /** Direction the camera looks along the ground (same convention as Milo's yaw). */
  yaw: number;
  pitch: number;
  distance: number;
  /** How near and how far it can be zoomed here. */
  range: Readonly<CameraRange>;
  /** Set while there is so much behind Milo to be seen that it goes as far off as it can, however it is zoomed. */
  stepsBack: boolean;
  /** Set while it looks at the island as he lands, and not yet the usual way down. */
  firstLook: boolean;
}

/** Where Milo is drawn this frame: his physics position, smoothed between steps. */
export interface ViewRuntime {
  x: number;
  y: number;
  z: number;
}

/** How Milo holds himself while the game carries him. */
export type CarryPose = "stand" | "sit" | "ride" | "climb";

/** A point in Milo's own frame: y up, z the way he faces, and x across him. */
export type CarryGrip = [x: number, y: number, z: number];

/**
 * Milo while the game carries him: on his sled, on Skye's back, up the
 * climbing rock or in a cable-car cabin. The controller puts him exactly here
 * instead of walking him about, and he holds himself the way `pose` says.
 */
export interface CarryRuntime {
  /** Where his feet are, or, when he sits or rides, the seat under him. */
  x: number;
  y: number;
  z: number;
  /** How he is turned: yaw as everywhere, then pitch (nose down above 0), then roll (right side down above 0). */
  yaw: number;
  pitch: number;
  roll: number;
  pose: CarryPose;
  /** Steering, from -1 (left) to 1 (right): he leans with it. */
  steer: number;
  /** How fast he is going, in metres a second: his ears stream back with it. */
  speed: number;
  /** How many times as big he is drawn as anywhere else, where what carries him is a toy on a map; as big as ever if nothing is said. */
  size?: number;
  /** How far his arms are up for joy while he only stands there, from 0 to 1; they hang down if nothing is said. */
  cheer?: number;
  /** How fast he goes up, in metres a second, while he hops into what carries him or out of it; below 0 down again. While he is in it nothing is said. */
  hops?: number;
  /** Where his paws hold on, in his own frame: the paw on his -x side first. Standing, he holds nothing. */
  grips: [CarryGrip, CarryGrip];
}

/** Milo on his way into the balloon, in its basket and out of it: see `balloonRide.ts`. */
export interface LiftedRuntime {
  carry: CarryRuntime;
  /** Where on the ground the little ones who come along with him wait for him. */
  waits: ViewRuntime;
  /** Where on the ground the camera stays meanwhile, and how much of the most it looks up after him, from 0 to 1. */
  eye: ViewRuntime & { higher: number };
}

/** A place to wait at. With a `row` the little ones stand side by side there, on along that way; otherwise one behind the other, as they came. */
export interface WaitRuntime {
  x: number;
  y: number;
  z: number;
  row?: { x: number; z: number };
}

/** A shot a game asks the camera for: where it is, and the point it looks at. */
export interface ShotRuntime {
  x: number;
  y: number;
  z: number;
  lookX: number;
  lookY: number;
  lookZ: number;
  /** How much more than usual the lens takes in from top to bottom, in degrees, for something going fast; nothing if it is not said. */
  wider?: number;
  /** Which way the camera looks on along the ground once it follows Milo again; the way he faces if nothing is said. */
  leaves?: number;
}

/** A part of the screen, in shares of its width and its height from the top left corner. */
export interface Room {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

/** Everybody in Friendship Field, and its flowers: who is where, and how far each patch is open, in every single frame. */
export interface FieldRuntime {
  crowd: FieldCrowd;
  meadow: Meadow;
}

export interface TeleportRequest {
  x: number;
  z: number;
  /** Feet height; defaults to the ground. */
  y?: number;
  yaw?: number;
  /** Set when he is let go in the middle of the air, out of a plane: how fast he goes then. His parachute is open. */
  push?: { vx: number; vy: number; vz: number };
}

const START = activeWorld().spawn;
/** How far off the camera is wherever nothing else is said. */
const USUAL_RANGE: Readonly<CameraRange> = { start: CAMERA.distance, least: CAMERA.minDistance, most: CAMERA.maxDistance };

export const runtime = {
  player: {
    x: START.x,
    y: 0,
    z: START.z,
    yaw: START.yaw,
    speed: 0,
    verticalSpeed: 0,
    grounded: true,
    inWater: false,
    chute: false,
    running: false,
    sinceJump: 10,
    sinceLand: 10,
    sincePaddle: 10,
    landImpact: 0,
    distance: 0,
    stride: 0,
  } as PlayerRuntime,
  camera: {
    /** Camera sits behind Milo: looking the way he faces at the start. */
    yaw: START.yaw,
    pitch: CAMERA.pitch,
    distance: CAMERA.distance,
    range: USUAL_RANGE,
    stepsBack: false,
    firstLook: false,
  } as CameraRuntime,
  view: { x: START.x, y: 0, z: START.z } as ViewRuntime,
  /** Set to move Milo instantly; the controller consumes it on the next step. */
  teleport: null as TeleportRequest | null,
  /** Where he is on his way to by himself, because a child has touched it; any other wish of the child's ends it. */
  errand: null as Errand | null,
  /** Which way he is to turn where he stands, to what he is helping with; null once he has, or as soon as he walks. */
  turnTo: null as number | null,
  /** Set while the game carries Milo, every frame before the physics steps; null on his own feet. */
  carry: null as CarryRuntime | null,
  /** Set while the balloon takes him along or brings him, whatever else is going on where it stands. */
  lifted: null as LiftedRuntime | null,
  /** Set while a game frames its own shot, as Milo races, flies or climbs; null for the usual camera. */
  shot: null as ShotRuntime | null,
  /** What the camera has shown last, whichever shot that was, and on its way from one to the next. */
  seen: { x: 0, y: 0, z: 0, lookX: 0, lookY: 0, lookZ: 1 } as ShotRuntime,
  /**
   * Whether scenery in front of Milo melts away to keep him in view in a
   * game's own shot. Off for a shot of something else, such as skittles to
   * be counted with Milo's kart beyond them.
   */
  shotKeepsMilo: true,
  /** The little ones of this island as they are drawn, wherever they are just now, and which of them are not: those who ride along with somebody. */
  littleOnes: [] as readonly Readonly<{ id: string; x: number; y: number; z: number; yaw?: number; hidden?: boolean }>[],
  /** Friends a game is drawing somewhere else just now, so not in their usual places: Skye, while she flies Milo about, or those who are up in their planes. */
  away: [] as readonly NpcId[],
  /** Whether every friend of this world is off racing in the Canyon Cup, their little ones riding with them: drawn on the track, not in their usual places. */
  racing: false,
  /** Whether those Milo has found, and who still follow him, ride along just now: in the Hover Cup with Kora, or with Milo himself in his plane. */
  foundRide: false,
  /** Whether a little one is still on its way home to its grown-up, or not quite in its place there: whoever draws them says so. */
  homing: false,
  /** Where the little ones who come along with Milo wait and watch while he is on a ride they cannot follow him onto, or busy with a game; null while they follow him. */
  waitAt: null as WaitRuntime | null,
  /** While Milo is in Friendship Field; null everywhere else. Whoever sends him from place to place sees to it. */
  field: null as FieldRuntime | null,
  /** Seconds of play time, paused with the game. */
  time: 0,
  /**
   * Shares of the screen's height that a mini-game's words cover, top and
   * bottom. The interface measures them; the camera frames the play mat between.
   */
  stageInsets: { top: 0.18, bottom: 0.12 },
  /** The share of the screen's height that the card with a friend's words covers. The interface measures it; the camera shows the two who talk above it. */
  talkCard: 0.38,
  /**
   * How far the friend whom Milo talks with turns from him towards the camera,
   * so that its face shows, in radians: to its left, or to its right where it
   * is under 0. While nobody talks it is 0.
   */
  talkTurn: 0,
  /** How far Milo turns from the friend, to his right or to his left where it is under 0: further than the friend where the camera is more behind him. And how much further than that his head does. */
  talkMilo: 0,
  talkLook: 0,
  /** What the picture of a talk shows, once the camera has framed it: where it goes on seeing the two from, and its lens. Null while nobody talks. The little ones who come home stand where it shows them. */
  talkView: null as TalkView | null,
  /** Whether there is something solid at a point that a little one could not stand in; null while no world is there. Whoever keeps what stops Milo answers it. */
  solidAt: null as ((x: number, y: number, z: number) => boolean) | null,
  /**
   * The part of the screen in Friendship Field that no button stands in, as the
   * interface has measured it: the camera fits what everybody makes together
   * into it. Null while nobody knows.
   */
  room: null as Room | null,
};

export function requestTeleport(request: TeleportRequest): void {
  runtime.teleport = request;
}

/** What carries Milo in this frame: the balloon before anything else. Null on his own feet. */
export const carried = (): CarryRuntime | null => runtime.lifted?.carry ?? runtime.carry;

/**
 * Stands Milo at a world's starting point, with the camera behind him. Used
 * when a world is first shown, so nothing has to glide over from the last one:
 * as he sets out for it, and again as soon as it is there to be stood on.
 */
export function placeAtSpawn(world: World): void {
  const { spawn } = world;
  const p = runtime.player;
  p.x = spawn.x;
  p.y = world.groundHeight(spawn.x, spawn.z);
  p.z = spawn.z;
  p.yaw = spawn.yaw;
  p.speed = 0;
  p.verticalSpeed = 0;
  p.grounded = true;
  p.inWater = false;
  p.chute = false;
  p.running = false;
  runtime.view.x = p.x;
  runtime.view.y = p.y;
  runtime.view.z = p.z;
  runtime.camera.yaw = spawn.yaw;
  // The moon has a sky worth looking at: there the camera starts a little lower, looking up more.
  runtime.camera.pitch = world.firstLook ?? world.cameraPitch ?? CAMERA.pitch;
  runtime.camera.firstLook = world.firstLook !== undefined;
  // Zoomed in or out it stays so from one island to the next; but not where it has to be further off, nor on the way back from there.
  const range = world.cameraRange ?? USUAL_RANGE;
  if (range !== runtime.camera.range) {
    runtime.camera.range = range;
    runtime.camera.distance = range.start;
  }
  runtime.camera.stepsBack = false;
  runtime.teleport = null;
  runtime.errand = null;
  runtime.turnTo = null;
  runtime.carry = null;
  runtime.lifted = null;
  runtime.shot = null;
  runtime.shotKeepsMilo = true;
  runtime.away = [];
  runtime.racing = false;
  runtime.foundRide = false;
  runtime.homing = false;
  runtime.waitAt = null;
}
