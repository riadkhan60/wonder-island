"use client";

import { KeyCard } from "../kit/Bits";
import { Icon } from "../kit/Icon";

const KEYS = [
  { keys: ["W", "A", "S", "D"], what: "Walk" },
  { keys: ["Shift"], what: "Run" },
  { keys: ["Space"], what: "Jump" },
  { keys: ["1"], what: "Hooray" },
  { keys: ["2"], what: "Line" },
  { keys: ["3"], what: "Shapes" },
  { keys: ["4"], what: "Hug" },
  { keys: ["M"], what: "See it from above" },
] as const;

/** How to play in Friendship Field, for the pause card: Milo's keys and those of the four calls, or what there is on the screen. */
export function FieldHints({ touch }: { touch: boolean }) {
  if (!touch) return <KeyCard hints={KEYS} />;
  return (
    <ul className="hints hints--touch">
      <li>
        <span className="hints__stick" aria-hidden="true" />
        Push the stick to run, and everybody follows
      </li>
      <li>
        <Icon name="hooray" />
        Call Hooray, Line, a shape or Hug
      </li>
      <li>
        <Icon name="talk" />
        Tap a friend to hear who they are
      </li>
      <li>
        <Icon name="look" />
        Tap the little map to see it from above
      </li>
    </ul>
  );
}
