"use client";

import { useFrame } from "@react-three/fiber";
import { CuboidCollider, CylinderCollider, RigidBody } from "@react-three/rapier";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { dampAngle, expDamp, TAU } from "@/game/core/math";
import { HERD_FIELD } from "@/game/logic/activities";
import type { HerdState } from "@/game/logic/lambRoundUp";
import { nextPuzzleRound } from "@/game/logic/progression";
import { gameEvents } from "@/game/state/events";
import { useGameStore } from "@/game/state/gameStore";
import { useProgressStore } from "@/game/state/progressStore";
import { runtime } from "@/game/state/runtime";
import { terrainHeight } from "@/game/world/peaks/terrain";
import { spawnBurst } from "../../effects/particleBus";
import { ADDS_LIGHT } from "../../lib/addsLight";
import { getGlowTexture, propMaterial, solidMaterial } from "../../lib/materials";
import { actionView } from "./actionView";
import { buildLamb } from "./creatures";
import {
  dotGlow,
  gateTurn,
  hopRate,
  inPen,
  insidePen,
  jumped,
  lambBeat,
  lambDoing,
  lambPose,
  lambShake,
  lambSpeed,
  lambsOnShow,
  penLit,
  penShut,
  popIn,
  standingLambs,
  wayDots,
  WAY,
  type LambDoing,
} from "./herdView";
import { buildPenGate, PEN_GATE, penGateLength } from "./models";
import { LAMB_BELLS, PENS } from "./palette";

/** The most lambs in any round of the round-up. */
const FLOCK = 6;

/** How quickly a lamb turns to face the way it goes, and eases from one pose into the next. */
const TURN = 8;
const EASE = 6;

/** Where along its length a lamb tips as it nibbles: a little behind its middle, so its front hooves barely dip. */
const PIVOT_Z = -0.08;

/** The puff of wool where a lamb pops out of one spot and into another. */
const POOF = ["#ffffff", "#fffaf0", "#f3ead8", "#ffe9a8"] as const;

/** Confetti over the pens once every lamb is home. */
const CONFETTI = ["#ff5a6e", "#ffd43b", "#4fc463", "#3f8ff2", "#b27cff", "#ffffff"] as const;

/**
 * The glow in a pen the lambs are going to: how far in from its fences it
 * reaches, how bright it is and how much and how fast it pulses, how high
 * over the grass it lies, and how quickly it comes and goes.
 */
const PEN_GLOW = { inset: 0.2, bright: 0.75, pulse: 0.2, rate: 1.1, rise: 0.03, settle: 3 } as const;

/** The dots on the grass that show the way to the pen: how big, and how high over the grass. */
const DOT = { radius: 0.24, rise: 0.04 } as const;
const DOTS = FLOCK * WAY.count;

const WHITE = new THREE.Color("#ffffff");

/** How quickly a pen's gate swings, and how nearly shut it is before it stops Milo. */
const GATE_SWING = 4;
const GATE_SHUT = 0.85;

/** The lambs Milo bumps into: how wide and high each is, and how far from one he must be for it to start stopping him. */
const LAMB_SOLID = { radius: 0.36, height: 0.8, clear: 1.3 } as const;

/** How far everything solid reaches down into the ground, and how high the fence stops Milo, as in the rest of the meadow. */
const FOOT = 0.3;
const FENCE_HEIGHT = 1;

/** The round-up, if one is on. */
function herdNow(): HerdState | null {
  const activity = useGameStore.getState().activity;
  return activity?.game.id === "herding" ? activity.game.state : null;
}

/** The lambs to draw this frame: the round-up's, or those grazing where the next round will start. */
function lambsNow(herd: HerdState | null) {
  return lambsOnShow(herd, nextPuzzleRound(useProgressStore.getState().progress, "herding"));
}

/** How much of each frame passes: none while the game is paused. */
function frameTime(rawDelta: number): number {
  return useGameStore.getState().phase === "playing" ? Math.min(rawDelta, 0.1) : 0;
}

