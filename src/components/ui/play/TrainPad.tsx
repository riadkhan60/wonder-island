"use client";

/**
 * The railway's big buttons. In the cab: Go and Brake under the right thumb,
 * the whistle under the left and, between the games, the lever for the points
 * beside it. Beside the line: the buttons that are pressed to couple, pick,
 * turn, lay and send. The cab's push the same input the keys push, for as
 * long as a thumb is on them.
 */
import { pointsShown } from "@/game/logic/railwaySite";
import { useGameStore } from "@/game/state/gameStore";
import { Button } from "../kit/Button";
import { cx } from "../kit/cx";
import { Icon } from "../kit/Icon";
import type { LeverKind, PressButton, PressPad as Pad } from "./railwayPad";
import { useHold, type Push } from "./Steering";

/** Each lever: what it pushes, the word on it and its name. The whistle's cord is the jump key's. */
const LEVERS: Record<LeverKind, { push: Push; word: string | null; name: string }> = {
  go: { push: "up", word: "Go", name: "Go" },
  brake: { push: "down", word: "Brake", name: "Brake, then back up" },
  whistle: { push: "brake", word: "Whistle", name: "Whistle" },
  left: { push: "left", word: null, name: "Take the track on the left" },
  right: { push: "right", word: null, name: "Take the track on the right" },
};

/** A whistle with its breath of steam. */
function WhistleGlyph() {
  return (
    <svg className="icon" viewBox="0 0 32 32" aria-hidden="true" focusable="false">
      <circle cx="12" cy="19.5" r="7.5" fill="currentColor" />
      <path d="M12 12h16.5v5.5H18Z" fill="currentColor" stroke="currentColor" strokeWidth={1.6} strokeLinejoin="round" />
      <circle cx="12" cy="19.5" r="2.7" fill="var(--icon-cut, #fff)" />
      <path d="M12 8.2V3.6M6.6 9.6 3.8 6M17.4 9.6 20.2 6" fill="none" stroke="currentColor" strokeWidth={2.6} strokeLinecap="round" />
    </svg>
  );
}

function Lever({ kind, glow = false, set }: { kind: LeverKind; glow?: boolean; set?: boolean }) {
  const { push, word, name } = LEVERS[kind];
  const hold = useHold(push);
  const pedal = kind === "go" || kind === "brake";
  return (
    <button
      type="button"
      className={cx("btn", pedal ? `pedal pedal--${kind}` : kind === "whistle" ? "btn--round steer steer--whistle" : `btn--round steer steer--${kind}`)}
      aria-label={name === word ? undefined : name}
      aria-pressed={set}
      data-glow={glow ? "" : undefined}
      {...hold}
    >
      {kind === "whistle" ? <WhistleGlyph /> : <Icon name="next" />}
      {word && <span className={pedal ? "pedal__word" : "steer__word"}>{word}</span>}
    </button>
  );
}

/** Left and right for the points: the one the points ahead are set to is lit, as their arrow on the track is. */
function PointsLever() {
  const set = useGameStore((state) => (state.drive?.engine ? (pointsShown(state.drive.engine)?.lever ?? 0) : 0));
  return (
    <div className="drives__points">
      <Lever kind="left" set={set === -1} />
      <Lever kind="right" set={set === 1} />
    </div>
  );
}

/** The cab's levers under two thumbs. The points' lever is there only while there are points to choose: between the games. */
export function TrainPad({ points = false, glow = null }: { points?: boolean; glow?: LeverKind | null }) {
  return (
    <div className="drives drives--train" data-points={points ? "" : undefined}>
      <div className="drives__wheel" role="group" aria-label="Whistle and points">
        <Lever kind="whistle" glow={glow === "whistle"} />
        {points && <PointsLever />}
      </div>
      <div className="drives__pedals" role="group" aria-label="Go and brake">
        <Lever kind="brake" glow={glow === "brake"} />
        <Lever kind="go" glow={glow === "go"} />
      </div>
    </div>
  );
}

function Press({ button, ready, big = false }: { button: PressButton; ready: boolean; big?: boolean }) {
  const pressActivity = useGameStore((state) => state.pressActivity);
  return (
    <Button
      tone={button.tone}
      size="xl"
      className={cx("presses__one", big && "presses__go")}
      aria-label={button.text === button.name ? undefined : button.name}
      aria-disabled={ready ? undefined : true}
      data-hint={button.glow ? "" : undefined}
      onClick={() => {
        if (ready) pressActivity(button.press);
      }}
    >
      {button.icon && (
        <span className="presses__way" style={{ rotate: `${button.turn * 90}deg` }}>
          <Icon name={button.icon} />
        </span>
      )}
      {button.text}
    </Button>
  );
}

/** The buttons of a game played beside the line: what changes something on either side, and "I am ready" between them. */
export function PressButtons({ pad }: { pad: Pad }) {
  return (
    <div className="presses" data-groups={pad.groups.length} data-waiting={pad.ready ? undefined : ""}>
      {pad.groups.map((group, i) => (
        <div key={i} className="presses__group" role="group" aria-label={group.caption ?? undefined}>
          {group.caption && <span className="presses__caption">{group.caption}</span>}
          <div className="presses__row">
            {group.buttons.map((button) => (
              <Press key={button.press} button={button} ready={pad.ready} />
            ))}
          </div>
        </div>
      ))}
      <Press button={pad.go} ready={pad.ready} big />
    </div>
  );
}
