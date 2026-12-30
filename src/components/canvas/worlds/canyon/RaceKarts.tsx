"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef, type RefObject } from "react";
import * as THREE from "three";
import { CANYON_ROADS } from "@/game/logic/canyonDriving";
import { CUP_FIELD, passengers } from "@/game/logic/cupField";
import { useGameStore } from "@/game/state/gameStore";
import { gameEvents } from "@/game/state/events";
import { useProgressStore } from "@/game/state/progressStore";
import { runtime } from "@/game/state/runtime";
import { roadSpot } from "@/game/world/canyon/circuit";
import { getBlobGeometry } from "../../effects/BlobShadow";
import { spawnBurst } from "../../effects/particleBus";
import { inBackground, workFor } from "../../lib/background";
import { CROWD_TOLERANCE, detailFor, sightScale, type Sight } from "../../lib/detail";
import { getBlobShadowMaterial, shadeTexture, solidMaterial } from "../../lib/materials";
import { useWorldLook } from "../../lib/sceneWorld";
import { simplifierReady } from "../../lib/simplify";
import { useQuality } from "../../lib/useQuality";
import { kartShade, kartShadow, wheelTurn } from "./drive";
import { drivingView, type DrawnKart } from "./drivingView";
import {
  comingInTurn,
  Comings,
  disposeShapes,
  familiesToReady,
  FIELD_ROOM,
  FieldArrivals,
  NEAR_WHEELS,
  NearShadows,
  newFieldShapes,
  readyField,
  shadowWheels,
  waitingTurn,
  type FieldReady,
} from "./field";
import { CONFETTI } from "./inPlay";
import { KART_DETAIL, KART_WHEELS, SMALL_LEVELS, buildKart, buildWheel } from "./karts";

/**
 * How long a turn at getting the field ready goes on for in the background,
 * while Milo is about the canyon, in milliseconds. It is a good deal longer
 * while a Cup waits for the field before its first word (see `waitingTurn`).
 */
const BACKGROUND_TURN = 6;

/** Where the confetti comes from as Milo crosses the line: from both sides of the road, a little way on, where he looks. */
const CONFETTI_FROM = [-1, 1].map((side) => roadSpot(12, side * 6.5));

const kartMatrix = new THREE.Matrix4();
const wheelMatrix = new THREE.Matrix4();
const step = new THREE.Matrix4();
const position = new THREE.Vector3();
const quaternion = new THREE.Quaternion();
const turned = new THREE.Euler(0, 0, 0, "YXZ");
const scale = new THREE.Vector3(1, 1, 1);
const lens = new THREE.Frustum();
const seen = new THREE.Matrix4();
const around = new THREE.Sphere();
/** How far any of a kart's wheels is from the middle of it, and as much again for the camera, which moves on after the karts are placed. */
const KART_REACH = 3;

/** A wheel on a kart: at its place under its arch, turned about the upright by `turn`, and rolled about its axle by `roll`. */
function wheelAt(side: number, wheel: (typeof KART_WHEELS)[keyof typeof KART_WHEELS], turn: number, roll: number): THREE.Matrix4 {
  wheelMatrix.copy(kartMatrix);
  wheelMatrix.multiply(step.makeTranslation(side * wheel.x, wheel.radius, wheel.z));
  if (turn !== 0) wheelMatrix.multiply(step.makeRotationY(turn));
  return wheelMatrix.multiply(step.makeRotationX(roll));
}

/** Where a kart is drawn, its body tipped with the ground, at `size` of its own. */
function placeKart({ place }: DrawnKart, size = 1): THREE.Matrix4 {
  const { x, y, z, yaw, pitch, roll } = place;
  return kartMatrix.compose(position.set(x, y, z), quaternion.setFromEuler(turned.set(pitch, yaw, roll, "YXZ")), scale.setScalar(size));
}

