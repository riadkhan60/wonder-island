"use client";

import { KeyCard } from "../kit/Bits";
import { Icon } from "../kit/Icon";
import { planeKeys } from "../play/airfieldPad";

/** How to fly over the wide sea, for the pause card: Buttercup's keys, or her buttons on the screen. */
export function SeaHints({ touch }: { touch: boolean }) {
  if (!touch) return <KeyCard hints={planeKeys(true, null)} />;
  return (
    <ul className="hints hints--touch">
      <li>
        <span className="hints__turn" aria-hidden="true">
          <Icon name="next" />
          <Icon name="next" />
        </span>
        The arrows turn Buttercup
      </li>
      <li>
        <span className="hints__climb" aria-hidden="true">
          <Icon name="next" />
          <Icon name="next" />
        </span>
        Up and Down take her higher and lower
      </li>
      <li>
        <Icon name="loop" />
        Loop is just for fun
      </li>
    </ul>
  );
}
