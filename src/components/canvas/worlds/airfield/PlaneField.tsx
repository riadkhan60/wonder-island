"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef, type RefObject } from "react";
import * as THREE from "three";
import { gameEvents } from "@/game/state/events";
import { useProgressStore } from "@/game/state/progressStore";
import { runtime } from "@/game/state/runtime";
import { AIRFIELD_FRIENDS } from "@/game/world/airfield/layout";
import { lessMotion } from "../../camera/CameraRig";
import { spawnBurst } from "../../effects/particleBus";
import { inBackground, workFor } from "../../lib/background";
import { DETAIL_TOLERANCE, detailFor, sightScale } from "../../lib/detail";
import { BLOB_SHADOW_OPACITY, propMaterial, shadeTexture, solidMaterial } from "../../lib/materials";
import { useWorldLook } from "../../lib/sceneWorld";
import { simplifierReady } from "../../lib/simplify";
import { useQuality } from "../../lib/useQuality";
import { rollWheel } from "../canyon/drive";
import { batchField, disposeShapes, FieldArrivals, newFieldShapes, type FieldBatch } from "../canyon/field";
import type { Place } from "../peaks/rides";
import { airfieldView } from "./airfieldView";
import { DISC, DUST, SPRAY } from "./palette";
import { blade, discOf, discShade, planeShade, planeShadow, shadowSquare } from "./planeRide";
import { buildGliderRider, buildNest, buildPlane, buildPropeller, buildWheel, GLIDER_SEATS, pilotSteps, PLANE_DETAIL, PLANE_WHEELS, planeSteps, PROPELLER, WHEEL, wholePlane } from "./planes";
import { LOOP_RIBBON, smokeMaterial, Trail, WAKE, wakePlace } from "./trail";

/** As many planes as there ever are at once. */
const MOST = AIRFIELD_FRIENDS.length + 1;

/** How long a turn at getting the friends' planes ready to be drawn goes on for, in milliseconds: a little at a time while Milo is about the airfield, and more once a race has begun. */
const TURN = { background: 6, waiting: 24 } as const;

const matrix = new THREE.Matrix4();
const step = new THREE.Matrix4();
const position = new THREE.Vector3();
const quaternion = new THREE.Quaternion();
const turned = new THREE.Euler(0, 0, 0, "YXZ");
const scale = new THREE.Vector3();
const flat: Place = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0 };

/** Slower than this, in metres a second, she leaves no foam behind her. */
const WAKE_FROM = 1.2;

/** The friends' planes as they are got ready to be drawn: what is still to do, whatever is ready by itself, and then all of them in one batch. */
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
    // The others fly on without whoever is missing.
    console.error("The planes of Skylark Airfield could not all be got ready to draw.", error);
    field.failed = true;
    return true;
  }
}

/**
 * Gets every friend's plane ready to draw, a short step at a time from when
 * Milo comes to the airfield, so that nothing stops for it: first each of them
 * just as it is, so that they all stand there at once, then their simpler
 * shapes, then the friends who fly them, and in the end all of it in one batch.
 */
