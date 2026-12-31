"use client";

import { useFrame } from "@react-three/fiber";
import { CuboidCollider, CylinderCollider, RigidBody } from "@react-three/rapier";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { gameEvents } from "@/game/state/events";
import { useGameStore } from "@/game/state/gameStore";
import { useProgressStore } from "@/game/state/progressStore";
import { runtime } from "@/game/state/runtime";
import type { JobKind, JobSpotSpec } from "@/game/world/types";
import { spawnBurst } from "../effects/particleBus";
import { ADDS_LIGHT } from "../lib/addsLight";
import { windOnly } from "../lib/geometry";
import { getGlowTexture, sceneryMaterial } from "../lib/materials";
import { useSceneWorld } from "../lib/sceneWorld";
import { useQuality } from "../lib/useQuality";
import { FLAG_HOIST, FLAG_RISE, flagMatrix, waitingSwing } from "./flag";
import { buildJobModels, JOB_REACH, JOB_SOLIDS, placeColour, placeTurn, RACE_FLAG, stanceOf, waitingTurn, type JobModels } from "./jobModels";
import { KITE_LINE, KITE_RISE, placeKite } from "./kite";
import { LAUNCH, launchLift, launchTremble, rocketShown, starGlow } from "./launch";
import { PINWHEEL, PINWHEEL_SPIN, pinwheelAngle, pinwheelMatrix } from "./pinwheel";
import { giveWay } from "./softAnimals";

/** How far above or below a place he may be and still reach it: not from a bridge, nor from the top of a hill. */
const JOB_LIFT = 1.6;
/** Seconds the old thing takes to go, how long the new one waits, and how long it takes to grow. */
const SHRINK_SECONDS = 0.3;
const GROW_DELAY = 0.12;
const GROW_SECONDS = 0.9;
/** A sparkle rises over one of the places still in need this often, if it is near enough to be seen. */
const TWINKLE_EVERY = 0.45;
const TWINKLE_RANGE = 35;
/** A rocket on its way up leaves a puff of sparkles behind it this often. */
const TRAIL_EVERY = 0.05;
/** The flag at a launch pad waits until its rocket is well clear before it pops up. */
const FLAG_DELAY = LAUNCH.rumble + 0.7;

/** The colours of each job: the glint over a place that needs help, and the sparkles when the help is done. */
const JOB_LOOKS: Record<JobKind, { mark: string; burst: readonly string[] }> = {
  water: { mark: "#bfe6ff", burst: ["#7cc7ff", "#bfe6ff", "#ff8fb1", "#ffffff"] },
  light: { mark: "#fff2a6", burst: ["#ffd43b", "#ffb22e", "#fff6c2", "#ffffff"] },
  build: { mark: "#ffffff", burst: ["#f2cf86", "#fff2a6", "#ff6b6b", "#ffffff"] },
  plant: { mark: "#d8f5c0", burst: ["#69c06e", "#ffa94d", "#fff2a6", "#ffffff"] },
  dig: { mark: "#ffe7b3", burst: ["#f6ead0", "#c08a45", "#fff2a6", "#ffffff"] },
  fill: { mark: "#c4f3ff", burst: ["#62c3c9", "#9fe2cc", "#bfe6ff", "#ffffff"] },
  hang: { mark: "#fff1c1", burst: ["#86cdf0", "#ffd93d", "#ff9f43", "#ffffff"] },
  launch: { mark: "#ffe9a8", burst: ["#ffd43b", "#ff9f43", "#fff6c2", "#ffffff"] },
  wake: { mark: "#e6dcff", burst: ["#d7b8ff", "#ffffff", "#ff9ec4", "#fff2a6"] },
  fly: { mark: "#e6f6ff", burst: ["#ff6b6b", "#ffd43b", "#7cc7ff", "#ffffff"] },
  raise: { mark: "#fff0c9", burst: ["#ffffff", "#ffd43b", "#ff7b54", "#7cc7ff"] },
  paint: { mark: "#fff4d6", burst: ["#ff6b6b", "#ffd43b", "#5aa9ff", "#ffffff"] },
  polish: { mark: "#fff0b8", burst: ["#ffd43b", "#fff6c2", "#ffb22e", "#ffffff"] },
  mend: { mark: "#fff0c9", burst: ["#fbf1d8", "#ff9f43", "#5fd3c0", "#ffffff"] },
  prop: { mark: "#e2f8c8", burst: ["#8fd45f", "#ff9ec4", "#fff2a6", "#ffffff"] },
  wind: { mark: "#ffe6b8", burst: ["#ffd43b", "#e39a5f", "#7edbd0", "#ffffff"] },
  open: { mark: "#e3e9ff", burst: ["#ffcf3f", "#fff2a6", "#c98fd6", "#ffffff"] },
  pump: { mark: "#ffe9b0", burst: ["#ffc93c", "#ff9ec4", "#a583ea", "#ffffff"] },
  spin: { mark: "#fff0b8", burst: ["#5cab4e", "#ffd43b", "#ff6b6b", "#ffffff"] },
};

