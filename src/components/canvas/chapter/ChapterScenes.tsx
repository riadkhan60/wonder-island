"use client";

import type { Chapter } from "@/game/chapter/chapter";
import { PartyScene } from "./PartyScene";
import { SeaScene } from "./SeaScene";
import { useStock } from "./useStock";

/** The last chapter, in place of an island: first the wide sea, and then the party. What was made for the one is there for the other. */
export function ChapterScenes({ stage }: { stage: Chapter["stage"] }) {
  const stock = useStock();
  return stage === "sea" ? <SeaScene stock={stock} /> : <PartyScene stock={stock} />;
}
