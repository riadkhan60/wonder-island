"use client";

import { useEffect, useRef } from "react";
import { GUEST_WORLDS } from "@/game/chapter/cast";
import { isletOf } from "@/game/chapter/sea";
import { useGameStore } from "@/game/state/gameStore";
import { PLANES } from "../../canvas/worlds/airfield/palette";
import { worldTone } from "../art/Stickers";
import { everyFrame } from "../hooks/everyFrame";
import type { IsletState, SeaView } from "./seaView";

/** The map reaches so far from its middle, in meters, and the plane on it no further than to its rim. */
const EDGE = 312;
const RIM = 268;

const LINE = "#7f9fe0";
const INK = "#2b2a5e";

/** Where the little plane is on the map, north up, and which way she flies. She is drawn with her nose up. */
export function onMap({ x, z, yaw }: { x: number; z: number; yaw: number }): string {
  const shrink = Math.min(1, RIM / Math.max(1, Math.hypot(x, z)));
  return `translate(${(x * shrink).toFixed(1)} ${(z * shrink).toFixed(1)}) rotate(${(180 - (yaw * 180) / Math.PI).toFixed(1)})`;
}

/** A cloud with its eyes shut, round a middle of its own. */
function Asleep({ size = 1 }: { size?: number }) {
  return (
    <g transform={size === 1 ? undefined : `scale(${size})`}>
      <path d="M-28 22A18 18 0 0 1-30-13 24 24 0 0 1 12-22 19 19 0 0 1 30 22Z" fill="#fff" stroke={LINE} strokeWidth="7" strokeLinejoin="round" />
      <path d="M-19 0q8 8 16 0M5 0q8 8 16 0" fill="none" stroke={INK} strokeWidth="5" strokeLinecap="round" />
    </g>
  );
}

/** An island in its own color once its cloud is awake; with a tick when all of its friends are aboard. */
function Awake({ tone, all }: { tone: string; all: boolean }) {
  return (
    <>
      <circle r="35" fill={tone} stroke="#fff" strokeWidth="9" />
      {/* Dark with a light edge, for the darkest islands. */}
      {all && (
        <g data-tick="" fill="none" strokeLinecap="round" strokeLinejoin="round">
          <path d="M-16 2-4 14 17-12" stroke="#fff" strokeWidth="19" />
          <path d="M-16 2-4 14 17-12" stroke={INK} strokeWidth="11" />
        </g>
      )}
    </>
  );
}

/** Milo's plane from above, her nose up. */
function Plane() {
  const { color, tip } = PLANES.milo;
  return (
    <g stroke={INK} strokeWidth="5" strokeLinejoin="round">
      <path d="M-44 4Q0-8 44 4L41 17Q0 22-41 17Z" fill={color} />
      <path d="M-18 32Q0 26 18 32L16 43Q0 47-16 43Z" fill={tip} />
      <path d="M-10-28Q0-42 10-28L6 40H-6Z" fill={color} />
    </g>
  );
}

/**
 * The sea from above in a corner of the screen: which clouds are still asleep,
 * which island the arrow points to, and where Milo's plane is. North is
 * always up, and nothing on it can be pressed. The plane is moved every frame
 * straight on the page.
 */
export function SeaMap({ islets, awake, target }: Pick<SeaView, "islets" | "awake" | "target">) {
  const plane = useRef<SVGGElement>(null);
  useEffect(
    () =>
      everyFrame(() => {
        const { chapter } = useGameStore.getState();
        if (chapter?.stage === "sea") plane.current?.setAttribute("transform", onMap(chapter.sea.plane));
      }),
    [],
  );
  const to = isletOf(target);
  return (
    <div className="sea__map">
      <svg className="sea__chart" viewBox={`${-EDGE} ${-EDGE} ${2 * EDGE} ${2 * EDGE}`} role="img" aria-label={`Map: ${awake} of ${GUEST_WORLDS.length} clouds are awake`} focusable="false">
        {GUEST_WORLDS.map((world, i) => {
          const { x, z } = isletOf(world);
          const state: IsletState = islets[i];
          return (
            <g key={world} data-islet={world} data-state={state} transform={`translate(${Math.round(x)} ${Math.round(z)})`}>
              {state === "asleep" ? <Asleep /> : <Awake tone={worldTone(world)} all={state === "aboard"} />}
            </g>
          );
        })}
        <Asleep size={1.5} />
        <circle className="sea__ring" data-ring="" cx={Math.round(to.x)} cy={Math.round(to.z)} r={target === "airfield" ? 74 : 54} fill="none" strokeWidth="13" />
        <g ref={plane} data-plane="" transform={onMap({ x: 0, z: 0, yaw: Math.PI })}>
          <Plane />
        </g>
      </svg>
    </div>
  );
}
