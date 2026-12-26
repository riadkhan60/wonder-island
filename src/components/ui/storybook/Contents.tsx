"use client";

import { useEffect, useId, useRef, type KeyboardEvent } from "react";
import { pagesOf } from "@/game/storybook/pages";
import { WORLD_IDS, type WorldId } from "@/game/world/types";
import { getWorld } from "@/game/world/worlds";
import { WorldSticker } from "../art/Stickers";
import { Button } from "../kit/Button";
import { Ribbon } from "./Ribbon";
import { StoryFace } from "./StoryFace";
import { tabAfter } from "./turning";

interface ContentsProps {
  island: WorldId;
  onIsland: (island: WorldId) => void;
  /** Whose page the book is open at. */
  who: string;
  /** Whose stories have been read. */
  read: readonly string[];
  onChoose: (who: string) => void;
}

/** Everybody in the book, island by island: a row of islands, and all who live on the one that is chosen. */
export function Contents({ island, onIsland, who, read, onChoose }: ContentsProps) {
  const row = useRef<HTMLDivElement>(null);
  const id = useId();
  const tab = (world: WorldId) => `${id}-${world}`;

  // However an island is chosen, its picture is in view.
  useEffect(() => {
    row.current?.querySelector("[aria-selected=true]")?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [island]);

  // The keyboard goes on from the island where the book was open.
  useEffect(() => {
    row.current?.querySelector<HTMLElement>("[aria-selected=true]")?.focus({ preventScroll: true });
  }, []);

  const onKeyDown = (event: KeyboardEvent) => {
    const next = tabAfter(event.key, WORLD_IDS.indexOf(island), WORLD_IDS.length);
    if (next === null || event.altKey || event.ctrlKey || event.metaKey) return;
    event.preventDefault();
    onIsland(WORLD_IDS[next]);
    document.getElementById(tab(WORLD_IDS[next]))?.focus({ preventScroll: true });
  };

  return (
    <div className="story__contents">
      <div ref={row} role="tablist" aria-label="Islands" className="story__islands" onKeyDown={onKeyDown}>
        {WORLD_IDS.map((world) => (
          <Button key={world} bare id={tab(world)} role="tab" aria-selected={world === island} tabIndex={world === island ? 0 : -1} className="story__island" onClick={() => onIsland(world)}>
            <WorldSticker world={world} />
            <span className="sr-only">{getWorld(world).name}</span>
          </Button>
        ))}
      </div>
      <div key={island} role="tabpanel" aria-labelledby={tab(island)} className="story__everybody">
        <h2 className="story__isle">{getWorld(island).name}</h2>
        <ul className="story__crowd">
          {pagesOf(island).map((page) => (
            <li key={page.who}>
              <Button bare className="story__who" aria-current={page.who === who ? "page" : undefined} onClick={() => onChoose(page.who)}>
                <StoryFace who={page.who} />
                <span className="story__called">{page.name}</span>
                <span className="story__kind">{page.kind}</span>
                {read.includes(page.who) && <Ribbon />}
              </Button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
