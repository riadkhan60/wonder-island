"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { createRng } from "@/game/core/rng";
import { runtime } from "@/game/state/runtime";
import { WORLD } from "@/game/world/moon/config";
import { sharedUniforms } from "../../lib/materials";
import { useQuality } from "../../lib/useQuality";
import { SUN_DIRECTION } from "../../world/Sky";
import { buildEarth, buildPlanet, starField } from "./models";
import { EARTH, NIGHT_STARS } from "./palette";
import { EARTH_PLACE, PLANET_PLACE, shootingStarPath, skyDirection } from "./sky";

/**
 * The sky's own draw order. The dome every world shares is drawn at 1000,
 * after everything solid; the stars are added on top of it, then the soft
 * light round the Earth, then the Earth and the little planet themselves.
 */
const ORDER = { stars: 1001, shootingStar: 1002, glow: 1003, body: 1004 } as const;

/**
 * How far away the Earth and the little planet are drawn. They keep their
 * place in the sky wherever the camera goes, so the number only has to be
 * further than the edge of the moon and nearer than the camera's far end.
 */
const FAR_AWAY = 700;

const RADIANS = Math.PI / 180;

// ---------------------------------------------------------------------------
// The stars
// ---------------------------------------------------------------------------

const starVertex = /* glsl */ `
  attribute vec3 aColor;
  attribute float aSize;
  attribute float aPhase;
  uniform float uTime;
  uniform float uScale;
  uniform float uTwinkle;
  varying vec3 vColor;
  varying float vBig;

  void main() {
    // Each star twinkles slowly, in its own time.
    float pace = 0.9 + fract( aPhase * 3.7 ) * 1.6;
    float twinkle = 1.0 - uTwinkle * 0.4 * ( 0.5 + 0.5 * sin( uTime * pace + aPhase ) );
    // Right at the edge of the sky the stars fade a little into its glow.
    float clear = mix( 0.55, 1.0, smoothstep( 0.0, 0.1, position.y ) );
    vColor = aColor * twinkle * clear;
    vBig = step( 3.0, aSize );
    // Follow the camera's turning but not its moving, and sit on the far plane.
    vec4 clip = projectionMatrix * vec4( mat3( viewMatrix ) * position, 1.0 );
    gl_Position = clip.xyww;
    // Room for the soft light round each star's heart, and for the rays of the biggest.
    gl_PointSize = max( aSize * ( 2.4 + vBig * 3.0 ) * uScale, 3.0 );
  }
`;

