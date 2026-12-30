import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { ball } from "../lib/geometry";
import { blob, type Bump, type Egg, lookingOut, lyingOn, patch, placeAt, skinZ } from "./eggs";

const BODY: Egg = { centre: [0, 0.74, 0], radii: [0.62, 0.68, 0.57] };
const HEAD: Egg = { centre: [0, 1.6, 0.05], radii: [0.42, 0.4, 0.38] };

/** Bumps of the kinds the friends have: a pale tummy nearly level with the body, a muzzle that stands out, a cheek laid aslant, one off to a side. */
const PAIRS: Record<string, [Egg | Egg[], Bump]> = {
  "a tummy": [BODY, { centre: [0, 0.66, 0.16], radii: [0.44, 0.5, 0.44] }],
  "a muzzle": [HEAD, { centre: [0, 1.5, 0.36], radii: [0.2, 0.14, 0.16] }],
  "a cheek": [HEAD, { centre: [0.28, 1.5, 0.29], radii: [0.075, 0.053, 0.0225], turn: [0, 0.75, 0] }],
  "a patch on a side": [BODY, { centre: [-0.5, 0.9, 0.1], radii: [0.16, 0.2, 0.2] }],
  "a bib over a neck and a body": [[BODY, HEAD], { centre: [0, 1.12, 0.26], radii: [0.24, 0.3, 0.26] }],
};
const each = Object.entries(PAIRS);

const inEgg = ({ centre, radii }: Egg, p: THREE.Vector3) => new THREE.Vector3((p.x - centre[0]) / radii[0], (p.y - centre[1]) / radii[1], (p.z - centre[2]) / radii[2]);
const several = (body: Egg | Egg[]) => (Array.isArray(body) ? body : [body]);

/** The flat sides of the ball a body is drawn as, which lies a little inside the round egg. */
const SIDES = (() => {
  const { attributes, index } = ball(1, 3);
  const corner = (i: number) => new THREE.Vector3().fromBufferAttribute(attributes.position, index!.getX(i));
  return Array.from({ length: index!.count / 3 }, (_, t) => new THREE.Plane().setFromCoplanarPoints(corner(t * 3), corner(t * 3 + 1), corner(t * 3 + 2)));
})();
/** How far a point stands out of the drawn body, as a share of its size: below nothing, it is hidden in it. */
const outside = (body: Egg | Egg[], p: THREE.Vector3) => Math.min(...several(body).map((egg) => { const u = inEgg(egg, p); return Math.max(...SIDES.map((side) => side.distanceToPoint(u))); }));

function trianglesOf(geometry: THREE.BufferGeometry): THREE.Vector3[][] {
  const { attributes, index } = geometry;
  return Array.from({ length: index!.count / 3 }, (_, t) => [0, 1, 2].map((k) => new THREE.Vector3().fromBufferAttribute(attributes.position, index!.getX(t * 3 + k))));
}

/** The corners along the edge, in order: each pair of neighbours that only one triangle has. */
function edgeOf(geometry: THREE.BufferGeometry): THREE.Vector3[] {
  const next = new Map<number, number>();
  const index = geometry.index!;
  const seen = new Set<string>();
  for (let t = 0; t < index.count; t += 3) for (let k = 0; k < 3; k++) seen.add(`${index.getX(t + k)},${index.getX(t + ((k + 1) % 3))}`);
  for (const pair of seen) {
    const [a, b] = pair.split(",").map(Number);
    if (!seen.has(`${b},${a}`)) next.set(a, b);
  }
  const first = [...next.keys()][0];
  const loop = [first];
  for (let at = next.get(first)!; at !== first; at = next.get(at)!) loop.push(at);
  expect(loop).toHaveLength(next.size);
  return loop.map((i) => new THREE.Vector3().fromBufferAttribute(geometry.attributes.position, i));
}

/** What looks out of a body, without its hem: all that is seen of it from in front. */
const sheet = (body: Egg | Egg[], bump: Bump) => lookingOut(body, bump, "#ffffff", { hem: false });

