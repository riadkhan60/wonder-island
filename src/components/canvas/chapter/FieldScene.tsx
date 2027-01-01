"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { Physics } from "@react-three/rapier";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { fieldShot, type FieldEvent, type FieldState } from "@/game/chapter/field";
import { FIELD_WORLD } from "@/game/chapter/fieldPlaces";
import { FLIERS, WALKERS } from "@/game/chapter/formations";
import { whoIsAt } from "@/game/chapter/whoIsAt";
import { PLAYER } from "@/game/config/player";
import { clamp } from "@/game/core/math";
import { handsOn } from "@/game/input/input";
import { gameEvents } from "@/game/state/events";
import { useGameStore } from "@/game/state/gameStore";
import { runtime } from "@/game/state/runtime";
import { TREE_KINDS } from "@/game/world/airfield/scenery";
import { CameraRig, lessMotion } from "../camera/CameraRig";
import { Player } from "../characters/Player";
import { BlobShadow } from "../effects/BlobShadow";
import { Particles } from "../effects/Particles";
import { spawnBurst } from "../effects/particleBus";
import { Instanced } from "../lib/Instanced";
import { FRAME } from "../lib/frameOrder";
import { getBlobShadowMaterial, sceneryMaterial } from "../lib/materials";
import { SceneWorldProvider } from "../lib/sceneWorld";
import { useQuality } from "../lib/useQuality";
import { Haze } from "../upgrades/Haze";
import { UnderEverybody } from "../upgrades/UnderEverybody";
import { Balloon } from "../world/Balloon";
import { SolidBodies } from "../world/Colliders";
import { Lights } from "../world/Lights";
import { Signpost } from "../world/Signpost";
import { Sky } from "../world/Sky";
import { Terrain } from "../world/Terrain";
import { Water } from "../world/Water";
import { buildTree } from "../worlds/airfield/growing";
import { ChapterReady } from "./ChapterReady";
import { chapterView, clearView } from "./chapterView";
import type { ChapterStock } from "./chapterWork";
import { Crowd } from "./Crowd";
import { CrowdShadows, floorInTheField, slopeInTheField } from "./crowdShadows";
import { Drawn } from "./Drawn";
import { CROWD_DETAIL } from "./families";
import { petalsAt } from "./fieldFlowers";
import { FIELD_LOOK } from "./fieldLook";
import { FieldShown } from "./fieldShown";
import { fieldSparkles } from "./fieldSparkles";
import { buildFieldTrunks, fieldTrees, placeFieldTree } from "./fieldThings";
import { FlowerField } from "./flowerField";
import { MilosLight } from "./milosLight";
import { Snoozes } from "./snoozes";

const SCENE = { world: FIELD_WORLD, look: FIELD_LOOK };
/** Physics runs at a fixed 60 steps per second, as on every island; and when a picture comes late it makes up for it, but for no more than so many seconds (its own limit). */
const PHYSICS_STEP = 1 / 60;
const PHYSICS_MOST = 0.5;

/** Friendship Field as it is just now. */
function fieldNow(): FieldState | null {
  const { chapter } = useGameStore.getState();
  return chapter?.stage === "field" ? chapter.field : null;
}

/**
 * Runs the field every frame: moves the rules on with where Milo is and what
 * he does, works out how everybody is to be seen, and has the camera look from
 * where a shape or a picture of flowers is seen best.
 */
