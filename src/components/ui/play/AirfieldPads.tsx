"use client";

import { useEffect, useRef, type CSSProperties } from "react";
import type { PhotoThingId } from "@/game/logic/photoFlight";
import { usePhotoStore } from "@/game/state/photos";
import { continent } from "@/game/world/airfield/continents";
import { ContinentArt } from "../art/airfieldArt";
import { AnimalArt } from "../art/animalArt";
import { Face } from "../art/Faces";
import { useTouchMode } from "../hooks/useTouchMode";
import { cx } from "../kit/cx";
import { Key } from "../kit/Fields";
import { Icon } from "../kit/Icon";
import type { Arrow } from "./actionPad";
import { planeButtons, type LowButton, type PhotoAlbum, type PhotoCard, type PlaneButton, type PostCard } from "./airfieldPad";
import { Joystick } from "./Joystick";
import { SayAgain } from "./SayAgain";
import { SteerButton, useHold, type Push } from "./Steering";

// ---------------------------------------------------------------------------
// Buttercup under two thumbs
// ---------------------------------------------------------------------------

/** What the two buttons under the right thumb push. Down pulls the stick back, for the jump key, which brakes a kart, is what loops. */
export const PLANE_PEDALS = { up: "up", down: "back" } as const satisfies Record<string, Push>;
/** What Loop pushes, and the big button of the games flown low: what the jump key does. */
export const LOOP: Push = "rise";

function PlanePedal({ way, button, glow }: { way: keyof typeof PLANE_PEDALS; button: PlaneButton; glow: boolean }) {
  const hold = useHold(PLANE_PEDALS[way]);
  const { word, name } = button;
  return (
    <button type="button" className={cx("btn pedal", way === "up" ? "pedal--go" : "pedal--brake")} aria-label={name === word ? undefined : name} data-glow={glow ? "" : undefined} {...hold}>
      <Icon name="next" />
      <span className="pedal__word">{word}</span>
    </button>
  );
}

function LoopButton({ button }: { button: PlaneButton }) {
  const hold = useHold(LOOP);
  return (
    <button type="button" className="btn btn--round hover-hop" aria-label={button.name} {...hold}>
      <Icon name="loop" />
      <span className="pedal__word">{button.word}</span>
    </button>
  );
}

/**
 * The plane under two thumbs: the wheel on one side, and on the other the two
 * that are Slow and Go on the ground and Down and Up in the air. They are the
 * same two buttons all the while, so that a thumb on Go as she takes off
 * simply takes her up. Loop stands over them while she flies.
 */
export function PlanePad({ aloft, glow }: { aloft: boolean; glow?: Arrow }) {
  const { up, down, loop } = planeButtons(aloft);
  return (
    <div className="drives" data-kind="plane">
      <div className="drives__wheel" role="group" aria-label="Steering wheel">
        <SteerButton way="left" glow={glow === "left"} />
        <SteerButton way="right" glow={glow === "right"} />
      </div>
      <div className="drives__pedals" role="group" aria-label={aloft ? "Up and down" : "Pedals"}>
        <PlanePedal way="down" button={down} glow={glow === "down"} />
        <PlanePedal way="up" button={up} glow={glow === "up"} />
      </div>
      {loop && <LoopButton button={loop} />}
    </div>
  );
}

// ---------------------------------------------------------------------------
// The games that are flown low over a map
// ---------------------------------------------------------------------------

function BigButton({ button, touch }: { button: LowButton; touch: boolean }) {
  const hold = useHold(LOOP);
  const { word, name, icon, glow, ready } = button;
  return (
    // While a parcel falls or the shutter is open it rests, but it keeps its place.
    <button type="button" className="btn btn--leaf low-pad__press" aria-label={name} aria-disabled={ready ? undefined : true} data-hint={glow ? "" : undefined} {...hold}>
      <Icon name={icon} />
      <span>{word}</span>
      {!touch && <Key wide>Space</Key>}
    </button>
  );
}

/** She flies where the joystick points, as on a map; and the one thing there is to press is under the other thumb. With a keyboard the arrows are the stick. */
export function LowPad({ button }: { button: LowButton | null }) {
  const touch = useTouchMode();
  if (!touch && !button) return null;
  return (
    <div className="low-pad">
      {touch && (
        <div className="low-pad__stick">
          <Joystick />
        </div>
      )}
      {button && <BigButton button={button} touch={touch} />}
    </div>
  );
}

