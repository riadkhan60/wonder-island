"use client";

import type { ButtonHTMLAttributes, MouseEvent } from "react";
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
    >
      {children}
    </button>
  );
}
