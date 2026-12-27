"use client";

import type { ButtonHTMLAttributes, MouseEvent, PointerEvent } from "react";
import { gameEvents } from "@/game/state/events";
import { cx } from "./cx";

export type ButtonTone = "sun" | "leaf" | "sky" | "coral" | "teal" | "lilac" | "cloud";
export type ButtonSize = "md" | "lg" | "xl";

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  tone?: ButtonTone;
  size?: ButtonSize;
  /** A circle that holds only an icon. Always give it an aria-label. */
  round?: boolean;
  /** Stretch to the width of the container. */
  wide?: boolean;
  /** Keep the behaviour but skip the sticker look, for controls with their own style. */
  bare?: boolean;
}

type Pressing = Pick<ButtonProps, "disabled" | "aria-disabled" | "onPointerDown" | "onPointerUp" | "onPointerCancel" | "onPointerLeave">;

/**
 * Lets a button sink as the finger lands on it. Left to themselves browsers
 * on phones wait until they know that the finger does not want to scroll,
 * and a quick tap is over before anything has moved.
 */
export function sinking({ disabled, "aria-disabled": resting, onPointerDown, onPointerUp, onPointerCancel, onPointerLeave }: Pressing) {
  const rises = (told?: (event: PointerEvent<HTMLButtonElement>) => void) => (event: PointerEvent<HTMLButtonElement>) => {
    event.currentTarget.removeAttribute("data-pressed");
    told?.(event);
  };
  return {
    onPointerDown(event: PointerEvent<HTMLButtonElement>) {
      const other = event.pointerType === "mouse" && event.button !== 0;
      if (!other && !disabled && !resting) event.currentTarget.setAttribute("data-pressed", "");
      onPointerDown?.(event);
    },
    onPointerUp: rises(onPointerUp),
    onPointerCancel: rises(onPointerCancel),
    onPointerLeave: rises(onPointerLeave),
  };
}

/**
 * The one button of the game: a chunky sticker that sinks when pressed and
 * makes a soft tap sound.
 */
export function Button({
  tone = "sun",
  size = "md",
  round = false,
  wide = false,
  bare = false,
  type = "button",
  className,
  onClick,
  children,
  ...rest
}: ButtonProps) {
  const handleClick = (event: MouseEvent<HTMLButtonElement>) => {
    gameEvents.emit("ui-tap", {});
    onClick?.(event);
    // After a tap or mouse click the keyboard goes back to Milo, so Space jumps
    // instead of pressing this button again. Keyboard users keep their place.
    if (event.detail > 0) event.currentTarget.blur();
  };

  return (
    <button
      type={type}
      className={cx(
        !bare && "btn",
        !bare && `btn--${tone}`,
        !bare && size !== "md" && `btn--${size}`,
        !bare && round && "btn--round",
        !bare && wide && "btn--wide",
        className,
      )}
      onClick={handleClick}
      {...rest}
      {...(rest["data-pressed" as keyof typeof rest] === undefined && sinking(rest))}
    >
      {children}
    </button>
  );
}
