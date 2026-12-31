"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { gameEvents } from "@/game/state/events";
import { runtime } from "@/game/state/runtime";
import { RINGS, VENTS } from "@/game/world/reef/layout";
import { LIGHT_SHAFTS, RAYS, SHOALS, WHALE, fishAt, jellyBob, swimAt, ventBubble } from "@/game/world/reef/life";
import { getScenery, type JellyInstance } from "@/game/world/reef/scenery";
import { terrainHeight } from "@/game/world/reef/terrain";
import { sceneryMaterial, solidMaterial } from "../../lib/materials";
import { useQuality } from "../../lib/useQuality";
import { buildBubble, buildFish, buildRayHalf, buildSunbeam, buildWhale } from "./creatures";
import { buildJelly } from "./models";
import { FISH, JELLIES } from "./palette";

const dummy = new THREE.Object3D();
const colour = new THREE.Color();
const white = new THREE.Color("#ffffff");

/** Puts a swimmer, whose model faces +z, where it is and turns it the way it is going, nose up or down as it climbs or dives. */
function place(object: THREE.Object3D, x: number, y: number, z: number, heading: number, pitch: number, roll = 0, size = 1) {
  object.position.set(x, y, z);
  object.rotation.set(-pitch, heading, roll, "YXZ");
  object.scale.setScalar(size);
}

/**
 * Shoals of little fish swimming their loops round the reef, all in one draw
 * call. Each fish is a shade of its shoal's colour of its own. Phones draw
 * fewer shoals of fewer fish.
 */
function Shoals() {
  const { butterflies } = useQuality();
  const shoals = butterflies <= 3 ? SHOALS.slice(0, 3) : SHOALS;
  const perShoal = butterflies <= 3 ? 5 : butterflies <= 6 ? 6 : 7;
  const count = shoals.length * perShoal;
  const mesh = useRef<THREE.InstancedMesh>(null);
  const geometry = useMemo(() => buildFish(), []);
  useEffect(() => () => geometry.dispose(), [geometry]);

  useLayoutEffect(() => {
    const instanced = mesh.current;
    if (!instanced) return;
    shoals.forEach((shoal, s) => {
      for (let i = 0; i < perShoal; i++) instanced.setColorAt(s * perShoal + i, colour.set(FISH[shoal.tint]).lerp(white, ((i * 3) % 5) * 0.05));
    });
    if (instanced.instanceColor) instanced.instanceColor.needsUpdate = true;
  }, [shoals, perShoal]);

  useFrame(() => {
    const instanced = mesh.current;
    if (!instanced) return;
    const t = runtime.time;
    shoals.forEach((shoal, s) => {
      for (let i = 0; i < perShoal; i++) {
        const fish = fishAt(shoal, i, t);
        place(dummy, fish.x, fish.y, fish.z, fish.heading, fish.pitch);
        dummy.updateMatrix();
        instanced.setMatrixAt(s * perShoal + i, dummy.matrix);
      }
    });
    instanced.instanceMatrix.needsUpdate = true;
  });

  return <instancedMesh key={count} ref={mesh} args={[geometry, sceneryMaterial, count]} frustumCulled={false} castShadow />;
}

/**
 * Rays gliding round the edge of the reef, out over the deep, their wings
 * beating slowly. Each wing is one instance, the second a mirror image of
 * the first, so all the rays are one draw call.
 */
function Rays() {
  const { butterflies } = useQuality();
  const rays = butterflies <= 3 ? RAYS.slice(0, 1) : RAYS;
  const mesh = useRef<THREE.InstancedMesh>(null);
  const geometry = useMemo(() => buildRayHalf(), []);
  useEffect(() => () => geometry.dispose(), [geometry]);

  useFrame(() => {
    const instanced = mesh.current;
    if (!instanced) return;
    const t = runtime.time;
    rays.forEach((ray, i) => {
      const at = swimAt(ray, t);
      const flap = 0.08 + 0.32 * Math.sin(t * 1.4 + i * 2.3);
      // Leaning a little into the turn.
      const bank = -0.12 * Math.sign(ray.speed);
      place(dummy, at.x, at.y, at.z, at.heading, at.pitch, flap + bank, ray.span);
      dummy.updateMatrix();
      instanced.setMatrixAt(i * 2, dummy.matrix);
      place(dummy, at.x, at.y, at.z, at.heading, at.pitch, -flap + bank);
      dummy.scale.set(-ray.span, ray.span, ray.span);
      dummy.updateMatrix();
      instanced.setMatrixAt(i * 2 + 1, dummy.matrix);
    });
    instanced.instanceMatrix.needsUpdate = true;
  });

  return <instancedMesh key={rays.length} ref={mesh} args={[geometry, solidMaterial, rays.length * 2]} frustumCulled={false} />;
}

