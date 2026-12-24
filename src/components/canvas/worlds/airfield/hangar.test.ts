import * as THREE from "three";
import { beforeAll, describe, expect, it } from "vitest";
import { HANGAR, HANGARS } from "@/game/world/airfield/sites";
import { PLANE } from "@/game/logic/plane";
import { apart } from "@/test/colours";
import { bounds, corners, type Face, facesOf, ready, runs, triangles } from "@/test/models";
import { paint } from "../../lib/geometry";
import { flatGlyph } from "../../minigames/glyphs";
import { buildHangar, HANGAR_INK, HANGAR_LETTERS, hangarShell } from "./hangar";
import { PAINT } from "./palette";

const { radius, thick, halfLength } = HANGAR;
const wood = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });

/** What a look at a model meets first: how far off it is, and the face that is there. */
function looker(geometry: THREE.BufferGeometry) {
  const mesh = new THREE.Mesh(geometry, wood);
  const faces = facesOf(geometry);
  const ray = new THREE.Raycaster();
  return (from: THREE.Vector3, to: THREE.Vector3): { far: number; face: Face } | null => {
    ray.set(from, to.clone().sub(from).normalize());
    ray.far = from.distanceTo(to);
    const [hit] = ray.intersectObject(mesh);
    return hit ? { far: hit.distance, face: faces[hit.faceIndex!] } : null;
  };
}
/** A place over the floor, so far from its middle line, in a direction turned from straight up towards the south. */
const over = (x: number, turn: number, far: number) => new THREE.Vector3(x, Math.cos(turn) * far, Math.sin(turn) * far);