const starFragment = /* glsl */ `
  varying vec3 vColor;
  varying float vBig;

  void main() {
    vec2 p = gl_PointCoord * 2.0 - 1.0;
    float r = length( p );
    // A small star is a bright dot in a little soft light. A big one has a bright heart and four thin rays.
    float away = max( 0.0, 1.0 - r );
    float soft = max( 1.0 - smoothstep( 0.28, 0.6, r ), away * away * 0.55 );
    float heart = 1.0 - smoothstep( 0.1, 0.3, r );
    float rays =
      max( 0.0, 1.0 - abs( p.x ) * 9.0 ) * ( 1.0 - abs( p.y ) ) +
      max( 0.0, 1.0 - abs( p.y ) * 9.0 ) * ( 1.0 - abs( p.x ) );
    float light = mix( soft, min( 1.0, heart + rays * 0.8 + away * away * 0.3 ), vBig );
    gl_FragColor = vec4( vColor * light, 1.0 );
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

/** How many stars are in the sky on each graphics setting. */
const STAR_COUNT = { low: 440, medium: 700, high: 980 } as const;

/** What changes about the stars from frame to frame. There is one night sky, so one set of these. */
const starUniforms = {
  /** Star sizes are in pixels of a screen 720 high; this is how many real pixels each of those is. */
  uScale: { value: 1 },
  /** 1 while the stars twinkle, 0 on the lowest graphics setting, where they shine steadily. */
  uTwinkle: { value: 1 },
};

/** Hundreds of twinkling stars, nearly all of them low in the sky, where the camera looks. One draw call. */
function StarField() {
  const { tier, animatedNature } = useQuality();
  const { geometry, material } = useMemo(() => {
    const stars = starField(STAR_COUNT[tier], WORLD.seed + 5);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(stars.positions, 3));
    geometry.setAttribute("aColor", new THREE.BufferAttribute(stars.colors, 3));
    geometry.setAttribute("aSize", new THREE.BufferAttribute(stars.sizes, 1));
    geometry.setAttribute("aPhase", new THREE.BufferAttribute(stars.phases, 1));
    const material = new THREE.ShaderMaterial({
      uniforms: {
        uTime: sharedUniforms.uTime,
        uScale: starUniforms.uScale,
        uTwinkle: starUniforms.uTwinkle,
      },
      vertexShader: starVertex,
      fragmentShader: starFragment,
      // Added to the sky behind them. Not "transparent", so they are drawn with the sky, before the sea of stars.
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    });
    material.name = "night-stars";
    return { geometry, material };
  }, [tier]);
  useEffect(
    () => () => {
      geometry.dispose();
      material.dispose();
    },
    [geometry, material],
  );

  useFrame(({ gl }) => {
    starUniforms.uScale.value = gl.domElement.height / 720;
    starUniforms.uTwinkle.value = animatedNature ? 1 : 0;
  });

  return <points geometry={geometry} material={material} frustumCulled={false} renderOrder={ORDER.stars} />;
}

// ---------------------------------------------------------------------------
// The Earth and the little ringed planet
// ---------------------------------------------------------------------------

const bodyVertex = /* glsl */ `
  uniform vec3 uSunDirection;
  uniform float uShade;
  varying vec3 vColor;

  void main() {
    // Where it would be if the camera stood in the middle of the world: it is too far away ever to come nearer.
    vec3 place = ( modelMatrix * vec4( position, 1.0 ) ).xyz;
    vec3 facing = normalize( mat3( modelMatrix ) * normal );
    // The side away from the sun is in soft shade, which makes a ball of it.
    float lit = smoothstep( -0.5, 0.55, dot( facing, uSunDirection ) );
    vColor = color * mix( uShade, 1.0, lit );
    gl_Position = projectionMatrix * vec4( mat3( viewMatrix ) * place, 1.0 );
  }
