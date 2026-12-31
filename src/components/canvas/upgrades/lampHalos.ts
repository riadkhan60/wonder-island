/**
 * The light version of the glow: a soft halo round every lamp and before every
 * lit window of an island, and a faint one round its crystals. Where they are
 * is known from the models (see `lampSpots.ts`). Each is a square that faces
 * the eye and lies a little before its lamp, so that it goes behind a wall or
 * a leaf together with it, and all of them are one draw call. None is chosen
 * and none is swapped for another: they only grow faint far off, and in the
 * haze.
 */
import * as THREE from "three";
import { kindOf } from "../lib/look";
import { DEEP } from "./glowShader";
import { GRAIN } from "./hazeShader";
import { findLamps, knownLamps, type LampSpot } from "./lampSpots";

export const HALO = {
  /** How bright its middle is: round a lamp that shines to all sides, before a window, which is large, round a crystal, which only gleams, and round a paper lantern, which has a faint light round it as it is. */
  lamp: 0.5,
  window: 0.36,
  crystal: 0.3,
  light: 0.42,
  /** It reaches past the rim of its lamp by so many times its size and so many metres more, and by no more than so many metres. */
  reach: 1.4,
  more: 0.3,
  most: 1.6,
  /** Between these it grows fainter, in metres before the eye: far off, and right before it. */
  far: [60, 100],
  near: [1.2, 3.2],
  /** So many seconds it takes to come up. */
  rises: 1.2,
} as const;

const glsl = (value: number) => value.toFixed(2);

/**
 * A halo is a card of two parts, an upper and a lower one. What is drawn of it
 * is as large as it would be where the lamp is, but its depth is told: that of
 * a place before the lamp, so that no wall behind it cuts it off. And where
 * the ground before the lamp would do so, the lower part lies on the ground,
 * just over it, and whatever stands on the ground hides it.
 */
const vertexShader = /* glsl */ `
attribute vec4 lamp;
attribute vec4 facing;
attribute vec3 tone;
attribute vec2 build;
uniform float uNow;
varying vec2 at;
varying vec3 light;
#ifdef USE_FOG
	#ifdef FOG_EXP2
		uniform vec4 uAirFar;
		#define HIDES uAirFar.x, uAirFar.y
	#else
		uniform float fogNear;
		uniform float fogFar;
		#define HIDES fogNear, fogFar
	#endif
#endif
void main() {
	vec3 toEye = cameraPosition - lamp.xyz;
	float far = max( length( toEye ), 0.001 );
	toEye /= far;
	float flatness = length( facing.xyz );
	float front = dot( facing.xyz, toEye ) / max( flatness, 0.001 );
	// A pane with a back shines out of both sides.
	if ( build.x > 0.5 ) front = abs( front );
	float seen = mix( 1.0, smoothstep( 0.1, 0.7, front ), flatness );
	float clear = smoothstep( ${glsl(HALO.near[0])}, ${glsl(HALO.near[1])}, far ) * ( 1.0 - smoothstep( ${glsl(HALO.far[0])}, ${glsl(HALO.far[1])}, far ) );
	float strong = seen * clear * smoothstep( 0.0, ${glsl(HALO.rises)}, uNow - facing.w );
	vec4 place = viewMatrix * vec4( lamp.xyz, 1.0 );
	#ifdef USE_FOG
		strong *= 1.0 - smoothstep( HIDES, - place.z );
	#endif
	light = tone * strong;

	float reach = lamp.w + min( ${glsl(HALO.reach)} * lamp.w + ${glsl(HALO.more)}, ${glsl(HALO.most)} );
	float share = 1.0 - min( reach, 0.5 * far ) / far;
	// How far below the eye the lamp is, and how far below it the ground is that the lamp stands over, or almost.
	float drop = cameraPosition.y - lamp.y;
	float above = drop + build.y - 0.12;
	// How high up the card reaches from its middle, and from where on down it lies on the ground.
	float tilt = viewMatrix[ 1 ][ 1 ];
	float steep = max( tilt, 0.01 ) * reach;
	float lies = above > 0.0 ? clamp( ( drop - above / share ) / steep, - 1.0, 1.0 ) : - 1.0;
	float low = above > 0.0 ? clamp( above / max( drop + steep, above ), 0.25, share ) : share;
	at = vec2( position.x, position.y == 0.0 ? lies : position.y );
	place.xy += at * reach;
	gl_Position = projectionMatrix * place;
	float nearer = position.y < 0.0 ? low : share;
	vec4 before = projectionMatrix * vec4( place.xyz * nearer, 1.0 );
	gl_Position.z = before.z / before.w * gl_Position.w;
	// One that is not to be seen lies outside the picture and costs nothing.
	if ( strong * lamp.w < 0.002 ) gl_Position = vec4( 2.0, 2.0, 2.0, 1.0 );
}`;