/** A whale, far out in the blue: a great slow shape that comes and goes in the haze. */
function Whale() {
  const mesh = useRef<THREE.Mesh>(null);
  const geometry = useMemo(() => buildWhale(), []);
  useEffect(() => () => geometry.dispose(), [geometry]);

  useFrame(() => {
    if (!mesh.current) return;
    const t = runtime.time;
    const at = swimAt(WHALE, t);
    // Its body rocks gently with each slow beat of its flukes.
    place(mesh.current, at.x, at.y, at.z, at.heading, at.pitch + 0.05 * Math.sin(t * 0.9), 0, WHALE.length);
  });

  return <mesh ref={mesh} geometry={geometry} material={solidMaterial} />;
}

/** A bubble set free when Milo rides a vent or paddles up: it rises, swings a little and bursts. */
interface FreeBubble {
  x: number;
  y: number;
  z: number;
  rise: number;
  swing: number;
  size: number;
  born: number;
  life: number;
}

/** Enough for a gush from a vent and a paddle up every third of a second, all at once. */
const FREE_BUBBLES = 48;
/** Little bubbles let go behind Milo's feet each time he paddles up. */
const PADDLE_BUBBLES = 3;

/**
 * Bubbles: a steady stream up out of every vent, so a child can see where
 * the water will carry Milo up, a gush of them round Milo when he rides one,
 * and a few little ones from his feet whenever he paddles up. They are flat
 * discs turned to face the camera, all in one draw call.
 */
function Bubbles() {
  const { butterflies } = useQuality();
  const perVent = butterflies <= 3 ? 7 : butterflies <= 6 ? 10 : 14;
  const streaming = VENTS.length * perVent;
  const count = streaming + FREE_BUBBLES;
  const mesh = useRef<THREE.InstancedMesh>(null);
  const free = useRef<FreeBubble[]>(Array.from({ length: FREE_BUBBLES }, () => ({ x: 0, y: 0, z: 0, rise: 0, swing: 0, size: 0, born: -10, life: 0 })));
  const next = useRef(0);
  const geometry = useMemo(() => buildBubble(), []);
  const material = useMemo(() => new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false }), []);
  useEffect(
    () => () => {
      geometry.dispose();
      material.dispose();
    },
    [geometry, material],
  );

  useEffect(() => {
    /** Takes the next bubble from the pool: the oldest, which has long since popped. */
    const take = () => {
      const bubble = free.current[next.current];
      next.current = (next.current + 1) % FREE_BUBBLES;
      return bubble;
    };
    const gush = gameEvents.on("bounce", () => {
      const p = runtime.player;
      const vent = VENTS.find((v) => Math.hypot(v.x - p.x, v.z - p.z) < v.capRadius + 0.6);
      if (!vent) return;
      for (let i = 0; i < 14; i++) {
        const bubble = take();
        const angle = Math.random() * Math.PI * 2;
        const out = Math.random() * 0.7;
        Object.assign(bubble, {
          x: p.x + Math.cos(angle) * out,
          y: vent.y + vent.capHeight + 0.1 + Math.random() * 0.6,
          z: p.z + Math.sin(angle) * out,
          rise: 3 + Math.random() * 2.5,
          swing: Math.random() * Math.PI * 2,
          size: 0.1 + Math.random() * 0.14,
          born: runtime.time,
          life: 1.4 + Math.random() * 1,
        });
      }
    });
    // Every push off the sand and every paddle up sends a few little bubbles from behind Milo's feet.
    const kick = () => {
      const p = runtime.player;
      for (let i = 0; i < PADDLE_BUBBLES; i++) {
        Object.assign(take(), {
          x: p.x - Math.sin(p.yaw) * 0.35 + (Math.random() - 0.5) * 0.35,
          y: p.y + 0.1 + Math.random() * 0.25,
          z: p.z - Math.cos(p.yaw) * 0.35 + (Math.random() - 0.5) * 0.35,
          rise: 1.6 + Math.random() * 1.2,
          swing: Math.random() * Math.PI * 2,
          size: 0.06 + Math.random() * 0.07,
          born: runtime.time,
          life: 1.1 + Math.random() * 0.7,
        });
      }
    };
    /** A handful set free all round a hoop he has swum through. */
    const round = ({ index }: { index: number }) => {
      const hoop = RINGS[index];
      for (let i = 0; i < 6; i++) {
        const angle = ((i + Math.random()) / 6) * Math.PI * 2;
        Object.assign(take(), {
          x: hoop.x + Math.cos(angle) * hoop.radius,
          y: hoop.y + Math.sin(angle) * hoop.radius,
          z: hoop.z + (Math.random() - 0.5) * 0.3,
          rise: 1.2 + Math.random() * 1.2,
          swing: Math.random() * Math.PI * 2,
          size: 0.09 + Math.random() * 0.09,
          born: runtime.time,
          life: 1.2 + Math.random() * 0.8,
        });
      }
    };
    const pushes = [gameEvents.on("hoop", round), gameEvents.on("jump", kick), gameEvents.on("paddle", kick)];
    return () => {
      gush();
      pushes.forEach((off) => off());
    };
  }, []);

  useFrame((state) => {
    const instanced = mesh.current;
    if (!instanced) return;
    const t = runtime.time;
    dummy.rotation.set(0, 0, 0);
    dummy.quaternion.copy(state.camera.quaternion);
    VENTS.forEach((vent, v) => {
      for (let i = 0; i < perVent; i++) {
        const bubble = ventBubble(vent, i, perVent, t);
        dummy.position.set(bubble.x, bubble.y, bubble.z);
        dummy.scale.setScalar(Math.max(bubble.size, 1e-4));
        dummy.updateMatrix();
        instanced.setMatrixAt(v * perVent + i, dummy.matrix);
      }
    });
    free.current.forEach((bubble, i) => {
      const age = t - bubble.born;
      const alive = age >= 0 && age < bubble.life;
      // Swelling as it leaves, and gone with a pop at the end.
      const size = alive ? bubble.size * Math.min(1, age / 0.12, (bubble.life - age) / 0.15) : 0;
      dummy.position.set(bubble.x + Math.sin(bubble.swing + age * 5) * 0.12, bubble.y + bubble.rise * age, bubble.z + Math.cos(bubble.swing + age * 4) * 0.12);
      dummy.scale.setScalar(Math.max(size, 1e-4));
      dummy.updateMatrix();
      instanced.setMatrixAt(streaming + i, dummy.matrix);
    });
    instanced.instanceMatrix.needsUpdate = true;
  });

  return <instancedMesh key={count} ref={mesh} args={[geometry, material, count]} frustumCulled={false} renderOrder={2} />;
}

