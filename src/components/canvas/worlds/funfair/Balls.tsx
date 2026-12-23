"use client";

import { useFrame } from "@react-three/fiber";
import { BallCollider, RigidBody, type RapierRigidBody } from "@react-three/rapier";
import { useEffect, useMemo, useRef, type RefObject } from "react";
import * as THREE from "three";
import { BALL } from "@/game/logic/ball";
import { MARBLE_FRIENDS } from "@/game/logic/marbleRun";
import { FAIR_GROUND } from "@/game/logic/fairSite";
import { useGameStore } from "@/game/state/gameStore";
import { getBlobGeometry } from "../../effects/BlobShadow";
import { inBackground, workFor } from "../../lib/background";
import { DETAIL_TOLERANCE, sightScale } from "../../lib/detail";
import { getBlobShadowMaterial } from "../../lib/materials";
import { simplifierReady } from "../../lib/simplify";
import { useQuality } from "../../lib/useQuality";
import { BALL_TINTS, bubbleField, newBubble } from "./bubble";
import { fairView } from "./fairView";
import { newMelting } from "./glow";
import { riderIn, RidersDrawn, riderSteps, type RiderShapes } from "./riders";
import { ballShade, BALL_FLOOR, smearOf } from "./rolling";

/** Room for a ball for everybody who races. */
const ROOM = MARBLE_FRIENDS.length + 1;

const matrix = new THREE.Matrix4();
const position = new THREE.Vector3();
const whole = new THREE.Vector3(1, 1, 1);
const tint = new THREE.Color();
const floor = { x: 0, y: 0, z: 0, yaw: 0 };

/**
 * How long a turn at getting the riders ready goes on for, in milliseconds:
 * a few at a time between other things while Milo is about the fair, and a
 * good many more each frame while a race is about to begin.
 */
const TURN = { background: 5, waiting: 28 } as const;

/** The riders' shapes as they are got ready from when Milo comes to the fair, and the drawing of them once they are. */
interface Readying {
  work: Generator<void, RiderShapes, void> | null;
  drawn: RidersDrawn | null;
}

/** Works on the riders' shapes for so many milliseconds. True once there is nothing more to do. */
function takeTurn(riders: Readying, material: THREE.Material, budget: number): boolean {
  if (!riders.work) return riders.drawn !== null;
  let shapes: RiderShapes | null = null;
  const { work } = riders;
  const last: Iterator<void, void, undefined> = {
    next: () => {
      const step = work.next();
      if (step.done) shapes = step.value;
      return { done: step.done, value: undefined };
    },
  };
  if (!workFor(last, budget)) return false;
  riders.work = null;
  riders.drawn = new RidersDrawn(shapes!, material);
  return true;
}

function useRiders(material: THREE.Material): RefObject<Readying> {
  const riders = useRef<Readying>({ work: null, drawn: null });
  useEffect(() => {
    const ready = riders.current;
    let left = false;
    let stop = () => {};
    void simplifierReady().then((simpler) => {
      if (left) return;
      ready.work = riderSteps(simpler);
      stop = inBackground(() => takeTurn(ready, material, TURN.background));
    });
    return () => {
      left = true;
      stop();
      ready.drawn?.mesh.removeFromParent();
      ready.drawn?.dispose();
      ready.work = null;
      ready.drawn = null;
    };
  }, [material]);
  return riders;
}

/**
 * Every big clear ball there is to be seen, just where the running of the
 * fair puts it: Milo's own, wherever it stands or rolls, and in Paco's race
 * those of all his friends, each with its friend running in it. The friends in
 * the cabins of the big wheel are drawn here too. The balls are four
 * drawings however many balls there are: the half of each behind whoever is
 * inside, the riders, the half before them, and the soft shades on the ground.
 */
