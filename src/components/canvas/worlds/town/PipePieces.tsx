"use client";

import { useFrame, type ThreeEvent } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { PIPING, pipeGlow, type PipeKind } from "@/game/logic/pipeTunnels";
import { TOWN_ROADS } from "@/game/logic/townSite";
import { gameEvents } from "@/game/state/events";
import { useGameStore } from "@/game/state/gameStore";
import { FOUNTAIN } from "@/game/world/town/layout";
import { PIPE_YARD } from "@/game/world/town/sites";
import { spawnBurst } from "../../effects/particleBus";
import { propMaterial } from "../../lib/materials";
import { CONFETTI, frameStep, gameOn } from "../canyon/inPlay";
import { PIPEWORK } from "./palette";
import { buildOutlet, buildPipeCursor, buildPipeTile, buildPipeWater, buildSpray, buildTap, PIPE_TILE } from "./pieces";
import { tileAt, tileSpot, tileTurn, wet, yardShown } from "./playKit";
import { townView } from "./townView";

/** The kinds of tile, and those that carry water. */
const KINDS: readonly PipeKind[] = ["straight", "corner", "tee", "blank"];
const PIPED = KINDS.filter((kind): kind is Exclude<PipeKind, "blank"> => kind !== "blank");

/** The most tiles a yard has. */
const MOST = Math.max(...PIPING.rounds.map((round) => round.across * round.down));

/** How far a pointer may move between going down and coming up and still be a tap on a tile: further is a drag of the view. */
const TAP_SLOP = 8;

/** How fast the fountain's spray turns, in turns a second. */
const SPRAY_TURN = 0.06;

/** The yard's ground, and the height its tiles are tapped at: half way up their pipes. */
const GROUND = TOWN_ROADS.support(PIPE_YARD.x, PIPE_YARD.z);
const TAPPED_AT = PIPE_TILE.high + PIPE_TILE.pipe / 2;
const YARD = PIPE_YARD.ground;

const matrix = new THREE.Matrix4();
const turned = new THREE.Matrix4();
const spot = { x: 0, z: 0 };

/** The drops that leap from the fountain when the water first reaches it. */
const SPLASH = [PIPEWORK.spray, PIPEWORK.sprayFoot, "#ffffff"] as const;

/**
 * Pipe Tunnels' pieces. The yard's tiles lie in the square whether a game
 * is on or not, with the tap and the outlet at the yard's two ends: between
 * games the yard that waits to be turned, dry; while the game is on its own
 * yards, each tile turned the way the rules have it and turning a quarter at
 * a time, with the water in the pipes it has run into, tile by tile from the
 * tap; the frame round the tile the keys are on; the tile lit up to help, in
 * gold; and the fountain's spray once the water is through. A tap or click
 * on a tile turns it while the game is on: a pointer that moved on the way
 * is a drag of the view and turns nothing.
 */
