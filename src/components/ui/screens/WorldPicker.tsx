"use client";

import { useEffect, useId, type CSSProperties } from "react";
import { balloonPlaces, type BalloonPlace } from "@/game/logic/balloonCard";
import { BALLOON_QUESTION, balloonLine, lockedNote } from "@/game/logic/narration";
import { gameEvents } from "@/game/state/events";
import { useGameStore } from "@/game/state/gameStore";
import { useProgressStore } from "@/game/state/progressStore";
import { useSettingsStore } from "@/game/state/settingsStore";
import { isWorldId } from "@/game/world/worlds";
import { Face } from "../art/Faces";
import { BalloonSticker, StarSticker, WorldSticker, worldTone } from "../art/Stickers";
import { Button } from "../kit/Button";
import { Icon } from "../kit/Icon";
import { Modal, ModalCard } from "../kit/Modal";
import { useArmed } from "../kit/useArmed";

/**
 * The balloon's card: a page of a sticker book with a place for every world.
 * A world that is open is a sticker to press, and the balloon flies there; a
 * closed one is the dotted place its sticker goes in, with the number of
 * stars it still wants.
 */
export function WorldPicker() {
  const progress = useProgressStore((state) => state.progress);
  const here = useProgressStore((state) => state.world);
  const everythingOpen = useSettingsStore((state) => state.openWorlds);
  const closePanel = useGameStore((state) => state.closePanel);
  const takeOff = useGameStore((state) => state.takeOff);
  const titleId = useId();
  const armed = useArmed();

  // Read aloud for children who cannot read the card yet.
  useEffect(() => {
    const { progress } = useProgressStore.getState();
    gameEvents.emit("say", { text: balloonLine(progress, useSettingsStore.getState().openWorlds) });
  }, []);

  const onClose = (choice: string) => {
    // Taking off puts this card away by itself.
    if (!isWorldId(choice) || !takeOff(choice)) closePanel();
  };

  const places = balloonPlaces(progress, here, everythingOpen);
  const canFly = places.some((place) => place.state === "open");
  const rowsOf = (across: number) => Math.ceil(places.length / across);

  return (
    <Modal titleId={titleId} className="sheet--worlds" onClose={onClose}>
      <ModalCard titleId={titleId} title={BALLOON_QUESTION} medallion={<BalloonSticker />} tone="sky">
        <form method="dialog" className="sheet__form">
          <div className="sheet__body">
            <ul className="worlds" style={{ "--rows-of-three": rowsOf(3), "--rows-of-four": rowsOf(4), "--rows-of-six": rowsOf(6) } as CSSProperties}>
              {places.map((place) => (
                <li key={place.id} className="world" data-state={place.state} style={{ "--tone": worldTone(place.id) } as CSSProperties}>
                  {place.state === "closed" ? <ClosedPlace place={place} /> : <OpenPlace place={place} armed={armed} />}
                </li>
              ))}
            </ul>
          </div>

          {/* On a screen with the height for it, a way out below as well: a short one leaves that room to the worlds. */}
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

/** A world Milo can fly to, or the one he is in, which is a way out of the card: the whole of its place is the button. */
function OpenPlace({ place, armed }: { place: BalloonPlace; armed: () => boolean }) {
  const { id, name, found, total } = place;
  const here = place.state === "here";
  return (
    <Button
      bare
      type="submit"
      value={here ? "stay" : id}
      className="world__tile"
      aria-label={here ? `Stay here in ${name}` : `Fly to ${name}. ${found} of ${total} stars found`}
      data-autofocus={here ? undefined : true}
      onClick={(event) => {
        if (!armed()) event.preventDefault();
      }}
    >
      <span className="world__scene">
        <WorldSticker world={id} className="world__picture" />
      </span>
      {here ? (
        <>
          <Face who="milo" className="world__milo" />
          <span className="world__stay">Stay here</span>
        </>
      ) : (
        <span className="world__stars" data-full={found === total ? "" : undefined}>
          <StarSticker />
          {found}
          <span className="world__of"> / {total}</span>
        </span>
      )}
      <span className="world__name">{name}</span>
    </Button>
  );
}

/** A world that wants more stars first: nothing to press, only how many. */
function ClosedPlace({ place: { id, name, need } }: { place: BalloonPlace }) {
  return (
    <div className="world__tile">
      <span className="world__scene">
        <WorldSticker world={id} className="world__picture" />
      </span>
      <span className="world__need" aria-hidden="true">
        <Icon name="lock" />
        {need}
        <span className="world__more"> more</span>
        <StarSticker />
      </span>
      <span className="world__name">{name}</span>
      <span className="sr-only">. {lockedNote(need)} to fly here</span>
    </div>
  );
}