function poof(x: number, z: number): void {
  spawnBurst({ x, y: terrainHeight(x, z) + 0.45, z, count: 12, colors: POOF, speed: 1.8, lift: 1.2, gravity: 2.4, life: 0.7, size: 0.26 });
}

/** Each lamb as it was drawn last frame. */
interface DrawnLamb {
  shown: boolean;
  x: number;
  z: number;
  bell: "blue" | "yellow";
  yaw: number;
  stride: number;
  doing: LambDoing;
  bornAt: number;
  shookAt: number;
}

/**
 * Lola's lambs: grazing out on the meadow, nibbling and looking about, until
 * the round-up starts just where they stand; then trotting away from Milo,
 * bobbing as they go, into their pen, with a puff of sparkles as each one is
 * counted in, and hopping for joy once all are home. A lamb sent into the
 * wrong pen shakes its head as it is turned out. In the first round dots on
 * the grass show each lamb the way to its pen, and in the first two the pen
 * the lambs are going to glows. A lamb that pops somewhere new, as a round
 * starts or the round-up ends, does so in a puff of wool.
 */
export function LambHerd() {
  const lambGeometry = useMemo(() => ({ blue: buildLamb("blue"), yellow: buildLamb("yellow") }), []);
  const glowGeometry = useMemo(() => new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), []);
  const glowMaterials = useMemo(
    () =>
      HERD_FIELD.pens.map((pen) => {
        // Added to the grass beneath, so the pen looks lit rather than shaded.
        const material = new THREE.MeshBasicMaterial({
          map: getGlowTexture(),
          color: LAMB_BELLS[pen.bell].bell,
          transparent: true,
          opacity: 0,
          depthWrite: false,
          fog: false,
          ...ADDS_LIGHT,
        });
        material.name = `${pen.id} glow`;
        return material;
      }),
    [],
  );
  const dotGeometry = useMemo(() => new THREE.CircleGeometry(DOT.radius, 14).rotateX(-Math.PI / 2), []);
  const dotMaterial = useMemo(() => {
    const material = new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.92, depthWrite: false });
    material.name = "way to the pen";
    return material;
  }, []);
  const bellColours = useMemo(() => ({ blue: new THREE.Color(LAMB_BELLS.blue.bell), yellow: new THREE.Color(LAMB_BELLS.yellow.bell) }), []);

  const bodies = useRef<(THREE.Group | null)[]>([]);
  const tips = useRef<(THREE.Group | null)[]>([]);
  const meshes = useRef<(THREE.Mesh | null)[]>([]);
  const glows = useRef<(THREE.Mesh | null)[]>([]);
  const dots = useRef<THREE.InstancedMesh>(null);
  const held = useRef({
    first: true,
    lambs: Array.from({ length: FLOCK }, (): DrawnLamb => ({
      shown: false,
      x: 0,
      z: 0,
      bell: "blue",
      yaw: 0,
      stride: 0,
      doing: { trot: 0, nibble: 0, joy: 0 },
      bornAt: -Infinity,
      shookAt: -Infinity,
    })),
    glow: HERD_FIELD.pens.map(() => 0),
    dummy: new THREE.Object3D(),
    colour: new THREE.Color(),
  });

  useEffect(
    () => () => {
      lambGeometry.blue.dispose();
      lambGeometry.yellow.dispose();
      glowGeometry.dispose();
      for (const material of glowMaterials) material.dispose();
      dotGeometry.dispose();
      dotMaterial.dispose();
    },
    [lambGeometry, glowGeometry, glowMaterials, dotGeometry, dotMaterial],
  );

  // Every dot has a colour of its own from the start, so the dots are drawn with them.
  useLayoutEffect(() => {
    const mesh = dots.current;
    if (!mesh) return;
    for (let i = 0; i < DOTS; i++) mesh.setColorAt(i, WHITE);
    mesh.count = 0;
  }, []);

  // A lamb counted in bursts into sparkles; one turned out of the wrong pen shakes its head; all home, confetti.
  useEffect(
    () =>
      gameEvents.on("activity-event", (activity) => {
        if (activity.game !== "herding") return;
        const { event } = activity;
        const herd = herdNow();
        if (event.type === "in") {
          const lamb = herd?.lambs.find((l) => l.id === event.lamb);
          if (lamb) {
            spawnBurst({
              x: lamb.x,
              y: terrainHeight(lamb.x, lamb.z) + 0.9,
              z: lamb.z,
              count: 16,
              colors: [LAMB_BELLS[event.bell].bell, "#ffffff", "#fff3b0"],
              speed: 2.2,
              lift: 1.5,
              gravity: 3,
              life: 0.9,
              size: 0.2,
            });
          }
        }
        if (event.type === "wrong") {
          const i = herd?.lambs.findIndex((l) => l.id === event.lamb) ?? -1;
          if (i >= 0 && i < FLOCK) held.current.lambs[i].shookAt = runtime.time;
        }
        if (event.type === "all") {
          for (const pen of HERD_FIELD.pens) {
            if (!herd?.lambs.some((l) => l.mode === "penned" && l.pen === pen.id)) continue;
            spawnBurst({ x: pen.x, y: terrainHeight(pen.x, pen.z) + 1.8, z: pen.z, count: 30, colors: CONFETTI, speed: 3.4, lift: 2, gravity: 2.6, life: 1.4, size: 0.26 });
          }
        }
      }),
    [],
  );

  useFrame((_, rawDelta) => {
    const h = held.current;
    const herd = herdNow();
    const now = runtime.time;
    const dt = frameTime(rawDelta);
    const lambs = (actionView.lambs = lambsNow(herd));
    const phase = herd?.phase ?? null;

    // --- The lambs. ---
    for (let i = 0; i < FLOCK; i++) {
      const body = bodies.current[i];
      const tip = tips.current[i];
      const mesh = meshes.current[i];
      if (!body || !tip || !mesh) continue;
      const lamb = lambs[i];
      const drawn = h.lambs[i];
      if (!lamb) {
        if (drawn.shown && !h.first) poof(drawn.x, drawn.z);
        drawn.shown = false;
        body.visible = false;
        continue;
      }
      if (!drawn.shown || jumped(drawn, lamb)) {
        // Somewhere new: a new round, or the round-up over.
        if (!h.first) {
          if (drawn.shown) poof(drawn.x, drawn.z);
          poof(lamb.x, lamb.z);
          drawn.bornAt = now;
        }
        drawn.yaw = lamb.yaw;
        drawn.stride = 0;
        drawn.shookAt = -Infinity;
        drawn.doing = lambDoing(lamb, 0, phase);
      }
      drawn.shown = true;
      drawn.x = lamb.x;
      drawn.z = lamb.z;
      drawn.bell = lamb.bell;

      const speed = lambSpeed(lamb);
      const want = lambDoing(lamb, speed, phase);
      const doing = drawn.doing;
      doing.trot = expDamp(doing.trot, want.trot, EASE, dt);
      doing.nibble = expDamp(doing.nibble, want.nibble, EASE, dt);
      doing.joy = expDamp(doing.joy, want.joy, EASE, dt);
      drawn.stride += hopRate(speed) * dt;
      drawn.yaw = dampAngle(drawn.yaw, lamb.yaw, TURN, dt);
      const pose = lambPose(doing, drawn.stride, now, lambBeat(lamb));

      body.visible = true;
      body.position.set(lamb.x, terrainHeight(lamb.x, lamb.z), lamb.z);
      body.rotation.y = drawn.yaw + lambShake(now - drawn.shookAt);
      body.scale.setScalar(Math.max(0.001, popIn(now - drawn.bornAt)));
      tip.position.set(0, pose.lift, PIVOT_Z);
      tip.rotation.set(pose.pitch, 0, pose.roll);
      mesh.geometry = lambGeometry[lamb.bell];
    }
    h.first = false;

    // --- The glow in the pen the lambs are going to. ---
    HERD_FIELD.pens.forEach((pen, p) => {
      const mark = glows.current[p];
      if (!mark) return;
      h.glow[p] = expDamp(h.glow[p], penLit(herd, pen) ? 1 : 0, PEN_GLOW.settle, dt);
      (mark.material as THREE.MeshBasicMaterial).opacity = h.glow[p] * (PEN_GLOW.bright + PEN_GLOW.pulse * Math.sin(TAU * PEN_GLOW.rate * now));
      mark.visible = h.glow[p] > 0.01;
    });

    // --- The dots that show the way to the pen. ---
    const mesh = dots.current;
    if (mesh) {
      let n = 0;
      for (const dot of wayDots(herd, HERD_FIELD)) {
        if (n >= DOTS) break;
        const glow = dotGlow(dot.step, now);
        h.dummy.position.set(dot.x, terrainHeight(dot.x, dot.z) + DOT.rise, dot.z);
        h.dummy.scale.setScalar(0.75 + 0.35 * glow);
        h.dummy.updateMatrix();
        mesh.setMatrixAt(n, h.dummy.matrix);
        mesh.setColorAt(n, h.colour.copy(bellColours[dot.bell]).lerp(WHITE, 0.7 * glow * glow));
        n++;
      }
      mesh.count = n;
      mesh.visible = n > 0;
      if (n > 0) {
        mesh.instanceMatrix.needsUpdate = true;
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      }
    }
  });

  return (
    <>
      {Array.from({ length: FLOCK }, (_, i) => (
        <group
          key={i}
          name={`lamb ${i + 1}`}
          visible={false}
          ref={(group) => {
            bodies.current[i] = group;
          }}
        >
          <group
            ref={(group) => {
              tips.current[i] = group;
            }}
          >
            <mesh
              ref={(mesh) => {
                meshes.current[i] = mesh;
              }}
              position={[0, 0, -PIVOT_Z]}
              geometry={lambGeometry.blue}
              material={solidMaterial}
              castShadow
            />
          </group>
        </group>
      ))}
      {HERD_FIELD.pens.map((pen, p) => (
        <mesh
          key={pen.id}
          name={`${pen.id} glow`}
          ref={(mesh) => {
            glows.current[p] = mesh;
          }}
          geometry={glowGeometry}
          material={glowMaterials[p]}
          position={[pen.x, terrainHeight(pen.x, pen.z) + PEN_GLOW.rise, pen.z]}
          scale={[2 * (pen.halfWidth - PEN_GLOW.inset), 1, 2 * (pen.halfDepth - PEN_GLOW.inset)]}
          renderOrder={2}
          visible={false}
        />
      ))}
      <instancedMesh ref={dots} name="way to the pen" args={[dotGeometry, dotMaterial, DOTS]} frustumCulled={false} renderOrder={2} visible={false} />
    </>
  );
}

