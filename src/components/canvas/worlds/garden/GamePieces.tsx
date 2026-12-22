"use client";

import { useFrame, type ThreeEvent } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { expDamp } from "@/game/core/math";
import { drumLit } from "@/game/logic/beatAndRest";
import { DOUBLING } from "@/game/logic/doubleDew";
import { wingGlow } from "@/game/logic/matchingWings";
import { SLICING, type CakeShape } from "@/game/logic/petalCake";
import { PLANTING } from "@/game/logic/seedRows";
import { gameEvents } from "@/game/state/events";
import { useGameStore } from "@/game/state/gameStore";
import { runtime } from "@/game/state/runtime";
import { CAKE_TABLE, DEW_LEAVES, DRUM, PAINTING } from "@/game/world/garden/sites";
import { terrainHeight } from "@/game/world/garden/terrain";
import type { Point3 } from "@/game/world/types";
import { spawnBurst } from "../../effects/particleBus";
import { propMaterial, sceneryMaterial } from "../../lib/materials";
import { CONFETTI, frameStep, gameOn, GOLD } from "../canyon/inPlay";
import { shapesOf } from "../town/playKit";
import { PAINTS, PLAY } from "./palette";
import {
  buildBand,
  buildBeat,
  buildBoard,
  buildBud,
  buildButterflyBody,
  buildCakePart,
  buildCakeTable,
  buildCutter,
  buildDewLeaves,
  buildDrop,
  buildFurrow,
  buildLeafDrum,
  buildPlaceLight,
  buildPlate,
  buildRest,
  buildRowLine,
  buildSeed,
  buildSprout,
  buildSquare,
  buildSquareFrame,
  buildWingPaper,
  furrowLength,
} from "./pieces";
import {
  BAND_SPOTS,
  BOARD,
  CAKE,
  cakeAside,
  cutterAt,
  dropSpot,
  flyAway,
  halvesOf,
  MOST_SEEDS,
  MOST_SQUARES,
  placeAt,
  placeShown,
  placeSpot,
  quartersOf,
  ROW,
  seedSpot,
  sightsOf,
  squareAt,
  squareSpot,
  type StandingGame,
} from "./play";

/** How far a pointer may move and still be a tap, in pixels: further, and it is a drag of the view. */
const TAP_SLOP = 8;
/** How quickly pieces pop up and slide, as rates per second. */
const POP = 9;

// Kept between frames, so that nothing is made anew in each.
const piece = new THREE.Object3D();
const group = new THREE.Matrix4();
const hinge = new THREE.Matrix4();
const matrix = new THREE.Matrix4();
const colour = new THREE.Color();
const spot: Point3 = { x: 0, y: 0, z: 0 };
const flat = { x: 0, y: 0 };

/** Puts instance `i` of `mesh` somewhere, at a size and turned about the upright. */
function put(mesh: THREE.InstancedMesh, i: number, at: Point3, size = 1, yaw = 0): void {
  piece.position.set(at.x, at.y, at.z);
  piece.rotation.set(0, yaw, 0);
  piece.scale.setScalar(size);
  piece.updateMatrix();
  mesh.setMatrixAt(i, piece.matrix);
}

/** Draws the first `count` of `mesh`, or takes it off the scene. */
function show(mesh: THREE.InstancedMesh, count: number): void {
  mesh.count = count;
  mesh.visible = count > 0;
  if (count === 0) return;
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
}

/** A kit of pieces, built once, and let go of once it is no longer drawn. */
function useKit<K extends Record<string, THREE.BufferGeometry>>(build: () => K): K {
  const [kit] = useState(build);
  useEffect(() => () => Object.values(kit).forEach((geometry) => geometry.dispose()), [kit]);
  return kit;
}