/** A halo is added to what lies behind it, and covers so much of that: so the snow round a lamp takes on its colour, which it would not if light were only added to white. */
export const COVERS = 0.8;

const fragmentShader = /* glsl */ `
varying vec2 at;
varying vec3 light;
void main() {
	float inside = max( 1.0 - dot( at, at ), 0.0 );
	float soft = inside * inside * ( 0.4 + 0.6 * inside * inside );
	vec3 halo = light * soft;
	float strong = max( halo.r, max( halo.g, halo.b ) );
	halo += ( ${GRAIN} - 0.5 ) / 255.0 * min( strong * 100.0, 1.0 );
	// It is told as the screen shows it, and is written the way whatever is drawn on wants it.
	gl_FragColor = sRGBTransferEOTF( vec4( halo, ${COVERS} * strong ) );
	#include <colorspace_fragment>
}`;

/** Something in the scene that has lamps, and where its halos are among all of them. */
interface Holder {
  mesh: THREE.Mesh;
  /** Whether it shines as a whole, or only where it is marked. */
  all: boolean;
  geometry: THREE.BufferGeometry;
  spots: readonly LampSpot[];
  first: number;
  /** In how many copies it is drawn. */
  copies: number;
  /** Where it was, and which places its copies had, when its halos were last put there. */
  where: THREE.Matrix4;
  version: number;
  shown: boolean;
  /** When it was first to be seen. */
  since: number;
  /** How often its halos have been put somewhere else. */
  moved: number;
}

const copiesOf = (mesh: THREE.Mesh): number => (mesh instanceof THREE.InstancedMesh ? mesh.count : 1);
const versionOf = (mesh: THREE.Mesh): number => (mesh instanceof THREE.InstancedMesh ? mesh.instanceMatrix.version : 0);
const isSprite = (object: THREE.Object3D) => object instanceof THREE.Sprite;

/**
 * Where a thing may have lamps that want a halo: something built or something
 * that stands about where it is `marked`, and a paper lantern in `all` of it.
 * None has what has a soft light of its own beside it already, as the giant
 * crystals of the moon have, and the pieces of a game.
 */
function lampsOf({ material, geometry, parent }: THREE.Mesh, scene: THREE.Object3D): "marked" | "all" | null {
  if (Array.isArray(material) || (parent !== scene && parent?.children.some(isSprite))) return null;
  const kind = kindOf(material);
  if (kind === "prop" || kind === "scenery") return geometry.attributes.made ? "marked" : null;
  // Sparkles shine too, but are gone too soon for a halo. They are not painted.
  return kind === "light" && geometry.attributes.color ? "all" : null;
}

/** Whether something is in the scene, and neither it nor what it belongs to is hidden. */
function isShown(mesh: THREE.Object3D, scene: THREE.Object3D): boolean {
  let at: THREE.Object3D | null = mesh;
  while (at && at.visible && at !== scene) at = at.parent;
  return at === scene;
}

const [place, own] = [new THREE.Matrix4(), new THREE.Matrix4()];
const [at, way] = [new THREE.Vector3(), new THREE.Vector3()];
const [tone, tint] = [new THREE.Color(), new THREE.Color()];

