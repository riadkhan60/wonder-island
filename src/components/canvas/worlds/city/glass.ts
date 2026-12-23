/**
 * The teal glass of Cogwheel City: the letter tube over the rooftops and the
 * dome of the Glass Garden. Only the outside of it is drawn, clear in the
 * middle and strong at its edges, so that a child sees what is inside, and
 * the glass as well. The copper that holds it is drawn with the buildings.
 */
import * as THREE from "three";
import { GLASS_GARDEN } from "@/game/world/city/layout";
import { TUBE, TUBE_LINE } from "@/game/world/city/tube";
import { at, turned } from "../../lib/geometry";
import { domeCurve } from "./homes";
import type { Geo } from "./kit";
import { GLASSWARE } from "./palette";

/** How many panes there are round the tube, how far the straight pieces of it go, and how far it may bend in one, in radians. */
const [SIDES, LONGEST, BEND] = [12, 2.4, 0.16];

/** The points of the line that get a ring of glass: close together in the bends, and further apart where it runs straight. */
function ringsAlong(): number[] {
  const way = (i: number) => {
    const [a, b] = [TUBE_LINE[Math.max(0, i - 1)], TUBE_LINE[Math.min(TUBE_LINE.length - 1, i + 1)]];
    return new THREE.Vector3(b.x - a.x, b.y - a.y, b.z - a.z).normalize();
  };
  const rings = [0];
  for (let i = 1; i < TUBE_LINE.length - 1; i++) {
    const last = rings[rings.length - 1];
    const [p, q] = [TUBE_LINE[last], TUBE_LINE[i + 1]];
    if (Math.hypot(q.x - p.x, q.y - p.y, q.z - p.z) > LONGEST || way(last).angleTo(way(i + 1)) > BEND) rings.push(i);
  }
  return [...rings, TUBE_LINE.length - 1];
}

/** The letter tube, from the front of the Letter House to the balcony of the tower, where it stands. */
export function buildTubeGlass(): Geo {
  const rings = ringsAlong();
  const positions: number[] = [];
  const normals: number[] = [];
  const across = new THREE.Vector3(0, 1, 0);
  rings.forEach((i) => {
    const [a, b] = [TUBE_LINE[Math.max(0, i - 1)], TUBE_LINE[Math.min(TUBE_LINE.length - 1, i + 1)]];
    const along = new THREE.Vector3(b.x - a.x, b.y - a.y, b.z - a.z).normalize();
    // Each ring keeps the twist of the one before it, so that the panes run straight along the tube.
    across.addScaledVector(along, -across.dot(along)).normalize();
    const other = new THREE.Vector3().crossVectors(along, across);
    for (let k = 0; k < SIDES; k++) {
      const angle = (k / SIDES) * Math.PI * 2;
      const out = across.clone().multiplyScalar(Math.cos(angle)).addScaledVector(other, Math.sin(angle));
      normals.push(out.x, out.y, out.z);
      positions.push(TUBE_LINE[i].x + out.x * TUBE.radius, TUBE_LINE[i].y + out.y * TUBE.radius, TUBE_LINE[i].z + out.z * TUBE.radius);
    }
  });
  const index: number[] = [];
  for (let ring = 0; ring < rings.length - 1; ring++) for (let k = 0; k < SIDES; k++) {
    const [a, b] = [ring * SIDES + k, ring * SIDES + ((k + 1) % SIDES)];
    index.push(a, b, a + SIDES, b, b + SIDES, a + SIDES);
  }
  const glass = new THREE.BufferGeometry();
  glass.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  glass.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  glass.setIndex(index);
  return glass;
}

/** The glass of the Glass Garden, from its copper ring up, where it stands. */
export function buildDomeGlass(): Geo {
  return at(turned(domeCurve(8), 24), { p: [GLASS_GARDEN.x, GLASS_GARDEN.y, GLASS_GARDEN.z] });
}

let cityGlass: THREE.ShaderMaterial | null = null;

/** Teal glass: nearly clear where it faces the eye, a strong line at its edges, and a streak of light along its top left. It hides nothing behind it. */
export function getCityGlass(): THREE.ShaderMaterial {
  if (!cityGlass) {
    cityGlass = new THREE.ShaderMaterial({
      uniforms: THREE.UniformsUtils.merge([
        THREE.UniformsLib.fog,
        { uBody: { value: new THREE.Color(GLASSWARE.body) }, uEdge: { value: new THREE.Color(GLASSWARE.edge) }, uShine: { value: new THREE.Color(GLASSWARE.shine) } },
      ]),
      vertexShader: /* glsl */ `
        #include <common>
        #include <fog_pars_vertex>
        varying vec3 vNormal;
        varying vec3 vToEye;
        void main() {
          vec4 mvPosition = modelViewMatrix * vec4( position, 1.0 );
          vNormal = normalize( normalMatrix * normal );
          vToEye = -mvPosition.xyz;
          gl_Position = projectionMatrix * mvPosition;
          #include <fog_vertex>
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uBody;
        uniform vec3 uEdge;
        uniform vec3 uShine;
        #include <common>
        #include <fog_pars_fragment>
        varying vec3 vNormal;
        varying vec3 vToEye;
        void main() {
          vec3 normal = normalize( vNormal );
          // 1 where the glass faces the eye, 0 at its edge.
          float facing = clamp( dot( normal, normalize( vToEye ) ), 0.0, 1.0 );
          float edge = 1.0 - smoothstep( 0.1, 0.5, facing );
          float streak = smoothstep( 0.97, 0.992, dot( normal, normalize( vec3( -0.5, 0.75, 0.45 ) ) ) );
          vec3 colour = mix( mix( uBody, uEdge, edge ), uShine, streak );
          float alpha = max( mix( 0.2, 0.7, edge ), 0.45 * streak );
          gl_FragColor = vec4( colour, alpha );
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          #include <fog_fragment>
        }`,
      transparent: true,
      depthWrite: false,
      fog: true,
    });
    cityGlass.name = "city-glass";
  }
  return cityGlass;
}