// ---------------------------------------------------------------------------
// The cards with pictures on them
// ---------------------------------------------------------------------------

/** A parcel's lawn as it is cut in the garden, or the animal that lives there; with names alone there is no picture. */
function Clue({ clue, id }: { clue: PostCard["clue"]; id: PostCard["parcels"][number]["id"] }) {
  if (clue === "name") return null;
  return (
    <svg className={`clue__picture clue__picture--${clue}`} viewBox="0 0 48 48" aria-hidden="true" focusable="false">
      {clue === "shape" ? <ContinentArt id={id} /> : <AnimalArt animal={continent(id).animal} />}
    </svg>
  );
}

/** What Stefan has parcels for: the shape of a lawn, an animal or two names; each with a tick once its parcel is there. */
export function PostCardView({ card }: { card: PostCard }) {
  const { who, ask, clue, parcels } = card;
  return (
    <div className="clue" data-clue={clue}>
      <SayAgain />
      <Face who={who} className="clue__face" />
      <p className="clue__ask">{ask}</p>
      <ul className="clue__parcels">
        {parcels.map(({ id, label, brought }) => (
          // Keyed by whether it is there, so that the tick pops in.
          <li key={`${id}-${brought}`} className="clue__parcel" data-brought={brought ? "" : undefined} data-animal={clue === "animal" ? continent(id).animal : undefined}>
            <Clue clue={clue} id={id} />
            <span className="clue__label">{label}</span>
            {brought && (
              <span className="clue__tick">
                <Icon name="check" />
                <span className="sr-only">, delivered</span>
              </span>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Quarter turns to the right that a photo lies turned on the card, so that turning it straight is never the long way round. */
export const turnedBy = (turned: PhotoCard["turned"]): number => (turned === 3 ? -1 : turned);

/** One of the photographs that have been taken of the island, on a paper of its own: it is shown in more places than one. */
function Print({ id, name, turned = 0 }: { id: PhotoThingId; name: string; turned?: number }) {
  const photo = usePhotoStore((state) => state.photos[id]);
  const paper = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = paper.current;
    if (!photo || !canvas) return;
    canvas.width = photo.width;
    canvas.height = photo.height;
    canvas.getContext("2d")?.drawImage(photo, 0, 0);
  }, [photo]);
  return <canvas ref={paper} className="photo__print" role="img" aria-label={name} style={{ "--turned": turned } as CSSProperties} />;
}

/** The photo Quinn has taken from straight above, for Milo to find; and beside it for a while what his own last picture shows, when that is another thing. */
export function PhotoCardView({ card }: { card: PhotoCard }) {
  const { who, ask, thing, turned, taken, other } = card;
  return (
    <div className="clue" data-clue="photo">
      <SayAgain />
      <Face who={who} className="clue__face" />
      <p className="clue__ask">{ask}</p>
      <div className="clue__photos">
        {/* The same paper until it is taken, so that it is seen to turn back; and another for the next photo, which would give itself away if it were seen to turn. */}
        <span key={thing} className="photo" data-taken={taken ? "" : undefined}>
          <Print id={thing} name="The photo" turned={turnedBy(turned)} />
          {taken && (
            <span className="photo__tick">
              <Icon name="check" />
            </span>
          )}
        </span>
        {other && (
          <span className="photo photo--yours">
            <Print id={other} name="Your picture" />
            <span className="photo__word">Yours</span>
          </span>
        )}
      </div>
    </div>
  );
}

/** The photos that are in the album, on the plate, where other games have their ticks. */
export function PhotoAlbumView({ album }: { album: PhotoAlbum }) {
  const { photos, room } = album;
  return (
    <div className="album" role="img" aria-label={`${photos.length} of ${room} photos in the album`}>
      {Array.from({ length: room }, (_, i) => {
        const id = photos[i];
        // Keyed by what is there, so that a photo pops into its place.
        return (
          <span key={`${i}-${id ?? ""}`} className="album__one" data-done={id ? "" : undefined}>
            {id && <Print id={id} name="A photo" />}
          </span>
        );
      })}
    </div>
  );
}