`;

const bodyFragment = /* glsl */ `
  varying vec3 vColor;

  void main() {
    gl_FragColor = vec4( vColor, 1.0 );
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

const glowVertex = /* glsl */ `
  varying vec2 vUv;

  void main() {
    vUv = uv;
    vec3 place = ( modelMatrix * vec4( position, 1.0 ) ).xyz;
    gl_Position = projectionMatrix * vec4( mat3( viewMatrix ) * place, 1.0 );
  }
`;

const glowFragment = /* glsl */ `
  uniform vec3 uColor;
  uniform float uBall;
  uniform float uStrength;
  varying vec2 vUv;

  void main() {
    float r = length( vUv * 2.0 - 1.0 );
    // Brightest at the edge of the ball, fading away outward.
    float glow = 1.0 - smoothstep( uBall * 0.9, 1.0, r );
    gl_FragColor = vec4( uColor * glow * glow * uStrength, 1.0 );
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

/** Paints a far-away ball in its own colours, lit softly from the sun's side. */
function bodyMaterial(name: string, shade: number): THREE.ShaderMaterial {
  const material = new THREE.ShaderMaterial({
    uniforms: {
      uSunDirection: { value: SUN_DIRECTION.clone() },
      uShade: { value: shade },
    },
    vertexShader: bodyVertex,
    fragmentShader: bodyFragment,
    vertexColors: true,
    fog: false,
  });
  material.name = name;
  return material;
}

/** How much wider than the Earth the soft light of its air is. */
const AIR = 1.55;
/** Seconds the Earth takes to turn once. */
const EARTH_DAY = 420;
const EARTH_TILT = 0.4;

const upright = new THREE.Vector3(0, 1, 0);
const spin = new THREE.Quaternion();

/**
 * The Earth, hanging low in the north: the first thing Milo sees when he
 * steps out of his rocket. It turns slowly, and a soft blue light surrounds it.
 */
function Earth() {
  const { animatedNature } = useQuality();
  const ball = useRef<THREE.Mesh>(null);
  const { geometry, material, glowGeometry, glowMaterial, place, radius, facing } = useMemo(() => {
    const place = skyDirection(EARTH_PLACE.bearing, EARTH_PLACE.rise).multiplyScalar(FAR_AWAY);
    const radius = FAR_AWAY * Math.tan(EARTH_PLACE.size * RADIANS);
    // Its front looks at the moon, and its top leans a little to one side.
    const facing = new THREE.Quaternion()
      .setFromRotationMatrix(new THREE.Matrix4().lookAt(new THREE.Vector3(), place, upright))
      .multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), EARTH_TILT));
    const glowMaterial = new THREE.ShaderMaterial({
      uniforms: {
        uColor: { value: new THREE.Color(EARTH.glow) },
        uBall: { value: 1 / AIR },
        uStrength: { value: 0.55 },
      },
      vertexShader: glowVertex,
      fragmentShader: glowFragment,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    });
    glowMaterial.name = "earth-glow";
    return {
      geometry: buildEarth(),
      material: bodyMaterial("earth", 0.6),
      glowGeometry: new THREE.PlaneGeometry(2, 2),
      glowMaterial,
      place,
      radius,
      facing,
    };
  }, []);
  useEffect(
    () => () => {
      geometry.dispose();
      material.dispose();
      glowGeometry.dispose();
      glowMaterial.dispose();
    },
    [geometry, material, glowGeometry, glowMaterial],
  );

  useFrame(() => {
    if (!ball.current) return;
    const angle = animatedNature ? (runtime.time / EARTH_DAY) * Math.PI * 2 : 0;
    ball.current.quaternion.copy(facing).multiply(spin.setFromAxisAngle(upright, angle));
  });

  return (
    <>
      <mesh
        geometry={glowGeometry}
        material={glowMaterial}
        position={place}
        quaternion={facing}
        scale={radius * AIR}
        frustumCulled={false}
        renderOrder={ORDER.glow}
      />
      <mesh ref={ball} geometry={geometry} material={material} position={place} quaternion={facing} scale={radius} frustumCulled={false} renderOrder={ORDER.body} />
    </>
  );
}

/** A little ringed planet, low in the east. */
function RingedPlanet() {
  const { geometry, material, place, radius } = useMemo(
    () => ({
      geometry: buildPlanet(),
      material: bodyMaterial("ringed-planet", 0.66),
      place: skyDirection(PLANET_PLACE.bearing, PLANET_PLACE.rise).multiplyScalar(FAR_AWAY),
      radius: FAR_AWAY * Math.tan(PLANET_PLACE.size * RADIANS),
    }),
    [],
  );
  useEffect(
    () => () => {
      geometry.dispose();
      material.dispose();
    },
    [geometry, material],
  );
  // Its ring is tipped towards the moon, so it is seen as a ring and not as a line.
  return (
    <mesh
      geometry={geometry}
      material={material}
      position={place}
      rotation={[0.42, 0, 0.36]}
      scale={radius}
      frustumCulled={false}
      renderOrder={ORDER.body}
    />
  );
}

// ---------------------------------------------------------------------------
// A shooting star, now and then
// ---------------------------------------------------------------------------

const streakVertex = /* glsl */ `
  uniform vec3 uFrom;
  uniform vec3 uTo;
  uniform float uProgress;
  varying vec2 vUv;

  void main() {
    vUv = uv;
    // A streak of light: its head is where the star is now, its tail where it was a moment ago.
    vec3 head = normalize( mix( uFrom, uTo, uProgress ) );
    vec3 tail = normalize( mix( uFrom, uTo, max( 0.0, uProgress - 0.24 ) ) );
    vec3 side = normalize( cross( head, uTo - uFrom ) );
    vec3 place = mix( tail, head, uv.x ) + side * ( uv.y - 0.5 ) * 0.01;
    vec4 clip = projectionMatrix * vec4( mat3( viewMatrix ) * place, 1.0 );
    gl_Position = clip.xyww;
  }
`;

const streakFragment = /* glsl */ `
  uniform vec3 uColor;
  uniform float uProgress;
  varying vec2 vUv;

  void main() {
    float along = vUv.x * vUv.x;
    float across = 1.0 - abs( vUv.y * 2.0 - 1.0 );
    float life = smoothstep( 0.0, 0.15, uProgress ) * ( 1.0 - smoothstep( 0.65, 1.0, uProgress ) );
    gl_FragColor = vec4( uColor * along * across * life, 1.0 );
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

/** Seconds a shooting star takes to cross its bit of sky, and the shortest and longest wait for the next one. */
const SHOOTING = { seconds: 1.1, first: 7, wait: 11, spread: 14 } as const;

const looking = new THREE.Vector3();

/** Where the shooting star now in the sky comes from and goes to, and how far along it is. One sky, one set of these. */
const streakUniforms = {
  uFrom: { value: new THREE.Vector3(0, 1, 0) },
  uTo: { value: new THREE.Vector3(1, 0, 0) },
  uProgress: { value: 0 },
};

/**
 * Now and then a shooting star crosses the part of the sky the camera is
 * looking at. It is left out on the lowest graphics setting.
 */
function ShootingStar() {
  const { animatedNature } = useQuality();
  const mesh = useRef<THREE.Mesh>(null);
  const { geometry, material, rng } = useMemo(() => {
    const material = new THREE.ShaderMaterial({
      uniforms: {
        ...streakUniforms,
        uColor: { value: new THREE.Color(NIGHT_STARS[2]) },
      },
      vertexShader: streakVertex,
      fragmentShader: streakFragment,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
      side: THREE.DoubleSide,
    });
    material.name = "shooting-star";
    return { geometry: new THREE.PlaneGeometry(1, 1), material, rng: createRng(WORLD.seed + 77) };
  }, []);
  useEffect(
    () => () => {
      geometry.dispose();
      material.dispose();
    },
    [geometry, material],
  );
  /** Game time at which the star now crossing the sky set off (or -1), and when the next one will. */
  const startedAt = useRef(-1);
  const nextAt = useRef(-1);

  useFrame(({ camera }) => {
    const streak = mesh.current;
    if (!streak) return;
    if (!animatedNature) {
      streak.visible = false;
      return;
    }
    const t = runtime.time;
    if (nextAt.current < 0) nextAt.current = t + SHOOTING.first;
    if (startedAt.current < 0) {
      if (t < nextAt.current) return;
      // It crosses the part of the sky the camera shows just now.
      camera.getWorldDirection(looking);
      const lens = camera as THREE.PerspectiveCamera;
      const half = (lens.fov / 2) * RADIANS;
      const path = shootingStarPath(
        Math.atan2(looking.x, -looking.z) / RADIANS,
        Math.atan(Math.tan(half) * lens.aspect) / RADIANS,
        (half - Math.asin(-looking.y)) / RADIANS,
        rng,
      );
      if (!path) {
        // No room in this bit of sky: look again in a moment.
        nextAt.current = t + 4;
        return;
      }
      skyDirection(path.from.bearing, path.from.rise, streakUniforms.uFrom.value);
      skyDirection(path.to.bearing, path.to.rise, streakUniforms.uTo.value);
      startedAt.current = t;
      streak.visible = true;
    }
    const progress = (t - startedAt.current) / SHOOTING.seconds;
    if (progress >= 1 || progress < 0) {
      streak.visible = false;
      startedAt.current = -1;
      nextAt.current = t + SHOOTING.wait + rng() * SHOOTING.spread;
      return;
    }
    streakUniforms.uProgress.value = progress;
  });

  return <mesh ref={mesh} geometry={geometry} material={material} visible={false} frustumCulled={false} renderOrder={ORDER.shootingStar} />;
}

/**
 * The moon's night sky: twinkling stars all round, the Earth low in the
 * north, a little ringed planet in the east, and a shooting star now and then.
 */
export function NightSky() {
  return (
    <>
      <StarField />
      <ShootingStar />
      <Earth />
      <RingedPlanet />
    </>
  );
}