/** Vegetables in rows: the furrows, the seeds in them, and the sprouts of the rows counted so far. */
function Patch() {
  const kit = useKit(() => ({ furrow: buildFurrow(), seed: buildSeed(), sprout: buildSprout() }));
  const furrows = useRef<THREE.InstancedMesh>(null);
  const seeds = useRef<THREE.InstancedMesh>(null);
  const sprouts = useRef<THREE.InstancedMesh>(null);
  const grown = useRef(new Float32Array(PLANTING.mostRows));

  useFrame((_, rawDelta) => {
    const [f, s, g] = [furrows.current, seeds.current, sprouts.current];
    if (!f || !s || !g) return;
    const game = gameOn("planting");
    if (!game) {
      grown.current.fill(0);
      for (const mesh of [f, s, g]) show(mesh, 0);
      return;
    }
    const dt = frameStep(rawDelta);
    let [seedCount, sproutCount] = [0, 0];
    for (let row = 0; row < game.rows; row++) {
      const up = game.phase !== "set" && row < game.counted;
      const size = (grown.current[row] = up ? expDamp(grown.current[row], 1, POP, dt) : 0);
      const [a, b] = [seedSpot(game.rows, game.each, row, 0), seedSpot(game.rows, game.each, row, game.each - 1)];
      piece.position.set((a.x + b.x) / 2, (a.y + b.y) / 2, a.z);
      piece.rotation.set(0, 0, 0);
      piece.scale.set(furrowLength(game.each), 1, 1);
      piece.updateMatrix();
      f.setMatrixAt(row, piece.matrix);
      for (let i = 0; i < game.each; i++) {
        seedSpot(game.rows, game.each, row, i, spot);
        if (up) put(g, sproutCount++, spot, Math.max(0.05, size), (row * 7 + i * 3) % 6);
        else put(s, seedCount++, spot, 1, 0);
      }
    }
    for (let row = game.rows; row < PLANTING.mostRows; row++) grown.current[row] = 0;
    show(f, game.rows);
    show(s, seedCount);
    show(g, sproutCount);
  });

  return (
    <>
      <instancedMesh name="the furrows" ref={furrows} args={[kit.furrow, propMaterial, PLANTING.mostRows]} frustumCulled={false} visible={false} receiveShadow />
      <instancedMesh name="the seeds" ref={seeds} args={[kit.seed, propMaterial, MOST_SEEDS]} frustumCulled={false} visible={false} castShadow />
      <instancedMesh name="the sprouts" ref={sprouts} args={[kit.sprout, propMaterial, MOST_SEEDS]} frustumCulled={false} visible={false} castShadow />
    </>
  );
}

/** Ember's two leaves, which are always there, and the drops on them while Double Dew is on. */
function DewLeaves() {
  const kit = useKit(() => ({ leaves: buildDewLeaves(), drop: buildDrop() }));
  const drops = useRef<THREE.InstancedMesh>(null);
  const sizes = useRef([new Float32Array(DOUBLING.most), new Float32Array(DOUBLING.most)]);

  useFrame((_, rawDelta) => {
    const mesh = drops.current;
    if (!mesh) return;
    const game = gameOn("doubling");
    const dt = frameStep(rawDelta);
    const now = runtime.time;
    let count = 0;
    for (const [leaf, side] of [[0, -1], [1, 1]] as const) {
      const here = game ? (leaf === 0 ? game.left : game.right) : 0;
      for (let i = 0; i < DOUBLING.most; i++) {
        const size = (sizes.current[leaf][i] = game ? expDamp(sizes.current[leaf][i], i < here ? 1 : 0, POP, dt) : 0);
        if (size < 0.03) continue;
        dropSpot(side, i, spot);
        // The drops of two leaves that are the same bob together, twin by twin.
        if (game && game.phase !== "set") spot.y += Math.max(0, Math.sin(now * 5 - i * 0.6)) * 0.22;
        put(mesh, count++, spot, size);
      }
    }
    show(mesh, count);
  });

  return (
    <>
      <mesh geometry={kit.leaves} material={sceneryMaterial} position={[DEW_LEAVES.x, terrainHeight(DEW_LEAVES.x, DEW_LEAVES.z), DEW_LEAVES.z]} castShadow receiveShadow />
      <instancedMesh name="the drops" ref={drops} args={[kit.drop, propMaterial, DOUBLING.most * 2]} frustumCulled={false} visible={false} castShadow />
    </>
  );
}

