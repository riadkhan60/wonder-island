"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { PLAYER } from "@/game/config/player";
import { gameEvents } from "@/game/state/events";
import { useProgressStore } from "@/game/state/progressStore";
import { runtime } from "@/game/state/runtime";
import { springyThings } from "@/game/world/bouncers";
import { HOVERS } from "../lib/hovers";
import { GEM_RAINBOW } from "../lib/palette";
import { useSceneWorld } from "../lib/sceneWorld";
import { useQuality } from "../lib/useQuality";
import { drainBursts, spawnBurst } from "./particleBus";
import { drawnSpark, leafDrift, leafScale, sparkGeometry, sparkMaterial } from "./sparks";
import { starToTwinkle } from "./twinkles";

interface Particle {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  gravity: number;
  age: number;
  life: number;
  size: number;
  spin: number;
  leaf: boolean;
}

const POOL_SIZE = 120;
/** The leaves of one tree come away within so many seconds, and so far from one another, in metres. */
const LEAVES = { within: 0.8, apart: 1.7 } as const;

const dummy = new THREE.Object3D();
const color = new THREE.Color();

function createPool(): Particle[] {
  return Array.from({ length: POOL_SIZE }, () => ({
    x: 0,
    y: 0,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    gravity: 0,
    age: 1,
    life: 0,
    size: 0,
    spin: 0,
    leaf: false,
  }));
}

/**
 * Every sparkle in the game, drawn in one call: bursts when Milo collects a
 * star or finds a little one, soft twinkles around the stars still waiting,
 * and the leaves that come down from a tree he bumps into.
 */
