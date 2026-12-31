/**
 * Little puffs, such as the dust behind a kart: so many at most, all drawn
 * at once, each in its own colour. A puff is flung, slows in the air, falls
 * or floats, grows in quickly and shrinks away to nothing. Everything is made
 * at the start, and nothing in a frame: once there are no more to be had, the
 * oldest is thrown again.
 *
 * A pool can have flat marks as well, in the same mesh and so in the same one
 * draw call: rings that widen on water, and prints in snow and sand. They have
 * places of their own, so that no quick puff takes one away.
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

/** What is laid flat on the ground or on water. */
export interface MarkKind {
  /** How long one lasts, in seconds. */
  readonly life: number;
  /** A ring: how far it reaches at first and at last, in metres. As it widens it grows thin, until it is gone. */
  readonly ring?: readonly [first: number, last: number];
  /** A print: half its width and half its length, in metres. It fills in from its edges over the last part of its life. */
  readonly print?: readonly [across: number, along: number];
}

/** How much of what is behind a puff it hides. With no shade on its dark side it is soft dust: with that, it would be a pebble. */
const SEE_THROUGH = 0.55;

/** How wide the hole of a new ring is, as a share of the ring. */
const HOLE = 0.6;
/** From this share of its life on a print fills in. */
const FILLS = 0.6;
/** So many corners a puff and a ring have in a pool with marks, where every copy in the mesh carries both. */
const ROUND = { puff: 10, ring: 20 } as const;

const dummy = new THREE.Object3D();
const up = new THREE.Vector3(0, 1, 0);
const slope = new THREE.Vector3();
const turn = new THREE.Quaternion();

/** A disc that is turned to the eye, for a puff, and a flat ring, for a mark: which of the two a copy shows is said by its `hole`. */
function markGeometry(): THREE.BufferGeometry {
  const positions: number[] = [];
  const parts: number[] = [];
  const corner = (i: number, of: number, radius: number, part: number) => {
    const angle = (i / of) * Math.PI * 2;
    // The disc stands upright and faces +z; the ring lies flat and faces up.
    if (part === 0) positions.push(Math.cos(angle) * radius, Math.sin(angle) * radius, 0);
    else positions.push(Math.sin(angle) * radius, 0, Math.cos(angle) * radius);
    parts.push(part);
  };
  for (let i = 0; i < ROUND.puff; i++) {
    positions.push(0, 0, 0);
    parts.push(0);
    corner(i, ROUND.puff, 0.5, 0);
    corner(i + 1, ROUND.puff, 0.5, 0);
  }
  for (let i = 0; i < ROUND.ring; i++) {
    for (const [k, part] of [[i, 1], [i, 2], [i + 1, 2], [i, 1], [i + 1, 2], [i + 1, 1]]) corner(k, ROUND.ring, 1, part);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("part", new THREE.Float32BufferAttribute(parts, 1));
  return geometry;
}

function markMaterial(): THREE.MeshBasicMaterial {
  const material = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.7, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  material.customProgramCacheKey = () => "puffs-and-marks-1";
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        /* glsl */ `#include <common>
        // part: 0 a puff, 1 the inner edge of a ring, 2 its outer one. hole: how wide the ring's hole is, and less than nothing for a puff.
        attribute float part;
        attribute float hole;
        varying float vOut;`,
      )
      .replace(
        "#include <begin_vertex>",
        /* glsl */ `#include <begin_vertex>
        if ( ( hole < 0.0 ) != ( part < 0.5 ) ) transformed = vec3( 0.0 );
        else if ( part > 0.5 && part < 1.5 ) transformed *= hole;
        vOut = hole < 0.0 ? length( transformed ) * 2.0 : 0.0;`,
      )
      .replace(
        "#include <project_vertex>",
        /* glsl */ `
        vec4 mvPosition;
        if ( hole < 0.0 ) {
          mvPosition = modelViewMatrix * vec4( instanceMatrix[ 3 ].xyz, 1.0 );
          mvPosition.xy += transformed.xy * length( instanceMatrix[ 0 ].xyz );
        } else {
          mvPosition = modelViewMatrix * instanceMatrix * vec4( transformed, 1.0 );
        }
        gl_Position = projectionMatrix * mvPosition;`,
      );
    // Dust and drops are soft at the rim, like a dab of paint: with a hard one they are buttons lying in a row.
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying float vOut;")
      .replace("#include <color_fragment>", "#include <color_fragment>\ndiffuseColor.a *= 1.0 - smoothstep( 0.3, 1.0, vOut );");
  };
  return material;
}

export class Puffs {
  readonly mesh: THREE.InstancedMesh;
  /** Of each puff: where it is, how fast it goes, and how long it has been in the air. */
  private readonly at: Float32Array;
  private readonly going: Float32Array;
  private readonly age: Float32Array;
  private readonly kinds: PuffKind[];
  private next = 0;
  private flying = false;
  /** Of each mark: how long it has lain there, and what it is. The marks come first in the mesh, so that dust is drawn over a print and not under it. */
  private readonly lain: Float32Array;
  private readonly laid: (MarkKind | null)[];
  private readonly holes: THREE.InstancedBufferAttribute | null = null;
  private nextMark = 0;