export function PipePieces() {
  const kit = useMemo(
    () => ({
      plain: Object.fromEntries(KINDS.map((kind) => [kind, buildPipeTile(kind, "plain")])) as Record<PipeKind, THREE.BufferGeometry>,
      glow: Object.fromEntries(KINDS.map((kind) => [kind, buildPipeTile(kind, "glow")])) as Record<PipeKind, THREE.BufferGeometry>,
      water: Object.fromEntries(PIPED.map((kind) => [kind, buildPipeWater(kind)])) as Record<Exclude<PipeKind, "blank">, THREE.BufferGeometry>,
      cursor: buildPipeCursor(),
      tap: buildTap(),
      outlet: buildOutlet(),
      spray: buildSpray(),
      // What a tap lands on: the whole yard, flat, at the height of the pipes.
      yard: new THREE.PlaneGeometry(YARD.east - YARD.west, YARD.south - YARD.north).rotateX(-Math.PI / 2),
    }),
    [],
  );
  useEffect(
    () => () => {
      for (const geometry of [...Object.values(kit.plain), ...Object.values(kit.glow), ...Object.values(kit.water)]) geometry.dispose();
      for (const geometry of [kit.cursor, kit.tap, kit.outlet, kit.spray, kit.yard]) geometry.dispose();
    },
    [kit],
  );

  const tiles = useRef<Partial<Record<PipeKind, THREE.InstancedMesh | null>>>({});
  const waters = useRef<Partial<Record<PipeKind, THREE.InstancedMesh | null>>>({});
  const lit = useRef<THREE.Mesh>(null);
  const cursor = useRef<THREE.Mesh>(null);
  const tap = useRef<THREE.Mesh>(null);
  const outlet = useRef<THREE.Mesh>(null);
  const spray = useRef<THREE.Mesh>(null);
  const held = useRef({
    /** The yard the tiles were last drawn for, and how far round each is drawn, in quarter turns. */
    path: null as readonly number[] | null,
    turns: new Array<number>(MOST).fill(0),
  });

  useEffect(
    () =>
      gameEvents.on("activity-event", (activity) => {
        if (activity.game !== "piping") return;
        const { event } = activity;
        // Bright drops over the fountain as the pipes are joined, and confetti when the last yard is.
        if (event.type === "joined") spawnBurst({ x: FOUNTAIN.x, y: FOUNTAIN.y + 2.4, z: FOUNTAIN.z, count: 18, colors: SPLASH, speed: 3, lift: 3, gravity: 7, life: 1, size: 0.2 });
        if (event.type === "finish") spawnBurst({ x: FOUNTAIN.x, y: FOUNTAIN.y + 3, z: FOUNTAIN.z, count: 28, colors: CONFETTI, speed: 4.2, lift: 3.2, gravity: 6, life: 1.4, size: 0.26 });
      }),
    [],
  );

  useFrame((_, rawDelta) => {
    const h = held.current;
    const game = gameOn("piping");
    const board = yardShown(game);
    const dt = frameStep(rawDelta);
    const { water } = townView;

    // A new yard is laid as the rules deal it, and so is the waiting one when the game is over: its tiles do not spin into place.
    if (h.path !== board.path) {
      h.path = board.path;
      for (let cell = 0; cell < board.tiles.length; cell++) h.turns[cell] = board.tiles[cell].turn;
    }

    const glowing = game ? pipeGlow(game) : null;
    const counts: Partial<Record<PipeKind, number>> = {};
    const wetCounts: Partial<Record<PipeKind, number>> = {};
    for (let cell = 0; cell < board.tiles.length; cell++) {
      const tile = board.tiles[cell];
      h.turns[cell] = tileTurn(h.turns[cell], tile.turn, dt);
      tileSpot(board, cell, spot);
      matrix.makeTranslation(spot.x, GROUND, spot.z).multiply(turned.makeRotationY((-h.turns[cell] * Math.PI) / 2));
      if (cell === glowing) {
        // The tile to turn is drawn in gold, in the plain one's place.
        if (lit.current) {
          lit.current.geometry = kit.glow[tile.kind];
          matrix.decompose(lit.current.position, lit.current.quaternion, lit.current.scale);
        }
      } else {
        const mesh = tiles.current[tile.kind];
        const at = counts[tile.kind] ?? 0;
        if (mesh) mesh.setMatrixAt(at, matrix);
        counts[tile.kind] = at + 1;
      }
      // Water runs only in a game's own pipes.
      if (game && tile.kind !== "blank" && water.path === board.path && wet(water, cell)) {
        const mesh = waters.current[tile.kind];
        const at = wetCounts[tile.kind] ?? 0;
        if (mesh) mesh.setMatrixAt(at, matrix);
        wetCounts[tile.kind] = at + 1;
      }
    }
    for (const kind of KINDS) {
      for (const [mesh, count] of [
        [tiles.current[kind], counts[kind] ?? 0],
        [waters.current[kind], wetCounts[kind] ?? 0],
      ] as const) {
        if (!mesh) continue;
        mesh.visible = count > 0;
        mesh.count = count;
        mesh.instanceMatrix.needsUpdate = true;
      }
    }
    if (lit.current) lit.current.visible = glowing !== null;

    // The frame round the tile the keys are on, while there are pipes to turn.
    if (cursor.current) {
      cursor.current.visible = game !== null && game.phase === "turn";
      if (game) {
        tileSpot(board, game.cursor, spot);
        cursor.current.position.set(spot.x, GROUND, spot.z);
      }
    }
    // The tap at the way in and the outlet at the way out.
    if (tap.current) {
      tap.current.visible = true;
      tileSpot(board, board.from.cell, spot);
      tap.current.position.set(spot.x - PIPE_YARD.cell / 2, GROUND, spot.z);
    }
    if (outlet.current) {
      outlet.current.visible = true;
      tileSpot(board, board.to.cell, spot);
      outlet.current.position.set(spot.x + PIPE_YARD.cell / 2, GROUND, spot.z);
    }
    // The fountain plays once the water is through.
    if (spray.current) {
      spray.current.visible = townView.spray;
      if (townView.spray) spray.current.rotation.y += dt * SPRAY_TURN * 2 * Math.PI;
    }
  });

  const onTap = (event: ThreeEvent<MouseEvent>) => {
    const store = useGameStore.getState();
    const game = gameOn("piping");
    if (!game || store.phase !== "playing") return;
    // A pointer that moved on its way is a drag of the view, not a tap.
    if (event.delta > TAP_SLOP) return;
    const cell = tileAt(game.board, event.point.x, event.point.z);
    if (cell < 0) return;
    event.stopPropagation();
    store.tapActivity(cell);
  };

  return (
    <>
      {KINDS.map((kind) => (
        <instancedMesh
          key={`tiles ${kind}`}
          name={`the yard's ${kind} tiles`}
          ref={(mesh) => {
            tiles.current[kind] = mesh;
          }}
          args={[kit.plain[kind], propMaterial, MOST]}
          frustumCulled={false}
          visible={false}
          castShadow
          receiveShadow
        />
      ))}
      {PIPED.map((kind) => (
        <instancedMesh
          key={`water ${kind}`}
          name={`the water in the ${kind} pipes`}
          ref={(mesh) => {
            waters.current[kind] = mesh;
          }}
          args={[kit.water[kind], propMaterial, MOST]}
          frustumCulled={false}
          visible={false}
        />
      ))}
      <mesh name="the tile to turn" ref={lit} geometry={kit.glow.straight} material={propMaterial} visible={false} castShadow receiveShadow />
      <mesh name="the frame round a tile" ref={cursor} geometry={kit.cursor} material={propMaterial} visible={false} />
      <mesh name="the tap" ref={tap} geometry={kit.tap} material={propMaterial} visible={false} castShadow />
      <mesh name="the outlet" ref={outlet} geometry={kit.outlet} material={propMaterial} visible={false} castShadow />
      <mesh name="the fountain's spray" ref={spray} geometry={kit.spray} material={propMaterial} position={[FOUNTAIN.x, FOUNTAIN.y, FOUNTAIN.z]} rotation={[0, FOUNTAIN.yaw, 0]} visible={false} />
      <mesh
        name="where the yard is tapped"
        geometry={kit.yard}
        position={[(YARD.west + YARD.east) / 2, GROUND + TAPPED_AT, (YARD.north + YARD.south) / 2]}
        visible={false}
        onClick={onTap}
        onPointerOver={() => {
          if (gameOn("piping")) document.body.style.cursor = "pointer";
        }}
        onPointerOut={() => {
          document.body.style.cursor = "";
        }}
      />
    </>
  );
}
