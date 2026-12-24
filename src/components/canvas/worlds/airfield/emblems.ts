/**
 * The signs painted on the planes, one for every pilot: a flower for
 * Buttercup, a moon for Suki who flies by night, a cloud for Amelia, blots of
 * paint for Marco, a letter for Stefan, a sun for Quinn, a heart for Yasmin
 * and a crate for Rufus. Each is a few flat shapes one over another, about as
 * big as a circle of radius one round nothing, drawn the way one reads it.
 */
import * as THREE from "three";
import type { AirfieldFriendId } from "@/game/world/airfield/layout";
import { heartShape, moonShape, squareShape, starShape } from "../../lib/geometry";
import { PLANES } from "./palette";

/** Whoever flies a plane. */
export type Pilot = "milo" | AirfieldFriendId;

export interface Layer {
  shape: THREE.Shape;
  color: string;
  /** How many others it lies on. */
  over?: number;
}

/** A shape whose edge is so far from a point of it in every direction. */
function round(reach: (angle: number) => number, corners: number, x = 0, y = 0): THREE.Shape {
  const points = Array.from({ length: corners }, (_, i) => {
    const angle = (i / corners) * Math.PI * 2;
    return new THREE.Vector2(x + Math.cos(angle) * reach(angle), y + Math.sin(angle) * reach(angle));
  });
  return new THREE.Shape(points);
}

const moved = (shape: THREE.Shape, x: number, y: number, size = 1) => new THREE.Shape(shape.getPoints(4).map((p) => new THREE.Vector2(p.x * size + x, p.y * size + y)));

/** Five round petals. */
const flower = () => round((angle) => 0.4 + 0.44 * Math.abs(Math.sin(angle * 2.5 + Math.PI / 4)) ** 0.7, 30);

/** A cloud: four balls side by side with a flat foot. */
function cloud(): THREE.Shape {
  const balls = [[-0.6, -0.12, 0.36], [-0.12, 0.2, 0.5], [0.42, 0.04, 0.42], [0.72, -0.2, 0.28]] as const;
  const foot = -0.48;
  return round((angle) => {
    const [dx, dy] = [Math.cos(angle), Math.sin(angle)];
    let far = 0;
    for (const [x, y, radius] of balls) {
      const along = x * dx + y * dy;
      const beside = x * dy - y * dx;
      if (Math.abs(beside) < radius) far = Math.max(far, along + Math.sqrt(radius * radius - beside * beside));
    }
    return dy < -1e-6 ? Math.min(far, foot / dy) : far;
  }, 26);
}

/** A blot of paint with a wavy edge. */
const blot = (x: number, y: number, radius: number, turn: number) => round((angle) => radius * (1 + 0.17 * Math.cos(angle * 5 + turn)), 15, x, y);

const slab = (wide: number, high: number) => new THREE.Shape([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => new THREE.Vector2(x * wide, y * high)));

/** The sign of a pilot, the lowest layer first. */
export function emblem(pilot: Pilot): Layer[] {
  switch (pilot) {
    case "milo": {
      const { sky, petals, heart } = PLANES.milo.sign;
      return [{ shape: round(() => 1, 20), color: sky }, { shape: flower(), color: petals, over: 1 }, { shape: round(() => 0.26, 8), color: heart, over: 2 }];
    }
    case "suki":
      return [{ shape: moved(moonShape(0.98, 0.3, "left", 14), 0.14, 0), color: PLANES.suki.sign.moon }];
    case "amelia":
      return [{ shape: cloud(), color: PLANES.amelia.sign.cloud }];
    case "marco": {
      const { red, blue, purple } = PLANES.marco.sign;
      return [{ shape: blot(-0.48, 0.42, 0.44, 0), color: red }, { shape: blot(0.52, 0.3, 0.4, 1), color: blue }, { shape: blot(-0.02, -0.52, 0.42, 2), color: purple }];
    }
    case "stefan": {
      const { paper, flap } = PLANES.stefan.sign;
      return [{ shape: slab(0.95, 0.64), color: paper }, { shape: new THREE.Shape([new THREE.Vector2(-0.95, 0.64), new THREE.Vector2(0, -0.12), new THREE.Vector2(0.95, 0.64)]), color: flap, over: 1 }];
    }
    case "quinn":
      return [{ shape: starShape(1, 0.6, 8), color: PLANES.quinn.sign.sun }];
    case "yasmin":
      return [{ shape: heartShape(0.95), color: PLANES.yasmin.sign.heart }];
    case "rufus": {
      const { crate, band } = PLANES.rufus.sign;
      return [{ shape: squareShape(0.82, 0.12), color: crate }, { shape: slab(0.82, 0.13), color: band, over: 1 }, { shape: slab(0.13, 0.82), color: band, over: 1 }];
    }
  }
}