export function Particles() {
  const world = useSceneWorld();
  const { stars } = world;
  const { sparkles } = useQuality();
  const mesh = useRef<THREE.InstancedMesh>(null);
  const pool = useRef<Particle[]>(createPool());
  const cursor = useRef(0);
  const twinkleAt = useRef(0);

  // A flat four-pointed twinkle that always faces the camera, or a leaf that rocks before it.
  const geometry = useMemo(() => {
    const shape = sparkGeometry();
    shape.setAttribute("leaf", new THREE.InstancedBufferAttribute(new Float32Array(POOL_SIZE), 1));
    return shape;
  }, []);
  const material = useMemo(() => sparkMaterial(), []);
  useEffect(
    () => () => {
      geometry.dispose();
      material.dispose();
    },
    [geometry, material],
  );

  useEffect(() => {
    const stoneSparkles = (id: string, note: number) => {
      const stone = world.chimes.find((chime) => chime.id === id);
      if (!stone) return;
      spawnBurst({
        x: stone.x,
        y: stone.y + 0.3,
        z: stone.z,
        count: 6,
        colors: [GEM_RAINBOW[note % GEM_RAINBOW.length], "#ffffff"],
        speed: 1.6,
        lift: 2.6,
        gravity: 3,
        life: 0.8,
        size: 0.2,
      });
    };
    const unsubscribe = [
      gameEvents.on("star-collected", ({ id }) => {
        const star = stars.find((s) => s.id === id);
        if (star) spawnBurst({ x: star.x, y: star.y, z: star.z, count: 22, speed: 4.2, lift: 3, life: 1.1, size: 0.3 });
      }),
      gameEvents.on("little-one-found", ({ id }) => {
        const found = world.mission.littleOnes.find((d) => d.id === id);
        if (found) {
          spawnBurst({
            x: found.x,
            y: found.y + 0.6,
            z: found.z,
            count: 14,
            colors: ["#fff2a6", "#ffffff", "#ffb3c6"],
          });
        }
      }),
      gameEvents.on("treasure-collected", ({ id }) => {
        const index = world.hunt?.items.findIndex((item) => item.id === id) ?? -1;
        const treasure = world.hunt?.items[index];
        if (treasure) {
          spawnBurst({
            x: treasure.x,
            y: treasure.y,
            z: treasure.z,
            count: 20,
            colors: [GEM_RAINBOW[index % GEM_RAINBOW.length], "#ffffff", "#fff2a6"],
            speed: 4,
            lift: 2.8,
            life: 1.1,
            size: 0.28,
          });
        }
      }),
      // A stone sings when Milo steps on it, and when the music box plays its note.
      gameEvents.on("chime", ({ id, note }) => stoneSparkles(id, note)),
      gameEvents.on("tune-note", ({ id, note }) => stoneSparkles(id, note)),
      gameEvents.on("bounce", () => {
        // Under the sea, the world's own bubbles gush up instead.
        if (world.swim) return;
        const p = runtime.player;
        const bouncer = springyThings(world, useProgressStore.getState().progress[world.id].jobs).find((m) => Math.hypot(m.x - p.x, m.z - p.z) < m.capRadius + 0.5);
        if (bouncer) {
          spawnBurst({
            x: p.x,
            y: bouncer.y + bouncer.capHeight + 0.1,
            z: p.z,
            count: 10,
            colors: ["#ffffff", "#ffd6e6", "#fff2a6"],
            speed: 2.6,
            lift: 1.4,
            life: 0.7,
            size: 0.2,
          });
        }
      }),
      gameEvents.on("rescue-complete", (rescue) => {
        if (rescue.world !== world.id) return;
        const p = runtime.player;
        spawnBurst({
          x: p.x,
          y: p.y + PLAYER.centerHeight + 0.6,
          z: p.z,
          count: 26,
          colors: ["#ffb3c6", "#fff2a6", "#ffffff", "#9fe9ff"],
          speed: 4.5,
          lift: 3.4,
          life: 1.3,
          size: 0.3,
        });
      }),
    ];
    return () => unsubscribe.forEach((off) => off());
  }, [world, stars]);

  useFrame((state, rawDelta) => {
    const instanced = mesh.current;
    if (!instanced) return;
    const dt = Math.min(rawDelta, 0.1);
    const particles = pool.current;

    const emit = (p: Particle, tint: string) => {
      const index = cursor.current;
      cursor.current = (index + 1) % POOL_SIZE;
      Object.assign(particles[index], p);
      const leaf = instanced.geometry.attributes.leaf as THREE.InstancedBufferAttribute;
      leaf.setX(index, p.leaf ? 1 : 0);
      leaf.needsUpdate = true;
      instanced.setColorAt(index, color.set(tint));
      if (instanced.instanceColor) instanced.instanceColor.needsUpdate = true;
    };

    // --- New bursts ---
    for (const burst of drainBursts()) {
      for (let i = 0; i < burst.count; i++) {
        const angle = Math.random() * Math.PI * 2;
        const upward = Math.random() * 0.9 - 0.2;
        const flat = Math.sqrt(Math.max(0, 1 - upward * upward));
        const speed = burst.speed * (0.45 + Math.random() * 0.55);
        const leaf = burst.leaves === true;
        const apart = leaf ? LEAVES.apart : 0;
        emit(
          {
            x: burst.x + (Math.random() - 0.5) * apart,
            y: burst.y + (Math.random() - 0.5) * apart * 0.5,
            z: burst.z + (Math.random() - 0.5) * apart,
            vx: Math.cos(angle) * flat * speed,
            vy: upward * speed + burst.lift,
            vz: Math.sin(angle) * flat * speed,
            gravity: burst.gravity,
            // Under 0 it has not come away yet.
            age: leaf ? -Math.random() * LEAVES.within : 0,
            life: burst.life * (0.6 + Math.random() * 0.4),
            size: burst.size * (0.55 + Math.random() * 0.45),
            spin: (Math.random() - 0.5) * 6,
            leaf,
          },
          burst.colors[i % burst.colors.length],
        );
      }
    }

    // --- Gentle twinkles around the stars that are still waiting ---
    if (sparkles && runtime.time > twinkleAt.current) {
      twinkleAt.current = runtime.time + 0.11;
      const collected = useProgressStore.getState().progress[world.id].stars;
      const star = starToTwinkle(stars, collected, runtime.view, Math.random());
      if (star) {
        const angle = Math.random() * Math.PI * 2;
        const radius = 0.5 + Math.random() * 0.6;
        emit(
          {
            x: star.x + Math.cos(angle) * radius,
            y: star.y + (Math.random() - 0.5) * 1.1,
            z: star.z + Math.sin(angle) * radius,
            vx: 0,
            vy: 0.35,
            vz: 0,
            gravity: 0,
            life: 0.9 + Math.random() * 0.5,
            size: 0.1 + Math.random() * 0.1,
            spin: 1.5,
            age: 0,
            leaf: false,
          },
          Math.random() < 0.5 ? "#fff2a6" : "#ffffff",
        );
      }
    }

    // --- Move and draw ---
    let alive = false;
    for (let i = 0; i < POOL_SIZE; i++) {
      const p = particles[i];
      if (p.age >= p.life) {
        dummy.scale.setScalar(0);
        dummy.position.set(0, -100, 0);
      } else if (p.age < 0) {
        alive = true;
        p.age += dt;
        dummy.scale.setScalar(0);
      } else {
        alive = true;
        p.age += dt;
        if (p.leaf) leafDrift(p, dt);
        else p.vy -= p.gravity * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;
        const t = p.age / p.life;
        // Pop in quickly, then shrink away.
        const scale = p.size * (p.leaf ? leafScale(t) : Math.sin(Math.min(1, t * 4) * Math.PI * 0.5) * (1 - t * t));
        dummy.position.set(p.x, p.y, p.z);
        dummy.quaternion.copy(state.camera.quaternion);
        drawnSpark(dummy, p);
        dummy.scale.setScalar(Math.max(0, scale));
      }
      dummy.updateMatrix();
      instanced.setMatrixAt(i, dummy.matrix);
    }
    instanced.instanceMatrix.needsUpdate = true;
    instanced.visible = alive;
  });

  return <instancedMesh ref={mesh} args={[geometry, material, POOL_SIZE]} frustumCulled={false} userData={HOVERS} renderOrder={5} />;
}
