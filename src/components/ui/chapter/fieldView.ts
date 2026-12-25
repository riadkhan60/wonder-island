/**
 * What the screen shows in Friendship Field: whose name is on the plate,
 * whether there is something to press, and how each of the four calls looks.
 */
import { nextShape, type CallName, type FieldState } from "@/game/chapter/field";
import type { ShapeName } from "@/game/chapter/formations";
import type { Room } from "@/game/state/runtime";
import type { ButtonTone } from "../kit/Button";
import type { IconName } from "../kit/Icon";

export interface FieldView {
  /** The four calls and the map can be pressed. */
  calls: boolean;
  /** This picture is done, and the next one can begin. */
  again: boolean;
  /** The field is seen from high above: whatever is not needed for that is out of the picture. */
  above: boolean;
  /** Whose name is on the plate. */
  near: string | null;
  /** They stand in a line behind him. */
  inLine: boolean;
  /** What he has called for on his way somewhere, and what begins once he stands still. */
  waits: "shape" | "hug" | null;
  /** Which shape they make next. */
  next: ShapeName;
}

export function fieldView(field: FieldState): FieldView {
  const { stage, call, waits, near, painted } = field;
  const calls = stage === "together";
  return {
    calls,
    // Nobody presses it by mistake while they stand in a shape: there is enough to look at.
    again: calls && painted !== null && call?.kind !== "shape",
    above: stage === "rises" || stage === "looks" || stage === "lands",
    near: calls ? near : null,
    inLine: call?.kind === "line",
    waits: waits?.call ?? null,
    next: nextShape(field),
  };
}

/** In the order in which they stand on the screen, and of the keys 1 to 4. */
export const CALLS: readonly CallName[] = ["hooray", "line", "shape", "hug"];

export interface CallLook {
  icon: IconName;
  word: string;
  /** What it does, for whoever hears it. It begins with the word that others see. */
  label: string;
  tone: ButtonTone;
}

const SHAPES: Readonly<Record<ShapeName, Omit<CallLook, "tone">>> = {
  heart: { icon: "heart", word: "Heart", label: "Heart! Everybody makes a big heart" },
  star: { icon: "star", word: "Star", label: "Star! Everybody makes a big star" },
  smile: { icon: "smile", word: "Smile", label: "Smile! Everybody makes a big smiling face" },
  dance: { icon: "ring", word: "Dance", label: "Dance! Everybody dances round Milo in rings" },
};

/** How a call looks on its button. The one for the shapes shows which of them comes next. */
export function callLook(name: CallName, { next, inLine }: Pick<FieldView, "next" | "inLine">): CallLook {
  switch (name) {
    case "hooray":
      return { icon: "hooray", word: "Hooray", label: "Hooray! Everybody cheers", tone: "sun" };
    case "line":
      return { icon: "line", word: "Line", label: inLine ? "Line. Press again to be all together" : "Line up behind Milo", tone: "sky" };
    case "shape":
      return { ...SHAPES[next], tone: "lilac" };
    case "hug":
      return { icon: "hug", word: "Hug", label: "Hug! Everybody comes close", tone: "coral" };
  }
}

type Rect = Pick<DOMRect, "left" | "top" | "width" | "height">;

/** Where a part of the screen is, in shares of it. Null when there is no screen to be seen, or nothing is left of it. */
export function roomOn(screen: Rect, free: Rect): Room | null {
  if (!(screen.width > 0 && screen.height > 0 && free.width > 0 && free.height > 0)) return null;
  const [left, top] = [(free.left - screen.left) / screen.width, (free.top - screen.top) / screen.height];
  return { left, right: left + free.width / screen.width, top, bottom: top + free.height / screen.height };
}
