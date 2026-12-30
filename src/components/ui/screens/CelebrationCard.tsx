"use client";

import { useId, type CSSProperties, type MouseEvent } from "react";
import { BADGES } from "@/game/logic/progression";
import { useGameStore, type QueuedCelebration } from "@/game/state/gameStore";
import { BadgeSticker, FRIENDS_TONE, FriendsSticker, MiloAloftSticker, WorldSticker, worldTone } from "../art/Stickers";
import { LevelRing } from "../kit/Bits";
import { Button } from "../kit/Button";
import { Icon } from "../kit/Icon";
import { Modal } from "../kit/Modal";
import { flyIntoBook } from "../kit/flying";
import { useArmed } from "../kit/useArmed";

const CONFETTI_TONES = ["#ff6b6b", "#ffd43b", "#5fd068", "#4dabf7", "#9d7bff", "#f783ac"] as const;

/** Paper pieces, scattered the same way every time (no dice needed for a party). */
const CONFETTI = Array.from({ length: 18 }, (_, i) => ({
  left: (i * 37 + 11) % 100,
  delay: (i % 6) * 0.07,
  turn: (i * 73) % 360,
  tone: CONFETTI_TONES[i % CONFETTI_TONES.length],
}));

/**
 * The reward card: a new sticker, a new level, a world finished, or a new
 * world to fly to. It waits for the child for as long as they like.
 */
export function CelebrationCard({ celebration }: { celebration: QueuedCelebration }) {
  const dismissCelebration = useGameStore((state) => state.dismissCelebration);
  const takeOff = useGameStore((state) => state.takeOff);
  const titleId = useId();
  // A child mid-tap should not wave the card away before seeing it.
  const armed = useArmed();
  const { kind, level, world } = celebration;
  // Stickers earned by the same deed, beyond what is already in the spotlight: a finished world shows its champion's sticker there.
  const badges = kind === "badge" ? celebration.badges.slice(1) : celebration.badges.filter((id) => kind !== "world-complete" || id !== `${world}-champion`);

  const onClose = (choice: string, leaving?: HTMLElement | null) => {
    dismissCelebration();
    if (choice === "fly" && world) takeOff(world);
    else flyIntoBook(leaving);
  };
  const holdUntilArmed = (event: MouseEvent<HTMLButtonElement>) => {
    if (!armed()) event.preventDefault();
  };

  return (
    <Modal titleId={titleId} className="sheet--party" canDismiss={armed} onClose={onClose}>
      <div className="confetti" aria-hidden="true">
        {CONFETTI.map((piece, i) => (
          <i
            key={i}
            style={
              {
                "--left": `${piece.left}%`,
                "--delay": `${piece.delay}s`,
                "--turn": `${piece.turn}deg`,
                backgroundColor: piece.tone,
              } as CSSProperties
            }
          />
        ))}
      </div>

      <div className="sheet__card party">
        <div className="party__prize">
          <span className="party__rays" aria-hidden="true" />
          {kind === "world-complete" && world ? (
            <span className="badge badge--hero" data-won="" style={{ backgroundColor: worldTone(world) }} aria-hidden="true">
              <WorldSticker world={world} />
            </span>
          ) : kind === "world-open" && world ? (
            <span className="party__isle">
              <span className="badge badge--hero" style={{ backgroundColor: worldTone(world) }} aria-hidden="true">
                <WorldSticker world={world} />
              </span>
              <MiloAloftSticker className="party__balloon" />
            </span>
          ) : kind === "chapter-open" ? (
            <span className="badge badge--hero" style={{ backgroundColor: FRIENDS_TONE }} aria-hidden="true">
              <FriendsSticker />
            </span>
          ) : kind === "level-up" && level ? (
            <LevelRing level={level.level} fraction={1} className="level-ring--hero" />
          ) : (
            celebration.badges[0] && <BadgeSticker id={celebration.badges[0]} won className="badge--hero" />
          )}
        </div>

        {/* Where the screen is low this part rolls, and the buttons stay. */}
        <div className="party__words sheet__body">
          <h1 id={titleId} className="sheet__title">
            {celebration.title}
          </h1>
          <p className="party__subtitle">{celebration.subtitle}</p>

          {badges.length > 0 && (
            <ul className="party__stickers" aria-label="New stickers">
              {badges.map((id) => (
                <li key={id}>
                  <BadgeSticker id={id} won />
                  {BADGES[id].title}
                </li>
              ))}
            </ul>
          )}
        </div>

        {kind === "world-open" && world ? (
          <form method="dialog" className="sheet__actions sheet__actions--pair">
            <Button type="submit" value="fly" tone="leaf" size="lg" data-autofocus onClick={holdUntilArmed}>
              <Icon name="balloon" />
              Fly there now
            </Button>
            <Button type="submit" value="stay" tone="cloud" onClick={holdUntilArmed}>
              <Icon name="play" />
              Keep playing here
            </Button>
          </form>
        ) : (
          <form method="dialog" className="sheet__actions">
            <Button type="submit" value="ok" tone="leaf" size="lg" data-autofocus onClick={holdUntilArmed}>
              <Icon name="play" />
              Keep playing
            </Button>
          </form>
        )}
      </div>
    </Modal>
  );
}
