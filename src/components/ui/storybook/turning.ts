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
