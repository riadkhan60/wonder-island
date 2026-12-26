"use client";

import { useId } from "react";
import { useGameStore } from "@/game/state/gameStore";
import { Modal } from "../kit/Modal";
import { Storybook } from "./Storybook";

/** The storybook in its window. */
export function StorybookPanel() {
  const closePanel = useGameStore((state) => state.closePanel);
  const titleId = useId();

  return (
    <Modal titleId={titleId} wide className="sheet--story" onClose={closePanel}>
      <Storybook titleId={titleId} />
    </Modal>
  );
}
