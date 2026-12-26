"use client";

import { useEffect, useRef, useState, useSyncExternalStore, type PointerEvent } from "react";
import { voice } from "@/game/audio/voice";
import { gameEvents } from "@/game/state/events";
import { useProgressStore } from "@/game/state/progressStore";
import { useSettingsStore } from "@/game/state/settingsStore";
import { PAGES, nextPage, pageOf, previousPage } from "@/game/storybook/pages";
import type { WorldId } from "@/game/world/types";
import { useCanSpeak } from "../hooks/useCanSpeak";
import { useLessMotion } from "../hooks/useLessMotion";
import { Button } from "../kit/Button";
import { Icon } from "../kit/Icon";
import { Contents } from "./Contents";
import { ReadAloud } from "./readAloud";
import { StoryPicture } from "./StoryPicture";
import { StoryWords } from "./StoryWords";
import { createPace, createSwipe, turnOf, type KeyTurn, type Turn } from "./turning";

/** Whoever reads for themselves has read a story when its page has been open for so long. */
const LOOKED_AT_MS = 8000;
/** A page takes so long to turn. */
const TURN_MS = 320;
/** How far the words move with an arrow key, and how much of them is still seen after a whole page of them. */
const STEP = { lines: 72, stays: 56 } as const;

/** The open book: a page, or the list of everybody laid over it. */
export function Storybook({ titleId }: { titleId: string }) {
  const book = useRef<HTMLDivElement>(null);
  const who = useProgressStore((state) => state.book.page) ?? PAGES[0].who;
  const read = useProgressStore((state) => state.book.read);
  const readStory = useProgressStore((state) => state.readStory);
  const openBookAt = useProgressStore((state) => state.openBookAt);
  const page = pageOf(who);

  /** At which island the list of everybody is open; null while the page is seen. */
  const [island, setIsland] = useState<WorldId | null>(null);
  const [turned, setTurned] = useState<Turn | undefined>();
  const [hellos, setHellos] = useState(0);
  const listed = island !== null;

  const [reader] = useState(() => new ReadAloud(voice, readStory));
  const { reading, piece } = useSyncExternalStore(reader.subscribe, reader.now, reader.now);
  const wantsVoice = useSettingsStore((state) => state.voice);
  const canSpeak = useCanSpeak();
  const still = useLessMotion();
  const readsAloud = wantsVoice && canSpeak;

  useEffect(() => {
    if (listed) reader.lookAway();
    else reader.open(page);
  }, [reader, page, listed]);
  useEffect(() => () => reader.close(), [reader]);

  useEffect(() => {
    if (listed) return;
    const timer = setTimeout(() => readStory(who), LOOKED_AT_MS);
    return () => clearTimeout(timer);
  }, [who, listed, readStory]);

  // The sentence that is being read stays in view.
  useEffect(() => {
    if (piece === null) return;
    book.current?.querySelector(`[data-piece="${piece}"]`)?.scrollIntoView({ block: "nearest", behavior: still ? "auto" : "smooth" });
  }, [piece, still]);

  /** Where the keyboard is to go once the page is there: the button that was pressed is gone with the page it was on. */
  const goesTo = useRef<string | null>("[data-first]");
  useEffect(() => {
    if (goesTo.current) book.current?.querySelector<HTMLElement>(goesTo.current)?.focus({ preventScroll: true });
    goesTo.current = null;
  }, [who, listed]);

  const [pace] = useState(() => createPace(TURN_MS));
  const open = (to: string, how: Turn) => {
    gameEvents.emit("story-turn", {});
    setTurned(how);
    setHellos(0);
    setIsland(null);
    openBookAt(to);
  };
  const turn = (how: Turn) => {
    if (pace(performance.now())) open((how === "next" ? nextPage : previousPage)(page).who, how);
  };
  const visit = (to: string) => {
    goesTo.current = ".story__name";
    open(to, pageOf(to).number < page.number ? "previous" : "next");
  };
  const list = () => {
    gameEvents.emit("story-turn", {});
    setIsland(page.world);
  };
  const hello = () => {
    setHellos((times) => times + 1);
    gameEvents.emit("story-hello", { who });
    if (!reading) voice.speak(page.says);
  };

  const [swipe] = useState(createSwipe);
  /** The finger that has just turned a page does not also press what it was lifted from. */
  const swiped = useRef(false);
  const onPointerDown = ({ pointerType, pointerId, clientX, clientY }: PointerEvent) => {
    swiped.current = false;
    if (pointerType !== "mouse") swipe.down(pointerId, clientX, clientY);
  };
  const onPointerUp = ({ pointerId, clientX, clientY }: PointerEvent) => {
    const how = swipe.up(pointerId, clientX, clientY);
    if (!how) return;
    swiped.current = true;
    turn(how);
  };

  const move = (how: Exclude<KeyTurn, Turn>) => {
    const words = [...(book.current?.querySelectorAll(".story__words, .story__profile, .story__tale") ?? [])].reverse().find((box) => box.scrollHeight > box.clientHeight + 1 && box.clientHeight > 0);
    if (!words) return;
    const far = how.startsWith("far") ? words.clientHeight - STEP.stays : STEP.lines;
    words.scrollBy({ top: how.endsWith("up") ? -far : far, behavior: still ? "auto" : "smooth" });
  };

  useEffect(() => {
    if (listed) return;
    // Heard before the game hears them, for which the same keys are Milo's.
    const onKeyDown = (event: KeyboardEvent) => {
      const how = turnOf(event);
      if (!how) return;
      event.preventDefault();
      event.stopPropagation();
      if (how !== "next" && how !== "previous") move(how);
      else if (!event.repeat) turn(how);
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  });

  return (
    <div ref={book} className="story" data-turned={turned}>
      <h1 id={titleId} className={listed ? "story__all" : "sr-only"}>
        Everybody&rsquo;s Storybook
      </h1>
      <Button round tone="cloud" className="story__list" aria-label={listed ? `Back to ${page.name}` : "Everybody"} onClick={listed ? () => setIsland(null) : list}>
        <Icon name={listed ? "back" : "everyone"} />
      </Button>

      <div
        className="story__spread"
        inert={listed}
        onPointerDown={onPointerDown}
        onPointerUp={onPointerUp}
        onPointerCancel={() => swipe.cancel()}
        onClickCapture={(event) => {
          if (!swiped.current) return;
          swiped.current = false;
          event.preventDefault();
          event.stopPropagation();
        }}
      >
        <StoryPicture page={page} hellos={hellos} onHello={hello} />
        <div key={who} className="story__words">
          <StoryWords page={page} piece={piece} read={read.includes(who)} hellos={hellos} onVisit={visit} />
        </div>
        <Button round tone="lilac" className="story__turn story__turn--back" aria-label="Page before" onClick={() => turn("previous")}>
          <Icon name="back" />
        </Button>
        {readsAloud && (
          <Button tone={reading ? "coral" : "sun"} className="story__read" data-first="" onClick={() => reader.press()}>
            <Icon name={reading ? "pause" : "talk"} />
            <span>{reading ? "Stop" : "Read to me"}</span>
          </Button>
        )}
        <Button round tone="lilac" className="story__turn story__turn--next" aria-label="Next page" data-first={readsAloud ? undefined : ""} onClick={() => turn("next")}>
          <Icon name="next" />
        </Button>
      </div>

      {listed && <Contents island={island} onIsland={setIsland} who={who} read={read} onChoose={visit} />}

      <form method="dialog" className="story__close">
        <Button type="submit" round tone="cloud" aria-label="Close the book">
          <Icon name="close" />
        </Button>
      </form>
      <p className="sr-only" role="status">
        {listed ? "" : `Page ${page.number}: ${page.fullName}`}
      </p>
    </div>
  );
}