  constructor(
    readonly most: number,
    private readonly kind: PuffKind,
    name = "puffs",
    /** How many marks there are at most besides. */
    readonly marks = 0,
  ) {
    this.at = new Float32Array(most * 3);
    this.going = new Float32Array(most * 3);
    this.age = new Float32Array(most).fill(Infinity);
    this.kinds = new Array<PuffKind>(most).fill(kind);
    this.lain = new Float32Array(marks).fill(Infinity);
    this.laid = new Array<MarkKind | null>(marks).fill(null);
    const all = most + marks;
    if (marks > 0) {
      const geometry = markGeometry();
      this.holes = new THREE.InstancedBufferAttribute(new Float32Array(all).fill(-1), 1);
      geometry.setAttribute("hole", this.holes);
      this.mesh = new THREE.InstancedMesh(geometry, markMaterial(), all);
      const nowhere = new THREE.Matrix4().makeScale(0, 0, 0);
      for (let i = 0; i < all; i++) this.mesh.setMatrixAt(i, nowhere);
    } else {
      this.mesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.5, 1), new THREE.MeshBasicMaterial({ transparent: true, opacity: SEE_THROUGH, depthWrite: false }), most);
    }
    this.mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(all * 3).fill(1), 3);
    this.mesh.name = name;
    // They are wherever they were thrown, not about where the mesh stands.
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
  }

  /** Throws one from (x, y, z), so fast along each axis, in metres a second: of the pool's own kind if nothing else is said. */
  throw(x: number, y: number, z: number, vx: number, vy: number, vz: number, color: THREE.Color, kind: PuffKind = this.kind): void {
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
    this.kinds[i] = kind;
    this.mesh.setColorAt(this.marks + i, color);
    this.mesh.instanceColor!.needsUpdate = true;
    this.flying = true;
  }

  /** Lays a mark at (x, y, z), pointing the way `yaw` says, on ground that rises by (upX, upZ) for each metre along x and z. */
  lay(x: number, y: number, z: number, yaw: number, upX: number, upZ: number, color: THREE.Color, kind: MarkKind): void {
    if (this.marks === 0) return;
    const m = this.nextMark;
    this.nextMark = (m + 1) % this.marks;
    this.lain[m] = 0;
    this.laid[m] = kind;
    // Where it lies and how it is turned is said once; only its size changes, and is put in with the rest in each step.
    dummy.position.set(x, y, z);
    dummy.quaternion.setFromUnitVectors(up, slope.set(-upX, 1, -upZ).normalize()).multiply(turn.setFromAxisAngle(up, yaw));
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    this.mesh.setMatrixAt(m, dummy.matrix);
    this.mesh.setColorAt(m, color);
    this.mesh.instanceColor!.needsUpdate = true;
    this.flying = true;
  }

  /** Moves them all on by `dt` seconds, and draws them where they are. Nothing at all while none is in the air. */
  step(dt: number): void {
    if (!this.flying) return;
    let left = false;
    for (let i = 0; i < this.most; i++) {
      const o = i * 3;
      const { life, gravity, drag } = this.kinds[i];
      const slow = Math.exp(-drag * dt);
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
      this.mesh.setMatrixAt(this.marks + i, dummy.matrix);
    }
    for (let m = 0; m < this.marks; m++) if (this.stepMark(m, dt)) left = true;
    this.mesh.instanceMatrix.needsUpdate = true;
    // One thrown this very moment has no size yet, but is there.
    this.flying = left || (dt <= 0 && this.flying);
    this.mesh.visible = this.flying;
  }

  /** Moves mark `m` on by `dt` seconds, and says whether it is still there. */
  private stepMark(m: number, dt: number): boolean {
    const kind = this.laid[m];
    if (!kind) return false;
    this.lain[m] += dt;
    const gone = this.lain[m] / kind.life;
    if (gone >= 1) this.laid[m] = null;
    let across = 0;
    let along = 0;
    let hole = 0;
    if (gone < 1 && kind.ring) {
      // Quick at first, slower as it gets wide.
      const wide = 1 - (1 - gone) * (1 - gone);
      across = along = kind.ring[0] + (kind.ring[1] - kind.ring[0]) * wide;
      hole = HOLE + (1 - HOLE) * gone;
    } else if (gone < 1 && kind.print) {
      const left = 1 - Math.max(0, (gone - FILLS) / (1 - FILLS));
      across = kind.print[0] * left;
      along = kind.print[1] * left;
    }
    this.mesh.getMatrixAt(m, dummy.matrix);
    dummy.matrix.decompose(dummy.position, dummy.quaternion, dummy.scale);
    // A size of nothing at all would forget which way it lies; and nothing is left of it anyway.
    dummy.scale.set(Math.max(across, 1e-5), 1, Math.max(along, 1e-5));
    dummy.updateMatrix();
    this.mesh.setMatrixAt(m, dummy.matrix);
    if (this.holes!.getX(m) !== hole) {
      this.holes!.setX(m, hole);
      this.holes!.needsUpdate = true;
    }
    return gone < 1;
  }

  /** How wide puff `i` is now, in metres. */
  sizeOf(i: number): number {
    const { life, size, grow } = this.kinds[i];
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
