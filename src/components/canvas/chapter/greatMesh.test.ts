/** The great cloud drawn at the party: its steps and its face, awake, with a blink now and then. */
import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { bounds, corners, facesOf, triangles } from "@/test/models";
import { alike, sentForShadow, shadowOf } from "@/test/shadows";
import { topAt } from "../lib/geometry";
import { CHEAP_SHADOW } from "../lib/shadows";
import { newParty, partyShot } from "@/game/chapter/party";
import { GREAT_STEPS } from "@/game/chapter/photo";
import { SUN_DIRECTION } from "../world/Sky";
import { cloudMaterial } from "./cloudMeshes";
import { GreatMesh } from "./greatMesh";
import { GREAT_HEAD, buildGreatSteps } from "./greatSteps";

const shown = (great: GreatMesh): THREE.Mesh[] => (great.group.children as THREE.Mesh[]).filter((mesh) => mesh.visible);
/** Right before the steps. */
const NEAR = { x: 0, y: 5, z: 9 };

describe("the great cloud at the party, drawn", () => {
  it("is its steps and one face at a time, wide awake, and blinks for a moment now and then", () => {
    const great = new GreatMesh();
    const faces = new Map<string, number>();
    const fps = 60;
    for (let i = 0; i < 30 * fps; i++) {
      great.draw(i / fps, NEAR);
      const drawn = shown(great);
      expect(drawn).toHaveLength(2);
      expect(drawn[0].name).toBe("the great cloud");
      faces.set(drawn[1].name, (faces.get(drawn[1].name) ?? 0) + 1);
      for (const mesh of drawn) {
        // It lies where it is, and does not breathe: everybody stands on it.
        expect(mesh.position.toArray()).toEqual([0, 0, 0]);
        expect(mesh.scale.toArray()).toEqual([1, 1, 1]);
      }
    }
    expect([...faces.keys()].sort()).toEqual(["awake", "blinking"]);
    expect(faces.get("blinking")! / fps).toBeGreaterThan(0.3);
    expect(faces.get("blinking")! / fps).toBeLessThan(3);
  });

  it("is as bright as the families' clouds, melts away before Milo as they do, and has its face on its head", () => {
    const great = new GreatMesh();
    great.draw(0, NEAR);
    const [steps, face] = shown(great);
    for (const mesh of [steps, face]) expect(mesh.material).toBe(cloudMaterial);
    expect(steps.receiveShadow).toBe(true);
    expect(triangles(steps.geometry)).toBeGreaterThan(5000);
    const { min, max } = bounds(corners(face.geometry));
    expect(Math.abs(max.x + min.x) / 2).toBeLessThan(0.05);
    expect(min.y).toBeGreaterThan(GREAT_HEAD.y - 1);
    expect(max.y).toBeLessThan(GREAT_HEAD.y + GREAT_HEAD.sy);
    expect(min.z).toBeGreaterThan(GREAT_HEAD.z);
  });

  it("has simpler steps for whoever is far off, as all are who come in with the parade, and the full ones for whoever is near or on them", () => {
    const great = new GreatMesh();
    const costs = (from: { x: number; y: number; z: number }) => {
      great.draw(0, from);
      expect(shown(great)).toHaveLength(2);
      return shown(great)[0].geometry.drawRange.count / 3;
    };
    const [full, simple] = [triangles(buildGreatSteps()), triangles(buildGreatSteps(true))];
    expect(simple).toBeLessThan(full);
    for (const aspect of [16 / 9, 844 / 390, 390 / 844]) expect(costs(partyShot(newParty(0, false), aspect)!), `${aspect}`).toBe(simple);
    // From behind Milo where he comes in, and from the farthest corners of the party.
    for (const from of [{ x: 0, y: 5.4, z: 33 }, { x: 28, y: 5, z: 28 }, { x: -45, y: 9, z: -10 }, { x: 0, y: 6, z: -48 }]) expect(costs(from), JSON.stringify(from)).toBe(simple);
    for (const { front, back, top, half } of GREAT_STEPS) for (const x of [-half, 0, half]) expect(costs({ x, y: top + 3, z: (front + back) / 2 + 9 }), `${top}`).toBe(full);
    for (const from of [NEAR, { x: 24, y: 5, z: -8 }, { x: -24, y: 5, z: -8 }, { x: 0, y: 5, z: -34 }, { x: 0, y: 26, z: -10 }]) expect(costs(from), JSON.stringify(from)).toBe(full);
  });

  it("does not go to and fro between the two for whoever moves about where they change", () => {
    const great = new GreatMesh();
    const changes = (from: number, to: number) => {
      let [last, count] = ["", 0];
      for (let i = 0; i <= 400; i++) {
        // Slowly there, with a step back for every two ahead.
        const z = from + (to - from) * (i / 400) + Math.sin(i * 0.7) * 0.6;
        great.draw(0, { x: 0, y: 5, z });
        const now = `${shown(great)[0].geometry.drawRange.count}`;
        if (last && now !== last) count++;
        last = now;
      }
      return count;
    };
    expect(changes(8, 40)).toBe(1);
    expect(changes(40, 8)).toBe(1);
  });

  it("casts the same shadow either way", () => {
    const great = new GreatMesh();
    const cast = [NEAR, { x: 0, y: 6, z: 60 }].map((from) => {
      great.draw(0, from);
      const [steps] = shown(great);
      expect([steps.castShadow, steps.receiveShadow]).toEqual([true, true]);
      expect([steps.onBeforeShadow, steps.onAfterShadow]).toEqual([CHEAP_SHADOW.onBeforeShadow, CHEAP_SHADOW.onAfterShadow]);
      const { drawRange } = steps.geometry;
      const sent = sentForShadow(steps.geometry);
      return [sent, ...shadowOf(steps.geometry, SUN_DIRECTION, 0.5, 0, { start: drawRange.start + drawRange.count, count: sent * 3 })];
    });
    expect(cast[0].length).toBeGreaterThan(100);
    expect(cast[1]).toEqual(cast[0]);
  });

  it("casts its shadow with a much simpler shape that lies inside it, and shows the eye all of itself and nothing of that", () => {
    const great = new GreatMesh();
    great.draw(0, NEAR);
    const [steps, face] = shown(great);
    expect([steps.castShadow, face.castShadow]).toEqual([true, false]);
    expect([steps.onBeforeShadow, steps.onAfterShadow]).toEqual([CHEAP_SHADOW.onBeforeShadow, CHEAP_SHADOW.onAfterShadow]);
    const { geometry } = steps;
    const alone = buildGreatSteps();
    const seen = geometry.drawRange;
    expect(seen).toEqual({ start: 0, count: triangles(alone) * 3 });
    expect(sentForShadow(geometry)).toBeLessThan(triangles(alone) / 9);
    // Everything after what the eye is shown is for the sun.
    const shade = { start: seen.count, count: sentForShadow(geometry) * 3 };
    expect(shade.start + shade.count).toBe(triangles(geometry) * 3);
    const [whole, cast] = [shadowOf(geometry, SUN_DIRECTION, 0.25, 0, seen), shadowOf(geometry, SUN_DIRECTION, 0.25, 0, shade)];
    expect(alike(whole, cast)).toBeGreaterThan(0.95);
    // It is nowhere outside the cloud, where it would darken what the sun shines on.
    expect([...cast].filter((square) => !whole.has(square)).length).toBeLessThan(5);
    const points = facesOf(geometry).slice(seen.count / 3).flatMap(({ corners: three }) => three);
    const over = points.filter(({ x, y, z }) => y > (topAt(alone, x, z) ?? 0) + 0.03);
    expect(over.map(({ x, y, z }) => `${x.toFixed(1)}, ${y.toFixed(1)}, ${z.toFixed(1)}`)).toEqual([]);
  });

  it("gives back all it has taken", () => {
    const great = new GreatMesh();
    let gone = 0;
    for (const mesh of great.group.children as THREE.Mesh[]) mesh.geometry.addEventListener("dispose", () => gone++);
    great.dispose();
    expect(gone).toBe(4);
  });
});
