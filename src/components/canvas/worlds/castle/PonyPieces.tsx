"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef, type RefObject } from "react";
import * as THREE from "three";
import { riderPose } from "@/game/logic/gallopRace";
import { useGameStore } from "@/game/state/gameStore";
import { useProgressStore } from "@/game/state/progressStore";
import { runtime } from "@/game/state/runtime";
import { CASTLE_FRIENDS, DRAGONETS, supportHeight, type CastleFriendId } from "@/game/world/castle/layout";
import { getBlobGeometry } from "../../effects/BlobShadow";
import { inBackground, workFor } from "../../lib/background";
import { DETAIL_TOLERANCE, detailFor, sightScale, type Sight } from "../../lib/detail";
import { getBlobShadowMaterial, propMaterial, shadeTexture, signMaterial, solidMaterial } from "../../lib/materials";
import { useWorldLook } from "../../lib/sceneWorld";
import { simplifierReady } from "../../lib/simplify";
import { useQuality } from "../../lib/useQuality";
import { kartShade, kartShadow } from "../canyon/drive";
import { placePoint, type Place } from "../peaks/rides";
import { castleView } from "./castleView";
import { buildGateRibbon, gateRibbonPlace, isMazeClosed } from "./gateRibbon";
import { noseAt } from "./ponies";
import { PONY_DETAIL, PonyField, ponyFieldSteps } from "./ponyField";
import { friendHow, movePony, newDrawnPony, treatAt, type DrawnPony } from "./riding";
import { buildApple, buildHeart } from "./treats";

/** How long a turn at getting the ponies ready may take, in milliseconds: between frames, and while the Gallop waits for them. */
const TURN = { background: 6, waiting: 30 } as const;

/** The ponies as they are got ready while Milo is at the castle: Domino first, then the friends'. */
interface Herds {
  domino: PonyField | null;
  friends: PonyField | null;
  work: Generator<void, void, void> | null;
}

function* readyHerds(herds: Herds, simpler: boolean): Generator<void, void, void> {
  herds.domino = yield* ponyFieldSteps(["domino"], simpler);
  yield;
  herds.friends = yield* ponyFieldSteps(CASTLE_FRIENDS, simpler);
}

/** Takes a turn of `budget` milliseconds at getting the ponies ready. True once there is nothing left to do. */
function takeTurn(herds: Herds, budget: number): boolean {
  if (!herds.work) return herds.friends !== null;
  try {
    if (!workFor(herds.work, budget)) return false;
  } catch (error) {
    // The race goes on with whoever is ready, rather than waiting for the others for ever.
    console.error("The ponies of Storybook Castle could not all be got ready to draw.", error);
  }
  herds.work = null;
  return true;
}

/** Gets the ponies ready to draw while Milo is at the castle, a few short steps at a time from when he arrives, and lets them go when he leaves. */
function useHerds(): RefObject<Herds> {
  const herds = useRef<Herds>({ domino: null, friends: null, work: null });
  useEffect(() => {
    const ready = herds.current;
    let left = false;
    let stop = () => {};
    void simplifierReady().then((simpler) => {
      if (left) return;
      ready.work = readyHerds(ready, simpler);
      stop = inBackground(() => takeTurn(ready, TURN.background));
    });
    return () => {
      left = true;
      stop();
      for (const field of [ready.domino, ready.friends]) {
        field?.mesh.removeFromParent();
        field?.dispose();
      }
      Object.assign(ready, { domino: null, friends: null, work: null });
    };
  }, []);
  return herds;
}

const bodyMatrix = new THREE.Matrix4();
const turned = new THREE.Euler();
const quaternion = new THREE.Quaternion();
const position = new THREE.Vector3();
const scale = new THREE.Vector3(1, 1, 1);

/** Where a pony's body is drawn. */
function bodyAt({ x, y, z, yaw, pitch, roll }: Place): THREE.Matrix4 {
  return bodyMatrix.compose(position.set(x, y, z), quaternion.setFromEuler(turned.set(pitch, yaw, roll, "YXZ")), scale.setScalar(1));
}

/**
 * The castle's ponies where the riding puts them: Domino, whom Milo rides (he
 * is carried in her saddle before she is drawn), and in the Castle Gallop a
 * pony for each of the friends, who ride them, Esme with her dragonets along
 * once Milo has brought them home. Each is drawn simpler the further off it
 * is. When the sun casts no shadows, each has a soft one of its own.
 */
