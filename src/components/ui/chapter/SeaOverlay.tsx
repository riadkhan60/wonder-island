"use client";

import { useEffect, useMemo, useState, type CSSProperties } from "react";
import { sayingTime } from "@/game/audio/director";
import { TO_BRING_HOME } from "@/game/chapter/cast";
import { seaByTheWay, seaWelcome, seaWords } from "@/game/chapter/words";
import type { WordsTone } from "@/game/logic/actionWords";
import { LITTLE_ONES, isEverybodyHome } from "@/game/logic/progression";
import { gameEvents } from "@/game/state/events";
import { useGameStore } from "@/game/state/gameStore";
import { useProgressStore } from "@/game/state/progressStore";
import { getWorld } from "@/game/world/worlds";
import { CloudSticker, LittleSticker, SnoreSticker } from "../art/Stickers";
import { useTouchMode } from "../hooks/useTouchMode";
import { KeyCard } from "../kit/Bits";
import { Key } from "../kit/Fields";
import { Icon } from "../kit/Icon";
import type { Arrow } from "../play/actionPad";
import { planeKeys } from "../play/airfieldPad";
import { LOOP, PlanePad } from "../play/AirfieldPads";
import { captions } from "../play/captions";
import { useHold } from "../play/Steering";
import { SeaArrow } from "./SeaArrow";
import { SeaMap } from "./SeaMap";
import { seaView, type SeaTask, type SeaView } from "./seaView";

/** What the screen shows. The sea changes in every frame, but what is written of it only now and then: the words for it are compared. */
function useSeaView(): SeaView | null {
  const words = useGameStore(({ chapter }) => (chapter?.stage === "sea" ? JSON.stringify(seaView(chapter.sea)) : ""));
  return useMemo(() => (words ? (JSON.parse(words) as SeaView) : null), [words]);
}

interface Said {
  serial: number;
  line: string;
  tone: WordsTone;
}

/** What this flight is about, for whoever has just come out of the clouds. */
function welcome(): Said | null {
  const { chapter } = useGameStore.getState();
  if (chapter?.stage !== "sea") return null;
  return { serial: 0, line: seaWelcome(chapter.sea, isEverybodyHome(useProgressStore.getState().progress)), tone: "call" };
}

/** Longer than it takes to say it, a line stays to be read, in milliseconds; then it fades. A short one stays at least so long. */
const LINGERS = 700;
const LEAST = 2400;
const FADES = 500;
const stays = (line: string): number => Math.max(LEAST, sayingTime(line) + LINGERS);
/** Lines longer than this are set a little smaller on a phone (see hud.css). */
const LONG_LINE = 40;

/** The last thing said over the sea, until it has been read: then its room is free for the arrow. */
function useSeaSaid(): Said | null {
  const [said, setSaid] = useState(welcome);
  useEffect(() => {
    let serial = 0;
    const screen = captions(seaByTheWay);
    const first = welcome();
    if (first) screen.says(first.line);
    return gameEvents.on("sea-event", (event) => {
      const { chapter } = useGameStore.getState();
      const words = chapter?.stage === "sea" ? seaWords(event, chapter.sea) : null;
      if (!words || !screen.takes(event, words.line)) return;
      serial += 1;
      setSaid({ serial, ...words });
    });
  }, []);
  useEffect(() => {
    if (!said) return;
    const read = window.setTimeout(() => setSaid(null), stays(said.line) + FADES);
    return () => window.clearTimeout(read);
  }, [said]);
  return said;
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

/** Everybody shouts together: one big button in the middle, and Space with a keyboard. */
function HoorayButton({ touch }: { touch: boolean }) {
  const hold = useHold(LOOP);
  return (
    <button type="button" className="btn btn--sun sea__hooray" {...hold}>
      <span>Hooray!</span>
      {!touch && <Key wide>Space</Key>}
    </button>
  );
}

/**
 * The screen of the last chapter's flight: how many friends are flying with
 * Milo, what there is to do and how much of it is done, the last thing said,
 * the arrow that shows the way, the map, and the plane's own buttons; at the
 * great cloud, where there is nowhere left to go to, the one big Hooray. While something is shown the buttons only
 * turn paler and stay where they are, so that a thumb can stay on them; when
 * the great cloud opens its eyes there is nothing in the way at all. Nothing
 * here counts down.
 */
export function SeaOverlay() {
  const view = useSeaView();
  const said = useSeaSaid();
  const touch = useTouchMode();
  const [glow, setGlow] = useState<Arrow | null>(null);
  if (!view) return null;
  const { pad, rests, arrow, aside, islets, awake, target } = view;
  return (
    <div className="sea" data-pad={pad ?? undefined} data-touch={touch ? "" : undefined} data-rests={rests ? "" : undefined}>
      {!aside && <Plate view={view} />}
      <p className="said sea__said" aria-live="polite">
        {said && (
          <span key={said.serial} data-tone={said.tone} data-fade="" data-long={said.line.length > LONG_LINE ? "" : undefined} style={{ "--stays": `${stays(said.line)}ms` } as CSSProperties}>
            {said.line}
          </span>
        )}
      </p>
      {arrow && <SeaArrow onLit={setGlow} />}
      {pad === "fly" && <SeaMap islets={islets} awake={awake} target={target} />}
      {pad === "fly" && (touch ? <PlanePad aloft glow={glow ?? undefined} /> : <KeyCard className="hints--action sea__foot" hints={planeKeys(true, null)} />)}
      {pad === "hooray" && (
        <div className="sea__foot">
          <HoorayButton touch={touch} />
        </div>
      )}
    </div>
  );
}
