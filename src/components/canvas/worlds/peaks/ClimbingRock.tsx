"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { expDamp } from "@/game/core/math";
import { CLIMB, climbHint, type ClimbState } from "@/game/logic/abcClimb";
import { gameEvents } from "@/game/state/events";
import { useGameStore } from "@/game/state/gameStore";
import { runtime } from "@/game/state/runtime";
import { CLIMBING_WALL } from "@/game/world/peaks/courses";
import { spawnBurst } from "../../effects/particleBus";
import { getGlowTexture, propMaterial } from "../../lib/materials";
import { askedHolds, askedRow, bellRungAt, bellSwing, holdKit, holdLooks, holdWobble } from "./climbRock";
import { buildSummitBell, SUMMIT_BELL } from "./models";
import { holdMiddle, holdPlace, onRock } from "./rides";

/**
 * The glow round the right hold after a couple of wrong picks: how wide it
 * is, its colour, how far in front of the face, how bright, how quickly it
 * comes and goes, and how fast it pulses.
 */
const GLOW = { size: 1.4, colour: "#ffe066", out: 0.03, bright: 0.95, settle: 5, pulse: 4 } as const;

/** Gold sparkles from a hold picked right, and bright confetti from the bell as it rings. */
const GOLD = ["#ffd43b", "#ffe066", "#fff3b0", "#ffffff"] as const;
const CONFETTI = ["#ff5a6e", "#ffd43b", "#4fc463", "#3f8ff2", "#b27cff", "#ffffff"] as const;

/** Where the confetti bursts from: the middle of the bell, in the rock's own frame. */
const BELL_MIDDLE = onRock(0, SUMMIT_BELL.y - 0.4, SUMMIT_BELL.out);

/** A ring time this far from the one the bell is swinging from is a new ring, not the same one seen again a frame later. */
const NEW_RING = 0.5;

/** The climb on just now, if Milo is on Gus's climbing rock. */
function climbNow(): ClimbState | null {
  const activity = useGameStore.getState().activity;
  return activity?.game.id === "climbing" ? activity.game.state : null;
}

/** What the rest of the holds look like, as one string: the same string, the same wall. */
function wallKey(climb: ClimbState | null, row: number | null): string {
  const looks = holdLooks(climb).filter((look) => look.row !== row);
  return `${row}:${looks.map((look) => `${look.letter ?? "-"}${look.climbed ? "*" : ""}`).join("")}`;
}

/**
 * The moving parts of Gus's climbing rock: its holds, blank until Gus asks
 * about their row, when their letters pop on one after another; a hold
 * picked wrong wobbles, the right one after two wrong picks glows, and the
 * right one lights up gold with a burst of sparkles as Milo climbs to it.
 * At the top the bell swings and rings with a burst of confetti.
 */
