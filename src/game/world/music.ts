/**
 * The music corners: a music box with singing stones on an arc behind it.
 * The box plays a short tune, lighting up each stone as its note sounds, and
 * Milo copies the tune by hopping on the stones.
 */
import type { ChimeSpec, MusicSpec } from "./types";

/** How far the singing stones lie from their box, how far round it they reach, and how wide each one is. */
export const MUSIC_ARC = {
  radius: 3.2,
  /** From the stone on Milo's far left to the one on his far right, as he faces the box. */
  span: (150 * Math.PI) / 180,
  stoneRadius: 0.72,
} as const;

/** How far round the box its own small things (a flower, a tuft) are taken out, so none pokes through it or its crank. */
const BOX_ROOM = 1.2;
/** How far past a stone's rim a small thing is taken out. */
const STONE_ROOM = 0.35;
/** Room all round a stone to step onto it, from whichever side Milo comes. */
const STEP_ROOM = 0.9;

type Place = Pick<MusicSpec, "x" | "z" | "yaw">;

/** How close Milo must come to play the music box, on the ground from its middle: nearer than its nearest stone. */
export const MUSIC_REACH = 2.4;
/** While a tune is going, how far past the rim of its farthest stone the box can still be asked to play it again. */
const PAST_THE_STONES = 0.8;
/** How far above or below the box Milo may be: a hop still counts. */
const MUSIC_LIFT = 2;

/**
 * Whether Milo, at `player`, is by the music box: close to it or, while a tune
 * is going (`stones` are then the box's own), anywhere among its stones, up to
 * a step past the farthest one. The stones decide how far that is, so a wider
 * arc, like Dino Valley's, reaches as far as its stones do.
 */
export function nearMusicBox(
  player: { x: number; y: number; z: number },
  box: Pick<MusicSpec, "x" | "y" | "z">,
  stones: readonly Pick<ChimeSpec, "x" | "z" | "radius">[] | null,
): boolean {
  if (Math.abs(player.y - box.y) > MUSIC_LIFT) return false;
  let reach = MUSIC_REACH;
  for (const stone of stones ?? []) reach = Math.max(reach, Math.hypot(stone.x - box.x, stone.z - box.z) + stone.radius + PAST_THE_STONES);
  return Math.hypot(player.x - box.x, player.z - box.z) <= reach;
}

/** A music box standing on the ground at (x, z), facing `yaw`. */
export function musicBox(
  height: (x: number, z: number) => number,
  x: number,
  z: number,
  yaw: number,
  hint: string,
): MusicSpec {
  return { x, y: height(x, z), z, yaw, hint };
}

/**
 * The singing stones of a music box: `count` flat stones on an arc behind it,
 * lowest note on Milo's left and highest on his right as he stands in front
 * of the box, like the keys of a piano.
 */
export function stonesBehind(
  box: Place,
  count: number,
  prefix: string,
  height: (x: number, z: number) => number,
): ChimeSpec[] {
  // The box faces along (sin yaw, cos yaw); Milo, in front of it, looks back along the opposite way.
  const backX = -Math.sin(box.yaw);
  const backZ = -Math.cos(box.yaw);
  const rightX = Math.cos(box.yaw);
  const rightZ = -Math.sin(box.yaw);
  return Array.from({ length: count }, (_, note) => {
    const turn = -MUSIC_ARC.span / 2 + (note * MUSIC_ARC.span) / (count - 1);
    const x = box.x + MUSIC_ARC.radius * (Math.cos(turn) * backX + Math.sin(turn) * rightX);
    const z = box.z + MUSIC_ARC.radius * (Math.cos(turn) * backZ + Math.sin(turn) * rightZ);
    return { id: `${prefix}${note + 1}`, x, z, y: height(x, z), radius: MUSIC_ARC.stoneRadius, note };
  });
}

/**
 * For the scenery of a world that grew before its music corner was set out:
 * true for a thing that may stay where it is. A tree, rock or bush is taken
 * out if it would stand in the corner, lean over it or crowd a stone; a flower
 * or a tuft only if it would poke through a stone or the box. Everything else
 * stays exactly where it always was.
 */
export function leavesRoomForMusic(box: Place, stones: readonly ChimeSpec[]) {
  const corner = MUSIC_ARC.radius + MUSIC_ARC.stoneRadius;
  return {
    /** For a big thing that reaches `reach` from its middle at a scale of one: a trunk with its crown, a boulder, a bush. */
    big:
      (reach: number) =>
      (item: { x: number; z: number; scale: number }): boolean => {
        const size = reach * item.scale;
        return (
          Math.hypot(item.x - box.x, item.z - box.z) >= corner + size &&
          stones.every((stone) => Math.hypot(item.x - stone.x, item.z - stone.z) >= stone.radius + STEP_ROOM + size)
        );
      },
    /** For a small thing on the ground: a flower, a tuft of grass, a shell. */
    small: (item: { x: number; z: number }): boolean =>
      Math.hypot(item.x - box.x, item.z - box.z) >= BOX_ROOM &&
      stones.every((stone) => Math.hypot(item.x - stone.x, item.z - stone.z) >= stone.radius + STONE_ROOM),
  };
}
