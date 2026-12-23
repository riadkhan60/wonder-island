/**
 * The big clear balls of Lantern Fair, as they look: a thin clear skin with
 * six round windows in it that stand open, a bright rim round each, bars from
 * rim to rim and a knob between, all in the colour of whoever is inside. What
 * is painted on them is worked out for every point of the picture, so that it
 * is sharp close by and all the balls there are can be drawn from one round
 * shape in two goes: first the half behind whoever is inside, then the half
 * before them.
 *
 * A ball that rolls fast would flicker: its windows would go by many times in
 * a second. So the faster it goes, the more what is painted on it runs
 * together into soft rings about the way it turns, which stand still (see
 * `smearOf`).
 */
import * as THREE from "three";
import { BALL } from "@/game/logic/ball";
import { MARBLE_FRIENDS, type MarbleFriendId } from "@/game/logic/marbleRun";
import { ball } from "../../lib/geometry";
import { FRIEND_SIGNS } from "../../lib/palette";
import { meltAway } from "./glow";
import { CREAM } from "./palette";

export type Roller = "milo" | MarbleFriendId;

/** Everybody's ball is the colour of their sign; Milo's is the blue of a soap bubble, which nobody else at the fair has. */
export const BALL_TINTS = {
  milo: "#38c6f4",
  ...(Object.fromEntries(MARBLE_FRIENDS.map((id) => [id, FRIEND_SIGNS[id]])) as Record<MarbleFriendId, string>),
} satisfies Record<Roller, string>;

/** A ball round its own middle, smooth enough for the nearest. */
export function buildBubble(): THREE.BufferGeometry {
  return ball(BALL.radius, 5);
}

/** From the middle of a window: how far out it is open, and how far out its rim goes, in degrees; how wide half a bar is, and a knob. */
const LOOK = { open: 23, rim: 31, bar: 2.8, knob: 7.5 } as const;
const cosine = (degrees: number) => Math.cos((degrees * Math.PI) / 180).toFixed(5);

/**
 * What is painted on a ball at `p`, the way from its middle to the spot, with
 * edges as soft as `soft`: how much of a window it is, of a rim, of a bar and
 * of a knob, each from 0 to 1. The six windows lie as the faces of a cube do,
 * so the furthest `p` reaches along any of the three directions tells how near
 * a window's middle it is; the bars lie where it reaches next to nothing along
 * one of them, and the knobs where it reaches as far along all three.
 */
export const BALL_PAINT = /* glsl */ `
          float ax = abs( p.x );
          float ay = abs( p.y );
          float az = abs( p.z );
          float window = max( ax, max( ay, az ) );
          float beam = min( ax, min( ay, az ) );
          float corner = ( ax + ay + az ) * 0.57735;
          float open = smoothstep( ${cosine(LOOK.open)} - soft, ${cosine(LOOK.open)} + soft, window );
          float rim = smoothstep( ${cosine(LOOK.rim)} - soft, ${cosine(LOOK.rim)} + soft, window ) * ( 1.0 - open );
          float bar = ( 1.0 - smoothstep( ${Math.sin((LOOK.bar * Math.PI) / 180).toFixed(5)} - soft, ${Math.sin((LOOK.bar * Math.PI) / 180).toFixed(5)} + soft, beam ) ) * ( 1.0 - rim ) * ( 1.0 - open );
          float knob = smoothstep( ${cosine(LOOK.knob)} - soft, ${cosine(LOOK.knob)} + soft, corner );`;

/** How strongly each half of a ball shows, the one behind whoever is inside and the one before them: its paint, its clear skin, the line round its edge, and the light on it. */
export const HALVES = {
  far: { paint: 0.62, skin: 0.1, edge: 0, shine: 0 },
  near: { paint: 0.95, skin: 0.1, edge: 0.8, shine: 0.85 },
} as const;

/**
 * How strongly half a ball shows at that spot, and how much of it is cream
 * and not the ball's own colour. `melt` is how far its paint has run together
 * (0 to 1) and `round` how far the spot is along what the ball turns about:
 * the soft rings the paint runs into lie about that, so its rolling does not
 * move them. The skin takes up what the rings leave of the colour, so that a
 * ball is as bright rolling as it is standing still.
 */