/** Makes the colour of a thing that of its light, as `BRIGHT` in `glowShader.ts` does: warmer than a lamp, and never too deep. */
function shineOut(color: THREE.Color, isLamp: boolean): void {
  if (isLamp) color.multiply(color);
  const most = Math.max(color.r, color.g, color.b, 0.001);
  const deep = 1 - Math.min(color.r, color.g, color.b) / most;
  const share = (DEEP * (1 - Math.exp(-6 * deep))) / Math.max(deep, 0.001);
  color.setRGB(most - (most - color.r) * share, most - (most - color.g) * share, most - (most - color.b) * share);
}

/** The card: its lower edge, its middle and its upper edge. */
const CARD = [-1, -1, 0, 1, -1, 0, -1, 0, 0, 1, 0, 0, -1, 1, 0, 1, 1, 0];
const CARD_INDEX = [0, 1, 3, 0, 3, 2, 2, 3, 5, 2, 5, 4];

/**
 * The numbers of each halo, and how many of them there are: where its lamp is
 * and how large; which way that looks, and since when it is there; its light;
 * and whether it is a pane with a back, and how high over the ground.
 */
const TOLD = { lamp: 4, facing: 4, tone: 3, build: 2 } as const;
/** So high over the ground is a lamp under which there is none to know of. */
const NO_GROUND = 1000;
/** After so many times of being put somewhere else, a thing is one that keeps moving. */
const SETTLED = 4;

export class LampHalos {
  readonly mesh: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;
  private holders: Holder[] = [];
  /** For how many halos there is room, and the numbers of all of them. */
  private room = 0;
  private told: THREE.InstancedBufferAttribute[] = [];
  private readonly now = { value: 0 };