function useField(): RefObject<Readying | null> {
  const field = useRef<Readying | null>(null);
  useEffect(() => {
    // Whoever stands behind a parked plane is seen through it, as through anything else that stands about.
    const shapes = newFieldShapes();
    const ready: Readying = { arrivals: new FieldArrivals(shapes, propMaterial), batch: null, work: null, failed: false };
    field.current = ready;
    let left = false;
    let stop = () => {};
    const start = (work: Generator<void, void, void>, done?: () => void) => {
      ready.work = work;
      stop = inBackground(() => takeTurn(ready, TURN.background), done);
    };
    const whole = function* (): Generator<void, void, void> {
      for (const id of AIRFIELD_FRIENDS) {
        shapes.racers.set(id, [wholePlane(id)]);
        yield;
      }
    };
    const simplerToo = function* (simpler: boolean): Generator<void, void, void> {
      for (const id of AIRFIELD_FRIENDS) {
        yield* planeSteps(id, simpler, shapes.racers.get(id));
        yield;
      }
      for (const id of AIRFIELD_FRIENDS) {
        shapes.families.set(id, yield* pilotSteps(id, simpler));
        yield;
      }
      ready.batch = yield* batchField(shapes, propMaterial);
    };
    start(whole(), () => {
      void simplifierReady().then((simpler) => {
        if (!left) start(simplerToo(simpler));
      });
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

/** What is drawn with soft edges on a flat square: a shadow on the ground, or what is left to see of a propeller that goes round quickly. */
function softMaterial(name: string, shade: (u: number, v: number) => number, look: THREE.MeshBasicMaterialParameters): THREE.MeshBasicMaterial {
  const material = new THREE.MeshBasicMaterial({ map: shadeTexture(shade, 128), transparent: true, depthWrite: false, ...look });
  material.name = name;
  return material;
}

/**
 * The planes of Skylark Airfield, where the piece that runs them has them:
 * Buttercup, whether Milo flies her, has left her standing or has jumped out of
 * her, and his seven friends' beside them, or with the friends in them in the
 * Ring Race, where the gliders he has found ride along with Suki; in the games
 * that are flown low they ride with Milo, in cups of the same kind. The friends'
 * planes are drawn all together, each simpler the further off. Propellers turn,
 * and are a soft disc once they are quick; under every plane lies a soft shadow
 * in the shape of one, that tells where in the air she is. As Buttercup loops
 * the loop she leaves a ribbon of coloured smoke; the water splashes up where
 * she comes down on it, and she leaves a wake of foam.
 */
export function PlaneField() {
  const { tier } = useQuality();
  const { blobShadow } = useWorldLook();
  const field = useField();
  const made = useMemo(
    () => ({ milo: buildPlane("milo"), wheel: buildWheel(), propeller: buildPropeller(), cups: buildNest(), glider: buildGliderRider(), disc: new THREE.PlaneGeometry(2, 2), shade: shadowSquare() }),
    [],
  );
  const materials = useMemo(
    () => ({
      disc: softMaterial("propeller disc", discShade, { color: DISC, side: THREE.DoubleSide }),
      shade: softMaterial("plane shadow", planeShade, { color: blobShadow, opacity: BLOB_SHADOW_OPACITY, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
      smoke: smokeMaterial(),
    }),
    [blobShadow],
  );
  const ribbon = useMemo(() => new Trail(LOOP_RIBBON), []);
  const wake = useMemo(() => new Trail(WAKE), []);
  useEffect(() => () => Object.values(made).forEach((geometry) => geometry.dispose()), [made]);
  useEffect(() => () => [ribbon, wake].forEach((trail) => trail.geometry.dispose()), [ribbon, wake]);
  useEffect(
    () =>
      gameEvents.on("plane-event", (event) => {
        const [mine] = airfieldView.planes;
        if (event.type !== "land" || mine?.pilot !== "milo") return;
        const { x, y, z } = mine.place;
        if (event.water) spawnBurst({ x, y: y + 0.3, z, count: 26, colors: SPRAY, speed: 3, lift: 3.2, gravity: 8, life: 0.9, size: 0.26 });
        else spawnBurst({ x, y: y + 0.1, z, count: 10, colors: DUST, speed: 1.6, lift: 0.8, gravity: 2.6, life: 0.6, size: 0.24 });
      }),
    [],
  );
  useEffect(
    () => () => {
      for (const material of Object.values(materials)) {
        material.map?.dispose();
        material.dispose();
      }
    },
    [materials],
  );

  const milo = useRef<THREE.Mesh>(null);
  const holder = useRef<THREE.Group>(null);
  const wheels = useRef<THREE.InstancedMesh>(null);
  const cups = useRef<THREE.Mesh>(null);
  const propellers = useRef<THREE.InstancedMesh>(null);
  const discs = useRef<THREE.InstancedMesh>(null);
  const shades = useRef<THREE.InstancedMesh>(null);
  const gliders = useRef<THREE.InstancedMesh>(null);
  const smoke = useRef<THREE.Mesh>(null);
  const foam = useRef<THREE.Mesh>(null);
  /** How far Buttercup's wheels have rolled round, and the scenery's clock when they last did: they stand still while the game is paused. */
  const rolled = useRef({ round: 0, at: 0 });

  useFrame((three) => {
    const { planes, racing, aboard } = airfieldView;
    const since = Math.max(0, Math.min(0.1, runtime.time - rolled.current.at));
    rolled.current.at = runtime.time;
    const calm = lessMotion?.matches ?? false;
    const ready = field.current;
    if (ready && racing) takeTurn(ready, TURN.waiting);
    const drawing = ready ? (ready.batch ?? ready.arrivals) : null;
    const drawn = ready ? (ready.batch?.mesh ?? ready.arrivals.group) : null;
    if (holder.current && drawn && drawn.parent !== holder.current) {
      holder.current.clear();
      holder.current.add(drawn);
    }

    const camera = three.camera as THREE.PerspectiveCamera;
    const sight = { scale: sightScale(three.gl.domElement.height, camera.fov), tolerance: DETAIL_TOLERANCE[tier] };
    const errors = PLANE_DETAIL.slice(0, drawing?.levels ?? 1);
    const riding = racing || aboard ? Math.min(useProgressStore.getState().progress.airfield.found.length, GLIDER_SEATS.length) : 0;
    for (const mesh of [milo.current, wheels.current, cups.current, gliders.current]) if (mesh) mesh.visible = false;
    drawing?.begin();
    let [seen, quick] = [0, 0];
    // While she is out of sight nothing is laid behind her.
    if (!planes.some(({ pilot }) => pilot === "milo")) for (const trail of [ribbon, wake]) trail.lay(null, runtime.time);
    for (const { pilot, place, size, spin, flown, rolls, loops, floats } of planes) {
      matrix.compose(position.set(place.x, place.y, place.z), quaternion.setFromEuler(turned.set(place.pitch, place.yaw, place.roll)), scale.setScalar(size));
      if (pilot === "milo") {
        if (milo.current && wheels.current) {
          milo.current.visible = wheels.current.visible = true;
          milo.current.position.copy(position);
          milo.current.quaternion.copy(quaternion);
          milo.current.scale.copy(scale);
          rolled.current.round = rollWheel(rolled.current.round, rolls, since, WHEEL.radius) % (Math.PI * 2);
          PLANE_WHEELS.forEach((at, i) => wheels.current?.setMatrixAt(i, step.makeRotationX(rolled.current.round).setPosition(...at).premultiply(matrix)));
          wheels.current.instanceMatrix.needsUpdate = true;
        }
        ribbon.lay(loops ? place : null, runtime.time);
        wake.lay(floats && rolls > WAKE_FROM ? wakePlace(place, flat) : null, runtime.time);
      } else if (!drawing?.show(pilot, matrix, detailFor(errors, camera.position.distanceTo(position), sight, drawing.levelOf(pilot)), flown)) {
        // Nothing turns, and nothing throws a shadow, where no plane is to be seen yet.
        continue;
      }
      propellers.current?.setMatrixAt(seen, step.makeRotationZ(blade(spin, calm)).setPosition(...PROPELLER.at).premultiply(matrix));
      shades.current?.setMatrixAt(seen++, planeShadow(place, step, size));
      const open = discOf(spin) * PROPELLER.radius;
      if (open > 0) discs.current?.setMatrixAt(quick++, step.makeScale(open, open, 1).setPosition(PROPELLER.at[0], PROPELLER.at[1], PROPELLER.at[2] + 0.02).premultiply(matrix));
      if (pilot === (aboard ? "milo" : "suki") && gliders.current && riding > 0) {
        for (let i = 0; i < riding; i++) {
          // They peep out a little now and then, one after another.
          const [x, y, z] = GLIDER_SEATS[i];
          gliders.current.setMatrixAt(i, step.makeTranslation(x, y + (calm ? 0 : Math.max(0, Math.sin(runtime.time * 3 + i * 1.9)) * 0.03), z).premultiply(matrix));
        }
        if (cups.current && aboard) {
          cups.current.visible = true;
          cups.current.position.copy(position);
          cups.current.quaternion.copy(quaternion);
          cups.current.scale.copy(scale);
        }
        gliders.current.count = riding;
        gliders.current.visible = true;
        gliders.current.instanceMatrix.needsUpdate = true;
      }
    }
    drawing?.end();
    for (const [mesh, count] of [[propellers.current, seen], [shades.current, seen], [discs.current, quick]] as const) {
      if (!mesh) continue;
      mesh.count = count;
      mesh.visible = count > 0;
      mesh.instanceMatrix.needsUpdate = true;
    }
    if (smoke.current) smoke.current.visible = ribbon.draw(runtime.time, camera.position);
    if (foam.current) foam.current.visible = wake.draw(runtime.time, camera.position);
  });

  return (
    <>
      <mesh name="Buttercup" ref={milo} geometry={made.milo} material={solidMaterial} visible={false} castShadow />
      <instancedMesh name="Buttercup's wheels" ref={wheels} args={[made.wheel, solidMaterial, PLANE_WHEELS.length]} frustumCulled={false} visible={false} />
      <group name="the friends' planes" ref={holder} />
      <instancedMesh name="propellers" ref={propellers} args={[made.propeller, solidMaterial, MOST]} frustumCulled={false} visible={false} />
      <mesh name="cups on Buttercup" ref={cups} geometry={made.cups} material={solidMaterial} visible={false} />
      <instancedMesh name="gliders riding along" ref={gliders} args={[made.glider, solidMaterial, GLIDER_SEATS.length]} frustumCulled={false} visible={false} />
      <instancedMesh name="plane shadows" ref={shades} args={[made.shade, materials.shade, MOST]} frustumCulled={false} visible={false} renderOrder={1} />
      <mesh name="wake" ref={foam} geometry={wake.geometry} material={materials.smoke} frustumCulled={false} visible={false} renderOrder={2} />
      <mesh name="loop smoke" ref={smoke} geometry={ribbon.geometry} material={materials.smoke} frustumCulled={false} visible={false} renderOrder={3} />
      <instancedMesh name="propeller discs" ref={discs} args={[made.disc, materials.disc, MOST]} frustumCulled={false} visible={false} renderOrder={4} />
    </>
  );
}
