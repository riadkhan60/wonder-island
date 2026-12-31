"use client";

import { useState, type CSSProperties, type ReactNode } from "react";
import type { Destination } from "@/game/chapter/chapter";
import { getWorld } from "@/game/world/worlds";
import { CloudSticker, FIELD_TONE, FRIENDS_TONE, FollowMeSticker, FriendsSticker, MiloAloftSticker, WorldSticker, worldTone } from "./art/Stickers";
import { VeilClouds, WakingUp } from "./VeilParts";

/** What the veil shows: the island waking up, or the balloon on its way somewhere. */
type VeilPicture = "island" | Destination;

interface Flight {
  /** The colour of the sky there. */
  sky: string;
  picture: ReactNode;
  /** A small line over the title, or one under it. */
  over?: string;
  title: string;
  text?: string;
}

/** In the last chapter Milo flies through a cloud, up to the sea, down to the party and over to the wide field. */
const THROUGH_A_CLOUD: Record<Exclude<Destination, Parameters<typeof getWorld>[0]>, Flight> = {
  sea: { sky: "#a9dcff", picture: <CloudSticker />, title: "Up through the clouds!", text: "Flying out over the wide sea…" },
  party: { sky: FRIENDS_TONE, picture: <FriendsSticker />, title: "Down through the clouds!", text: "Everybody is flying to the party…" },
  field: { sky: FIELD_TONE, picture: <FollowMeSticker />, title: "Over to the big field!", text: "Everybody is coming to play…" },
};

function flightTo(place: Destination): Flight {
  if (place === "sea" || place === "party" || place === "field") return THROUGH_A_CLOUD[place];
  return { sky: worldTone(place), picture: <WorldSticker world={place} />, over: "Up, up and away to", title: getWorld(place).name };
}

function FlightPicture({ picture, over, title, text }: Flight) {
  return (
    <>
      <VeilClouds />
      <span className="veil__stage" aria-hidden="true">
        <span className="veil__isle">{picture}</span>
        <MiloAloftSticker className="veil__balloon" />
      </span>
      <span className="veil__plate">
        {over && <p className="veil__text">{over}</p>}
        <p className="veil__title">{title}</p>
        {text && <p className="veil__text">{text}</p>}
      </span>
    </>
  );
}

/**
 * Covers the canvas while a world is being built: when the game starts, and
 * during a balloon ride. Then it fades away.
 */
export function Veil({ show, flight }: { show: boolean; flight: Destination | null }) {
  const wanted: VeilPicture = flight ?? "island";
  // While the veil fades away it keeps the picture it had.
  const [picture, setPicture] = useState<VeilPicture>(wanted);
  if (show && picture !== wanted) setPicture(wanted);
  const going = picture === "island" ? null : flightTo(picture);

  return (
    <div
      className={going ? "veil veil--flight" : "veil"}
      style={going ? ({ "--sky": going.sky } as CSSProperties) : undefined}
      data-hidden={show ? undefined : ""}
      role="status"
      aria-hidden={!show}
    >
      {going ? <FlightPicture {...going} /> : <WakingUp done={show ? "game" : "island"} />}
    </div>
  );
}
