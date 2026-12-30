"use client";

import { useEffect, useId, useRef, useState, type CSSProperties, type PointerEvent, type ReactNode } from "react";
import { voice } from "@/game/audio/voice";
import { GUEST_WORLDS, TO_BRING_HOME } from "@/game/chapter/cast";
import { GLIDERS_FIRST, lockedLine, lockedNote } from "@/game/logic/narration";
import { BADGES, computeXp, earnedBadges, hasStarted, homeSoFar, isChapterOpen, isWorldOpen, levelProgress, starsToOpen, type BadgeId } from "@/game/logic/progression";
import { BOOK_PAGES, clueOf, clueWords, hasNews, pageAfter, pageToOpenAt, stickersOn, type BookPage } from "@/game/logic/stickerBook";
import { gameEvents } from "@/game/state/events";
import { useGameStore } from "@/game/state/gameStore";
import { useProgressStore, useWorld } from "@/game/state/progressStore";
import { useSettingsStore } from "@/game/state/settingsStore";
import { getWorld } from "@/game/world/worlds";
import { BadgeSticker, StarSticker, WorldSticker } from "../art/Stickers";
import { useCanSpeak } from "../hooks/useCanSpeak";
import { useLessMotion } from "../hooks/useLessMotion";
import { LevelRing } from "../kit/Bits";
import { Button } from "../kit/Button";
import { Icon } from "../kit/Icon";
import { createPace, createSwipe, turnOf, type Turn } from "../storybook/turning";
import { IslandClues } from "./Clues";
import { PageStrip } from "./PageStrip";
import { pageLook } from "./pageLook";
import { Ring } from "./Ring";
import { StickerSpot } from "./StickerSpot";

/** A page takes so long to turn, and no other is turned in that time: as in the storybook. */
const TURN_MS = 320;
/** How far an arrow key moves the page, and how much of it is still seen after a whole page. */
const STEP = { lines: 96, stays: 56 } as const;

/** What has just been touched, and what is said of it. */
interface Said {
  picture: ReactNode;
  title?: string;
  line: string;
}

/** Milo's level, at the front of the book. */
function LevelCard() {
  const progress = useProgressStore((state) => state.progress);
  const { level, title, fraction, current, needed } = levelProgress(computeXp(progress));
  return (
    <div className="level-card">
      <LevelRing level={level} fraction={fraction} className="level-ring--big" />
      <div className="level-card__words">
        <p className="level-card__title">{title}</p>
        <p className="level-card__sub">
          Level {level}
          {needed === null ? ", the very top!" : null}
        </p>
      </div>
      <div className="meter" role="img" aria-label={needed === null ? "Top level reached" : `${current} of ${needed} points to the next level`}>
        <span style={{ inlineSize: `${Math.round(fraction * 100)}%` }} />
      </div>
    </div>
  );
}

