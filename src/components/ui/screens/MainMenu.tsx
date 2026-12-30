"use client";

import type { CSSProperties } from "react";
import { welcomeLine } from "@/game/logic/narration";
import { computeXp, earnedBadges, levelProgress } from "@/game/logic/progression";
import { gameEvents } from "@/game/state/events";
import { useGameStore } from "@/game/state/gameStore";
import { hasSavedProgress, useProgressStore, useWorld } from "@/game/state/progressStore";
import { BalloonSticker, StarSticker, StorybookSticker } from "../art/Stickers";
import { useTouchMode } from "../hooks/useTouchMode";
import { KeyboardHints, LevelRing } from "../kit/Bits";
import { Button } from "../kit/Button";
import { Icon } from "../kit/Icon";

/** The colours of the rainbow bridge, one per letter of the name. */
const LETTER_TONES = ["#ff6b6b", "#ffa23f", "#ffd43b", "#5fd068", "#4dabf7", "#9d7bff", "#f783ac"] as const;

const LOGO = (() => {
  let index = 0;
  return ["Wonder", "Island"].map((word) => [...word].map((char) => ({ char, index: index++ })));
})();

/** The title screen, laid over a slow flight around the world Milo is in. */
export function MainMenu() {
  const play = useGameStore((state) => state.play);
  const openPanel = useGameStore((state) => state.openPanel);
  const progress = useProgressStore((state) => state.progress);
  const world = useWorld();
  const touch = useTouchMode();

  const returning = hasSavedProgress(progress);
  const level = levelProgress(computeXp(progress));
  const stickers = earnedBadges(progress).length;

  const start = () => {
    // Said aloud the very first time, for children who cannot read the screen yet.
    if (!returning) gameEvents.emit("say", { text: welcomeLine(world.id, progress) });
    play();
  };

  return (
    <div className="menu">
      <div className="menu__lockup">
        {/* The name takes the height left over above the buttons, so they always fit on the screen. */}
        <div className="menu__brand">
          <p className="logo">
            <span className="sr-only">Wonder Island</span>
            {LOGO.map((word, row) => (
              <span key={row} className="logo__word" aria-hidden="true">
                {word.map(({ char, index }) => (
                  <span
                    key={index}
                    className="logo__letter"
                    data-char={char}
                    style={{ "--i": index, "--tone": LETTER_TONES[index % LETTER_TONES.length] } as CSSProperties}
                  >
                    {char}
                  </span>
                ))}
              </span>
            ))}
          </p>
        </div>
        <p className="ribbon">{world.name}</p>

        <div className="menu__go">
          <Button tone="leaf" size="xl" className="menu__play" autoFocus={!touch} onClick={start}>
            <Icon name="play" />
            {returning ? (
              <>
                {/* On narrow short screens the two round buttons only fit beside the short word. */}
                <span className="menu__play-long">Keep playing</span>
                <span className="menu__play-short">Play</span>
              </>
            ) : (
              "Play"
            )}
          </Button>
          <Button tone="sky" className="menu__worlds" aria-label="Worlds" onClick={() => openPanel("worlds")}>
            <BalloonSticker />
            <span>Worlds</span>
          </Button>
          <Button tone="lilac" className="menu__stories" aria-label="Storybook" onClick={() => openPanel("storybook")}>
            <StorybookSticker />
            <span>Storybook</span>
          </Button>
        </div>

        {returning && (
          <ul className="menu__summary" aria-label="Your adventure so far">
            <li className="chip">
              <StarSticker />
              {progress[world.id].stars.length} / {world.stars.length}
              <span className="sr-only"> stars in {world.name}</span>
            </li>
            <li className="chip">
              <LevelRing level={level.level} fraction={level.fraction} />
              {level.title}
            </li>
            {stickers > 0 && (
              <li className="chip">
                <Icon name="book" />
                {stickers} {stickers === 1 ? "sticker" : "stickers"}
              </li>
            )}
          </ul>
        )}
      </div>

      <div className="menu__corner">
        <Button tone="cloud" className="menu__grownups" onClick={() => openPanel("grownups")}>
          <Icon name="family" />
          <span className="menu__grownups-label">Grown-ups</span>
        </Button>
        <Button round tone="cloud" aria-label="Settings" onClick={() => openPanel("settings")}>
          <Icon name="gear" />
        </Button>
      </div>

      {!touch && <KeyboardHints className="menu__hints" world={world.id} />}
    </div>
  );
}