/** A collider that stops Milo walking through a lamb standing still, by its place. */
interface LambBlock {
  key: string;
  x: number;
  y: number;
  z: number;
}

/**
 * The gates of the lambs' pens, and the lambs Milo bumps into. Each pen has
 * a gate of two leaves in its colour. They lie open along the inside of the
 * pen's sides, and swing shut across its mouth in a round with none of its
 * lambs, but never on Milo: a gate waits for him to step out of the pen and
 * its mouth before it shuts, and opens again should he ever be inside it.
 * Lambs standing still (grazing before the round-up, or home in a pen) stop
 * him walking through them; each starts to once he is clear of it.
 */
export function LambPens() {
  const gates = useMemo(() => HERD_FIELD.pens.map((pen) => buildPenGate(penGateLength(pen), PENS[pen.bell])), []);
  useEffect(() => () => gates.forEach((gate) => gate.dispose()), [gates]);

  const leaves = useRef<(THREE.Mesh | null)[]>([]);
  const held = useRef({
    shut: HERD_FIELD.pens.map(() => 0),
    /** Whether each pen's gate is to be shut: once it is, it stays shut until the round is over. */
    latched: HERD_FIELD.pens.map(() => false),
    blocking: HERD_FIELD.pens.map(() => false),
    lambsUp: new Set<string>(),
    lambKey: "",
  });
  const [blocking, setBlocking] = useState<readonly boolean[]>(() => HERD_FIELD.pens.map(() => false));
  const [lambBlocks, setLambBlocks] = useState<readonly LambBlock[]>([]);

  useFrame((_, rawDelta) => {
    const h = held.current;
    const herd = herdNow();
    const dt = frameTime(rawDelta);
    const milo = runtime.player;

    // --- The gates. ---
    let changed = false;
    HERD_FIELD.pens.forEach((pen, p) => {
      if (!penShut(herd, pen) || insidePen(pen, milo)) h.latched[p] = false;
      else if (!inPen(pen, milo)) h.latched[p] = true;
      h.shut[p] = expDamp(h.shut[p], h.latched[p] ? 1 : 0, GATE_SWING, dt);
      ([-1, 1] as const).forEach((side, k) => {
        const leaf = leaves.current[p * 2 + k];
        if (leaf) leaf.rotation.y = gateTurn(side, h.shut[p]);
      });
      const blocks = h.latched[p] && h.shut[p] > GATE_SHUT && (h.blocking[p] || !inPen(pen, milo));
      if (blocks !== h.blocking[p]) {
        h.blocking[p] = blocks;
        changed = true;
      }
    });
    if (changed) setBlocking([...h.blocking]);

    // --- The lambs standing still. ---
    const up = new Set<string>();
    const blocks: LambBlock[] = [];
    for (const lamb of standingLambs(herd, lambsNow(herd))) {
      const key = `${lamb.id}@${lamb.x.toFixed(2)},${lamb.z.toFixed(2)}`;
      if (!h.lambsUp.has(key) && Math.hypot(lamb.x - milo.x, lamb.z - milo.z) < LAMB_SOLID.clear) continue;
      up.add(key);
      blocks.push({ key, x: lamb.x, y: terrainHeight(lamb.x, lamb.z), z: lamb.z });
    }
    const key = blocks.map((block) => block.key).join("|");
    if (key !== h.lambKey) {
      h.lambKey = key;
      h.lambsUp = up;
      setLambBlocks(blocks);
    }
  });

  return (
    <>
      {HERD_FIELD.pens.flatMap((pen, p) => {
        const front = pen.z + pen.halfDepth;
        return ([-1, 1] as const).map((side, k) => {
          const x = pen.x + side * (pen.halfWidth - PEN_GATE.inset);
          return (
            <mesh
              key={`${pen.id}-${side}`}
              name={`${pen.id} gate`}
              ref={(mesh) => {
                leaves.current[p * 2 + k] = mesh;
              }}
              geometry={gates[p]}
              material={propMaterial}
              position={[x, terrainHeight(x, front), front]}
              rotation={[0, gateTurn(side, 0), 0]}
              castShadow
              receiveShadow
            />
          );
        });
      })}
      <RigidBody type="fixed" colliders={false}>
        {HERD_FIELD.pens.map((pen, p) => {
          if (!blocking[p]) return null;
          const front = pen.z + pen.halfDepth;
          const ground = terrainHeight(pen.x, front);
          return (
            <CuboidCollider
              key={pen.id}
              args={[pen.halfWidth - 0.07, (FENCE_HEIGHT + FOOT) / 2, 0.09]}
              position={[pen.x, ground + (FENCE_HEIGHT - FOOT) / 2, front]}
            />
          );
        })}
        {lambBlocks.map((block) => (
          <CylinderCollider
            key={block.key}
            args={[(LAMB_SOLID.height + FOOT) / 2, LAMB_SOLID.radius]}
            position={[block.x, block.y + (LAMB_SOLID.height - FOOT) / 2, block.z]}
          />
        ))}
      </RigidBody>
    </>
  );
}
