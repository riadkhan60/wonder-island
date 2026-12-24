"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { photoThing } from "@/game/logic/photoFlight";
import { useGameStore } from "@/game/state/gameStore";
import { dropPhotos, keepPhoto, usePhotoStore } from "@/game/state/photos";
import { runtime } from "@/game/state/runtime";
import { lessMotion } from "../../camera/CameraRig";
import { spawnBurst } from "../../effects/particleBus";
import { signMaterial } from "../../lib/materials";
import { CONFETTI, frameStep, gameOn, haloPulse } from "../canyon/inPlay";
import { popped } from "./coming";
import { PHOTOGRAPH, takePhotograph, toTake } from "./darkroom";
import { MARK_FRAME, PAINT } from "./palette";
import { buildCorner, buildSheet, cornerTurn, lifted } from "./photoPieces";
import { PhotoShown, type ShownSquare } from "./photoShown";
import { buildArrow } from "./rings";

/** Only every so many pictures a photograph is taken on the side, so that the game goes on smoothly; but the one that is asked for comes at once. */
const EVERY = 6;
/** How much bigger the arrow is than that of the Ring Race, which is seen from right behind her. */
const ARROW = 2.4;
/** The corners of the frame: so much bigger while there is something in it, and so much nearer together as the shutter opens. */
const BOLD = 0.4;
const SHUTS = 0.1;
/** How bright the light of the shutter is at its brightest. */
const FLASH = 0.7;

const matrix = new THREE.Matrix4();
const place = new THREE.Vector3();
const turn = new THREE.Quaternion();
const size = new THREE.Vector3();
const spot = { x: 0, y: 0, z: 0, size: 0 };
const UP = new THREE.Vector3(0, 1, 0);
const WHITE = new THREE.Color(PAINT.white);
const LIT = new THREE.Color(MARK_FRAME.lit);

/** What of Photo Flight is there while it is played. */
function Photos() {
  const shown = useMemo(() => new PhotoShown(), []);
  const models = useMemo(
    () => ({ corner: buildCorner(), sheet: buildSheet(), arrow: buildArrow(), light: new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false }) }),
    [],
  );
  /** How many pictures ago a photograph was last taken. */
  const since = useRef(EVERY);
  const corners = useRef<THREE.InstancedMesh>(null);
  const sheet = useRef<THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>>(null);
  const arrow = useRef<THREE.Mesh>(null);

  useEffect(() => () => Object.values(models).forEach((model) => model.dispose()), [models]);
  useEffect(() => dropPhotos, []);

  useFrame(({ gl, scene, camera }, rawDelta) => {
    const state = gameOn("spotting");
    if (!state) return;

    // --- The photographs: the one that is asked for at once, and the others by and by. ---
    const { photos } = usePhotoStore.getState();
    const [first, ...others] = toTake(state);
    const next = photos[first] ? (since.current >= EVERY ? others.find((id) => !photos[id]) : undefined) : first;
    since.current++;
    if (next) {
      const paper = document.createElement("canvas");
      paper.width = paper.height = PHOTOGRAPH.pixels;
      const drawing = paper.getContext("2d");
      if (drawing) {
        takePhotograph(gl, scene, photoThing(next), drawing);
        keepPhoto(next, paper);
        since.current = 0;
      }
    }

    // --- The frame on the ground, the light in it, and what helps to find the thing. ---
    const calm = lessMotion?.matches ?? false;
    shown.show(state, frameStep(rawDelta), calm);
    // Where the camera is, not where it is to be: it takes a second to come up from behind Milo.
    const eye = camera.position;
    const { frame, sign, flash, way } = shown;
    const mesh = corners.current;
    if (mesh) {
      let count = 0;
      const draw = ({ x, z, half, size: big }: ShownSquare, wide: number, colour: THREE.Color) => {
        if (big <= 0) return;
        const { x: atX, y, z: atZ, size: share } = lifted(eye, { x, z }, spot);
        for (let i = 0; i < 4; i++) {
          const { yaw, east, south } = cornerTurn(i);
          const out = half * big * share;
          mesh.setMatrixAt(count, matrix.compose(place.set(atX + east * out, y, atZ + south * out), turn.setFromAxisAngle(UP, yaw), size.setScalar(wide * big * share)));
          mesh.setColorAt(count++, colour);
        }
      };
      const pulse = haloPulse(calm ? 0 : runtime.time).size;
      draw({ ...sign, half: sign.half * (1 + (pulse - 1) * 0.3) }, 1 + BOLD, LIT);
      draw({ ...frame, half: frame.half * (1 - frame.shuts * SHUTS) }, 1 + BOLD * frame.caught, WHITE);
      mesh.count = count;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
    if (sheet.current) {
      sheet.current.visible = flash > 0 && frame.size > 0;
      if (sheet.current.visible) {
        const { x, y, z, size: share } = lifted(eye, frame, spot);
        sheet.current.position.set(x, y - 0.1, z);
        sheet.current.scale.set(frame.half * share, 1, frame.half * share);
        sheet.current.material.opacity = flash * FLASH;
      }
    }
    if (arrow.current) {
      arrow.current.visible = way.size > 0;
      arrow.current.position.set(way.x, way.y, way.z);
      arrow.current.rotation.set(0, way.yaw, 0);
      arrow.current.scale.setScalar(ARROW * popped(way.size, calm));
    }
    for (const at of shown.cheers) {
      const { x, y, z } = lifted(eye, at, spot);
      spawnBurst({ x, y, z, count: 30, colors: CONFETTI, speed: 7, lift: 1.5, gravity: 4, life: 1.2, size: 0.7 });
    }
  });

  return (
    <>
      <instancedMesh name="the frame of the photograph" ref={corners} args={[models.corner, signMaterial, 8]} frustumCulled={false} />
      <mesh name="the light of the shutter" ref={sheet} geometry={models.sheet} material={models.light} renderOrder={3} visible={false} />
      <mesh name="the arrow to what is on the photograph" ref={arrow} geometry={models.arrow} material={signMaterial} visible={false} />
    </>
  );
}

/** Photo Flight, over the whole island: the photographs, and the frame that Milo catches things in. It is there only while the game is on. */
export function PhotoGame() {
  const on = useGameStore((s) => s.activity?.game.id === "spotting");
  return on && <Photos />;
}
