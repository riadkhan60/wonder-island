/**
 * Little puffs, such as the dust behind a kart: so many at most, all drawn
 * at once, each in its own colour. A puff is flung, slows in the air, falls
 * or floats, grows in quickly and shrinks away to nothing. Everything is made
 * at the start, and nothing in a frame: once there are no more to be had, the
 * oldest is thrown again.
 */
import * as THREE from "three";

/** How a kind of puff goes. */
export interface PuffKind {
  /** How long one lasts, in seconds, how wide it is at its biggest, in metres, and how soon it has grown to that. */
  readonly life: number;
  readonly size: number;
  readonly grow: number;
  /** How hard it falls, and how quickly the air slows it. */
  readonly gravity: number;
  readonly drag: number;
}

/** How much of what is behind a puff it hides. With no shade on its dark side it is soft dust: with that, it would be a pebble. */
const SEE_THROUGH = 0.55;

const dummy = new THREE.Object3D();

export class Puffs {
  readonly mesh: THREE.InstancedMesh;
  /** Of each puff: where it is, how fast it goes, and how long it has been in the air. */
  private readonly at: Float32Array;
  private readonly going: Float32Array;
  private readonly age: Float32Array;
  private next = 0;
  private flying = false;

  constructor(
    readonly most: number,
    private readonly kind: PuffKind,
    name = "puffs",
  ) {
    this.at = new Float32Array(most * 3);
    this.going = new Float32Array(most * 3);
    this.age = new Float32Array(most).fill(Infinity);
    this.mesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.5, 1), new THREE.MeshBasicMaterial({ transparent: true, opacity: SEE_THROUGH, depthWrite: false }), most);
    this.mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(most * 3).fill(1), 3);
    this.mesh.name = name;
    // They are wherever they were thrown, not about where the mesh stands.
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
  }

  /** Throws one from (x, y, z), so fast along each axis, in metres a second. */
  throw(x: number, y: number, z: number, vx: number, vy: number, vz: number, color: THREE.Color): void {
    const i = this.next;
    this.next = (i + 1) % this.most;
    const o = i * 3;
    this.at[o] = x;
    this.at[o + 1] = y;
    this.at[o + 2] = z;
    this.going[o] = vx;
    this.going[o + 1] = vy;
    this.going[o + 2] = vz;
    this.age[i] = 0;
    this.mesh.setColorAt(i, color);
    this.mesh.instanceColor!.needsUpdate = true;
    this.flying = true;
  }

  /** Moves them all on by `dt` seconds, and draws them where they are. Nothing at all while none is in the air. */
  step(dt: number): void {
    if (!this.flying) return;
    const { life, gravity, drag } = this.kind;
    const slow = Math.exp(-drag * dt);
    let left = false;
    for (let i = 0; i < this.most; i++) {
      const o = i * 3;
      if (this.age[i] < life) {
        this.going[o] *= slow;
        this.going[o + 1] = this.going[o + 1] * slow - gravity * dt;
        this.going[o + 2] *= slow;
        for (let axis = 0; axis < 3; axis++) this.at[o + axis] += this.going[o + axis] * dt;
        this.age[i] += dt;
      }
      const size = this.sizeOf(i);
      if (size > 0) left = true;
      dummy.position.set(this.at[o], this.at[o + 1], this.at[o + 2]);
      dummy.scale.setScalar(size);
      dummy.updateMatrix();
      this.mesh.setMatrixAt(i, dummy.matrix);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    // One thrown this very moment has no size yet, but is there.
    this.flying = left || (dt <= 0 && this.flying);
    this.mesh.visible = this.flying;
  }

  /** How wide puff `i` is now, in metres. */
  sizeOf(i: number): number {
    const { life, size, grow } = this.kind;
    const age = this.age[i];
    if (!(age < life)) return 0;
    const gone = age / life;
    return size * Math.min(1, age / grow) * (1 - gone * gone);
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    (this.mesh.material as THREE.Material).dispose();
    this.mesh.dispose();
  }
}
