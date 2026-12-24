"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useTouchMode } from "@/components/ui/hooks/useTouchMode";
import type { LevelLoadState } from "@/game/logic/levelLoad";
import { useGameStore } from "@/game/state/gameStore";
import { runtime } from "@/game/state/runtime";
import { CARGO_PLANE } from "@/game/world/airfield/layout";
import type { Point3 } from "@/game/world/types";
import { lessMotion } from "../../camera/CameraRig";
import { at, merge } from "../../lib/geometry";
import { propMaterial, signMaterial } from "../../lib/materials";
import { nearPartsShaded } from "../../lib/nearShade";
import { loadPress } from "../boards";
import { frameStep, gameOn, haloPulse, newHaloMaterial } from "../canyon/inPlay";
import { buildCrate, buildFreighter, buildHoldFrame, FREIGHTER, holdSpot, type Loader } from "./cargo";
import { type Hold, holdMarks, LoadShown, RESTING } from "./crates";
import { MARK_FRAME } from "./palette";

const LOADERS: readonly Loader[] = ["rufus", "milo"];
/** As many crates of one of them as there ever are at once: two, and two more that are just leaving. */
const MOST = 4;

const matrix = new THREE.Matrix4();
const place = new THREE.Vector3();
const turned = new THREE.Quaternion();
const euler = new THREE.Euler(0, 0, 0, "YXZ");
const size = new THREE.Vector3();

const inTurn = ({ x, y, z }: Point3): [number, number, number] => [x, y, z];
/** The middle of a hold, just before the side of her that looks along +x. */
const before = ({ end, step }: Hold): [number, number, number] => [FREIGHTER.halfWide + 0.35, (FREIGHTER.floor + FREIGHTER.ceiling) / 2, holdSpot(end, step, 0).z];
/** How wide the soft light round the hold is that is lit up to help, how strong it is, and how strong over a crate that is in there: that must still be seen. */
const LIGHT = { wide: 2.9, strong: 0.8, over: 0.35 } as const;

/** What of Level Load is there only while it is played: the crates, what is picked out and lit, and the board a finger lands on. */
function Loading() {
  const touch = useTouchMode();
  const held = useRef({ shown: new LoadShown() });
  const crates = useRef<(THREE.InstancedMesh | null)[]>([]);
  const frames = useRef<Record<keyof typeof MARK_FRAME, THREE.Mesh | null>>({ pick: null, lit: null });
  const halo = useRef<THREE.Sprite>(null);
  const tipping = useRef<THREE.Group>(null);
  const models = useMemo(() => ({ body: buildFreighter(), crates: LOADERS.map(buildCrate), pick: buildHoldFrame(MARK_FRAME.pick), lit: buildHoldFrame(MARK_FRAME.lit), light: newHaloMaterial() }), []);
  useEffect(
    () => () => {
      for (const model of [models.body, ...models.crates, models.pick, models.lit, models.light]) model.dispose();
      document.body.style.cursor = "";
    },
    [models],
  );

  useFrame((_, rawDelta) => {
    const state: LevelLoadState | null = gameOn("balancing");
    if (!state) return;
    const { shown } = held.current;
    const calm = lessMotion?.matches ?? false;
    shown.show(state, frameStep(rawDelta), calm);
    if (tipping.current) tipping.current.rotation.x = shown.angle;
    LOADERS.forEach((whose, i) => {
      const mesh = crates.current[i];
      if (!mesh) return;
      let count = 0;
      for (const crate of shown.crates) {
        if (crate.whose !== whose || count >= MOST) continue;
        matrix.compose(place.set(crate.x, crate.y, crate.z), turned.setFromEuler(euler.set(crate.tilt, CARGO_PLANE.yaw, 0)), size.setScalar(crate.size));
        mesh.setMatrixAt(count++, matrix);
      }
      mesh.count = count;
      mesh.instanceMatrix.needsUpdate = true;
    });
    const marks = holdMarks(state, !touch);
    for (const kind of ["pick", "lit"] as const) {
      const [mesh, mark] = [frames.current[kind], marks[kind]];
      if (!mesh) continue;
      mesh.visible = mark !== null;
      if (mark) mesh.position.z = holdSpot(mark.end, mark.step, 0).z;
    }
    if (halo.current) {
      const pulse = haloPulse(calm ? 0 : runtime.time);
      halo.current.visible = marks.lit !== null;
      if (marks.lit) halo.current.position.set(...before(marks.lit));
      halo.current.scale.setScalar(LIGHT.wide * pulse.size);
      halo.current.material.opacity = pulse.bright * (marks.lit && state.ours.includes(marks.lit.step) ? LIGHT.over : LIGHT.strong);
    }
  });

  return (
    <>
      <group position={[CARGO_PLANE.x, CARGO_PLANE.y + FREIGHTER.foot, CARGO_PLANE.z]} rotation={[0, CARGO_PLANE.yaw, 0]}>
        <group ref={tipping}>
          <group position={[0, -FREIGHTER.foot, 0]}>
            <mesh name="the cargo plane that tips" geometry={models.body} material={propMaterial} castShadow receiveShadow />
            {(["pick", "lit"] as const).map((kind) => (
              <mesh key={kind} name={`the frame round the hold: ${kind}`} ref={(mesh) => void (frames.current[kind] = mesh)} geometry={models[kind]} material={signMaterial} visible={false} />
            ))}
            <sprite ref={halo} material={models.light} renderOrder={3} visible={false} />
          </group>
        </group>
      </group>
      {LOADERS.map((whose, i) => (
        <instancedMesh
          key={whose}
          name={`${whose}'s crates`}
          ref={(mesh) => {
            crates.current[i] = mesh;
            if (mesh) mesh.count = 0;
          }}
          args={[models.crates[i], propMaterial, MOST]}
          frustumCulled={false}
          castShadow
          receiveShadow
        />
      ))}
      <mesh
        name="where a finger lands on the cargo plane"
        position={[CARGO_PLANE.x, CARGO_PLANE.y + 2.7, CARGO_PLANE.z + FREIGHTER.halfWide + 0.05]}
        visible={false}
        {...loadPress}
        onPointerMove={() => {
          document.body.style.cursor = gameOn("balancing")?.phase === "play" ? "pointer" : "";
        }}
        onPointerOut={() => {
          document.body.style.cursor = "";
        }}
      >
        <planeGeometry args={[17, 6]} />
      </mesh>
    </>
  );
}

/** The big cargo plane on what she rests on: loaded evenly while nobody plays with her, and tipping with the crates of Level Load while that is on. */
export function CargoLoads() {
  const playing = useGameStore((s) => s.activity?.game.id === "balancing");
  const resting = useMemo(
    () => merge([buildFreighter(), ...RESTING.map(({ whose, spot: { end, step, level } }) => at(buildCrate(whose), { p: inTurn(holdSpot(end, step, level)) }))]),
    [],
  );
  useEffect(() => () => resting.dispose(), [resting]);
  return playing ? (
    <Loading />
  ) : (
    <mesh name="the cargo plane" ref={nearPartsShaded} position={[CARGO_PLANE.x, CARGO_PLANE.y, CARGO_PLANE.z]} rotation={[0, CARGO_PLANE.yaw, 0]} geometry={resting} material={propMaterial} castShadow receiveShadow />
  );
}
