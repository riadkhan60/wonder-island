"use client";

import { useId } from "react";
import { ABOUT, practices, unlockSummary, worldSummary } from "@/game/config/about";
import { numberWord } from "@/game/logic/narration";
import { computeXp, levelForXp, totalStars } from "@/game/logic/progression";
import { deviceStorage } from "@/game/state/deviceStorage";
import { useGameStore } from "@/game/state/gameStore";
import { hasAnythingSaved, hasSavedProgress, useProgressStore, type Adventure } from "@/game/state/progressStore";
import { useSettingsStore } from "@/game/state/settingsStore";
import { ALL_WORLDS } from "@/game/world/worlds";
import { WorldSticker, worldTone } from "../art/Stickers";
import { KeyboardHints, TouchHints } from "../kit/Bits";
import { Button } from "../kit/Button";
import { Switch } from "../kit/Fields";
import { Icon } from "../kit/Icon";
import { Modal, ModalCard } from "../kit/Modal";
import { useArmed } from "../kit/useArmed";

// Said as a word: "five worlds".
const HOW_MANY_WORLDS = numberWord(ALL_WORLDS.length);

/** What an adventure that was put aside holds, so that a grown-up knows which one it is. */
export function asideInWords({ progress, book }: Pick<Adventure, "progress" | "book">): string {
  if (!hasSavedProgress(progress)) return book.read.length === 1 ? "1 story was read in it." : `${book.read.length} stories were read in it.`;
  const stars = totalStars(progress);
  return `Level ${levelForXp(computeXp(progress)).level} with ${stars} ${stars === 1 ? "star" : "stars"}.`;
}

/**
 * Plain facts for parents and teachers: what the game is, what it does not
 * do, and how to start over. What most of them come for stands first; the
 * long lists are folded up at the end.
 */