describe("what looks out of a body", () => {
  it.each(each)("ends in a smooth line, with no teeth: %s", (_, [body, bump]) => {
    // Where it goes over from one egg to the next there is a fold in the skin, and its edge follows that.
    const most = Array.isArray(body) ? 4 : 3;
    const edge = edgeOf(sheet(body, bump));
    expect(edge.length).toBeGreaterThanOrEqual(10);
    const turns = edge.map((p, i) => {
      const before = p.clone().sub(edge[(i + edge.length - 1) % edge.length]).normalize();
      return before.angleTo(edge[(i + 1) % edge.length].clone().sub(p).normalize());
    });
    // Round a circle of so many corners each would turn this much; an oval turns more at its ends, and a jagged line turns back and forth.
    expect(Math.max(...turns)).toBeLessThan((most * Math.PI * 2) / edge.length);
    expect(turns.reduce((sum, turn) => sum + turn, 0)).toBeLessThan((most - 0.4) * Math.PI);
  });

  it.each(each)("has its edge close on the skin it looks out of: %s", (_, [body, bump]) => {
    for (const p of edgeOf(sheet(body, bump))) {
      const out = Math.min(...several(body).map((egg) => inEgg(egg, p).length() - 1));
      expect(out).toBeGreaterThan(0);
      expect(out).toBeLessThan(0.03);
    }
  });

  it.each(each)("is nowhere hidden under that skin: %s", (_, [body, bump]) => {
    for (const [a, b, c] of trianglesOf(sheet(body, bump))) {
      for (const [i, j] of [[1, 1], [2, 2], [1, 4], [4, 1], [3, 3], [0, 3], [3, 0], [3, 2]]) {
        const p = a.clone().multiplyScalar(6 - i - j).addScaledVector(b, i).addScaledVector(c, j).divideScalar(6);
        expect(outside(body, p)).toBeGreaterThan(0);
      }
    }
  });

  it.each(each)("shows all of the bump that a ball in the same place would show: %s", (_, [body, bump]) => {
    const mesh = new THREE.Mesh(sheet(body, bump), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
    const turn = new THREE.Quaternion().setFromEuler(new THREE.Euler(...(bump.turn ?? [0, 0, 0])));
    const corners = ball(1, 3).attributes.position;
    const places = Array.from({ length: corners.count }, (_, i) => new THREE.Vector3().fromBufferAttribute(corners, i).multiply(new THREE.Vector3(...bump.radii)).applyQuaternion(turn).add(new THREE.Vector3(...bump.centre)));
    const out = places.map((p) => Math.min(...several(body).map((egg) => inEgg(egg, p).length())) - 1);
    let looked = 0;
    for (const [i, p] of places.entries()) {
      // Only what is well clear of the skin: at the very edge the two agree to within a hair.
      if (out[i] < Math.max(...out) / 4) continue;
      looked++;
      // Looked at straight on, from the middle of the egg it lies on.
      const from = new THREE.Vector3(...several(body).reduce((a, b) => (inEgg(a, p).length() <= inEgg(b, p).length() ? a : b)).centre);
      const ray = new THREE.Raycaster(from, p.clone().sub(from).normalize());
      expect(ray.intersectObject(mesh).length, `corner ${i} is not covered`).toBeGreaterThan(0);
    }
    expect(looked).toBeGreaterThan(3);
  });

  it.each(each)("faces outwards everywhere, in its winding and in its light: %s", (_, [body, bump]) => {
    const geometry = sheet(body, bump);
    const inside = new THREE.Vector3(...bump.centre);
    const { normal } = geometry.attributes;
    const index = geometry.index!;
    trianglesOf(geometry).forEach(([a, b, c], t) => {
      const face = new THREE.Triangle(a, b, c).getNormal(new THREE.Vector3());
      const lit = new THREE.Vector3();
      for (let k = 0; k < 3; k++) lit.add(new THREE.Vector3().fromBufferAttribute(normal, index.getX(t * 3 + k)));
      expect(face.dot(lit)).toBeGreaterThan(0);
      expect(face.dot(a.clone().sub(inside))).toBeGreaterThan(0);
    });
    for (let i = 0; i < normal.count; i++) expect(new THREE.Vector3().fromBufferAttribute(normal, i).length()).toBeCloseTo(1, 5);
  });

  it("is painted in its colour, and takes fewer triangles than the ball it stands for", () => {
    const geometry = lookingOut(BODY, PAIRS["a tummy"][1], "#f3d9b8");
    const wanted = new THREE.Color("#f3d9b8");
    const { color } = geometry.attributes;
    for (let i = 0; i < color.count; i++) expect([color.getX(i), color.getY(i), color.getZ(i)].map((v) => Math.round(v * 1000))).toEqual(wanted.toArray().map((v) => Math.round(v * 1000)));
    expect(geometry.index!.count / 3).toBeLessThan(180);
  });

  it("does not let a tummy be built that is sunk into its body and would never be seen", () => {
    expect(() => lookingOut(BODY, { centre: [0, 0.66, 0.3], radii: [0.2, 0.2, 0.2] }, "#ffffff")).toThrow(/sunk/);
  });
});

describe("a pale tummy painted on a body", () => {
  const tummy = patch(BODY, placeAt(BODY, 0, 0.66), 0.38, 0.44, "#f3d9b8", { sides: 20, rings: 4, hem: false });

  it("ends in an even oval, as wide and as high as it was asked for along the skin", () => {
    const edge = edgeOf(tummy);
    expect(edge).toHaveLength(20);
    const turns = edge.map((p, i) => p.clone().sub(edge[(i + 19) % 20]).normalize().angleTo(edge[(i + 1) % 20].clone().sub(p).normalize()));
    expect(Math.max(...turns)).toBeLessThan((1.8 * Math.PI * 2) / 20);
    // Straight across, a little less than along the round of the skin.
    const wide = Math.max(...edge.map((p) => p.x)) - Math.min(...edge.map((p) => p.x));
    const high = Math.max(...edge.map((p) => p.y)) - Math.min(...edge.map((p) => p.y));
    expect(wide).toBeGreaterThan(0.38 * 2 * 0.85);
    expect(wide).toBeLessThan(0.38 * 2 + 0.02);
    expect(high).toBeGreaterThan(0.44 * 2 * 0.85);
    expect(high).toBeLessThan(0.44 * 2 + 0.02);
  });

  it("lies close on the skin all over, and the body never pokes through it", () => {
    for (const [a, b, c] of trianglesOf(tummy)) {
      for (const [i, j] of [[1, 1], [2, 2], [1, 4], [4, 1], [3, 3], [0, 3], [3, 0], [3, 2]]) {
        const p = a.clone().multiplyScalar(6 - i - j).addScaledVector(b, i).addScaledVector(c, j).divideScalar(6);
        expect(outside(BODY, p)).toBeGreaterThan(0);
        expect(inEgg(BODY, p).length()).toBeLessThan(1.02);
      }
    }
  });
});

describe("the hem of what is painted on a body or looks out of it", () => {
  const TUMMY = { sides: 20, rings: 4 };
  const HEMMED: Record<string, [Egg | Egg[], (hem?: false) => THREE.BufferGeometry]> = {
    "a painted tummy": [BODY, (hem) => patch(BODY, placeAt(BODY, 0, 0.66), 0.38, 0.44, "#f3d9b8", { ...TUMMY, hem })],
    "a spot, slightly turned": [HEAD, (hem) => patch(HEAD, [0.7, 0.2], 0.08, 0.05, "#7a4a2a", { spin: 0.4, hem })],
    "a cheek": [HEAD, (hem) => lyingOn(HEAD, 0.28, 1.5, 0.08, "#ff9db6", { hem: hem ?? true })],
    ...Object.fromEntries(each.map(([name, [body, bump]]) => [`${name} that looks out`, [body, (hem?: false) => lookingOut(body, bump, "#ffffff", { hem })] as const])),
  };
  const hemmed = Object.entries(HEMMED);

  it.each(hemmed)("goes down into the body all round: %s", (_, [body, build]) => {
    for (const p of edgeOf(build())) expect(outside(body, p)).toBeLessThan(-0.015);
  });

  it.each(hemmed)("lets nobody look in under the edge from beside it: %s", (_, [body, build]) => {
    // Once with the hem and once without, so that it is known to be the hem that closes the gap.
    const closed = [build(), build(false)].map((geometry) => {
      const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial());
      const edge = edgeOf(build(false));
      const middle = edge.reduce((sum, p) => sum.add(p), new THREE.Vector3()).divideScalar(edge.length);
      return edge.filter((p, i) => {
        const next = edge[(i + 1) % edge.length];
        const half = p.clone().add(next).divideScalar(2);
        const { centre, radii } = several(body).reduce((a, b) => (inEgg(a, half).length() <= inEgg(b, half).length() ? a : b));
        const up = new THREE.Vector3((half.x - centre[0]) / radii[0] ** 2, (half.y - centre[1]) / radii[1] ** 2, (half.z - centre[2]) / radii[2] ** 2).normalize();
        const inwards = middle.clone().sub(half).projectOnPlane(up).normalize();
        // A hair under the edge, coming from outside, level with the skin.
        const from = half.clone().addScaledVector(up, -0.003).addScaledVector(inwards, -0.02);
        return new THREE.Raycaster(from, inwards, 0, 0.03).intersectObject(mesh).length > 0;
      }).length / edge.length;
    });
    expect(closed).toEqual([1, 0]);
  });

  it.each(hemmed)("has the colour and the light of the edge it hangs from, and costs two triangles for each corner of it: %s", (_, [, build]) => {
    const [whole, bare] = [build(), build(false)];
    const corners = edgeOf(bare).length;
    expect(whole.index!.count / 3).toBe(bare.index!.count / 3 + corners * 2);
    const { position, normal, color } = whole.attributes;
    expect(position.count).toBe(bare.attributes.position.count + corners);
    for (let i = position.count - corners; i < position.count; i++) {
      for (const own of [normal, color]) expect([own.getX(i), own.getY(i), own.getZ(i)]).toEqual([own.getX(i - corners), own.getY(i - corners), own.getZ(i - corners)]);
    }
  });
});

