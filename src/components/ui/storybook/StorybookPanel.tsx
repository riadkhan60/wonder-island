"use client";

import { useEffect, useId, useState, type ComponentType } from "react";
import { useGameStore } from "@/game/state/gameStore";
import { Modal } from "../kit/Modal";
import { ClosedBook } from "./ClosedBook";

type Book = ComponentType<{ titleId: string }>;

/** Asks for the book, and keeps it for the next time. It is not part of the game's own first download: its words and pictures come when it is opened. */
const fetchBook = (): Promise<Book> => import("./Storybook").then(({ Storybook }) => Storybook);

/** The storybook in its window. Until the book has come, or when it cannot, its cover says so. */
export function StorybookPanel() {
  const closePanel = useGameStore((state) => state.closePanel);
  const titleId = useId();
  const [Book, setBook] = useState<Book | null>(null);
  const [lost, setLost] = useState(false);
  const [asked, setAsked] = useState(1);

  useEffect(() => {
    let wanted = true;
    fetchBook().then(
      (book) => wanted && setBook(() => book),
      () => wanted && setLost(true),
    );
    return () => {
      wanted = false;
    };
  }, [asked]);

  return (
    <Modal titleId={titleId} wide className="sheet--story" onClose={closePanel}>
      {Book ? (
        <Book titleId={titleId} />
      ) : (
        <ClosedBook
          titleId={titleId}
          lost={lost}
          onAgain={() => {
            setLost(false);
            setAsked((times) => times + 1);
          }}
        />
      )}
    </Modal>
  );
}
