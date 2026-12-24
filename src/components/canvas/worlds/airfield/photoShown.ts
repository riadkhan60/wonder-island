/**
 * Photo Flight as it is seen. The rules say where Buttercup is and what would
 * be on a picture just now; here the frame goes along on the ground under her,
 * and goes over to whatever she comes near and takes all of it in: just that
 * will be on the picture, whether it is the right thing or not. As the shutter
 * opens it closes a little and lights up once; and when the child is to be
 * helped a second frame shows where the thing is, and an arrow which way it
 * lies. Nothing here knows about React.
 */
import { lerp, smoothstep } from "@/game/core/math";
import { askedFor, inFrame, PHOTO, photoField, photoThing, photoTo, type PhotoFlightState, type PhotoThing, type PhotoThingId } from "@/game/logic/photoFlight";
import type { Point2 } from "@/game/world/types";
import { evenly, popped } from "./coming";
import { pointWay, type ShownWay } from "./lowArrow";
import { LOW_SIZE } from "./lowShots";
import { MIDDLE } from "./planeRide";

/** A square on the ground: its middle, half its side, and how much of it is there. */
export interface ShownSquare extends Point2 {
  half: number;
  size: number;
}

/** How long everything takes, in seconds. */
const TIME = {
  /** The frame to come and to go; how long it stays round a thing whose picture has been taken; and to go over to a thing, and back to her. */
  comes: 0.35,
  stays: 0.5,
  glides: 0.3,
  /** Its corners to get bold when there is something in it. */
  catches: 0.16,
  /** The shutter: the corners close a little and open again; the light comes, and goes. */
  shuts: 0.3,
  light: 0.06,
  dark: 0.45,
  /** The second frame to come and to go. */
  sign: 0.4,
} as const;
/** The second frame is so much bigger on every side than the one that catches the thing. */
const ROUND = 1.7;

export class PhotoShown {
  /** The frame: `caught` tells how far it has something in it, `shuts` how far its corners are closed just now. */
  readonly frame: ShownSquare & { caught: number; shuts: number } = { x: 0, z: 0, half: 0, size: 0, caught: 0, shuts: 0 };
  /** How brightly it is lit from the shutter. */
  flash = 0;
  /** Where the thing is, when the child is to be helped. */
  readonly sign: ShownSquare = { x: 0, z: 0, half: 0, size: 0 };
  readonly way: ShownWay = { x: 0, y: 0, z: 0, yaw: 0, size: 0 };
  /** Where a right picture has been taken in this frame. */
  readonly cheers: Point2[] = [];

  private round = "";
  private taken = 0;
  /** How far the two frames have come. */
  private come = 0;
  private signed = 0;
  /** What the frame is over, or null while it is under her; and how far it still is from there, and how big it was, when it went over. */
  private over: PhotoThingId | null = null;
  private readonly from = { x: 0, z: 0, half: 0, left: 0 };
  /** The thing whose picture has just been taken, for as long as the frame stays round it. */
  private done: PhotoThing | null = null;
  private stays = 0;

  /** Moves everything on by a frame to where the rules have it. */
  show(state: PhotoFlightState, dt: number, calm: boolean): void {
    const round = `${state.seed} ${state.round}`;
    if (round !== this.round) this.begin(round);
    this.cheers.length = 0;
    this.take(state);
    this.move(state, dt, calm);
    this.shoot(state, calm);
    this.help(state, dt, calm);
  }

  private begin(round: string): void {
    this.round = round;
    this.come = this.signed = this.stays = this.from.left = this.frame.caught = 0;
    this.over = this.done = null;
    this.way.size = 0;
  }

  private take({ album }: PhotoFlightState): void {
    if (album.length > this.taken) {
      this.done = photoThing(album[album.length - 1]);
      this.stays = TIME.stays;
      this.cheers.push({ x: this.done.x, z: this.done.z });
    }
    this.taken = album.length;
  }

  private move(state: PhotoFlightState, dt: number, calm: boolean): void {
    const { frame, from } = this;
    const playing = state.phase === "play";
    if (this.done) this.stays -= dt;
    this.come = evenly(this.come, this.done ? this.stays > 0 : playing, TIME.comes, dt);
    const thing = this.done ?? (playing ? inFrame(state) : null);
    const ask = askedFor(state);
    const to = { ...(thing ?? state.plane), half: thing?.half ?? (ask ? photoThing(ask.thing).half : frame.half) };
    const over = thing?.id ?? null;
    if (frame.size === 0) from.left = 0;
    else if (over !== this.over) [from.x, from.z, from.half, from.left] = [frame.x - to.x, frame.z - to.z, frame.half, 1];
    this.over = over;
    from.left = evenly(from.left, false, TIME.glides, dt);
    const still = smoothstep(0, 1, from.left);
    frame.x = to.x + from.x * still;
    frame.z = to.z + from.z * still;
    frame.half = lerp(to.half, from.half, still);
    frame.size = popped(this.come, calm);
    frame.caught = evenly(frame.caught, thing !== null, TIME.catches, dt);
    if (this.come === 0) this.done = null;
  }

  private shoot({ played, shutter }: PhotoFlightState, calm: boolean): void {
    const since = shutter === null ? PHOTO.open : played - shutter;
    this.flash = smoothstep(0, TIME.light, since) * (1 - smoothstep(TIME.light, TIME.dark, since));
    this.frame.shuts = calm || since >= TIME.shuts ? 0 : Math.sin((since / TIME.shuts) * Math.PI);
  }

  private help(state: PhotoFlightState, dt: number, calm: boolean): void {
    const { sign, way } = this;
    const ask = askedFor(state);
    const helps = state.phase === "play" && state.lit && ask !== null;
    if (ask && this.signed === 0) {
      const { x, z, half } = photoThing(ask.thing);
      [sign.x, sign.z, sign.half] = [x, z, half + ROUND];
    }
    this.signed = evenly(this.signed, helps, TIME.sign, dt);
    sign.size = popped(this.signed, calm);
    pointWay(way, state.plane, photoTo(state), helps, dt);
    way.y = photoField(state.round).height + MIDDLE * LOW_SIZE;
  }
}
