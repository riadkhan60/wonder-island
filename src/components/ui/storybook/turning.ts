/** How the pages of the storybook are turned: with a finger that goes over them, or with the arrow keys. */
export type Turn = "next" | "previous";

/** How far a finger goes sideways to turn a page, and how many times as far as it goes up or down. */
const SWIPE = { far: 44, straight: 1.5 } as const;

export interface Swipe {
  down(finger: number, x: number, y: number): void;
  up(finger: number, x: number, y: number): Turn | null;
  /** The browser has taken the finger to scroll with. */
  cancel(): void;
}

export function createSwipe(): Swipe {
  let from: { finger: number; x: number; y: number } | null = null;
  return {
    down(finger, x, y) {
      from = from === null ? { finger, x, y } : null;
    },
    up(finger, x, y) {
      const start = from;
      from = null;
      if (start?.finger !== finger) return null;
      const [across, along] = [x - start.x, y - start.y];
      if (Math.abs(across) < SWIPE.far || Math.abs(across) < SWIPE.straight * Math.abs(along)) return null;
      return across < 0 ? "next" : "previous";
    },
    cancel() {
      from = null;
    },
  };
}

/** When a button or a key was pressed, and when the page got round to it, both in milliseconds: on a slow phone the one is well before the other. */
export interface PressedAt {
  made: number;
  heard: number;
}

/** No press is held up for longer than this after the next one may count, whatever its browser says of when it was made. */
const LATE_MS = 1000;

/** Whether a press counts yet. One that does says for how many milliseconds after it no other will: that would be the second tap of two. */
export function createPace(): (press: PressedAt, wait: number) => boolean {
  let free = -Infinity;
  return ({ made, heard }, wait) => {
    if (Math.min(made, heard) < free && heard < free + LATE_MS) return false;
    free = heard + wait;
    return true;
  };
}

/** Which of the islands in a row comes with a key, round the ends of the row; null for any other key. */
export function tabAfter(key: string, at: number, count: number): number | null {
  if (key === "ArrowRight") return (at + 1) % count;
  if (key === "ArrowLeft") return (at - 1 + count) % count;
  if (key === "Home") return 0;
  return key === "End" ? count - 1 : null;
}

/** Something with words in it, and as much of it as has to be known to move them. */
interface WordBox {
  readonly scrollHeight: number;
  readonly clientHeight: number;
  contains(other: Node | null): boolean;
}

/** Which of these an arrow key moves: the one the keyboard is in, or else the last; only such as hold more than they show. */
export function boxToMove<Box extends WordBox>(boxes: readonly Box[], focused: Node | null): Box | undefined {
  const long = boxes.filter((box) => box.clientHeight > 0 && box.scrollHeight > box.clientHeight + 1);
  return long.find((box) => box.contains(focused)) ?? long[long.length - 1];
}

/** What a key does in the book: turn a page, or move the words by a few lines or by nearly all that is seen of them. */
export type KeyTurn = Turn | "up" | "down" | "far-up" | "far-down";

const KEYS: Readonly<Record<string, KeyTurn | undefined>> = {
  ArrowRight: "next",
  ArrowLeft: "previous",
  ArrowUp: "up",
  ArrowDown: "down",
  PageUp: "far-up",
  PageDown: "far-down",
};

type Press = Pick<KeyboardEvent, "key" | "altKey" | "ctrlKey" | "metaKey" | "shiftKey" | "defaultPrevented">;

export const turnOf = ({ key, altKey, ctrlKey, metaKey, shiftKey, defaultPrevented }: Press): KeyTurn | null =>
  altKey || ctrlKey || metaKey || shiftKey || defaultPrevented ? null : (KEYS[key] ?? null);