/** How tall a shaft of sunlight is, from the sand up towards the surface, at its usual width. */
const BEAM = { height: 22, width: 3.2 };

/** Soft shafts of sunlight slanting down through the water onto open sand. Not drawn on the lowest setting. */
function Sunbeams() {
  const mesh = useRef<THREE.InstancedMesh>(null);
  const geometry = useMemo(() => buildSunbeam(BEAM.height, BEAM.width), []);
  const material = useMemo(() => new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide }), []);
  useEffect(
    () => () => {
      geometry.dispose();
      material.dispose();
    },
    [geometry, material],
  );

  useLayoutEffect(() => {
    const instanced = mesh.current;
    if (!instanced) return;
    LIGHT_SHAFTS.forEach((shaft, i) => {
      dummy.position.set(shaft.x, terrainHeight(shaft.x, shaft.z) - 0.2, shaft.z);
      dummy.rotation.set(0, 0, 0);
      // Scaled evenly, so a shaft still leans straight towards the sun.
      dummy.scale.setScalar(shaft.width / BEAM.width);
      dummy.updateMatrix();
      instanced.setMatrixAt(i, dummy.matrix);
    });
    instanced.instanceMatrix.needsUpdate = true;
    instanced.computeBoundingSphere();
  }, []);

  return <instancedMesh ref={mesh} args={[geometry, material, LIGHT_SHAFTS.length]} renderOrder={1} />;
}

const jellyTints = JELLIES.map((hex) => new THREE.Color(hex));

/** Puts every jellyfish where it floats; at a time, bobbed and swelled as it is then, or else still. */
function placeJellies(instanced: THREE.InstancedMesh, jellies: readonly JellyInstance[], time: number | null) {
  jellies.forEach((jelly, i) => {
    const { lift, pulse } = time === null ? { lift: 0, pulse: 1 } : jellyBob(i, time);
    dummy.position.set(jelly.x, jelly.y + lift, jelly.z);
    dummy.rotation.set(0, jelly.yaw, 0);
    dummy.scale.set(jelly.scale * (2 - pulse), jelly.scale * pulse, jelly.scale * (2 - pulse));
    dummy.updateMatrix();
    instanced.setMatrixAt(i, dummy.matrix);
  });
  instanced.instanceMatrix.needsUpdate = true;
}

/**
 * The jellyfish drifting high over the reef, bobbing gently and swelling
 * their bells as they swim. On the lowest setting they hang still.
 */
function Jellies() {
  const { animatedNature } = useQuality();
  const { jellies } = getScenery();
  const mesh = useRef<THREE.InstancedMesh>(null);
  const geometry = useMemo(() => buildJelly(), []);
  useEffect(() => () => geometry.dispose(), [geometry]);

  useLayoutEffect(() => {
    const instanced = mesh.current;
    if (!instanced) return;
    jellies.forEach((jelly, i) => instanced.setColorAt(i, jellyTints[jelly.tint % jellyTints.length]));
    if (instanced.instanceColor) instanced.instanceColor.needsUpdate = true;
    placeJellies(instanced, jellies, null);
  }, [jellies, animatedNature]);

  useFrame(() => {
    if (animatedNature && mesh.current) placeJellies(mesh.current, jellies, runtime.time);
  });

  if (jellies.length === 0) return null;
  return <instancedMesh ref={mesh} args={[geometry, sceneryMaterial, jellies.length]} frustumCulled={false} />;
}

/**
 * Everything alive on Sparkle Reef that is not a friend: shoals of little
 * fish, rays out over the deep, a whale far off in the blue, jellyfish,
 * bubbles streaming up from the vents, and shafts of sunlight on the sand.
 */
export function SeaLife() {
  const { sparkles } = useQuality();
  return (
    <>
      <Shoals />
      <Rays />
      <Whale />
      <Jellies />
      <Bubbles />
      {sparkles && <Sunbeams />}
    </>
  );
}
