/**
 * Where the camera stands over a mini-game's play mat.
 *
 * The interface covers a strip at the top of the screen (the name plate) and
 * one at the bottom (kind words, the Next button). This works out the shot
 * that tucks the friend's head just under the first strip and keeps the front
 * row of pieces just above the second, on any shape of screen.
 */

/** How steeply the camera looks down on a play mat, in radians. It looks more steeply on an upright screen, where the mat fills the width. */
export const STAGE_PITCH = { wide: 0.9, upright: 1.05 } as const;

export interface StageFrameInput {
  /** How steeply the camera looks down, in radians. */
  pitch: number;
  /** Vertical field of view, in radians. */
  fov: number;
  /** Screen width divided by height. */
  aspect: number;
  /** Width of the mat that has to stay in view. */
  width: number;
  /** The highest thing at the back: the friend's head. z is measured from the centre of the mat. */
  backZ: number;
  backHeight: number;
  /** The front edge of the pieces, on the floor. */
  frontZ: number;
  /** Fractions of the screen's height covered by the interface. */
  topInset: number;
  bottomInset: number;
  /** The camera never comes closer than this. */
  minDistance: number;
}

export interface StageFrame {
  /** Distance from the camera to the point on the floor it looks at. */
  distance: number;
  /** That point's z, measured from the centre of the mat. */
  lookZ: number;
}

/** However much the interface claims, the mat keeps at least this share of the screen's height. */
const MAX_COVERED = 0.6;

/**
 * One line of the problem: "this point must appear at this height on screen".
 * With the camera at distance d from a floor point at z = lookZ, that is the
 * straight line a·lookZ + b·d = c.
 */
function constraint(pitch: number, tanHalfFov: number, y: number, z: number, screenY: number) {
  const sin = Math.sin(pitch);
  const cos = Math.cos(pitch);
  const k = screenY * tanHalfFov;
  const a = sin - k * cos;
  return { a, b: -k, c: z * a - y * (cos + k * sin) };
}

/** Pass `out` to have an existing frame filled in, which saves making a new one every frame. */
export function frameStage(input: StageFrameInput, out: StageFrame = { distance: 0, lookZ: 0 }): StageFrame {
  const { pitch, fov, aspect, width, backZ, backHeight, frontZ, minDistance } = input;
  const tanHalfFov = Math.tan(fov / 2);
  const cos = Math.cos(pitch);

  // Insets that add up to (nearly) the whole screen would leave nothing to aim at.
  let top = Math.max(0, input.topInset);
  let bottom = Math.max(0, input.bottomInset);
  const covered = top + bottom;
  if (covered > MAX_COVERED) {
    top *= MAX_COVERED / covered;
    bottom *= MAX_COVERED / covered;
  }

  // Screen heights run from +1 at the top edge to -1 at the bottom edge.
  const head = constraint(pitch, tanHalfFov, backHeight, backZ, 1 - 2 * top);
  const front = constraint(pitch, tanHalfFov, 0, frontZ, -(1 - 2 * bottom));

  // Both at once: the head under the plate and the front row above the words.
  const determinant = head.a * front.b - front.a * head.b;
  let distance = (head.a * front.c - front.a * head.c) / determinant;

  // With the head pinned under the plate, lookZ follows from the distance.
  const lookZFor = (d: number) => (head.c - head.b * d) / head.a;
  const frontDepthFor = (d: number) => d - (frontZ - lookZFor(d)) * cos;

  // A tall screen may be too narrow for that shot; stand back until the mat's front edge fits.
  const neededDepth = width / 2 / (tanHalfFov * aspect);
  if (frontDepthFor(distance) < neededDepth) {
    // frontDepthFor is a straight line in d, so one step finds where it reaches the needed depth.
    const slope = frontDepthFor(1) - frontDepthFor(0);
    distance = (neededDepth - frontDepthFor(0)) / slope;
  }

  out.distance = Math.max(distance, minDistance);
  out.lookZ = lookZFor(out.distance);
  return out;
}

/**
 * How far from the middle of the screen the furthest of some places on the mat
 * appears in a shot, measured in screen heights: 0.5 is the top or the bottom
 * edge. `around` is the room each thing takes up around its middle, in the
 * mat's own measure. Scenery keeps this much of the screen clear, so that no
 * tree stands in front of a piece.
 */
export function stageReach(
  frame: StageFrame,
  shot: Pick<StageFrameInput, "pitch" | "fov" | "aspect">,
  places: readonly { x: number; z: number }[],
  around = 0,
): number {
  const sin = Math.sin(shot.pitch);
  const cos = Math.cos(shot.pitch);
  const tanHalfFov = Math.tan(shot.fov / 2);
  let reach = 0;
  for (const place of places) {
    // Seen from the camera, which looks at the floor at z = lookZ from `distance` away.
    const ahead = place.z - frame.lookZ;
    const depth = frame.distance - ahead * cos;
    if (depth <= 0) continue;
    // What the screen shows at that depth, from its middle to its top edge.
    const halfHeight = depth * tanHalfFov;
    const away = Math.hypot(place.x, ahead * sin) + around;
    reach = Math.max(reach, away / (2 * halfHeight));
  }
  return reach;
}
