/**
 * The stick that comes to the thumb. A small child does not look where the
 * ring is: wherever the thumb lands in the near corner of the picture, the
 * stick has its middle there, and starts from rest. Pure bookkeeping, no DOM:
 * the joystick on the screen draws what this says.
 */
import { stickFromOffset, type StickReading } from "./joystick";

/** How much of the screen, from the left and from the bottom, is the stick's. The rest looks round. */
export const THUMB_LAND = { wide: 0.45, high: 0.65 } as const;

/** The knob may travel this fraction of the ring's radius. */
export const STICK_TRAVEL = 0.62;

/** So near the edge of the glass no thumb is felt, in pixels; and a push towards an edge that is near is full within no fewer than these. */
const GLASS = { edge: 6, least: 12 } as const;

/** Whether a finger that lands here on the picture has the stick under it. */
export function onThumbLand(x: number, y: number, width: number, height: number): boolean {
  return x <= width * THUMB_LAND.wide && y >= height * (1 - THUMB_LAND.high);
}

export interface StickPlace extends StickReading {
  /** Where the middle of the ring is drawn, in pixels from the top left of the screen. */
  middleX: number;
  middleY: number;
}

export interface ThumbStick {
  /** The finger that has the stick, if one has. */
  readonly finger: number | null;
  /** A finger lands where the stick may be: true when it has the stick now. The one that has it keeps it, unless this is known to be the only finger on the glass. */
  down(id: number, x: number, y: number, screen: { width: number; height: number; rim: number }, alone: boolean): boolean;
  /** Where the stick is once this finger has moved here, or nothing when it is another finger. */
  move(id: number, x: number, y: number): StickPlace | null;
  /** True when that was the finger that had it. */
  up(id: number): boolean;
}

/** A push towards an edge of the glass that is nearer than the knob can travel counts for more, so that he can run that way as well. */
function towardsEdge(push: number, room: number, travel: number): number {
  const reach = Math.max(GLASS.least, Math.min(travel, room - GLASS.edge));
  return (push / reach) * travel;
}

const within = (value: number, from: number, to: number) => Math.max(from, Math.min(Math.max(from, to), value));

export function createThumbStick(): ThumbStick {
  let finger: number | null = null;
  let size = { width: 0, height: 0, rim: 0 };
  // Where the thumb has to be for the stick to rest: where it landed, or as far behind it as the ring's radius.
  let restX = 0;
  let restY = 0;

  return {
    get finger() {
      return finger;
    },

    down(id, x, y, screen, alone) {
      if (finger !== null && !alone) return false;
      finger = id;
      size = screen;
      restX = x;
      restY = y;
      return true;
    },

    move(id, x, y) {
      if (id !== finger) return null;
      // Past the rim the ring follows the thumb, so that turning back is never a long way.
      const far = Math.hypot(x - restX, y - restY);
      if (far > size.rim && size.rim > 0) {
        restX = x - ((x - restX) / far) * size.rim;
        restY = y - ((y - restY) / far) * size.rim;
      }
      const travel = size.rim * STICK_TRAVEL;
      const dx = x < restX ? towardsEdge(x - restX, restX, travel) : x - restX;
      const dy = y > restY ? towardsEdge(y - restY, size.height - restY, travel) : y - restY;
      return {
        ...stickFromOffset(dx, dy, travel),
        // All of the ring stays on the screen.
        middleX: within(restX, size.rim, size.width - size.rim),
        middleY: within(restY, size.rim, size.height - size.rim),
      };
    },

    up(id) {
      if (id !== finger) return false;
      finger = null;
      return true;
    },
  };
}

/**
 * The stick that is on the screen now. The picture asks it first whether it
 * wants a finger that has landed; what it takes does not look round.
 */
export const thumbs: { take: ((event: PointerEvent) => boolean) | null } = { take: null };