/** The levels of detail the wheels come in, and how many wheels of each size are drawn at each this frame. */
const wheelLevels = Array.from({ length: SMALL_LEVELS }, (_, level) => level);
const wheelCounts = wheelLevels.map(() => 0);

const shadowMatrix = new THREE.Matrix4();

/** The soft shadow under a kart: the characters' soft shadow, but the shape of a kart. */
function kartShadowMaterial(): THREE.MeshBasicMaterial {
  const material = getBlobShadowMaterial().clone();
  material.map = shadeTexture(kartShade);
  material.name = "kart-shadow";
  return material;
}

/**
 * The karts' soft shadows where the sun casts none for them (see
 * `NearShadows`): one under each kart drawn, as the characters have
 * theirs, lying on the ground under it however high it flies, so that a child
 * can see where a jump will land.
 */
function KartShadows() {
  const { blobShadow } = useWorldLook();
  const material = useMemo(() => kartShadowMaterial(), []);
  useEffect(
    () => () => {
      material.map?.dispose();
      material.dispose();
    },
    [material],
  );
  // Tinted like the ground they fall on, as every soft shadow is.
  useEffect(() => {
    material.color.set(blobShadow);
  }, [material, blobShadow]);

  const shadows = useRef<THREE.InstancedMesh>(null);
  useFrame(() => {
    const mesh = shadows.current;
    if (!mesh) return;
    let count = 0;
    for (const kart of drivingView.karts) {
      if (count === FIELD_ROOM.shadows) break;
      // The racers' only once they are drawn, and as big.
      if (kart.size === 0 || kart.shadow) continue;
      mesh.setMatrixAt(count++, kartShadow(kart.place, CANYON_ROADS, shadowMatrix).scale(scale.setScalar(kart.size)));
    }
    mesh.count = count;
    mesh.visible = count > 0;
    if (count > 0) mesh.instanceMatrix.needsUpdate = true;
  });

  return <instancedMesh name="kart shadows" ref={shadows} args={[getBlobGeometry(), material, FIELD_ROOM.shadows]} frustumCulled={false} visible={false} renderOrder={2} />;
}

/** The field as it is got ready while Milo is in the canyon: the work still to do, whether it went wrong, and what draws whoever is ready until they all are. */
interface Readying extends FieldReady {
  work: Generator<void, void, void> | null;
  failed: boolean;
  arrivals: FieldArrivals;
}

/** Takes a turn of `budget` milliseconds at getting the field ready. True once it is ready, or getting it ready went wrong. */
function takeTurn(field: Readying, budget: number): boolean {
  if (field.failed || field.batch) return true;
  if (!field.work) return false;
  try {
    return workFor(field.work, budget);
  } catch (error) {
    // The race goes on with whoever is ready, rather than waiting for the others for ever.
    console.error("The racers of the Canyon Cup could not all be got ready to draw.", error);
    field.failed = true;
    return true;
  }
}

/** Nothing got ready yet. */
function unready(): Readying {
  const shapes = newFieldShapes();
  return { shapes, batch: null, work: null, failed: false, arrivals: new FieldArrivals(shapes, solidMaterial) };
}

/**
 * Gets the whole field of the Canyon Cup ready to draw while Milo is in the
 * canyon: a few short steps at a time in the background, from when he
 * arrives (see `readyField`), and let go of when he leaves.
 */
function useField(): RefObject<Readying> {
  const field = useRef(unready());
  useEffect(() => {
    const ready = field.current;
    let left = false;
    let stop = () => {};
    void simplifierReady().then((simpler) => {
      if (left) return;
      const families = familiesToReady(CUP_FIELD, useProgressStore.getState().progress);
      ready.work = readyField(CUP_FIELD, families, simpler, solidMaterial, ready, comingInTurn(() => drivingView.karts));
      stop = inBackground(() => takeTurn(ready, BACKGROUND_TURN));
    });
    return () => {
      left = true;
      stop();
      ready.arrivals.group.removeFromParent();
      ready.batch?.mesh.removeFromParent();
      ready.batch?.dispose();
      disposeShapes(ready.shapes);
      Object.assign(ready, unready());
      drivingView.fieldShown = false;
    };
  }, []);
  return field;
}