export function GrownUpsPanel() {
  const closePanel = useGameStore((state) => state.closePanel);
  const openPanel = useGameStore((state) => state.openPanel);
  const quitToMenu = useGameStore((state) => state.quitToMenu);
  const bringAdventureBack = useGameStore((state) => state.bringAdventureBack);
  const canStartOver = useProgressStore(hasAnythingSaved);
  const aside = useProgressStore((state) => state.aside);
  const openWorlds = useSettingsStore((state) => state.openWorlds);
  const updateSettings = useSettingsStore((state) => state.update);
  const titleId = useId();
  const openWorldsId = useId();
  const openWorldsHintId = useId();

  return (
    <Modal titleId={titleId} wide onClose={closePanel}>
      <ModalCard titleId={titleId} title="For grown-ups" icon="family" tone="lilac">
        <div className="sheet__body prose">
          <p>
            Wonder Island is a calm exploring game for children aged {ABOUT.ages}. Milo the bunny explores {HOW_MANY_WORLDS}{" "}
            worlds. In each one he finds stars, looks for little ones who have wandered off, and plays learning games
            with the animals who live there.
          </p>

          <h2 className="sheet__heading">Safe by design</h2>
          <ul className="ticks">
            <li>No adverts, no purchases and no links that leave the game.</li>
            <li>No accounts, and nothing personal is asked for or collected.</li>
            <li>Nothing is sent anywhere. Progress and settings stay in this browser, on this device.</li>
            <li>No timers, no losing and nobody gets hurt. Every puzzle can be tried as often as a child likes.</li>
            <li>Reading aloud uses only the voice built into this device.</li>
          </ul>

          <h2 className="sheet__heading">Where Milo may fly</h2>
          <div className="setting setting--boxed">
            <label className="setting__name" htmlFor={openWorldsId}>
              <span className="setting__icon setting__icon--sky">
                <Icon name="balloon" />
              </span>
              <span className="setting__label">Open every world now</span>
            </label>
            <Switch
              id={openWorldsId}
              checked={openWorlds}
              describedBy={openWorldsHintId}
              onChange={(on) => updateSettings({ openWorlds: on })}
            />
            <p id={openWorldsHintId} className="setting__hint">
              Lets the balloon fly anywhere straight away, without collecting stars first.
            </p>
          </div>

          <h2 className="sheet__heading">Saved adventure</h2>
          {deviceStorage.keepsAfterClosing ? (
            <p>
              Stars, stickers, settings and what was read in the storybook are remembered on this device. Clearing the
              browser&rsquo;s site data also clears them.
            </p>
          ) : (
            <p>
              This browser is not letting the game save, so stars, stickers, settings and what was read in the storybook
              are kept only until this page is closed. Private windows and blocked site data are the usual reasons.
            </p>
          )}
          {aside && (
            <p>
              Another adventure is put aside: {asideInWords(aside)} When it comes back, the present one is put aside
              instead.
            </p>
          )}
          <div className="prose__buttons">
            {aside && (
              <Button
                tone="sky"
                onClick={() => {
                  bringAdventureBack();
                  quitToMenu();
                }}
              >
                <Icon name="back" />
                Bring it back
              </Button>
            )}
            <Button tone="cloud" disabled={!canStartOver} onClick={() => openPanel("confirm-reset")}>
              <Icon name="restart" />
              Start over
            </Button>
          </div>

          <h2 className="sheet__heading">How to play</h2>
          <KeyboardHints />
          <TouchHints />
          <p>In Sparkle Reef Milo swims: hold Space or the jump button to swim up, and let go to sink slowly.</p>
          <p>The game pauses by itself when the screen is switched off or another app is opened.</p>
          <p>
            Everybody&rsquo;s Storybook has a page for every animal: a picture, a few facts and a little story, which it can
            read aloud. It is on the title screen and on the pause card, and all of its pages are open from the start.
          </p>

          <h2 className="sheet__heading">All there is in it</h2>
          {/* Read from the worlds themselves, so a new world is never left out. The lines to press hold no headings: screen readers would drop them. */}
          <details className="fold">
            <summary>The {HOW_MANY_WORLDS} worlds, one by one</summary>
            <p>
              {unlockSummary(ALL_WORLDS)} The hot-air balloon in each world flies to the others, and so does the Worlds
              button on the title screen. Each world keeps its own stars; levels and stickers count for all{" "}
              {HOW_MANY_WORLDS}.
            </p>
            <ul className="world-facts">
              {ALL_WORLDS.map((world) => (
                <li key={world.id} className="world-fact">
                  <span className="world-fact__picture" style={{ backgroundColor: worldTone(world.id) }} aria-hidden="true">
                    <WorldSticker world={world.id} />
                  </span>
                  <p>
                    <b>{world.name}:</b> {worldSummary(world)}
                  </p>
                </li>
              ))}
            </ul>
          </details>
          <details className="fold">
            <summary>What children practice</summary>
            <ul className="dots">
              {practices().map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
            <p>
              And all along the way: finding their way around, and helping others. A gentle hint appears after two
              tries that do not fit.
            </p>
          </details>
        </div>

        <form method="dialog" className="sheet__actions">
          <Button type="submit" value="done" tone="leaf" size="lg" data-autofocus>
            <Icon name="check" />
            Done
          </Button>
        </form>
      </ModalCard>
    </Modal>
  );
}

/**
 * Asked before a new adventure takes the place of the saved one, over the
 * grown-ups' page. The safe answer comes first and has the focus, and the
 * other one takes no press before a second of quiet: a child who goes on
 * tapping where the first button was does not answer it.
 */
export function ConfirmReset() {
  const openPanel = useGameStore((state) => state.openPanel);
  const resetProgress = useGameStore((state) => state.resetProgress);
  const quitToMenu = useGameStore((state) => state.quitToMenu);
  const calm = useArmed(1000, "calm");
  const titleId = useId();

  const onClose = (choice: string) => {
    if (choice !== "reset") {
      openPanel("grownups");
      return;
    }
    // A fresh adventure begins where the first one did: at Milo's house in Rainbow Forest.
    resetProgress();
    quitToMenu();
  };

  return (
    <Modal titleId={titleId} dismiss="closerequest" className="sheet--over" onClose={onClose}>
      <ModalCard titleId={titleId} title="Start over?" icon="restart" tone="coral">
        <p className="sheet__text">
          A new adventure begins, without stars, stickers or stories read. The old one is put aside: it can be brought
          back on the page for grown-ups.
        </p>
        <form method="dialog" className="sheet__actions sheet__actions--pair">
          <Button type="submit" value="keep" tone="leaf" size="lg" data-autofocus>
            Keep my adventure
          </Button>
          <Button
            type="submit"
            value="reset"
            tone="cloud"
            onClick={(event) => {
              if (!calm()) event.preventDefault();
            }}
          >
            <Icon name="restart" />
            Start over
          </Button>
        </form>
      </ModalCard>
    </Modal>
  );
}