describe("a ball by its middle, turn and scale", () => {
  it("is the egg that `part(ball(radius), colour, { p, r, s })` would draw", () => {
    expect(blob(0.4, { p: [0, 1, 0.2], r: [0, 0.5, 0], s: [1, 0.5, 2] })).toEqual({ centre: [0, 1, 0.2], radii: [0.4, 0.2, 0.8], turn: [0, 0.5, 0] });
    expect(blob(0.4, { p: [0, 1, 0.2] }).radii).toEqual([0.4, 0.4, 0.4]);
  });
});

describe("a cheek or a spot lying on the front of a head", () => {
  const box = (geometry: THREE.BufferGeometry) => new THREE.Box3().setFromBufferAttribute(geometry.attributes.position as THREE.BufferAttribute);

  it("lies where it is asked for, turned the way the skin is, and stands out by less than half its height", () => {
    const cheek = lyingOn(HEAD, 0.28, 1.5, 0.08, "#ff9db6");
    const middle = new THREE.Vector3(0.28, 1.5, skinZ(HEAD, 0.28, 1.5));
    const { position } = cheek.attributes;
    const corners = Array.from({ length: position.count }, (_, i) => new THREE.Vector3().fromBufferAttribute(position, i));
    for (const p of corners) {
      expect(p.distanceTo(middle)).toBeLessThan(0.09);
      const out = inEgg(HEAD, p).length();
      expect(out).toBeGreaterThan(1);
      expect(out).toBeLessThan(1.1);
    }
    const { min, max } = box(cheek);
    expect(max.y - min.y).toBeCloseTo(2 * 0.08 * 0.7, 1);
  });

  it("is the same on the left as on the right", () => {
    const [left, right] = [-1, 1].map((side) => box(lyingOn(HEAD, side * 0.28, 1.5, 0.08, "#ff9db6")));
    expect(left.min.x).toBeCloseTo(-right.max.x, 6);
    expect(left.max.z).toBeCloseTo(right.max.z, 6);
    expect(left.min.y).toBeCloseTo(right.min.y, 6);
  });
});