/** Bert's board, and the paper butterfly on it while Matching Wings is on: his wing on the left, the child's on the right. */
function Butterfly() {
  const kit = useKit(() => ({ board: buildBoard(), body: buildButterflyBody(), square: buildSquare(), frame: buildSquareFrame(), tap: new THREE.PlaneGeometry(BOARD.halfWide * 2, BOARD.halfHigh * 2) }));
  const papers = useMemo(() => shapesOf(buildWingPaper), []);
  useEffect(() => () => papers.dispose(), [papers]);
  const body = useRef<THREE.Mesh>(null);
  const wings = useRef<(THREE.Mesh | null)[]>([null, null]);
  const squares = useRef<THREE.InstancedMesh>(null);
  const frames = useRef<THREE.InstancedMesh>(null);

  useFrame(() => {
    const [b, s, f, [left, right]] = [body.current, squares.current, frames.current, wings.current];
    if (!b || !s || !f || !left || !right) return;
    const game = gameOn("mirroring");
    b.visible = left.visible = right.visible = game !== null;
    if (!game) {
      show(s, 0);
      show(f, 0);
      return;
    }
    const { rows, cols } = game;
    const away = flyAway(game.phase === "paint" ? 0 : game.phase === "flap" ? game.played - game.since : 0);
    // The last one of all stays on the board, and beats its wings there.
    const fold = game.phase === "finish" || game.phase === "done" ? Math.abs(Math.sin(runtime.time * 5)) * 0.7 : away.fold;
    piece.position.set(BOARD.x + away.off, BOARD.y + away.up, BOARD.z + BOARD.face + 0.03);
    piece.rotation.set(0, 0, 0);
    piece.scale.setScalar(1);
    piece.updateMatrix();
    group.copy(piece.matrix);
    b.position.copy(piece.position);
    let count = 0;
    for (const side of [-1, 1] as const) {
      hinge.makeRotationY(-side * fold).premultiply(group);
      const wing = side < 0 ? left : right;
      wing.geometry = papers.of(rows, cols);
      wing.position.copy(b.position);
      // The paper is the same both sides, so Bert's wing is the child's turned half round.
      wing.rotation.set(0, (side < 0 ? Math.PI : 0) - side * fold, 0);
      const paints = side < 0 ? game.pattern : game.wing;
      paints.forEach((paint, cell) => {
        squareSpot(rows, cols, cell, side, flat);
        matrix.makeTranslation(flat.x, flat.y, 0.05).premultiply(hinge);
        s.setMatrixAt(count, matrix);
        s.setColorAt(count++, colour.set(paint === 0 ? PLAY.plain : PAINTS[paint - 1]));
      });
    }
    show(s, count);
    let framed = 0;
    if (game.phase === "paint") {
      const put1 = (cell: number, color: string, size: number) => {
        squareSpot(rows, cols, cell, 1, flat);
        spot.x = BOARD.x + flat.x;
        spot.y = BOARD.y + flat.y;
        spot.z = BOARD.z + BOARD.face + 0.1 + framed * 0.02;
        put(f, framed, spot, size);
        f.setColorAt(framed++, colour.set(color));
      };
      put1(game.at, PLAY.brush, 1);
      const help = wingGlow(game);
      if (help !== null) put1(help, PLAY.help, 1.06 + Math.sin(runtime.time * 5) * 0.06);
    }
    show(f, framed);
  });

  const onTap = (event: ThreeEvent<MouseEvent>) => {
    const store = useGameStore.getState();
    const game = gameOn("mirroring");
    if (!game || store.phase !== "playing" || event.delta > TAP_SLOP) return;
    const cell = squareAt(game.rows, game.cols, event.point.x, event.point.y);
    if (cell < 0) return;
    event.stopPropagation();
    store.tapActivity(cell);
  };

  return (
    <>
      <mesh geometry={kit.board} material={sceneryMaterial} position={[BOARD.x, terrainHeight(PAINTING.x, PAINTING.z), BOARD.z]} castShadow receiveShadow />
      <mesh name="the butterfly" ref={body} geometry={kit.body} material={propMaterial} visible={false} castShadow />
      {[0, 1].map((i) => (
        <mesh
          key={i}
          name={i === 0 ? "Bert's wing" : "the child's wing"}
          ref={(mesh) => {
            wings.current[i] = mesh;
          }}
          geometry={papers.of(3, 2)}
          material={propMaterial}
          visible={false}
        />
      ))}
      <instancedMesh name="the squares" ref={squares} args={[kit.square, propMaterial, MOST_SQUARES * 2]} frustumCulled={false} visible={false} />
      <instancedMesh name="the frames" ref={frames} args={[kit.frame, propMaterial, 2]} frustumCulled={false} visible={false} />
      <mesh name="where the board is tapped" geometry={kit.tap} position={[BOARD.x, BOARD.y, BOARD.z + BOARD.face + 0.12]} visible={false} onClick={onTap} />
    </>
  );
}