describe.each([0, 1])("hangar %i", (which) => {
  let model: THREE.BufferGeometry;
  let look: ReturnType<typeof looker>;
  beforeAll(() => {
    model = buildHangar(which);
    look = looker(model);
  });

  it("stands on its floor, as long as the plane's sky has it, and is drawn in under 3,000 triangles", () => {
    ready(model);
    expect(triangles(model)).toBeLessThan(3_000);
    const { min, max } = bounds(corners(model));
    expect(min.y).toBeLessThan(0);
    expect(min.y).toBeGreaterThan(-0.4);
    expect(max.y).toBeCloseTo(radius + thick, 0);
    expect(max.x).toBeCloseTo(halfLength, 0);
    expect(min.x).toBeCloseTo(-halfLength, 0);
    expect(Math.max(-min.z, max.z)).toBeLessThan(radius + thick + 0.35);
  });

  it("is open from end to end, with nothing in the way of a plane", () => {
    for (const { corners: points, middle } of facesOf(model)) {
      for (const p of [...points, middle]) expect(Math.hypot(p.y, p.z), `${p.x} ${p.y} ${p.z}`).toBeGreaterThan(radius - 0.45);
    }
    // The widest thing that flies through is she herself.
    expect(PLANE.wing * 2).toBeLessThan((radius - 0.45) * 2);
  });

  it("has a roof as thick as the rules say, which shows its good side to whoever is outside and to whoever is inside", () => {
    for (let x = -halfLength + 0.4; x < halfLength; x += 1.3) {
      for (let turn = -1.4; turn <= 1.4; turn += 0.2) {
        const out = over(0, turn, 1);
        const from = look(over(x, turn, 14), over(x, turn, 0.1))!;
        expect(14 - from.far, `${x} ${turn}`).toBeGreaterThan(radius + thick - 0.08);
        expect(14 - from.far, `${x} ${turn}`).toBeLessThan(radius + thick + 0.3);
        expect(from.face.looks.dot(out)).toBeGreaterThan(0.9);
        const within = look(over(x, turn, 0.1), over(x, turn, 14))!;
        expect(within.far + 0.1, `${x} ${turn}`).toBeLessThan(radius + 0.05);
        expect(within.face.looks.dot(out), `${x} ${turn}`).toBeLessThan(-0.5);
      }
    }
  });

  it("has a strip of windows low down along either side, to look out of and to look into", () => {
    for (const side of [-1, 1]) {
      for (const [from, to] of [[14, 0.1], [0.1, 14]]) {
        const panes = [-7, -5.6, -3, -1.4, 0.3, 1.8, 3.3, 5.4, 7].filter((x) => {
          const met = look(over(x, side * 1.28, from), over(x, side * 1.28, to))!.face;
          return met.is(PAINT.glass) || met.is(PAINT.glassHigh);
        });
        expect(panes.length, `${side} ${from}`).toBeGreaterThan(6);
      }
    }
  });

  it("has a striped arch round either opening, that shows from far away where to fly in", () => {
    for (const end of [-1, 1]) {
      const stones: string[] = [];
      for (let turn = -1.5; turn <= 1.5; turn += 0.05) stones.push(look(over(end * (halfLength - 0.4), turn, 14), over(end * (halfLength - 0.4), turn, 0.1))!.face.is(PAINT.white) ? "white" : "other");
      expect(runs(stones)).toBeGreaterThan(12);
    }
  });

  it("has its letter on the roof, for whoever stands south of it or flies over it with north at the top", () => {
    const { size, weight, turn } = HANGAR_LETTERS;
    const text = which === 0 ? "W" : "E";
    expect(HANGARS[which].x < 0 ? "W" : "E").toBe(text);
    const flat = facesOf(paint(flatGlyph(text, size, weight), HANGAR_INK));
    const box = bounds(flat.flatMap((face) => face.corners));
    const middle = (box.min.z + box.max.z) / 2;
    const holds = (x: number, z: number) =>
      flat.some(({ corners: [a, b, c] }) => {
        const side = (p: THREE.Vector3, q: THREE.Vector3) => (q.x - p.x) * (z - p.z) - (q.z - p.z) * (x - p.x);
        const [one, two, three] = [side(a, b), side(b, c), side(c, a)];
        return (one >= 0 && two >= 0 && three >= 0) || (one <= 0 && two <= 0 && three <= 0);
      });
    let [inked, bare] = [0, 0];
    for (let x = -halfLength + 1.2; x < halfLength - 1.2; x += 0.31) {
      for (let far = -size * 0.62; far <= size * 0.62; far += 0.29) {
        // Near the edge of a stroke it may be either.
        const near = [-0.09, 0, 0.09].flatMap((dx) => [-0.09, 0, 0.09].map((dz) => holds(x + dx, middle + far + dz)));
        if (near.some(Boolean) !== near.every(Boolean)) continue;
        const met = look(over(x, turn + far / (radius + thick), 14), over(x, turn + far / (radius + thick), 0.1))!;
        expect(met.face.is(HANGAR_INK), `${x.toFixed(2)} ${far.toFixed(2)}`).toBe(near[4]);
        if (!near[4]) bare++;
        else {
          inked++;
          expect(14 - met.far).toBeGreaterThan(radius + thick - 0.05);
          expect(14 - met.far).toBeLessThan(radius + thick + 0.08);
        }
      }
    }
    expect(inked).toBeGreaterThan(60);
    expect(bare).toBeGreaterThan(200);
    // Nothing else of the hangar is painted like the letter, and it is big enough to read from the other end of the airfield.
    expect(size).toBeGreaterThan(5);
    expect(turn).toBeGreaterThan(0.2);
    expect(turn).toBeLessThan(0.8);
  });

  it("stops Milo where it is drawn, and holds him when he comes down on its roof", () => {
    const { vertices, indices } = hangarShell();
    const shell = new THREE.BufferGeometry();
    shell.setAttribute("position", new THREE.BufferAttribute(vertices, 3));
    shell.setAttribute("color", new THREE.BufferAttribute(new Float32Array(vertices.length), 3));
    shell.setIndex(new THREE.BufferAttribute(indices, 1));
    expect(Math.max(...indices)).toBeLessThan(vertices.length / 3);
    expect(triangles(shell)).toBeLessThan(400);
    const feel = looker(shell);
    for (let x = -halfLength + 0.2; x < halfLength; x += 1.1) {
      for (let turn = -1.5; turn <= 1.5; turn += 0.13) {
        const [seen, felt] = [look, feel].map((one) => 14 - one(over(x, turn, 14), over(x, turn, 0.1))!.far);
        expect(Math.abs(seen - felt), `${x} ${turn}`).toBeLessThan(0.3);
        const [seenIn, feltIn] = [look, feel].map((one) => one(over(x, turn, 0.1), over(x, turn, 14))!.far);
        expect(Math.abs(seenIn - feltIn), `${x} ${turn}`).toBeLessThan(0.4);
      }
    }
    expect(feel(new THREE.Vector3(-20, 1, 0), new THREE.Vector3(20, 1, 0))).toBeNull();
    // Its ends are closed, so that he cannot get in between its two skins.
    for (const end of [-1, 1]) expect(feel(new THREE.Vector3(end * 20, 3, Math.sqrt((radius + thick / 2) ** 2 - 9)), new THREE.Vector3(0, 3, Math.sqrt((radius + thick / 2) ** 2 - 9)))!.far).toBeCloseTo(20 - halfLength, 1);
  });
});

describe("the two hangars", () => {
  it("are told apart by their colours as well as by their letters", () => {
    expect(HANGARS).toHaveLength(2);
    const roof = (which: number) => looker(buildHangar(which))(over(4.9, 0.2, 14), over(4.9, 0.2, 0))!.face;
    expect(roof(0).is(PAINT.sky)).toBe(true);
    expect(roof(1).is(PAINT.red)).toBe(true);
    expect(apart(PAINT.sky, PAINT.red)).toBeGreaterThan(0.2);
    for (const roofed of [PAINT.sky, PAINT.red]) expect(apart(HANGAR_INK, roofed)).toBeGreaterThan(0.2);
  });
});
