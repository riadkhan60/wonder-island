"use client";

import { useEffect, useRef } from "react";
import { useGameStore } from "@/game/state/gameStore";
import { COIN_LOOK } from "../../canvas/worlds/harbour/palette";
import { CatchArt, CrateArt } from "../art/harbourArt";
import { Button } from "../kit/Button";
import { Icon } from "../kit/Icon";
import { DoGlyph } from "./DoGlyph";
import { chartSpot, type ChartView, type QuayButton, type QuayPad } from "./harbourPad";

/** What a button of the quay shows: a play coin, a picture, a crate more or less, an arrow, a number or its words. */
function Picture({ button }: { button: QuayButton }) {
  if (button.coin) {
    const { face, rim } = COIN_LOOK[button.coin];
    return (
      <svg viewBox="0 0 48 48" className="quay__art" aria-hidden="true" focusable="false">
        <circle cx="24" cy="24" r="22" fill={rim} />
        <circle cx="24" cy="24" r="17.5" fill={face} />
        <text x="24" y="33" textAnchor="middle" fontSize="25" fontWeight="700" fill="#24405f">
          {button.coin}
        </text>
      </svg>
    );
  }
  if (button.item || button.key === "in" || button.key === "out") {
    return (
      <svg viewBox="0 0 48 48" className="quay__art" aria-hidden="true" focusable="false">
        {button.item ? <CatchArt item={button.item} /> : <CrateArt more={button.key === "in"} />}
      </svg>
    );
  }
  if (button.icon) return <Icon name={button.icon} />;
  return (
    <>
      <DoGlyph word={button.label} />
      {button.label}
    </>
  );
}

/** Whether a button has its words written on it, and so takes the room they need. */
const inWords = (button: QuayButton) => !button.coin && !button.item && !button.icon && button.number === undefined && button.key !== "in" && button.key !== "out";

function QuayButtonView({ button }: { button: QuayButton }) {
  const answerActivity = useGameStore((state) => state.answerActivity);
  const pressActivity = useGameStore((state) => state.pressActivity);
  const { does } = button;
  const words = inWords(button);
  return (
    <Button
      size="xl"
      tone={words ? "leaf" : "cloud"}
      className={words ? "quay__do" : "quay__pick"}
      disabled={!button.ready}
      aria-label={words ? undefined : button.label}
      data-kind={button.coin ? "coin" : button.item ? "item" : button.number !== undefined ? "number" : button.key}
      data-hint={button.glow ? "" : undefined}
      data-picked={button.picked ? "" : undefined}
      onClick={() => ("answer" in does ? answerActivity(does.answer) : pressActivity(does.press))}
    >
      <Picture button={button} />
    </Button>
  );
}

/** The buttons of a game on Puffin Harbour's quay: what there is to pick from, and then what to do with it. */
export function QuayButtons({ pad }: { pad: QuayPad }) {
  return (
    <div className="quay">
      {[pad.picks, pad.acts].map((group, i) =>
        group.length > 0 ? (
          <div key={i} className="quay__row" data-many={group.length > 4 ? "" : undefined}>
            {group.map((button) => (
              <QuayButtonView key={button.key} button={button} />
            ))}
          </div>
        ) : null,
      )}
    </div>
  );
}

/**
 * Sylvie's chart in the corner, north at the top: its squares with their
 * letters along the bottom and their numbers up the side, and Milo's boat
 * where it is and turned the way it goes. The boat moves every frame, so it
 * is moved straight on the page rather than drawn again.
 */
export function SeaChart({ chart }: { chart: ChartView }) {
  const boat = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    let frame = 0;
    const move = () => {
      const game = useGameStore.getState().activity?.game;
      if (game?.id === "charting" && boat.current) {
        const { across, down } = chartSpot(game.state.boat);
        boat.current.style.setProperty("--across", across.toFixed(4));
        boat.current.style.setProperty("--down", down.toFixed(4));
        // A heading of nothing is south, down the chart, and it grows the way against the clock.
        boat.current.style.setProperty("--turn", `${(Math.PI - game.state.boat.yaw).toFixed(3)}rad`);
      }
      frame = requestAnimationFrame(move);
    };
    move();
    return () => cancelAnimationFrame(frame);
  }, []);
  return (
    <div className="chart" role="img" aria-label="Sylvie's chart, with north at the top">
      <span className="chart__north" aria-hidden="true">
        <Icon name="next" />N
      </span>
      <div className="chart__squares" aria-hidden="true">
        {chart.squares.map((square) => (
          <span key={square.name} data-look={square.look} data-from={square.from ? "" : undefined} />
        ))}
        <span ref={boat} className="chart__boat" />
      </div>
      <div className="chart__side" aria-hidden="true">
        {["4", "3", "2", "1"].map((n) => (
          <span key={n}>{n}</span>
        ))}
      </div>
      <div className="chart__foot" aria-hidden="true">
        {["A", "B", "C", "D"].map((letter) => (
          <span key={letter}>{letter}</span>
        ))}
      </div>
    </div>
  );
}