/** Who has been fetched to the party: the picture of every island, in colour once its friends are there. */
function AtTheParty() {
  const progress = useProgressStore((state) => state.progress);
  const { home } = progress.chapter;
  return (
    <section>
      <h3 className="stickerbook__heading">
        At the party: {homeSoFar(progress)} of {TO_BRING_HOME}
      </h3>
      <ul className="stickerbook__guests">
        {GUEST_WORLDS.map((world) => (
          <li key={world} data-home={home.includes(world) || undefined}>
            <WorldSticker world={world} />
            <span className="sr-only">
              {getWorld(world).name}
              {home.includes(world) ? ", everybody is here" : ", still to come"}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** The open sticker book: one page with its stickers, and the pictures of all the others over it. */
export function StickerPages({ titleId }: { titleId: string }) {
  const book = useRef<HTMLDivElement>(null);
  const id = useId();
  const progress = useProgressStore((state) => state.progress);
  const news = useProgressStore((state) => state.news);
  const lookAtStickers = useProgressStore((state) => state.lookAtStickers);
  const touchSticker = useProgressStore((state) => state.touchSticker);
  const everythingOpen = useSettingsStore((state) => state.openWorlds);
  const wantsVoice = useSettingsStore((state) => state.voice);
  const inChapter = useGameStore((state) => state.chapter !== null);
  const here = useWorld();
  const canSpeak = useCanSpeak();
  const still = useLessMotion();

  const [page, setPage] = useState<BookPage>(() => pageToOpenAt(news, inChapter ? "rescue" : here.id));
  const [turned, setTurned] = useState<Turn | undefined>();
  const [said, setSaid] = useState<Said | null>(null);
  const [touched, setTouched] = useState<{ id: BadgeId; times: number } | null>(null);

  useEffect(() => lookAtStickers(page), [page, lookAtStickers]);
  // Nothing goes on being said of a page that is no longer there.
  useEffect(() => () => voice.stop(), []);

  const earned = new Set(earnedBadges(progress));
  const stickers = stickersOn(page);
  const have = stickers.filter((one) => earned.has(one)).length;
  const world = page === "milo" || page === "rescue" ? null : getWorld(page);
  const look = pageLook(page);
  const glowing = hasNews(news, page);
  const begun = isChapterOpen(progress, everythingOpen) || homeSoFar(progress) > 0 || progress.chapter.field.pictures > 0;
  const isOpen = (one: BookPage) => one === "milo" || (one === "rescue" ? begun : one === here.id || isWorldOpen(progress, one, everythingOpen) || hasStarted(progress, one));
  const open = isOpen(page);

  const say = (now: Said) => {
    setSaid(now);
    voice.speak(now.title ? `${now.title}! ${now.line}` : now.line);
  };
  const touch = (sticker: BadgeId) => {
    const own = earned.has(sticker);
    setTouched((last) => ({ id: sticker, times: last?.id === sticker ? last.times + 1 : 1 }));
    touchSticker(sticker);
    say({
      picture: <BadgeSticker id={sticker} earned={own} />,
      title: BADGES[sticker].title,
      line: own ? BADGES[sticker].description : clueWords(clueOf(sticker, progress)),
    });
  };
  /** What stands on the plate until something is touched. */
  const invites = !open ? (world ? lockedNote(starsToOpen(progress, world.id)) : GLIDERS_FIRST) : world && have === stickers.length ? "Hooray! This page is full!" : "Touch a sticker!";
  const tellOfPage = () => {
    const count = `${have} of ${stickers.length} stickers.`;
    const lock = open ? "" : ` ${world ? lockedLine(world.id, starsToOpen(progress, world.id)) : `${GLIDERS_FIRST}, and the Big Rescue opens!`}`;
    say({ picture: <span className="badge" style={{ backgroundColor: look.tone }}>{look.picture}</span>, title: look.name, line: `${count}${lock}` });
  };

  /** When the button or the key was pressed that the book is just answering to. */
  const made = useRef(0);
  const [pace] = useState(createPace);
  /** Where the keyboard is to go once the page is there: what it was on is gone with the page before. */
  const goesTo = useRef<string | null>(null);
  useEffect(() => {
    if (goesTo.current) book.current?.querySelector<HTMLElement>(goesTo.current)?.focus({ preventScroll: true });
    goesTo.current = null;
  }, [page]);

  const goTo = (next: BookPage, how: Turn) => {
    if (next === page || !pace({ made: made.current, heard: performance.now() }, TURN_MS)) return;
    gameEvents.emit("story-turn", {});
    voice.stop();
    const from = document.activeElement;
    if (from?.closest(".stickerbook__strip")) goesTo.current = "[aria-selected=true]";
    else if (from?.closest(".stickerbook__page")) goesTo.current = ".stickerbook__page";
    setTurned(how);
    setSaid(null);
    setTouched(null);
    setPage(next);
  };
  const turn = (how: Turn) => goTo(pageAfter(page, how), how);
  const choose = (next: BookPage) => goTo(next, BOOK_PAGES.indexOf(next) < BOOK_PAGES.indexOf(page) ? "previous" : "next");

  const [swipe] = useState(createSwipe);
  /** The finger that has just turned a page does not also press what it was lifted from. */
  const swiped = useRef(false);
  const onPointerDown = ({ pointerType, pointerId, clientX, clientY }: PointerEvent) => {
    swiped.current = false;
    if (pointerType !== "mouse") swipe.down(pointerId, clientX, clientY);
  };
  const onPointerUp = ({ pointerId, clientX, clientY, timeStamp }: PointerEvent) => {
    const how = swipe.up(pointerId, clientX, clientY);
    if (!how) return;
    swiped.current = true;
    made.current = timeStamp;
    turn(how);
  };

  useEffect(() => {
    // Heard before the game hears them, for which the same keys are Milo's.
    const onKeyDown = (event: KeyboardEvent) => {
      const how = turnOf(event);
      if (!how) return;
      event.preventDefault();
      event.stopPropagation();
      made.current = event.timeStamp;
      if (how === "next" || how === "previous") {
        if (!event.repeat) turn(how);
        return;
      }
      const paper = book.current?.querySelector(".stickerbook__page");
      if (!paper) return;
      const far = how.startsWith("far") ? paper.clientHeight - STEP.stays : STEP.lines;
      paper.scrollBy({ top: how.endsWith("up") ? -far : far, behavior: still ? "auto" : "smooth" });
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  });

  const tabId = (one: BookPage) => `${id}-${one}`;
  const count = `${have} of ${stickers.length}`;

  return (
    <div
      ref={book}
      className="stickerbook"
      data-turned={turned}
      style={{ "--tone": look.tone } as CSSProperties}
      onClickCapture={({ timeStamp }) => {
        made.current = timeStamp;
      }}
      onKeyDownCapture={({ timeStamp }) => {
        made.current = timeStamp;
      }}
    >
      <h1 id={titleId} className="sr-only">
        Milo&rsquo;s sticker book
      </h1>
      <div className="stickerbook__spread">
        <PageStrip page={page} isOpen={isOpen} hasNew={(one) => hasNews(news, one) !== null} onChoose={choose} tabId={tabId} />

        <div
          className="stickerbook__paper"
          onPointerDown={onPointerDown}
          onPointerUp={onPointerUp}
          onPointerCancel={() => swipe.cancel()}
          onClickCapture={(event) => {
            // A key that presses a button is nobody's finger.
            if (!swiped.current || event.detail === 0) return;
            swiped.current = false;
            event.preventDefault();
            event.stopPropagation();
          }}
        >
          <Button key={page} bare className="stickerbook__head" data-closed={!open || undefined} onClick={tellOfPage}>
            <span className="stickerbook__picture">
              <span className="stickerbook__view">{look.picture}</span>
              {page === "milo" ? null : <Ring current={have} total={stickers.length} />}
            </span>
            <span className="stickerbook__title">
              <span className="stickerbook__name">{look.name}</span>
              <span className="stickerbook__counts">
                <span>{page === "milo" ? `${earned.size} ${earned.size === 1 ? "sticker" : "stickers"}` : count}</span>
                {world && open && (
                  <span className="stickerbook__stars">
                    <StarSticker />
                    <span className="sr-only">Stars: </span>
                    {progress[world.id].stars.length} / {world.stars.length}
                  </span>
                )}
              </span>
            </span>
          </Button>

          <div key={`${page}-page`} role="tabpanel" aria-label={`${look.name}, ${count} stickers`} tabIndex={-1} className="stickerbook__page">
            {page === "milo" && <LevelCard />}
            <ul className="stickerbook__stickers" data-few={stickers.length < 7 || undefined}>
              {stickers.map((one) => (
                <StickerSpot
                  key={one}
                  id={one}
                  earned={earned.has(one)}
                  clue={clueOf(one, progress)}
                  fresh={one === glowing}
                  touches={touched?.id === one ? touched.times : 0}
                  onTouch={touch}
                />
              ))}
            </ul>
            {page === "rescue" && open && <AtTheParty />}
            {world && open && <IslandClues world={world} progress={progress} aloud={wantsVoice && canSpeak} onSay={(picture, line) => say({ picture, line })} />}
          </div>

          <div className="stickerbook__said" role="status" data-touched={said ? "" : undefined}>
            {said ? (
              <>
                {said.picture}
                <p>
                  {said.title && <b>{said.title}</b>}
                  <span>{said.line}</span>
                </p>
              </>
            ) : (
              <p>
                {!open && <Icon name="lock" />}
                <span>{invites}</span>
              </p>
            )}
          </div>
        </div>

        <Button round tone="sun" className="stickerbook__turn stickerbook__turn--back" aria-label="Page before" onClick={() => turn("previous")}>
          <Icon name="back" />
        </Button>
        <Button round tone="sun" className="stickerbook__turn stickerbook__turn--next" aria-label="Next page" data-autofocus="" onClick={() => turn("next")}>
          <Icon name="next" />
        </Button>
      </div>

      <form method="dialog" className="stickerbook__close">
        <Button type="submit" round tone="cloud" aria-label="Close the book">
          <Icon name="close" />
        </Button>
      </form>
      <p className="sr-only" role="status">
        {`Page ${BOOK_PAGES.indexOf(page) + 1} of ${BOOK_PAGES.length}: ${look.name}, ${count} stickers`}
      </p>
    </div>
  );
}
