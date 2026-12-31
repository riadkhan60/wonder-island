"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useRef } from "react";
import { isBeside, missedBy, setOut, tellsHint, whatComes, type Missed } from "@/game/logic/errand";
import { isMeant, whatIsTouched, type Touchable } from "@/game/logic/touched";
import { gameEvents } from "@/game/state/events";
import { actionNow, celebrationUp, isInputBlocked, useGameStore } from "@/game/state/gameStore";
import { useProgressStore } from "@/game/state/progressStore";
import { carried, runtime } from "@/game/state/runtime";
import type { World } from "@/game/world/types";
import { useSceneWorld } from "../lib/sceneWorld";
import { getFriendModel } from "./friendParts";
import { isAway } from "./isAway";

/** Milo from his feet to the tips of his ears. */
const MILO = { tall: 1.7, wide: 0.42 } as const;
/** A star and what hangs round it; a little one; and the whole of the balloon. */
const STAR = { tall: 0.9, wide: 0.5 } as const;
const LITTLE = { tall: 0.6, wide: 0.35 } as const;
const BALLOON = { tall: 9.4, wide: 2.2 } as const;

/** Everything on this island that answers a touch, as it stands just now. */
function touchables(world: World): Touchable[] {
  const { view } = runtime;
  const { stars } = useProgressStore.getState().progress[world.id];
  return [
    { kind: "milo" as const, id: "milo", x: view.x, y: view.y, z: view.z, ...MILO },
    ...world.npcs
      .filter((npc) => !isAway(npc.id))
      .map(({ id, x, y, z, species }) => {
        const { lift, height, radius } = getFriendModel(species);
        return { kind: "friend" as const, id, x, y, z, tall: lift + height, wide: radius };
      }),
    ...world.stars.filter((star) => !stars.includes(star.id)).map(({ id, x, y, z }) => ({ kind: "star" as const, id, x, y: y - STAR.tall / 2, z, ...STAR })),
    ...runtime.littleOnes.map(({ id, x, y, z }) => ({ kind: "little" as const, id, x, y, z, ...LITTLE })),
    { kind: "balloon" as const, id: "balloon", x: world.balloon.x, y: world.balloon.y, z: world.balloon.z, ...BALLOON },
  ].filter((thing) => isMeant(thing, view));
}

/**
 * Whoever is touched in the picture answers: Milo, his friends, the stars,
 * the little ones and the balloon. To what is further off Milo sets out by
 * himself, and when he is there the talk with a friend begins, or the
 * balloon's card comes up; under a star that hangs too high its hint is told.
 * A touch on anything else calls him back, and so does the stick.
 */
export function Touches() {
  const world = useSceneWorld();
  const size = useThree((state) => state.size);
  const waited = useRef(0);
  const missed = useRef<Missed | null>(null);
  /** How often Milo himself has been touched: he waves and giggles by turns. */
  const touches = useRef(0);

  useEffect(
    () =>
      gameEvents.on("view-tap", (at) => {
        const game = useGameStore.getState();
        runtime.errand = null;
        missed.current = null;
        if (game.activity !== null || isInputBlocked(game)) return;
        const thing = whatIsTouched(at, touchables(world), runtime.seen, size.width / Math.max(1, size.height), size.height);
        if (!thing) return;
        const { kind, id } = thing;
        // Right beside him it is what the button on the screen is for.
        if (isBeside(thing, { nearbyNpc: game.nearbyNpc, action: actionNow(game) })) {
          game.interact();
          return;
        }
        gameEvents.emit("touched", { kind, id: kind !== "milo" ? id : touches.current++ % 2 === 0 ? "wave" : "giggle" });
        const follows = kind === "little" && useProgressStore.getState().progress[world.id].found.includes(id);
        // In a seat, in the air or in the middle of a tune he stays with what he is doing.
        if (kind === "milo" || follows || carried() !== null || runtime.player.chute || game.tune !== null) return;
        runtime.errand = setOut(thing);
      }),
    [world, size],
  );

  // What he came for begins by itself, as if the button on the screen had been pressed.
  useFrame((_, dt) => {
    const { errand } = runtime;
    const game = useGameStore.getState();
    if (missed.current) {
      const { id } = missed.current;
      const has = useProgressStore.getState().progress[world.id].stars.includes(id);
      const busy = isInputBlocked(game) || game.activity !== null || game.tune !== null || carried() !== null;
      const comes = tellsHint(missed.current, runtime.player, { has, busy }, dt);
      if (comes !== "wait") missed.current = null;
      const star = comes === "tell" ? world.stars.find((one) => one.id === id) : undefined;
      if (star) gameEvents.emit("tip", { line: star.hint });
    }
    if (!errand || errand.state === "going") {
      waited.current = 0;
      return;
    }
    // Under a reward card nothing begins: it does when the card has been put away.
    if (celebrationUp(game)) return;
    const { nearbyNpc, nearBalloon } = game;
    const comes = whatComes(errand, { nearbyNpc, nearBalloon, action: actionNow(game) }, waited.current++);
    if (comes === "wait") return;
    runtime.errand = null;
    missed.current = missedBy(errand, runtime.player);
    if (comes === "begin") game.interact();
  });

  return null;
}
