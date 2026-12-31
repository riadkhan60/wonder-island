"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { chimeUnder, standingStill } from "@/game/logic/proximity";
import { tuneHint } from "@/game/logic/tunes";
import { gameEvents } from "@/game/state/events";
import { useGameStore } from "@/game/state/gameStore";
import { runtime } from "@/game/state/runtime";
import { ADDS_LIGHT } from "../lib/addsLight";
import { getGlowTexture, sceneryMaterial } from "../lib/materials";
import { GEM_RAINBOW } from "../lib/palette";
import { useSceneWorld } from "../lib/sceneWorld";
import { WHIRR, whirr } from "../worlds/airfield/singingPropeller";
import { buildChime } from "./chimeModels";

/** Seconds a stone goes on glowing after it has sung. */
const RING_SECONDS = 1.1;
/** How brightly, and how fast, the stone to hop on next glows when a child is given a helping hand. */
const HINT_GLOW = 0.42;
const HINT_PULSE = 4.5;
/** How far a flat stone's or drum's top stands out of the ground, and how far it gives under Milo's feet. A log has its own `top`. */
const STONE_TOP = 0.06;
const STONE_GIVE = 0.045;

/** Whether this child, or a grown-up for them, has asked for less motion: then the propellers glow, but do not whirr. */
const lessMotion = typeof window !== "undefined" && "matchMedia" in window ? window.matchMedia("(prefers-reduced-motion: reduce)") : null;

const dummy = new THREE.Object3D();
const tint = new THREE.Color();
const white = new THREE.Color("#ffffff");
const feet = { x: 0, y: 0, z: 0, grounded: true };

/**
 * Singing stones: flat stones in the colours of the rainbow (little drums in
 * Sunny Savanna, hollow logs in Jungle Falls, which Milo steps up onto, steel
 * barrels sunk to their lids in Turbo Canyon, and so on: see chimeModels).
 * Each one sings its own note when Milo steps on it, and glows for a moment.
 * Walking along the row plays a scale; hopping about makes up a tune. When
 * the music box plays a tune, each stone lights up as its note sounds, and
 * the stones Milo then hops on are his go at copying it. The propellers of
 * Skylark Airfield whirr as they sing.
 */
