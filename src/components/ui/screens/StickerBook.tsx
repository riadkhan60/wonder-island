"use client";

import { useId } from "react";
import { useGameStore } from "@/game/state/gameStore";
import { Modal } from "../kit/Modal";
import { StickerPages } from "../stickerbook/StickerPages";

/** Milo's sticker book in its window. */
export function StickerBook() {
  const closePanel = useGameStore((state) => state.closePanel);
  const titleId = useId();

  return (
    <Modal titleId={titleId} wide className="sheet--stickers" onClose={closePanel}>
      <StickerPages titleId={titleId} />
    </Modal>
  );
}
