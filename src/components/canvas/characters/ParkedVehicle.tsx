import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { CuboidCollider, RigidBody, type RapierRigidBody } from "@react-three/rapier";
import { PLAYER } from "@/game/config/player";
import { GARDEN_AIR } from "@/game/logic/gardenAir";
import { comesDownOn, gapTo, leavesHimFree, PARKED, parkedOf, walkedByRoad, walkedInGarden, type WalkedOn } from "@/game/logic/parkedBody";
import { vehicleIn } from "@/game/logic/vehicles";
import { isInputBlocked, useGameStore } from "@/game/state/gameStore";
import { runtime } from "@/game/state/runtime";
import { useSceneWorld } from "../lib/sceneWorld";

/** While it still has to stay open, how often it is looked at again whether Milo has got clear of it, in seconds. */
const LOOKS = 0.25;

/**
 * The kart, the digger, or whatever else this world has to drive or fly,
 * while it stands parked: solid, so that Milo runs into it and not through
 * it; and whoever hops and comes down on it is in, just as with the button.
 */
export function ParkedVehicle() {
  const { id } = useSceneWorld();
  const vehicle = vehicleIn(id);
  const kind = vehicle?.kind ?? null;
  const parts = kind ? PARKED[kind] : id === "garden" ? PARKED.shimmer : null;
  const ground = useMemo<WalkedOn | null>(() => (vehicle ? walkedByRoad(vehicle.roads) : null), [vehicle]);
  const body = useRef<RapierRigidBody>(null);
  /** Where it was last put, whether it is solid there (a new body is), whether Milo has been clear of it since, and when it is looked at next. */
  const held = useRef({ x: NaN, y: NaN, z: NaN, yaw: NaN, solid: true, clear: false, look: 0 });

  useFrame(() => {
    const rigid = body.current;
    if (!rigid) return;
    const h = held.current;
    const game = useGameStore.getState();
    const on = game.phase === "playing" && game.activity === null && game.chapter === null && runtime.carry === null;
    const parked = on ? parkedOf(kind, game.drive, game.shimmer) : null;
    if (!parked) {
      if (h.solid) rigid.setEnabled((h.solid = false));
      h.clear = false;
      return;
    }
    const milo = runtime.player;
    if (h.x !== parked.x || h.y !== parked.y || h.z !== parked.z || h.yaw !== parked.yaw) {
      if (h.solid) rigid.setEnabled((h.solid = false));
      h.clear = false;
      h.look = 0;
      ({ x: h.x, y: h.y, z: h.z, yaw: h.yaw } = parked);
      rigid.setTranslation(parked, false);
      rigid.setRotation({ x: 0, y: Math.sin(parked.yaw / 2), z: 0, w: Math.cos(parked.yaw / 2) }, false);
    }
    if (!h.solid && runtime.time >= h.look) {
      h.look = runtime.time + LOOKS;
      if (leavesHimFree(parked, milo, ground ?? walkedInGarden(GARDEN_AIR, milo.y))) rigid.setEnabled((h.solid = true));
    }
    // Whoever has just got out of it does not drop back into it on his way to where he is set down.
    h.clear ||= gapTo(parked, milo.x, milo.z) > PLAYER.radius;
    if (!h.clear || milo.grounded || isInputBlocked(game) || !comesDownOn(parked, milo, -milo.verticalSpeed, milo.chute)) return;
    if (kind) game.hopKart();
    else game.hopShimmer();
  });

  if (!parts) return null;
  return (
    <RigidBody ref={body} type="fixed" colliders={false}>
      {parts.map(({ wide, long, ahead, low, high }, i) => (
        <CuboidCollider key={i} args={[wide, (high - low) / 2, long]} position={[0, (high + low) / 2, ahead]} />
      ))}
    </RigidBody>
  );
}