/**
 * The canyon's karts, where the driving puts them: Milo's own, which he sits
 * in (the driving puts it there before he is carried, so he is right in its
 * seat), and in the Canyon Cup every racer's, with the family riding along in
 * any grown-up's kart whose little ones Milo has brought home. The racers are
 * drawn all together, each simpler the further off it is, once they are all
 * ready (see `useField`); until then each pops up on the grid as soon as they
 * can. Each body tips with the ground; its wheels roll with its speed and the
 * front ones turn with its steering. Whoever the sun casts no shadow for has a
 * soft one of their own on the ground: where there are to be shadows, but not
 * of a crowd, only Milo's kart has a real one, and where a crowd has, only
 * the nearest.
 */
export function RaceKarts() {
  const quality = useQuality();
  const { crowdShadows } = quality;
  const field = useField();
  const geometries = useMemo(() => ({ milo: buildKart("milo"), front: buildWheel("front"), rear: buildWheel("rear") }), []);
  useEffect(
    () => () => {
      for (const geometry of Object.values(geometries)) geometry.dispose();
    },
    [geometries],
  );

  // Over the line, in whatever place: confetti from both sides of the road ahead of him.
  useEffect(
    () =>
      gameEvents.on("activity-event", (activity) => {
        if (activity.game !== "laps" || activity.event.type !== "finish") return;
        for (const { x, z } of CONFETTI_FROM) spawnBurst({ x, y: CANYON_ROADS.support(x, z) + 2, z, count: 30, colors: CONFETTI, speed: 4.2, lift: 3, gravity: 3, life: 2, size: 0.3 });
      }),
    [],
  );

  const milo = useRef<THREE.Mesh>(null);
  const holder = useRef<THREE.Group>(null);
  /** The wheels of each size at each level of detail, nearest first. */
  const fronts = useRef<(THREE.InstancedMesh | null)[]>([]);
  const rears = useRef<(THREE.InstancedMesh | null)[]>([]);
  const sight = useRef<Sight>({ scale: 1, tolerance: 1 });
  const comings = useMemo(() => new Comings(), []);
  const near = useMemo(() => new NearShadows(), []);
  /** How long the last turn at getting the field ready was to go on for while a Cup waited, in milliseconds. */
  const turn = useRef(0);

  useFrame((three, delta) => {
    const karts = drivingView.karts;
    const ready = field.current;
    // A Cup waiting for the racers before its first word gets them ready all the quicker.
    const game = useGameStore.getState().activity?.game;
    const racing = game?.id === "laps";
    turn.current = racing && game.state.phase === "ready" ? waitingTurn(delta * 1000, turn.current) : 0;
    if (turn.current > 0) takeTurn(ready, turn.current);
    drivingView.fieldShown = ready.batch !== null || ready.failed;
    // Everyone in one go once they are all ready, and until then whoever is, by themselves.
    const drawing = ready.batch ?? ready.arrivals;
    const drawn = ready.batch?.mesh ?? ready.arrivals.group;
    if (holder.current && drawn.parent !== holder.current) {
      holder.current.clear();
      holder.current.add(drawn);
    }
    // The wheels further off have simpler shapes, the first to be ready.
    for (let level = 1; level < SMALL_LEVELS; level++) {
      const front = ready.shapes.wheels.get("front")?.[level];
      const rear = ready.shapes.wheels.get("rear")?.[level];
      if (front && fronts.current[level]) fronts.current[level]!.geometry = front;
      if (rear && rears.current[level]) rears.current[level]!.geometry = rear;
    }

    const camera = three.camera as THREE.PerspectiveCamera;
    sight.current.scale = sightScale(three.size.height, camera.fov);
    sight.current.tolerance = CROWD_TOLERANCE;
    const errors = KART_DETAIL.slice(0, drawing.levels);
    const progress = useProgressStore.getState().progress;
    const wheels = wheelCounts.fill(0);
    if (milo.current) milo.current.visible = false;
    comings.begin(racing);
    drawing.castShadows(crowdShadows);
    drawing.begin();
    camera.updateMatrixWorld();
    lens.setFromProjectionMatrix(seen.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    near.cast(karts, camera.position, quality);
    // Whoever has a real shadow comes first, so that their wheels are the first of each kind (see `shadowWheels`).
    for (let i = 0; i < 2 * karts.length; i++) {
      const kart = karts[i % karts.length];
      if (i === karts.length) {
        wheels.forEach((count, level) => {
          for (const mesh of [fronts.current[level], rears.current[level]]) if (mesh) shadowWheels(mesh, count);
        });
      }
      if (kart.shadow !== i < karts.length) continue;
      placeKart(kart);
      let level = 0;
      if (kart.driver === "milo") {
        const body = milo.current;
        if (!body) continue;
        body.visible = true;
        body.position.copy(position);
        body.quaternion.copy(quaternion);
      } else {
        level = detailFor(errors, camera.position.distanceTo(position), sight.current, drawing.levelOf(kart.driver));
        kart.size = 0;
        if (!drawing.show(kart.driver, kartMatrix, level, passengers(kart.driver, progress) !== null, kart.shadow)) continue;
        kart.size = comings.sizeOf(kart.driver, runtime.time);
        // Somebody popping up is small to begin with, their wheels and all.
        if (kart.size !== 1) drawing.show(kart.driver, placeKart(kart, kart.size), level, passengers(kart.driver, progress) !== null, kart.shadow);
      }
      // The wheels are drawn all together, seen or not: only of those karts that are in sight, or that cast a shadow into it.
      if (!kart.shadow && !lens.intersectsSphere(around.set(position, KART_REACH))) continue;
      const round = Math.min(level, SMALL_LEVELS - 1);
      const front = fronts.current[round];
      const rear = rears.current[round];
      if (!front || !rear) continue;
      for (const side of [-1, 1]) {
        front.setMatrixAt(wheels[round], wheelAt(side, KART_WHEELS.front, wheelTurn(kart.steer), kart.front));
        rear.setMatrixAt(wheels[round], wheelAt(side, KART_WHEELS.rear, 0, kart.rear));
        wheels[round]++;
      }
    }
    drawing.end();
    wheels.forEach((count, level) => {
      for (const mesh of [fronts.current[level], rears.current[level]]) {
        if (!mesh) continue;
        mesh.count = count;
        mesh.visible = count > 0;
        if (count > 0) mesh.instanceMatrix.needsUpdate = true;
      }
    });
  });

  return (
    <>
      <mesh name="Milo's kart" ref={milo} geometry={geometries.milo} material={solidMaterial} visible={false} castShadow />
      <group name="the field" ref={holder} />
      {wheelLevels.map((level) => (
        <group key={level}>
          <instancedMesh
            name={`kart front wheels, level ${level}`}
            ref={(mesh) => {
              fronts.current[level] = mesh;
            }}
            args={[geometries.front, solidMaterial, FIELD_ROOM.wheels]}
            frustumCulled={false}
            visible={false}
            castShadow={crowdShadows || level === 0}
            {...NEAR_WHEELS}
          />
          <instancedMesh
            name={`kart back wheels, level ${level}`}
            ref={(mesh) => {
              rears.current[level] = mesh;
            }}
            args={[geometries.rear, solidMaterial, FIELD_ROOM.wheels]}
            frustumCulled={false}
            visible={false}
            castShadow={crowdShadows || level === 0}
            {...NEAR_WHEELS}
          />
        </group>
      ))}
      <KartShadows />
    </>
  );
}