export function PonyPieces() {
  const { shadows, tier } = useQuality();
  const herds = useHerds();
  const holder = useRef<THREE.Group>(null);
  const sight = useRef<Sight>({ scale: 1, tolerance: 1 });
  const riders = useRef<Map<CastleFriendId, DrawnPony> | null>(null);

  useFrame((three, rawDelta) => {
    const { domino, friends } = herds.current;
    const game = useGameStore.getState();
    const played = game.activity?.game;
    const race = played?.id === "galloping" ? played.state : null;
    if (race && !friends) takeTurn(herds.current, TURN.waiting);
    for (const field of [domino, friends]) if (field && holder.current && field.mesh.parent !== holder.current) holder.current.add(field.mesh);

    const camera = three.camera as THREE.PerspectiveCamera;
    sight.current.scale = sightScale(three.gl.domElement.height, camera.fov);
    sight.current.tolerance = DETAIL_TOLERANCE[tier];
    const show = (field: PonyField, name: Parameters<PonyField["show"]>[0], { place, pose, look }: DrawnPony, passengers = 0) => {
      const body = bodyAt(place);
      const level = detailFor(PONY_DETAIL.slice(0, field.levels), camera.position.distanceTo(position), sight.current, field.levelOf(name));
      field.show(name, body, pose, level, passengers, look.time);
    };
    if (domino) {
      domino.begin();
      if (castleView.shown) show(domino, "domino", castleView.domino);
      domino.end();
    }
    if (race) riders.current ??= new Map(CASTLE_FRIENDS.map((id, i) => [id, newDrawnPony(i * 1.7)]));
    else riders.current = null;
    const drawn = riders.current;
    const dt = game.phase === "playing" ? Math.min(rawDelta, 0.1) : 0;
    const home = useProgressStore.getState().progress.castle.mission === "complete";
    friends?.begin();
    if (race && drawn) {
      race.riders.forEach((rider, i) => {
        const pony = movePony(drawn.get(rider.id)!, riderPose(race, i), friendHow(race, i), dt);
        if (friends) show(friends, rider.id, pony, home ? DRAGONETS.length : 0);
      });
    }
    friends?.end();
  });

  return (
    <>
      <group name="the ponies" ref={holder} />
      <Apple />
      <GateRibbon />
      {!shadows && <PonyShadows riders={riders} />}
    </>
  );
}

/** How big a pony's soft shadow is: along her body, and hardly wider than she is. */
const PONY_SHADOW = { halfWidth: 0.24, halfLength: 0.62, fade: 0.34 } as const;
const GROUND = { support: supportHeight };
const shadowMatrix = new THREE.Matrix4();

/** The ponies' soft shadows when the sun casts none, on the lowest graphics setting: on the ground under each, however high she leaps. */
function PonyShadows({ riders }: { riders: RefObject<Map<CastleFriendId, DrawnPony> | null> }) {
  const { blobShadow } = useWorldLook();
  const material = useMemo(() => {
    const soft = getBlobShadowMaterial().clone();
    soft.map = shadeTexture((u, v) => kartShade(u, v, PONY_SHADOW));
    soft.name = "pony-shadow";
    return soft;
  }, []);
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
    const lay = ({ at }: DrawnPony) => mesh.setMatrixAt(count++, kartShadow({ ...at, pitch: 0, roll: 0 }, GROUND, shadowMatrix, PONY_SHADOW, 0));
    if (castleView.shown && castleView.domino.seen) lay(castleView.domino);
    for (const pony of riders.current?.values() ?? []) lay(pony);
    mesh.count = count;
    mesh.visible = count > 0;
    if (count > 0) mesh.instanceMatrix.needsUpdate = true;
  });

  return <instancedMesh name="pony shadows" ref={shadows} args={[getBlobGeometry(), material, CASTLE_FRIENDS.length + 1]} frustumCulled={false} visible={false} renderOrder={2} />;
}

/** The ribbon across the way into the maze, for as long as one of the games on Domino's back is on. */
function GateRibbon() {
  const closed = useGameStore((s) => isMazeClosed(s.activity?.game));
  const ribbon = useMemo(() => (closed ? { model: buildGateRibbon(), place: gateRibbonPlace() } : null), [closed]);
  useEffect(() => () => ribbon?.model.dispose(), [ribbon]);
  if (!ribbon) return null;
  const { x, y, z, yaw } = ribbon.place;
  return <mesh name="ribbon across the maze" geometry={ribbon.model} material={propMaterial} position={[x, y, z]} rotation={[0, yaw, 0]} castShadow />;
}

const nose = new THREE.Vector3();

/** The apple Domino gets when Milo is down, bite by bite, and the hearts that go up over her as she is patted. */
function Apple() {
  const apple = useRef<THREE.Mesh>(null);
  const hearts = useRef<(THREE.Mesh | null)[]>([]);
  const models = useMemo(() => ({ apple: buildApple(), heart: buildHeart() }), []);
  useEffect(
    () => () => {
      models.apple.dispose();
      models.heart.dispose();
    },
    [models],
  );

  useFrame(({ camera }) => {
    const { thanked, domino, shown } = castleView;
    const treat = thanked === null || !shown ? null : treatAt(runtime.time - thanked);
    if (apple.current) {
      apple.current.visible = treat !== null && treat.apple > 0;
      if (treat && treat.apple > 0) {
        // Held out just under the end of her nose.
        apple.current.position.copy(noseAt(bodyAt(domino.place), domino.pose, nose)).setY(nose.y - 0.09);
        apple.current.scale.setScalar(treat.apple);
        apple.current.rotation.y = domino.at.yaw;
      }
    }
    hearts.current.forEach((heart, i) => {
      if (!heart) return;
      const one = treat?.hearts[i];
      heart.visible = one !== undefined && one.size > 0.02;
      if (!one || !heart.visible) return;
      const over = placePoint({ ...domino.at, pitch: 0, roll: 0 }, [i ? 0.3 : -0.1, 1.85 + one.up * 0.75, 0.4]);
      heart.position.set(over.x, over.y, over.z);
      heart.scale.setScalar(one.size);
      heart.quaternion.copy(camera.quaternion);
    });
  });

  return (
    <>
      <mesh name="Domino's apple" ref={apple} geometry={models.apple} material={solidMaterial} visible={false} castShadow />
      {[0, 1].map((i) => (
        <mesh
          key={i}
          name="heart over Domino"
          ref={(mesh) => {
            hearts.current[i] = mesh;
          }}
          geometry={models.heart}
          material={signMaterial}
          visible={false}
        />
      ))}
    </>
  );
}
