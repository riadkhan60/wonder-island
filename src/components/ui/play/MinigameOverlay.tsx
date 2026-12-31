"use client";

import { useEffect, useRef } from "react";
import { MINIGAMES } from "@/game/logic/minigames";
import { worldOfPuzzle } from "@/game/logic/progression";
import { minigameWords, type MinigameWords, useGameStore } from "@/game/state/gameStore";
import { runtime } from "@/game/state/runtime";
import { useSettingsStore } from "@/game/state/settingsStore";
import type { WorldId } from "@/game/world/types";
import { PuzzleSticker, StarSticker } from "../art/Stickers";
import { useCanSpeak } from "../hooks/useCanSpeak";
import { useTouchMode } from "../hooks/useTouchMode";
import { KeyCard } from "../kit/Bits";
import { Button } from "../kit/Button";
import { Icon } from "../kit/Icon";
import { fitInTwo, Sentences, sentencesOf } from "../kit/Sentences";

/** On the button that ends a game: back to where the play mat lies. */
const WAY_BACK: Record<WorldId, string> = {
  forest: "Back to the forest",
  snow: "Back to the snow",
  beach: "Back to the beach",
  meadow: "Back to the meadow",
  valley: "Back to the valley",
  savanna: "Back to the savanna",
  jungle: "Back to the jungle",
  moon: "Back to the moon",
  reef: "Back to the reef",
  peaks: "Back to the mountain",
  canyon: "Back to the canyon",
  town: "Back to the building site",
  railway: "Back to the railway",
  harbour: "Back to the harbor",
  garden: "Back to the garden",
  city: "Back to the city",
  castle: "Back to the castle",
  funfair: "Back to the fair",
  airfield: "Back to the airfield",
};

/** The most letters of a line, and of a row of its sentences, in big letters: a longer one is set a little smaller on a phone, so that it still fits in two lines (see hud.css). */
const LONG_LINE = 40;
const LONG_ROW = 24;

function isLong(line: string): boolean {
  const sentences = sentencesOf(line);
  return line.length > LONG_LINE || (sentences.length > 1 && !fitInTwo(sentences, LONG_ROW));
}

/** What is said about a try, or the name of a piece: in one piece, so that it stands beside the star of a right answer however many lines it takes. */
export function Said({ tone, line }: Pick<MinigameWords, "tone" | "line">) {
  return (
    <span data-result={tone} data-long={isLong(line) ? "" : undefined}>
      {tone === "correct" && <StarSticker className="cheer__star" />}
      <bdi className="cheer__words">
        <Sentences line={line} />
      </bdi>
    </span>
  );
}

/** The mat with the keyboard alone (see matKeys.ts). */
const KEYS = [
  { keys: ["←", "→"], what: "Choose" },
  { keys: ["Space"], what: "Pick up, put down" },
  { keys: ["Esc"], what: "Let go" },
] as const;

/**
 * Words around the play mat: which game this is, how far along it is, the
 * name of a thing that was just picked up, a kind word after every try, and a
 * button for the next round. The plate says the task aloud again wherever it is
 * pressed, and the speaker on it shows that. There is no clock and no score to
 * lose; a child can try as often as they like.
 */
export function MinigameOverlay() {
  const session = useGameStore((state) => state.minigame);
  const nextRound = useGameStore((state) => state.nextRound);
  const hearTask = useGameStore((state) => state.hearTask);
  const voiceOn = useSettingsStore((state) => state.voice);
  const canSpeak = useCanSpeak();
  const touch = useTouchMode();
  const rootRef = useRef<HTMLDivElement>(null);
  const plateRef = useRef<HTMLElement>(null);
  const cheerRef = useRef<HTMLParagraphElement>(null);
  const open = session !== null;

  // Tell the camera how much of the screen these words cover, so it can fit the play mat between them.
  useEffect(() => {
    const root = rootRef.current;
    const plate = plateRef.current;
    const cheer = cheerRef.current;
    if (!open || !root || !plate || !cheer) return;
    const measure = () => {
      const height = root.clientHeight || 1;
      const style = getComputedStyle(root);
      // On short screens the kind words sit in a corner and leave the middle free (see hud.css).
      const cheerInTheMiddle = style.getPropertyValue("--cheer-in-the-middle").trim() !== "0";
      const cheerHeight = cheerInTheMiddle ? parseFloat(getComputedStyle(cheer).minHeight) || 0 : 0;
      runtime.stageInsets.top = (plate.offsetTop + plate.offsetHeight) / height;
      runtime.stageInsets.bottom = ((parseFloat(style.paddingBottom) || 0) + cheerHeight) / height;
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(root);
    observer.observe(plate);
    return () => observer.disconnect();
  }, [open]);

  if (!session) return null;
  const info = MINIGAMES[session.id];
  const roundDone = session.status !== "playing";
  const finished = session.status === "finished";
  const rounds = Array.from({ length: info.rounds }, (_, i) => i + 1);
  const words = minigameWords(session);

  return (
    <div ref={rootRef} className="minigame">
      <header ref={plateRef} className="plate" onClick={hearTask}>
        <div className="plate__title">
          <PuzzleSticker id={session.id} />
          <h2>{info.title}</h2>
          <ol className="plate__rounds" aria-label={`Round ${session.round} of ${info.rounds}`}>
            {rounds.map((round) => (
              <li
                key={round}
                data-state={round < session.round || (round === session.round && roundDone) ? "done" : round === session.round ? "now" : "todo"}
              >
                {round}
              </li>
            ))}
          </ol>
        </div>
        <div className="plate__task">
          {voiceOn && canSpeak && (
            // Its press goes on to the plate, which does the reading.
            <Button round tone="sun" className="plate__speaker" aria-label="Read it to me">
              <Icon name="sound" />
            </Button>
          )}
          <p className="plate__how">{info.instruction}</p>
        </div>
      </header>

      <div className="minigame__foot">
        <p ref={cheerRef} className="cheer" aria-live="polite">
          {words && (
            // The key replays the pop for every new line, even when the words repeat.
            <Said key={words.serial} tone={words.tone} line={words.line} />
          )}
        </p>
        {!touch && !roundDone && <KeyCard className="hints--mat" hints={KEYS} />}
        {/* First the pieces, the friend and Milo have their small party. */}
        {roundDone && !session.party && (
          <Button tone="leaf" size="lg" className="minigame__next" onClick={nextRound}>
            {finished ? WAY_BACK[worldOfPuzzle(session.id)] : "Next round"}
            <Icon name="next" />
          </Button>
        )}
      </div>
    </div>
  );
}
