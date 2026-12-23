/**
 * What Esme's bubbles are made of, and all of them drawn at once: a clear
 * ball with a bright edge, in which soft colours of the rainbow wander, with
 * a window of light at the top left. A film in a hoop is the same ball
 * pressed flat.
 */
import * as THREE from "three";
import { SMALL, type Ball } from "./bubbleView";

let soapMaterial: THREE.ShaderMaterial | null = null;

/** Soap: all but clear where it faces the eye, pink, gold, mint and sky towards its edge, and never in the way of what is behind it. */
export function getSoapMaterial(): THREE.ShaderMaterial {
  if (!soapMaterial) {
    soapMaterial = new THREE.ShaderMaterial({
      uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uTime: { value: 0 } }]),
      vertexShader: /* glsl */ `
        #include <common>
        #include <fog_pars_vertex>
        varying vec3 vNormal;
        varying vec3 vToEye;
        varying vec3 vOn;
        void main() {
          mat4 place = modelViewMatrix * instanceMatrix;
          vec4 mvPosition = place * vec4( position, 1.0 );
          // A film is a ball pressed flat: its normals are drawn out the other way.
          mat3 turn = mat3( place );
          vec3 size = vec3( dot( turn[0], turn[0] ), dot( turn[1], turn[1] ), dot( turn[2], turn[2] ) );
          vNormal = normalize( turn * ( normal / size ) );
          vToEye = -mvPosition.xyz;
          vOn = position;
          gl_Position = projectionMatrix * mvPosition;
          #include <fog_vertex>
        }`,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        #include <common>
        #include <fog_pars_fragment>
        varying vec3 vNormal;
        varying vec3 vToEye;
        varying vec3 vOn;
        void main() {
          vec3 normal = normalize( vNormal );
          // 0 where the soap faces the eye, 1 at its edge.
          float rim = 1.0 - clamp( dot( normal, normalize( vToEye ) ), 0.0, 1.0 );
          // Colours in slow bands, that run down it and round it.
          float band = vOn.y * 0.62 + 0.16 * sin( vOn.x * 3.1 + uTime * 0.4 ) + 0.12 * sin( vOn.z * 2.7 + vOn.y * 2.0 - uTime * 0.3 ) + rim * 0.5 + uTime * 0.045;
          vec3 rainbow = 0.62 + 0.38 * cos( 6.2832 * ( band + vec3( 0.0, 0.33, 0.67 ) ) );
          vec3 colour = mix( rainbow, vec3( 1.0 ), 0.25 + 0.45 * smoothstep( 0.86, 1.0, rim ) );
          float streak = smoothstep( 0.82, 0.9, dot( normal, normalize( vec3( -0.6, 0.7, 0.4 ) ) ) ) * smoothstep( 0.22, 0.4, rim );
          float spot = smoothstep( 0.93, 0.97, dot( normal, normalize( vec3( 0.5, -0.62, 0.6 ) ) ) );
          float shine = max( streak, 0.6 * spot );
          colour = mix( colour, vec3( 1.0 ), shine );
          float alpha = max( 0.1 + 0.34 * smoothstep( 0.25, 0.8, rim ) + 0.42 * smoothstep( 0.76, 0.96, rim ), 0.85 * shine );
          gl_FragColor = vec4( colour, alpha );
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          #include <fog_fragment>
        }`,
      transparent: true,
      depthWrite: false,
      fog: true,
    });
    soapMaterial.name = "soap";
  }
  return soapMaterial;
}

const UP = new THREE.Vector3(0, 1, 0);
const place = new THREE.Vector3();
const turn = new THREE.Quaternion();
const size = new THREE.Vector3();
const matrix = new THREE.Matrix4();

/** All the bubbles there are, in one mesh, which is not drawn at all while there are none to see. */
export class BubbleField {
  /** The three films, the bubble Milo is in, and the small ones. */
  static readonly ROOM = 4 + SMALL.count;

  readonly mesh = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 26, 17), getSoapMaterial(), BubbleField.ROOM);

  constructor() {
    this.mesh.name = "soap bubbles";
    // They are in many places at once, and are left out one by one when they are far away.
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 4;
    this.mesh.visible = false;
  }

  draw(balls: readonly Ball[], time: number): void {
    let count = 0;
    for (const ball of balls) {
      if (ball.wide < 0.01) continue;
      matrix.compose(place.set(ball.x, ball.y, ball.z), turn.setFromAxisAngle(UP, ball.yaw), size.set(ball.wide, ball.high, Math.max(ball.deep, 0.01)));
      this.mesh.setMatrixAt(count++, matrix);
    }
    this.mesh.count = count;
    this.mesh.visible = count > 0;
    this.mesh.instanceMatrix.needsUpdate = true;
    getSoapMaterial().uniforms.uTime.value = time;
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    this.mesh.dispose();
  }
}
