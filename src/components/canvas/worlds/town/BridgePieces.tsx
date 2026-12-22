"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import type * as THREE from "three";
import { BRIDGING } from "@/game/logic/bridgeBuilder";
import { TOWN_BRIDGE } from "@/game/logic/townSite";
import { gameEvents } from "@/game/state/events";
import { runtime } from "@/game/state/runtime";
import { NEW_ROAD } from "@/game/world/town/sites";
import { spawnBurst } from "../../effects/particleBus";
import { propMaterial } from "../../lib/materials";
import { beside } from "../../lib/solids";
import { CONFETTI, GOLD, gameOn } from "../canyon/inPlay";
import { buildDitch, buildPlank, buildRuler } from "./pieces";
import { ditchFrame, plankDrop, rodNow, shapesOf, type RoadSpot } from "./playKit";

/** The most ditches across the new road, and the most planks that bridge one. */
const DITCHES = NEW_ROAD.ditches.length;
const PLANKS = Math.max(...BRIDGING.rounds.map((round) => round.planks));

/** How far to the side of the road's middle Hazel lays her rod: clear of the number on a plank laid beside it. */
const ROD_ASIDE = 2.6;

/**
 * A plank tried that does not fit: how long it is shown over the gap, how
 * high it hovers there, from how high it comes and goes, and how long each
 * of those takes. It shows the gap it leaves, or how far it sticks out past
 * the far edge, and is taken away again: it never lies on the ditch.
 */
const TRIED = { time: 1.5, hover: 0.4, from: 1.7, moves: 0.35 } as const;

const frame: RoadSpot = { x: 0, y: 0, z: 0, yaw: 0 };
const rod = { covered: 0, bands: 0 };

/** Stands a piece on the new road, `along` it from its start and `aside` of its middle, `up` over it. */
function lay(mesh: THREE.Object3D, along: number, aside = 0, up = 0): void {
  ditchFrame(TOWN_BRIDGE, along, frame);
  const at = beside(frame, aside, 0);
  mesh.position.set(at.x, frame.y + up, at.z);
  mesh.rotation.y = frame.yaw;
}

/**
 * Bridge Builder's pieces while the game is on: the ditches across the new
 * road, each as wide as the game dealt it; the planks laid over them, the
 * newest lowered into its place; Hazel's rod across the open gap, a band at
 * a time as she measures and whole while the planks are offered; and a plank
 * tried that does not fit, held over the gap for a moment to show why.
 */
export function BridgePieces() {
  const ditches = useMemo(() => shapesOf(buildDitch), []);
  const planks = useMemo(() => shapesOf(buildPlank), []);
  const rods = useMemo(() => shapesOf(buildRuler), []);
  useEffect(
    () => () => {
      ditches.dispose();
      planks.dispose();
      rods.dispose();
    },
    [ditches, planks, rods],
  );

  const ditchMeshes = useRef<(THREE.Mesh | null)[]>([]);
  const plankMeshes = useRef<(THREE.Mesh | null)[]>([]);
  const rodMesh = useRef<THREE.Mesh>(null);
  const triedMesh = useRef<THREE.Mesh>(null);
  const held = useRef({ tried: 0, triedAt: -10 });

  useEffect(
    () =>
      gameEvents.on("activity-event", (activity) => {
        if (activity.game !== "bridging") return;
        const { event } = activity;
        if (event.type === "slip") {
          held.current.tried = event.chosen;
          held.current.triedAt = runtime.time;
        }
        if (event.type !== "laid" && event.type !== "across") return;
        const game = gameOn("bridging");
        const ditch = game?.ditches[event.ditch];
        if (!ditch) return;
        ditchFrame(TOWN_BRIDGE, ditch.along + ditch.width / 2, frame);
        // Gold from a plank as it is chosen, and confetti over a ditch once the digger is across.
        if (event.type === "laid") spawnBurst({ x: frame.x, y: frame.y + 1.2, z: frame.z, count: 10, colors: GOLD, speed: 2.4, lift: 1.8, gravity: 6, life: 0.7, size: 0.2 });
        else spawnBurst({ x: frame.x, y: frame.y + 1.4, z: frame.z, count: 24, colors: CONFETTI, speed: 4, lift: 3, gravity: 6, life: 1.2, size: 0.24 });
      }),
    [],
  );

  useFrame(() => {
    const h = held.current;
    const game = gameOn("bridging");
    const numbered = game ? BRIDGING.rounds[game.round - 1].numbers : false;

    for (let d = 0; d < DITCHES; d++) {
      const ditch = game?.ditches[d];
      const mesh = ditchMeshes.current[d];
      if (mesh) {
        mesh.visible = ditch !== undefined;
        if (ditch) {
          mesh.geometry = ditches.of(ditch.width);
          lay(mesh, ditch.along);
        }
      }
      let covered = 0;
      for (let k = 0; k < PLANKS; k++) {
        const plank = plankMeshes.current[d * PLANKS + k];
        const length = ditch?.laid[k];
        if (plank) plank.visible = length !== undefined;
        if (!game || !ditch || length === undefined) continue;
        if (plank) {
          // The plank just chosen is lowered into its place; every other lies there.
          const newest = game.phase === "lay" && d === game.at && k === ditch.laid.length - 1;
          plank.geometry = planks.of(length, numbered);
          lay(plank, ditch.along + covered, 0, newest ? plankDrop(game.played - game.since) : 0);
        }
        covered += length;
      }
    }

    // Hazel's rod, over the gap still open in the ditch the digger is at.
    const here = game?.ditches[game.at];
    if (game && here) rodNow(game, rod);
    const bands = game && here ? rod.bands : 0;
    if (rodMesh.current) {
      rodMesh.current.visible = bands > 0;
      if (here && bands > 0) {
        rodMesh.current.geometry = rods.of(bands);
        lay(rodMesh.current, here.along + rod.covered, ROD_ASIDE);
      }
    }

    // A plank tried that does not fit: down over the gap, held there, and away again.
    const since = runtime.time - h.triedAt;
    const showing = game !== null && here !== undefined && game.phase === "choose" && since >= 0 && since < TRIED.time;
    if (triedMesh.current) {
      triedMesh.current.visible = showing;
      if (game && here && showing) {
        const coming = Math.min(1, since / TRIED.moves);
        const going = Math.min(1, Math.max(0, (since - (TRIED.time - TRIED.moves)) / TRIED.moves));
        const up = TRIED.hover + (TRIED.from - TRIED.hover) * Math.max(1 - coming * coming * (3 - 2 * coming), going * going * (3 - 2 * going));
        triedMesh.current.geometry = planks.of(h.tried, numbered);
        lay(triedMesh.current, here.along + rod.covered, 0, up);
      }
    }
    if (!game) h.triedAt = -10;
  });

  return (
    <>
      {Array.from({ length: DITCHES }, (_, d) => (
        <mesh
          key={`ditch ${d}`}
          name="a ditch"
          ref={(mesh) => {
            ditchMeshes.current[d] = mesh;
          }}
          material={propMaterial}
          visible={false}
          receiveShadow
        />
      ))}
      {Array.from({ length: DITCHES * PLANKS }, (_, i) => (
        <mesh
          key={`plank ${i}`}
          name="a plank"
          ref={(mesh) => {
            plankMeshes.current[i] = mesh;
          }}
          material={propMaterial}
          visible={false}
          castShadow
          receiveShadow
        />
      ))}
      <mesh name="Hazel's measuring rod" ref={rodMesh} material={propMaterial} visible={false} />
      <mesh name="a plank being tried" ref={triedMesh} material={propMaterial} visible={false} castShadow />
    </>
  );
}
