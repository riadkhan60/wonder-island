"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useTouchMode } from "@/components/ui/hooks/useTouchMode";
import { smoothstep } from "@/game/core/math";
import type { HighLowState } from "@/game/logic/highLow";
import { gameEvents } from "@/game/state/events";
import { useGameStore } from "@/game/state/gameStore";
import { runtime } from "@/game/state/runtime";
import { MAST, supportHeight } from "@/game/world/airfield/layout";
import { WAITING_SKY } from "@/game/world/airfield/sites";
import { lessMotion } from "../../camera/CameraRig";
import { spawnBurst } from "../../effects/particleBus";
import { propMaterial, signMaterial } from "../../lib/materials";
import { landPress } from "../boards";
import { GOLD, gameOn, haloPulse, newHaloMaterial } from "../canyon/inPlay";
import { airfieldView } from "./airfieldView";
import { DUST, MARK_FRAME } from "./palette";
import { buildBetween, buildCard, buildCardFrame, buildGuides, buildHideout, buildStrip, SPAN, stripOf } from "./towerPieces";
import { CARD, cardMarks, CLOUD } from "./waiting";

/** As many planes as there ever are to wait at once. */
const MOST = 5;
const PLACES = Array.from({ length: MOST }, (_, i) => i);
const MARKS = ["pick", "lit"] as const;
/** How far over the middle of its card a plane has its wheels, and how far over those the middle of its cloud is. */
const WHEELS = CARD.halfHigh + CARD.gap;
const CLOUD_OVER = CLOUD.up - WHEELS;

/** How wide and how high the soft light behind the card is that is lit up to help. */
const LIGHT = { wide: 8.4, high: 6.2, behind: 0.5 } as const;
/** The part of the sky that a finger lands on: from the mast to the end of the row, and from the grass to over the highest plane. */
const BOARD = { wide: SPAN.to + 2, high: 27.5 } as const;

const matrix = new THREE.Matrix4();
const place = new THREE.Vector3();
const straight = new THREE.Quaternion();
const size = new THREE.Vector3();

/** What is only half to be seen: the lines across the sky, or the strip between two of them. */
function thinMaterial(name: string, opacity: number): THREE.MeshBasicMaterial {
  const material = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity, depthWrite: false });
  material.name = name;
  return material;
}

