import { useEffect, useState } from "react";
import { isWaiting } from "@/game/chapter/party";
import { useGameStore } from "@/game/state/gameStore";
import { runtime } from "@/game/state/runtime";
import { inBackground } from "../lib/background";
import { simplifierReady } from "../lib/simplify";
import { ChapterStock } from "./chapterWork";

/** How long a turn at getting things ready goes on for, in milliseconds: a little at a time while there is something to be seen, more while everybody at the photograph waits for the last families, and most behind the clouds the balloon flies through. */
const TURN = { background: 5, hurried: 12, waiting: 24 } as const;

/** Everything that is made for the last chapter: got ready in the background for as long as the chapter goes on, and let go of when Milo leaves it. */
export function useStock(): ChapterStock {
  const [stock] = useState(() => new ChapterStock());
  const stage = useGameStore((state) => state.chapter?.stage ?? null);
  // Over the sea and at the party different things are wanted.
  useEffect(() => {
    if (stage === null) return;
    let left = false;
    let stop = () => {};
    void simplifierReady().then((simpler) => {
      if (left) return;
      stop = inBackground(() => {
        const { chapter, flight } = useGameStore.getState();
        return chapter === null || stock.turn(chapter, simpler, flight ? TURN.waiting : chapter.stage === "party" && isWaiting(chapter.party) ? TURN.hurried : TURN.background, runtime.time);
      });
    });
    return () => {
      left = true;
      stop();
    };
  }, [stock, stage]);
  useEffect(() => () => stock.dispose(), [stock]);
  return stock;
}
