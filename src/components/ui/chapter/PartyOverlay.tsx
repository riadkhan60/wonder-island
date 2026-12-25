"use client";

import { useMemo, type CSSProperties } from "react";
import { passenger } from "@/game/chapter/cast";
import type { PartyEvent } from "@/game/chapter/party";
import { nameWords, partyByTheWay, partyWelcome, partyWords } from "@/game/chapter/words";
import { useAlbum } from "@/game/state/album";
import { useGameStore } from "@/game/state/gameStore";
import { runtime } from "@/game/state/runtime";
import { WorldSticker, worldTone } from "../art/Stickers";
import { useTouchMode } from "../hooks/useTouchMode";
import type { Way } from "./arrow";
import { LeadingArrow } from "./LeadingArrow";
import { partyView, partyWay, starOnPaper, type PartyView } from "./partyView";
import { Photograph } from "./Photograph";
import { Portrait } from "./Portrait";
import { TheEnd } from "./TheEnd";
import { useSaid, Words, type Telling } from "./Words";

/** What the screen shows. The party changes in every frame, but what is written of it only now and then: the words for it are compared. */
function usePartyView(): PartyView | null {
  const words = useGameStore(({ chapter }) => (chapter?.stage === "party" ? JSON.stringify(partyView(chapter.party)) : ""));
  return useMemo(() => (words ? (JSON.parse(words) as PartyView) : null), [words]);
}

const PARTY: Telling<PartyEvent> = {
  welcome: () => {
    const { chapter } = useGameStore.getState();
    return chapter?.stage === "party" ? partyWelcome(chapter.party.taken > 0) : null;
  },
  // Who somebody is stands on their plate.
  words: (event) => (event.type === "hello" ? null : partyWords(event)),
  byTheWay: partyByTheWay,
};

/** The way at the party: to Quinn when she has called, or to the golden star. */
function acrossTheParty(): Way | null {
  const { chapter } = useGameStore.getState();
  const way = chapter?.stage === "party" ? partyWay(chapter.party) : null;
  return way && { goal: way.goal, shot: runtime.seen, onFoot: { at: runtime.player, foot: way.foot, top: way.top } };
}

/** Who Milo is with: their face, their name, and the island they come from, in words and as its sticker. */
function NamePlate({ id }: { id: string }) {
  const who = passenger(id);
  const { name, from } = nameWords(id);
  return (
    <p className="gala__plate">
      <Portrait who={who} />
      <span className="gala__who">
        <b>{name}</b>
        <span className="gala__from">from {from}</span>
      </span>
      <span className="gala__island" style={{ backgroundColor: worldTone(who.world) }}>
        <WorldSticker world={who.world} />
      </span>
    </p>
  );
}

const share = (part: number): string => `${(100 * part).toFixed(2)}%`;

/** The first photograph, held up for everybody to see: with a ring round the place in the middle where nobody stands. */
function FirstPrint() {
  const { x, y, across } = starOnPaper();
  return (
    <figure className="gala__print">
      <Photograph n={1} name="The first photograph: everybody is on it, but where is Milo?" />
      <span className="gala__gap" style={{ left: share(x), top: share(y), width: share(across) } as CSSProperties} aria-hidden="true">
        ?
      </span>
    </figure>
  );
}

/**
 * The screen at the party: the name of whoever Milo is with, what is said, an
 * arrow when there is somewhere to go to, and the two photographs. Milo's own
 * controls stay as they are on every island.
 */
export function PartyOverlay() {
  const view = usePartyView();
  const said = useSaid("party-event", PARTY);
  const developed = useAlbum(({ pictures }) => pictures[1] !== undefined);
  // A friend who speaks has a bubble of their own, with their name on it.
  const listening = useGameStore(({ dialog }) => dialog !== null);
  // The last card steps aside for the pause, and for the sticker book.
  const free = useGameStore(({ phase, panel }) => phase === "playing" && panel === null);
  const touch = useTouchMode();
  if (!view) return null;
  const { near, to, print, theEnd, taking } = view;
  return (
    <div className="gala" data-taking={taking ? "" : undefined} data-touch={touch ? "" : undefined}>
      <div className="gala__name" aria-live="polite">
        {near && !listening && <NamePlate key={near} id={near} />}
      </div>
      <Words said={said} className="gala__said" />
      {to && !listening && <LeadingArrow way={acrossTheParty} />}
      {print && developed && <FirstPrint />}
      {theEnd && free && <TheEnd />}
    </div>
  );
}
