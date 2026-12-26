/**
 * The little Z's that float up from whoever is asleep in Friendship Field, so
 * that a child sees from afar what they are all doing. Not everybody has some,
 * or there would be nothing else to be seen. In one draw. No React in here.
 */
import * as THREE from "three";
import { WALKERS } from "@/game/chapter/formations";
import { sizeOf } from "@/game/chapter/sizes";
import { smoothstep } from "@/game/core/math";
import { hashString } from "@/game/core/rng";
import { merge, paint } from "../lib/geometry";
import { signMaterial } from "../lib/materials";
import { plainGlyph } from "../minigames/glyphs";
import type { Person } from "./crowdMeshes";
import { SNORES } from "./palette";

/** The letter: how high it is from the middle of its top stroke to the middle of the one at its foot, and half as wide as its strokes are, with the rim round them; all of it is a metre high. */
const LETTER = { size: 0.72, ink: 0.085, rim: 0.14, apart: 0.025 } as const;

/** How many of the sleepers have some, and of the little ones, who lie close together round Milo; how many each has at a time, and how long one is on its way, in seconds. */
const SNOOZES = { share: 0.4, little: 0.2, each: 2, time: 3.6 } as const;
/** Where one comes from: so far up somebody and so far ahead of their middle, as shares of how tall and how long they are; how far it rises and drifts to the right, in metres; and how big it is as it comes and as it goes. */
const FLOATS = { from: 0.86, ahead: 0.4, rises: 1.35, drifts: 0.75, starts: 0.12, small: 0.26, big: 0.7 } as const;
/** It grows and shrinks within so much of its way. With less motion wanted there is only one, and it stays so far along. */
const COMES = 0.2;
const STAYS = 0.6;
/** Close to the camera, within so many metres, they are smaller, or one of them would hide whoever is asleep behind it. */
const CLOSE = 10;
/** Only whoever is as fast asleep as this has any. */
const FAST = 0.6;

function buildZ(): THREE.BufferGeometry {
  const stroke = (weight: number, colour: string, z: number) => paint(plainGlyph("Z", LETTER.size, weight).rotateX(Math.PI / 2).translate(0, 0, z), colour);
  return merge([stroke(LETTER.rim, SNORES.rim, 0), stroke(LETTER.ink, SNORES.note, LETTER.apart)]);
}

/** What there is to know of those who have some: when theirs come, how high over their feet and how far ahead, and how big they are for them. */
interface Snoozer {
  own: number;
  from: number;
  ahead: number;
  down: number;
  size: number;
}
const snoozers: ReadonlyMap<string, Snoozer> = new Map(
  WALKERS.flatMap(({ who }) => {
    const share = who.kind === "little" ? SNOOZES.little : SNOOZES.share;
    const own = (hashString(`${who.id} snoozes`) % 1000) / 1000 / share;
    if (own >= 1) return [];
    const { tall, long, legs } = sizeOf(who);
    return [[who.id, { own, from: tall * FLOATS.from, ahead: long * FLOATS.ahead, down: legs, size: 0.5 + 0.5 * Math.min(1, tall / 1.9) }] as const];
  }),
);

const matrix = new THREE.Matrix4();
const [at, right, size, turn] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Quaternion()];

export class Snoozes {
  readonly group = new THREE.Group();
  readonly mesh: THREE.InstancedMesh;

  /** In the picture from the start, with none of them drawn: so they are ready before anybody falls asleep. */
  constructor() {
    this.mesh = new THREE.InstancedMesh(buildZ(), signMaterial, snoozers.size * SNOOZES.each);
    this.mesh.name = "the Z's of whoever is asleep";
    this.mesh.frustumCulled = false;
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.count = 0;
    this.group.add(this.mesh);
  }

  /** With less motion wanted (`calm`) they stay where they are. */
  draw(people: readonly Person[], camera: THREE.Camera, now: number, calm: boolean): void {
    const { mesh } = this;
    const room = mesh.instanceMatrix.count;
    // They stand upright in the picture, and drift to its right, wherever it is taken from.
    turn.setFromRotationMatrix(camera.matrixWorld);
    right.setFromMatrixColumn(camera.matrixWorld, 0);
    let n = 0;
    for (const { who, x, y, z, yaw, hidden, asleep } of people) {
      const mine = hidden || asleep <= FAST ? undefined : snoozers.get(who);
      if (!mine) continue;
      for (let k = 0; k < (calm ? 1 : SNOOZES.each) && n < room; k++) {
        const t = calm ? STAYS : (now / SNOOZES.time + mine.own + k / SNOOZES.each) % 1;
        const aside = mine.size * (FLOATS.starts + FLOATS.drifts * t);
        at.set(x + Math.sin(yaw) * mine.ahead, y + mine.from - mine.down + mine.size * FLOATS.rises * t, z + Math.cos(yaw) * mine.ahead).addScaledVector(right, aside);
        const near = Math.min(1, at.distanceTo(camera.position) / CLOSE);
        const big = near * mine.size * (FLOATS.small + (FLOATS.big - FLOATS.small) * t) * smoothstep(0, COMES, t) * smoothstep(1, 1 - COMES, t) * smoothstep(FAST, 1, asleep);
        mesh.setMatrixAt(n++, matrix.compose(at, turn, size.setScalar(big)));
      }
    }
    mesh.count = n;
    if (n > 0) mesh.instanceMatrix.needsUpdate = true;
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    this.mesh.dispose();
  }
}
