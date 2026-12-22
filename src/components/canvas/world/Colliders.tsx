"use client";

import { BallCollider, CuboidCollider, CylinderCollider, RigidBody } from "@react-three/rapier";
import { useMemo } from "react";
import type { Solid } from "../lib/solids";

export interface Trunk {
  x: number;
  y: number;
  z: number;
  scale: number;
}

/** Tree trunks are solid, so Milo walks around them. */
export function TrunkColliders({ trees }: { trees: readonly Trunk[] }) {
  return (
    <RigidBody type="fixed" colliders={false}>
      {trees.map((tree, i) => {
        const halfHeight = 1.3 * tree.scale;
        return (
          <CylinderCollider
            key={i}
            args={[halfHeight, 0.3 * tree.scale]}
            position={[tree.x, tree.y + halfHeight - 0.3, tree.z]}
          />
        );
      })}
    </RigidBody>
  );
}

export interface Boulder {
  x: number;
  y: number;
  z: number;
  scale: number;
  /** Vertical squash of the dome. */
  squash: number;
}

/** Boulders are solid domes that Milo can hop onto. */
export function BoulderColliders({ rocks }: { rocks: readonly Boulder[] }) {
  return (
    <RigidBody type="fixed" colliders={false}>
      {rocks.map((rock, i) => {
        // A ball that passes through the top of the dome and its rim on the ground.
        const rim = rock.scale;
        const top = rock.scale * rock.squash;
        const radius = (rim * rim + top * top) / (2 * top);
        return <BallCollider key={i} args={[radius]} position={[rock.x, rock.y + top - radius, rock.z]} />;
      })}
    </RigidBody>
  );
}

/** What stops Milo at a set of things: one body that never moves, with a drum or a block for each solid part. */
export function SolidBodies({ build }: { build: () => readonly Solid[] }) {
  const solids = useMemo(() => build(), [build]);
  return (
    <RigidBody type="fixed" colliders={false}>
      {solids.map((solid, i) =>
        solid.shape === "drum" ? (
          <CylinderCollider key={i} args={[solid.half, solid.radius]} position={[solid.x, solid.y, solid.z]} />
        ) : (
          <CuboidCollider key={i} args={[solid.halfWide, solid.half, solid.halfDeep]} position={[solid.x, solid.y, solid.z]} rotation={[0, solid.yaw, 0]} />
        ),
      )}
    </RigidBody>
  );
}
