import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { BRIDGES, HOME, LIGHTHOUSE, NEST_TREE, supportHeight, TERMINAL, TOWER, WINDMILL } from "@/game/world/airfield/layout";
import { HANGARS } from "@/game/world/airfield/sites";
import { bounds, corners, facesOf } from "@/test/models";
import { buildSails } from "./buildings";
import { buildFootbridge, buildPier } from "./decks";
import { PLACES } from "./places";

const AT: Readonly<Record<string, { x: number; z: number }>> = {
  tower: TOWER,
  terminal: TERMINAL,
  windmill: WINDMILL,
  lighthouse: LIGHTHOUSE,
  pine: NEST_TREE,
  home: HOME,
  "hangar-west": HANGARS[0],
  "hangar-east": HANGARS[1],
};

/**
 * How many of many looks at a model, from all round it and from above, meet
 * the back of something first: a face is drawn on one side only, and there
 * one would look right through it.
 */
function holes(geometry: THREE.BufferGeometry, places: number): string[] {
  const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
  const faces = facesOf(geometry);
  const { min, max } = bounds(corners(geometry));
  const [middle, size] = [min.clone().add(max).multiplyScalar(0.5), max.clone().sub(min)];
  const ray = new THREE.Raycaster();
  const found: string[] = [];
  const far = size.length();
  const seed = Math.sqrt(2);
  for (let i = 0; i < places; i++) {
    // Spread evenly over the directions of the upper half of the sky, and over the model.
    const [turn, up] = [i * 2.39996, ((i * seed) % 1) ** 1.6 * 1.35];
    const way = new THREE.Vector3(Math.sin(turn) * Math.cos(up), Math.sin(up), Math.cos(turn) * Math.cos(up));
    const aim = new THREE.Vector3(middle.x + (((i * 0.7549) % 1) - 0.5) * size.x * 0.9, min.y + 0.4 + ((i * 0.5698) % 1) * (size.y - 0.4), middle.z + (((i * 0.3247) % 1) - 0.5) * size.z * 0.9);
    ray.set(aim.clone().addScaledVector(way, far), way.clone().negate());
    const hits = ray.intersectObject(mesh);
    // A sheet of cloth has both its sides at one place.
    if (hits.length && !hits.some((hit) => hit.distance < hits[0].distance + 1e-3 && faces[hit.faceIndex!].looks.dot(way) > -1e-3)) found.push(hits[0].point.toArray().map((v) => v.toFixed(1)).join(" "));
  }
  return found;
}

describe("the places of Skylark Airfield", () => {
  it.each(Object.entries(PLACES))("set %s down where the map has it, with its foot on the ground", (name, build) => {
    const points = corners(build());
    const low = points.reduce((least, p) => (p.y < least.y ? p : least));
    expect(low.y).toBeLessThan(supportHeight(low.x, low.z) + 0.02);
    expect(low.y).toBeGreaterThan(supportHeight(low.x, low.z) - 0.6);
    const { min, max } = bounds(points);
    const slack = name === "terminal" ? 4 : 1.2;
    expect(Math.abs((min.x + max.x) / 2 - AT[name].x)).toBeLessThan(slack);
    expect(Math.abs((min.z + max.z) / 2 - AT[name].z)).toBeLessThan(slack);
  });

  it.each([
    ...Object.entries(PLACES),
    ["the sails", buildSails] as const,
    ["the pier", () => buildPier(BRIDGES.find((bridge) => bridge.id === "airfield-pier")!)] as const,
    ["the footbridge", () => buildFootbridge(BRIDGES.find((bridge) => bridge.id === "airfield-footbridge")!)] as const,
  ])("show the good side of %s to whoever looks at it, from all round and from above", (_, build) => {
    expect(holes(build(), 700).slice(0, 6)).toEqual([]);
  });
});
