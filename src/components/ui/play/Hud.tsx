"use client";

import { TO_BRING_HOME } from "@/game/chapter/cast";
import { howManyFollow, isFieldFree } from "@/game/chapter/field";
import { howManyHere, isTaking } from "@/game/chapter/party";
import { LITTLE_ONES, TREASURES, computeXp, levelProgress } from "@/game/logic/progression";
import { useGameStore } from "@/game/state/gameStore";
import { useProgressStore, useWorld } from "@/game/state/progressStore";
import { FriendsSticker, LittleSticker, StarSticker, TreasureSticker } from "../art/Stickers";
import { LevelRing } from "../kit/Bits";
import { Button } from "../kit/Button";
import { Icon } from "../kit/Icon";

/**
 * The strip along the top of the screen while playing: what Milo has found in
 * this world so far on the left (it opens the sticker book), and the pause
 * button on the right. While a game is on, and over the sea of the last
 * chapter, Leave takes the place of the count; at its party the count is of
 * the friends who have come, and in Friendship Field of those who are with
 * Milo. There is none while they are photographed, or seen from high above.
 */
export function Hud() {
  const progress = useProgressStore((state) => state.progress);
  const world = useWorld();
  const inMinigame = useGameStore((state) => state.minigame !== null);
  const inActivity = useGameStore((state) => state.activity !== null);
  // Leave was pressed in the sky: Skye is already gliding Milo home.
  const goingHome = useGameStore((state) => state.activity?.leaving === true && state.activity.status === "playing");
  const atSea = useGameStore((state) => state.chapter?.stage === "sea");
  // The great cloud has opened its eyes: they are on their way down to the party.
  const goingDown = useGameStore((state) => state.chapter?.stage === "sea" && (state.chapter.sea.phase === "opening" || state.chapter.sea.phase === "done"));
  const here = useGameStore((state) => (state.chapter?.stage === "party" ? howManyHere(state.chapter.party) : null));
  const follow = useGameStore((state) => (state.chapter?.stage === "field" ? howManyFollow(state.chapter.field) : null));
  const watching = useGameStore((state) => (state.chapter?.stage === "party" && isTaking(state.chapter.party)) || (state.chapter?.stage === "field" && !isFieldFree(state.chapter.field)));
  const pause = useGameStore((state) => state.pause);
  const openPanel = useGameStore((state) => state.openPanel);
  const exitMinigame = useGameStore((state) => state.exitMinigame);
  const leaveActivity = useGameStore((state) => state.leaveActivity);
  const takeOff = useGameStore((state) => state.takeOff);

  const level = levelProgress(computeXp(progress));
  const page = progress[world.id];
  const stars = page.stars.length;
  const totalStars = world.stars.length;
  const found = page.found.length;
  const { kind, littleOnes } = world.mission;
  const searching = page.mission === "active";
  // In a world with a treasure hunt, its count is on show from the first treasure found.
  const hunt = world.hunt && page.treasures.length > 0 ? world.hunt : null;
  const treasures = page.treasures.length;
  // How many things the pill counts decides how early it needs its narrower looks (see hud.css).
  const counts = 1 + (searching ? 1 : 0) + (hunt ? 1 : 0);

  return (
    <div className="hud" data-chapter={atSea ? "sea" : undefined}>
      {inMinigame || inActivity || atSea ? (
        <Button
          tone="cloud"
          className="hud__leave"
          disabled={goingHome || goingDown}
          onClick={atSea ? () => void takeOff("airfield") : inActivity ? leaveActivity : exitMinigame}
        >
          <Icon name="close" />
          {/* Where there is little height only the cross is drawn (see hud.css). */}
          <span className="hud__leave-word">Leave</span>
        </Button>
      ) : watching ? (
        // What is said stands in this corner; the empty place keeps Pause where it is.
        <span />
      ) : here !== null || follow !== null ? (
        <Button
          bare
          className="pill"
          data-counts={1}
          aria-label={`Sticker book. ${here !== null ? `${here} of ${TO_BRING_HOME} friends are at the party` : `${follow} friends are with Milo`}. Level ${level.level}.`}
          onClick={() => openPanel("goals")}
        >
          <LevelRing level={level.level} fraction={level.fraction} />
          <span className="pill__count">
            <FriendsSticker />
            <b key={here ?? follow} className="pop">
              {here ?? follow}
            </b>
            {here !== null && <span className="pill__of">/ {TO_BRING_HOME}</span>}
          </span>
        </Button>
      ) : (
        <Button
          bare
          className="pill"
          data-counts={counts}
          aria-label={`Sticker book. ${stars} of ${totalStars} stars found${
            searching ? `, ${found} of ${littleOnes.length} ${LITTLE_ONES[kind]} found` : ""
          }${hunt ? `, ${treasures} of ${hunt.items.length} ${TREASURES[hunt.kind]} found` : ""}. Level ${level.level}.`}
          onClick={() => openPanel("goals")}
        >
          <LevelRing level={level.level} fraction={level.fraction} />
          <span className="pill__count">
            <StarSticker />
            {/* The key restarts the little pop whenever the number changes. */}
            <b key={stars} className="pop">
              {stars}
            </b>
            <span className="pill__of">/ {totalStars}</span>
          </span>
          {searching && (
            <span className="pill__count">
              <LittleSticker kind={kind} />
              <b key={found} className="pop">
                {found}
              </b>
              <span className="pill__of">/ {littleOnes.length}</span>
            </span>
          )}
          {hunt && (
            <span className="pill__count">
              <TreasureSticker kind={hunt.kind} />
              <b key={treasures} className="pop">
                {treasures}
              </b>
              <span className="pill__of">/ {hunt.items.length}</span>
            </span>
          )}
        </Button>
      )}

      <Button round tone="cloud" aria-label="Pause" onClick={pause}>
        <Icon name="pause" />
      </Button>
    </div>
  );
}
