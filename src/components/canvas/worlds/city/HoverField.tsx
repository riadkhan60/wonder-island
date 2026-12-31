"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef, type RefObject } from "react";
import * as THREE from "three";
import { CITY_AIR } from "@/game/logic/cityDriving";
import { HOVER_RACERS } from "@/game/logic/hoverCup";
import { useProgressStore } from "@/game/state/progressStore";
import { runtime } from "@/game/state/runtime";
import { getBlobGeometry } from "../../effects/BlobShadow";
import { ADDS_LIGHT } from "../../lib/addsLight";
import { inBackground, workFor } from "../../lib/background";
import { DETAIL_TOLERANCE, detailFor, sightScale } from "../../lib/detail";
import { blobSize, getBlobShadowMaterial, getGlowTexture, solidMaterial } from "../../lib/materials";
import { simplifierReady } from "../../lib/simplify";
import { useQuality } from "../../lib/useQuality";
import { NOT_IN_WATER } from "../../upgrades/mirrored/things";
import { batchField, disposeShapes, FieldArrivals, newFieldShapes, type FieldBatch } from "../canyon/field";
import { cityView } from "./cityView";
import { keyTurn, liftGlow, liftLight, wayArrow } from "./hoverRide";
import { LIFT_LIGHT } from "./palette";
import { buildJoeyRider, buildKey, buildRacer, buildWayArrow, JOEY_SEATS, KEY_AT, RACER_DETAIL, racerSteps } from "./racers";

/** As many racers as there ever are at once. */
const MOST = HOVER_RACERS.length + 1;

/** How long a turn at getting the friends ready to be drawn goes on for, in milliseconds: a little at a time while Milo is about the city, and more once a race waits for them on the grid. */
const TURN = { background: 6, waiting: 24 } as const;

const matrix = new THREE.Matrix4();
const step = new THREE.Matrix4();
const position = new THREE.Vector3();
const quaternion = new THREE.Quaternion();
const turned = new THREE.Euler(0, 0, 0, "YXZ");
const one = new THREE.Vector3(1, 1, 1);
const colour = new THREE.Color();
const CALM = new THREE.Color(LIFT_LIGHT.calm);
const BOOST = new THREE.Color(LIFT_LIGHT.boost);

/** The friends as they are got ready to be drawn: what is still to do, whoever is ready by themselves, and then all of them in one batch. */
interface Readying {
  arrivals: FieldArrivals;
  batch: FieldBatch | null;
  work: Generator<void, void, void> | null;
  failed: boolean;
}

/** Takes a turn at getting them ready. True once there is no more to do. */
function takeTurn(field: Readying, budget: number): boolean {
  if (field.failed || !field.work || field.batch) return field.failed || field.batch !== null;
  try {
    return workFor(field.work, budget);
  } catch (error) {
    // The race goes on with whoever is ready.
    console.error("The racers of the Hover Cup could not all be got ready to draw.", error);
    field.failed = true;
    return true;
  }
}

/** Gets every friend and their racer ready to draw, a short step at a time from when Milo comes to the city, so that nothing stops for it. */
function useField(): RefObject<Readying | null> {
  const field = useRef<Readying | null>(null);
  useEffect(() => {
    const shapes = newFieldShapes();
    const ready: Readying = { arrivals: new FieldArrivals(shapes, solidMaterial), batch: null, work: null, failed: false };
    field.current = ready;
    let left = false;
    let stop = () => {};
    void simplifierReady().then((simpler) => {
      if (left) return;
      ready.work = (function* () {
        for (const id of HOVER_RACERS) {
          shapes.racers.set(id, yield* racerSteps(id, simpler));
          yield;
        }
        ready.batch = yield* batchField(shapes, solidMaterial);
      })();
      stop = inBackground(() => takeTurn(ready, TURN.background));
    });
    return () => {
      left = true;
      stop();
      ready.arrivals.group.removeFromParent();
      ready.batch?.mesh.removeFromParent();
      ready.batch?.dispose();
      disposeShapes(shapes);
      field.current = null;
    };
  }, []);
  return field;
}

