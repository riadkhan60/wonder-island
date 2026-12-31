"use client";

/**
 * The big buttons a thumb steers and drives with: the arrows that steer the
 * sled and Skye, a kart's wheel and pedals, and the two buttons that take
 * Shimmer up and down beside the joystick. They push the same input the
 * keys and the stick push, straight into it and never through React, so the
 * game reads them every frame as it reads the keys.
 */
import { useEffect, type MouseEvent as ReactMouseEvent, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import { holdJump, input } from "@/game/input/input";
import { wings } from "@/game/input/wings";
import { Icon } from "../kit/Icon";
import { pedalsFor, type Arrow, type Pedal } from "./actionPad";
import { Joystick } from "./Joystick";

/**
 * What a button pushes while it is held: one way on the stick; the brake,
 * which is the jump key's too; the digger's own brake in Digger Dig, which
 * pulls the stick right back, as the jump key is its Scoop there; or Shimmer
 * up, the jump key's as well, or down.
 */
export type Push = Arrow | "brake" | "back" | "rise" | "sink";
/** A kart's pad, the Long Jump's, where only the go pedal is left, and the digger's in Digger Dig. */
export type DriveKind = "drive" | "aim" | "dig";

/** The ways held down on the buttons right now. Both sides at once cancel out, as on a stick. */
const held = new Set<Arrow | "back">();
/** Whether a thumb is on the brake. */
let braking = false;
/** A button pressed with the keyboard lets go by itself after a moment. */
const keyLetGo = new Map<Push, number>();
/** How long a press from the keyboard holds, in milliseconds: about as long as a quick tap. */
const KEY_HOLD_MS = 600;

export function push(what: Push, down: boolean): void {
  // The brake goes through the jump key's hold, so the brake and the go pedal held together brake, as the arrow keys do.
  if (what === "brake" || what === "rise") {
    if (what === "brake") braking = down;
    holdJump(down);
    return;
  }
  if (what === "sink") {
    wings.sinkHeld = down;
    return;
  }
  if (down) held.add(what);
  else held.delete(what);
  stickFromHeld();
}

function stickFromHeld(): void {
  input.stick.x = (held.has("right") ? 1 : 0) - (held.has("left") ? 1 : 0);
  // The digger's brake wins over its go pedal while both are held, as a kart's brake does.
  input.stick.y = held.has("back") ? -1 : (held.has("up") ? 1 : 0) - (held.has("down") ? 1 : 0);
}

/**
 * The thumbs that are still on their buttons count again: called when a card
 * or a menu has gone, which let go of everything. Hop and Shimmer's two are
 * left out: a new hop would be one that nobody asked for.
 */
export function takeThumbsUpAgain(): void {
  if (held.size > 0) stickFromHeld();
  if (braking) holdJump(true);
}

function letGo(what: Push): void {
  window.clearTimeout(keyLetGo.get(what));
  keyLetGo.delete(what);
  push(what, false);
}

/**
 * What every held button does: it pushes for as long as a thumb is on it,
 * even if the thumb slides off, until the thumb lifts. Pressed with the
 * keyboard, it pushes for a moment, as a tap would. When it goes, with the
 * round or the kart, a thumb still on it must not keep pushing.
 */
export function useHold(what: Push) {
  useEffect(() => () => letGo(what), [what]);

  const lift = (event: ReactPointerEvent<HTMLButtonElement>) => {
    event.currentTarget.removeAttribute("data-pressed");
    push(what, false);
  };

  return {
    onPointerDown(event: ReactPointerEvent<HTMLButtonElement>) {
      if (event.pointerType === "mouse" && event.button !== 0) return;
      // No focus ring, text selection or long-press menu from a thumb held down.
      event.preventDefault();
      event.currentTarget.setPointerCapture(event.pointerId);
      event.currentTarget.setAttribute("data-pressed", "");
      push(what, true);
    },
    onPointerUp: lift,
    onPointerCancel: lift,
    onLostPointerCapture: lift,
    onContextMenu(event: ReactMouseEvent<HTMLButtonElement>) {
      event.preventDefault();
    },
    onClick(event: ReactMouseEvent<HTMLButtonElement>) {
      if (event.detail !== 0) return;
      letGo(what);
      push(what, true);
      keyLetGo.set(
        what,
        window.setTimeout(() => letGo(what), KEY_HOLD_MS),
      );
    },
  };
}

const STEER_WORDS: Record<Arrow, string> = {
  left: "Steer left",
  right: "Steer right",
  up: "Fly up",
  down: "Fly down",
};

/** A big round steering button, with an arrow the way it steers. It glows when it is the one to press and a child needs the help. */
export function SteerButton({ way, glow = false }: { way: Arrow; glow?: boolean }) {
  const hold = useHold(way);
  return (
    <button
      type="button"
      className={`btn btn--xl btn--round steer steer--${way}`}
      aria-label={STEER_WORDS[way]}
      data-glow={glow ? "" : undefined}
      {...hold}
    >
      <Icon name="next" />
    </button>
  );
}

/** Each pedal: the word on it, and its name, which starts with that word. */
const PEDALS: Record<Pedal, { word: string; name: string }> = {
  go: { word: "Go", name: "Go" },
  brake: { word: "Brake", name: "Brake, then back up" },
};

/**
 * What a pedal pushes on each pad: go pushes the stick forward, and the brake
 * goes through the jump key's hold. In Digger Dig the jump key is the
 * digger's Scoop, so there the brake pulls the stick back instead.
 */
export function pedalPush(kind: DriveKind, pedal: Pedal): Push {
  if (pedal === "go") return "up";
  return kind === "dig" ? "back" : "brake";
}

/** A tall pedal with its word on it: the go pedal pushes the stick forward, and the brake brakes, then backs the kart up. It glows when it is the one to press. */
function PedalButton({ kind, pedal, glow }: { kind: DriveKind; pedal: Pedal; glow: boolean }) {
  const { word, name } = PEDALS[pedal];
  const hold = useHold(pedalPush(kind, pedal));
  return (
    <button type="button" className={`btn pedal pedal--${pedal}`} aria-label={name === word ? undefined : name} data-glow={glow ? "" : undefined} {...hold}>
      <Icon name="next" />
      <span className="pedal__word">{word}</span>
    </button>
  );
}

/**
 * A kart's controls under two thumbs: the wheel, as two steering buttons,
 * in the bottom corner on one side, and the pedals in the other. At the Long
 * Jump, where the kart is stopped for the child, the go pedal stands alone.
 * What is handed in stands in the pad too: the digger's Scoop, over its pedals.
 */
export function DrivePad({ kind, glow = null, children }: { kind: DriveKind; glow?: Pedal | null; children?: ReactNode }) {
  return (
    <div className="drives" data-kind={kind}>
      <div className="drives__wheel" role="group" aria-label="Steering wheel">
        <SteerButton way="left" />
        <SteerButton way="right" />
      </div>
      <div className="drives__pedals" role="group" aria-label="Pedals">
        {pedalsFor(kind).map((pedal) => (
          <PedalButton key={pedal} kind={kind} pedal={pedal} glow={pedal === glow} />
        ))}
      </div>
      {children}
    </div>
  );
}

/** The digger's Scoop between the games, where it stands in Digger Dig: a press is one whole scoop. It pushes what the jump key does. */
export function ScoopButton() {
  const hold = useHold("rise");
  return (
    <button type="button" className="btn btn--xl btn--round lever lever--scoop drives__scoop" aria-label="Scoop" {...hold}>
      <Icon name="scoop" />
    </button>
  );
}

/** The two ways up and down, drawn as the arrows that steer Skye are. */
const WINGS: readonly { push: "rise" | "sink"; way: Arrow; name: string }[] = [
  { push: "rise", way: "up", name: "Fly up" },
  { push: "sink", way: "down", name: "Fly down" },
];

function WingButton({ push: what, way, name }: (typeof WINGS)[number]) {
  const hold = useHold(what);
  return (
    <button type="button" className={`btn btn--xl btn--round steer steer--${way}`} aria-label={name} {...hold}>
      <Icon name="next" />
    </button>
  );
}

/** How Shimmer is flown with two thumbs: the joystick to go and to turn, and a button up and a button down. */
export function WingsPad() {
  return (
    <>
      <div className="wings-pad__stick">
        <Joystick />
      </div>
      <div className="steers steers--y">
        {WINGS.map((wing) => (
          <WingButton key={wing.push} {...wing} />
        ))}
      </div>
    </>
  );
}
