"use client";

import { useEffect, useId, type CSSProperties, type ReactNode } from "react";
import { isDestination, whereIs, type Destination } from "@/game/chapter/chapter";
import { balloonPlaces, fieldPlace, rescuePlace, type BalloonPlace, type FieldPlace, type RescuePlace } from "@/game/logic/balloonCard";
import { BALLOON_QUESTION, FIELD_LOCKED, GLIDERS_FIRST, RESCUE_LOCKED, balloonLine, lockedLine, lockedNote } from "@/game/logic/narration";
import { gameEvents } from "@/game/state/events";
import { useGameStore } from "@/game/state/gameStore";
import { useProgressStore } from "@/game/state/progressStore";
import { useSettingsStore } from "@/game/state/settingsStore";
import { Face } from "../art/Faces";
import {
  BalloonSticker,
  CloudSticker,
  FIELD_TONE,
  FRIENDS_TONE,
  FlowerPictureSticker,
  FollowMeSticker,
  FriendsSticker,
  LittleSticker,
  StarSticker,
  WorldSticker,
  worldTone,
} from "../art/Stickers";
import { Button } from "../kit/Button";
import { Icon } from "../kit/Icon";
import { Modal, ModalCard } from "../kit/Modal";
import { useArmed } from "../kit/useArmed";

/**
 * The balloon's card: a page of a sticker book with a place for every world.
 * A world that is open is a sticker to press, and the balloon flies there; a
 * closed one is the dotted place its sticker goes in, with the number of
 * stars it still wants, which it says aloud when it is tapped. The last two places are the last chapter's: the Big
 * Rescue, which becomes the party, and the big field where all of them play.
 */
export function WorldPicker() {
  const progress = useProgressStore((state) => state.progress);
  const world = useProgressStore((state) => state.world);
  const chapter = useGameStore((state) => state.chapter);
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
    if (!isDestination(choice) || !takeOff(choice)) closePanel();
  };

  const here = whereIs(world, chapter);
  const places = balloonPlaces(progress, here, everythingOpen);
  const rescue = rescuePlace(progress, here, everythingOpen);
  const field = fieldPlace(progress, here, everythingOpen);
  const all = [...places, rescue, field];
  const canFly = all.some((place) => place.state === "open");
  const rowsOf = (across: number) => Math.ceil(all.length / across);

  return (
    <Modal titleId={titleId} className="sheet--worlds" onClose={onClose}>
      <ModalCard titleId={titleId} title={BALLOON_QUESTION} medallion={<BalloonSticker />} tone="sky">
        <form method="dialog" className="sheet__form">
          <div className="sheet__body">
            <ul className="worlds" style={{ "--rows-of-four": rowsOf(4), "--rows-of-seven": rowsOf(7) } as CSSProperties}>
              {places.map((place) => (
                <li key={place.id} className="world" data-state={place.state} style={{ "--tone": worldTone(place.id) } as CSSProperties}>
                  <WorldTile place={place} armed={armed} />
                </li>
              ))}
              <li className="world" data-state={rescue.state} style={{ "--tone": FRIENDS_TONE } as CSSProperties}>
                <RescueTile place={rescue} armed={armed} />
              </li>
              <li className="world" data-state={field.state} style={{ "--tone": FIELD_TONE } as CSSProperties}>
                <FieldTile place={field} armed={armed} />
              </li>
            </ul>
          </div>

          {/* On a screen with the height for it, a way out below as well: a short one leaves that room to the worlds. */}
          <div className="sheet__actions">
            <Button type="submit" value="stay" tone="cloud" data-autofocus={canFly ? undefined : true}>
              <Face who="milo" className="worlds__milo" />
              Stay here
            </Button>
          </div>
        </form>
      </ModalCard>
    </Modal>
  );
}

interface TileProps {
  name: string;
  picture: ReactNode;
  children: ReactNode;
}

/** A place Milo can fly to, or the one he is in, which is a way out of the card: the whole of it is the button. */
function OpenTile({ name, picture, children, value, label, full, armed }: TileProps & { value: Destination | "stay"; label: string; full: boolean; armed: () => boolean }) {
  const here = value === "stay";
  return (
    <Button
      bare
      type="submit"
      value={value}
      className="world__tile"
      aria-label={label}
      data-autofocus={here ? undefined : true}
      onClick={(event) => {
        if (!armed()) event.preventDefault();
      }}
    >
      <span className="world__scene">{picture}</span>
      {here ? (
        <>
          <Face who="milo" className="world__milo" />
          <span className="world__stay">Stay here</span>
        </>
      ) : (
        <span className="world__stars" data-full={full ? "" : undefined}>
          {children}
        </span>
      )}
      <span className="world__name">{name}</span>
    </Button>
  );
}