export function ClimbingRock() {
  const kit = useMemo(() => holdKit(), []);
  const blankWall = useMemo(() => kit.wall(holdLooks(null)), [kit]);
  const bellGeometry = useMemo(() => buildSummitBell(), []);
  const glowGeometry = useMemo(() => new THREE.PlaneGeometry(GLOW.size, GLOW.size), []);
  const glowMaterial = useMemo(() => {
    const material = new THREE.MeshBasicMaterial({ map: getGlowTexture(), color: GLOW.colour, transparent: true, opacity: 0, depthWrite: false, fog: false });
    material.name = "climb-hint";
    return material;
  }, []);

  const rest = useRef<THREE.Mesh>(null);
  const asked = useRef<(THREE.Mesh | null)[]>([]);
  const glow = useRef<THREE.Mesh>(null);
  const bell = useRef<THREE.Group>(null);
  const held = useRef({
    /** The climb as it was last frame, its rows to tell a new climb, and the key of the wall drawn for it. */
    climb: null as ClimbState | null,
    rows: null as ClimbState["rows"] | null,
    key: wallKey(null, null),
    /** The wall built for the climb, or null while the blank one is drawn. */
    wall: null as THREE.BufferGeometry | null,
    /** When each hold of the asked row was last picked wrong. */
    wobbledAt: [-Infinity, -Infinity, -Infinity],
    glow: 0,
    /** When the bell rang, and the ring the confetti burst for. */
    rungAt: null as number | null,
    burstFor: null as number | null,
  });

  useEffect(
    () => () => {
      held.current.wall?.dispose();
      kit.dispose();
      blankWall.dispose();
      bellGeometry.dispose();
      glowGeometry.dispose();
      glowMaterial.dispose();
    },
    [kit, blankWall, bellGeometry, glowGeometry, glowMaterial],
  );

  // A wrong hold wobbles; the right one bursts into gold sparkles.
  useEffect(
    () =>
      gameEvents.on("activity-event", (activity) => {
        if (activity.game !== "climbing") return;
        const { event } = activity;
        if (event.type === "nope") held.current.wobbledAt[event.column] = runtime.time;
        if (event.type === "reach") {
          spawnBurst({ ...holdPlace(event.row, event.column), count: 16, colors: GOLD, speed: 2.4, lift: 1, gravity: 3, life: 0.9, size: 0.2 });
        }
      }),
    [],
  );

  useFrame((_, rawDelta) => {
    const h = held.current;
    const climb = climbNow();
    const now = runtime.time;
    const dt = useGameStore.getState().phase === "playing" ? Math.min(rawDelta, 0.1) : 0;
    const row = askedRow(climb);

    // --- The rest of the holds, all in one: built again only when the climb moves on. ---
    if (climb !== h.climb) {
      h.climb = climb;
      if (climb?.rows !== h.rows) {
        // A new climb, or none: the last climb's letters are not needed any more.
        h.rows = climb?.rows ?? null;
        kit.forgetLetters();
      }
      const key = wallKey(climb, row);
      if (key !== h.key) {
        h.key = key;
        const wall = key === wallKey(null, null) ? null : kit.wall(holdLooks(climb).filter((look) => look.row !== row));
        if (rest.current) rest.current.geometry = wall ?? blankWall;
        h.wall?.dispose();
        h.wall = wall;
      }
    }

    // --- The row Gus asks about: each hold on its own, popping, swelling and wobbling. ---
    const holds = askedHolds(climb, now);
    for (let column = 0; column < CLIMB.columns; column++) {
      const mesh = asked.current[column];
      if (!mesh) continue;
      mesh.visible = holds !== null && row !== null;
      if (!holds || row === null) continue;
      const { look, scale } = holds[column];
      mesh.geometry = kit.hold(look);
      mesh.position.set(...holdMiddle(row, column));
      mesh.scale.setScalar(scale);
      mesh.rotation.z = holdWobble(now - h.wobbledAt[column]);
    }

    // --- The glow round the right hold, after two wrong picks. ---
    const mark = glow.current;
    if (mark) {
      const hint = climb ? climbHint(climb) : null;
      if (hint !== null && row !== null) {
        const [x, y] = holdMiddle(row, hint);
        mark.position.set(x, y, GLOW.out);
      }
      h.glow = expDamp(h.glow, hint !== null ? GLOW.bright : 0, GLOW.settle, dt);
      const pulse = Math.sin(now * GLOW.pulse);
      (mark.material as THREE.MeshBasicMaterial).opacity = h.glow * (0.8 + 0.2 * pulse);
      mark.visible = h.glow > 0.01;
      mark.scale.setScalar(1 + 0.08 * pulse);
    }

    // --- The bell: still until Milo steps onto the deck, then swinging to and fro, dying away. ---
    const rung = climb ? bellRungAt(climb) : null;
    if (rung !== null && (h.rungAt === null || Math.abs(rung - h.rungAt) > NEW_RING)) h.rungAt = rung;
    if (bell.current) bell.current.rotation.x = h.rungAt === null ? 0 : bellSwing(now - h.rungAt);
    if (h.rungAt !== null && now >= h.rungAt && h.burstFor !== h.rungAt) {
      h.burstFor = h.rungAt;
      spawnBurst({ ...BELL_MIDDLE, count: 30, colors: CONFETTI, speed: 3.6, lift: 1.8, gravity: 2.6, life: 1.4, size: 0.26 });
    }
  });

  const { x, y, z, yaw } = CLIMBING_WALL;
  return (
    <group position={[x, y, z]} rotation={[0, yaw, 0]}>
      <mesh ref={rest} geometry={blankWall} material={propMaterial} castShadow receiveShadow />
      {Array.from({ length: CLIMB.columns }, (_, column) => (
        <mesh
          key={column}
          ref={(mesh) => {
            asked.current[column] = mesh;
          }}
          material={propMaterial}
          visible={false}
          castShadow
          receiveShadow
        />
      ))}
      <mesh ref={glow} geometry={glowGeometry} material={glowMaterial} visible={false} renderOrder={2} />
      <group ref={bell} position={[0, SUMMIT_BELL.y, SUMMIT_BELL.out]}>
        <mesh geometry={bellGeometry} material={propMaterial} castShadow receiveShadow />
      </group>
    </group>
  );
}
