"use client";

import { useId } from "react";
import { deviceStorage } from "@/game/state/deviceStorage";
import { useGameStore } from "@/game/state/gameStore";
import { useProgressStore } from "@/game/state/progressStore";
import { FieldHints } from "../chapter/FieldHints";
import { SeaHints } from "../chapter/SeaHints";
import { StarSticker, StorybookSticker } from "../art/Stickers";
import { useTouchMode } from "../hooks/useTouchMode";
import { KeyboardHints, TouchHints } from "../kit/Bits";
import { Button } from "../kit/Button";
import { Icon } from "../kit/Icon";
import { Modal, ModalCard } from "../kit/Modal";

/** The pause card. Esc, Back or a tap outside goes straight back to the game. */
export function PauseMenu() {
  const resume = useGameStore((state) => state.resume);
  const openPanel = useGameStore((state) => state.openPanel);
  const quitToMenu = useGameStore((state) => state.quitToMenu);
  const world = useProgressStore((state) => state.world);
  const chapter = useGameStore((state) => state.chapter?.stage ?? null);
  // Back from one of the pages: the keys go on from its button.
  const lastPanel = useGameStore((state) => state.lastPanel);
  const touch = useTouchMode();
  const titleId = useId();

  const from = lastPanel === "storybook" || lastPanel === "goals" || lastPanel === "settings" ? lastPanel : null;
  const here = (panel: typeof from) => (panel === from ? true : undefined);

  const onClose = (choice: string) => {
    if (choice === "storybook") openPanel("storybook");
    else if (choice === "book") openPanel("goals");
    else if (choice === "settings") openPanel("settings");
    else if (choice === "menu") quitToMenu();
    else resume();
  };

  return (
    <Modal titleId={titleId} wide onClose={onClose}>
      <ModalCard titleId={titleId} title="Paused" icon="pause" tone="sky">
        <form method="dialog" className="sheet__actions sheet__actions--grid">
          <Button type="submit" value="resume" tone="leaf" size="lg" className="sheet__primary" data-autofocus={here(null)}>
            <Icon name="play" />
            Keep playing
          </Button>
          <Button type="submit" value="storybook" tone="lilac" data-autofocus={here("storybook")}>
            <StorybookSticker />
            Storybook
          </Button>
          <Button type="submit" value="book" tone="sun" data-autofocus={here("goals")}>
            <StarSticker />
            Sticker book
          </Button>
          <Button type="submit" value="settings" tone="sky" data-autofocus={here("settings")}>
            <Icon name="gear" />
            Settings
          </Button>
          <Button type="submit" value="menu" tone="cloud">
            <Icon name="home" />
            Main menu
          </Button>
        </form>
        <div className="sheet__help">
          {chapter === "sea" ? <SeaHints touch={touch} /> : chapter === "field" ? <FieldHints touch={touch} /> : touch ? <TouchHints world={world} /> : <KeyboardHints world={world} />}
        </div>
        <p className="sheet__note">
          {deviceStorage.keepsAfterClosing
            ? "Stars and stickers are saved as you play."
            : "Stars and stickers are kept until this page is closed."}
        </p>
      </ModalCard>
    </Modal>
  );
}
