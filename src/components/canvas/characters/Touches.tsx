"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useRef } from "react";
import { PLAYER } from "@/game/config/player";
import { setOut } from "@/game/logic/errand";
import { isMeant, whatIsTouched, type Touchable } from "@/game/logic/touched";
import { gameEvents } from "@/game/state/events";
import { actionNow, isInputBlocked, useGameStore } from "@/game/state/gameStore";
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

/** So many pictures long it may take until it is known who is beside him. */
const PATIENCE = 5;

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
 * himself, and the talk with a friend begins when he is there. A touch on
 * anything else calls him back, and so does the stick.
 */
export function Touches() {
  const world = useSceneWorld();
  const size = useThree((state) => state.size);
  const waited = useRef(0);
  /** How often Milo himself has been touched: he waves and giggles by turns. */
  const touches = useRef(0);

  useEffect(
    () =>
      gameEvents.on("view-tap", (at) => {
        const game = useGameStore.getState();
        runtime.errand = null;
        if (game.activity !== null || isInputBlocked(game)) return;
        const thing = whatIsTouched(at, touchables(world), runtime.seen, size.width / Math.max(1, size.height), size.height);
        if (!thing) return;
        const { kind, id } = thing;
        // Right beside him it is what the button on the screen is for.
        const action = actionNow(game);
        if ((kind === "friend" && action === "talk" && game.nearbyNpc === id) || (kind === "balloon" && action === "balloon")) {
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

  // What he came for: a talk. A star or a little one notices him by itself.
  useFrame(() => {
    const { errand } = runtime;
    if (!errand || errand.state === "going") return;
    const game = useGameStore.getState();
    // Who is beside him is known a picture later than where he is.
    const { x, z } = runtime.player;
    if (errand.kind === "friend" && errand.state === "there" && game.nearbyNpc === null && waited.current < PATIENCE && Math.hypot(errand.x - x, errand.z - z) < PLAYER.interactRadius) {
      waited.current++;
      return;
    }
    waited.current = 0;
    runtime.errand = null;
    if (errand.kind === "friend" && game.nearbyNpc === errand.id && actionNow(game) === "talk") game.interact();
  });

  return null;
}
