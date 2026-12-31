"use client";

import { useGameStore } from "@/game/state/gameStore";
import { useTouchMode } from "../hooks/useTouchMode";
import { Button } from "../kit/Button";
import { Key } from "../kit/Fields";
import { Icon } from "../kit/Icon";
import { DoGlyph } from "./DoGlyph";
import type { GardenPad, PadButton, Stepper } from "./gardenPad";
import { leverHandlers } from "./LeverPad";

/** One small round button of a stepper: less or more, or an arrow either way. */
function Step({ button, side, look }: { button: PadButton; side: "less" | "more"; look: Stepper["look"] }) {
  const pressActivity = useGameStore((state) => state.pressActivity);
  const touch = useTouchMode();
  return (
    <Button
      round
      tone={side === "less" ? "coral" : "sky"}
      className={`stepper__${side}`}
      aria-label={button.label}
      // Busy is not greyed out: the rows are only being counted, and a press does nothing for a moment.
      aria-disabled={!button.ready}
      data-look={look}
      data-hint={button.glow ? "" : undefined}
      onClick={() => pressActivity(button.press)}
    >
      <Icon name={look === "slide" ? "next" : side} />
      {!touch && <Key>{button.key}</Key>}
    </Button>
  );
}

/**
 * Griff's drum. It sounds as it is touched: waiting for the finger to lift
 * would put every beat late. So it is no `Button`, whose soft tap would come
 * as the finger lifts and be one beat too many.
 */
function Drum({ button }: { button: PadButton }) {
  const pressActivity = useGameStore((state) => state.pressActivity);
  const touch = useTouchMode();
  return (
    <button type="button" className="btn btn--leaf btn--xl garden-pad__go" aria-disabled={button.ready ? undefined : true} data-drum="" {...leverHandlers(button, pressActivity)}>
      <DoGlyph word={button.label} />
      {button.label}
      {!touch && <Key wide={button.key.length > 1}>{button.key}</Key>}
    </button>
  );
}

/**
 * The buttons of the garden's standing games, along the bottom of the screen:
 * what is changed, between a button for less and one for more, and beside it
 * the big button that plants, shines, cuts, serves or drums. With a keyboard
 * each says which key presses it too.
 */
export function GardenButtons({ pad }: { pad: GardenPad }) {
  const pressActivity = useGameStore((state) => state.pressActivity);
  const touch = useTouchMode();
  const { steppers, go } = pad;
  if (steppers.length === 0 && !go) return null;
  return (
    <div className="garden-pad" data-steppers={steppers.length}>
      {steppers.map((stepper) => (
        <div key={stepper.what} className="stepper" role="group" aria-label={stepper.what}>
          <Step button={stepper.less} side="less" look={stepper.look} />
          <span className="stepper__what">
            {stepper.value !== null && <output className="stepper__value">{stepper.value}</output>}
            {stepper.what}
          </span>
          <Step button={stepper.more} side="more" look={stepper.look} />
        </div>
      ))}
      {go?.atOnce && <Drum button={go} />}
      {go && !go.atOnce && (
        <Button tone="leaf" size="xl" className="garden-pad__go" aria-disabled={!go.ready} data-hint={go.glow ? "" : undefined} onClick={() => pressActivity(go.press)}>
          <DoGlyph word={go.label} />
          {go.label}
          {!touch && <Key wide={go.key.length > 1}>{go.key}</Key>}
        </Button>
      )}
    </div>
  );
}