/** A lit lantern's glow. */
const LANTERN_GLOW = new THREE.Color("#ffb54a");

/** What is planted or watered parts for Milo like everything else that grows. A birdhouse, a kite or a robot's arm does not. */
function forMilo(kind: JobKind, models: JobModels): JobModels {
  if (kind !== "water" && kind !== "plant") for (const each of [models.base, models.before, models.after]) windOnly(each);
  return models;
}

/** Whether this child, or a grown-up for them, has asked for less motion: then the pinwheels go round slowly. */
const lessMotion = typeof window !== "undefined" && "matchMedia" in window ? window.matchMedia("(prefers-reduced-motion: reduce)") : null;

const dummy = new THREE.Object3D();
const tint = new THREE.Color();

/** Quick to grow, a little too big for a moment, then just right. */
function pop(k: number): number {
  if (k <= 0) return 0;
  if (k >= 1) return 1;
  const c = 2.2;
  const u = k - 1;
  return 1 + (c + 1) * u * u * u + c * u * u;
}

function hide(mesh: THREE.InstancedMesh, index: number, at: JobSpotSpec) {
  dummy.position.set(at.x, at.y - 50, at.z);
  dummy.rotation.set(0, 0, 0);
  dummy.scale.setScalar(0);
  dummy.updateMatrix();
  mesh.setMatrixAt(index, dummy.matrix);
}

/**
 * The places of a world's helping job: wilted flowers, lanterns gone dark,
 * heaps of sand, sacks of seeds, mounds of earth, dry pools, fallen
 * birdhouses, toy rockets on their pads, kites in the grass or race flags
 * slid down their poles, each with a glint over it. Notices when Milo is
 * close enough to help, and when he has helped, the old thing goes and the
 * new one grows in its place, with a burst of sparkles. A toy rocket goes
 * its own way: straight up, to become a star (see launch); a kite climbs on
 * its line into the breeze, to fly there for good (see kite); a race flag
 * goes up its pole hand over hand, to fly from the top (see flag); and a
 * pinwheel is there all along: the ivy that held it drops off, and it goes
 * round for good (see pinwheel). In a world with a breeze, every place is
 * turned the way the breeze blows; a new door lies pointing at its house (see
 * placeTurn).
 */
