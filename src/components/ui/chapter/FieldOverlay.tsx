"use client";

import { useEffect, useMemo, useRef } from "react";
import type { CallName, FieldEvent } from "@/game/chapter/field";
import { fieldByTheWay, fieldWelcome, fieldWords } from "@/game/chapter/words";
import { isInputBlocked, useGameStore } from "@/game/state/gameStore";
import { runtime } from "@/game/state/runtime";
import { everyFrame } from "../hooks/everyFrame";
import { useTouchMode } from "../hooks/useTouchMode";
import { Button } from "../kit/Button";
import { Key } from "../kit/Fields";
import { Icon, type IconName } from "../kit/Icon";
import { FieldMap, MAP, onFieldMap } from "./fieldMap";
import { CALLS, callLook, fieldView, roomOn, type FieldView } from "./fieldView";
import { NamePlate } from "./NamePlate";
import { useSaid, Words, type Telling } from "./Words";

/** What the screen shows. The field changes in every frame, but what is written of it only now and then: the words for it are compared. */
function useFieldView(): FieldView | null {
  const words = useGameStore(({ chapter }) => (chapter?.stage === "field" ? JSON.stringify(fieldView(chapter.field)) : ""));
  return useMemo(() => (words ? (JSON.parse(words) as FieldView) : null), [words]);
}

const FIELD: Telling<FieldEvent> = {
  welcome: () => {
    const { chapter } = useGameStore.getState();
    return chapter?.stage === "field" ? fieldWelcome(chapter.field.followed) : null;
  },
  // Who somebody is stands on their plate.
  words: (event) => {
    const { chapter } = useGameStore.getState();
    return event.type === "hello" || chapter?.stage !== "field" ? null : fieldWords(event, chapter.field);
  },
  byTheWay: fieldByTheWay,
};

/** What stands on a button here: its key where there are keys, a picture and a word. */
function Face({ icon, word, keyboard }: { icon: IconName; word: string; keyboard: string | null }) {
  return (
    <>
      {keyboard && <Key>{keyboard}</Key>}
      <Icon name={icon} />
      <span className="field__word">{word}</span>
    </>
  );
}

const call = (name: CallName) => () => useGameStore.getState().callEverybody(name);

/** What Milo can call to everybody. */
export function Calls({ view, touch }: { view: FieldView; touch: boolean }) {
  return (
    <div className="field__calls" role="group" aria-label="Call everybody">
      {CALLS.map((name, i) => {
        const { icon, word, label, tone } = callLook(name, view);
        const stays = name === "line" ? { "aria-pressed": view.inLine, "data-pressed": view.inLine ? "" : undefined } : undefined;
        return (
          <Button key={name} tone={tone} className="field__call" aria-label={label} onClick={call(name)} {...stays}>
            <Face icon={icon} word={word} keyboard={touch ? null : `${i + 1}`} />
          </Button>
        );
      })}
    </div>
  );
}

/** Milo's head, on the map. */
function Milo() {
  return (
    <svg viewBox="0 0 24 24" focusable="false">
      <g fill="#fff" stroke="#2b2a5e" strokeWidth="2" strokeLinejoin="round">
        <path d="M8.2 11C5.6 6.5 5.8 2 7.9 1.7s3.8 4 3.6 8.3M15.8 11c2.6-4.5 2.4-9 .3-9.3s-3.8 4-3.6 8.3" />
        <circle cx="12" cy="15.6" r="6.8" />
      </g>
      <g fill="#2b2a5e">
        <circle cx="9.6" cy="15" r="1.2" />
        <circle cx="14.4" cy="15" r="1.2" />
        <path d="M10.8 17.4h2.4L12 18.9Z" />
      </g>
    </svg>
  );
}

/**
 * The field from above in a corner of the screen: grass where there are buds,
 * and the colors of the picture wherever flowers are open. Pressing it shows
 * the whole field from high above. It is painted straight on the page, and
 * Milo's head moved on it, without drawing the rest of the screen anew.
 */
function Map({ touch }: { touch: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const milo = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const map = new FieldMap();
    const paper = canvas.current?.getContext("2d");
    const picture = paper?.createImageData(MAP.across, MAP.across);
    return everyFrame((dt) => {
      const { chapter } = useGameStore.getState();
      if (chapter?.stage !== "field" || !runtime.field) return;
      if (paper && picture && map.step(chapter.field.picture, runtime.field.meadow, dt)) {
        picture.data.set(map.pixels);
        paper.putImageData(picture, 0, 0);
      }
      const { x, y } = onFieldMap(runtime.player);
      if (milo.current) milo.current.style.translate = `${(100 * x).toFixed(1)}cqi ${(100 * y).toFixed(1)}cqb`;
    });
  }, []);
  return (
    <Button bare className="field__map" aria-label="Map. See the field from above" onClick={() => useGameStore.getState().lookFromAbove()}>
      <span className="field__chart">
        <canvas ref={canvas} width={MAP.across} height={MAP.across} aria-hidden="true" />
        <span ref={milo} className="field__milo" aria-hidden="true">
          <Milo />
        </span>
      </span>
      {!touch && <Key>M</Key>}
    </Button>
  );
}

/** The part of the screen that no button stands in: field.css says where it is, and the camera is told, to fit what everybody makes into it. */
function RoomForShapes() {
  const room = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const free = room.current;
    const screen = free?.parentElement;
    if (!free || !screen) return;
    const sizes = new ResizeObserver(() => {
      runtime.room = roomOn(screen.getBoundingClientRect(), free.getBoundingClientRect());
    });
    sizes.observe(screen);
    sizes.observe(free);
    return () => {
      sizes.disconnect();
      runtime.room = null;
    };
  }, []);
  return <div ref={room} className="field__room" aria-hidden="true" />;
}

/**
 * The screen in Friendship Field: the name of whoever Milo is with, what is
 * said, the little map, the four things he can call to everybody, and, once a
 * flower picture is done, the button that lets the next one grow. Milo's own
 * controls stay as they are on every island.
 */
export function FieldOverlay() {
  const view = useFieldView();
  const said = useSaid("field-event", FIELD);
  // A friend who speaks has a bubble of their own, with their name on it.
  const listening = useGameStore(({ dialog }) => dialog !== null);
  const blocked = useGameStore(isInputBlocked);
  const touch = useTouchMode();
  if (!view) return null;
  const { calls, again, above, near } = view;
  const pressable = calls && !blocked;
  return (
    <div className="field" data-above={above ? "" : undefined} data-touch={touch ? "" : undefined}>
      <RoomForShapes />
      <div className="field__name" aria-live="polite">
        {near && !listening && <NamePlate key={near} id={near} />}
      </div>
      <Words said={said} className="field__said" />
      {pressable && <Map touch={touch} />}
      {pressable && <Calls view={view} touch={touch} />}
      {pressable && again && (
        <Button tone="leaf" className="field__again" aria-label="New picture: let new flowers grow" onClick={() => useGameStore.getState().sowAgain()}>
          <Face icon="sprout" word="New" keyboard={touch ? null : "N"} />
        </Button>
      )}
    </div>
  );
}