export function Balls() {
  const { tier } = useQuality();
  const field = useMemo(() => bubbleField(), []);
  const halves = useMemo(() => ({ far: newBubble("far"), near: newBubble("near") }), []);
  const lit = useMemo(() => newMelting("riders"), []);
  useEffect(
    () => () => {
      for (const thing of [field.geometry, halves.far, halves.near, lit]) thing.dispose();
    },
    [field, halves, lit],
  );
  const riders = useRiders(lit);
  const holder = useRef<THREE.Group>(null);
  const far = useRef<THREE.InstancedMesh>(null);
  const near = useRef<THREE.InstancedMesh>(null);
  const shades = useRef<THREE.InstancedMesh>(null);

  useFrame(({ camera, gl }) => {
    const meshes = [far.current, near.current, shades.current];
    const [back, front, shade] = meshes;
    if (!back || !front || !shade || !holder.current) return;
    const { balls } = fairView;
    const played = useGameStore.getState().activity?.game;
    // Everybody is on the grid, or in their cabin, as soon as they can be.
    if ((played?.id === "marbling" || played?.id === "wheeling") && !riders.current.drawn) takeTurn(riders.current, lit, TURN.waiting);
    const drawn = riders.current.drawn;
    if (drawn && drawn.mesh.parent !== holder.current) holder.current.add(drawn.mesh);
    drawn?.begin({ scale: sightScale(gl.domElement.height, (camera as THREE.PerspectiveCamera).fov), tolerance: DETAIL_TOLERANCE[tier] });

    // What is out of the camera's sight altogether is not drawn: a sphere round all the balls there are says so.
    const reach = (back.boundingSphere ??= new THREE.Sphere());
    reach.center.set(0, 0, 0);
    for (const { drawn: ball } of balls) reach.center.add(position.set(ball.x, ball.y, ball.z));
    reach.center.divideScalar(Math.max(1, balls.length));
    reach.radius = 0;
    const spin = back.geometry.getAttribute("spin") as THREE.InstancedBufferAttribute;
    balls.forEach(({ who, drawn: ball }, i) => {
      position.set(ball.x, ball.y, ball.z);
      reach.radius = Math.max(reach.radius, position.distanceTo(reach.center) + BALL.radius);
      matrix.compose(position, ball.turn, whole);
      tint.set(BALL_TINTS[who]);
      for (const half of [back, front]) {
        half.setMatrixAt(i, matrix);
        half.setColorAt(i, tint);
      }
      spin.setXYZW(i, ball.axle.x, ball.axle.y, ball.axle.z, smearOf(ball.speed));
      shade.setMatrixAt(i, ballShade(ball, FAIR_GROUND, matrix));
      if (who === "milo" || !drawn) return;
      floor.x = ball.x;
      floor.y = ball.y - BALL.radius + BALL_FLOOR;
      floor.z = ball.z;
      floor.yaw = ball.yaw;
      const away = camera.position.distanceTo(position);
      drawn.show(who, riderIn("ball", floor, ball.stride, matrix), away);
      // The perch hangs still, however Vera hops under it.
      if (who === "vera" && fairView.batlings > 0) drawn.show(fairView.batlings, riderIn("ball", floor, 0, matrix), away);
    });
    for (const rider of drawn ? fairView.riders : []) drawn!.show(rider.who, riderIn(rider.place, rider, 0, matrix), camera.position.distanceTo(position.set(rider.x, rider.y, rider.z)));
    drawn?.end();
    spin.needsUpdate = true;
    front.boundingSphere = shade.boundingSphere = reach;
    for (const mesh of [back, front, shade]) {
      mesh.count = balls.length;
      mesh.visible = balls.length > 0;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  });

  return (
    <group ref={holder}>
      <instancedMesh name="the shades of the balls" ref={shades} args={[getBlobGeometry(), getBlobShadowMaterial(), ROOM]} visible={false} renderOrder={2} />
      <instancedMesh name="the balls, behind" ref={far} args={[field.geometry, halves.far, ROOM]} visible={false} renderOrder={3} />
      <instancedMesh name="the balls, before" ref={near} args={[field.geometry, halves.near, ROOM]} visible={false} renderOrder={5} />
    </group>
  );
}

/** Milo's ball when he is not in it: as solid to him as it looks. */
export function RestingBall() {
  const body = useRef<RapierRigidBody>(null);
  useFrame(() => {
    const ball = fairView.balls[0];
    const solid = ball?.who === "milo" && !fairView.inBall;
    const rigid = body.current;
    if (!rigid) return;
    if (rigid.isEnabled() !== solid) rigid.setEnabled(solid);
    if (!solid) return;
    const { x, y, z } = rigid.translation();
    const { drawn } = ball;
    if (Math.abs(x - drawn.x) + Math.abs(y - drawn.y) + Math.abs(z - drawn.z) > 1e-3) rigid.setTranslation(drawn, false);
  });
  return (
    <RigidBody ref={body} type="kinematicPosition" colliders={false} position={[0, -60, 0]}>
      <BallCollider args={[BALL.radius]} />
    </RigidBody>
  );
}
