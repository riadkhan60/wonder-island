"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useLayoutEffect, useRef } from "react";
import * as THREE from "three";
import { workFor } from "../lib/background";
import type { Vec3 } from "../lib/geometry";
import { useUpgrades } from "../lib/useUpgrades";
import { afterArrival } from "./afterArrival";
import { strokePictures, strokes, strokeUniforms } from "./strokeShader";
import { laidOn } from "./strokesOn";

const { uStrokes, uStrokesOut } = strokeUniforms;

/** So many milliseconds of work are done in one turn. */
const TURN = 3;
/** Seconds between two looks for what has come since. */
const LOOKS = 0.5;
/** The strokes come out in so many seconds; and in one picture never by more than they would in a slow one. */
const COMES_OUT = 1.2;
const SLOW = 0.1;
/** Of so many copies the size is asked. */
const ASKED = 24;

/** The marks of what has its strokes: they stay as long as the thing does, whatever is switched on or off. */
const laid = new WeakSet<object>();

/** Something that still has to get its strokes, and how large it is drawn along each of its axes. */
interface Bare {
  geometry: THREE.BufferGeometry;
  size: Vec3;
}

const matrix = new THREE.Matrix4();
const scale = new THREE.Vector3();

/** How large a thing is drawn along each of its axes; copies as large as they are on the whole. */
function sizeOf(mesh: THREE.Mesh): Vec3 {
  mesh.getWorldScale(scale);
  const size: Vec3 = [scale.x, scale.y, scale.z];
  const copies = mesh as THREE.InstancedMesh;
  if (copies.isInstancedMesh && copies.count > 0) {
    const sum = new THREE.Vector3();
    const many = Math.min(ASKED, copies.count);
    for (let i = 0; i < many; i++) {
      copies.getMatrixAt(Math.floor((i * copies.count) / many), matrix);
      sum.add(scale.setFromMatrixScale(matrix));
    }
    sum.toArray().forEach((all, i) => (size[i] *= all / many));
  }
  // What is only just growing out of nothing is painted as large as it was built.
  return Math.min(...size.map(Math.abs)) < 0.1 ? [1, 1, 1] : size;
}

/** All that is drawn with strokes and has none yet. */
function bareIn(scene: THREE.Object3D): Bare[] {
  const bare = new Map<object, Bare>();
  scene.traverse((object) => {
    const mesh = object as THREE.Mesh;
    const made = mesh.isMesh ? mesh.geometry.attributes.made : undefined;
    if (!made || laid.has(made) || bare.has(made)) return;
    // What has the strokes in its shader says so in its name.
    if (Array.isArray(mesh.material) || !mesh.material.customProgramCacheKey().includes(strokes.upgrade)) return;
    bare.set(made, { geometry: mesh.geometry, size: sizeOf(mesh) });
  });
  return [...bare.values()];
}

/** Paints the pictures, if there are none yet, and lays the strokes on all that is there by then. */
function* paintAll(scene: THREE.Object3D, strength: 1 | 2): Generator<void, void> {
  if (!uStrokes.value) uStrokes.value = yield* strokePictures(strength);
  for (const { geometry, size } of bareIn(scene)) {
    yield* laidOn(geometry, size);
    laid.add(geometry.attributes.made);
    yield;
  }
}

/** Paints the pictures of the strokes, lays them on what is built wherever it is new, and lets them come out. */
function Painter({ place, strength }: { place: string; strength: 1 | 2 }) {
  const invalidate = useThree((state) => state.invalidate);
  const now = useRef({ ready: false, looked: -Infinity, stop: null as (() => void) | null });

  // Before the first picture of another island.
  useLayoutEffect(() => {
    const work = now.current;
    uStrokesOut.value = 0;
    return () => {
      work.stop?.();
      Object.assign(work, { ready: false, looked: -Infinity, stop: null });
    };
  }, [place]);

  useEffect(
    () => () => {
      uStrokes.value?.dispose();
      uStrokes.value = null;
      uStrokesOut.value = 0;
    },
    [],
  );

  useFrame(({ scene, clock }, delta) => {
    const work = now.current;
    if (!work.stop && clock.elapsedTime - work.looked >= LOOKS) {
      work.looked = clock.elapsedTime;
      if (!work.ready || bareIn(scene).length) {
        const painting = paintAll(scene, strength);
        work.stop = afterArrival(
          () => workFor(painting, TURN),
          () => {
            work.stop = null;
            work.ready = true;
            invalidate();
          },
        );
      }
    }
    if (!work.ready || uStrokesOut.value === 1) return;
    uStrokesOut.value = Math.min(1, uStrokesOut.value + Math.min(delta, SLOW) / COMES_OUT);
    invalidate();
  });
  return null;
}

/** "Painted surfaces" (see `strokeShader.ts`). `place` is what is shown just now: on another island the strokes come out anew, once they are laid on all there is. */
export function Strokes({ place }: { place: string }) {
  const { scannedTextures } = useUpgrades();
  return scannedTextures ? <Painter key={scannedTextures} place={place} strength={scannedTextures} /> : null;
}
