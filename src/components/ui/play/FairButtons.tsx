"use client";

import type { CSSProperties, ReactNode } from "react";
import { turnWords } from "@/game/logic/fairWords";
import { PEGS } from "@/game/logic/hoopToss";
import { gameEvents } from "@/game/state/events";
import { useGameStore } from "@/game/state/gameStore";
import { PEG_COLOURS } from "../../canvas/worlds/funfair/palette";
import { Face } from "../art/Faces";
import { coatOf, CratesInHold, LittleCloud, LittlePlane } from "../art/airfieldArt";
import { TileArt, TurnArt } from "../art/funfairArt";
import { useTouchMode } from "../hooks/useTouchMode";
import { cx } from "../kit/cx";
import { Key } from "../kit/Fields";
import { Icon } from "../kit/Icon";
import type { FairAct, FairDoes, FairLook, FairPad, FairPick, FairStepper } from "./funfairPad";
import { leverHandlers } from "./LeverPad";

/** What a press does: what the button stands for while the game takes it, and a soft tap while it does not. The game's own sound is the only other one. */
function send({ does, ready }: { does: FairDoes; ready: boolean }) {
  if (!ready) {
    gameEvents.emit("ui-tap", {});
    return;
  }
  const { pressActivity, tapActivity, answerActivity } = useGameStore.getState();
  if ("press" in does) pressActivity(does.press);
  else if ("tap" in does) tapActivity(does.tap);
  else answerActivity(does.answer);
}

/** What a button does with a finger, a mouse and the keyboard: like a machine's lever it counts as the finger lands. */
export const fairHandlers = (button: { does: FairDoes; ready: boolean }) => leverHandlers({ press: "go", ready: true }, () => send(button));

/** One button of the fair's games: plain, for its sound is the game's. */
function FairButton({ button, className, picked = false, style, children }: { button: FairPick | FairAct; className: string; picked?: boolean; style?: CSSProperties; children: ReactNode }) {
  const { does, glow, ready, name } = button;
  return (
    <button
      type="button"
      className={cx("btn", className)}
      style={style}
      aria-label={name}
      // Resting is not greyed out: it is only for a moment, while something rolls or flies.
      aria-disabled={ready ? undefined : true}
      data-press={"press" in does ? does.press : undefined}
      data-tap={"tap" in does ? does.tap : undefined}
      data-answer={"answer" in does ? does.answer : undefined}
      data-hint={glow ? "" : undefined}
      data-picked={picked ? "" : undefined}
      {...fairHandlers(button)}
    >
      {children}
    </button>
  );
}

/** What is drawn on something to pick: a peg's number in a hoop, a part of a turn, a friend, a number, a tile as it is turned, a plane with its number, or a hold with its number and what stands in it. */
function Look({ look }: { look: FairLook }) {
  switch (look.kind) {
    case "peg":
      return look.worth;
    case "number":
      return look.number;
    case "face":
      return <Face who={look.who} className="fair-pad__face" />;
    case "turn":
      return (
        <svg viewBox="0 0 48 48" aria-hidden="true" focusable="false">
          <TurnArt turn={look.turn} />
        </svg>
      );
    case "tile":
      return (
        <svg viewBox="0 0 48 48" aria-hidden="true" focusable="false">
          <TileArt kind={look.tile} turn={look.turn} across={look.across} />
        </svg>
      );
    case "plane":
      return (
        <>
          <svg viewBox="4 10 41 28" aria-hidden="true" focusable="false">
            {look.pilot ? <LittlePlane x={24} y={24} coat={coatOf(look.pilot)} /> : <LittleCloud x={24} y={26.5} />}
          </svg>
          <span>{look.number}</span>
        </>
      );
    case "hold":
      return (
        <>
          <svg viewBox="0 0 48 24" aria-hidden="true" focusable="false">
            <CratesInHold crates={look.crates} />
          </svg>
          <span>{look.step}</span>
        </>
      );
  }
}

