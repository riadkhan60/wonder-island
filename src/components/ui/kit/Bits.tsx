import { jumpAction, jumpHint } from "@/game/logic/narration";
import type { WorldId } from "@/game/world/types";
import { getWorld } from "@/game/world/worlds";
import { cx } from "./cx";
import { Key } from "./Fields";
import { Icon, type IconName } from "./Icon";

const RING_RADIUS = 17;
const RING_LENGTH = 2 * Math.PI * RING_RADIUS;

interface LevelRingProps {
  level: number;
  /** 0..1 progress towards the next level. */
  fraction: number;
  className?: string;
}

/** The level number inside a ring that fills up towards the next level. */
export function LevelRing({ level, fraction, className }: LevelRingProps) {
  const filled = Math.max(0, Math.min(1, fraction)) * RING_LENGTH;
  return (
    <span className={cx("level-ring", className)} aria-hidden="true">
      <svg viewBox="0 0 44 44" width="44" height="44" focusable="false">
        <circle className="level-ring__track" cx="22" cy="22" r={RING_RADIUS} />
        <circle
          className="level-ring__fill"
          cx="22"
          cy="22"
          r={RING_RADIUS}
          strokeDasharray={`${filled} ${RING_LENGTH}`}
          transform="rotate(-90 22 22)"
        />
      </svg>
      <b>{level}</b>
    </span>
  );
}

/** A row of dots, one per thing to do, filled in as they get done. */
export function Pips({ current, total }: { current: number; total: number }) {
  return (
    <span className="pips" aria-hidden="true">
      {Array.from({ length: total }, (_, i) => (
        <i key={i} data-on={i < current || undefined} />
      ))}
    </span>
  );
}

/** The picture on the jump button: an arrow up, with bubbles beside it under the sea. */
export function jumpIcon(world?: WorldId): IconName {
  return world !== undefined && getWorld(world).swim ? "swimUp" : "jump";
}

interface HintsProps {
  className?: string;
  /** The world being played, if any: under the sea the jump button swims Milo up, and the card says so. */
  world?: WorldId;
}

/** The keys that walk: the letters for whoever knows them, and the arrows, which a small child can read, for the first steps. */
const WALK_KEYS = { letters: ["W", "A", "S", "D"], arrows: ["↑", "←", "↓", "→"] } as const;

/** How to play with a keyboard and mouse. With `teach` the key that goes forwards lights up again and again. */
export function KeyboardHints({ className, world, walk = "letters", teach = false }: HintsProps & { walk?: keyof typeof WALK_KEYS; teach?: boolean }) {
  return (
    <ul className={cx("hints", className)}>
      <li>
        <span className="hints__keys" data-teach={teach || undefined}>
          {WALK_KEYS[walk].map((key) => (
            <Key key={key}>{key}</Key>
          ))}
        </span>
        Walk
      </li>
      <li>
        <Key wide>Shift</Key>
        Run
      </li>
      <li>
        <Key wide>Space</Key>
        {jumpAction(world)}
      </li>
      <li>
        <Key>E</Key>
        Talk
      </li>
      <li>
        <Icon name="look" />
        Drag to look
      </li>
    </ul>
  );
}

/** How to play on a touch screen. */
export function TouchHints({ className, world }: HintsProps) {
  return (
    <ul className={cx("hints hints--touch", className)}>
      <li>
        <span className="hints__stick" aria-hidden="true" />
        Push the stick to walk, all the way to run
      </li>
      <li>
        <Icon name={jumpIcon(world)} />
        {jumpHint(world)}
      </li>
      <li>
        <Icon name="look" />
        Drag the picture to look around
      </li>
    </ul>
  );
}

/** Keys, and what they do. */
interface KeyLine {
  keys: readonly string[];
  what: string;
}

/** A card of keys, each line with what its keys do: for the action games, and for driving Milo's kart about between them. */
export function KeyCard({ className, hints }: { className?: string; hints: readonly KeyLine[] }) {
  return (
    <ul className={cx("hints", className)}>
      {hints.map((hint) => (
        <li key={hint.what}>
          <span className="hints__keys">
            {hint.keys.map((key) => (
              <Key key={key}>{key}</Key>
            ))}
          </span>
          {hint.what}
        </li>
      ))}
    </ul>
  );
}
