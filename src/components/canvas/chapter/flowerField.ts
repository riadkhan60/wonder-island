/**
 * Everything that is in flower in Friendship Field, from picture to picture.
 * The blossoms all over the ground are a part of the ground itself, and are
 * told here how far they are open and what colour they have; and round Milo
 * there are little ones that stand (see `fieldFlowers.ts` for how both of them
 * look). No React in here.
 */
import * as THREE from "three";
import type { Meadow } from "@/game/chapter/flowers";
import type { QualityTier } from "@/game/config/quality";
import { clamp } from "@/game/core/math";
import type { Point2, Point3 } from "@/game/world/types";
import { wholeAfterLoss } from "../lib/sendPart";
import { CARPET, buildCarpet, carpetMaterial, carpetUniforms, flowersInCarpet, groundTexture, middleOfCarpet } from "./fieldFlowers";
import { FlowerSheets, fieldUniforms } from "./flowerSheets";

/** How it is in the field just now. */
export interface FlowersNow {
  meadow: Meadow;
  /** The how-manieth picture grows here. */
  nth: number;
  milo: Point2;
  /** Where the camera is, and which way it looks along the ground. */
  camera: Point3;
  yaw: number;
  /** In seconds of play. */
  now: number;
}

export class FlowerField {
  readonly group = new THREE.Group();
  private readonly sheets: FlowerSheets;
  private readonly carpet: THREE.Mesh<THREE.InstancedBufferGeometry>;
  private readonly heights = groundTexture();
  private readonly stop: (() => void) | undefined;
  private at: number | null = null;

  /** The field as it was left, with the how-manieth picture in it. `gl` is what it is drawn with. */
  constructor(meadow: Meadow, nth: number, tier: QualityTier, gl?: Pick<THREE.WebGLRenderer, "domElement">) {
    this.sheets = new FlowerSheets(meadow, nth);
    this.stop = gl && wholeAfterLoss(gl, this.sheets.picture);
    this.carpet = new THREE.Mesh(buildCarpet(flowersInCarpet(tier)), carpetMaterial);
    this.carpet.name = "the flowers round Milo";
    // Where each of them stands is worked out on the graphics card.
    this.carpet.frustumCulled = false;
    this.carpet.receiveShadow = true;
    this.group.add(this.carpet);
    fieldUniforms.uBloom.value = this.sheets.bloom;
    fieldUniforms.uPicture.value = this.sheets.picture;
    fieldUniforms.uRainbow.value = this.sheets.rainbow;
    carpetUniforms.uHeights.value = this.heights;
  }

  draw({ meadow, nth, milo, camera, yaw, now }: FlowersNow): void {
    this.sheets.go(meadow, nth, clamp(now - (this.at ?? now), 0, 0.1));
    this.at = now;
    fieldUniforms.uRainbow.value = this.sheets.rainbow;
    carpetUniforms.uMilo.value.set(milo.x, milo.z);
    middleOfCarpet(milo, yaw, carpetUniforms.uMiddle.value);
    this.carpet.visible = camera.y < CARPET.far[1];
  }

  /** Lets go of all that is its own. The ground is bare then, unless another field is there already. */
  dispose(): void {
    if (fieldUniforms.uBloom.value === this.sheets.bloom) {
      fieldUniforms.uBloom.value = fieldUniforms.uPicture.value = carpetUniforms.uHeights.value = null;
      fieldUniforms.uRainbow.value = 0;
    }
    this.stop?.();
    this.sheets.dispose();
    this.heights.dispose();
    this.carpet.geometry.dispose();
  }
}
