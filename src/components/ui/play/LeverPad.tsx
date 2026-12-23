"use client";

/**
 * The buttons of Builder's Town's machines: the big round levers that swing
 * the crane, load the scale and set the ramp, the digger's Scoop, and Hazel's
 * planks to choose from. A lever is pressed once for each move: its press is
 * sent the moment a thumb lands on it, and holding it does no more.
 */
import type { CSSProperties } from "react";
import type { ActivityPress } from "@/game/logic/activities";
import { useGameStore } from "@/game/state/gameStore";
import { Button } from "../kit/Button";
import { cx } from "../kit/cx";
import { Icon, type IconName } from "../kit/Icon";
import type { LeverButton, PlankButton } from "./actionPad";

/** The machines worked with levers. The pipes have none: they are tapped themselves. */
export type LeverKind = "crane" | "scale" | "ramp";

/** What is drawn on a lever: an arrow the way the machine moves, a go, a brick to add or to take, or the digger's scoop. */
export type LeverLook = "left" | "right" | "up" | "down" | "go" | "add" | "take" | "scoop";

/** The picture for each. The one arrow is turned to point each way by the styles. */
const PICTURES: Record<LeverLook, IconName> = {
  left: "next",
  right: "next",
  up: "next",
  down: "next",
  go: "play",
  add: "brickAdd",
  take: "brickTake",
  scoop: "scoop",
};

/**
 * Where each machine's levers stand, the left thumb's and then the right's:
 * what sets the machine is on the left, and what does the job on the right.
 * Both of the scale's levers do the job, and both stand on the right, under
 * the truck they load: one under the other pan would look as if it took
 * bricks off that. Taking one off comes before adding one, as less comes
 * before more.
 */
const SIDES: Record<LeverKind, readonly [readonly ActivityPress[], readonly ActivityPress[]]> = {
  crane: [["left", "right"], ["down"]],
  scale: [[], ["down", "up"]],
  ramp: [["down", "up"], ["go"]],
};

/** On the scale up and down are bricks on and off the truck, so arrows would point the wrong way: the truck's side sinks as bricks go on. */
function lookOf(kind: LeverKind, press: ActivityPress): LeverLook {
  if (kind !== "scale") return press;
  return press === "up" ? "add" : "take";
}

/** The little of a pointer going down that a lever reads. */
interface Landing {
  pointerType: string;
  button: number;
  preventDefault(): void;
  currentTarget: { setAttribute(name: string, value: string): void };
}

/** And of one lifting or sliding away. */
interface Lifting {
  currentTarget: { removeAttribute(name: string): void };
}

/**
 * What a lever does with a thumb, a mouse and the keyboard, and Griff's drum
 * with it. The press goes to the game as the thumb lands, not when it lifts,
 * so the machine answers at once. A lever that rests, while its machine
 * moves, takes no press: it stays where it is, so the keyboard does not lose
 * its place on it.
 */
export function leverHandlers(lever: Pick<LeverButton, "press" | "ready">, send: (press: ActivityPress) => void) {
  const lift = (event: Lifting) => event.currentTarget.removeAttribute("data-pressed");
  return {
    onPointerDown(event: Landing) {
      if (event.pointerType === "mouse" && event.button !== 0) return;
      // No focus ring, text selection or long-press menu from a thumb held down.
      event.preventDefault();
      if (!lever.ready) return;
      event.currentTarget.setAttribute("data-pressed", "");
      send(lever.press);
    },
    onPointerUp: lift,
    onPointerCancel: lift,
    onPointerLeave: lift,
    onContextMenu(event: { preventDefault(): void }) {
      event.preventDefault();
    },
    // The click that follows a thumb or the mouse has been answered already: only the keyboard's own is a press.
    onClick(event: { detail: number }) {
      if (event.detail === 0 && lever.ready) send(lever.press);
    },
  };
}

/** One lever: a big round button with a picture, named for screen readers. It glows when it is the one to press and a child needs the help. */
export function Lever({ lever, look, className }: { lever: LeverButton; look: LeverLook; className?: string }) {
  const pressActivity = useGameStore((state) => state.pressActivity);
  return (
    <button
      type="button"
      className={cx("btn btn--xl btn--round lever", `lever--${look}`, className)}
      aria-label={lever.label}
      aria-disabled={lever.ready ? undefined : true}
      data-glow={lever.glow ? "" : undefined}
      {...leverHandlers(lever, pressActivity)}
    >
      <Icon name={PICTURES[look]} />
    </button>
  );
}

/** A machine's levers under two thumbs, in the bottom corners like a kart's wheel and pedals. */
export function LeverPad({ kind, levers }: { kind: LeverKind; levers: readonly LeverButton[] }) {
  return (
    <div className="levers" data-kind={kind} role="group" aria-label="Levers">
      {SIDES[kind].map((presses, side) => (
        <div key={side} className={`levers__side levers__side--${side === 0 ? "left" : "right"}`}>
          {presses.map((press) => {
            const lever = levers.find((one) => one.press === press);
            return lever ? <Lever key={press} lever={lever} look={lookOf(kind, press)} /> : null;
          })}
        </div>
      ))}
    </div>
  );
}

/**
 * Hazel's planks to choose from: each drawn as long as it is, a step for
 * every step, and all to one scale, so the longer plank is the longer
 * picture. Where her planks are numbered the number is written beside the
 * plank; later the steps are there to count. One that did not fit is set
 * aside.
 */
export function PlankButtons({ planks }: { planks: readonly PlankButton[] }) {
  const answerActivity = useGameStore((state) => state.answerActivity);
  const most = Math.max(...planks.map((plank) => plank.length));
  return (
    <div className="planks" role="group" aria-label="Planks" style={{ "--plank-most": most } as CSSProperties}>
      {planks.map((plank) => (
        <Button
          key={plank.length}
          tone="cloud"
          size="xl"
          className="planks__pick"
          aria-label={`A plank ${plank.length} ${plank.length === 1 ? "step" : "steps"} long`}
          disabled={!plank.ready}
          data-look={plank.look}
          data-hint={plank.look === "glow" ? "" : undefined}
          onClick={() => answerActivity(plank.length)}
        >
          <span className="plank" aria-hidden>
            {Array.from({ length: plank.length }, (_, step) => (
              <span key={step} className="plank__step" />
            ))}
          </span>
          {plank.numbered && <span className="plank__count">{plank.length}</span>}
        </Button>
      ))}
    </div>
  );
}
