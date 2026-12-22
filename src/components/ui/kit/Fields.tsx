"use client";

import { useId, type CSSProperties, type ReactNode } from "react";
import { gameEvents } from "@/game/state/events";
import { cx } from "./cx";

interface SwitchProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  /** A `<label htmlFor>` with this id names the switch, and pressing that label flips it too. */
  id: string;
  describedBy?: string;
  disabled?: boolean;
}

/**
 * An on/off switch: a real checkbox, so it works with keyboards and screen
 * readers. Safari draws its `switch` attribute natively; everywhere else the
 * same checkbox is styled to look the part and announced as a switch.
 */
export function Switch({ checked, onChange, id, describedBy, disabled }: SwitchProps) {
  return (
    <input
      id={id}
      type="checkbox"
      role="switch"
      // Not in React's typings yet; harmless where the browser does not know it.
      {...({ switch: "" } as object)}
      className="switch"
      checked={checked}
      disabled={disabled}
      aria-describedby={describedBy}
      onChange={(event) => {
        gameEvents.emit("ui-tap", {});
        onChange(event.currentTarget.checked);
      }}
    />
  );
}

/** Keys that move a slider, as opposed to keys that merely pass through it. */
const ADJUST_KEYS = new Set(["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Home", "End", "PageUp", "PageDown"]);

interface SliderProps {
  /** 0..1 */
  value: number;
  onChange: (value: number) => void;
  /** Called when the player lets go, to play a sample at the new level. */
  onCommit?: () => void;
  label: string;
  disabled?: boolean;
}

/** A volume slider: the browser's own range input with our colours. */
export function Slider({ value, onChange, onCommit, label, disabled }: SliderProps) {
  const percent = Math.round(value * 100);
  return (
    <input
      type="range"
      className="slider"
      min={0}
      max={100}
      step={5}
      value={percent}
      disabled={disabled}
      aria-label={label}
      aria-valuetext={`${percent} percent`}
      // The filled part of the track follows the value in every browser.
      style={{ "--slider-progress": `${percent}%` } as CSSProperties}
      onChange={(event) => onChange(Number(event.currentTarget.value) / 100)}
      onPointerUp={onCommit}
      onKeyUp={(event) => {
        if (ADJUST_KEYS.has(event.key)) onCommit?.();
      }}
    />
  );
}

interface SegmentedProps<T extends string> {
  legend: string;
  value: T;
  options: readonly { value: T; label: string }[];
  onChange: (value: T) => void;
  className?: string;
}

/** A row of choices where exactly one is picked: radio buttons underneath. */
export function Segmented<T extends string>({ legend, value, options, onChange, className }: SegmentedProps<T>) {
  const name = useId();
  return (
    <fieldset className={cx("segmented", className)}>
      <legend className="sr-only">{legend}</legend>
      {options.map((option) => (
        <label key={option.value} className="segmented__option">
          <input
            type="radio"
            name={name}
            value={option.value}
            checked={option.value === value}
            onChange={() => {
              gameEvents.emit("ui-tap", {});
              onChange(option.value);
            }}
          />
          <span>{option.label}</span>
        </label>
      ))}
    </fieldset>
  );
}

/** A key on the keyboard, for the how-to-play hints. */
export function Key({ children, wide }: { children: ReactNode; wide?: boolean }) {
  return <kbd className={cx("kbd", wide && "kbd--wide")}>{children}</kbd>;
}