/** The light that falls from under the racers, drawn by adding to what is there. */
function lightMaterial(): THREE.MeshBasicMaterial {
  const material = new THREE.MeshBasicMaterial({ map: getGlowTexture(), transparent: true, opacity: 0.55, depthWrite: false, ...ADDS_LIGHT, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
  material.name = "lift light";
  return material;
}

/**
 * The hover racers, where the driving puts them: Milo's own, which he sits in,
 * and in the Hover Cup each friend's with the friend in it, the joeys Milo has
 * found riding along with Kora. The friends are drawn all together, each simpler
 * the further off, as in the Canyon Cup. Under every racer lies the light that
 * keeps it up, warmer while a boost strip pushes it along, and at its back a
 * key goes round. Where the sun casts no shadows each has a soft one of its own.
 * An arrow floats round Milo while he has to be shown the way back to the road.
 */
export function HoverField() {
  const { shadows, tier } = useQuality();
  const field = useField();
  const made = useMemo(() => ({ milo: buildRacer("milo"), key: buildKey(), joey: buildJoeyRider(), way: buildWayArrow() }), []);
  const light = useMemo(() => lightMaterial(), []);
  const shade = useMemo(() => getBlobShadowMaterial(), []);
  useEffect(
    () => () => {
      for (const geometry of Object.values(made)) geometry.dispose();
      light.dispose();
    },
    [made, light],
  );

  const milo = useRef<THREE.Mesh>(null);
  const holder = useRef<THREE.Group>(null);
  const keys = useRef<THREE.InstancedMesh>(null);
  const joeys = useRef<THREE.InstancedMesh>(null);
  const lights = useRef<THREE.InstancedMesh>(null);
  const shades = useRef<THREE.InstancedMesh>(null);
  const way = useRef<THREE.Mesh>(null);
  /** How far round each key has turned, and the scenery's clock when they last did: they stand still while the game is paused. */
  const turns = useRef({ keys: Array.from({ length: MOST }, () => 0), at: 0 });

  useFrame((three) => {
    const { racers } = cityView;
    const since = cityView.driven ? Math.max(0, Math.min(0.1, runtime.time - turns.current.at)) : 0;
    turns.current.at = runtime.time;
    const ready = field.current;
    const racing = racers.length > 1;
    if (ready && racing) takeTurn(ready, TURN.waiting);
    const drawing = ready ? (ready.batch ?? ready.arrivals) : null;
    const drawn = ready ? (ready.batch?.mesh ?? ready.arrivals.group) : null;
    if (holder.current && drawn && drawn.parent !== holder.current) {
      holder.current.clear();
      holder.current.add(drawn);
    }

    const camera = three.camera as THREE.PerspectiveCamera;
    const sight = { scale: sightScale(three.gl.domElement.height, camera.fov), tolerance: DETAIL_TOLERANCE[tier] };
    const errors = RACER_DETAIL.slice(0, drawing?.levels ?? 1);
    const riding = Math.min(useProgressStore.getState().progress.city.found.length, JOEY_SEATS.length);
    if (milo.current) milo.current.visible = false;
    if (way.current) {
      way.current.visible = cityView.way !== null && racers.length > 0;
      if (cityView.way !== null && racers.length > 0) wayArrow(racers[0].hover, cityView.way, cityView.heading, runtime.time, CITY_AIR, way.current.matrix);
    }
    if (joeys.current) joeys.current.visible = false;
    drawing?.begin();
    racers.forEach(({ driver, hover, crouch, place }, i) => {
      matrix.compose(position.set(place.x, place.y, place.z), quaternion.setFromEuler(turned.set(place.pitch, place.yaw, place.roll)), one);
      if (driver === "milo") {
        if (milo.current) {
          milo.current.visible = true;
          milo.current.position.copy(position);
          milo.current.quaternion.copy(quaternion);
        }
      } else {
        drawing?.show(driver, matrix, detailFor(errors, camera.position.distanceTo(position), sight, drawing.levelOf(driver)), false);
      }
      if (driver === "kora" && joeys.current && riding > 0) {
        for (let j = 0; j < riding; j++) {
          // They peep out a little now and then, one after another.
          const [x, y, z] = JOEY_SEATS[j];
          joeys.current.setMatrixAt(j, step.makeTranslation(x, y + Math.max(0, Math.sin(runtime.time * 3 + j * 1.9)) * 0.03, z).premultiply(matrix));
        }
        joeys.current.count = riding;
        joeys.current.visible = true;
        joeys.current.instanceMatrix.needsUpdate = true;
      }
      turns.current.keys[i] = keyTurn(turns.current.keys[i], hover.speed, since) % (Math.PI * 2);
      keys.current?.setMatrixAt(i, step.makeRotationZ(turns.current.keys[i]).setPosition(...KEY_AT).premultiply(matrix));
      const glow = liftGlow(hover, crouch);
      lights.current?.setMatrixAt(i, liftLight(hover, glow, CITY_AIR, step));
      lights.current?.setColorAt(i, colour.lerpColors(CALM, BOOST, Math.min(1, glow * 3)));
      if (shades.current) {
        const floor = CITY_AIR.floor(hover.x, hover.z, hover.y);
        const wide = 1.15 * blobSize(hover.y - floor);
        shades.current.setMatrixAt(i, step.makeScale(wide, 1, wide).setPosition(hover.x, floor + 0.03, hover.z));
      }
    });
    drawing?.end();
    for (const mesh of [keys.current, lights.current, shades.current]) {
      if (!mesh) continue;
      mesh.count = racers.length;
      mesh.visible = racers.length > 0;
      mesh.instanceMatrix.needsUpdate = true;
    }
    if (lights.current?.instanceColor) lights.current.instanceColor.needsUpdate = true;
  });

  return (
    <>
      <mesh name="Milo's racer" ref={milo} geometry={made.milo} material={solidMaterial} visible={false} castShadow />
      <group name="the racers" ref={holder} />
      <mesh name="the arrow back to the road" ref={way} geometry={made.way} material={solidMaterial} userData={NOT_IN_WATER} matrixAutoUpdate={false} frustumCulled={false} visible={false} />
      <instancedMesh name="racer keys" ref={keys} args={[made.key, solidMaterial, MOST]} frustumCulled={false} visible={false} />
      <instancedMesh name="joeys in the race" ref={joeys} args={[made.joey, solidMaterial, JOEY_SEATS.length]} frustumCulled={false} visible={false} castShadow />
      <instancedMesh name="lift lights" ref={lights} args={[getBlobGeometry(), light, MOST]} frustumCulled={false} visible={false} renderOrder={1} />
      {!shadows && <instancedMesh name="racer shadows" ref={shades} args={[getBlobGeometry(), shade, MOST]} frustumCulled={false} visible={false} renderOrder={1} />}
    </>
  );
}
