/**
 * Draws what the fair's standing games are played with. The games say where
 * everything belongs (see `fairThings`); here each thing glides there from
 * where it was, what is new grows, and what is no longer wanted shrinks away.
 * Every kind of thing is made the first time a game needs it and is one or two
 * drawings however many there are of it; and what is lit up to help has a soft
 * light round it.
 */
import * as THREE from "three";
import { dampAngle, expDamp } from "@/game/core/math";
import { sceneryMaterial } from "../../lib/materials";
import { HALO, haloPulse } from "../canyon/inPlay";
import { newBoard, newGlow } from "./glow";
import { mostOf, pieceOf, type PieceKind } from "./pieces";
import type { Thing } from "./play";

/** How quickly a thing glides to where it belongs and grows to its size, and how quickly it shrinks away, as rates per second. */
const GLIDE = 11;
const LEAVE = 16;
/** Smaller than this it is gone. */
const GONE = 0.03;
/** How many things can have a light round them at once. */
const HALOS = 2;
/** How far the arrow over what is picked out bobs up and down, and how fast. */
const BOB = { high: 0.09, speed: 3.4 } as const;

interface Shown {
  thing: Thing;
  x: number;
  y: number;
  z: number;
  yaw: number;
  tip: number;
  lean: number;
  size: number;
  seen: number;
}

const matrix = new THREE.Matrix4();
const position = new THREE.Vector3();
const quaternion = new THREE.Quaternion();
const euler = new THREE.Euler(0, 0, 0, "YXZ");
const scale = new THREE.Vector3();
const tint = new THREE.Color();

export class PiecesDrawn {
  readonly group = new THREE.Group();
  private readonly glow = newGlow("the glow of the games");
  private readonly board = newBoard("the signs of the games");
  private readonly kinds = new Map<PieceKind, THREE.InstancedMesh[]>();
  private readonly shown = new Map<string, Shown>();
  private readonly halos: THREE.Sprite[];
  private frame = 0;

  constructor(private readonly light: THREE.SpriteMaterial) {
    this.group.name = "what the fair's game is played with";
    this.halos = Array.from({ length: HALOS }, () => {
      const halo = new THREE.Sprite(light);
      halo.visible = false;
      this.group.add(halo);
      return halo;
    });
  }

  /** The drawings of a kind, made when it is first asked for. */
  private meshesOf(kind: PieceKind): THREE.InstancedMesh[] {
    let meshes = this.kinds.get(kind);
    if (meshes) return meshes;
    const { solid, glow, sign } = pieceOf(kind);
    meshes = [];
    for (const [geometry, material, name] of [[solid, sceneryMaterial, "lit by the sun"], [glow, this.glow, "that glows"], [sign, this.board, "always bright"]] as const) {
      if (!geometry) continue;
      const mesh = new THREE.InstancedMesh(geometry, material, mostOf(kind));
      mesh.name = `${kind}, ${name}`;
      mesh.count = 0;
      // It is only there while the camera looks straight at it all.
      mesh.frustumCulled = false;
      mesh.receiveShadow = material === sceneryMaterial;
      // Nobody would see the shadow of a small number up on its gate, and each would be a drawing more.
      mesh.castShadow = mesh.receiveShadow && !kind.startsWith("number-");
      // Every copy has a colour from the first, so that the material is made for that once.
      mesh.setColorAt(0, tint.set("#ffffff"));
      meshes.push(mesh);
      this.group.add(mesh);
    }
    this.kinds.set(kind, meshes);
    return meshes;
  }

  /** Moves everything on by a frame. `still` is for whoever has asked for less to move: the lights stay as they are. */
  show(things: readonly Thing[], dt: number, time: number, eye: THREE.Vector3, still = false): void {
    this.frame++;
    for (const meshes of this.kinds.values()) for (const mesh of meshes) mesh.count = 0;
    for (const thing of things) this.move(thing, dt);
    let lit = 0;
    const pulse = haloPulse(still ? 0 : time);
    for (const [key, on] of this.shown) {
      if (on.seen !== this.frame) {
        on.size = expDamp(on.size, 0, LEAVE, dt);
        if (on.size < GONE) {
          this.shown.delete(key);
          continue;
        }
      }
      this.draw(on, time, eye, still);
      const { halo } = on.thing;
      if (halo && on.seen === this.frame && lit < HALOS) {
        const sprite = this.halos[lit++];
        sprite.visible = true;
        sprite.position.set(on.x, on.y + halo.up, on.z);
        sprite.scale.setScalar(halo.size * pulse.size);
      }
    }
    for (; lit < HALOS; lit++) this.halos[lit].visible = false;
    this.light.opacity = still ? HALO.bright : pulse.bright;
    for (const meshes of this.kinds.values()) {
      for (const mesh of meshes) {
        mesh.visible = mesh.count > 0;
        if (!mesh.visible) continue;
        mesh.instanceMatrix.needsUpdate = true;
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      }
    }
  }

  private move(thing: Thing, dt: number): void {
    const [yaw, tip, lean, size] = [thing.yaw ?? 0, thing.tip ?? 0, thing.lean ?? 0, thing.size ?? 1];
    let on = this.shown.get(thing.key);
    if (!on) {
      const from = thing.from ?? thing;
      on = { thing, x: from.x, y: from.y, z: from.z, yaw, tip, lean, size: 0, seen: 0 };
      this.shown.set(thing.key, on);
    }
    on.thing = thing;
    on.seen = this.frame;
    on.size = expDamp(on.size, size, GLIDE, dt);
    if (thing.exact) {
      Object.assign(on, { x: thing.x, y: thing.y, z: thing.z, yaw, tip, lean });
      return;
    }
    on.x = expDamp(on.x, thing.x, GLIDE, dt);
    on.y = expDamp(on.y, thing.y, GLIDE, dt);
    on.z = expDamp(on.z, thing.z, GLIDE, dt);
    on.yaw = dampAngle(on.yaw, yaw, GLIDE, dt);
    on.tip = expDamp(on.tip, tip, GLIDE, dt);
    on.lean = dampAngle(on.lean, lean, GLIDE, dt);
  }

  private draw(on: Shown, time: number, eye: THREE.Vector3, still: boolean): void {
    const { kind, colour } = on.thing;
    const pointing = kind === "pointer";
    // The arrow over what is picked out always shows its broad side.
    const yaw = pointing ? Math.atan2(eye.x - on.x, eye.z - on.z) : on.yaw;
    const bob = pointing && !still ? Math.sin(time * BOB.speed) * BOB.high : 0;
    matrix.compose(position.set(on.x, on.y + bob, on.z), quaternion.setFromEuler(euler.set(on.tip, yaw, on.lean)), scale.setScalar(on.size));
    for (const mesh of this.meshesOf(kind)) {
      if (mesh.count >= mostOf(kind)) continue;
      mesh.setMatrixAt(mesh.count, matrix);
      mesh.setColorAt(mesh.count, tint.set(colour ?? "#ffffff"));
      mesh.count++;
    }
  }

  dispose(): void {
    for (const meshes of this.kinds.values()) {
      for (const mesh of meshes) {
        mesh.geometry.dispose();
        mesh.dispose();
      }
    }
    this.kinds.clear();
    this.shown.clear();
    this.glow.dispose();
    this.board.dispose();
    this.light.dispose();
    this.group.removeFromParent();
  }
}