/** What of High and Low is there only while it is played. */
function Waiting() {
  const touch = useTouchMode();
  const models = useMemo(
    () => ({ cloud: buildHideout(), guides: buildGuides(), strip: buildStrip(), pick: buildCardFrame(MARK_FRAME.pick), lit: buildCardFrame(MARK_FRAME.lit), lines: thinMaterial("lines across the sky", 0.6), soft: thinMaterial("the strip between two numbers", 0.3), light: newHaloMaterial() }),
    [],
  );
  const held = useRef({
    /** The cards that have been written so far, by their numbers, and the plates by theirs. */
    cards: new Map<number, THREE.BufferGeometry>(),
    plates: new Map<string, THREE.BufferGeometry>(),
    /** Which planes stood on the ground last frame. */
    down: PLACES.map(() => true),
  });
  const cards = useRef<(THREE.Mesh | null)[]>([]);
  const clouds = useRef<THREE.InstancedMesh>(null);
  const frames = useRef<Record<(typeof MARKS)[number], THREE.Mesh | null>>({ pick: null, lit: null });
  const halo = useRef<THREE.Sprite>(null);
  const plates = useRef<THREE.Mesh>(null);
  const strip = useRef<THREE.Mesh>(null);

  useEffect(() => {
    const { cards, plates } = held.current;
    return () => {
      for (const model of [...Object.values(models), ...cards.values(), ...plates.values()]) model.dispose();
      cards.clear();
      plates.clear();
      document.body.style.cursor = "";
    };
  }, [models]);

  // Sparkles from the card of the plane that was called right.
  useEffect(
    () =>
      gameEvents.on("activity-event", (event) => {
        const { sky } = airfieldView;
        if (event.game !== "landing" || event.event.type !== "land" || !sky) return;
        const { n } = event.event;
        const column = sky.planes.findIndex((plane) => plane.n === n);
        if (column >= 0) spawnBurst({ ...sky.cardAt(column), z: WAITING_SKY.z + 0.5, count: 26, colors: GOLD, speed: 4.6, lift: 2.4, gravity: 5, life: 1.1, size: 0.42 });
      }),
    [],
  );

  useFrame(() => {
    const state: HighLowState | null = gameOn("landing");
    const { sky } = airfieldView;
    if (!state || !sky) return;
    const h = held.current;
    const calm = lessMotion?.matches ?? false;

    // --- The cards, and a puff of dust where a plane comes down. ---
    for (const i of PLACES) {
      const [mesh, plane] = [cards.current[i], sky.planes[i]];
      if (!mesh) continue;
      mesh.visible = plane !== undefined && plane.card > 0;
      if (!plane) continue;
      if (mesh.visible) {
        let card = h.cards.get(plane.n);
        if (!card) h.cards.set(plane.n, (card = buildCard(plane.n)));
        mesh.geometry = card;
        const { x, y } = sky.cardAt(i);
        mesh.position.set(x, y + WHEELS, WAITING_SKY.z);
        mesh.scale.y = smoothstep(0, 1, plane.card);
      }
      if (plane.down && !h.down[i]) {
        const { x } = sky.cardAt(i);
        spawnBurst({ x, y: supportHeight(x, WAITING_SKY.z) + 0.15, z: WAITING_SKY.z + 0.6, count: 12, colors: DUST, speed: 1.8, lift: 0.8, gravity: 2.6, life: 0.7, size: 0.34 });
      }
      h.down[i] = plane.down;
    }

    // --- The clouds. ---
    const mesh = clouds.current;
    if (mesh) {
      let count = 0;
      sky.planes.forEach(({ cloud }, i) => {
        if (cloud === 0) return;
        const { x, y } = sky.cloudAt(i);
        const big = smoothstep(0, 1, cloud);
        mesh.setMatrixAt(count++, matrix.compose(place.set(x, y - CLOUD_OVER * big, WAITING_SKY.z), straight, size.setScalar(big)));
      });
      mesh.count = count;
      mesh.instanceMatrix.needsUpdate = true;
    }

    // --- The frames round the card that is picked out and the one that is lit. ---
    const marks = cardMarks(state, !touch);
    for (const kind of MARKS) {
      const [frame, column] = [frames.current[kind], marks[kind]];
      if (!frame) continue;
      frame.visible = column !== null && sky.planes[column].card === 1;
      if (column === null) continue;
      const { x, y } = sky.cardAt(column);
      frame.position.set(x, y + WHEELS, WAITING_SKY.z);
    }
    if (halo.current) {
      halo.current.visible = marks.lit !== null && sky.planes[marks.lit].card === 1;
      if (marks.lit !== null) {
        const { x, y } = sky.cardAt(marks.lit);
        const pulse = haloPulse(calm ? 0 : runtime.time);
        halo.current.position.set(x, y, WAITING_SKY.z - LIGHT.behind);
        halo.current.scale.set(LIGHT.wide * pulse.size, LIGHT.high * pulse.size, 1);
        halo.current.material.opacity = pulse.bright;
      }
    }

    // --- The two numbers of the last round. ---
    const { rule } = state;
    for (const part of [plates.current, strip.current]) if (part) part.visible = rule.kind === "between";
    if (rule.kind !== "between") return;
    const { low, high } = rule;
    const key = `${low} ${high}`;
    let two = h.plates.get(key);
    if (!two) h.plates.set(key, (two = buildBetween(low, high)));
    if (plates.current) plates.current.geometry = two;
    if (strip.current) {
      const at = stripOf(low, high);
      strip.current.position.set(at.x, at.y, at.z);
      strip.current.scale.set(at.wide, at.high, 1);
    }
  });

  return (
    <>
      <group position={[MAST.x, MAST.y, WAITING_SKY.z]}>
        <mesh name="the lines across the sky" geometry={models.guides} material={models.lines} renderOrder={2} />
        <mesh name="the strip between two numbers" ref={strip} geometry={models.strip} material={models.soft} renderOrder={2} visible={false} />
        <mesh name="the two numbers" ref={plates} material={signMaterial} visible={false} />
      </group>
      {PLACES.map((i) => (
        <mesh key={i} name={`the card of plane ${i + 1}`} ref={(mesh) => void (cards.current[i] = mesh)} material={propMaterial} visible={false} />
      ))}
      <instancedMesh
        name="the clouds the planes wait in"
        ref={(mesh) => {
          clouds.current = mesh;
          if (mesh) mesh.count = 0;
        }}
        args={[models.cloud, propMaterial, MOST]}
        frustumCulled={false}
      />
      {MARKS.map((kind) => (
        <mesh key={kind} name={`the frame round a card: ${kind}`} ref={(mesh) => void (frames.current[kind] = mesh)} geometry={models[kind]} material={signMaterial} visible={false} />
      ))}
      <sprite ref={halo} material={models.light} renderOrder={3} visible={false} />
      <mesh
        name="where a finger lands on the sky"
        position={[MAST.x + BOARD.wide / 2, MAST.y + BOARD.high / 2, WAITING_SKY.z]}
        visible={false}
        {...landPress}
        onPointerMove={() => {
          document.body.style.cursor = gameOn("landing")?.phase === "play" ? "pointer" : "";
        }}
        onPointerOut={() => {
          document.body.style.cursor = "";
        }}
      >
        <planeGeometry args={[BOARD.wide, BOARD.high]} />
      </mesh>
    </>
  );
}

/** High and Low, beside the control tower: the numbers of the planes that wait to land, the clouds they wait in, and the lines that go across to them from the numbers of the mast. It is there only while the game is on. */
export function TowerGame() {
  const playing = useGameStore((s) => s.activity?.game.id === "landing");
  return playing && <Waiting />;
}
