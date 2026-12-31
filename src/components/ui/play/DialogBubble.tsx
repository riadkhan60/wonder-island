"use client";

import { useEffect, useRef } from "react";
import { gameEvents } from "@/game/state/events";
import { useGameStore } from "@/game/state/gameStore";
import { runtime } from "@/game/state/runtime";
import { worldOfNpc } from "@/game/world/worlds";
import { Face } from "../art/Faces";
import { Button } from "../kit/Button";
import { Key } from "../kit/Fields";
import { Icon } from "../kit/Icon";
import { useReadAloud } from "../hooks/useCanSpeak";
import { useTouchMode } from "../hooks/useTouchMode";
import { talkPicture } from "./doPicture";
import { coveredByTalk } from "./talkCard";

/** A second tap this soon after the last one is taken for a slip of the finger. */
const DOUBLE_TAP_MS = 350;

/** What a friend is saying, with one big button to hear the next line, and a small one to hear this one again. The friend's face, their name and the words themselves do the same as that one. */
export function DialogBubble() {
  const dialog = useGameStore((state) => state.dialog);
  const advanceDialog = useGameStore((state) => state.advanceDialog);
  const touch = useTouchMode();
  const speaks = useReadAloud();
  const lastTap = useRef(0);
  const cardRef = useRef<HTMLElement>(null);
  const open = dialog !== null;

  // Tell the camera how much of the screen the card covers, so that it can show the two who talk above it.
  useEffect(() => {
    const card = cardRef.current;
    const screen = card?.offsetParent;
    if (!open || !card || !screen) return;
    const picture = card.querySelector<HTMLElement>(".bubble__face");
    const measure = () => {
      runtime.talkCard = coveredByTalk({ wide: screen.clientWidth, high: screen.clientHeight }, card.offsetTop, picture?.offsetTop ?? 0);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(screen);
    observer.observe(card);
    return () => observer.disconnect();
  }, [open]);

  if (!dialog) return null;
  const { script, index } = dialog;
  const friend = worldOfNpc(script.speaker).npc(script.speaker);
  const firstName = friend.name.split(" ")[0];
  const last = index === script.lines.length - 1;

  const next = () => {
    const now = performance.now();
    if (now - lastTap.current < DOUBLE_TAP_MS) return;
    lastTap.current = now;
    advanceDialog();
  };

  // The buttons do it for fingers and keys alike; the rest is there for small children, who press what they see.
  const again = speaks ? () => gameEvents.emit("say", { text: script.lines[index] }) : undefined;

  return (
    <section ref={cardRef} className="bubble" aria-label={`${friend.name} says`}>
      <div className="bubble__who" onClick={again}>
        <Face who={script.speaker} className="bubble__face" />
        <p className="bubble__name">{firstName}</p>
      </div>
      <p className="bubble__line" aria-live="polite" onClick={again}>
        {/* The key replays the little entrance for every new line. */}
        <span key={index}>{script.lines[index]}</span>
      </p>
      <div className="bubble__foot">
        {again && (
          <Button round tone="sun" className="bubble__again" aria-label="Read it to me" onClick={again}>
            <Icon name="sound" />
          </Button>
        )}
        <span className="pips" aria-hidden="true">
          {script.lines.map((_, i) => (
            <i key={i} data-on={i <= index || undefined} />
          ))}
        </span>
        <Button tone={last ? "leaf" : "sun"} size="lg" className="bubble__next" onClick={next}>
          {last && <Icon name={talkPicture(script.action)} />}
          {last ? (script.actionLabel ?? "OK") : "Next"}
          {!last && <Icon name="next" />}
          {!touch && <Key>E</Key>}
        </Button>
      </div>
    </section>
  );
}
