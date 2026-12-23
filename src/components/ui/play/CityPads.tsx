"use client";

/**
 * What Cogwheel City's games are played with on the screen: the buttons of
 * its five benches, along the bottom, and the hover racer's wheel, Back, Go
 * and Hop. What each button is and does is worked out in cityPad.ts.
 */
import { gameEvents } from "@/game/state/events";
import { useGameStore } from "@/game/state/gameStore";
import { ButtonPicture, LetsSign } from "../art/cityButtonArt";
import { useTouchMode } from "../hooks/useTouchMode";
import { cx } from "../kit/cx";
import { Key } from "../kit/Fields";
import { Icon, type IconName } from "../kit/Icon";
import type { CityButton, CityDoes, CityPad } from "./cityPad";
import { leverHandlers } from "./LeverPad";
import { SteerButton, useHold, type Push } from "./Steering";

/** Does what a button is for. What is held is not pressed: it pushes for as long as a finger is on it. */
export function act(does: CityDoes): void {
  const { answerActivity, tapActivity, pressActivity } = useGameStore.getState();
  if ("answer" in does) answerActivity(does.answer);
  else if ("tap" in does) tapActivity(does.tap);
  else if ("press" in does) pressActivity(does.press);
}

/**
 * What a button does with a finger, a mouse and the keyboard: its press
 * counts as the finger lands, as a lever's does. One that rests gives a
 * little all the same and answers with a soft tap; one that does something
 * has the game's own sound for it.
 */
export function pressHandlers({ ready }: Pick<CityButton, "ready">, send: () => void) {
  return leverHandlers({ press: "go", ready: true }, () => (ready ? send() : gameEvents.emit("ui-tap", {})));
}

/** The same for a button that turns something for as long as a finger is on it: `hold` turns it, once there is anything to turn. */
export function holdHandlers<H extends Pick<ReturnType<typeof useHold>, "onPointerDown">>({ ready }: Pick<CityButton, "ready">, hold: H): H {
  return {
    ...hold,
    onPointerDown(event: Parameters<H["onPointerDown"]>[0]) {
      if (!ready && !(event.pointerType === "mouse" && event.button !== 0)) gameEvents.emit("ui-tap", {});
      hold.onPointerDown(event);
    },
  };
}

/** What a button looks like, and what it is called. */
function useLook({ picture, word, label, key, glow, picked, down, out, ready, lets }: CityButton, className?: string) {
  const touch = useTouchMode();
  return {
    props: {
      type: "button" as const,
      className: cx("btn city-btn", className),
      "aria-label": label,
      "aria-disabled": ready ? undefined : true,
      "aria-pressed": down || undefined,
      "data-of": picture.of,
      "data-hint": glow ? "" : undefined,
      "data-picked": picked && !touch ? "" : undefined,
      "data-down": down ? "" : undefined,
      "data-out": out ? "" : undefined,
    },
    inside: (
      <>
        <ButtonPicture of={picture} />
        {/* A gear has its number on it already. */}
        {word !== null && picture.of !== "gear" && <span className="city-btn__word">{word}</span>}
        {lets !== null && (
          <span className="city-btn__lets" data-lets={lets ? "yes" : "no"}>
            <LetsSign lets={lets} />
          </span>
        )}
        {key !== null && !touch && <Key wide={key.length > 1}>{key}</Key>}
      </>
    ),
  };
}

/** A button that is pressed once for each time. */
function PressButton({ button, className }: { button: CityButton; className?: string }) {
  const { props, inside } = useLook(button, className);
  return (
    <button {...props} {...pressHandlers(button, () => act(button.does))}>
      {inside}
    </button>
  );
}

/** One that turns something for as long as a finger is on it. */
function TurnButton({ button, way }: { button: CityButton; way: "left" | "right" }) {
  const { props, inside } = useLook(button);
  const hold = useHold(way);
  return (
    <button {...props} {...holdHandlers(button, hold)}>
      {inside}
    </button>
  );
}

/** The places for the robots' cards, and how many times over the row is done, with a mark for each time that has begun. */
function OrdersRow({ row }: { row: NonNullable<CityPad["row"]> }) {
  const next = row.cards.indexOf(null);
  return (
    <ol className="city-pad__row" aria-label="Tock's row of cards">
      {row.cards.map((card, at) => (
        <li key={at} className="city-pad__place" data-next={at === next ? "" : undefined}>
          {card && <PressButton button={card} />}
        </li>
      ))}
      {row.times > 1 && (
        <li className="city-pad__times" aria-label={`${row.times} times over`}>
          ×{row.times}
          <span className="city-pad__marks" aria-hidden="true">
            {Array.from({ length: row.times }, (_, i) => (
              <span key={i} data-done={i < row.pass ? "" : undefined} />
            ))}
          </span>
        </li>
      )}
    </ol>
  );
}

/** The buttons of the five games that are played standing at a bench. */
export function CityButtons({ pad }: { pad: CityPad }) {
  const { row, picks, go } = pad;
  return (
    <div className="city-pad">
      {row && <OrdersRow row={row} />}
      {picks.length > 0 && (
        <div className="city-pad__picks" role="group" aria-label="To choose from" data-many={picks.length}>
          {picks.map((button) => ("hold" in button.does ? <TurnButton key={button.id} button={button} way={button.does.hold} /> : <PressButton key={button.id} button={button} />))}
        </div>
      )}
      {go && <PressButton button={go} className="city-pad__go" />}
    </div>
  );
}

/** What stands under the right thumb: the word on it, what it pushes, and its picture. Hop pushes what the jump key does. */
export const PEDALS: Readonly<Record<"back" | "go" | "hop", { word: string; push: Push; icon: IconName; className: string }>> = {
  back: { word: "Back", push: "back", icon: "next", className: "pedal pedal--brake" },
  go: { word: "Go", push: "up", icon: "next", className: "pedal pedal--go" },
  hop: { word: "Hop", push: "rise", icon: "jump", className: "btn--round hover-hop" },
};
export type HoverPedal = keyof typeof PEDALS;

function PedalButton({ pedal, glow, kept }: { pedal: HoverPedal; glow: boolean; kept?: boolean }) {
  const { word, push, icon, className } = PEDALS[pedal];
  const hold = useHold(push);
  return (
    <button type="button" className={`btn ${className}`} data-glow={glow ? "" : undefined} data-kept={kept ? "" : undefined} {...hold}>
      <Icon name={icon} />
      <span className="pedal__word">{word}</span>
    </button>
  );
}

/** The hover racer under two thumbs: the wheel on one side, and on the other Back and Go, with Hop over them, which stays pressed in while a press of it is kept for the canal. */
export function HoverPad({ glow, kept }: { glow?: HoverPedal; kept?: boolean }) {
  return (
    <div className="drives" data-kind="hover">
      <div className="drives__wheel" role="group" aria-label="Steering wheel">
        <SteerButton way="left" />
        <SteerButton way="right" />
      </div>
      <div className="drives__pedals" role="group" aria-label="Pedals">
        <PedalButton pedal="back" glow={glow === "back"} />
        <PedalButton pedal="go" glow={glow === "go"} />
      </div>
      <PedalButton pedal="hop" glow={glow === "hop"} kept={kept} />
    </div>
  );
}
