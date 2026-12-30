"use client";

import { useEffect, useRef, type CSSProperties, type KeyboardEvent } from "react";
import { BOOK_PAGES, type BookPage } from "@/game/logic/stickerBook";
import { Button } from "../kit/Button";
import { pageLook } from "./pageLook";

interface PageStripProps {
  page: BookPage;
  /** Whether somebody can go there yet. */
  isOpen: (page: BookPage) => boolean;
  /** Whether a new sticker waits there. */
  hasNew: (page: BookPage) => boolean;
  onChoose: (page: BookPage) => void;
  tabId: (page: BookPage) => string;
}

/** A small picture for every page of the book, to jump there. A place nobody can go to yet is grey, and can be looked at all the same. */
export function PageStrip({ page, isOpen, hasNew, onChoose, tabId }: PageStripProps) {
  const row = useRef<HTMLDivElement>(null);

  // However a page is turned to, its picture is in view, and so are those beside it.
  useEffect(() => {
    row.current?.querySelector("[aria-selected=true]")?.scrollIntoView({ block: "nearest", inline: "center" });
  }, [page]);

  // The arrow keys turn the page, wherever the keyboard is: see `StickerPages`.
  const onKeyDown = (event: KeyboardEvent) => {
    if ((event.key !== "Home" && event.key !== "End") || event.altKey || event.ctrlKey || event.metaKey) return;
    event.preventDefault();
    onChoose(BOOK_PAGES[event.key === "Home" ? 0 : BOOK_PAGES.length - 1]);
  };

  return (
    <div ref={row} role="tablist" aria-label="Pages" className="stickerbook__strip" onKeyDown={onKeyDown}>
      {BOOK_PAGES.map((one) => {
        const { name, tone, picture } = pageLook(one);
        const closed = !isOpen(one);
        return (
          <Button
            key={one}
            bare
            id={tabId(one)}
            role="tab"
            aria-selected={one === page}
            tabIndex={one === page ? 0 : -1}
            className="stickerbook__tab"
            data-closed={closed || undefined}
            data-new={hasNew(one) || undefined}
            style={{ "--tone": tone } as CSSProperties}
            onClick={() => onChoose(one)}
          >
            {picture}
            <span className="sr-only">
              {name}
              {closed && ", not open yet"}
              {hasNew(one) && ", new sticker"}
            </span>
          </Button>
        );
      })}
    </div>
  );
}