/** Barnaby's table and the cake on it, whole between games; the cutter, and the plate of the third round. */
function Cake() {
  const kit = useKit(() => ({ table: buildCakeTable(), cutter: buildCutter(), plate: buildPlate() }));
  /** Halves by shape and by how far the cut is from the middle, in stops; quarters by the angle of the cut. */
  const cut = useMemo(
    () => ({
      halves: shapesOf((shape: CakeShape, off: number, part: number) => buildCakePart(halvesOf(shape, off * CAKE.stop)[part])),
      quarters: shapesOf((angle: number, part: number) => buildCakePart(quartersOf(SLICING.angles[angle])[part])),
      ways: SLICING.angles.map((degrees) => quartersOf(degrees).map((part) => part.away)),
    }),
    [],
  );
  useEffect(
    () => () => {
      cut.halves.dispose();
      cut.quarters.dispose();
    },
    [cut],
  );
  const parts = useRef<(THREE.Mesh | null)[]>([]);
  const cutter = useRef<THREE.Mesh>(null);
  const plate = useRef<THREE.Mesh>(null);
  /** How far each quarter is on its way to the plate, and how high the cutter is held and where. */
  const moving = useRef({ served: new Float32Array(SLICING.parts), x: 0, turn: 0, apart: 0 });

  useFrame((_, rawDelta) => {
    const [c, p] = [cutter.current, plate.current];
    if (!c || !p) return;
    const m = moving.current;
    const dt = frameStep(rawDelta);
    const game = gameOn("slicing");
    const apart = game !== null && game.phase !== "set";
    m.apart = apart ? expDamp(m.apart, 1, 6, dt) : 0;
    c.visible = game !== null && game.round < 3;
    p.visible = game?.round === 3;
    if (game && game.round < 3) {
      const to = cutterAt(game);
      m.x = expDamp(m.x, to.x, POP, dt);
      m.turn = expDamp(m.turn, to.turn, POP, dt);
      c.position.set(CAKE_TABLE.x + m.x, CAKE.y + m.apart * 1.1, CAKE_TABLE.z);
      c.rotation.y = m.turn;
    }
    const quarters = game !== null && game.round > 1;
    const angle = game?.round === 2 ? game.at : SLICING.angles.indexOf(90);
    parts.current.forEach((mesh, i) => {
      if (!mesh) return;
      mesh.visible = quarters || i < 2;
      if (!mesh.visible) return;
      const aside = game ? cakeAside(game) : 0;
      if (!quarters) {
        mesh.geometry = cut.halves.of(game?.shape ?? "round", game && apart ? game.at - game.want : 0, i);
        mesh.position.set(CAKE_TABLE.x + aside + (i === 0 ? -1 : 1) * CAKE.apart * m.apart * 0.7, CAKE.y, CAKE_TABLE.z);
        mesh.scale.setScalar(1);
        return;
      }
      mesh.geometry = cut.quarters.of(angle, i);
      const [ax, az] = cut.ways[angle][i];
      if (game.round === 2) {
        // It comes cut across the middle once already, so the first cut shows.
        mesh.position.set(CAKE_TABLE.x + ax * CAKE.apart * m.apart, CAKE.y, CAKE_TABLE.z - az * CAKE.apart * m.apart - Math.sign(az) * 0.04);
        mesh.scale.setScalar(1);
        return;
      }
      const on = (m.served[i] = expDamp(m.served[i], i < game.at ? 1 : 0, 7, dt));
      mesh.position.set(CAKE_TABLE.x - CAKE.aside + on * 2 * CAKE.aside + ax * 0.05, CAKE.y + 0.05 * on + Math.sin(on * Math.PI) * 0.5, CAKE_TABLE.z - az * 0.05);
      mesh.scale.setScalar(CAKE.served);
    });
    if (game?.round !== 3) m.served.fill(0);
  });

  return (
    <>
      <mesh geometry={kit.table} material={sceneryMaterial} position={[CAKE_TABLE.x, terrainHeight(CAKE_TABLE.x, CAKE_TABLE.z), CAKE_TABLE.z]} castShadow receiveShadow />
      {[0, 1, 2, 3].map((i) => (
        <mesh
          key={i}
          name={`a part of the cake ${i + 1}`}
          ref={(mesh) => {
            parts.current[i] = mesh;
          }}
          geometry={cut.halves.of("round", 0, i % 2)}
          material={propMaterial}
          position={[CAKE_TABLE.x, CAKE.y, CAKE_TABLE.z]}
          visible={i < 2}
          castShadow
        />
      ))}
      <mesh name="the cutter" ref={cutter} geometry={kit.cutter} material={propMaterial} visible={false} castShadow />
      <mesh name="the plate" ref={plate} geometry={kit.plate} material={propMaterial} position={[CAKE_TABLE.x + CAKE.aside, CAKE.y - 0.03, CAKE_TABLE.z]} visible={false} receiveShadow />
    </>
  );
}

