import * as THREE from "three";
import { hazeOf } from "../lib/haze";
import { describe, expect, it } from "vitest";
import { apart, blueness, lightness } from "@/test/colours";
import { getGlassMaterial } from "../lib/materials";
import { GLASS, MILO } from "../lib/palette";
import { GROUND, SKY, WATER } from "../worlds/reef/palette";
import { HELMET, buildEarSleeve, buildHelmetDome } from "./miloHelmet";
import { MILO_RIG, getMiloParts } from "./miloParts";

function points(geometry: THREE.BufferGeometry, offset: readonly number[] = [0, 0, 0]): THREE.Vector3[] {
  const position = geometry.attributes.position;
  const shift = new THREE.Vector3(...offset);
  return Array.from({ length: position.count }, (_, i) => new THREE.Vector3().fromBufferAttribute(position, i).add(shift));
}

function triangles(geometry: THREE.BufferGeometry): number {
  return (geometry.index ? geometry.index.count : geometry.attributes.position.count) / 3;
}

const centre = new THREE.Vector3(...HELMET.centre);
const sleeve = HELMET.sleeve;

/** How far a point in an ear's frame lies from the middle line of its sleeve, measured as if the sleeve were round. */
function offSleeve(p: THREE.Vector3): number {
  const along = Math.min(Math.max(p.y, sleeve.from), sleeve.to);
  return Math.hypot(p.x, p.y - along, p.z / sleeve.depth);
}

describe("Milo's bubble helmet", () => {
  const parts = getMiloParts();
  const head = [...points(parts.head), ...points(parts.eyes, MILO_RIG.eyeLine)];

  it("holds his whole head, nose and cheeks too, with clear glass all round", () => {
    for (const p of head) expect(p.distanceTo(centre)).toBeLessThan(HELMET.radius - 0.03);
  });

  it("hugs his head, so he still looks like Milo", () => {
    const furthest = Math.max(...head.map((p) => p.distanceTo(centre)));
    expect(HELMET.radius - furthest).toBeLessThan(0.1);
  });

  it("is a smooth round dome of that size, round that middle", () => {
    const dome = buildHelmetDome();
    for (const p of points(dome)) expect(p.distanceTo(centre)).toBeCloseTo(HELMET.radius, 3);
    // Normals point straight out, so the rim shines evenly all the way round.
    const normal = dome.attributes.normal;
    const position = dome.attributes.position;
    for (let i = 0; i < position.count; i++) {
      const out = new THREE.Vector3().fromBufferAttribute(position, i).sub(centre).normalize();
      expect(new THREE.Vector3().fromBufferAttribute(normal, i).dot(out)).toBeGreaterThan(0.999);
    }
  });

  it("holds each whole ear in a sleeve of glass, however the ear flops", () => {
    // The sleeve is modelled in the ear's own frame, so it turns with the ear.
    for (const p of points(parts.ear)) expect(offSleeve(p)).toBeLessThan(sleeve.radius - 0.02);
    const tip = Math.max(...points(parts.ear).map((p) => p.y));
    // Not much empty glass above the tip.
    expect(sleeve.to + sleeve.radius - tip).toBeLessThan(0.08);
  });

  it("builds each sleeve to that shape", () => {
    const built = new THREE.Box3().setFromBufferAttribute(buildEarSleeve().attributes.position as THREE.BufferAttribute);
    expect(built.min.x).toBeCloseTo(-sleeve.radius, 2);
    expect(built.max.x).toBeCloseTo(sleeve.radius, 2);
    expect(built.max.z).toBeCloseTo(sleeve.radius * sleeve.depth, 2);
    expect(built.min.y).toBeCloseTo(sleeve.from - sleeve.radius, 2);
    expect(built.max.y).toBeCloseTo(sleeve.to + sleeve.radius, 2);
  });

  it("joins each sleeve to the dome without a gap, however the ear flops", () => {
    // An ear turns about its root, so the sleeve's round end never leaves this ball.
    for (const root of [MILO_RIG.earLeft, MILO_RIG.earRight]) {
      const reach = new THREE.Vector3(...root).distanceTo(centre) + Math.abs(sleeve.from) + sleeve.radius;
      expect(reach).toBeLessThan(HELMET.radius);
    }
  });

  it("keeps his paws outside the glass, however high he raises his arms", () => {
    // Milo's arms hang from the shoulders and swing out sideways by 0.3 plus the raise.
    const domeInBody = centre.clone().add(new THREE.Vector3(...MILO_RIG.neck));
    for (const [shoulder, side] of [
      [MILO_RIG.shoulderLeft, -1],
      [MILO_RIG.shoulderRight, 1],
    ] as const) {
      for (let raise = 0; raise <= HELMET.armRaise + 1e-9; raise += HELMET.armRaise / 8) {
        for (const swing of [-0.6, -0.3, 0, 0.3, 0.6]) {
          const arm = new THREE.Object3D();
          arm.position.set(shoulder[0], shoulder[1], shoulder[2]);
          arm.rotation.set(swing, 0, side * (0.3 + raise));
          arm.updateMatrix();
          const paw = new THREE.Vector3(0, -0.26, 0.01).applyMatrix4(arm.matrix);
          expect(paw.distanceTo(domeInBody) - 0.082, `raise ${raise.toFixed(2)}, swing ${swing}`).toBeGreaterThan(HELMET.radius + 0.02);
        }
      }
    }
    // Still high enough for a happy cheer.
    expect(HELMET.armRaise).toBeGreaterThan(1.2);
  });

  it("costs few triangles", () => {
    expect(triangles(buildHelmetDome())).toBeLessThanOrEqual(800);
    expect(triangles(buildEarSleeve())).toBeLessThanOrEqual(320);
  });
});

describe("the helmet's glass", () => {
  it("lets everything behind it show, and never hides it", () => {
    const glass = getGlassMaterial();
    expect(glass.transparent).toBe(true);
    expect(glass.depthWrite).toBe(false);
    // In the water's haze like everything else.
    expect(glass.fog).toBe(true);
  });

  it("has a white rim and window of light, which show against the blue of the sea", () => {
    expect(lightness(GLASS.rim)).toBeGreaterThan(0.95);
    expect(lightness(GLASS.shine)).toBeGreaterThan(0.98);
    for (const water of [hazeOf(SKY.horizon), SKY.middle, SKY.top, WATER.shallow]) expect(apart(GLASS.rim, water)).toBeGreaterThan(0.12);
  });

  it("has a blue outline, which shows against the pale sand and Milo's white fur", () => {
    for (const pale of [GROUND.sand, GROUND.sandLight, GROUND.sandDeep, MILO.fur, MILO.furShade]) {
      expect(apart(GLASS.edge, pale)).toBeGreaterThan(0.25);
    }
    expect(blueness(GLASS.edge)).toBeGreaterThan(0);
  });
});
