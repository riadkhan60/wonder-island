"use client";

import type { Chapter } from "@/game/chapter/chapter";
import { FieldScene } from "./FieldScene";
import { PartyScene } from "./PartyScene";
import { SeaScene } from "./SeaScene";
import { useStock } from "./useStock";

const SCENES = { sea: SeaScene, party: PartyScene, field: FieldScene } as const;

/** The last chapter, in place of an island: the wide sea, the party, or Friendship Field. What was made for the one is there for the others. */
export function ChapterScenes({ stage }: { stage: Chapter["stage"] }) {
  const stock = useStock();
  const Scene = SCENES[stage];
  return <Scene stock={stock} />;
}
