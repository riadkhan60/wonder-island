"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef, type RefObject } from "react";
import * as THREE from "three";
import { CANYON_ROADS } from "@/game/logic/canyonDriving";
import { CUP_FIELD, passengers } from "@/game/logic/cupField";
import { useProgressStore } from "@/game/state/progressStore";
import { getBlobGeometry } from "../../effects/BlobShadow";
import { inBackground, workFor } from "../../lib/background";
import { DETAIL_TOLERANCE, detailFor, sightScale, type Sight } from "../../lib/detail";
import { getBlobShadowMaterial, shadeTexture, solidMaterial } from "../../lib/materials";
import { useWorldLook } from "../../lib/sceneWorld";
import { simplifierReady } from "../../lib/simplify";
import { useQuality } from "../../lib/useQuality";
import { kartShade, kartShadow, wheelTurn } from "./drive";
import { drivingView, type DrawnKart } from "./drivingView";
import { familiesToReady, newFieldShapes, readyField, type FieldReady } from "./field";
import { KART_DETAIL, KART_WHEELS, buildKart, buildWheel } from "./karts";

/** Every kart there can be at once: Milo's, and one for each racer in the Canyon Cup. */
const MOST_KARTS = CUP_FIELD.length + 1;

/** Two wheels of each size on every kart there can be at once. */
const MOST_WHEELS = MOST_KARTS * 2;

/**
 * How long a turn at getting the field ready goes on for, in milliseconds: a
 * few at a time in the background while Milo is about the canyon, and a good
 * many more each frame while a Cup waits for it at its first word, with
 * everyone standing still on the grid.
 */
const TURN = { background: 6, waiting: 30 } as const;

const kartMatrix = new THREE.Matrix4();
const wheelMatrix = new THREE.Matrix4();
const step = new THREE.Matrix4();
const position = new THREE.Vector3();
const quaternion = new THREE.Quaternion();
const turned = new THREE.Euler(0, 0, 0, "YXZ");
const unscaled = new THREE.Vector3(1, 1, 1);

/** A wheel on a kart: at its place under its arch, turned about the upright by `turn`, and rolled about its axle by `roll`. */
function wheelAt(side: number, wheel: (typeof KART_WHEELS)[keyof typeof KART_WHEELS], turn: number, roll: number): THREE.Matrix4 {
  wheelMatrix.copy(kartMatrix);
  wheelMatrix.multiply(step.makeTranslation(side * wheel.x, wheel.radius, wheel.z));
  if (turn !== 0) wheelMatrix.multiply(step.makeRotationY(turn));
  return wheelMatrix.multiply(step.makeRotationX(roll));
}

/** Where a kart is drawn, its body tipped with the ground. */
function placeKart({ place }: DrawnKart): THREE.Matrix4 {
  const { x, y, z, yaw, pitch, roll } = place;
  return kartMatrix.compose(position.set(x, y, z), quaternion.setFromEuler(turned.set(pitch, yaw, roll, "YXZ")), unscaled);
}

/** How many wheels of each size are drawn at each level of detail this frame. */
const wheelCounts = KART_DETAIL.map(() => 0);

const shadowMatrix = new THREE.Matrix4();

/** The soft shadow under a kart: the characters' soft shadow, but the shape of a kart. */
function kartShadowMaterial(): THREE.MeshBasicMaterial {
  const material = getBlobShadowMaterial().clone();
  material.map = shadeTexture(kartShade);
  material.name = "kart-shadow";
  return material;
}

/**
 * The karts' soft shadows when the sun casts none, on the lowest graphics
 * setting: one under each kart drawn, as the characters have theirs, lying on
 * the ground under it however high it flies, so that a child can see where a
 * jump will land.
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
      if (count === MOST_KARTS) break;
      // The racers' only once they are drawn.
      if (kart.driver !== "milo" && !drivingView.fieldShown) continue;
      mesh.setMatrixAt(count++, kartShadow(kart.place, CANYON_ROADS, shadowMatrix));
    }
    mesh.count = count;
    mesh.visible = count > 0;
    if (count > 0) mesh.instanceMatrix.needsUpdate = true;
  });

  return <instancedMesh name="kart shadows" ref={shadows} args={[getBlobGeometry(), material, MOST_KARTS]} frustumCulled={false} visible={false} renderOrder={2} />;
}

/** The field as it is got ready while Milo is in the canyon: the work still to do, and whether it went wrong. */
interface Readying extends FieldReady {
  work: Generator<void, void, void> | null;
  failed: boolean;
}

/** Takes a turn of `budget` milliseconds at getting the field ready. True once it is ready, or getting it ready went wrong. */
function takeTurn(field: Readying, budget: number): boolean {
  if (field.failed || field.batch) return true;
  if (!field.work) return false;
  try {
    return workFor(field.work, budget);
  } catch (error) {
    // The race goes on without the others drawn rather than waiting for them for ever.
    console.error("The racers of the Canyon Cup could not be got ready to draw.", error);
    field.failed = true;
    return true;
  }
}