  /** `strength` is 1 by day, and more where it is dark. `ground` says how high the ground is at a place, if there is any. */
  constructor(
    private readonly strength: number,
    private readonly ground?: (x: number, z: number) => number,
  ) {
    const geometry = new THREE.InstancedBufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(CARD, 3));
    geometry.setIndex(CARD_INDEX);
    geometry.instanceCount = 0;
    const material = new THREE.ShaderMaterial({
      name: "halos",
      vertexShader,
      fragmentShader,
      uniforms: { ...THREE.UniformsUtils.merge([THREE.UniformsLib.fog]), uNow: this.now },
      fog: true,
      transparent: true,
      depthWrite: false,
      toneMapped: false,
      side: THREE.DoubleSide,
      // How much the picture shines stays as it is.
      blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneMinusSrcAlphaFactor,
      blendSrcAlpha: THREE.ZeroFactor,
      blendDstAlpha: THREE.OneFactor,
    });
    this.mesh = new THREE.Mesh(geometry, material);
    this.mesh.name = "halos of the lamps";
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    // After the water and whatever lies on the ground, before what floats in the air.
    this.mesh.renderOrder = 3;
  }

  /** Looks through the scene for whatever has lamps, a step at a time: some of it comes and some goes. */
  *search(scene: THREE.Object3D): Generator<void, void, undefined> {
    const found: Pick<Holder, "mesh" | "all">[] = [];
    scene.traverse((object) => {
      const where = object instanceof THREE.Mesh ? lampsOf(object, scene) : null;
      if (where) found.push({ mesh: object as THREE.Mesh, all: where === "all" });
    });
    for (const { mesh, all } of found) {
      yield;
      yield* findLamps(mesh.geometry, all);
    }
    this.arrange(found.filter(({ mesh, all }) => knownLamps(mesh.geometry, all)!.length > 0));
  }

  /** Gives everything that has lamps its halos, unless it is all as it was. */
  private arrange(found: readonly Pick<Holder, "mesh" | "all">[]): void {
    const same = (mesh: THREE.Mesh, holder: Holder | undefined) => holder?.mesh === mesh && holder.geometry === mesh.geometry && holder.copies === copiesOf(mesh);
    if (found.length === this.holders.length && found.every(({ mesh }, i) => same(mesh, this.holders[i]))) return;
    const before = new Map(this.holders.map((holder) => [holder.mesh, holder]));
    let count = 0;
    this.holders = found.map(({ mesh, all }) => {
      const { geometry } = mesh;
      const [spots, copies, known] = [knownLamps(geometry, all)!, copiesOf(mesh), before.get(mesh)];
      const first = count;
      count += spots.length * copies;
      return { mesh, all, geometry, spots, copies, first, where: new THREE.Matrix4(), version: -1, shown: known?.shown ?? false, since: known?.since ?? this.now.value, moved: known?.moved ?? 0 };
    });
    this.makeRoom(count);
    this.mesh.geometry.instanceCount = count;
    this.mesh.visible = count > 0;
    for (const holder of this.holders) this.put(holder);
    this.send();
  }

  private makeRoom(count: number): void {
    if (count <= this.room) return;
    this.room = Math.ceil(count * 1.5);
    const { geometry } = this.mesh;
    // Gives back what the smaller ones had.
    geometry.dispose();
    this.told = Object.values(TOLD).map((size) => new THREE.InstancedBufferAttribute(new Float32Array(this.room * size), size));
    Object.keys(TOLD).forEach((name, i) => geometry.setAttribute(name, this.told[i]));
  }

  /** Has what has been written drawn from now on. All of it is sent, once for a picture: it is little, and three would keep something new for every part. */
  private send(): void {
    for (const numbers of this.told) numbers.needsUpdate = true;
  }

  /** Writes the halos of one thing, where it is now. */
  private put(holder: Holder): void {
    const { mesh, all, spots, first, copies } = holder;
    // What keeps moving does without the ground: it is looked up for each lamp, and that takes its time.
    const ground = holder.moved++ < SETTLED ? this.ground : undefined;
    const { lamp, facing, tone: tones, build } = this.mesh.geometry.attributes;
    holder.where.copy(mesh.matrixWorld);
    holder.version = versionOf(mesh);
    let i = first;
    for (let copy = 0; copy < copies; copy++) {
      place.copy(mesh.matrixWorld);
      tint.setRGB(1, 1, 1);
      if (mesh instanceof THREE.InstancedMesh) {
        mesh.getMatrixAt(copy, own);
        place.multiply(own);
        if (mesh.instanceColor) mesh.getColorAt(copy, tint);
      }
      const larger = place.getMaxScaleOnAxis();
      for (const spot of spots) {
        const flatness = Math.min(spot.facing.length(), 1);
        at.copy(spot.at).applyMatrix4(place);
        way.copy(spot.facing).transformDirection(place).multiplyScalar(flatness);
        lamp.setXYZW(i, at.x, at.y, at.z, holder.shown ? spot.size * larger : 0);
        facing.setXYZW(i, way.x, way.y, way.z, holder.since);
        const round = all ? HALO.light : HALO.lamp;
        const strong = this.strength * (spot.surface === "crystal" ? HALO.crystal : round + (HALO.window - round) * flatness);
        tone.setRGB(1, 1, 1).lerp(tint, spot.tint).multiply(spot.color).convertLinearToSRGB();
        shineOut(tone, spot.surface === "lamp");
        tones.setXYZ(i, tone.r * strong, tone.g * strong, tone.b * strong);
        const over = ground ? at.y - ground(at.x, at.z) : NO_GROUND;
        build.setXY(i, spot.bothSides ? 1 : 0, over > 0 ? over : NO_GROUND);
        i++;
      }
    }
  }

  /** Keeps every halo on its lamp. Only what has moved, come or gone since the last picture is written again. */
  follow(scene: THREE.Object3D, delta: number): void {
    this.now.value += delta;
    let written = false;
    for (const holder of this.holders) {
      const { mesh } = holder;
      const shown = isShown(mesh, scene);
      if (shown === holder.shown && (!shown || (holder.version === versionOf(mesh) && holder.where.equals(mesh.matrixWorld)))) continue;
      if (shown && !holder.shown) holder.since = this.now.value;
      holder.shown = shown;
      this.put(holder);
      written = true;
    }
    if (written) this.send();
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}