export const ballStrength = (half: keyof typeof HALVES) => {
  const { paint, skin } = HALVES[half];
  return /* glsl */ `
          float rings = max( 1.0 - smoothstep( 0.04, 0.12, abs( round - 0.42 ) ), 1.0 - smoothstep( 0.03, 0.08, abs( round - 0.86 ) ) );
          float still = max( ${skin.toFixed(3)} * ( 1.0 - open ), max( max( rim, bar ), knob ) * ${paint.toFixed(3)} );
          float melted = max( ${(0.17 * paint).toFixed(3)}, rings * ${(paint * 0.72).toFixed(3)} );
          float strength = mix( still, melted, melt );
          float cream = knob * ( 1.0 - melt );`;
};

/** Colours as the graphics card reckons with them. */
const glsl = (hex: string) => {
  const { r, g, b } = new THREE.Color(hex);
  return `vec3( ${r.toFixed(4)}, ${g.toFixed(4)}, ${b.toFixed(4)} )`;
};

/** What one half of every ball is drawn with. Each ball's colour is its instance's, and `spin` is what it turns about, seen from itself, and how far its paint has melted. */
export function newBubble(half: keyof typeof HALVES): THREE.MeshLambertMaterial {
  const { edge, shine } = HALVES[half];
  const material = new THREE.MeshLambertMaterial({ transparent: true, depthWrite: false, side: half === "far" ? THREE.BackSide : THREE.FrontSide });
  material.name = `ball-${half}`;
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace("#include <common>", /* glsl */ `#include <common>
      attribute vec4 spin;
      varying vec3 vSpot;
      varying vec4 vSpin;`);
    shader.vertexShader = shader.vertexShader.replace("#include <begin_vertex>", /* glsl */ `#include <begin_vertex>
      vSpot = position;
      vSpin = spin;`);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", /* glsl */ `#include <common>
      varying vec3 vSpot;
      varying vec4 vSpin;
      float ballSeen;
      float ballOpen;
      vec3 ballTint;`)
      .replace("#include <color_fragment>", /* glsl */ `
        #ifdef USE_COLOR
          ballTint = vColor.rgb;
        #else
          ballTint = vec3( 1.0 );
        #endif
        {
          vec3 p = normalize( vSpot );
          float soft = max( 0.75 * length( fwidth( p ) ), 0.002 );
          ${BALL_PAINT}
          float round = abs( dot( p, vSpin.xyz ) );
          float melt = vSpin.w;
          ${ballStrength(half)}
          diffuseColor.rgb = mix( ballTint, ${glsl(CREAM)}, cream );
          diffuseColor.a = strength * ballSeen;
          ballOpen = open * ( 1.0 - melt );
        }`)
      .replace("#include <opaque_fragment>", /* glsl */ `
        {
          // 1 where the ball faces the eye, 0 at its edge.
          float facing = clamp( dot( normal, normalize( vViewPosition ) ), 0.0, 1.0 );
          float edge = ( 1.0 - smoothstep( 0.12, 0.42, facing ) ) * ${edge.toFixed(3)} * ( 1.0 - 0.55 * ballOpen );
          float streak = smoothstep( 0.8, 0.9, dot( normal, normalize( vec3( -0.6, 0.72, 0.36 ) ) ) ) * ( 1.0 - smoothstep( 0.55, 0.72, facing ) );
          float light = streak * ${shine.toFixed(3)};
          outgoingLight = mix( outgoingLight, mix( ballTint, vec3( 1.0 ), 0.5 ), edge * ( 1.0 - diffuseColor.a ) );
          outgoingLight = mix( outgoingLight, vec3( 1.0 ), light );
          diffuseColor.a = max( diffuseColor.a, max( edge, light ) * ballSeen );
        }
        #include <opaque_fragment>`);
    meltAway(shader, "ballSeen = visible;");
  };
  material.customProgramCacheKey = () => `fair-ball-${half}`;
  return material;
}

/** The round shape of all the balls, and with it room for how each of them spins. */
export function bubbleField(): { geometry: THREE.BufferGeometry; spin: THREE.InstancedBufferAttribute } {
  const geometry = buildBubble();
  const spin = new THREE.InstancedBufferAttribute(new Float32Array((MARBLE_FRIENDS.length + 1) * 4), 4);
  spin.setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute("spin", spin);
  return { geometry, spin };
}
