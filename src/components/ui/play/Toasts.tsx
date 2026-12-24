"use client";

import { useEffect, useRef, type CSSProperties } from "react";
import { speakableText } from "@/game/audio/voice";
import { notesWait, useGameStore, type Toast, type ToastIcon } from "@/game/state/gameStore";
import { useProgressStore } from "@/game/state/progressStore";
import { JOB_KINDS, type JobKind } from "@/game/world/types";
import { JobSticker, LittleSticker, MusicSticker, StarSticker, TreasureSticker } from "../art/Stickers";
import { ANNOUNCER_ID, announce } from "../kit/announce";
import { noteParts } from "./noteParts";

const isJob = (icon: ToastIcon): icon is JobKind => (JOB_KINDS as readonly string[]).includes(icon);

/** What a screen reader says before the count of a helping job. */
const JOB_COUNTS: Record<JobKind, string> = {
  water: "Flower beds watered: ",
  light: "Lanterns lit: ",
  build: "Sandcastles built: ",
  plant: "Seeds planted: ",
  dig: "Fossils found: ",
  fill: "Pools filled: ",
  hang: "Birdhouses hung up: ",
  launch: "Rockets launched: ",
  wake: "Clams woken up: ",
  fly: "Kites flown: ",
  raise: "Flags raised: ",
  paint: "Doors painted: ",
  polish: "Bells polished: ",
  mend: "Nets mended: ",
  prop: "Seedlings propped up: ",
  wind: "Robots wound up: ",
  open: "Windows opened: ",
  pump: "Animals pumped up: ",
  spin: "Pinwheels spinning: ",
};

/** What a screen reader says before a note, so that its count means something: nothing before the name of a little one. */
export function noteLead(icon: ToastIcon): string {
  if (icon === "star") return "Stars: ";
  if (icon === "gem") return "Hidden gems: ";
  if (icon === "music") return "Music box tunes: ";
  return isJob(icon) ? JOB_COUNTS[icon] : "";
}

/** How long a note stays, and how long it takes to slip away again. */
const NOTE_MS = 2800;
const NOTE_EXIT_MS = 300;

function Note({ toast, slot }: { toast: Toast; slot: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const dismissToast = useGameStore((state) => state.dismissToast);
  const world = useProgressStore((state) => state.world);
  const { words, count } = noteParts(toast.text);

  useEffect(() => {
    const note = ref.current;
    // In the top layer where the browser has popovers; otherwise it is simply a fixed note.
    const popover = note && typeof note.showPopover === "function" ? note : null;
    try {
      if (popover && !popover.matches(":popover-open")) popover.showPopover();
    } catch {
      // Shown already, or popovers are unavailable: the note is visible either way.
    }
    announce(noteLead(toast.icon) + speakableText(toast.text));

    const leave = window.setTimeout(() => {
      try {
        if (popover?.matches(":popover-open")) popover.hidePopover();
      } catch {
        // Nothing to hide.
      }
    }, NOTE_MS);
    const remove = window.setTimeout(() => dismissToast(toast.id), NOTE_MS + NOTE_EXIT_MS);
    return () => {
      window.clearTimeout(leave);
      window.clearTimeout(remove);
    };
  }, [toast.id, toast.icon, toast.text, dismissToast]);

  return (
    <div ref={ref} popover="manual" className="toast" style={{ "--slot": slot } as CSSProperties}>
      {toast.icon === "star" ? (
        <StarSticker />
      ) : toast.icon === "gem" ? (
        <TreasureSticker kind={toast.icon} />
      ) : toast.icon === "music" ? (
        <MusicSticker world={world} />
      ) : isJob(toast.icon) ? (
        <JobSticker kind={toast.icon} />
      ) : (
        <LittleSticker kind={toast.icon} />
      )}
      {/* On a narrow screen a long note may break after its words, never inside its count. */}
      <span>
        {words}
        {words && count ? "  " : null}
        {count ? <span className="toast__count">{count}</span> : null}
      </span>
    </div>
  );
}

/**
 * Short notes for things Milo just found. They never need an answer: the same
 * numbers are always on show in the bar at the top and in the sticker book.
 * While a card is open, or a mountain game is on, they wait their turn, so
 * nothing is missed behind it and nothing covers the game's name plate.
 */
export function Toasts() {
  const toasts = useGameStore((state) => state.toasts);
  const waiting = useGameStore(notesWait);

  return (
    <div role="region" aria-label="Notifications" className="toasts">
      {!waiting && toasts.map((toast, slot) => <Note key={toast.id} toast={toast} slot={slot} />)}
    </div>
  );
}

/** Where announcements land in browsers without a notification call. Always present. */
export function Announcer() {
  return (
    <>
      <p className="sr-only">Game announcements</p>
      <div id={ANNOUNCER_ID} className="sr-only" aria-live="polite" />
    </>
  );
}
