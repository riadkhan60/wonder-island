/**
 * Where the camera stands while Milo talks with a friend.
 *
 * It sees the two of them from the side, so that neither stands before the
 * other, and each turns a little from the other towards the child, as actors
 * on a stage do: so both their faces show. It comes so near that they fill
 * what the card with the words leaves free of the screen, from their feet
 * just over the card to the taller one's head under the upper edge. Where the
 * screen is too narrow for that it goes further behind Milo, and only then
 * further away; and the further behind him it is, the more he turns to the
 * child, first with all of him and then with his head: what is seen is never
 * only the back of it.
 *
 * Pure numbers, so it can be checked without a renderer.
 */
import { angleDelta, clamp } from "@/game/core/math";

/** What the camera has to know of a friend, in metres. */
export interface Talker {
  /** From the feet to the top of the head, and whatever it stands on. */
  tall: number;
  /** How far before its middle its eyes are. */
  face: number;
  /** From the middle of its face to the far side of either eye. */
  eyes: number;
  /** How far it reaches from its middle to the back, and to either side. */
  back: number;
  side: number;
}

export interface TalkShotInput {
  friend: Readonly<Talker>;
  /** How far apart the two are, seen from above. */
  apart: number;
  /** How much higher up the friend's feet are than Milo's. */
  rise: number;
  /** The screen's width divided by its height, and how much the camera takes in from top to bottom, in radians. */
  aspect: number;
  fov: number;
  /** The share of the screen's height that the card with the words covers. */
  card: number;
}

export interface TalkShot {
  /** How far round it has gone from looking past Milo straight at the friend, in radians. */
  side: number;
  /** How far the friend turns from Milo towards the camera. */
  turn: number;
  /** How far Milo turns from the friend towards the camera, and how much further than that his head does. */
  milo: number;
  look: number;
  /** How steeply it looks down. */
  down: number;
  /** The point it looks at: so far over the lower one's feet, and at this share of the way from Milo to the friend. */
  up: number;
  along: number;
  /** How far it is from that point. */
  far: number;
}

/** Milo as he talks: how tall he is with his ears, half as wide as his head is, and how far he reaches to the back. */
export const MILO_TALKS = { tall: 1.85, side: 0.4, back: 0.47 } as const;

export const TALK = {
  /** How far round the camera goes: as far as this where the screen is wide enough, and no less far than that. */
  side: { least: 0.6, most: 1.25 },
  /** So far off its front is a face seen, if whoever it belongs to may turn as far as that takes. */
  front: 0.6,
  turn: 0.65,
  /** So far round from its back is Milo's face seen: his nose and an eye. And so much further than the rest of him does his head turn for that at most. */
  profile: 1.8,
  look: 0.6,
  /** How steeply it looks down. */
  down: 0.2,
  /** Air between Milo's head and the friend's eyes, and beside the two of them, in metres. */
  gap: 0.05,
  beside: 0.25,
  /** Air over the taller head and between the feet and the card, as shares of the screen's height. */
  over: 0.09,
  under: 0.03,
  /** It never comes nearer to Milo than this: things right before the lens melt away. */
  nearest: 3.95,
} as const;

/** However much the card claims, at least this share of the screen's height is left for the two. */
const FREE = 0.35;
/** The least that two who talk are apart. */
const NEXT_TO = 0.5;
/** The camera's way round is tried out in steps of so many radians. */
const STEP = 0.01;

/** How far the friend turns towards the camera if it has gone so far round, and Milo at least. */
const turnFor = (side: number) => clamp(side - TALK.front, 0, TALK.turn);

/** How much of the picture's width a friend takes up on the side away from Milo, if the camera has gone so far round. */
function reach(friend: Readonly<Talker>, side: number): number {
  const off = side - turnFor(side);
  return friend.back * Math.sin(off) + friend.side * Math.cos(off);
}

/** Whether the friend's eyes are not yet beside Milo's head. */
function hidden(friend: Readonly<Talker>, apart: number, side: number): boolean {
  const off = side - turnFor(side);
  return apart * Math.sin(side) - friend.face * Math.sin(off) < MILO_TALKS.side + friend.eyes * Math.cos(off) + TALK.gap;
}

/** Pass `out` to have an existing shot filled in, which saves making a new one every frame. */
export function talkShot(
  { friend, apart: between, rise, aspect, fov, card }: Readonly<TalkShotInput>,
  out: TalkShot = { side: 0, turn: 0, milo: 0, look: 0, down: 0, up: 0, along: 0, far: 0 },
): TalkShot {
  // Nobody stands inside anybody else, whatever the numbers say.
  const apart = Math.max(NEXT_TO, between);
  const tan = Math.tan(fov / 2);
  const [cos, sin] = [Math.cos(TALK.down), Math.sin(TALK.down)];
  // How far over and under its middle the picture is free, at a metre before the lens.
  const above = (1 - 2 * TALK.over) * tan;
  const below = (1 - 2 * (Math.min(card, 1 - FREE - TALK.over) + TALK.under)) * tan;
  const [head, feet] = [cos + above * sin, cos - below * sin];
  const floor = Math.min(0, rise);

  /**
   * Fills in the shot from so far round, as near as it can be there: from the
   * feet just over the card to the heads under the upper edge, and from
   * Milo's back to the friend's. True if it is the width that keeps it away.
   */
  const from = (side: number): boolean => {
    out.side = side;
    out.turn = turnFor(side);
    out.down = TALK.down;
    const beside = apart * Math.sin(side);
    const beyond = apart * Math.cos(side);
    const back = reach(friend, side);
    // It looks at the middle of the picture the two make, from Milo's back to the friend's; whoever is nearer to the lens takes up more of it.
    const slant = (MILO_TALKS.back + beside + back) / (2 * TALK.nearest);
    out.along = clamp((beside + back - MILO_TALKS.back - beyond * slant) / (2 * beside), 0, 1.2);
    // Milo stands so much nearer to the lens than what it looks at, and the friend so much further away.
    const nearer = out.along * beyond;
    const further = beyond - nearer;
    // The feet of the nearer one are the lowest in the picture.
    const lower = (nearer * (below * cos + sin)) / feet;
    const forHead = (tall: number, before: number) => (tall - floor + lower + (before * (above * cos - sin)) / head) / (above / head + below / feet);
    const high = Math.max((TALK.nearest + nearer) / cos, forHead(MILO_TALKS.tall, nearer), forHead(rise + friend.tall, -further));
    const wide = tan * aspect;
    const broad = Math.max((out.along * beside + MILO_TALKS.back + TALK.beside) / wide + nearer * cos, ((1 - out.along) * beside + back + TALK.beside) / wide - further * cos);
    out.far = Math.max(high, broad);
    out.up = (below * out.far) / feet - lower;
    return broad > high;
  };

  // Round to the side until the friend's eyes are beside Milo's head, and on from there as long as both of them still fit in.
  let side: number = TALK.side.least;
  while (side + STEP <= TALK.side.most && (!from(side + STEP) || hidden(friend, apart, side))) side += STEP;
  from(side);
  out.milo = clamp(TALK.profile - side, out.turn, TALK.turn);
  out.look = clamp(TALK.profile - side - out.milo, 0, TALK.look);
  return out;
}

/** Whether the camera goes round to the left of the line from Milo to his friend, or to the right of it (-1): to the side it looks from already. */
export function sideOfTalk(towards: number, looking: number): 1 | -1 {
  return angleDelta(towards, looking) >= 0 ? 1 : -1;
}
