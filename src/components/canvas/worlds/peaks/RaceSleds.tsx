"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { MARMOTS } from "@/game/logic/sledRace";
import { useGameStore } from "@/game/state/gameStore";
import { solidMaterial } from "../../lib/materials";
import { useQuality } from "../../lib/useQuality";
import { actionView, type DrawnSled } from "./actionView";
import { buildRacer, buildSled, type Racer } from "./creatures";
import { SNOW } from "./palette";
import { newPuff, puffSize, SPRAY, sprayPuff, sprayRate, stepPuff, type Puff } from "./snowSpray";

const RIDERS: readonly Racer[] = ["milo", ...MARMOTS.map((marmot) => marmot.id)];

/** How many puffs of snow can be in the air at once, with more to show on better phones. */
const PUFFS = { many: 96, few: 48 } as const;

const dummy = new THREE.Object3D();

/** A number from -1 to 1, to scatter each puff a little differently. */
const shake = () => Math.random() * 2 - 1;

/**
 * The sled race as it is run: Milo's red sled under him (the action games
 * put it there before he is carried, so he sits right on its seat), the three
 * marmots on theirs, each nose turned the way it slides, and the snow every
 * sled throws up behind its runners, in a burst as a whoosh carries Milo on.
 * Nothing is drawn while there is no race.
 */
export function RaceSleds() {
  const { sparkles } = useQuality();
  const count = sparkles ? PUFFS.many : PUFFS.few;
  const geometries = useMemo(
    () => Object.fromEntries(RIDERS.map((rider) => [rider, rider === "milo" ? buildSled("milo") : buildRacer(rider)])) as Record<Racer, THREE.BufferGeometry>,
    [],
  );
  // Round and soft: a ball of snow lit white, its shaded side the blue-white of the snow's own shade, never grey.
  const puffGeometry = useMemo(() => new THREE.IcosahedronGeometry(1, 1), []);
  const puffMaterial = useMemo(() => new THREE.MeshLambertMaterial({ color: SNOW.cap, emissive: SNOW.shade, emissiveIntensity: 0.55 }), []);
  useEffect(
    () => () => {
      for (const geometry of Object.values(geometries)) geometry.dispose();
      puffGeometry.dispose();
      puffMaterial.dispose();
    },
    [geometries, puffGeometry, puffMaterial],
  );

  const meshes = useRef<Partial<Record<Racer, THREE.Mesh | null>>>({});
  const puffMesh = useRef<THREE.InstancedMesh>(null);
  const held = useRef({
    puffs: [] as Puff[],
    next: 0,
    /** Puffs owed to each sled, Milo's first, as its rate adds up over the frames. */
    owed: [0, 0, 0, 0],
    /** Which runner each sled throws its next puff from. */
    side: [1, 1, 1, 1] as (1 | -1)[],
    whooshAt: null as number | null,
    /** Whether any puff was still in the air last frame. */
    flying: false,
  });

  useFrame((_, rawDelta) => {
    const h = held.current;
    if (h.puffs.length !== count) {
      h.puffs = Array.from({ length: count }, newPuff);
      h.next = 0;
    }
    const playing = useGameStore.getState().phase === "playing";
    const dt = playing ? Math.min(rawDelta, 0.1) : 0;
    const sleds = actionView.sleds;

    // --- The sleds, where the race has them. ---
    for (const rider of RIDERS) {
      const mesh = meshes.current[rider];
      if (!mesh) continue;
      const sled = sleds?.find((s) => s.rider === rider);
      mesh.visible = sled !== undefined;
      if (!sled) continue;
      const { x, y, z, pitch, yaw, roll } = sled.place;
      mesh.position.set(x, y, z);
      mesh.rotation.set(pitch, yaw, roll, "YXZ");
    }

    // --- The snow they throw up. ---
    const throwPuff = (sled: DrawnSled, side: 1 | -1) => {
      sprayPuff(sled.place, sled.speed, sled.slide, side, [shake(), shake(), shake()], h.puffs[h.next]);
      h.next = (h.next + 1) % h.puffs.length;
    };
    if (sleds && dt > 0) {
      sleds.forEach((sled, i) => {
        h.owed[i] += sprayRate(sled.speed, sled.slide) * dt;
        for (; h.owed[i] >= 1; h.owed[i] -= 1) {
          throwPuff(sled, h.side[i]);
          h.side[i] = h.side[i] === 1 ? -1 : 1;
        }
      });
      // A whoosh throws up a burst from both of Milo's runners.
      if (actionView.whooshAt !== null && actionView.whooshAt !== h.whooshAt) {
        for (let n = 0; n < SPRAY.whoosh; n++) throwPuff(sleds[0], n % 2 === 0 ? 1 : -1);
      }
    }
    h.whooshAt = actionView.whooshAt;
    if (!sleds) h.owed.fill(0);

    const mesh = puffMesh.current;
    if (!mesh) return;
    // Nothing to move or write while there is no race and the last puff has gone.
    if (!sleds && !h.flying) return;
    let flying = false;
    h.puffs.forEach((puff, i) => {
      stepPuff(puff, dt);
      const size = puffSize(puff);
      if (size > 0) flying = true;
      dummy.position.set(puff.x, puff.y, puff.z);
      dummy.scale.setScalar(size);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    });
    // Nothing to write once the last puff has gone.
    if (flying || h.flying) mesh.instanceMatrix.needsUpdate = true;
    mesh.visible = flying;
    h.flying = flying;
  });

  return (
    <>
      {RIDERS.map((rider) => (
        <mesh
          key={rider}
          name={`${rider} sled`}
          ref={(mesh) => {
            meshes.current[rider] = mesh;
          }}
          geometry={geometries[rider]}
          material={solidMaterial}
          visible={false}
          castShadow
        />
      ))}
      <instancedMesh key={count} name="snow spray" ref={puffMesh} args={[puffGeometry, puffMaterial, count]} frustumCulled={false} visible={false} />
    </>
  );
}