/** Nothing got ready yet. */
const unready = (): Readying => ({ shapes: newFieldShapes(), batch: null, work: null, failed: false });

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
      ready.work = readyField(CUP_FIELD, families, simpler, solidMaterial, ready);
      stop = inBackground(() => takeTurn(ready, TURN.background));
    });
    return () => {
      left = true;
      stop();
      ready.batch?.mesh.removeFromParent();
      ready.batch?.dispose();
      for (const levels of ready.shapes.wheels.values()) for (const shape of levels) shape.dispose();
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
 * drawn all together, each simpler the further off it is, once they are
 * ready (see `useField`). Each body tips with the ground; its wheels roll
 * with its speed and the front ones turn with its steering. When the sun
 * casts no shadows, each has a soft one of its own on the ground.
 */
export function RaceKarts() {
  const { shadows, tier } = useQuality();
  const field = useField();
  const geometries = useMemo(() => ({ milo: buildKart("milo"), front: buildWheel("front"), rear: buildWheel("rear") }), []);
  useEffect(
    () => () => {
      for (const geometry of Object.values(geometries)) geometry.dispose();
    },
    [geometries],
  );

  const milo = useRef<THREE.Mesh>(null);
  const holder = useRef<THREE.Group>(null);
  /** The wheels of each size at each level of detail, nearest first. */
  const fronts = useRef<(THREE.InstancedMesh | null)[]>([]);
  const rears = useRef<(THREE.InstancedMesh | null)[]>([]);
  const sight = useRef<Sight>({ scale: 1, tolerance: 1 });

  useFrame((three) => {
    const karts = drivingView.karts;
    const ready = field.current;
    // A Cup waiting at its first word for the racers to be ready gets them ready all the quicker.
    if (karts.some((kart) => kart.driver !== "milo")) takeTurn(ready, TURN.waiting);
    drivingView.fieldShown = ready.batch !== null || ready.failed;
    const batch = ready.batch;
    if (batch && holder.current && batch.mesh.parent !== holder.current) {
      holder.current.add(batch.mesh);
      // The wheels further off, now there are simpler shapes of them.
      for (const [which, meshes] of [["front", fronts.current], ["rear", rears.current]] as const) {
        const levels = ready.shapes.wheels.get(which) ?? [];
        meshes.forEach((mesh, level) => {
          if (mesh && level > 0 && levels[level]) mesh.geometry = levels[level];
        });
      }
    }

    const camera = three.camera as THREE.PerspectiveCamera;
    sight.current.scale = sightScale(three.gl.domElement.height, camera.fov);
    sight.current.tolerance = DETAIL_TOLERANCE[tier];
    const errors = KART_DETAIL.slice(0, batch?.levels ?? 1);
    const progress = useProgressStore.getState().progress;
    const wheels = wheelCounts.fill(0);
    if (milo.current) milo.current.visible = false;
    batch?.begin();
    for (const kart of karts) {
      placeKart(kart);
      let level = 0;
      if (kart.driver === "milo") {
        const body = milo.current;
        if (!body) continue;
        body.visible = true;
        body.position.copy(position);
        body.quaternion.copy(quaternion);
      } else {
        if (!batch) continue;
        level = detailFor(errors, camera.position.distanceTo(position), sight.current, batch.levelOf(kart.driver));
        batch.show(kart.driver, kartMatrix, level, passengers(kart.driver, progress) !== null);
      }
      const front = fronts.current[level];
      const rear = rears.current[level];
      if (!front || !rear) continue;
      for (const side of [-1, 1]) {
        front.setMatrixAt(wheels[level], wheelAt(side, KART_WHEELS.front, wheelTurn(kart.steer), kart.front));
        rear.setMatrixAt(wheels[level], wheelAt(side, KART_WHEELS.rear, 0, kart.rear));
        wheels[level]++;
      }
    }
    batch?.end();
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
      {KART_DETAIL.map((_, level) => (
        <group key={level}>
          <instancedMesh
            name={`kart front wheels, level ${level}`}
            ref={(mesh) => {
              fronts.current[level] = mesh;
            }}
            args={[geometries.front, solidMaterial, MOST_WHEELS]}
            frustumCulled={false}
            visible={false}
            castShadow
          />
          <instancedMesh
            name={`kart back wheels, level ${level}`}
            ref={(mesh) => {
              rears.current[level] = mesh;
            }}
            args={[geometries.rear, solidMaterial, MOST_WHEELS]}
            frustumCulled={false}
            visible={false}
            castShadow
          />
        </group>
      ))}
      {!shadows && <KartShadows />}
    </>
  );
}
