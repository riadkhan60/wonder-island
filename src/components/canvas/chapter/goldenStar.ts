/**
 * Milo's place in the great photograph: a golden star on the runway, which is
 * there all evening, and another that comes up over it when it turns out that
 * somebody is missing. That one turns and sways until he is there, and is gone
 * before the picture is taken. No React in here.
 */
import * as THREE from "three";
import type { PartyState } from "@/game/chapter/party";
import { PARTY_START } from "@/game/chapter/partyPlaces";
import { STAR } from "@/game/chapter/photo";
import { clamp } from "@/game/core/math";
import { extrude, merge, paint, part, ring, starShape, type Vec3 } from "../lib/geometry";
import { COATS_ORDER, coatsMaterial, starMaterial } from "../lib/materials";
import { STAR as GOLD } from "../lib/palette";

export interface StarShown {
  /** How high its middle is. */
  y: number;
  turn: number;
  /** From 0, for not there, to 1, and for a moment a little more. */
  size: number;
}

/** How high it hangs, how far it sways up and down and how often, and how quickly it turns. */
const HANGS = { high: 3.1, sways: 0.16, often: 2.1, turns: 1.4 } as const;
/** How long it takes to come and to go. */
const COMES = 0.68;
const GOES = 0.45;
/** How far it is across, from its middle to the tip of a point; and how wide the light round it is. */
const POINT = 0.9;
const HALO = 3.4;

/** It comes with a little more than it needs, and settles. */
const popped = (t: number): number => (t >= 1 ? 1 : 1 + 2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2);

/** How it is just now. With less motion (`calm`) it hangs still. */
export function goldenStar({ stage, since, now }: Pick<PartyState, "stage" | "since" | "now">, calm: boolean, out: StarShown): StarShown {
  const spent = now - since;
  out.size = stage === "missing" ? popped(clamp(spent / COMES, 0, 1)) : stage === "fetched" ? 1 : stage === "smile" ? 1 - clamp(spent / GOES, 0, 1) : 0;
  out.y = PARTY_START.y + HANGS.high + (calm ? 0 : HANGS.sways * Math.sin(now * HANGS.often));
  out.turn = calm ? 0 : now * HANGS.turns;
  return out;
}

/** The star on the ground round the origin, white under gold, in a white ring. One of its points is to the great cloud. */
function buildMark(): THREE.BufferGeometry {
  const flat: Vec3 = [-Math.PI / 2, 0, 0];
  const lay = (outer: number, high: number, color: string) => part(extrude(starShape(outer, outer * 0.55), high, 0, 1), color, { p: [0, high / 2, 0], r: flat });
  return merge([paint(ring(1.42, 1.54, 0.05, 30), "#ffffff"), lay(1.3, 0.04, "#ffffff"), lay(1.14, 0.06, GOLD.body)]);
}

export class GoldenStar {
  readonly group = new THREE.Group();
  /** The star on the ground. It is a coat of paint like the lines of the runway, and goes over them: whatever is only a little higher than those has them come through it on a small screen. */
  readonly mark = new THREE.Mesh(buildMark(), coatsMaterial);
  /** The star over it, with the light round it. */
  readonly hanging = new THREE.Group();
  readonly body: THREE.Mesh;
  private readonly halo: THREE.Mesh;
  private readonly shown: StarShown = { y: 0, turn: 0, size: 0 };

  /** `glow` is what the light round every star is drawn with. */
  constructor(glow: THREE.Material) {
    this.body = new THREE.Mesh(extrude(starShape(POINT, POINT * 0.54), 0.2, 0.14, 1), starMaterial);
    this.halo = new THREE.Mesh(new THREE.PlaneGeometry(HALO, HALO), glow);
    this.halo.renderOrder = 4;
    this.hanging.name = "the golden star";
    this.hanging.add(this.body, this.halo);
    this.hanging.visible = false;
    this.mark.name = "Milo's place";
    this.mark.position.set(STAR.x, PARTY_START.y, STAR.z);
    this.mark.renderOrder = COATS_ORDER + 0.5;
    this.mark.receiveShadow = true;
    this.group.add(this.mark, this.hanging);
  }

  /** `facing` is how the camera is turned. */
  draw(party: PartyState, facing: THREE.Quaternion, calm: boolean): void {
    const { y, turn, size } = goldenStar(party, calm, this.shown);
    this.hanging.visible = size > 0;
    this.hanging.position.set(STAR.x, y, STAR.z);
    this.hanging.scale.setScalar(size);
    this.body.rotation.y = turn;
    this.halo.quaternion.copy(facing);
  }

  dispose(): void {
    for (const { geometry } of [this.mark, this.body, this.halo]) geometry.dispose();
  }
}