/** A place that wants something done first: a tap on it shakes its lock, and what opens it is said aloud. */
export function ClosedTile({ name, picture, children, wants, says }: TileProps & { wants: string; says: string }) {
  return (
    <Button
      bare
      className="world__tile"
      aria-label={`${name}. ${wants}`}
      onClick={(event) => {
        event.currentTarget.setAttribute("data-asked", "");
        gameEvents.emit("say", { text: says });
      }}
      onAnimationEnd={(event) => event.currentTarget.removeAttribute("data-asked")}
    >
      <span className="world__scene">{picture}</span>
      <span className="world__need" aria-hidden="true">
        <Icon name="lock" />
        {children}
      </span>
      <span className="world__name">{name}</span>
    </Button>
  );
}

/** How much of what there is to find has been found; how much there is, only where there is room for it. */
function Found({ found, total }: { found: number; total: number }) {
  return (
    <>
      {found}
      <span className="world__of"> / {total}</span>
    </>
  );
}

function WorldTile({ place, armed }: { place: BalloonPlace; armed: () => boolean }) {
  const { id, name, state, found, total, need } = place;
  const picture = <WorldSticker world={id} className="world__picture" />;
  if (state === "closed") {
    return (
      <ClosedTile name={name} picture={picture} wants={`${lockedNote(need)} to fly here`} says={lockedLine(id, need)}>
        {need}
        <span className="world__more"> more</span>
        <StarSticker />
      </ClosedTile>
    );
  }
  const here = state === "here";
  return (
    <OpenTile
      name={name}
      picture={picture}
      value={here ? "stay" : id}
      label={here ? `Stay here in ${name}` : `Fly to ${name}. ${found} of ${total} stars found`}
      full={found === total}
      armed={armed}
    >
      <StarSticker />
      <Found found={found} total={total} />
    </OpenTile>
  );
}

/** The last chapter's place: closed it wants Suki's gliders at home, and open it counts the friends that have been fetched. */
function RescueTile({ place, armed }: { place: RescuePlace; armed: () => boolean }) {
  const { id, name, state, found, total } = place;
  const picture = <FriendsSticker className="world__picture" />;
  if (state === "closed") {
    return (
      <ClosedTile name={name} picture={picture} wants={`${GLIDERS_FIRST} first`} says={RESCUE_LOCKED}>
        <LittleSticker kind="glider" />
      </ClosedTile>
    );
  }
  const there = id === "party" ? `Fly to the big party. All ${total} friends are there` : `Fly out for the Big Rescue. ${found} of ${total} friends fetched`;
  const here = state === "here";
  return (
    <OpenTile
      name={name}
      picture={picture}
      value={here ? "stay" : id}
      label={here ? (id === "party" ? "Stay here at the big party" : "Stay here over the sea") : there}
      full={found === total}
      armed={armed}
    >
      <CloudSticker />
      <Found found={found} total={total} />
    </OpenTile>
  );
}

/** Friendship Field's place: closed it wants the big photograph, and open it counts the flower pictures that have opened there, of which there is no last one. */
function FieldTile({ place, armed }: { place: FieldPlace; armed: () => boolean }) {
  const { id, name, state, pictures } = place;
  const picture = <FollowMeSticker className="world__picture" />;
  if (state === "closed") {
    return (
      <ClosedTile name={name} picture={picture} wants="Take the big photograph with everybody first" says={FIELD_LOCKED}>
        <Icon name="camera" />
      </ClosedTile>
    );
  }
  const here = state === "here";
  const so = pictures === 0 ? "All the friends come to play" : `${pictures} flower ${pictures === 1 ? "picture" : "pictures"} so far`;
  return (
    <OpenTile name={name} picture={picture} value={here ? "stay" : id} label={here ? `Stay here in ${name}` : `Fly to ${name}. ${so}`} full={false} armed={armed}>
      <FlowerPictureSticker />
      {pictures}
    </OpenTile>
  );
}