function Pick({ pick }: { pick: FairPick }) {
  const { look } = pick;
  const style = look.kind === "peg" ? ({ "--peg": PEG_COLOURS[PEGS.findIndex((worth) => worth === look.worth)] } as CSSProperties) : undefined;
  return (
    <FairButton button={pick} className={cx("btn--cloud fair-pad__pick", `fair-pad__pick--${look.kind}`, pick.laid && "fair-pad__pick--laid")} picked={pick.picked} style={style}>
      <Look look={look} />
      {pick.laid && (
        <span className="fair-pad__laid">
          <Icon name="check" />
        </span>
      )}
    </FairButton>
  );
}

/** One of the two buttons of a stepper: less or more, or an arrow either way. */
function Step({ step, side, look }: { step: FairAct; side: "less" | "more"; look: FairStepper["look"] }) {
  const touch = useTouchMode();
  return (
    <FairButton button={step} className={cx("btn--round", side === "less" ? "btn--coral" : "btn--sky", `stepper__${side}`, look === "slide" && "fair-pad__slide")}>
      <Icon name={look === "slide" ? "next" : side} />
      {!touch && step.key && <Key>{step.key}</Key>}
    </FairButton>
  );
}

/** The big button that does it, or the one beside it that takes the last thing back: a picture with its word. */
function Act({ act, className }: { act: FairAct; className: string }) {
  const touch = useTouchMode();
  return (
    <FairButton button={act} className={cx("fair-pad__act", className)}>
      {act.icon && <Icon name={act.icon} />}
      <span>{act.word}</span>
      {!touch && act.key && <Key wide={act.key.length > 1}>{act.key}</Key>}
    </FairButton>
  );
}

/** What there is to pick from, by what it is, for a screen reader. */
const GROUPS: Readonly<Record<FairLook["kind"], string>> = { peg: "Pegs", turn: "Turns of the wheel", face: "Who is it?", number: "How many squares?", tile: "Tiles", plane: "Planes", hold: "Holds" };

/**
 * The buttons of the fair's games that are played standing, and of the two at
 * the airfield (see airfieldPad.ts): what there is to pick from, what is set between a button either way, and the big one that
 * does it; with the hoops' sum, or the turn to think of, beside them. Each
 * counts as the finger lands. With a keyboard they say which key does the same.
 */
export function FairButtons({ pad }: { pad: FairPad }) {
  const { turn, sum, before, picks, steppers, undo, go, half } = pad;
  return (
    <div className="fair-pad" data-picks={picks.length || undefined} data-look={picks[0]?.look.kind} data-steppers={steppers.length || undefined} data-half={half}>
      {(turn || sum !== null) && (
        <div className="fair-pad__note">
          {turn && (
            <svg className="fair-pad__turn" viewBox="0 0 48 48" role="img" aria-label={turnWords(turn)} focusable="false">
              <TurnArt turn={turn} />
            </svg>
          )}
          {before && <span className="fair-pad__before">First: {before}</span>}
          {sum !== null && <output className="fair-pad__sum">{`So far: ${sum}`}</output>}
        </div>
      )}
      {undo && <Act act={undo} className="btn--sky fair-pad__undo" />}
      {steppers.map((stepper) => (
        <div key={stepper.what} className="stepper" role="group" aria-label={stepper.what}>
          <Step step={stepper.less} side="less" look={stepper.look} />
          <span className="stepper__what">
            {stepper.value !== null && <output className="stepper__value">{stepper.value}</output>}
            {stepper.what}
          </span>
          <Step step={stepper.more} side="more" look={stepper.look} />
        </div>
      ))}
      {picks.length > 0 && (
        <div className="fair-pad__picks" role="group" aria-label={GROUPS[picks[0].look.kind]}>
          {picks.map((pick) => (
            <Pick key={pick.key} pick={pick} />
          ))}
        </div>
      )}
      {go && <Act act={go} className="btn--leaf fair-pad__go" />}
    </div>
  );
}
