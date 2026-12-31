"use client";

import { useMemo, useState } from "react";
import { TO_BRING_HOME } from "@/game/chapter/cast";
import { guide, type SeaEvent } from "@/game/chapter/rescue";
import { seaByTheWay, seaWelcome, seaWords } from "@/game/chapter/words";
import { LITTLE_ONES, isEverybodyHome } from "@/game/logic/progression";
import { useGameStore } from "@/game/state/gameStore";
import { useProgressStore } from "@/game/state/progressStore";
import { runtime } from "@/game/state/runtime";
import { getWorld } from "@/game/world/worlds";
import { CloudSticker, LittleSticker, SnoreSticker } from "../art/Stickers";
import { useTouchMode } from "../hooks/useTouchMode";
import { KeyCard } from "../kit/Bits";
import { Key } from "../kit/Fields";
import { Icon } from "../kit/Icon";
import type { Arrow } from "../play/actionPad";
import { planeKeys } from "../play/airfieldPad";
import { LOOP, PlanePad } from "../play/AirfieldPads";
import { useHold } from "../play/Steering";
import { goalPoint, type Way } from "./arrow";
import { LeadingArrow } from "./LeadingArrow";
import { SeaMap } from "./SeaMap";
import { seaView, type SeaTask, type SeaView } from "./seaView";
import { useSaid, Words, type Telling } from "./Words";

/** What the screen shows. The sea changes in every frame, but what is written of it only now and then: the words for it are compared. */
function useSeaView(): SeaView | null {
  const words = useGameStore(({ chapter }) => (chapter?.stage === "sea" ? JSON.stringify(seaView(chapter.sea)) : ""));
  return useMemo(() => (words ? (JSON.parse(words) as SeaView) : null), [words]);
}

const SEA: Telling<SeaEvent> = {
  welcome: () => {
    const { chapter } = useGameStore.getState();
    return chapter?.stage === "sea" ? seaWelcome(chapter.sea, isEverybodyHome(useProgressStore.getState().progress)) : null;
  },
  words: (event) => {
    const { chapter } = useGameStore.getState();
    return chapter?.stage === "sea" ? seaWords(event, chapter.sea) : null;
  },
  byTheWay: seaByTheWay,
};

/** The way over the sea: to the snore, the little one or the cloud that comes next. */
function overTheSea(): Way | null {
  const { chapter } = useGameStore.getState();
  return chapter?.stage === "sea" && runtime.shot ? { goal: goalPoint(guide(chapter.sea)), shot: runtime.shot } : null;
}

/** What is to be done at the island he is at: a mark for every snore, and then for every little one, with a tick once it is done. */
function Marks({ task: { world, kind, done, of } }: { task: SeaTask }) {
  const { kind: little } = getWorld(world).mission;
  return (
    <div className="tally sea__marks" role="img" aria-label={`${done} of ${of} ${kind === "snore" ? "snores popped" : `${LITTLE_ONES[little]} fetched`}`}>
      {Array.from({ length: of }, (_, i) => {
        const ticked = i < done;
        // Keyed by whether it is done, so that a tick pops into place.
        return (
          <span key={`${world}-${kind}-${i}-${ticked}`} className="tally__one" data-done={ticked ? "" : undefined}>
            {ticked ? <Icon name="check" /> : kind === "snore" ? <SnoreSticker /> : <LittleSticker kind={little} />}
          </span>
        );
      })}
    </div>
  );
}

function Plate({ view: { aboard, how, task } }: { view: SeaView }) {
  return (
    <header className="plate sea__plate">
      <div className="plate__title">
        <CloudSticker />
        <h2>The Big Rescue</h2>
        <p className="sea__count" role="img" aria-label={`${aboard} of ${TO_BRING_HOME} friends are with you`}>
          {/* The key restarts the little pop whenever the number changes. */}
          <b key={aboard} className="pop">
            {aboard}
          </b>
          <span className="sea__of"> / {TO_BRING_HOME}</span>
        </p>
      </div>
      <p className="plate__how">{how}</p>
      {task && <Marks task={task} />}
    </header>
  );
}

/** Everybody shouts together: one big button in the middle, and Space with a keyboard. It glows when the next clouds are there. */
function HoorayButton({ touch, ready }: { touch: boolean; ready: boolean }) {
  const hold = useHold(LOOP);
  return (
    <button type="button" className="btn btn--sun sea__hooray" data-ready={ready ? "" : undefined} {...hold}>
      <span>Hooray!</span>
      {!touch && <Key wide>Space</Key>}
    </button>
  );
}

/**
 * The screen of the last chapter's flight: how many friends are flying with
 * Milo, what there is to do and how much of it is done, the last thing said,
 * the arrow that shows the way, the map, and the plane's own buttons; at the
 * great cloud, where there is nowhere left to go to, the one big Hooray.
 * While something is shown the buttons only turn paler and stay where they
 * are, so that a thumb can stay on them (but as he looks back at the parade
 * the first press gives her back, and they are as bright as ever); when the
 * great cloud opens its eyes there is nothing in the way at all. Nothing
 * here counts down.
 */
export function SeaOverlay() {
  const view = useSeaView();
  const said = useSaid("sea-event", SEA);
  const touch = useTouchMode();
  const [glow, setGlow] = useState<Arrow | null>(null);
  if (!view) return null;
  const { pad, ready, rests, arrow, aside, islets, awake, target } = view;
  return (
    <div className="sea" data-pad={pad ?? undefined} data-touch={touch ? "" : undefined} data-rests={rests ? "" : undefined} data-looks={pad === "fly" && !rests && !arrow ? "" : undefined}>
      {!aside && <Plate view={view} />}
      <Words said={said} className="sea__said" />
      {arrow && <LeadingArrow way={overTheSea} onLit={setGlow} />}
      {pad === "fly" && <SeaMap islets={islets} awake={awake} target={target} />}
      {pad === "fly" && (touch ? <PlanePad aloft glow={glow ?? undefined} /> : <KeyCard className="hints--action sea__foot" hints={planeKeys(true, null)} />)}
      {pad === "hooray" && (
        <div className="sea__foot">
          <HoorayButton touch={touch} ready={ready} />
        </div>
      )}
    </div>
  );
}