const MOST_PLACES = 8;
/** Half the length of the line the places hang on. */
const LINE_HALF = 4.1;

/** Griff's drum and the line behind it; while Beat and Rest is on, the places of the row with the light running along them, and in the third round the band. */
function LeafDrum() {
  const kit = useKit(() => ({
    drum: buildLeafDrum(),
    line: buildRowLine(LINE_HALF, ROW.y - terrainHeight(DRUM.x, DRUM.z)),
    beat: buildBeat(),
    rest: buildRest(),
    bud: buildBud(),
    light: buildPlaceLight(),
    band0: buildBand(0),
    band1: buildBand(1),
    band2: buildBand(2),
    tap: new THREE.PlaneGeometry(LINE_HALF * 2, 1.6),
  }));
  const beats = useRef<THREE.InstancedMesh>(null);
  const rests = useRef<THREE.InstancedMesh>(null);
  const buds = useRef<THREE.InstancedMesh>(null);
  const lights = useRef<THREE.InstancedMesh>(null);
  const drum = useRef<THREE.Mesh>(null);
  const band = useRef<(THREE.Mesh | null)[]>([]);
  /** How lately the drum was tapped, from 1 down to 0. */
  const struck = useRef(0);

  useEffect(
    () =>
      gameEvents.on("activity-event", (activity) => {
        if (activity.game === "drumming" && (activity.event.type === "tap" || (activity.event.type === "hear" && activity.event.beat))) struck.current = 1;
      }),
    [],
  );

  useFrame((_, rawDelta) => {
    const [b, r, u, l, d] = [beats.current, rests.current, buds.current, lights.current, drum.current];
    if (!b || !r || !u || !l || !d) return;
    const dt = frameStep(rawDelta);
    struck.current = expDamp(struck.current, 0, 10, dt);
    d.scale.set(1 + struck.current * 0.05, 1 - struck.current * 0.1, 1 + struck.current * 0.05);
    const game = gameOn("drumming");
    band.current.forEach((mesh, i) => {
      if (!mesh) return;
      mesh.visible = game?.round === 3;
      const playing = game?.phase === "band" || game?.phase === "finish";
      const base = terrainHeight(BAND_SPOTS[i].x, BAND_SPOTS[i].z);
      mesh.position.y = base + (playing ? struck.current * 0.35 : 0);
      mesh.rotation.z = playing ? Math.sin(runtime.time * 6 + i) * 0.12 : 0;
    });
    const count = [0, 0, 0, 0];
    if (game) {
      const lit = drumLit(game);
      const places = game.row.length;
      const running = game.phase === "listen" || game.phase === "turn" || game.phase === "make" || game.phase === "band";
      for (let i = 0; i < places; i++) {
        placeSpot(places, i, spot);
        const here = running && i === game.at;
        const shown = placeShown(game, i, lit);
        const beat = game.row[i];
        const [mesh, which] = !shown ? ([u, 2] as const) : beat ? ([b, 0] as const) : ([r, 1] as const);
        put(mesh, count[which]++, spot, here && shown && beat ? 1.18 : 1);
        const tapped = game.phase !== "listen" && game.phase !== "make" && game.phase !== "band" && game.tapped.includes(i);
        if (here || tapped) {
          put(l, count[3], spot, here ? 1 : 0.9);
          l.setColorAt(count[3]++, colour.set(tapped ? PLAY.tapped : PLAY.light));
        }
      }
    }
    show(b, count[0]);
    show(r, count[1]);
    show(u, count[2]);
    show(l, count[3]);
  });

  const onTap = (event: ThreeEvent<MouseEvent>) => {
    const store = useGameStore.getState();
    const game = gameOn("drumming");
    if (!game || store.phase !== "playing" || event.delta > TAP_SLOP) return;
    const place = placeAt(game.row.length, event.point.x, event.point.y);
    if (place < 0) return;
    event.stopPropagation();
    store.tapActivity(place);
  };

  const ground = terrainHeight(DRUM.x, DRUM.z);
  return (
    <>
      <mesh name="the leaf drum" ref={drum} geometry={kit.drum} material={sceneryMaterial} position={[DRUM.x, ground, DRUM.z]} castShadow receiveShadow />
      <mesh geometry={kit.line} material={sceneryMaterial} position={[DRUM.x, ground, DRUM.z - ROW.back]} castShadow />
      <instancedMesh name="the beats" ref={beats} args={[kit.beat, propMaterial, MOST_PLACES]} frustumCulled={false} visible={false} />
      <instancedMesh name="the rests" ref={rests} args={[kit.rest, propMaterial, MOST_PLACES]} frustumCulled={false} visible={false} />
      <instancedMesh name="the buds" ref={buds} args={[kit.bud, propMaterial, MOST_PLACES]} frustumCulled={false} visible={false} />
      <instancedMesh name="the light" ref={lights} args={[kit.light, propMaterial, MOST_PLACES]} frustumCulled={false} visible={false} />
      {[kit.band0, kit.band1, kit.band2].map((geometry, i) => (
        <mesh
          key={i}
          name={`the band ${i + 1}`}
          ref={(mesh) => {
            band.current[i] = mesh;
          }}
          geometry={geometry}
          material={propMaterial}
          position={[BAND_SPOTS[i].x, terrainHeight(BAND_SPOTS[i].x, BAND_SPOTS[i].z), BAND_SPOTS[i].z]}
          visible={false}
          castShadow
        />
      ))}
      <mesh name="where the row is tapped" geometry={kit.tap} position={[DRUM.x, ROW.y, DRUM.z - ROW.back + 0.2]} visible={false} onClick={onTap} />
    </>
  );
}