export function Chimes() {
  const world = useSceneWorld();
  const chimes = world.chimes;
  const stones = useRef<THREE.InstancedMesh>(null);
  const glows = useRef<THREE.InstancedMesh>(null);
  /** The stone Milo is standing on, so that it sings once each time he steps onto it. */
  const under = useRef<string | null>(null);
  /** Whether that step has counted towards a tune, or never can: a stone he only passes over may yet count if he stops on it. */
  const settled = useRef(true);
  /** Game time at which each stone last sang. */
  const sungAt = useRef(new Map<string, number>());
  /** How far each propeller has turned, and how fast it goes. */
  const whirring = useRef(new Map<string, { turn: number; speed: number }>());
  const lastTime = useRef(runtime.time);
  const whirrs = world.chimeWord === "propellers";

  // Flat stones in most worlds; each of the newer worlds has a singing toy of its own (see chimeModels).
  const stoneGeometry = useMemo(() => buildChime(world.chimeWord), [world.chimeWord]);
  const glowGeometry = useMemo(() => new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), []);
  const glowMaterial = useMemo(() => {
    const material = new THREE.MeshBasicMaterial({
      map: getGlowTexture(),
      transparent: true,
      depthWrite: false,
      ...ADDS_LIGHT,
      fog: false,
    });
    material.name = "chime-glow";
    return material;
  }, []);
  useEffect(
    () => () => {
      stoneGeometry.dispose();
      glowGeometry.dispose();
      glowMaterial.dispose();
    },
    [stoneGeometry, glowGeometry, glowMaterial],
  );

  useEffect(() => {
    const sing = ({ id }: { id: string }) => {
      sungAt.current.set(id, runtime.time);
      if (whirrs && !lessMotion?.matches) whirring.current.set(id, { turn: whirring.current.get(id)?.turn ?? 0, speed: WHIRR.full });
    };
    const unsubscribe = [gameEvents.on("chime", sing), gameEvents.on("tune-note", sing)];
    return () => unsubscribe.forEach((off) => off());
  }, [whirrs]);

  useFrame(() => {
    const stone = stones.current;
    const glow = glows.current;
    if (!stone || !glow) return;
    const t = runtime.time;
    const passed = Math.max(0, t - lastTime.current);
    lastTime.current = t;

    // --- Is Milo on a stone? A stone he has just stepped onto sings, and counts if he is copying a tune. ---
    const game = useGameStore.getState();
    if (game.phase === "playing") {
      const p = runtime.player;
      feet.x = p.x;
      feet.y = p.y;
      feet.z = p.z;
      feet.grounded = p.grounded;
      const here = chimeUnder(feet, chimes);
      if (here && here.id !== under.current) {
        gameEvents.emit("chime", { id: here.id, note: here.note });
        settled.current = false;
      }
      // A wrong stone he is only passing over waits to see whether he stops on it.
      if (here && !settled.current) settled.current = game.singStone(here.note, t, standingStill(p));
      under.current = here ? here.id : null;
    }
    const tune = useGameStore.getState().tune;
    const hint = tune ? tuneHint(tune) : null;

    // --- Draw ---
    for (let i = 0; i < chimes.length; i++) {
      const chime = chimes[i];
      const sung = sungAt.current.get(chime.id);
      const ring = sung === undefined ? 0 : Math.max(0, 1 - (t - sung) / RING_SECONDS);
      const pressed = under.current === chime.id ? 1 : 0;
      const colour = GEM_RAINBOW[chime.note % GEM_RAINBOW.length];
      // The stone to hop on next, for a child who has heard the tune a few times: a soft glow that comes and goes.
      const helping = chime.note === hint && ring === 0 ? HINT_GLOW * (0.6 + 0.4 * Math.sin(t * HINT_PULSE)) : 0;

      // A stone gives a little under his feet (a log does not), and each shivers while it rings.
      const top = chime.top ?? STONE_TOP;
      const give = chime.top === undefined ? STONE_GIVE : 0;
      const spun = whirring.current.get(chime.id);
      if (spun) {
        const step = whirr(spun.speed, passed);
        spun.turn += step.turned;
        spun.speed = step.speed;
      }
      dummy.position.set(chime.x, chime.y + top - pressed * give + Math.sin(t * 38) * 0.008 * ring, chime.z);
      dummy.rotation.set(0, (chime.yaw ?? i * 0.7) + (spun?.turn ?? 0), 0);
      dummy.scale.set(chime.radius * (chime.stretch ?? 1), 1, chime.radius);
      dummy.updateMatrix();
      stone.setMatrixAt(i, dummy.matrix);
      stone.setColorAt(i, tint.set(colour).lerp(white, Math.max(ring, helping) * 0.55));

      // A ring of light spreads out from it and fades; a stone that helps glows where it lies.
      const light = ring > 0 ? ring : helping;
      const spread = chime.radius * (ring > 0 ? 2.4 + (1 - ring) * 2.2 : 2.6);
      dummy.position.set(chime.x, chime.y + STONE_TOP + 0.05, chime.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(light > 0 ? spread : 0, 1, light > 0 ? spread : 0);
      dummy.updateMatrix();
      glow.setMatrixAt(i, dummy.matrix);
      // With additive blending, a darker colour is a fainter light.
      glow.setColorAt(i, tint.set(colour).multiplyScalar(ring > 0 ? ring * ring * 0.9 : helping));
    }
    stone.instanceMatrix.needsUpdate = true;
    glow.instanceMatrix.needsUpdate = true;
    if (stone.instanceColor) stone.instanceColor.needsUpdate = true;
    if (glow.instanceColor) glow.instanceColor.needsUpdate = true;
  });

  if (chimes.length === 0) return null;
  // Toys that stand up out of the ground, like logs, cast a shadow on it; flat stones need none.
  const standsUp = chimes.some((chime) => chime.top !== undefined);
  return (
    <>
      <instancedMesh
        ref={stones}
        args={[stoneGeometry, sceneryMaterial, chimes.length]}
        frustumCulled={false}
        castShadow={standsUp}
        receiveShadow
      />
      <instancedMesh ref={glows} args={[glowGeometry, glowMaterial, chimes.length]} frustumCulled={false} renderOrder={4} />
    </>
  );
}
