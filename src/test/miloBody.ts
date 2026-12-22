/**
 * Milo's body, posed, for tests that ask whether he fits where he is put:
 * on his sled, on Skye, holding on to the climbing rock or standing at the
 * top of it. His bones are hung the way Milo.tsx hangs his meshes, so a
 * point found here is where the drawn bunny has it.
 */
import * as THREE from "three";
import { getMiloParts, MILO_RIG } from "@/components/canvas/characters/miloParts";
import type { HeldPose } from "@/components/canvas/characters/miloRide";

type V = readonly [number, number, number];

/**
 * Milo standing still with nothing to hold, as Milo.tsx draws him then: upright,
 * his head level, his ears up and a little apart, his arms hanging a little out
 * from his sides and his feet under his hips.
 */
export const STANDING: HeldPose = {
  bodyY: 0,
  lean: 0,
  tilt: 0,
  headPitch: 0,
  headTurn: 0,
  earBack: -0.12,
  earSplay: 0.2,
  arms: [
    { x: 0, z: -0.3 },
    { x: 0, z: 0.3 },
  ],
  feet: [
    { x: MILO_RIG.hipLeft[0], y: MILO_RIG.hipLeft[1], z: MILO_RIG.hipLeft[2], pitch: 0 },
    { x: MILO_RIG.hipRight[0], y: MILO_RIG.hipRight[1], z: MILO_RIG.hipRight[2], pitch: 0 },
  ],
};

/** His bones in a pose: his body on his root, his arms on its shoulders and his head on its neck, his ears on his head, and his feet on his root. */
function bones(pose: HeldPose) {
  const root = new THREE.Group();
  const body = new THREE.Group();
  body.position.y = pose.bodyY;
  body.rotation.set(pose.lean, 0, pose.tilt);
  root.add(body);
  const arms = [MILO_RIG.shoulderLeft, MILO_RIG.shoulderRight].map((at, i) => {
    const arm = new THREE.Object3D();
    arm.position.set(at[0], at[1], at[2]);
    arm.rotation.set(pose.arms[i].x, 0, pose.arms[i].z);
    body.add(arm);
    return arm;
  });
  const head = new THREE.Object3D();
  head.position.set(...MILO_RIG.neck);
  head.rotation.set(pose.headPitch, pose.headTurn, 0);
  body.add(head);
  const ears = [MILO_RIG.earLeft, MILO_RIG.earRight].map((at, i) => {
    const ear = new THREE.Object3D();
    ear.position.set(at[0], at[1], at[2]);
    ear.rotation.set(pose.earBack, 0, (i === 0 ? 1 : -1) * pose.earSplay);
    head.add(ear);
    return ear;
  });
  const feet = pose.feet.map((foot) => {
    const object = new THREE.Object3D();
    object.position.set(foot.x, foot.y, foot.z);
    object.rotation.x = foot.pitch;
    root.add(object);
    return object;
  });
  root.updateMatrixWorld(true);
  return { body, arms, head, ears, feet };
}

/**
 * Milo's bones in a pose, as points in his own frame (facing +z, his feet or
 * seat on the origin): where his shoulders and paws are, the tip of his nose
 * and of each ear, the toe, sole and heel of each foot, and points all over
 * his round body.
 */
export function skeleton(pose: HeldPose) {
  const { body, arms, head, ears, feet } = bones(pose);
  const point = (object: THREE.Object3D, [x, y, z]: V) => object.localToWorld(new THREE.Vector3(x, y, z));
  return {
    shoulder: (i: number) => point(arms[i], [0, 0, 0]),
    /** The middle of a paw, at the end of its arm. */
    paw: (i: number) => point(arms[i], [0, -0.26, 0.01]),
    /** The tip of his nose. */
    nose: () => point(head, [0, 0.228, 0.434]),
    earTip: (i: number) => point(ears[i], [0, 0.588, 0]),
    /** The front of a foot, the bottom of it and its heel. */
    toe: (i: number) => point(feet[i], [0, -0.066, 0.274]),
    sole: (i: number) => point(feet[i], [0, -0.152, 0.07]),
    heel: (i: number) => point(feet[i], [0, -0.066, -0.134]),
    /** Points all over his round body. */
    torso: () => {
      const points: THREE.Vector3[] = [];
      for (let a = 0; a < 24; a++) {
        for (let b = 1; b < 12; b++) {
          const around = (a / 24) * Math.PI * 2;
          const down = (b / 12) * Math.PI;
          points.push(
            point(body, [0.3 * Math.sin(down) * Math.cos(around), 0.4 + 0.33 * Math.cos(down), 0.282 * Math.sin(down) * Math.sin(around)]),
          );
        }
      }
      return points;
    },
  };
}

/** A part of Milo's body, posed. */
export interface BodyPart {
  what: "body" | "head" | "ear" | "arm" | "foot";
  /** Every corner of its mesh, in Milo's own frame. */
  points: THREE.Vector3[];
}

/** Every corner of a mesh hung on a bone. */
function cornersOn(geometry: THREE.BufferGeometry, bone: THREE.Object3D): THREE.Vector3[] {
  const positions = geometry.attributes.position;
  const points: THREE.Vector3[] = [];
  for (let i = 0; i < positions.count; i++) points.push(new THREE.Vector3().fromBufferAttribute(positions, i).applyMatrix4(bone.matrixWorld));
  return points;
}

/**
 * The drawn meshes of Milo's body in a pose, every corner of each in his own
 * frame: his round body (with its backpack, scarf and tail), his head, his
 * ears, his feet and, if asked for, his arms.
 */
export function miloBody(pose: HeldPose, { arms = false } = {}): BodyPart[] {
  const parts = getMiloParts();
  const rig = bones(pose);
  const body: BodyPart[] = [
    { what: "body", points: cornersOn(parts.torso, rig.body) },
    { what: "head", points: cornersOn(parts.head, rig.head) },
    ...rig.ears.map((ear) => ({ what: "ear" as const, points: cornersOn(parts.ear, ear) })),
    ...rig.feet.map((foot) => ({ what: "foot" as const, points: cornersOn(parts.foot, foot) })),
  ];
  if (arms) body.push(...rig.arms.map((arm) => ({ what: "arm" as const, points: cornersOn(parts.arm, arm) })));
  return body;
}
