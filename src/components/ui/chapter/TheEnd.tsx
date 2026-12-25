"use client";

import { useEffect, useId, useRef, useState, type MouseEvent } from "react";
import { EVERYBODY, EXTRAS, HOSTS, type Passenger } from "@/game/chapter/cast";
import { LAMBS, nameWords } from "@/game/chapter/words";
import { useAlbum } from "@/game/state/album";
import { gameEvents } from "@/game/state/events";
import { useGameStore } from "@/game/state/gameStore";
import { WORLD_IDS, type WorldId } from "@/game/world/types";
import { getWorld } from "@/game/world/worlds";
import { FamilyPhoto } from "../art/chapterArt";
import { Face } from "../art/Faces";
import { FollowMeSticker, WorldSticker, worldTone } from "../art/Stickers";
import { everyFrame } from "../hooks/everyFrame";
import { Button } from "../kit/Button";
import { Icon } from "../kit/Icon";
import { Modal } from "../kit/Modal";
import { useArmed } from "../kit/useArmed";
import { Photograph } from "./Photograph";
import { Portrait } from "./Portrait";

/** Somebody's name at the end, and what they say when it is pressed. */
interface Named {
  id: string;
  who: Passenger;
  name: string;
  line: string;
}

const named = (who: Passenger): Named => ({ id: who.id, who, name: who.name, line: nameWords(who.id).line });
const LAMBS_NAMED: Named = { id: EXTRAS[0].id, who: EXTRAS[0], ...LAMBS };

/** Everybody who is on the photograph, island by island in the order in which Milo has met them; those who live at the airfield come last. */
export const FAMILIES: readonly { world: WorldId; who: readonly Named[] }[] = WORLD_IDS.map((world) => ({
  world,
  who: [...[...EVERYBODY, ...HOSTS].filter((who) => who.world === world).map(named), ...(world === LAMBS_NAMED.who.world ? [LAMBS_NAMED] : [])],
}));

/** The names of the first few families, and Milo's own after the last of them. */
export function Credits({ upTo }: { upTo: number }) {
  return (
    <>
      {FAMILIES.slice(0, upTo).map(({ world, who }) => (
        <section key={world} className="finale__family">
          <h2 className="finale__island">
            <span className="finale__sticker" style={{ backgroundColor: worldTone(world) }}>
              <WorldSticker world={world} />
            </span>
            {getWorld(world).name}
          </h2>
          <ul className="finale__names">
            {who.map((one) => (
              <li key={one.id}>
                <button type="button" className="finale__one" onClick={() => gameEvents.emit("name-read", { who: one.id, line: one.line })}>
                  <Portrait who={one.who} />
                  {one.name}
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}
      {upTo >= FAMILIES.length && (
        <p className="finale__milo">
          <Face who="milo" />
          and Milo!
        </p>
      )}
    </>
  );
}

/** Families whose names are on the card when it comes up: more than fill it. The others follow one by one, which is not to be seen. */
const AT_ONCE = 3;
const NEXT_AFTER = 60;

function useMoreAndMore(): number {
  const [upTo, setUpTo] = useState(AT_ONCE);
  useEffect(() => {
    if (upTo >= FAMILIES.length) return;
    const next = window.setTimeout(() => setUpTo(upTo + 1), NEXT_AFTER);
    return () => window.clearTimeout(next);
  }, [upTo]);
  return upTo;
}

/** The names begin to go by after so long, in seconds, and so fast, in points a second. */
const ROLL = { after: 2.5, speed: 36 } as const;
/** What stops them for good: they are wanted by hand. */
const TAKEN = ["pointerdown", "wheel", "keydown", "focusin"] as const;

/** The names, which go by slowly as at the end of a film, until somebody takes hold of them. For whoever wants less motion they stand still. */
function Names() {
  const upTo = useMoreAndMore();
  const list = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const names = list.current;
    if (!names || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let [wait, at] = [ROLL.after as number, 0];
    const stop = everyFrame((dt) => {
      if (wait > 0) {
        wait -= dt;
        return;
      }
      at = Math.min(at + ROLL.speed * dt, names.scrollHeight - names.clientHeight);
      names.scrollTop = at;
    });
    for (const how of TAKEN) names.addEventListener(how, stop, { passive: true });
    return () => {
      stop();
      for (const how of TAKEN) names.removeEventListener(how, stop);
    };
  }, []);
  return (
    <div ref={list} className="finale__credits">
      <Credits upTo={upTo} />
    </div>
  );
}

/** What follows on the last card: over to the big field, where all of them play with Milo; otherwise the party goes on. */
export function afterTheEnd(choice: string): void {
  const { takeOff, closeAlbum } = useGameStore.getState();
  if (choice !== "field" || !takeOff("field")) closeAlbum();
}

/**
 * The end of the story: the big photograph with everybody in it, and all their
 * names, which can be pressed to hear them. It stays up for as long as a
 * child likes. Then there is a big field for all of them to play in; and with
 * the cross the party goes on.
 */
export function TheEnd() {
  const taken = useAlbum(({ pictures }) => pictures[2] !== undefined);
  const titleId = useId();
  // A child who is still pressing for the photograph should not wave it away before seeing it.
  const armed = useArmed();
  const holdUntilArmed = (event: MouseEvent<HTMLButtonElement>) => {
    if (!armed()) event.preventDefault();
  };
  return (
    <Modal titleId={titleId} className="sheet--finale" canDismiss={armed} onClose={afterTheEnd}>
      <div className="sheet__card finale">
        <h1 id={titleId} className="finale__title">
          The End
        </h1>
        <div className="finale__photo">
          {taken ? (
            <Photograph n={2} name="The big photograph: all of them, and Milo in the middle" />
          ) : (
            <svg className="photograph" viewBox="0 0 48 48" role="img" aria-label="A picture of Milo and all his friends">
              <FamilyPhoto />
            </svg>
          )}
        </div>
        <p className="finale__thanks">Thank you, Milo!</p>
        <Names />
        <form method="dialog" className="finale__back">
          <Button type="submit" value="field" tone="sun" size="lg" data-autofocus onClick={holdUntilArmed}>
            <FollowMeSticker />
            Let&apos;s play!
          </Button>
          <Button bare type="submit" value="ok" className="finale__close" aria-label="Back to the party" onClick={holdUntilArmed}>
            <Icon name="close" />
          </Button>
        </form>
      </div>
    </Modal>
  );
}