/** The middle of what a game is played with: where its sparkles come from. */
const MIDDLES: Readonly<Record<StandingGame, Point3>> = (() => {
  const middle = (id: StandingGame): Point3 => {
    const points = sightsOf(id, 1);
    const mean = (of: "x" | "y" | "z") => points.reduce((sum, p) => sum + p[of], 0) / points.length;
    return { x: mean("x"), y: mean("y") + 0.6, z: mean("z") };
  };
  return { planting: middle("planting"), doubling: middle("doubling"), mirroring: middle("mirroring"), slicing: middle("slicing"), drumming: middle("drumming") };
})();

/**
 * What the garden's five standing games are played with, each in its own
 * place, and the sparkles for something done well.
 */
export function GamePieces() {
  useEffect(
    () =>
      gameEvents.on("activity-event", (activity) => {
        switch (activity.game) {
          case "planting":
          case "doubling":
          case "mirroring":
          case "slicing":
          case "drumming": {
            const at = MIDDLES[activity.game];
            const { type } = activity.event;
            if (type === "finish") spawnBurst({ ...at, y: at.y + 0.8, count: 30, colors: CONFETTI, speed: 4.2, lift: 3, gravity: 5, life: 1.5, size: 0.26 });
            else if (type === "right" || type === "match") spawnBurst({ ...at, count: 18, colors: GOLD, speed: 3.2, lift: 2, gravity: 3, life: 1, size: 0.22 });
          }
        }
      }),
    [],
  );
  return (
    <>
      <Patch />
      <DewLeaves />
      <Butterfly />
      <Cake />
      <LeafDrum />
    </>
  );
}