function Running({ stock }: { stock: ChapterStock }) {
  const [shown] = useState(() => new FieldShown());
  const size = useThree((state) => state.size);
  const happened = useRef<FieldEvent[]>([]);
  const hopped = useRef(false);
  const touched = useRef(false);
  useEffect(() => gameEvents.on("field-event", (event) => void happened.current.push(event)), []);
  useEffect(
    () =>
      gameEvents.on("jump", () => {
        hopped.current = true;
      }),
    [],
  );
  useEffect(
    () =>
      gameEvents.on("view-tap", (at) => {
        touched.current = true;
        const who = runtime.field && whoIsAt(at, runtime.field.crowd.figures, runtime.seen, size.width / Math.max(1, size.height), size.height);
        if (who) useGameStore.getState().tapFriend(who);
      }),
    [size],
  );
  useEffect(
    () => () => {
      runtime.shot = null;
      runtime.camera.stepsBack = false;
      clearView();
    },
    [],
  );

  useFrame((three, rawDelta) => {
    const game = useGameStore.getState();
    const going = game.phase === "playing" && game.worldReady;
    const { view, player } = runtime;
    const calm = lessMotion?.matches ?? false;
    if (going) {
      const milo = { x: view.x, y: view.y, z: view.z, yaw: player.yaw };
      game.tickField(runtime.time, { milo, hands: handsOn(), hopped: hopped.current, touched: touched.current, calm, passed: clamp(rawDelta, 0, PHYSICS_MOST), ready: (world) => stock.has({ kind: "family", world }) });
      hopped.current = touched.current = false;
    }
    const field = fieldNow();
    if (!field || !runtime.field) return;
    shown.go(runtime.field.crowd, going ? clamp(rawDelta, 0, 0.1) : 0, calm);
    for (const event of happened.current.splice(0)) for (const sparkles of fieldSparkles(event, { milo: view, flower: petalsAt(field.picture, view) })) spawnBurst(sparkles);
    const { width, height } = three.size;
    runtime.shot = fieldShot(field, width / Math.max(1, height), calm, runtime.room ?? undefined);
    // Two by two they reach far back behind him.
    runtime.camera.stepsBack = field.call?.kind === "line";
  }, FRAME.crowd);
  return null;
}

/** All the flowers: how far they are open, and the little ones that stand round Milo. */
function Flowers() {
  const { tier } = useQuality();
  const gl = useThree((state) => state.gl);
  return (
    <Drawn
      key={tier}
      make={() => new FlowerField(runtime.field!.meadow, fieldNow()?.picture ?? 0, tier, gl)}
      draw={(flowers, { camera }) => {
        const field = fieldNow();
        if (field && runtime.field) flowers.draw({ meadow: runtime.field.meadow, nth: field.picture, milo: runtime.view, camera: camera.position, yaw: runtime.camera.yaw, now: runtime.time });
      }}
    />
  );
}

/** The trees at the rim of the field. */
function Trees() {
  const shapes = useMemo(() => ({ pine: buildTree("pine"), oak: buildTree("oak"), birch: buildTree("birch") }), []);
  useEffect(() => () => Object.values(shapes).forEach((geometry) => geometry.dispose()), [shapes]);
  return TREE_KINDS.map((kind) => <Instanced key={kind} geometry={shapes[kind]} material={sceneryMaterial} items={fieldTrees[kind]} place={placeFieldTree} castShadow receiveShadow />);
}

/**
 * Friendship Field: a wide green plain with nothing on it but the balloon, for
 * all the animals of all the islands to run about on behind Milo, and for the
 * flowers that open wherever they have been.
 */
export function FieldScene({ stock }: { stock: ChapterStock }) {
  const paused = useGameStore((state) => state.phase === "paused");
  const { shadows } = useQuality();
  return (
    <SceneWorldProvider value={SCENE}>
      <color attach="background" args={[FIELD_LOOK.sky.horizon]} />
      <Haze place="field" look={FIELD_LOOK} />
      <Lights />
      <Sky />
      <Water />
      <Trees />
      <Running stock={stock} />
      <Suspense fallback={null}>
        <Physics timeStep={PHYSICS_STEP} gravity={[0, -PLAYER.gravity, 0]} paused={paused} interpolate updatePriority={FRAME.physics}>
          <Terrain />
          <SolidBodies build={buildFieldTrunks} />
          <Signpost />
          <Balloon />
          <Player />
          <ChapterReady stock={stock} />
        </Physics>
      </Suspense>
      <CameraRig />
      <Flowers />
      <Drawn make={() => new MilosLight()} draw={(light) => light.draw(runtime.view, runtime.time, lessMotion?.matches ?? false)} />
      <Drawn
        make={() => new CrowdShadows(getBlobShadowMaterial(), WALKERS.length + FLIERS.length)}
        draw={(soft) => soft.draw(chapterView.people, (world) => stock.crowd.has(world), floorInTheField, slopeInTheField)}
      />
      <Drawn make={() => new Snoozes()} draw={(snoozes, { camera }) => snoozes.draw(chapterView.people, camera, runtime.time, lessMotion?.matches ?? false)} />
      <Particles />
      {!shadows && <BlobShadow source={runtime.view} />}
      <UnderEverybody only="milo" />
      <Crowd stock={stock} most={CROWD_DETAIL.field} />
    </SceneWorldProvider>
  );
}
