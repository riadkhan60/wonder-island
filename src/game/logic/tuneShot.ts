/**
 * The picture while a music box has a tune going. A child watches which stones
 * light up and then hops on them, so all of them have to be seen, with Milo and
 * the box, under the plate with the tune's notes and clear of the thumbs. It looks
 * from behind Milo to the middle of the stones, and goes on looking that way
 * until the last tune is over, so that every stone keeps its side.
 *
 * Pure numbers, so it can be checked without a renderer.
 */
import type { Point2, Point3 } from "@/game/world/types";
import type { Shot } from "./cameraGlide";

export const TUNE_SHOT = {
  /** How steeply it looks down, in radians: on a screen held upright there is room for more of the ground. */
  down: { wide: 0.66, upright: 0.78 },
  /** The room there is for it, in shares of half the picture from its middle: to the sides, up to the tune's plate, and down. Held upright all of it stays over the stick and the buttons; held sideways it lies between them. */
  side: 0.94,
  /** The stick with its margins, in pixels where a letter is 16 of them. */
  thumb: 158,
  /** On a screen held sideways that is narrower than this there is no more to be done for the thumbs. */
  narrow: 480,
  top: { wide: 0.24, upright: 0.48 },
  bottom: { wide: -0.55, upright: -0.33 },
  /** Past the rim of a stone, and over the heads of Milo and of the box, as much as is kept in the picture. */
  stone: 0.8,
  tall: 1.45,
  /** From nearer the middle of the stones than this there is no telling where they lie from Milo: then it looks over the box. */
  middle: 1.2,
  /** A Milo who walks further away than this from the box is followed as ever, and until he is so near again. */
  strays: 8.5,
  returns: 7.8,
} as const;

/** What is to be seen, and on which screen: the lens is given from top to bottom, in radians. */
export interface TuneShotInput {
  yaw: number;
  fov: number;
  aspect: number;
  /** The width of the screen, in pixels where a letter is 16 of them. */
  width: number;
  box: Readonly<Point3>;
  stones: readonly Readonly<Point3>[];
  milo: Readonly<Point3>;
}

/** Which way the picture looks, from where Milo is as the first tune begins. */
export function tuneYaw(box: Readonly<Point2> & { yaw: number }, stones: readonly Readonly<Point2>[], milo: Readonly<Point2>): number {
  let x = 0;
  let z = 0;
  for (const stone of stones) {
    x += stone.x / stones.length;
    z += stone.z / stones.length;
  }
  x -= milo.x;
  z -= milo.z;
  return Math.hypot(x, z) > TUNE_SHOT.middle ? Math.atan2(x, z) : box.yaw + Math.PI;
}

/** Whether it is still the stones that are shown, or shown again, with Milo so far from the box. */
export function staysInPicture(shown: boolean, off: number): boolean {
  return off < (shown ? TUNE_SHOT.strays : TUNE_SHOT.returns);
}

/** How the camera is turned, and how much room there is in the picture for each metre before it. */
const eye = { sin: 0, cos: 1, sinDown: 0, cosDown: 1, side: 1, top: 1, bottom: -1 };
/** What the points looked at so far ask for: between which two lines the camera has to be, across and up. */
const need = { left: 0, right: 0, low: 0, high: 0 };

function takeIn(box: Readonly<Point3>, x: number, y: number, z: number): void {
  const [dx, dy, dz] = [x - box.x, y - box.y, z - box.z];
  const flat = dx * eye.sin + dz * eye.cos;
  const across = dz * eye.sin - dx * eye.cos;
  const up = dy * eye.cosDown + flat * eye.sinDown;
  const depth = flat * eye.cosDown - dy * eye.sinDown;
  need.left = Math.min(need.left, across + eye.side * depth);
  need.right = Math.max(need.right, across - eye.side * depth);
  need.low = Math.min(need.low, up - eye.bottom * depth);
  need.high = Math.max(need.high, up - eye.top * depth);
}

/** Works out the picture that shows it all from as near as may be. */
export function tuneShot({ yaw, fov, aspect, width, box, stones, milo }: TuneShotInput, out: Shot): Shot {
  const kind = aspect < 1 ? "upright" : "wide";
  const down = TUNE_SHOT.down[kind];
  const tan = Math.tan(fov / 2);
  eye.sin = Math.sin(yaw);
  eye.cos = Math.cos(yaw);
  eye.sinDown = Math.sin(down);
  eye.cosDown = Math.cos(down);
  eye.side = (kind === "wide" ? Math.min(TUNE_SHOT.side, 1 - (2 * TUNE_SHOT.thumb) / Math.max(width, TUNE_SHOT.narrow)) : TUNE_SHOT.side) * tan * aspect;
  eye.top = TUNE_SHOT.top[kind] * tan;
  eye.bottom = TUNE_SHOT.bottom[kind] * tan;
  need.left = need.low = Infinity;
  need.right = need.high = -Infinity;

  for (const { x, y, z } of stones) {
    takeIn(box, x + TUNE_SHOT.stone, y, z);
    takeIn(box, x - TUNE_SHOT.stone, y, z);
    takeIn(box, x, y, z + TUNE_SHOT.stone);
    takeIn(box, x, y, z - TUNE_SHOT.stone);
  }
  takeIn(box, box.x, box.y + TUNE_SHOT.tall, box.z);
  takeIn(box, milo.x, milo.y, milo.z);
  takeIn(box, milo.x, milo.y + TUNE_SHOT.tall, milo.z);

  // So far back that both edges on either side leave room for all of it, and then midway between them.
  const far = Math.max((need.right - need.left) / (2 * eye.side), (need.high - need.low) / (eye.top - eye.bottom));
  const across = (need.left + need.right) / 2;
  const up = (need.low + need.high + (eye.bottom + eye.top) * -far) / 2;
  out.lookX = box.x - eye.cos * across + eye.sin * eye.sinDown * up;
  out.lookY = box.y + eye.cosDown * up;
  out.lookZ = box.z + eye.sin * across + eye.cos * eye.sinDown * up;
  out.x = out.lookX - eye.sin * eye.cosDown * far;
  out.y = out.lookY + eye.sinDown * far;
  out.z = out.lookZ - eye.cos * eye.cosDown * far;
  return out;
}