export function Jobs() {
  const world = useSceneWorld();
  const { job } = world;
  const { kind, spots } = job;
  const { sparkles } = useQuality();
  const base = useRef<THREE.InstancedMesh>(null);
  const before = useRef<THREE.InstancedMesh>(null);
  const after = useRef<THREE.InstancedMesh>(null);
  const halo = useRef<THREE.InstancedMesh>(null);
  /** Game time at which each place was helped, while this world has been on screen. */
  const doneAt = useRef(new Map<string, number>());
  const twinkleAt = useRef(0);
  /** The rockets in flight, with the game time at which each next leaves a puff behind it. */
  const trailAt = useRef(new Map<string, number>());
  /** The kites and race flags on their way up, and the pinwheels gathering speed, each to sparkle once when it gets there. */
  const rising = useRef(new Set<string>());
  const flies = kind === "launch";
  const kites = kind === "fly";
  const flags = kind === "raise";
  const wheels = kind === "spin";
  /** A clockwork robot stays where it stands: wound up, it straightens. */
  const robots = kind === "wind";
  /** What waits to be helped takes its place's colour too: a toy rocket, a kite, a race flag, the paint in a tin by a door, a robot's coat, a soft animal. */
  const colouredBefore = flies || kites || flags || robots || kind === "paint" || kind === "pump";
  /** Which way each place is turned: the way the breeze blows, where there is one (see placeTurn). */
  const turnAt = (index: number) => placeTurn(job, index);
  /** How each place stands: turned that way and, where it lies flat, leaning as its ground leans. */
  const stances = useMemo(() => spots.map((spot, i) => stanceOf(kind, spot, placeTurn(job, i), world.terrainHeight)), [job, kind, spots, world]);

  const models = useMemo(() => forMilo(kind, buildJobModels(kind)), [kind]);
  /**
   * The height things grow from and shrink to. Flowers, castles and pumpkins come up out of the
   * ground; a lantern's glass lights up from the middle, where the flame is.
   */
  const pivot = kind === "light" ? models.focus : 0;
  /** The glint floats a little over the top of what needs help. */
  const markHeight = useMemo(() => {
    models.base.computeBoundingBox();
    models.before.computeBoundingBox();
    models.after.computeBoundingBox();
    // Over a pinwheel's wheel as well, which is there before Milo helps.
    return Math.max(models.base.boundingBox!.max.y, models.before.boundingBox!.max.y, wheels ? models.after.boundingBox!.max.y : 0) + 0.35;
  }, [models, wheels]);
  const haloGeometry = useMemo(() => new THREE.PlaneGeometry(1, 1), []);
  const haloMaterial = useMemo(() => {
    const material = new THREE.MeshBasicMaterial({
      map: getGlowTexture(),
      transparent: true,
      depthWrite: false,
      ...ADDS_LIGHT,
      fog: false,
    });
    material.name = "job-glint";
    return material;
  }, []);
  // Glass with a flame behind it gives light: it is drawn unlit, as bright on its shady side as on its sunny one.
  const glowMaterial = useMemo(() => {
    const material = new THREE.MeshBasicMaterial({ vertexColors: true });
    material.name = "job-glow";
    return material;
  }, []);
  useEffect(
    () => () => {
      models.base.dispose();
      models.before.dispose();
      models.after.dispose();
      haloGeometry.dispose();
      haloMaterial.dispose();
      glowMaterial.dispose();
    },
    [models, haloGeometry, haloMaterial, glowMaterial],
  );

  // What is always there never moves; the little flags take a colour each (lantern glass keeps its own),
  // and a toy rocket waits in the colour its flag will fly, a kite or a race flag in the colour it will fly in,
  // and the paint in the tin by a door in the colour the door will be.
  useEffect(() => {
    const mesh = base.current;
    const waiting = before.current;
    const grown = after.current;
    if (!mesh || !waiting || !grown) return;
    spots.forEach((spot, i) => {
      dummy.position.set(spot.x, spot.y, spot.z);
      dummy.quaternion.copy(stances[i]);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      if (kind !== "light") grown.setColorAt(i, tint.set(placeColour(i, kind)));
      if (colouredBefore) waiting.setColorAt(i, tint.set(placeColour(i, kind)));
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (grown.instanceColor) grown.instanceColor.needsUpdate = true;
    if (waiting.instanceColor) waiting.instanceColor.needsUpdate = true;
  }, [stances, spots, kind, colouredBefore]);

  useEffect(
    () =>
      gameEvents.on("job-done", ({ id }) => {
        const spot = spots.find((s) => s.id === id);
        if (!spot) return;
        doneAt.current.set(id, runtime.time);
        if (flies) trailAt.current.set(id, 0);
        if (kites || flags || wheels) rising.current.add(id);
        spawnBurst({
          x: spot.x,
          y: spot.y + models.focus + 0.2,
          z: spot.z,
          count: 26,
          colors: JOB_LOOKS[kind].burst,
          speed: 3.6,
          lift: 2.6,
          life: 1.1,
          size: 0.26,
        });
      }),
    [spots, kind, models, flies, kites, flags, wheels],
  );

  // Nothing may still be "nearby" once this world has been left behind.
  useEffect(() => () => useGameStore.getState().setNearbyJob(null), []);

  useFrame((state) => {
    const old = before.current;
    const grown = after.current;
    const glint = halo.current;
    if (!old || !grown || !glint) return;
    const game = useGameStore.getState();
    const done = useProgressStore.getState().progress[world.id].jobs;
    const t = runtime.time;
    const p = runtime.player;

    // --- Which place, if any, can Milo help at? The nearest one still in need. ---
    if (game.phase === "menu") {
      game.setNearbyJob(null);
    } else {
      let nearest: JobSpotSpec | null = null;
      let best = JOB_REACH;
      for (const spot of spots) {
        if (done.includes(spot.id) || Math.abs(p.y - spot.y) > JOB_LIFT) continue;
        const distance = Math.hypot(spot.x - p.x, spot.z - p.z);
        if (distance <= best) {
          nearest = spot;
          best = distance;
        }
      }
      game.setNearbyJob(nearest ? nearest.id : null);
    }
    const near = game.nearbyJob;

    // --- Now and then a sparkle rises over a place that needs help. ---
    if (sparkles && t > twinkleAt.current) {
      twinkleAt.current = t + TWINKLE_EVERY;
      const spot = spots[Math.floor(Math.random() * spots.length)];
      const seen = Math.hypot(spot.x - runtime.view.x, spot.z - runtime.view.z) < TWINKLE_RANGE;
      if (seen && !done.includes(spot.id)) {
        spawnBurst({
          x: spot.x,
          y: spot.y + markHeight - 0.2,
          z: spot.z,
          count: 1,
          colors: [JOB_LOOKS[kind].mark, "#ffffff"],
          speed: 0.5,
          lift: 0.7,
          gravity: 0,
          life: 1.3,
          size: 0.15,
        });
      }
    }

    // --- Draw ---
    const still = lessMotion?.matches ?? false;
    for (let i = 0; i < spots.length; i++) {
      const spot = spots[i];
      const helped = done.includes(spot.id);
      const since = doneAt.current.get(spot.id);
      const age = helped && since !== undefined ? t - since : Infinity;

      // What needed help: there until Milo helps, then it shrinks away. A rocket does not shrink: it flies.
      // Nor does a race flag, or a robot: the flag that flies, and the robot that waves, take their places at once.
      const going = age < SHRINK_SECONDS ? 1 - age / SHRINK_SECONDS : 0;
      // The ivy round a pinwheel does not wobble when he comes near: it is the wheel that tugs at it.
      const oldSize = !helped ? 1 + (near === spot.id && !wheels ? Math.sin(t * 7) * 0.05 : 0) : going * going;
      if (flies && helped) {
        if (rocketShown(age)) {
          const lift = launchLift(age);
          dummy.position.set(spot.x + launchTremble(age), spot.y + lift, spot.z);
          dummy.rotation.set(0, turnAt(i), 0);
          dummy.scale.setScalar(1);
          dummy.updateMatrix();
          old.setMatrixAt(i, dummy.matrix);
          // Sparkles pour from under it all the way up.
          if (t >= (trailAt.current.get(spot.id) ?? Infinity)) {
            trailAt.current.set(spot.id, t + TRAIL_EVERY);
            spawnBurst({ x: spot.x, y: spot.y + lift + 0.12, z: spot.z, count: 2, colors: JOB_LOOKS.launch.burst, speed: 0.7, lift: -1.4, gravity: 0.6, life: 0.6, size: 0.24 });
          }
        } else {
          hide(old, i, spot);
          // Where it stops, it turns into a star with a little burst, once.
          if (trailAt.current.delete(spot.id)) {
            spawnBurst({ x: spot.x, y: spot.y + LAUNCH.height, z: spot.z, count: 14, colors: [placeColour(i, kind), "#ffffff", "#fff6c2"], speed: 2.4, lift: 0.4, gravity: 0.8, life: 1, size: 0.3 });
          }
        }
      } else if (oldSize <= 0 || ((flags || robots) && helped)) hide(old, i, spot);
      else {
        const tall = oldSize * (helped ? 1 + (1 - going) * 0.4 : 1);
        dummy.position.set(spot.x, spot.y + pivot * (1 - tall), spot.z);
        // A flag that waits hangs its own way and turns to and fro on its pole.
        if (flags) dummy.rotation.set(0, waitingTurn(job, i) + (still ? 0 : waitingSwing(t, i)), 0);
        else dummy.quaternion.copy(stances[i]);
        dummy.scale.set(oldSize, tall, oldSize);
        dummy.updateMatrix();
        old.setMatrixAt(i, dummy.matrix);
      }

      // What grows there instead: with a pop just after it is done, and simply there on a later visit.
      const growing = age === Infinity ? 1 : pop((age - (flies ? FLAG_DELAY : GROW_DELAY)) / GROW_SECONDS);
      if (wheels) {
        // A pinwheel is there before he helps as well, held fast, and starts to go round when he frees it.
        grown.setMatrixAt(i, pinwheelMatrix(dummy.matrix, spot, turnAt(i), pinwheelAngle(helped ? age : null, t, i, still)));
        // Once it is going well, it sparkles in its own colour, once.
        if (helped && age >= PINWHEEL_SPIN.gather && rising.current.delete(spot.id)) {
          spawnBurst({ x: spot.x, y: spot.y + PINWHEEL.axle, z: spot.z, count: 14, colors: [placeColour(i, kind), "#ffffff", "#fff6c2"], speed: 2.4, lift: 0.4, gravity: 0.6, life: 1, size: 0.28 });
        }
      } else if (helped && kites) {
        // A kite does not grow: from the moment Milo tosses it, it climbs on its line into the breeze.
        placeKite(dummy, spot, turnAt(i), age);
        dummy.updateMatrix();
        grown.setMatrixAt(i, dummy.matrix);
        // Where it settles, it sparkles in its own colour, once.
        if (age >= KITE_RISE.climb && rising.current.delete(spot.id)) {
          const out = Math.cos(KITE_LINE.rise) * KITE_LINE.length;
          spawnBurst({
            x: spot.x + Math.sin(turnAt(i)) * out,
            y: spot.y + KITE_LINE.knot + Math.sin(KITE_LINE.rise) * KITE_LINE.length,
            z: spot.z + Math.cos(turnAt(i)) * out,
            count: 14,
            colors: [placeColour(i, kind), "#ffffff", "#fff6c2"],
            speed: 2,
            lift: 0.5,
            gravity: 0.6,
            life: 1,
            size: 0.28,
          });
        }
      } else if (helped && flags) {
        // Nor does a race flag grow: from Milo's first pull, it goes up its pole and opens out in the breeze.
        grown.setMatrixAt(i, flagMatrix(dummy.matrix, spot, turnAt(i), age, waitingTurn(job, i) + (still || age === Infinity ? 0 : waitingSwing(t - age, i))));
        // At the top, it sparkles in its own colour, once.
        if (age >= FLAG_RISE.climb && rising.current.delete(spot.id)) {
          spawnBurst({
            x: spot.x + (Math.sin(turnAt(i)) * RACE_FLAG.fly) / 2,
            y: spot.y + FLAG_HOIST.high,
            z: spot.z + (Math.cos(turnAt(i)) * RACE_FLAG.fly) / 2,
            count: 14,
            colors: [placeColour(i, kind), "#ffffff", "#fff6c2"],
            speed: 2,
            lift: 0.5,
            gravity: 0.6,
            life: 1,
            size: 0.28,
          });
        }
      } else if (helped && robots) {
        // Nor does a robot: from the first turn of its key it is there, and stands up straight with a bounce.
        dummy.position.set(spot.x, spot.y, spot.z);
        dummy.rotation.set(0, turnAt(i), 0);
        dummy.scale.set(1, 0.84 + 0.16 * growing, 1);
        dummy.updateMatrix();
        grown.setMatrixAt(i, dummy.matrix);
      } else if (!helped || growing <= 0) hide(grown, i, spot);
      else {
        dummy.position.set(spot.x, spot.y + pivot * (1 - growing), spot.z);
        dummy.quaternion.copy(stances[i]);
        dummy.scale.setScalar(growing);
        // What he can bounce on gives under him, and wobbles.
        if (job.bounce) giveWay(dummy.scale, spot.id, t);
        dummy.updateMatrix();
        grown.setMatrixAt(i, dummy.matrix);
      }

      // A soft glint over a place that needs help; a warm glow round a lantern that has been lit.
      dummy.quaternion.copy(state.camera.quaternion);
      if (!helped) {
        const breathe = 0.85 + Math.sin(t * 2.4 + i * 1.3) * 0.2;
        dummy.position.set(spot.x, spot.y + markHeight, spot.z);
        dummy.scale.setScalar(breathe * (near === spot.id ? 1.35 : 1));
        dummy.updateMatrix();
        glint.setMatrixAt(i, dummy.matrix);
        glint.setColorAt(i, tint.set(JOB_LOOKS[kind].mark).multiplyScalar(0.55));
      } else if (kind === "light") {
        // The flame behind the glass flickers, and its glow with it.
        const glow = Math.min(1, Math.max(0, growing));
        dummy.position.set(spot.x, spot.y + models.focus, spot.z);
        dummy.scale.setScalar((1.8 + Math.sin(t * 9 + i) * 0.1 + Math.sin(t * 23 + i * 2) * 0.06) * glow);
        dummy.updateMatrix();
        glint.setMatrixAt(i, dummy.matrix);
        glint.setColorAt(i, tint.copy(LANTERN_GLOW).multiplyScalar(0.8));
      } else if (flies && starGlow(age) > 0) {
        // High over its pad, where the rocket stopped, its star shines on in the rocket's colour, and twinkles.
        dummy.position.set(spot.x, spot.y + LAUNCH.height, spot.z);
        dummy.scale.setScalar((2.6 + Math.sin(t * 3.1 + i * 2) * 0.35 + Math.sin(t * 7.3 + i) * 0.15) * starGlow(age));
        dummy.updateMatrix();
        glint.setMatrixAt(i, dummy.matrix);
        glint.setColorAt(i, tint.set(placeColour(i, kind)));
      } else {
        hide(glint, i, spot);
      }
    }
    old.instanceMatrix.needsUpdate = true;
    grown.instanceMatrix.needsUpdate = true;
    glint.instanceMatrix.needsUpdate = true;
    if (glint.instanceColor) glint.instanceColor.needsUpdate = true;
  });

  return (
    <>
      <instancedMesh ref={base} args={[models.base, sceneryMaterial, spots.length]} frustumCulled={false} castShadow receiveShadow />
      <instancedMesh ref={before} args={[models.before, sceneryMaterial, spots.length]} frustumCulled={false} castShadow />
      <instancedMesh
        ref={after}
        args={[models.after, kind === "light" ? glowMaterial : sceneryMaterial, spots.length]}
        frustumCulled={false}
        castShadow={kind !== "light"}
      />
      <instancedMesh ref={halo} args={[haloGeometry, haloMaterial, spots.length]} frustumCulled={false} renderOrder={4} />
    </>
  );
}

/** What Milo bumps into at the places of the job: the same before and after (see JOB_SOLIDS). */
export function JobColliders() {
  const world = useSceneWorld();
  const solid = JOB_SOLIDS[world.job.kind];
  if (!solid) return null;
  // A little way into the ground too, for a place on a gentle slope.
  const half = solid.height / 2 + 0.1;
  const { length } = solid;
  return (
    <RigidBody type="fixed" colliders={false}>
      {world.job.spots.map((spot, i) =>
        length === undefined ? (
          <CylinderCollider key={spot.id} args={[half, solid.radius]} position={[spot.x, spot.y + solid.height - half, spot.z]} />
        ) : (
          // A long thing, such as a door on its trestles, is a box turned the way its place is.
          <CuboidCollider
            key={spot.id}
            args={[solid.radius, half, length]}
            position={[spot.x, spot.y + solid.height - half, spot.z]}
            rotation={[0, placeTurn(world.job, i), 0]}
          />
        ),
      )}
    </RigidBody>
  );
}
