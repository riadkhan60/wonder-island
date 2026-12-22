"use client";

import { useEffect, useId, useRef } from "react";
import { BALLOON_QUESTION, balloonLine, lockedNote } from "@/game/logic/narration";
import { isWorldOpen, starsToOpen } from "@/game/logic/progression";
import { gameEvents } from "@/game/state/events";
import { useGameStore } from "@/game/state/gameStore";
import { useProgressStore } from "@/game/state/progressStore";
import { useSettingsStore } from "@/game/state/settingsStore";
import { ALL_WORLDS, isWorldId } from "@/game/world/worlds";
import { Face } from "../art/Faces";
import { BalloonSticker, StarSticker, WorldSticker, worldTone } from "../art/Stickers";
import { Button } from "../kit/Button";
import { Icon } from "../kit/Icon";
import { Modal, ModalCard } from "../kit/Modal";
import { useArmed } from "../kit/useArmed";

/**
 * The balloon's card: every world of the island, with a button to fly to the
 * ones that are open and a plain reason for the ones that are not yet.
 */
export function WorldPicker() {
  const progress = useProgressStore((state) => state.progress);
  const here = useProgressStore((state) => state.world);
  const everythingOpen = useSettingsStore((state) => state.openWorlds);
  const closePanel = useGameStore((state) => state.closePanel);
  const takeOff = useGameStore((state) => state.takeOff);
  const titleId = useId();
  const armed = useArmed();
  const box = useRef<HTMLDivElement>(null);

  // Read aloud for children who cannot read the card yet.
  useEffect(() => {
    const { progress } = useProgressStore.getState();
    gameEvents.emit("say", { text: balloonLine(progress, useSettingsStore.getState().openWorlds) });
  }, []);

  // On a phone too short for every ticket the list scrolls: the ticket of the world Milo is in, with the way out on it, starts in view.
  useEffect(() => {
    box.current?.querySelector('.world[data-state="here"]')?.scrollIntoView({ block: "nearest" });
  }, []);

  const onClose = (choice: string) => {
    // Taking off puts this card away by itself.
    if (!isWorldId(choice) || !takeOff(choice)) closePanel();
  };

  const destinations = ALL_WORLDS.filter((world) => world.id !== here);
  const canFly = destinations.some((world) => isWorldOpen(progress, world.id, everythingOpen));

  return (
    <Modal titleId={titleId} wide className="sheet--worlds" onClose={onClose}>
      <ModalCard titleId={titleId} title={BALLOON_QUESTION} medallion={<BalloonSticker />} tone="sky">
        <form method="dialog" className="sheet__form">
          {/* How many tickets stand side by side depends on how wide this box is, whatever the screen. */}
          <div ref={box} className="sheet__body worlds-box">
            <ul className="worlds">
              {ALL_WORLDS.map((world) => {
                const open = isWorldOpen(progress, world.id, everythingOpen);
                const state = world.id === here ? "here" : open ? "open" : "closed";
                return (
                  // The inner box is the ticket's layout: the list item around it is what its picture and words are sized by.
                  <li key={world.id} className="world" data-state={state}>
                    <div className="world__ticket">
                      <span className="world__picture" style={{ backgroundColor: worldTone(world.id) }} aria-hidden="true">
                        <WorldSticker world={world.id} />
                      </span>
                      <h2 className="world__name">{world.name}</h2>
                      <p className="world__stars">
                        <StarSticker />
                        {progress[world.id].stars.length} / {world.stars.length}
                        <span className="sr-only"> stars found</span>
                      </p>
                      {state === "here" && (
                        <p className="world__note world__note--here">
                          <Face who="milo" />
                          <span className="world__here">Milo is here</span>
                        </p>
                      )}
                      {/* On a short upright screen the card has no room for a row of buttons under the tickets: the way out is here instead. */}
                      {state === "here" && (
                        <Button type="submit" value="stay" tone="cloud" className="world__stay">
                          <Face who="milo" />
                          {/* The narrowest ticket shows Milo's face alone; a screen reader always hears both words. */}
                          <span className="world__stay-words">
                            Stay<span className="sr-only"> here</span>
                          </span>
                        </Button>
                      )}
                      {state === "open" && (
                        <Button
                          type="submit"
                          value={world.id}
                          tone="leaf"
                          size="lg"
                          className="world__fly"
                          data-autofocus
                          onClick={(event) => {
                            if (!armed()) event.preventDefault();
                          }}
                        >
                          <Icon name="balloon" />
                          {/* A narrow ticket's button says "Fly", the narrowest shows the balloon alone; a screen reader always hears both words. */}
                          <span className="world__fly-words">
                            Fly<span className="world__fly-more"> here</span>
                          </span>
                        </Button>
                      )}
                      {state === "closed" && (
                        <p className="world__note">
                          <Icon name="lock" />
                          {/* The ticket names the world already; a screen reader gets the whole sentence. */}
                          <span>
                            {lockedNote(starsToOpen(progress, world.id))}
                            <span className="sr-only"> to fly to {world.name}</span>
                          </span>
                        </p>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>

          <div className="sheet__actions">
            <Button type="submit" value="stay" tone="cloud" data-autofocus={canFly ? undefined : true}>
              {canFly ? "Stay here" : "OK"}
            </Button>
          </div>
        </form>
      </ModalCard>
    </Modal>
  );
}
